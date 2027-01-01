// Operator tool: copies what a deployment and the next update need from the store of an accepted build into a new, small
// store: the accepted descriptor, the catalogs, the pages of the publication, and the run record and content of each
// reviewed input. It also keeps the original pictures and maps, which a correction of the published data reads again, and the evidence of
// the mechanics rules. The
// raw scans stay behind, because they take several GB and only a new catalog reads them.
// usage: bun tools/update/keep-release.ts STORE TARGET     TARGET must not exist.
import { copyFile, mkdir, readFile, readdir, rename, rm, stat, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { Database } from "bun:sqlite";
import { ArtifactStore, SEALED_RUNS_FILE } from "@afallon/artifacts";
import type { AcceptedBuildDescriptor } from "@afallon/contracts";
import type { MechanicsRules } from "@afallon/contracts/catalog";
import { acceptedReleaseRoots } from "../../apps/compendium-cli/src/accept-update";

const [source, target] = Bun.argv.slice(2).map((path) => resolve(path));
if (!source || !target) throw new Error("usage: keep-release STORE TARGET");
const exists = (path: string) => stat(path).then(() => true, () => false);
if (await exists(target)) throw new Error(`${target} exists.`);
const store = new ArtifactStore(source), building = `${target}.partial`, kept = new ArtifactStore(building);
await rm(building, { recursive: true, force: true });
let objects = 0, bytes = 0;
const copied = new Set<string>();
async function keep(identity: { sha256: string; bytes: number }): Promise<void> {
  if (copied.has(identity.sha256)) return;
  await store.verify(identity);
  const path = kept.objectPath(identity.sha256);
  await mkdir(dirname(path), { recursive: true });
  await copyFile(store.objectPath(identity.sha256), path);
  copied.add(identity.sha256);
  objects++; bytes += identity.bytes;
}

const descriptor = JSON.parse(await readFile(join(source, "accepted-build.json"), "utf8")) as AcceptedBuildDescriptor;
if (descriptor.schemaVersion !== "compendium.accepted-build.v2") throw new Error("The accepted build names no publication root.");
const { roots, warnings } = await acceptedReleaseRoots(store);
const runs = new Set<string>(), sealed = new Set<string>();
for (const root of roots) {
  // The replaced release is a fallback, and an older store may have lost a part of it.
  if (!root.strict && !await exists(store.objectPath(root.identity.sha256))) { warnings.push(`${root.label} is missing`); continue; }
  await keep(root.identity);
  if (root.identity.bytes > 50_000_000) continue;
  const text = await readFile(store.objectPath(root.identity.sha256), "utf8");
  if (!text.includes('"compendium.artifact-run.v2"')) continue;
  const run = JSON.parse(text) as { schemaVersion?: string; runId: string; input: { operation: string }; outputs: Array<{ content: { sha256: string; bytes: number } }> };
  if (run.schemaVersion !== "compendium.artifact-run.v2") continue;
  sealed.add(root.identity.sha256);
  // Several roots can name one run.
  if (runs.has(run.runId)) continue;
  await mkdir(join(building, "runs", run.runId), { recursive: true });
  await copyFile(join(source, "runs", run.runId, "manifest.json"), join(building, "runs", run.runId, "manifest.json"));
  runs.add(run.runId);
  if (run.input.operation === "register") for (const output of run.outputs) await keep(output.content);
}
const catalog = new Database(store.objectPath(descriptor.catalog.object.sha256), { readonly: true, strict: true });
const originals = catalog.query("SELECT sha256, bytes FROM artwork_assets").all() as Array<{ sha256: string; bytes: number }>;
for (const map of catalog.query("SELECT sha256, bytes, metadata_json AS metadata FROM imagery_assets").all() as Array<{ sha256: string; bytes: number; metadata: string }>) {
  originals.push(map, ...(JSON.parse(map.metadata) as { tiles: Array<{ sha256: string; bytes: number }> }).tiles);
  if (await exists(store.objectPath(map.sha256))) originals.push(...(JSON.parse(await readFile(store.objectPath(map.sha256), "utf8")) as { inputs: Array<{ sha256: string; bytes: number }> }).inputs);
}
catalog.close();
let lost = 0;
for (const { sha256, bytes: size } of originals) { if (await exists(store.objectPath(sha256))) await keep({ sha256, bytes: size }); else lost++; }
if (lost) warnings.push(`${lost} original pictures and maps are gone. A correction needs publishedArtwork and publishedImagery in its publish plan.`);
// The next update checks each rule against its evidence. These files are small, and the game they came from is gone by then.
const rules = JSON.parse(await readFile(join(import.meta.dir, "../..", "updates", descriptor.buildId, "mechanics-rules.json"), "utf8")) as MechanicsRules;
let unproven = 0;
for (const { object } of rules.evidence) { if (await exists(store.objectPath(object.sha256))) await keep(object); else unproven++; }
if (unproven) warnings.push(`${unproven} evidence files of the mechanics rules are gone.`);
// The comparison of the next update reads the pages of this publication from the store.
const pages = join(import.meta.dir, "../..", descriptor.publicationRoot, "publications", descriptor.publication.root.sha256, "resources");
for (const name of await readdir(pages)) await keep({ sha256: name.slice(0, 64), bytes: (await stat(join(pages, name))).size });
// A later publication of this catalog can't check the scans again, because they stay behind.
await writeFile(join(building, SEALED_RUNS_FILE), `${JSON.stringify([...sealed].sort(), null, 1)}\n`);
await copyFile(join(source, "accepted-build.json"), join(building, "accepted-build.json"));
await rename(building, target);
console.log(JSON.stringify({ target, objects, megabytes: Math.round(bytes / 1e6), runs: runs.size, warnings }, null, 2));
