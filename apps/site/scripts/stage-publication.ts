import { createHash } from "node:crypto";
import { chmodSync, cpSync, mkdirSync, readFileSync, readdirSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { isAbsolute, join, relative, resolve, sep } from "node:path";
import { parseArgs } from "node:util";
import { canonicalJson } from "@afallon/contracts";
import type { PublicationPlaceMerge, StaticResourceReference } from "@afallon/contracts/public";
import { listFiles } from "./deployment-files";
import { readPublicationBaseline, verifyPublicationGraph } from "./publication-graph";
import { removedPlacements, verifyPublicationParity, verifyUpdatePublicationParity } from "./publication-parity";
import { assertReviewedPublication, comparePublications, readExpectedChanges, type PublicationReaderSummary } from "./publication-diff";
import { assertRedirectLimit, formatRedirects, pageAddresses, parseRedirects, updateRedirects } from "./page-redirects";
import { deploymentPaths } from "../deployment-paths.mjs";

interface SelectedPublication {
  root: StaticResourceReference;
  directory: string;
}

export interface DeploymentMetadata {
  schemaVersion: "afallon.deployment.v2";
  publicationId: string;
  buildId: string;
  catalogId: string;
  mode: "preview" | "release";
  coverageComplete: boolean;
  selectionSha256: string;
  publicationSha256: string;
}

export function selectedPublicationDirectory(root: string, directory: string): string {
  const resolved = realpathSync(resolve(root, directory));
  const boundary = relative(root, resolved);
  if (!boundary || boundary === ".." || boundary.startsWith(`..${sep}`) || isAbsolute(boundary)) throw new Error("Selected publication directory escapes its root.");
  return resolved;
}

export function stagePublication(
  publicationRoot: string,
  siteDir = resolve(import.meta.dirname, ".."),
  baselineRoot = process.env.PUBLICATION_BASELINE_ROOT,
  parity: "strict" | "verified-update" = "strict",
  expected?: DeploymentMetadata,
  options: { expectedChangesPath?: string; reportDir?: string; commit?: string } = {},
): DeploymentMetadata {
  if (!baselineRoot) throw new Error("Publication parity requires PUBLICATION_BASELINE_ROOT or an explicit baseline root.");
  const root = realpathSync(resolve(publicationRoot));
  const selectionBytes = readFileSync(join(root, "selected.json"));
  const selectionSha256 = createHash("sha256").update(selectionBytes).digest("hex");
  if (expected && selectionSha256 !== expected.selectionSha256) throw new Error("Selected publication does not match the accepted-build descriptor.");
  const selection = JSON.parse(selectionBytes.toString("utf8")) as SelectedPublication;
  const publicDir = selectedPublicationDirectory(root, selection.directory);
  const graph = verifyPublicationGraph(publicDir, selection.root);
  const { publication, files, sha256: publicationSha256 } = graph;
  if (publication.mode === "release" && !publication.complete) throw new Error("A release publication must report complete coverage.");
  const metadata: DeploymentMetadata = {
    schemaVersion: "afallon.deployment.v2",
    publicationId: selection.root.sha256,
    buildId: publication.buildId,
    catalogId: publication.catalogId,
    mode: publication.mode,
    coverageComplete: publication.complete,
    selectionSha256,
    publicationSha256,
  };
  if (expected && canonicalJson(metadata) !== canonicalJson(expected)) throw new Error("Staged publication does not match the accepted-build descriptor.");
  const baselineDirectory = realpathSync(resolve(baselineRoot));
  const paths = deploymentPaths(siteDir);
  const baseline = baselineDirectory === publicDir ? graph : readPublicationBaseline(baselineDirectory);
  // Store the verified deployment summary beside its publication, never inside the hashed graph.
  const deployedBaseline = parity === "verified-update"
    ? JSON.parse(readFileSync(`${baselineDirectory}.reader.json`, "utf8")) as PublicationReaderSummary
    : undefined;
  const removed = parity === "verified-update" ? removedPlacements(graph, baseline) : [];
  const report = comparePublications(baseline, baseline.sha256, graph, publicationSha256, { deployedBaseline, removedPlacements: removed });
  readExpectedChanges(report, options.expectedChangesPath);
  assertReviewedPublication(report, options.reportDir ?? paths.reportDir);
  // The tracked file is the record of every address that a page had before.
  const recordPath = join(siteDir, "static", "_redirects");
  const tracked = readFileSync(recordPath, "utf8"), recorded = parseRedirects(tracked);
  const placeMerges = publication.placeMerges ?? [];
  const baselineMerges = (baseline.publication as { placeMerges?: PublicationPlaceMerge[] }).placeMerges ?? [];
  const updated = updateRedirects(pageAddresses(baseline), pageAddresses(graph), new Map([...baselineMerges.map(placeRedirect), ...recorded]));
  // The publication itself names these, so they are not in the record.
  for (const [source] of placeMerges.map(placeRedirect)) if (!recorded.has(source)) updated.delete(source);
  if (parity === "verified-update") verifyUpdatePublicationParity(graph, baseline, updated, new Set(removed.map(({ id }) => id)));
  else verifyPublicationParity(graph, baseline);
  const record = formatRedirects(updated), redirects = appendPlaceRedirects(record, placeMerges);
  assertRedirectLimit(redirects);
  // A deployment passes the accepted metadata. It must not publish redirects that no commit has.
  if (expected && record !== tracked) throw new Error("apps/site/static/_redirects lacks the address changes of this publication. Stage the publication with stage:production and commit that file first.");

  for (const relativePath of listFiles(publicDir)) {
    if (!files.has(relativePath)) throw new Error(`Selected publication has an unreferenced file: ${relativePath}.`);
  }

  if (record !== tracked) {
    writeFileSync(recordPath, record);
    process.stderr.write("Updated apps/site/static/_redirects with the address changes of this publication. Commit it with the update.\n");
  }
  rmSync(paths.root, { recursive: true, force: true });
  mkdirSync(paths.staticDir, { recursive: true });
  copyTrackedStatic(join(siteDir, "static"), paths.staticDir);
  writeFileSync(join(paths.staticDir, "_redirects"), redirects);
  cpSync(publicDir, paths.dataDir, { recursive: true });
  makeWritable(paths.dataDir);
  // The dev server reads apps/site/static. Its data is the staged publication, so it never serves an older one.
  const devData = join(siteDir, "static", "data");
  rmSync(devData, { recursive: true, force: true });
  symlinkSync(relative(join(siteDir, "static"), paths.dataDir), devData);

  writeFileSync(join(paths.staticDir, "_deployment.json"), `${JSON.stringify(options.commit ? { ...metadata, commit: options.commit } : metadata)}\n`);
  writeFileSync(join(paths.root, "publication-counts.json"), `${JSON.stringify(report.candidate)}\n`);
  // The deploy command reads this from the live site, because GitHub builds the deployed version.
  writeFileSync(join(paths.staticDir, "_publication-reader.json"), `${JSON.stringify(report.candidateReader)}\n`);
  return metadata;
}

const placeRedirect = ({ previousRegionSlug, canonicalSlug }: Pick<PublicationPlaceMerge, "previousRegionSlug" | "canonicalSlug">) =>
  [`/places/${previousRegionSlug}/`, `/places/${canonicalSlug}/`] as const;

export function appendPlaceRedirects(tracked: string, merges: readonly Pick<PublicationPlaceMerge, "previousRegionSlug" | "canonicalSlug">[]): string {
  const sources = new Set(tracked.split("\n").map((line) => line.trim().split(/\s+/, 1)[0]));
  const generated = merges.map((merge) => {
    const [source, destination] = placeRedirect(merge);
    if (sources.has(source)) throw new Error(`Reviewed place redirect conflicts with tracked source ${source}.`);
    return `${source} ${destination} 301\n`;
  });
  return `${tracked && !tracked.endsWith("\n") ? `${tracked}\n` : tracked}${generated.join("")}`;
}

function makeWritable(root: string): void {
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    const path = join(root, entry.name);
    if (entry.isDirectory()) {
      chmodSync(path, 0o755);
      makeWritable(path);
    } else if (entry.isFile()) chmodSync(path, 0o644);
    else throw new Error(`Staged publication contains an unsupported entry: ${relative(root, path)}.`);
  }
}

function copyTrackedStatic(source: string, target: string): void {
  for (const entry of readdirSync(source, { withFileTypes: true })) {
    if (entry.name === "data") continue;
    const sourcePath = join(source, entry.name);
    if (entry.isSymbolicLink()) throw new Error(`Tracked static asset cannot be a symlink: ${entry.name}`);
    cpSync(sourcePath, join(target, entry.name), { recursive: true });
  }
}


if (import.meta.main) {
  const usage = "usage: stage-publication <selected-publication-root> [baseline-publication-root] [--verified-update] [--expected-changes FILE] [--report-dir DIRECTORY] [--commit SHA]";
  const { values, positionals } = parseArgs({
    args: Bun.argv.slice(2), allowPositionals: true, options: {
      "verified-update": { type: "boolean" }, "expected-changes": { type: "string" }, "report-dir": { type: "string" }, commit: { type: "string" },
    },
  });
  const [publicationRoot, baselineRoot] = positionals;
  if (!publicationRoot || positionals.length > 2) throw new Error(usage);
  const metadata = stagePublication(publicationRoot, undefined, baselineRoot, values["verified-update"] ? "verified-update" : "strict", undefined, {
    expectedChangesPath: values["expected-changes"], reportDir: values["report-dir"], commit: values.commit,
  });
  process.stdout.write(`${JSON.stringify(metadata, null, 2)}\n`);
}
