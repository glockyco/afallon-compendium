import { Type, type Static, type TSchema } from "typebox";
import { Assert } from "typebox/value";
import { schemaRegistry } from "../schema-registry";
import { ContentIdentitySchema } from "../lifecycle";
import { ComparisonPlanSchema } from "../comparison-inputs";
import { ArtRefSchema, EntityRefSchema, PublicKindEntrySchema, PublicPageKindSchema, STATIC_COMPENDIUM_SCHEMAS, artEdges, isStaticDocument, type EntityRef, type StaticCompendiumResource } from "./documents";
import { StaticUpdateIndexSchema, StaticUpdateSchema, type StaticUpdate } from "./updates";
import { calendarDate, count, hash, number, point, position, publicMarkerCategory, resourceReference, steamArticleUrl, text, url, PublicAlternativeSchema, PublicLevelRangeSchema, PublicLevelSchema, StaticResourceIdentityFields, StaticResourceReferenceSchema, type StaticResourceReference } from "./primitives";
import { PUBLIC_MARKER_CATEGORY_LABELS } from "./marker-categories";
export { publicMarkerCategory, PublicAlternativeSchema, PublicLevelRangeSchema, PublicLevelSchema, StaticResourceReferenceSchema, resourceReference, type PublicAlternative, type PublicLevel, type PublicLevelRange, type StaticResourceReference } from "./primitives";

export const PublicAffineSchema = Type.Object({ origin: point, xAxis: point, yAxis: point }, { additionalProperties: false });
export type PublicAffine = Static<typeof PublicAffineSchema>;

const publicTravelDestinationStatus = Type.Union([Type.Literal("resolved"), Type.Literal("unresolved")]);
export const PublicTravelDestinationSchema = Type.Object({
  status: publicTravelDestinationStatus,
  reason: Type.Optional(text),
  mapSpaceId: Type.Optional(text),
  placementId: Type.Optional(text),
  position: Type.Optional(position),
}, { additionalProperties: false });
export type PublicTravelDestination = Static<typeof PublicTravelDestinationSchema>;

export const PublicTravelSchema = Type.Object({
  transitionId: text,
  enabled: Type.Boolean(),
  destination: PublicTravelDestinationSchema,
}, { additionalProperties: false });
export type PublicTravel = Static<typeof PublicTravelSchema>;

const publicPatrolPathStatus = Type.Union([Type.Literal("resolved"), Type.Literal("unresolved")]);
export const PublicPatrolPathSchema = Type.Object({
  name: text,
  status: publicPatrolPathStatus,
  reason: Type.Optional(text),
  looping: Type.Optional(Type.Boolean()),
  groupPatrol: Type.Optional(Type.Boolean()),
  groupSpacing: Type.Optional(number),
  poiRadius: Type.Optional(number),
  points: Type.Optional(Type.Array(position, { minItems: 1 })),
}, { additionalProperties: false });
export type PublicPatrolPath = Static<typeof PublicPatrolPathSchema>;

export const PublicMovementOwnerSchema = Type.Union([
  Type.Object({
    kind: Type.Literal("npcBehavior"),
    entityKey: text,
    phaseIndex: count,
    behaviorIndex: count,
    chance: number,
  }, { additionalProperties: false }),
  Type.Object({ kind: Type.Literal("spawnerOverride") }, { additionalProperties: false }),
]);
export type PublicMovementOwner = Static<typeof PublicMovementOwnerSchema>;

const publicMovementBase = { owner: PublicMovementOwnerSchema };
export const PublicRoamingMovementSchema = Type.Object({
  ...publicMovementBase,
  kind: Type.Literal("roaming"),
  distance: number,
  aroundSpawner: Type.Boolean(),
  usePois: Type.Boolean(),
  poiPathName: Type.Optional(text),
  poiPath: Type.Optional(PublicPatrolPathSchema),
  poiRoamRadius: Type.Optional(number),
}, { additionalProperties: false });
export type PublicRoamingMovement = Static<typeof PublicRoamingMovementSchema>;

export const PublicPatrolMovementSchema = Type.Object({
  ...publicMovementBase,
  kind: Type.Literal("patrol"),
  randomPath: Type.Boolean(),
  paths: Type.Array(PublicPatrolPathSchema, { minItems: 1 }),
}, { additionalProperties: false });
export type PublicPatrolMovement = Static<typeof PublicPatrolMovementSchema>;

export const PublicMovementSchema = Type.Union([PublicRoamingMovementSchema, PublicPatrolMovementSchema]);
export type PublicMovement = Static<typeof PublicMovementSchema>;

export const PublicPlacementSchema = Type.Object({
  placementId: text, mapSpaceId: text, position, height: number, label: text,
  categories: Type.Array(publicMarkerCategory, { minItems: 1, uniqueItems: true }),
  level: Type.Optional(PublicLevelSchema),
  alternative: Type.Optional(PublicAlternativeSchema),
  entityKeys: Type.Array(text, { uniqueItems: true }),
  itemKeys: Type.Array(text, { uniqueItems: true }),
  searchText: text,
  areas: Type.Array(Type.Array(position, { minItems: 3 })),
  movement: Type.Array(PublicMovementSchema),
  travelEnabled: Type.Optional(Type.Boolean()),
  travel: Type.Optional(PublicTravelSchema),
}, { additionalProperties: false });
export type PublicPlacement = Static<typeof PublicPlacementSchema>;

const publicRegionShape = Type.Union([Type.Literal("box"), Type.Literal("sphere")]);
export const PublicRegionSchema = Type.Object({
  id: text,
  mapSpaceId: text,
  name: text,
  shape: publicRegionShape,
  polygon: Type.Array(position, { minItems: 3 }),
}, { additionalProperties: false });
export type PublicRegion = Static<typeof PublicRegionSchema>;

export const PublicWorldOffsetSchema = Type.Object({
  mapSpaceId: text,
  worldX: number,
  worldY: number,
  source: Type.Union([Type.Literal("native"), Type.Literal("reviewed")]),
  status: Type.Literal("placed"),
}, { additionalProperties: false });
export type PublicWorldOffset = Static<typeof PublicWorldOffsetSchema>;

export const PublicWorldSchema = Type.Object({
  mapSpaceId: text,
  label: text,
  bounds: Type.Object({ min: point, max: point }, { additionalProperties: false }),
  offsets: Type.Array(PublicWorldOffsetSchema, { minItems: 1 }),
  unplacedMapSpaceIds: Type.Array(text, { uniqueItems: true }),
}, { additionalProperties: false });
export type PublicWorld = Static<typeof PublicWorldSchema>;

export const PublicTileSchema = Type.Object({
  z: Type.Integer(), x: Type.Integer(), y: Type.Integer(),
  url, sha256: hash, bytes: count,
  width: Type.Integer({ minimum: 1 }), height: Type.Integer({ minimum: 1 }),
  state: Type.Union([Type.Literal("captured"), Type.Literal("empty"), Type.Literal("partial")]),
}, { additionalProperties: false });
export type PublicTile = Static<typeof PublicTileSchema>;

// A map's imagery is one or more pyramids on the world lattice. `captured` is rendered by this
// project from the game build; `game-map` is the texture the game itself draws for that zone,
// registered through the zone's own world-to-map conversion.
export const PublicTileLayerSchema = Type.Object({
  id: text, mapSpaceId: text, label: text,
  kind: Type.Union([Type.Literal("captured"), Type.Literal("game-map")]),
  tileSize: Type.Literal(256), minZoom: Type.Integer(), maxZoom: Type.Integer(),
  extent: Type.Tuple([number, number, number, number]),
  tiles: Type.Array(PublicTileSchema, { minItems: 1 }),
}, { additionalProperties: false });
export type PublicTileLayer = Static<typeof PublicTileLayerSchema>;



const guidePlacementIds = Type.Array(text, { uniqueItems: true });
const guideDescription = Type.Optional(Type.String({ minLength: 1 }));

const publicMapSchema = Type.Object({
  mapSpaceId: text, label: text,
  levelRange: Type.Optional(PublicLevelRangeSchema),
  bounds: Type.Object({ min: point, max: point }, { additionalProperties: false }),
}, { additionalProperties: false });

export const PUBLICATION_SCHEMA_VERSION = "compendium.publication.v15";

export const PublicationDataSchema = Type.Object({
  schemaVersion: Type.Literal(PUBLICATION_SCHEMA_VERSION), buildId: text,
  mode: Type.Union([Type.Literal("preview"), Type.Literal("release")]),
  world: PublicWorldSchema,
  maps: Type.Array(publicMapSchema, { minItems: 1 }),
  placements: Type.Array(PublicPlacementSchema),
  regions: Type.Array(PublicRegionSchema),
  tileLayers: Type.Array(PublicTileLayerSchema, { minItems: 1 }),
}, { additionalProperties: false });
export type PublicationData = Static<typeof PublicationDataSchema>;

export const StaticMapSummarySchema = Type.Object({
  mapSpaceId: text,
  label: text,
  bounds: Type.Object({ min: point, max: point }, { additionalProperties: false }),
  parts: Type.Array(resourceReference("compendium.static-map.v4"), { minItems: 1 }),
  optionalGeometry: Type.Array(resourceReference("compendium.static-geometry.v1")),
  imagery: resourceReference("compendium.static-imagery.v2"),
}, { additionalProperties: false });
export type StaticMapSummary = Static<typeof StaticMapSummarySchema>;

// The game release that the publication describes. `dataDate` is the day on which the operator published the data.
// The patch notes come from the release notes evidence of the update report, so the version and the article name
// the same release.
export const PublicReleaseSchema = Type.Object({
  version: text,
  dataDate: calendarDate,
  patchNotes: Type.Object({ title: text, url: steamArticleUrl, date: calendarDate }, { additionalProperties: false }),
}, { additionalProperties: false });
export type PublicRelease = Static<typeof PublicReleaseSchema>;

const placeSlug = Type.String({ pattern: "^[a-z0-9]+(?:-[a-z0-9]+)*$" });
const PlaceMergeFields = {
  sceneKey: Type.String({ pattern: "^scenes:[0-9]+$" }),
  regionKey: Type.String({ pattern: "^regions:.+$" }),
  canonicalSlug: placeSlug,
  previousRegionSlug: placeSlug,
};
const PlaceMergeSchema = Type.Object(PlaceMergeFields, { additionalProperties: false });
export type PlaceMerge = Static<typeof PlaceMergeSchema>;
const PublicationPlaceMergeSchema = Type.Object({ ...PlaceMergeFields, evidence: text }, { additionalProperties: false });
export type PublicationPlaceMerge = Static<typeof PublicationPlaceMergeSchema>;

export function assertDistinctPlaceMerges(merges: readonly PlaceMerge[]): void {
  const keys = new Set<string>(), slugs = new Set<string>();
  for (const { sceneKey, regionKey, canonicalSlug, previousRegionSlug } of merges) {
    for (const key of [sceneKey, regionKey]) {
      if (keys.has(key)) throw new Error(`Reviewed place merges repeat a key: ${key}.`);
      keys.add(key);
    }
    for (const slug of [canonicalSlug, previousRegionSlug]) {
      if (slugs.has(slug)) throw new Error(`Reviewed place merges repeat a slug: ${slug}.`);
      slugs.add(slug);
    }
  }
}

export const StaticRootManifestSchema = Type.Object({
  schemaVersion: Type.Literal("compendium.static-root.v9"),
  ...StaticResourceIdentityFields,
  mode: Type.Union([Type.Literal("preview"), Type.Literal("release")]),
  complete: Type.Boolean(),
  release: PublicReleaseSchema,
  world: PublicWorldSchema,
  maps: Type.Array(StaticMapSummarySchema),
  kinds: Type.Array(PublicKindEntrySchema, { minItems: 1 }),
  lists: Type.Record(Type.String({ pattern: "^[a-z][A-Za-z]*$" }), Type.Array(resourceReference("compendium.static-kind-list.v8"), { minItems: 1 })),
  search: Type.Array(resourceReference("compendium.static-search.v6"), { minItems: 1 }),
  coverage: resourceReference("compendium.static-coverage.v4"),
  exclusions: resourceReference("compendium.static-exclusions.v2"),
  updates: Type.Optional(StaticUpdateIndexSchema),
  placeMerges: Type.Optional(Type.Array(PlaceMergeSchema, { minItems: 1 })),
}, { additionalProperties: false });
export type StaticRootManifest = Static<typeof StaticRootManifestSchema>;

// A placement as a tuple: id, position, height, label, categories, page keys, item set, level, travel enabled, area
// radius, and random choice. The item set is the index of the placement's item keys in the `itemSets` of its map part,
// or null when the placement gives no item. Containers of one loot table share one set.
export const PublicEssentialPlacementSchema = Type.Tuple([
  text, position, number, text,
  Type.Array(publicMarkerCategory, { minItems: 1, uniqueItems: true }),
  Type.Array(text, { uniqueItems: true }), Type.Union([count, Type.Null()]),
  Type.Union([PublicLevelSchema, Type.Null()]),
  Type.Union([Type.Boolean(), Type.Null()]),
  Type.Union([Type.Number({ exclusiveMinimum: 0 }), Type.Null()]),
  Type.Union([PublicAlternativeSchema, Type.Null()]),
]);
export type PublicEssentialPlacement = Static<typeof PublicEssentialPlacementSchema>;

export function expandEssentialPlacement(value: PublicEssentialPlacement, mapSpaceId: string, itemSets: readonly (readonly string[])[]): PublicPlacement {
  const [placementId, position, height, label, categories, entityKeys, itemSet, level, travelEnabled, areaRadius, alternative] = value;
  const itemKeys = itemSet === null ? [] : itemSets[itemSet];
  if (itemKeys === undefined) throw new Error(`Placement ${placementId} names the missing item set ${itemSet}.`);
  const areas: PublicPlacement["areas"] = areaRadius === null ? [] : [Array.from({ length: 48 }, (_, index) => {
    const angle = index * Math.PI * 2 / 48;
    return [position[0] + areaRadius * Math.cos(angle), position[1] + areaRadius * Math.sin(angle)];
  })];
  return { placementId, mapSpaceId, position, height, label, categories, entityKeys, itemKeys: [...itemKeys],
    ...(level === null ? {} : { level }), ...(alternative === null ? {} : { alternative }), ...(travelEnabled === null ? {} : { travelEnabled }), searchText: [label, ...categories.map((category) => PUBLIC_MARKER_CATEGORY_LABELS[category])].join(" "), areas, movement: [] };
}

export const StaticMapShardSchema = Type.Object({
  schemaVersion: Type.Literal("compendium.static-map.v4"),
  ...StaticResourceIdentityFields,
  mapSpaceId: text,
  part: count,
  itemSets: Type.Array(Type.Array(text, { minItems: 1, uniqueItems: true })),
  placements: Type.Array(PublicEssentialPlacementSchema),
  regions: Type.Array(PublicRegionSchema),
}, { additionalProperties: false });
export type StaticMapShard = Static<typeof StaticMapShardSchema>;

export const StaticGeometrySchema = Type.Object({
  schemaVersion: Type.Literal("compendium.static-geometry.v1"),
  ...StaticResourceIdentityFields,
  mapSpaceId: text,
  part: count,
  placements: Type.Array(Type.Object({
    placementId: text,
    movement: PublicPlacementSchema.properties.movement,
    travel: PublicPlacementSchema.properties.travel,
  }, { additionalProperties: false })),
  connections: Type.Array(Type.Object({
    transitionId: text,
    sourcePlacementId: Type.Union([text, Type.Null()]),
    destinationMapSpaceId: Type.Union([text, Type.Null()]),
    kind: text,
  }, { additionalProperties: false })),
}, { additionalProperties: false });
export type StaticGeometry = Static<typeof StaticGeometrySchema>;

// The facts that readers expect and that some pages lack. `itemWithoutSource`: no known way to get the item.
// `npcWithoutLocation`: no scanned spawner places the creature, which is not an adventurer. `npcWithoutLevel`: the creature has a location but no
// published level. `placeWithoutMap`: no reviewed game map shows the place. `unresolvedReference`: the page names
// something that has no record. `recipeWithoutTeacher`: the recipe is not learned by default, and no captured item action
// teaches it; other sources can still teach it. `recipeWithoutProduct`: the recipe makes no published item. A recipe gap
// links the Crafting section of the product, or the recipe row of the skill page.
export const COVERAGE_GAP_VALUES = ["itemWithoutSource", "itemAdventurerOnly", "npcWithoutLocation", "npcWithoutLevel", "placeWithoutMap", "unresolvedReference", "recipeWithoutTeacher", "recipeWithoutProduct"] as const;
export type CoverageGap = typeof COVERAGE_GAP_VALUES[number];

// What the publication covers, for readers: the pages of each kind, the maps and their locations, and for each gap
// the pages that it affects. Page references carry no icon, because the coverage page lists names only.
export const StaticCoverageSchema = Type.Object({
  schemaVersion: Type.Literal("compendium.static-coverage.v4"),
  ...StaticResourceIdentityFields,
  pages: Type.Array(Type.Object({ kind: PublicPageKindSchema, count }, { additionalProperties: false })),
  mapCount: count, placementCount: count,
  gaps: Type.Array(Type.Object({
    gap: Type.Union([Type.Literal("itemWithoutSource"), Type.Literal("itemAdventurerOnly"), Type.Literal("npcWithoutLocation"), Type.Literal("npcWithoutLevel"), Type.Literal("placeWithoutMap"), Type.Literal("unresolvedReference"), Type.Literal("recipeWithoutTeacher"), Type.Literal("recipeWithoutProduct")]),
    pages: Type.Array(EntityRefSchema, { minItems: 1 }),
  }, { additionalProperties: false })),
}, { additionalProperties: false });
export type StaticCoverage = Static<typeof StaticCoverageSchema>;

// Why the reviewed exclusion list keeps a catalog record out of the publication. Each reason needs direct evidence of
// the record's kind. A missing source is not a reason, because source capture is incomplete.
const exclusionReason = Type.Union([
  Type.Literal("test-record"), Type.Literal("appearance-option"), Type.Literal("unplaced-record"),
  Type.Literal("unloadable-scene"), Type.Literal("character-creation-scene"), Type.Literal("progress-flag"),
  Type.Literal("content-free-record"),
]);
export type ExclusionReason = Static<typeof exclusionReason>;

// A record that an unreleased content group withholds: one of the group's reviewed seeds, or a dependent that only
// withheld records provide.
const unreleasedExclusion = Type.Object({
  key: text, reason: Type.Literal("unreleased-content"), group: Type.String({ pattern: "^[a-z0-9]+(?:-[a-z0-9]+)*$" }),
  role: Type.Union([Type.Literal("seed"), Type.Literal("dependent")]),
}, { additionalProperties: false });
export type UnreleasedExclusion = Static<typeof unreleasedExclusion>;

// The records that the publication leaves out, with their reasons. Derived placement copies also record
// their matching host object, so staging can distinguish intentional deduplication from missing map content.
// The site does not load this audit resource.
export const StaticExclusionsSchema = Type.Object({
  schemaVersion: Type.Literal("compendium.static-exclusions.v2"),
  ...StaticResourceIdentityFields,
  exclusions: Type.Array(Type.Union([Type.Object({ key: text, reason: exclusionReason }, { additionalProperties: false }), unreleasedExclusion])),
  placementCopies: Type.Optional(Type.Array(Type.Object({ placementId: text, hostPlacementId: text }, { additionalProperties: false }))),
}, { additionalProperties: false });
export type StaticExclusions = Static<typeof StaticExclusionsSchema>;

export const StaticImagerySchema = Type.Object({
  schemaVersion: Type.Literal("compendium.static-imagery.v2"),
  ...StaticResourceIdentityFields,
  mapSpaceId: text,
  defaultLayerId: text,
  layers: Type.Array(Type.Object({
    ...PublicTileLayerSchema.properties,
    tiles: Type.Array(Type.Object({ ...PublicTileSchema.properties, schemaId: Type.Literal("image/webp") }, { additionalProperties: false }), { minItems: 1 }),
  }, { additionalProperties: false }), { minItems: 1 }),
}, { additionalProperties: false });
export type StaticImagery = Static<typeof StaticImagerySchema>;

export interface StaticIdentityContract {
  buildId: string;
  catalogId: string;
}

export function assertStaticResourceIdentity(expected: StaticIdentityContract, resource: StaticIdentityContract): void {
  if (resource.buildId !== expected.buildId) throw new Error(`Static resource build mismatch: expected ${expected.buildId}, received ${resource.buildId}.`);
  if (resource.catalogId !== expected.catalogId) throw new Error(`Static resource catalog mismatch: expected ${expected.catalogId}, received ${resource.catalogId}.`);
}

// A Steam news item as the Steam news API returns it. The publication reads only these fields. Steam adds others.
export const SteamNewsItemSchema = Type.Object({
  gid: Type.String({ pattern: "^[1-9][0-9]*$" }),
  title: text,
  appid: Type.Integer({ minimum: 1 }),
  date: Type.Integer({ minimum: 1 }),
});
export type SteamNewsItem = Static<typeof SteamNewsItemSchema>;

/** The public store article of a Steam news item, with the UTC day of its publication. */
export function steamPatchNotes(item: SteamNewsItem): PublicRelease["patchNotes"] {
  return { title: item.title, url: `https://store.steampowered.com/news/app/${item.appid}/view/${item.gid}`, date: new Date(item.date * 1000).toISOString().slice(0, 10) };
}

/** True when a `YYYY-MM-DD` value names a real day, such as 2026-09-28 and not 2026-02-30. */
export function isCalendarDate(value: string): boolean {
  const time = Date.parse(`${value}T00:00:00Z`);
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value;
}

export const PublicationPlanSchema = Type.Object({
  schemaVersion: Type.Literal("compendium.publish-plan.v3"),
  buildId: text,
  catalog: Type.Object({ manifest: ContentIdentitySchema, object: ContentIdentitySchema, catalogId: hash }, { additionalProperties: false }),
  mode: Type.Union([Type.Literal("preview"), Type.Literal("release")]),
  presentation: ContentIdentitySchema,
  // `releaseNotes` is the registered Steam news item that the update report names as its release notes.
  release: Type.Object({ version: text, dataDate: calendarDate, releaseNotes: ContentIdentitySchema }, { additionalProperties: false }),
  comparison: Type.Optional(ComparisonPlanSchema),
  // The comparisons that the accepted publication already shows, as registered `compendium.static-update.v1` files. They
  // describe two finished game versions, so a later publication carries them over instead of comparing the old catalogs again.
  publishedUpdates: Type.Optional(Type.Array(ContentIdentitySchema, { minItems: 1, uniqueItems: true })),
  // Map imagery of the accepted publication, as registered `compendium.static-imagery.v2` files. Photographing a map takes
  // over an hour in the game, so a correction of the same build carries over its captured layers. A game map that matches
  // the catalog is carried over too, because its source files may have gone with the raw scans.
  publishedImagery: Type.Optional(Type.Array(ContentIdentitySchema, { minItems: 1, uniqueItems: true })),
  // The finished pictures of the accepted publication, as a registered `compendium.published-artwork.v1` file, for a
  // correction whose original pictures went with the raw scans.
  publishedArtwork: Type.Optional(ContentIdentitySchema),
}, { additionalProperties: false });
// `source` is the catalog's original picture, and `picture` what the accepted publication made of it at this width.
export const PublishedArtworkSchema = Type.Object({
  schemaVersion: Type.Literal("compendium.published-artwork.v1"), buildId: text, catalogId: hash,
  pictures: Type.Array(Type.Object({ source: hash, width: Type.Integer({ minimum: 1 }), picture: ArtRefSchema }, { additionalProperties: false }), { minItems: 1 }),
}, { additionalProperties: false });
export type PublishedArtwork = Static<typeof PublishedArtworkSchema>;
export type PublicationPlan = Static<typeof PublicationPlanSchema>;

// One reviewed exclusion: the catalog key of the record, the reason, and the evidence that supports the reason.
export const PublicationExclusionSchema = Type.Object({ key: text, reason: exclusionReason, evidence: text }, { additionalProperties: false });
export type PublicationExclusion = Static<typeof PublicationExclusionSchema>;

// One reviewed group of content that the game holds but has not shipped, such as a region. The seeds are the records
// where the group enters the catalog. The publication also withholds every record that only withheld records provide.
export const UnreleasedContentGroupSchema = Type.Object({
  id: Type.String({ pattern: "^[a-z0-9]+(?:-[a-z0-9]+)*$" }), label: text, evidence: text,
  seeds: Type.Array(text, { minItems: 1 }),
}, { additionalProperties: false });
export type UnreleasedContentGroup = Static<typeof UnreleasedContentGroupSchema>;

export const PublicationEffectDisplayNameSchema = Type.Object({
  key: Type.String({ pattern: "^effects:[0-9]+$" }), name: text, evidence: text,
}, { additionalProperties: false });
export type PublicationEffectDisplayName = Static<typeof PublicationEffectDisplayNameSchema>;

export const PublicationPresentationSchema = Type.Object({
  schemaVersion: Type.Literal("compendium.publication-presentation.v3"),
  ...StaticResourceIdentityFields,
  worldOffsets: Type.Array(PublicWorldOffsetSchema, { minItems: 1 }),
  spatialBounds: Type.Array(Type.Object({ mapSpaceId: text, minX: number, minY: number, maxX: number, maxY: number }, { additionalProperties: false }), { minItems: 1 }),
  capturedMapSpaceIds: Type.Array(text, { maxItems: 1, uniqueItems: true }),
  exclusions: Type.Array(PublicationExclusionSchema),
  unreleasedContent: Type.Array(UnreleasedContentGroupSchema),
  effectDisplayNames: Type.Optional(Type.Array(PublicationEffectDisplayNameSchema)),
  placeMerges: Type.Optional(Type.Array(PublicationPlaceMergeSchema, { minItems: 1 })),
}, { additionalProperties: false });
export type PublicationPresentation = Static<typeof PublicationPresentationSchema>;

/** Validates a presentation input, including the identities that the schema cannot express as unique. */
export function assertPublicationPresentation(value: unknown): asserts value is PublicationPresentation {
  Assert(PublicationPresentationSchema, value);
  assertDistinctPlaceMerges(value.placeMerges ?? []);
  if (new Set(value.worldOffsets.map((offset) => offset.mapSpaceId)).size !== value.worldOffsets.length) throw new Error("Publication world offsets repeat a map identity.");
  if (new Set(value.spatialBounds.map((bounds) => bounds.mapSpaceId)).size !== value.spatialBounds.length) throw new Error("Publication spatial bounds repeat a map identity.");
  for (const bounds of value.spatialBounds) if (bounds.minX > bounds.maxX || bounds.minY > bounds.maxY) throw new Error(`Publication spatial bounds are reversed: ${bounds.mapSpaceId}.`);
  const keys = new Set<string>();
  for (const exclusion of value.exclusions) {
    if (keys.has(exclusion.key)) throw new Error(`Publication exclusions repeat a key: ${exclusion.key}.`);
    keys.add(exclusion.key);
  }
  const groupIds = new Set<string>(), seeds = new Map<string, string>();
  for (const group of value.unreleasedContent) {
    if (groupIds.has(group.id)) throw new Error(`Unreleased content groups repeat an id: ${group.id}.`);
    groupIds.add(group.id);
    for (const seed of group.seeds) {
      if (keys.has(seed)) throw new Error(`Unreleased content group ${group.id} seeds a reviewed exclusion: ${seed}.`);
      const other = seeds.get(seed);
      if (other !== undefined) throw new Error(`Unreleased content seed ${seed} is named by ${other === group.id ? `group ${other} twice` : `groups ${other} and ${group.id}`}.`);
      seeds.set(seed, group.id);
    }
  }
  const effectKeys = new Set<string>();
  for (const effect of value.effectDisplayNames ?? []) {
    if (effectKeys.has(effect.key)) throw new Error(`Publication effect display names repeat a key: ${effect.key}.`);
    effectKeys.add(effect.key);
  }
}

schemaRegistry.register("compendium.publish-plan.v3", PublicationPlanSchema);
schemaRegistry.register("compendium.published-artwork.v1", PublishedArtworkSchema);
schemaRegistry.register("compendium.publication-presentation.v3", PublicationPresentationSchema);

// An explicit type that names each schema keeps the declaration small enough for the compiler to emit.
export const STATIC_RESOURCE_SCHEMAS: typeof STATIC_COMPENDIUM_SCHEMAS & {
  "compendium.static-root.v9": typeof StaticRootManifestSchema; "compendium.static-map.v4": typeof StaticMapShardSchema;
  "compendium.static-geometry.v1": typeof StaticGeometrySchema; "compendium.static-coverage.v4": typeof StaticCoverageSchema;
  "compendium.static-imagery.v2": typeof StaticImagerySchema; "compendium.static-exclusions.v2": typeof StaticExclusionsSchema;
  "compendium.static-update.v1": typeof StaticUpdateSchema;
} = {
  "compendium.static-root.v9": StaticRootManifestSchema,
  "compendium.static-map.v4": StaticMapShardSchema,
  "compendium.static-geometry.v1": StaticGeometrySchema,
  "compendium.static-coverage.v4": StaticCoverageSchema,
  "compendium.static-imagery.v2": StaticImagerySchema,
  "compendium.static-exclusions.v2": StaticExclusionsSchema,
  "compendium.static-update.v1": StaticUpdateSchema,
  ...STATIC_COMPENDIUM_SCHEMAS,
};
export type StaticResource = StaticRootManifest | StaticMapShard | StaticGeometry | StaticCoverage | StaticImagery | StaticExclusions | StaticCompendiumResource | StaticUpdate;

export function staticResourceSchema(schemaId: string): TSchema {
  if (!Object.hasOwn(STATIC_RESOURCE_SCHEMAS, schemaId)) throw new Error(`Unknown static resource schema: ${schemaId}.`);
  return STATIC_RESOURCE_SCHEMAS[schemaId as keyof typeof STATIC_RESOURCE_SCHEMAS];
}

export function staticResourceEdges(value: StaticResource): StaticResourceReference[] {
  switch (value.schemaVersion) {
    case "compendium.static-root.v9": return [...value.maps.flatMap((map) => [...map.parts, ...map.optionalGeometry, map.imagery]), ...Object.values(value.lists).flat(), ...value.search, value.coverage, value.exclusions, ...(value.updates?.map((entry) => entry.resource) ?? [])];
    case "compendium.static-search.v6": return value.entries.flatMap((entry) => [
      ...(entry.document ? [entry.document] : []),
      ...[entry.ref.icon, entry.ref.portrait].filter((art) => art !== undefined)
        .map((art) => ({ path: art.url, sha256: art.sha256, bytes: art.bytes, schemaId: "image/webp" })),
    ]);
    case "compendium.static-kind-list.v8": return value.rows.flatMap((row) => [
      row.ref, ...Object.values(row.relations ?? {}).flat().filter((ref): ref is EntityRef => ref.key !== null),
    ].flatMap((ref) => [ref.icon, ref.portrait]
      .filter((art) => art !== undefined)
      .map((art) => ({ path: art.url, sha256: art.sha256, bytes: art.bytes, schemaId: "image/webp" }))));
    case "compendium.static-imagery.v2": return value.layers.flatMap((layer) => layer.tiles.map((tile) => ({ path: tile.url, sha256: tile.sha256, bytes: tile.bytes, schemaId: tile.schemaId })));
    case "compendium.static-update.v1": return artEdges(value.changes).map((art) => ({ path: art.url, sha256: art.sha256, bytes: art.bytes, schemaId: "image/webp" }));
    case "compendium.static-map.v4":
    case "compendium.static-geometry.v1":
    case "compendium.static-coverage.v4":
    case "compendium.static-exclusions.v2": return [];
    default:
      if (isStaticDocument(value)) return artEdges(value.document).map((art) => ({ path: art.url, sha256: art.sha256, bytes: art.bytes, schemaId: "image/webp" }));
      throw new Error("Unknown static resource kind.");
  }
}

for (const [schemaId, schema] of Object.entries(STATIC_RESOURCE_SCHEMAS)) schemaRegistry.register(schemaId, schema);
schemaRegistry.register(PUBLICATION_SCHEMA_VERSION, PublicationDataSchema);
