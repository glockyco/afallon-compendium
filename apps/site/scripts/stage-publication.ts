import { createHash } from "node:crypto";
import { chmodSync, cpSync, mkdirSync, readFileSync, readdirSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { isAbsolute, join, relative, resolve, sep } from "node:path";
import { parseArgs } from "node:util";
import { canonicalJson } from "@afallon/contracts";
import type { StaticResourceReference } from "@afallon/contracts/public";
import { listFiles } from "./deployment-files";
import { readPublicationBaseline, verifyPublicationGraph } from "./publication-graph";
import { verifyPublicationParity, verifyUpdatePublicationParity } from "./publication-parity";
import { assertReviewedPublication, comparePublications, readExpectedChanges } from "./publication-diff";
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
  options: { expectedChangesPath?: string; reportDir?: string } = {},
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
  const report = comparePublications(baseline, baseline.sha256, graph, publicationSha256);
  readExpectedChanges(report, options.expectedChangesPath);
  assertReviewedPublication(report, options.reportDir ?? paths.reportDir);
  if (parity === "verified-update") verifyUpdatePublicationParity(graph, baseline, trackedRedirects(siteDir));
  else verifyPublicationParity(graph, baseline);

  for (const relativePath of listFiles(publicDir)) {
    if (!files.has(relativePath)) throw new Error(`Selected publication has an unreferenced file: ${relativePath}.`);
  }

  rmSync(paths.root, { recursive: true, force: true });
  mkdirSync(paths.staticDir, { recursive: true });
  copyTrackedStatic(join(siteDir, "static"), paths.staticDir);
  const stagedPublication = join(paths.staticDir, "data");
  cpSync(publicDir, stagedPublication, { recursive: true });
  makeWritable(stagedPublication);
  // The dev server reads apps/site/static. Its data is the staged publication, so it never serves an older one.
  const devData = join(siteDir, "static", "data");
  rmSync(devData, { recursive: true, force: true });
  symlinkSync(relative(join(siteDir, "static"), stagedPublication), devData);

  writeFileSync(join(paths.staticDir, "_deployment.json"), `${JSON.stringify(metadata)}\n`);
  writeFileSync(join(paths.root, "publication-counts.json"), `${JSON.stringify(report.candidate)}\n`);
  return metadata;
}

function trackedRedirects(siteDir: string): Map<string, string> {
  return new Map(readFileSync(join(siteDir, "static", "_redirects"), "utf8").trim().split("\n")
    .map((line) => line.trim().split(/\s+/) as [string, string, string])
    .filter(([, , status]) => status === "301")
    .map(([source, destination]) => [source, destination]));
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
  const usage = "usage: stage-publication <selected-publication-root> [baseline-publication-root] [--verified-update] [--expected-changes FILE] [--report-dir DIRECTORY]";
  const { values, positionals } = parseArgs({
    args: Bun.argv.slice(2), allowPositionals: true, options: {
      "verified-update": { type: "boolean" }, "expected-changes": { type: "string" }, "report-dir": { type: "string" },
    },
  });
  const [publicationRoot, baselineRoot] = positionals;
  if (!publicationRoot || positionals.length > 2) throw new Error(usage);
  const metadata = stagePublication(publicationRoot, undefined, baselineRoot, values["verified-update"] ? "verified-update" : "strict", undefined, {
    expectedChangesPath: values["expected-changes"], reportDir: values["report-dir"],
  });
  process.stdout.write(`${JSON.stringify(metadata, null, 2)}\n`);
}
