// Downloads the publication of the live site into the folder that stage-publication.ts reads, so that a checkout without
// game data can build the site. A file that an earlier run has already downloaded is checked and kept.
// usage: bun run download:publication PUBLICATION_ROOT
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { canonicalJson } from "@afallon/contracts";
import { isPublicationFile } from "./deployment-files";
import { referenceEdges } from "./publication-graph";
import type { DeploymentMetadata } from "./stage-publication";

const LIVE_SITE = "https://afallon.compendiums.org";
const PARALLEL_REQUESTS = 24;
const ATTEMPTS = 4;

interface Expected { sha256: string; bytes?: number }
export interface DownloadSummary { publicationId: string; directory: string; files: number; bytes: number; downloadedFiles: number; downloadedBytes: number }

export async function downloadPublication(publicationRoot: string, origin = LIVE_SITE, retryDelay = 1_000): Promise<DownloadSummary> {
  const deployment = JSON.parse((await download(`${origin}/_deployment.json`, retryDelay)).toString("utf8")) as DeploymentMetadata;
  const publicationId = deployment.publicationSha256;
  if (!/^[a-f0-9]{64}$/.test(publicationId)) throw new Error("The live site names no valid publication.");
  const directory = `publications/${publicationId}`;
  const summary: DownloadSummary = { publicationId, directory, files: 0, bytes: 0, downloadedFiles: 0, downloadedBytes: 0 };

  const load = async (path: string, expected: Expected): Promise<Buffer> => {
    if (!isPublicationFile(path)) throw new Error(`Unsafe publication resource path: ${path}.`);
    const target = join(publicationRoot, directory, path);
    let bytes: Buffer | undefined = existsSync(target) ? readFileSync(target) : undefined;
    if (!bytes || !matches(bytes, expected)) {
      bytes = await download(`${origin}/data/${path}`, retryDelay, expected);
      mkdirSync(dirname(target), { recursive: true });
      writeFileSync(target, bytes);
      summary.downloadedFiles++;
      summary.downloadedBytes += bytes.length;
    }
    summary.files++;
    summary.bytes += bytes.length;
    return bytes;
  };

  const rootBytes = await load("publication.json", { sha256: publicationId });
  const publication = JSON.parse(rootBytes.toString("utf8")) as { schemaVersion: string };
  // A resource names the files it needs, so each round finds the files of the next one.
  const seen = new Set<string>();
  const unseen = (value: unknown) => referenceEdges(value).filter(({ path }) => !seen.has(path) && seen.add(path));
  let round = unseen(publication);
  while (round.length) {
    const next: typeof round = [];
    const references = round.values();
    await Promise.all(Array.from({ length: PARALLEL_REQUESTS }, async () => {
      for (const reference of references) {
        const bytes = await load(reference.path, reference);
        if (reference.schemaId !== "image/webp") next.push(...unseen(JSON.parse(bytes.toString("utf8"))));
      }
    }));
    round = next;
  }
  // Written last, so that staging can't read an unfinished download.
  writeFileSync(join(publicationRoot, "selected.json"), `${canonicalJson({
    directory,
    root: { bytes: rootBytes.length, path: `resources/${publicationId}.json`, schemaId: publication.schemaVersion, sha256: publicationId },
  })}\n`);
  return summary;
}

function matches(bytes: Buffer, expected: Expected): boolean {
  return (expected.bytes === undefined || bytes.length === expected.bytes) && createHash("sha256").update(bytes).digest("hex") === expected.sha256;
}

async function download(url: string, retryDelay: number, expected?: Expected): Promise<Buffer> {
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(60_000) });
      if (!response.ok) throw new Error(`The server answered ${response.status}.`);
      const bytes = Buffer.from(await response.arrayBuffer());
      if (expected && !matches(bytes, expected)) throw new Error("The size or hash differs from its reference.");
      return bytes;
    } catch (error) {
      if (attempt === ATTEMPTS) throw new Error(`Could not download ${url} in ${ATTEMPTS} attempts.`, { cause: error });
      await Bun.sleep(retryDelay * 2 ** (attempt - 1));
    }
  }
}

if (import.meta.main) {
  const [publicationRoot, ...rest] = Bun.argv.slice(2);
  if (!publicationRoot || rest.length) throw new Error("usage: download-publication <publication-root>");
  const started = Date.now();
  const summary = await downloadPublication(resolve(publicationRoot));
  process.stdout.write(`${JSON.stringify({ ...summary, seconds: Math.round((Date.now() - started) / 1000) }, null, 2)}\n`);
}
