import { spawnSync } from "node:child_process";
import { Resolver } from "node:dns/promises";
import { copyFileSync, readFileSync, readdirSync, realpathSync, renameSync, writeFileSync } from "node:fs";
import { request } from "node:https";
import { join, resolve } from "node:path";
import { Assert } from "typebox/value";
import { ArtifactStore } from "@afallon/artifacts";
import { AcceptedBuildDescriptorSchema } from "@afallon/contracts";
import { StaticResourceReferenceSchema } from "@afallon/contracts/public";
import { deploymentPaths } from "../deployment-paths.mjs";
import { hashFile, parseJson } from "./deployment-files";
import { selectedPublicationDirectory, stagePublication, type DeploymentMetadata } from "./stage-publication.ts";

type LiveDeployment = DeploymentMetadata & { commit: string };

export async function resolveDeploymentArgs(repositoryRoot: string) {
  const store = new ArtifactStore(join(repositoryRoot, "artifacts"));
  const descriptor = parseJson<unknown>(join(store.root, "accepted-build.json"));
  Assert(AcceptedBuildDescriptorSchema, descriptor);
  if (descriptor.schemaVersion !== "compendium.accepted-build.v2") throw new Error("Deployment requires an accepted-build descriptor with a publication root. Pass --publication-root on the next acceptance.");
  const publicationRoot = realpathSync(resolve(repositoryRoot, descriptor.publicationRoot));
  const expectedChanges = descriptor.expectedChanges;
  if (expectedChanges) await store.verify(expectedChanges);
  const review = expectedChanges ? { expectedChangesPath: store.objectPath(expectedChanges.sha256) } : {};
  if (!descriptor.rollback) return { publicationRoot, baselineRoot: selectedPublicationDirectory(publicationRoot, `publications/${descriptor.publication.root.sha256}`), parity: "strict" as const, expected: descriptor.stage, ...review };

  await store.verify(descriptor.rollback.selection);
  const selection: unknown = JSON.parse(readFileSync(store.objectPath(descriptor.rollback.selection.sha256), "utf8"));
  if (!selection || typeof selection !== "object" || !("directory" in selection) || typeof selection.directory !== "string" || !("root" in selection)) throw new Error("Rollback selection is invalid.");
  Assert(StaticResourceReferenceSchema, selection.root);
  const baselineRoot = selectedPublicationDirectory(publicationRoot, selection.directory);
  if (selection.root.sha256 !== descriptor.rollback.publicationId || hashFile(join(baselineRoot, "publication.json")) !== descriptor.rollback.publicationId) throw new Error("Rollback publication does not match the accepted-build descriptor.");
  return { publicationRoot, baselineRoot, parity: "verified-update" as const, expected: descriptor.stage, ...review };
}

/** The commit to deploy. A deployment must be a commit that GitHub has, so that the live version can be found and repeated. */
export function releasableCommit(repositoryRoot: string): string {
  const git = (...args: string[]) => {
    const result = spawnSync("git", args, { cwd: repositoryRoot, encoding: "utf8" });
    if (result.error) throw result.error;
    return { ok: result.status === 0, text: result.stdout.trim() };
  };
  const changes = git("status", "--porcelain");
  if (!changes.ok) throw new Error("Deployment needs a Git checkout.");
  if (changes.text) throw new Error(`Deployment needs a clean checkout. Commit or remove these files first:\n${changes.text}`);
  if (!git("merge-base", "--is-ancestor", "HEAD", "origin/main").ok) throw new Error("Deployment needs a commit of origin/main. Push it first.");
  const pinned = parseJson<{ packageManager: string }>(join(repositoryRoot, "package.json")).packageManager;
  if (pinned !== `bun@${Bun.version}`) throw new Error(`Deployment needs ${pinned}, but this is bun@${Bun.version}.`);
  return git("rev-parse", "HEAD").text;
}

if (import.meta.main) {
  if (Bun.argv.length !== 2) throw new Error("usage: deploy-production");
  const siteDir = resolve(import.meta.dirname, "..");
  const repositoryRoot = resolve(siteDir, "../..");
  const commit = releasableCommit(repositoryRoot);
  const { publicationRoot, baselineRoot, parity, expected, expectedChangesPath } = await resolveDeploymentArgs(repositoryRoot);
  const metadata = { ...stagePublication(publicationRoot, siteDir, baselineRoot, parity, expected, { expectedChangesPath }), commit };
  writeFileSync(join(deploymentPaths(siteDir).staticDir, "_deployment.json"), `${JSON.stringify(metadata)}\n`);
  run("bun", ["run", "build:production"], siteDir);
  // Wrangler runs assert:deployment before it uploads (wrangler.toml).
  // Static files are served directly. The Worker in wrangler.toml runs only for addresses with no file.
  run("bun", ["run", "wrangler", "deploy", "--message", commit], siteDir);
  await smokeProduction("https://afallon.compendiums.org", metadata, siteDir);
  const summary = join(publicationRoot, "publications", `${metadata.publicationId}.reader.json`);
  copyFileSync(join(deploymentPaths(siteDir).root, "publication-reader.json"), `${summary}.next`);
  renameSync(`${summary}.next`, summary);
  process.stdout.write(`Production smoke passed for publication ${metadata.publicationId}.\n`);
}

function run(command: string, args: string[], siteDir: string): void {
  const result = spawnSync(command, args, {
    cwd: siteDir,
    stdio: "inherit",
    env: { ...process.env, SITE_STAGE: "production" },
  });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`${command} ${args.join(" ")} failed with exit ${result.status}.`);
}

async function smokeProduction(origin: string, expected: LiveDeployment, siteDir: string): Promise<void> {
  const imagery = readdirSync(join(deploymentPaths(siteDir).outputDir, "data", "assets"))
    .filter((name) => name.endsWith(".webp"))
    .sort()[0];
  if (!imagery) throw new Error("Deployment has no imagery probe.");
  const artwork = readdirSync(join(deploymentPaths(siteDir).outputDir, "data", "art"))
    .filter((name) => name.endsWith(".webp"))
    .sort()[0];
  if (!artwork) throw new Error("Deployment has no artwork probe.");

  const deadline = Date.now() + 120_000;
  let lastError: unknown = new Error("Production smoke did not run.");
  while (Date.now() < deadline) {
    try {
      await smokeOnce(origin, expected, imagery, artwork);
      return;
    } catch (error) {
      lastError = error;
      await Bun.sleep(5_000);
    }
  }
  throw lastError;
}

async function smokeOnce(origin: string, expected: LiveDeployment, imagery: string, artwork: string): Promise<void> {
  const deploymentResponse = await freshFetch(`${origin}/_deployment.json`);
  if (!deploymentResponse.ok) throw new Error(`/_deployment.json returned ${deploymentResponse.status}.`);
  const deployed = await deploymentResponse.json() as LiveDeployment;
  if (deployed.publicationId !== expected.publicationId || deployed.publicationSha256 !== expected.publicationSha256) {
    throw new Error(`Production still serves publication ${deployed.publicationId ?? "unknown"}.`);
  }
  if (deployed.commit !== expected.commit) throw new Error(`Production still serves commit ${deployed.commit ?? "unknown"}.`);

  const rootResponse = await freshFetch(`${origin}/`);
  const rootHtml = await rootResponse.text();
  if (!rootResponse.ok || !rootHtml.includes("<title>Afallon Wiki and Interactive Map | Afallon Compendium</title>")) {
    throw new Error("The production map shell is unavailable.");
  }
  if (!rootHtml.includes('property="og:image" content="https://afallon.compendiums.org/og-default.png"')
    || !rootHtml.includes('rel="apple-touch-icon" href="/apple-touch-icon.png"')) {
    throw new Error("The production map shell is missing social identity metadata.");
  }

  const socialImageResponse = await freshFetch(`${origin}/og-default.png`);
  if (!socialImageResponse.ok || !(socialImageResponse.headers.get("content-type") ?? "").includes("image/png")) {
    throw new Error("The production Open Graph image is unavailable.");
  }

  const faviconResponse = await freshFetch(`${origin}/favicon-32x32.png`);
  if (!faviconResponse.ok || !(faviconResponse.headers.get("content-type") ?? "").includes("image/png")) {
    throw new Error("The production favicon is unavailable.");
  }

  const publicationResponse = await freshFetch(`${origin}/data/publication.json`);
  if (!publicationResponse.ok) throw new Error(`/data/publication.json returned ${publicationResponse.status}.`);
  const publication = await publicationResponse.json() as { buildId?: unknown; catalogId?: unknown; mode?: unknown; complete?: unknown };
  if (publication.buildId !== expected.buildId || publication.catalogId !== expected.catalogId || publication.mode !== expected.mode || publication.complete !== expected.coverageComplete) {
    throw new Error("The production publication identity does not match the deployment.");
  }

  const itemsResponse = await freshFetch(`${origin}/items/`);
  if (!itemsResponse.ok || !(await itemsResponse.text()).includes("<title>Items | Afallon Wiki</title>")) {
    throw new Error("The production item compendium is unavailable.");
  }

  const imageResponse = await freshFetch(`${origin}/data/assets/${imagery}`);
  if (!imageResponse.ok || !(imageResponse.headers.get("content-type") ?? "").includes("image/webp")) {
    throw new Error("The production imagery probe is unavailable.");
  }
  const artworkResponse = await freshFetch(`${origin}/data/art/${artwork}`);
  if (!artworkResponse.ok || !(artworkResponse.headers.get("content-type") ?? "").includes("image/webp")) {
    throw new Error("The production artwork probe is unavailable.");
  }

  // Missing addresses must not be cached, or a browser would keep a 404 for a hashed file that a later version adds.
  for (const path of [`/does-not-exist-${expected.publicationId}`, `/_app/immutable/chunks/does-not-exist-${expected.publicationId}.js`]) {
    const missingResponse = await freshFetch(`${origin}${path}`);
    if (missingResponse.status !== 404 || !(await missingResponse.text()).includes("<title>Page Not Found")) {
      throw new Error(`The missing address ${path} did not return the custom 404 page.`);
    }
    if (missingResponse.headers.get("cache-control") !== "no-store") throw new Error(`The missing address ${path} returned a cacheable 404.`);
  }
}

async function freshFetch(url: string): Promise<Response> {
  const separator = url.includes("?") ? "&" : "?";
  const target = `${url}${separator}smoke=${Date.now()}`;
  try {
    return await fetch(target, { headers: { "cache-control": "no-cache" } });
  } catch {
    return fetchThroughPublicDns(target);
  }
}

async function fetchThroughPublicDns(target: string): Promise<Response> {
  const url = new URL(target);
  const resolver = new Resolver();
  resolver.setServers(["1.1.1.1", "8.8.8.8"]);
  const [address] = await resolver.resolve4(url.hostname);
  if (!address) throw new Error(`Public DNS did not resolve ${url.hostname}.`);

  return new Promise<Response>((resolveResponse, reject) => {
    const upstream = request({
      hostname: address,
      port: 443,
      servername: url.hostname,
      path: `${url.pathname}${url.search}`,
      method: "GET",
      headers: { host: url.hostname, "cache-control": "no-cache" },
    }, (response) => {
      const chunks: Buffer[] = [];
      response.on("data", (chunk: Buffer) => chunks.push(chunk));
      response.on("end", () => {
        const headers = new Headers();
        for (const [name, value] of Object.entries(response.headers)) {
          if (Array.isArray(value)) value.forEach((item) => headers.append(name, item));
          else if (value !== undefined) headers.set(name, value);
        }
        resolveResponse(new Response(Buffer.concat(chunks), {
          status: response.statusCode ?? 502,
          statusText: response.statusMessage,
          headers,
        }));
      });
    });
    upstream.on("error", reject);
    upstream.end();
  });
}
