// Packs the accepted publication and uploads it to a public GitHub release, where GitHub and other checkouts get it.
// An archive that an earlier release already has is not uploaded again. Commit the changed published-data.json.
// usage: bun run release:data
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { resolveDeploymentArgs } from "./deploy-production";
import { hashFile, listFiles, parseJson } from "./deployment-files";
import { ARCHIVES, contentsId, publishedDataPath, type PublishedArchive, type PublishedData } from "./published-data";

/** Packs the archives that `previous` lacks into `target`, and returns the record of all of them. */
export function packArchives(directory: string, publicationId: string, release: string, target: string, previous?: PublishedData): { data: PublishedData; packed: string[] } {
  const files = listFiles(directory), packed: string[] = [];
  const archives = ARCHIVES.map(({ name, holds }): PublishedArchive => {
    const held = files.filter(holds), contents = contentsId(publicationId, held);
    const known = previous?.archives.find((archive) => archive.contents === contents);
    if (known) return known;
    const path = join(target, name), list = `${path}.list`;
    writeFileSync(list, `${held.join("\n")}\n`);
    run("tar", ["-czf", path, "-C", directory, "-T", list]);
    packed.push(path);
    return { name, release, bytes: statSync(path).size, sha256: hashFile(path), contents };
  });
  return { data: { publicationId, archives }, packed };
}

function run(command: string, args: string[]): void {
  const result = spawnSync(command, args, { stdio: "inherit", env: { ...process.env, COPYFILE_DISABLE: "1" } });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`${command} ${args[0]} failed with exit ${result.status}.`);
}

if (import.meta.main) {
  const siteDir = resolve(import.meta.dirname, ".."), record = publishedDataPath(siteDir);
  const { publicationRoot, expected } = await resolveDeploymentArgs(resolve(siteDir, "../.."));
  const release = `data-${expected.buildId}-${expected.publicationId.slice(0, 12)}`;
  const target = mkdtempSync(join(tmpdir(), "afallon-data-"));
  try {
    const { data, packed } = packArchives(join(publicationRoot, "publications", expected.publicationId), expected.publicationId, release, target,
      existsSync(record) ? parseJson<PublishedData>(record) : undefined);
    if (packed.length) {
      const notes = `Data of the Afallon Compendium for game build ${expected.buildId}. CONTRIBUTING.md explains how a checkout downloads it.`;
      run("gh", ["release", "create", release, ...packed, "--prerelease", "--title", `Site data for build ${expected.buildId}`, "--notes", notes]);
    }
    writeFileSync(record, `${JSON.stringify(data, null, 2)}\n`);
    process.stdout.write(packed.length ? `Uploaded ${packed.length} of ${data.archives.length} archives to ${release}. Commit ${record}.\n` : "The published data is already uploaded.\n");
  } finally { rmSync(target, { recursive: true, force: true }); }
}
