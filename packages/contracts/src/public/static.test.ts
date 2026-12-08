import { expect, test } from "bun:test";
import { Assert } from "typebox/value";
import { CatalogPlanSchema } from "../catalog/plans";
import {
  StaticCoverageSchema,
  PublicationPlanSchema,
  StaticRootManifestSchema,
  assertPublicationPresentation,
  assertStaticResourceIdentity,
  type StaticCoverage,
  type StaticRootManifest,
} from "./index";

const reference = { path: "resources/value.json", sha256: "a".repeat(64), bytes: 10, schemaId: "compendium.static-coverage.v4" };
const release = { version: "0.16.2.1", dataDate: "2026-09-28", patchNotes: { title: "Afallon 0.16.2.1", url: "https://store.steampowered.com/news/app/2597810/view/1844115010501029", date: "2026-09-21" } };
const root: StaticRootManifest = {
  schemaVersion: "compendium.static-root.v9",
  buildId: "build",
  catalogId: "b".repeat(64),
  mode: "preview",
  complete: false,
  release,
  world: { mapSpaceId: "world", label: "Afallon", bounds: { min: { x: 0, y: 0 }, max: { x: 1, y: 1 } }, offsets: [{ mapSpaceId: "world", worldX: 0, worldY: 0, source: "native", status: "placed" }], unplacedMapSpaceIds: [] },
  maps: [],
  kinds: [{ kind: "items", label: "Item", plural: "Items", route: "items", icon: "item", pages: true, list: true, searchable: true, columns: [], facets: [] }],
  lists: { items: [{ ...reference, schemaId: "compendium.static-kind-list.v8" }] },
  search: [{ ...reference, schemaId: "compendium.static-search.v6" }],
  coverage: reference,
  exclusions: { ...reference, schemaId: "compendium.static-exclusions.v2" },
};
const coverage: StaticCoverage = {
  schemaVersion: "compendium.static-coverage.v4",
  buildId: root.buildId,
  catalogId: root.catalogId,
  pages: [{ kind: "items", count: 1 }],
  mapCount: 1,
  placementCount: 1,
  gaps: [{ gap: "itemWithoutSource", pages: [{ key: "items:1", kind: "items", name: "Peasant Gloves", slug: "peasant-gloves" }] }],
};

test("rejects mismatched build, catalog, schema, and resource identities", () => {
  Assert(StaticRootManifestSchema, root);
  Assert(StaticCoverageSchema, coverage);
  expect(() => assertStaticResourceIdentity(root, { ...coverage, buildId: "other" })).toThrow("build mismatch");
  expect(() => assertStaticResourceIdentity(root, { ...coverage, catalogId: "c".repeat(64) })).toThrow("catalog mismatch");
  expect(() => Assert(StaticCoverageSchema, { ...coverage, schemaVersion: "compendium.static-coverage.v1" })).toThrow();
  expect(() => Assert(StaticRootManifestSchema, { ...root, coverage: { ...root.coverage, sha256: "not-a-hash" } })).toThrow();
  // The root links only the store article of a Steam news item, never another site.
  expect(() => Assert(StaticRootManifestSchema, { ...root, release: { ...release, patchNotes: { ...release.patchNotes, url: "https://example.com/news/app/2597810/view/1" } } })).toThrow();
});

test("publication plans accept only immutable inputs and one reviewed captured map space", () => {
  const content = { sha256: "a".repeat(64), bytes: 10 };
  const catalogPlan = { schemaVersion: "compendium.catalog-plan.v2", buildId: "build", scans: [content], canonicalTarget: { manifest: content, targetIdentity: "current-scene" }, spatialProfile: content, imagery: [content], coverageReview: content, mechanicsRules: content };
  Assert(CatalogPlanSchema, catalogPlan);
  expect(() => Assert(CatalogPlanSchema, { ...catalogPlan, catalogPath: "normalized.sqlite" })).toThrow();
  const ambiguousCatalogPlan: Partial<typeof catalogPlan> = { ...catalogPlan };
  delete ambiguousCatalogPlan.canonicalTarget;
  expect(() => Assert(CatalogPlanSchema, ambiguousCatalogPlan)).toThrow();
  const plan = { schemaVersion: "compendium.publish-plan.v3", buildId: "build", catalog: { manifest: content, object: content, catalogId: "b".repeat(64) }, mode: "preview", presentation: content, release: { version: "0.16.2.1", dataDate: "2026-09-28", releaseNotes: content } };
  Assert(PublicationPlanSchema, plan);
  expect(() => Assert(PublicationPlanSchema, { ...plan, catalogPath: "catalog.sqlite" })).toThrow();
  expect(() => Assert(PublicationPlanSchema, { ...plan, release: { ...plan.release, dataDate: "28 September 2026" } })).toThrow();
  const presentation = { schemaVersion: "compendium.publication-presentation.v3", buildId: "build", catalogId: "b".repeat(64), worldOffsets: [{ mapSpaceId: "world-surface", worldX: 0, worldY: 0, source: "native", status: "placed" }], spatialBounds: [{ mapSpaceId: "world-surface", minX: 0, minY: 0, maxX: 1, maxY: 1 }], capturedMapSpaceIds: ["world-surface"], exclusions: [], unreleasedContent: [] };
  assertPublicationPresentation(presentation);
  expect(() => assertPublicationPresentation({ ...presentation, capturedMapSpaceIds: ["world-surface", "interior"] })).toThrow();
});

test("each reviewed exclusion names a key, a known reason, and its evidence once", () => {
  const presentation = { schemaVersion: "compendium.publication-presentation.v3", buildId: "build", catalogId: "b".repeat(64), worldOffsets: [{ mapSpaceId: "world", worldX: 0, worldY: 0, source: "native", status: "placed" }], spatialBounds: [{ mapSpaceId: "world", minX: 0, minY: 0, maxX: 1, maxY: 1 }], capturedMapSpaceIds: [], unreleasedContent: [] };
  const scytheTest = { key: "items:220", reason: "test-record", evidence: "The internal name Scythe test marks a test record." };
  assertPublicationPresentation({ ...presentation, exclusions: [scytheTest] });
  expect(() => assertPublicationPresentation({ ...presentation, exclusions: [{ key: scytheTest.key, reason: scytheTest.reason }] })).toThrow();
  expect(() => assertPublicationPresentation({ ...presentation, exclusions: [{ ...scytheTest, evidence: "" }] })).toThrow();
  expect(() => assertPublicationPresentation({ ...presentation, exclusions: [{ ...scytheTest, reason: "missing-source" }] })).toThrow();
  expect(() => assertPublicationPresentation({ ...presentation, exclusions: [scytheTest, { ...scytheTest, reason: "appearance-option" }] })).toThrow("Publication exclusions repeat a key: items:220.");
  expect(() => assertPublicationPresentation({ ...presentation, exclusions: [scytheTest], schemaVersion: "compendium.publication-presentation.v1" })).toThrow();
});

test("unreleased content groups name each seed once and never a reviewed exclusion", () => {
  const presentation = { schemaVersion: "compendium.publication-presentation.v3", buildId: "build", catalogId: "b".repeat(64),
    worldOffsets: [{ mapSpaceId: "world", worldX: 0, worldY: 0, source: "native", status: "placed" }],
    spatialBounds: [{ mapSpaceId: "world", minX: 0, minY: 0, maxX: 1, maxY: 1 }], capturedMapSpaceIds: [], exclusions: [] };
  const sylvan = { id: "sylvan-thickets", label: "Sylvan Thickets", evidence: "The 0.16.7 patch notes say the region did not ship.", seeds: ["npcs:600", "npcs:601"] };
  assertPublicationPresentation({ ...presentation, unreleasedContent: [sylvan] });
  expect(() => assertPublicationPresentation(presentation)).toThrow();
  expect(() => assertPublicationPresentation({ ...presentation, unreleasedContent: [{ ...sylvan, seeds: [] }] })).toThrow();
  expect(() => assertPublicationPresentation({ ...presentation, unreleasedContent: [{ ...sylvan, evidence: "" }] })).toThrow();
  expect(() => assertPublicationPresentation({ ...presentation, unreleasedContent: [{ ...sylvan, id: "Sylvan Thickets" }] })).toThrow();
  expect(() => assertPublicationPresentation({ ...presentation, unreleasedContent: [sylvan, { ...sylvan, seeds: ["npcs:602"] }] })).toThrow("Unreleased content groups repeat an id: sylvan-thickets.");
  expect(() => assertPublicationPresentation({ ...presentation, unreleasedContent: [{ ...sylvan, seeds: ["npcs:600", "npcs:600"] }] })).toThrow("Unreleased content seed npcs:600 is named by group sylvan-thickets twice.");
  expect(() => assertPublicationPresentation({ ...presentation, unreleasedContent: [sylvan, { ...sylvan, id: "stonefield-basin", seeds: ["npcs:601"] }] })).toThrow("Unreleased content seed npcs:601 is named by groups sylvan-thickets and stonefield-basin.");
  const reviewed = { key: "npcs:600", reason: "unplaced-record", evidence: "The NPC has no placement." };
  expect(() => assertPublicationPresentation({ ...presentation, exclusions: [reviewed], unreleasedContent: [sylvan] })).toThrow("Unreleased content group sylvan-thickets seeds a reviewed exclusion: npcs:600.");
});

test("reviewed effect display names require evidence and unique effect keys", () => {
  const presentation = { schemaVersion: "compendium.publication-presentation.v3", buildId: "build", catalogId: "b".repeat(64),
    worldOffsets: [{ mapSpaceId: "world", worldX: 0, worldY: 0, source: "native", status: "placed" }],
    spatialBounds: [{ mapSpaceId: "world", minX: 0, minY: 0, maxX: 1, maxY: 1 }], capturedMapSpaceIds: [], exclusions: [], unreleasedContent: [] };
  assertPublicationPresentation(presentation);
  const reviewed = { key: "effects:280", name: "Challenge Progress", evidence: "Challenge stone objective and world action evidence." };
  assertPublicationPresentation({ ...presentation, effectDisplayNames: [reviewed] });
  expect(() => assertPublicationPresentation({ ...presentation, effectDisplayNames: [{ ...reviewed, evidence: "" }] })).toThrow();
  expect(() => assertPublicationPresentation({ ...presentation, effectDisplayNames: [{ ...reviewed, key: "items:280" }] })).toThrow();
  expect(() => assertPublicationPresentation({ ...presentation, effectDisplayNames: [reviewed, reviewed] })).toThrow("Publication effect display names repeat a key: effects:280.");
});

test("reviewed place merges require evidence and cannot claim a source address twice", () => {
  const presentation = { schemaVersion: "compendium.publication-presentation.v3", buildId: "build", catalogId: "b".repeat(64),
    worldOffsets: [{ mapSpaceId: "world", worldX: 0, worldY: 0, source: "native", status: "placed" }],
    spatialBounds: [{ mapSpaceId: "world", minX: 0, minY: 0, maxX: 1, maxY: 1 }], capturedMapSpaceIds: [], exclusions: [], unreleasedContent: [] };
  const woods = { sceneKey: "scenes:3", regionKey: "regions:Coalway woods", canonicalSlug: "coalway-woods", previousRegionSlug: "coalway-woods-overworld-zone" };
  expect(() => assertPublicationPresentation({ ...presentation, placeMerges: [woods] })).toThrow();
  const reviewed = { ...woods, evidence: "The unmapped scene and captured major region are one destination." };
  assertPublicationPresentation({ ...presentation, placeMerges: [reviewed] });
  expect(() => assertPublicationPresentation({ ...presentation, placeMerges: [reviewed, reviewed] })).toThrow("repeat a key");
  expect(() => assertPublicationPresentation({ ...presentation, placeMerges: [{ ...reviewed, canonicalSlug: reviewed.previousRegionSlug }] })).toThrow("repeat a slug");
});
