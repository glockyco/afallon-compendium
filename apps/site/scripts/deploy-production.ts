import { spawnSync } from "node:child_process";
import { Resolver } from "node:dns/promises";
import { readFileSync, readdirSync, realpathSync, renameSync, writeFileSync } from "node:fs";
import { request } from "node:https";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { Assert } from "typebox/value";
import { ArtifactStore } from "@afallon/artifacts";
import { AcceptedBuildDescriptorSchema } from "@afallon/contracts";
import { StaticResourceReferenceSchema } from "@afallon/contracts/public";
import { hashFile, parseJson } from "./deployment-files";
import { publishedDataPath, type PublishedData } from "./published-data";
import { selectedPublicationDirectory, stagePublication, type DeploymentMetadata } from "./stage-publication";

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

/** Starts the deploy workflow for this commit and waits until it has uploaded the site. */
function deployOnGitHub(commit: string, repositoryRoot: string): void {
  const started = spawnSync("gh", ["workflow", "run", "deploy.yml", "--ref", "main", "-f", `commit=${commit}`], { cwd: repositoryRoot, encoding: "utf8" });
  if (started.error) throw started.error;
  const id = /actions\/runs\/(\d+)/.exec(`${started.stdout}${started.stderr}`)?.[1];
  if (started.status !== 0 || !id) throw new Error(`GitHub did not start the deployment:\n${started.stdout}${started.stderr}`);
  process.stdout.write(`GitHub builds and uploads the site: https://github.com/glockyco/afallon-compendium/actions/runs/${id}\n`);
  run("gh", ["run", "watch", id, "--exit-status", "--compact", "--interval", "15"], repositoryRoot);
}

if (import.meta.main) {
  const { values: { direct } } = parseArgs({ args: Bun.argv.slice(2), options: { direct: { type: "boolean" } } });
  const siteDir = resolve(import.meta.dirname, "..");
  const repositoryRoot = resolve(siteDir, "../..");
  const commit = releasableCommit(repositoryRoot);
  const { publicationRoot, baselineRoot, parity, expected, expectedChangesPath } = await resolveDeploymentArgs(repositoryRoot);
  if (parseJson<PublishedData>(publishedDataPath(siteDir)).publicationId !== expected.publicationId) {
    throw new Error("published-data.json names other data than the accepted build. Run release:data and commit the file.");
  }
  if (direct) {
    stagePublication(publicationRoot, siteDir, baselineRoot, parity, expected, { expectedChangesPath, commit });
    run("bun", ["run", "build:production"], siteDir);
    run("bun", ["run", "assert:deployment"], siteDir);
    // Static files are served directly. The Worker in wrangler.toml runs only for addresses with no file.
    run("bun", ["run", "wrangler", "deploy", "--message", commit], siteDir);
  } else deployOnGitHub(commit, repositoryRoot);
  // Cloudflare refuses requests from GitHub's servers, so this computer checks the live site.
  const origin = "https://afallon.compendiums.org", publications = join(publicationRoot, "publications");
  await smokeProduction(origin, { ...expected, commit }, join(publications, expected.publicationId));
  // The next update compares its numbers with those of the live site.
  const reader = await freshFetch(`${origin}/_publication-reader.json`);
  if (!reader.ok) throw new Error(`/_publication-reader.json returned ${reader.status}.`);
  const summary = join(publications, `${expected.publicationId}.reader.json`);
  writeFileSync(`${summary}.next`, `${JSON.stringify(await reader.json())}\n`);
  renameSync(`${summary}.next`, summary);
  process.stdout.write(`Production smoke passed for publication ${expected.publicationId}.\n`);
}

function run(command: string, args: string[], cwd: string): void {
  const result = spawnSync(command, args, {
    cwd,
    stdio: "inherit",
    env: { ...process.env, SITE_STAGE: "production" },
  });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`${command} ${args.join(" ")} failed with exit ${result.status}.`);
}

async function smokeProduction(origin: string, expected: LiveDeployment, publicationDirectory: string): Promise<void> {
  const imagery = readdirSync(join(publicationDirectory, "assets"))
    .filter((name) => name.endsWith(".webp"))
    .sort()[0];
  if (!imagery) throw new Error("Deployment has no imagery probe.");
  const artwork = readdirSync(join(publicationDirectory, "art"))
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
