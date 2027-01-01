// Downloads the data that this commit is built from into the folder that stage-publication.ts reads, so that a checkout
// without the game can build the site. published-data.json names the archives. One that is already there is kept.
// usage: bun run download:publication PUBLICATION_ROOT
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { canonicalJson } from "@afallon/contracts";
import { hashFile, parseJson } from "./deployment-files";
import { publishedDataPath, type PublishedArchive, type PublishedData } from "./published-data";
import { verifyPublicationGraph } from "./publication-graph";

const RELEASES = "https://github.com/glockyco/afallon-compendium/releases/download";
const ATTEMPTS = 4;

export async function downloadPublication(publicationRoot: string, data: PublishedData, origin = RELEASES, retryDelay = 1_000): Promise<string> {
  const directory = `publications/${data.publicationId}`, target = join(publicationRoot, directory), building = `${target}.partial`;
  rmSync(building, { recursive: true, force: true });
  mkdirSync(building, { recursive: true });
  for (const archive of data.archives) {
    const path = await fetchArchive(join(publicationRoot, "archives"), archive, origin, retryDelay);
    const result = spawnSync("tar", ["-xzf", path, "-C", building], { stdio: "inherit" });
    if (result.error) throw result.error;
    if (result.status !== 0) throw new Error(`Could not unpack ${archive.name}.`);
  }
  const { publication, sha256 } = verifyPublicationGraph(building);
  if (sha256 !== data.publicationId) throw new Error("The archives hold another publication than published-data.json names.");
  rmSync(target, { recursive: true, force: true });
  renameSync(building, target);
  // Written last, so that staging can't read an unfinished download.
  writeFileSync(join(publicationRoot, "selected.json"), `${canonicalJson({
    directory,
    root: { bytes: statSync(join(target, "publication.json")).size, path: `resources/${sha256}.json`, schemaId: publication.schemaVersion, sha256 },
  })}\n`);
  return target;
}

async function fetchArchive(folder: string, archive: PublishedArchive, origin: string, retryDelay: number): Promise<string> {
  const path = join(folder, `${archive.sha256}.tar.gz`), url = `${origin}/${archive.release}/${archive.name}`;
  if (existsSync(path) && hashFile(path) === archive.sha256) return path;
  mkdirSync(folder, { recursive: true });
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(600_000) });
      if (!response.ok) throw new Error(`The server answered ${response.status}.`);
      const bytes = Buffer.from(await response.arrayBuffer());
      if (createHash("sha256").update(bytes).digest("hex") !== archive.sha256) throw new Error("The hash differs from published-data.json.");
      writeFileSync(path, bytes);
      return path;
    } catch (error) {
      if (attempt === ATTEMPTS) throw new Error(`Could not download ${url} in ${ATTEMPTS} attempts.`, { cause: error });
      await Bun.sleep(retryDelay * 2 ** (attempt - 1));
    }
  }
}

if (import.meta.main) {
  const [publicationRoot, ...rest] = Bun.argv.slice(2);
  if (!publicationRoot || rest.length) throw new Error("usage: download-publication <publication-root>");
  const data = parseJson<PublishedData>(publishedDataPath(resolve(import.meta.dirname, "..")));
  process.stdout.write(`${await downloadPublication(resolve(publicationRoot), data)}\n`);
}
