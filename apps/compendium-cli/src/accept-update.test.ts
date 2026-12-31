import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "bun:test";
import sharp from "sharp";
import { acquireExclusiveStoreLock, ArtifactStore, beginArtifactRun, cleanArtifactStore, StoreBusyError } from "@afallon/artifacts";
import {
  UPDATE_CHECK_AREAS,
  canonicalJson,
  validateUpdateReport,
  type AcceptedBuildDescriptor,
  type ComparisonInput,
  type ContentIdentity,
  type UpdateReport,
} from "@afallon/contracts";
import type { StaticRootManifest } from "@afallon/contracts/public";
import { publishFromPlan, writeStaticJson } from "@afallon/publication";
import { acceptedReleaseRoots, acceptUpdate, reportEvidence, type DeploymentMetadata } from "./accept-update";
import { publicationFixture } from "../../../packages/publication/src/publication-fixture.test";

const BUILD_ID = "25419293";
const CATALOG_ID = "c".repeat(64);
const bytes = (value: string): Uint8Array => new TextEncoder().encode(value);
const identity = (value: Uint8Array): ContentIdentity => ({ sha256: createHash("sha256").update(value).digest("hex"), bytes: value.byteLength });

type Fixture = {
  repositoryRoot: string;
  storeRoot: string;
  reportPath: string;
  acceptedRoot: string;
  candidateAssetPath: string;
  candidateAssetSha256: string;
  candidateResourcePath: string;
  candidateResourceSha256: string;
  siteDirectory: string;
  stageRoot: string;
  selectionPath: string;
  descriptorPath: string;
  candidatePublicationId: string;
  priorPublicationId: string;
  priorDescriptorBytes: Uint8Array;
  priorDescriptorIdentity: ContentIdentity;
  priorSelectionBytes: Uint8Array;
  priorSelectionIdentity: ContentIdentity;
};

function priorDescriptor(buildId: string, evidence: ContentIdentity, publication: ContentIdentity, selection: ContentIdentity): AcceptedBuildDescriptor {
  return {
    schemaVersion: "compendium.accepted-build.v1",
    acceptedAt: "2026-01-01T00:00:00.000Z",
    releaseVersion: "0.16.1",
    buildId,
    report: evidence,
    catalog: { catalogId: "d".repeat(64), manifest: evidence, object: evidence },
    publication: {
      manifest: evidence,
      root: { path: `resources/${publication.sha256}.json`, ...publication, schemaId: "compendium.static-root.v5" },
    },
    stage: {
      schemaVersion: "afallon.deployment.v2",
      publicationId: publication.sha256,
      buildId,
      catalogId: "d".repeat(64),
      mode: "preview",
      coverageComplete: false,
      selectionSha256: selection.sha256,
      publicationSha256: publication.sha256,
    },
    rollback: null,
  };
}

type FixtureOptions = { priorVersion?: "v1" | "v2"; priorBuildId?: string; publishedVersion?: string; publishedReleaseNotes?: "report" | "other"; publishedArticle?: string; dataDate?: string };

// The update workflow registers its release notes: a register run whose input is the Steam news item.
async function registerReleaseNotes(store: ArtifactStore, title: string): Promise<{ object: ContentIdentity; manifest: ContentIdentity }> {
  const object = await store.putBytes(bytes(JSON.stringify({ gid: "1844115010498690", title, appid: 2597810, date: 1789900462 })));
  const run = await beginArtifactRun(store, { buildId: BUILD_ID, operation: "register", settings: {}, schemas: [], implementationFingerprint: "5".repeat(64), cacheKey: "6".repeat(64), probeHashes: {}, diagnosticRevision: "test", inputs: {} });
  await run.addArtifact("input", object, { mediaType: "application/octet-stream" });
  await run.succeed();
  const manifest = run.manifestIdentity;
  await run.release();
  if (!manifest) throw new Error("Release notes fixture did not produce a manifest.");
  return { object: { sha256: object.sha256, bytes: object.bytes }, manifest };
}

async function fixture(options: FixtureOptions = {}): Promise<Fixture> {
  const root = await mkdtemp(join(await realpath(tmpdir()), "afallon-accept-update-"));
  const storeRoot = join(root, "artifacts"), acceptedRoot = join(root, "publication"), siteDirectory = join(root, "site");
  const store = new ArtifactStore(storeRoot);
  const evidenceObject = await store.putBytes(bytes("reviewed evidence"));
  const evidence = { sha256: evidenceObject.sha256, bytes: evidenceObject.bytes };
  const catalogManifestObject = await store.putBytes(bytes("catalog manifest"));
  const catalogObject = await store.putBytes(bytes("catalog object"));
  const catalogManifest = { sha256: catalogManifestObject.sha256, bytes: catalogManifestObject.bytes };
  const sealedCatalog = { sha256: catalogObject.sha256, bytes: catalogObject.bytes };
  const resourceIdentity = { buildId: BUILD_ID, catalogId: CATALOG_ID };
  const map = await writeStaticJson(store, "compendium.static-map.v4", { schemaVersion: "compendium.static-map.v4", ...resourceIdentity, mapSpaceId: "world", part: 0, itemSets: [], placements: [], regions: [] });
  const tile = await store.putBytes(await sharp({ create: { width: 256, height: 256, channels: 3, background: "black" } }).webp().toBuffer());
  const candidateAssetPath = `assets/${tile.sha256}.webp`;
  const imagery = await writeStaticJson(store, "compendium.static-imagery.v2", {
    schemaVersion: "compendium.static-imagery.v2", ...resourceIdentity, mapSpaceId: "world", defaultLayerId: "game",
    layers: [{ id: "game", mapSpaceId: "world", label: "Game", kind: "game-map", tileSize: 256, minZoom: 0, maxZoom: 0, extent: [0, 0, 1, 1],
      tiles: [{ z: 0, x: 0, y: 0, url: candidateAssetPath, sha256: tile.sha256, bytes: tile.bytes, width: 256, height: 256, state: "captured", schemaId: "image/webp" }] }],
  });
  const search = await writeStaticJson(store, "compendium.static-search.v6", { schemaVersion: "compendium.static-search.v6", ...resourceIdentity, part: 0, entries: [] });
  const coverage = await writeStaticJson(store, "compendium.static-coverage.v4", { schemaVersion: "compendium.static-coverage.v4", ...resourceIdentity, pages: [], mapCount: 1, placementCount: 0, gaps: [] });
  const exclusions = await writeStaticJson(store, "compendium.static-exclusions.v2", { schemaVersion: "compendium.static-exclusions.v2", ...resourceIdentity, exclusions: [] });
  const bounds = { min: { x: 0, y: 0 }, max: { x: 1, y: 1 } };
  const releaseNotes = await registerReleaseNotes(store, "Afallon 0.16.2"), otherNotes = await registerReleaseNotes(store, "Hotfix #19");
  const dataDate = options.dataDate ?? "2026-09-20";
  const publication: StaticRootManifest = {
    schemaVersion: "compendium.static-root.v9",
    buildId: BUILD_ID,
    catalogId: CATALOG_ID,
    mode: "preview",
    complete: false,
    release: { version: options.publishedVersion ?? "0.16.2", dataDate, patchNotes: { title: "Afallon 0.16.2", url: options.publishedArticle ?? "https://store.steampowered.com/news/app/2597810/view/1844115010498690", date: "2026-09-20" } },
    world: { mapSpaceId: "world", label: "Afallon", bounds, offsets: [{ mapSpaceId: "world", worldX: 0, worldY: 0, source: "native", status: "placed" }], unplacedMapSpaceIds: [] },
    maps: [{ mapSpaceId: "world", label: "Afallon", bounds, parts: [map.reference], optionalGeometry: [], imagery: imagery.reference }],
    kinds: [{ kind: "items", label: "Item", plural: "Items", route: "items", icon: "item", pages: true, list: false, searchable: true, columns: [], facets: [] }],
    lists: {},
    search: [search.reference],
    coverage: coverage.reference,
    exclusions: exclusions.reference,
  };
  const publicationObject = await store.putBytes(bytes(`${canonicalJson(publication)}\n`));
  const publicationRun = await beginArtifactRun(store, {
    buildId: BUILD_ID,
    operation: "publish",
    settings: { plan: { schemaVersion: "compendium.publish-plan.v3", buildId: BUILD_ID, catalog: { catalogId: CATALOG_ID, manifest: catalogManifest, object: sealedCatalog }, mode: "preview", presentation: evidence,
      release: { version: options.publishedVersion ?? "0.16.2", dataDate, releaseNotes: options.publishedReleaseNotes === "other" ? otherNotes.object : releaseNotes.object } } },
    schemas: [],
    implementationFingerprint: "1".repeat(64),
    cacheKey: "2".repeat(64),
    probeHashes: {},
    diagnosticRevision: "test",
    inputs: {},
  });
  await publicationRun.addArtifact("publication.json", publicationObject, {
    mediaType: "application/json", schemaId: "compendium.static-root.v9",
    references: [map.identity, imagery.identity, search.identity, coverage.identity, exclusions.identity, tile]
      .map(({ sha256, bytes }) => ({ kind: "object", content: { sha256, bytes } })),
  });
  await publicationRun.succeed();
  const publicationManifest = publicationRun.manifestIdentity;
  await publicationRun.release();
  if (!publicationManifest) throw new Error("Publication fixture did not produce a manifest.");

  const pointer = { buildId: BUILD_ID, content: evidence };
  const report: UpdateReport = {
    schemaVersion: "compendium.update-report.v2",
    releaseVersion: "0.16.2",
    recordedAt: "2026-09-20T00:00:00.000Z",
    previous: { buildId: options.priorBuildId ?? BUILD_ID, inputHashes: { installation: "3".repeat(64) } },
    current: { buildId: BUILD_ID, inputHashes: { installation: "4".repeat(64) } },
    artifacts: {
      updateReceipt: pointer,
      releaseNotes: { buildId: BUILD_ID, content: releaseNotes.manifest },
      schemaSnapshot: pointer,
      buildComparison: pointer,
      scans: [pointer],
      reviewedInputs: [pointer],
      catalog: { buildId: BUILD_ID, content: catalogManifest },
      publication: { buildId: BUILD_ID, content: publicationManifest },
    },
    checks: UPDATE_CHECK_AREAS.map(area => ({ area, passed: true as const, detail: `${area} passed.`, evidence: [pointer] })),
    risks: [{ area: "teleport-loading", disposition: "supported-unchanged" as const, detail: "Teleport destinations reviewed.", evidence: [pointer] }],
  };
  const reportPath = join(root, "update-report.json");
  await writeFile(reportPath, `${canonicalJson(report)}\n`);

  const candidatePublicationId = publicationObject.sha256;
  const selectionPath = join(acceptedRoot, "selected.json"), descriptorPath = join(storeRoot, "accepted-build.json"), stageRoot = join(siteDirectory, ".stage", "production");
  const priorPublication = { ...publication, buildId: options.priorBuildId ?? BUILD_ID, catalogId: "d".repeat(64) } satisfies StaticRootManifest;
  const priorPublicationBytes = bytes(`${canonicalJson(priorPublication)}\n`), priorPublicationIdentity = identity(priorPublicationBytes), priorPublicationId = priorPublicationIdentity.sha256;
  const priorRoot = { path: `resources/${priorPublicationId}.json`, ...priorPublicationIdentity, schemaId: "compendium.static-root.v5" as const };
  const priorSelectionBytes = bytes(`${canonicalJson({ root: priorRoot, directory: `publications/${priorPublicationId}` })}\n`), priorSelectionIdentity = identity(priorSelectionBytes);
  await mkdir(join(acceptedRoot, "publications", priorPublicationId), { recursive: true });
  await writeFile(join(acceptedRoot, "publications", priorPublicationId, "publication.json"), priorPublicationBytes);
  await mkdir(stageRoot, { recursive: true });
  await writeFile(join(stageRoot, "version.txt"), "prior stage");
  await writeFile(selectionPath, priorSelectionBytes);
  const v1 = priorDescriptor(priorPublication.buildId, evidence, priorPublicationIdentity, priorSelectionIdentity);
  const prior = options.priorVersion === "v1" ? v1 : { ...v1, schemaVersion: "compendium.accepted-build.v2", publicationRoot: "publication" };
  const priorDescriptorBytes = bytes(`${canonicalJson(prior)}\n`), priorDescriptorIdentity = identity(priorDescriptorBytes);
  await writeFile(descriptorPath, priorDescriptorBytes);
  return { repositoryRoot: root, storeRoot, reportPath, acceptedRoot, siteDirectory, stageRoot, selectionPath, descriptorPath, candidatePublicationId, priorPublicationId, priorDescriptorBytes, priorDescriptorIdentity, priorSelectionBytes, priorSelectionIdentity,
    candidateAssetPath, candidateAssetSha256: tile.sha256, candidateResourcePath: imagery.reference.path, candidateResourceSha256: imagery.identity.sha256 };
}

async function successfulStage(value: Fixture): Promise<DeploymentMetadata> {
  const selectionBytes = new Uint8Array(await readFile(value.selectionPath));
  await mkdir(value.stageRoot, { recursive: true });
  await writeFile(join(value.stageRoot, "version.txt"), "candidate stage");
  return {
    schemaVersion: "afallon.deployment.v2",
    publicationId: value.candidatePublicationId,
    buildId: BUILD_ID,
    catalogId: CATALOG_ID,
    mode: "preview",
    coverageComplete: false,
    selectionSha256: identity(selectionBytes).sha256,
    publicationSha256: value.candidatePublicationId,
  };
}

test("accepts a store-only candidate using the v2 descriptor and the current selection", async () => {
  const value = await fixture();
  try {
    let stageCalls = 0;
    const store = new ArtifactStore(value.storeRoot);
    const candidateDirectory = join(value.acceptedRoot, "publications", value.candidatePublicationId);
    const expectedChangesPath = join(value.repositoryRoot, "expected-changes.json");
    const reviewed = bytes(JSON.stringify({ baseline: value.priorPublicationId, candidate: value.candidatePublicationId, changes: [] }));
    await writeFile(expectedChangesPath, reviewed);
    expect(await Bun.file(join(candidateDirectory, "publication.json")).exists()).toBe(false);
    const accepted = await acceptUpdate({
      ...value,
      expectedDescriptorSha256: value.priorDescriptorIdentity.sha256,
      expectedChangesPath,
      // Clean cannot start while acceptance holds the cited evidence that the descriptor will name.
      stage: async (root, _site, baseline, parity, storedReviewPath) => {
        stageCalls++;
        expect(() => acquireExclusiveStoreLock(store)).toThrow(StoreBusyError);
        expect(root).toBe(value.acceptedRoot);
        expect(baseline).toBe(join(value.acceptedRoot, "publications", value.priorPublicationId));
        expect(parity).toBe("verified-update");
        await rm(expectedChangesPath);
        expect(await readFile(storedReviewPath!)).toEqual(Buffer.from(reviewed));
        for (const [file, sha256] of [["publication.json", value.candidatePublicationId], [value.candidateResourcePath, value.candidateResourceSha256], [value.candidateAssetPath, value.candidateAssetSha256]] as const) {
          expect(identity(await readFile(join(candidateDirectory, file))).sha256).toBe(sha256);
        }
        return successfulStage(value);
      },
    });
    expect(stageCalls).toBe(1);
    acquireExclusiveStoreLock(store).release();
    expect(accepted).toMatchObject({
      schemaVersion: "compendium.accepted-build.v2",
      publicationRoot: "publication",
      buildId: BUILD_ID,
      catalog: { catalogId: CATALOG_ID },
      publication: { root: { sha256: value.candidatePublicationId } },
      expectedChanges: identity(reviewed),
      rollback: { selection: value.priorSelectionIdentity, acceptedDescriptor: value.priorDescriptorIdentity, buildId: BUILD_ID, publicationId: value.priorPublicationId },
    });
    expect(await readFile(join(value.stageRoot, "version.txt"), "utf8")).toBe("candidate stage");
    expect(JSON.parse(await readFile(value.descriptorPath, "utf8"))).toEqual(accepted);
    expect(await readFile(store.objectPath(value.priorSelectionIdentity.sha256), "utf8")).toBe(new TextDecoder().decode(value.priorSelectionBytes));
    expect(await readFile(store.objectPath(value.priorDescriptorIdentity.sha256), "utf8")).toBe(new TextDecoder().decode(value.priorDescriptorBytes));
    const retained = await acceptedReleaseRoots(store);
    expect(retained.roots).toContainEqual({ label: "accepted:expected-publication-changes", identity: identity(reviewed), strict: true });

    await expect(acceptUpdate({ ...value, expectedDescriptorSha256: "0".repeat(64), stage: async () => { stageCalls++; return successfulStage(value); } })).rejects.toThrow(/compare-and-swap/);
    expect(stageCalls).toBe(1);
  } finally { await rm(value.repositoryRoot, { recursive: true, force: true }); }
});

test("clean keeps the accepted release, its cited evidence, and its rollback objects when no rule keeps them", async () => {
  const value = await fixture({ priorVersion: "v1" });
  try {
    const stage = async () => successfulStage(value);
    await expect(acceptUpdate({ ...value, stage })).rejects.toThrow("requires --publication-root");
    const accepted = await acceptUpdate({ ...value, publicationRoot: value.acceptedRoot, expectedDescriptorSha256: value.priorDescriptorIdentity.sha256, stage });
    expect(accepted.publicationRoot).toBe("publication");
    const store = new ArtifactStore(value.storeRoot);
    const unrelated = await store.putBytes(bytes("unrelated object"));
    const release = await acceptedReleaseRoots(store);
    expect(release.buildId).toBe(BUILD_ID);
    expect(release.warnings).not.toContain(`replaced: descriptor ${value.priorDescriptorIdentity.sha256} is unreadable`);
    await cleanArtifactStore(store, () => ({ roots: release.roots, retainedRunIds: [], isCurrentBuild: () => false, productOperations: new Set() }), { apply: true });
    const report = validateUpdateReport(JSON.parse(await readFile(value.reportPath, "utf8")));
    const kept = [accepted.report, accepted.catalog.manifest, accepted.catalog.object, accepted.publication.manifest, accepted.publication.root, accepted.rollback!.selection, accepted.rollback!.acceptedDescriptor!, ...reportEvidence(report)];
    for (const identity of kept) expect(await Bun.file(store.objectPath(identity.sha256)).exists()).toBe(true);
    expect(await Bun.file(store.objectPath(unrelated.sha256)).exists()).toBe(false);
  } finally { await rm(value.repositoryRoot, { recursive: true, force: true }); }
});

test("retains a selected publication without a prior accepted descriptor", async () => {
  const value = await fixture();
  try {
    await rm(value.descriptorPath);
    const accepted = await acceptUpdate({ ...value, publicationRoot: value.acceptedRoot, expectedDescriptorSha256: null, stage: async () => successfulStage(value) });
    expect(accepted.rollback).toEqual({ selection: value.priorSelectionIdentity, buildId: BUILD_ID, publicationId: value.priorPublicationId });
    expect(await readFile(new ArtifactStore(value.storeRoot).objectPath(value.priorSelectionIdentity.sha256), "utf8")).toBe(new TextDecoder().decode(value.priorSelectionBytes));
  } finally { await rm(value.repositoryRoot, { recursive: true, force: true }); }
});

test("checks strict parity against the candidate when there is no prior selection", async () => {
  const value = await fixture();
  try {
    await rm(value.descriptorPath);
    await rm(value.selectionPath);
    const accepted = await acceptUpdate({
      ...value, publicationRoot: value.acceptedRoot, expectedDescriptorSha256: null,
      stage: async (_root, _site, baseline, parity) => {
        expect(baseline).toBe(join(value.acceptedRoot, "publications", value.candidatePublicationId));
        expect(parity).toBe("strict");
        return successfulStage(value);
      },
    });
    expect(accepted.rollback).toBeNull();
  } finally { await rm(value.repositoryRoot, { recursive: true, force: true }); }
});

test("restores the selected publication, descriptor, and stage when staging fails", async () => {
  const value = await fixture();
  try {
    await expect(acceptUpdate({
      ...value,
      expectedDescriptorSha256: value.priorDescriptorIdentity.sha256,
      stage: async () => {
        await mkdir(value.stageRoot, { recursive: true });
        await writeFile(join(value.stageRoot, "version.txt"), "partial candidate stage");
        throw new Error("injected staging failure");
      },
    })).rejects.toThrow("injected staging failure");
    expect(await readFile(value.selectionPath, "utf8")).toBe(new TextDecoder().decode(value.priorSelectionBytes));
    expect(await readFile(value.descriptorPath, "utf8")).toBe(new TextDecoder().decode(value.priorDescriptorBytes));
    expect(await readFile(join(value.stageRoot, "version.txt"), "utf8")).toBe("prior stage");
    acquireExclusiveStoreLock(new ArtifactStore(value.storeRoot)).release();
  } finally { await rm(value.repositoryRoot, { recursive: true, force: true }); }
});

test("refuses a new build without a comparison without changing the catalog, publication, or stage", async () => {
  const value = await fixture({ priorBuildId: "25153357" });
  try {
    let staging = false;
    await expect(acceptUpdate({ ...value, stage: async () => {
      staging = true;
      return successfulStage(value);
    } })).rejects.toThrow("Acceptance requires a report with a reader comparison");
    expect(staging).toBe(false);
    expect(await readFile(value.descriptorPath)).toEqual(Buffer.from(value.priorDescriptorBytes));
    expect(await readFile(value.selectionPath)).toEqual(Buffer.from(value.priorSelectionBytes));
    expect(await readFile(join(value.stageRoot, "version.txt"), "utf8")).toBe("prior stage");
  } finally { await rm(value.repositoryRoot, { recursive: true, force: true }); }
});

test("accepts the bound reader comparison, rejects a different output, and retains both releases", async () => {
  const value = await fixture({ priorBuildId: "25153357" });
  try {
    const store = new ArtifactStore(value.storeRoot);
    const baselineDir = join(value.repositoryRoot, "baseline"), nextDir = join(value.repositoryRoot, "next");
    await mkdir(baselineDir);
    await mkdir(nextDir);
    const baseline = await publicationFixture(baselineDir, "25153357", false, false, store);
    const next = await publicationFixture(nextDir, BUILD_ID, false, true, store);
    await rm(value.descriptorPath);
    const older = await publishFromPlan(store, baseline.plan, { ...baseline.options, publicationRoot: value.acceptedRoot, select: false });
    const previous: ComparisonInput = { buildId: baseline.plan.buildId, catalog: baseline.plan.catalog,
      publication: { manifest: older.manifestObject, root: older.root.reference } };
    const selection = bytes(`${canonicalJson(older.candidate)}\n`);
    const prior = { ...JSON.parse(Buffer.from(value.priorDescriptorBytes).toString()),
      ...previous, stage: { schemaVersion: "afallon.deployment.v2", publicationId: older.root.identity.sha256,
        buildId: previous.buildId, catalogId: older.catalogId, mode: older.manifest.mode, coverageComplete: older.manifest.complete,
        selectionSha256: identity(selection).sha256, publicationSha256: older.root.identity.sha256 } };
    const priorBytes = bytes(`${canonicalJson(prior)}\n`);
    await writeFile(value.descriptorPath, priorBytes);
    await writeFile(value.selectionPath, selection);

    const notes = await registerReleaseNotes(store, `Afallon ${next.plan.release.version}`);
    const plan = { ...next.plan, release: { ...next.plan.release, releaseNotes: notes.object }, comparison: { previous } };
    const published = await publishFromPlan(store, plan, { ...next.options, select: false });
    const current: ComparisonInput = { buildId: plan.buildId, catalog: plan.catalog,
      publication: { manifest: published.manifestObject, root: published.root.reference } };
    const oldReport = validateUpdateReport(await Bun.file(value.reportPath).json());
    const { bytes: resourceBytes, sha256 } = published.manifest.updates![0]!.resource;
    const report: UpdateReport = { ...oldReport, schemaVersion: "compendium.update-report.v3", releaseVersion: plan.release.version,
      artifacts: { ...oldReport.artifacts, releaseNotes: { buildId: BUILD_ID, content: notes.manifest },
        catalog: { buildId: BUILD_ID, content: plan.catalog.manifest }, publication: { buildId: BUILD_ID, content: published.manifestObject } },
      readerComparison: { current, previous, resource: { bytes: resourceBytes, sha256 } } };
    await writeFile(value.reportPath, canonicalJson({ ...report, readerComparison: { ...report.readerComparison, resource: older.root.identity } }));
    await expect(acceptUpdate({ ...value, stage: async () => { throw new Error("stage should not run"); } })).rejects.toThrow("Update report does not match the published reader comparison");
    expect(await readFile(value.descriptorPath)).toEqual(Buffer.from(priorBytes));
    expect(await readFile(value.selectionPath)).toEqual(Buffer.from(selection));
    expect(await readFile(join(value.stageRoot, "version.txt"), "utf8")).toBe("prior stage");

    await writeFile(value.reportPath, canonicalJson(report));
    const accepted = await acceptUpdate({ ...value, stage: async () => successfulStage({ ...value, candidatePublicationId: published.root.identity.sha256 }) });
    expect(accepted.publication.root.sha256).toBe(published.root.identity.sha256);
    expect(accepted.rollback?.publicationId).toBe(older.root.identity.sha256);
    const roots = await acceptedReleaseRoots(store);
    for (const reference of [previous.catalog.manifest, previous.catalog.object, previous.publication.manifest, current.catalog.object, report.readerComparison.resource]) {
      expect(roots.roots.some(({ identity: entry, strict }) => entry.sha256 === reference.sha256 && strict)).toBe(true);
    }

    // The same game version is published again and carries over the comparison that readers already see.
    const { comparison: _comparison, ...samePlan } = plan;
    const republish = async (updates: Array<{ sha256: string; bytes: number }>) => {
      const output = await publishFromPlan(store, { ...samePlan, publishedUpdates: updates }, { ...next.options, select: false });
      await writeFile(value.reportPath, canonicalJson({ ...oldReport, releaseVersion: plan.release.version, previous: report.current,
        artifacts: { ...report.artifacts, publication: { buildId: BUILD_ID, content: output.manifestObject } } }));
      return acceptUpdate({ ...value, stage: async () => successfulStage({ ...value, candidatePublicationId: output.root.identity.sha256 }) });
    };
    const shown = await Bun.file(store.objectPath(sha256)).json();
    const foreign = await store.putBytes(bytes(canonicalJson({ ...shown, previous: { buildId: "25000000", catalogId: "e".repeat(64), version: "0.1" } })));
    await expect(republish([{ sha256: foreign.sha256, bytes: foreign.bytes }])).rejects.toThrow("does not carry over exactly");
    expect((await republish([{ sha256, bytes: resourceBytes }])).buildId).toBe(BUILD_ID);
  } finally { await rm(value.repositoryRoot, { recursive: true, force: true }); }
}, 30_000);

test("rejects a publication whose release is not the release of the update report", async () => {
  const cases: Array<[FixtureOptions, string]> = [
    [{ publishedVersion: "0.16.1" }, "does not match update report release 0.16.2"],
    [{ publishedReleaseNotes: "other" }, "release notes do not match"],
    // The plan names the reviewed release notes, but the root links another article.
    [{ publishedArticle: "https://store.steampowered.com/news/app/2597810/view/1844115010501029" }, "release does not match its plan and release notes"],
    [{ dataDate: "2999-01-01" }, "is after the acceptance date"],
  ];
  for (const [options, message] of cases) {
    const value = await fixture(options);
    try {
      let stageCalls = 0;
      await expect(acceptUpdate({ ...value, stage: async () => { stageCalls++; return successfulStage(value); } })).rejects.toThrow(message);
      expect(stageCalls).toBe(0);
      expect(await readFile(value.descriptorPath, "utf8")).toBe(new TextDecoder().decode(value.priorDescriptorBytes));
    } finally { await rm(value.repositoryRoot, { recursive: true, force: true }); }
  }
});

test("rejects incomplete report evidence before staging", async () => {
  const value = await fixture();
  try {
    const report = JSON.parse(await readFile(value.reportPath, "utf8")) as UpdateReport;
    report.checks = report.checks.slice(1);
    await writeFile(value.reportPath, `${canonicalJson(report)}\n`);
    let stageCalls = 0;
    await expect(acceptUpdate({ ...value, stage: async () => { stageCalls++; return successfulStage(value); } })).rejects.toThrow();
    expect(stageCalls).toBe(0);
    expect(await readFile(value.selectionPath, "utf8")).toBe(new TextDecoder().decode(value.priorSelectionBytes));
    expect(await readFile(value.descriptorPath, "utf8")).toBe(new TextDecoder().decode(value.priorDescriptorBytes));
    expect(await readFile(join(value.stageRoot, "version.txt"), "utf8")).toBe("prior stage");
  } finally { await rm(value.repositoryRoot, { recursive: true, force: true }); }
});
