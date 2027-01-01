import type { PlaceMerge, StaticResourceReference } from "@afallon/contracts/public";
import { readPublicationBaseline } from "./publication-graph";

type Bounds = { min: { x: number; y: number }; max: { x: number; y: number } };

/** The imagery fields that parity compares. */
export interface ParityTileLayer {
  id: string;
  mapSpaceId: string;
  kind: string;
  tileSize: number;
  minZoom: number;
  maxZoom: number;
  extent: readonly [number, number, number, number];
  tiles: ReadonlyArray<{ z: number; x: number; y: number; sha256: string }>;
}
type PublishedPlacementLocation = { mapSpaceId: string; position: readonly [number, number]; categories: readonly string[]; entityKeys?: readonly string[]; itemKeys?: readonly string[] };

export interface PublicationSummary {
  mapIds: Set<string>;
  offsets: Map<string, { worldX: number; worldY: number }>;
  placementsByMap: Map<string, number>;
  placementsByCategory: Map<string, number>;
  tileLayers: Map<string, ParityTileLayer>;
  /** Every published entity key: search records, pages, the variants of a page, and the versions of an ability. */
  entityKeys: Set<string>;
  /** Public page identity for verifying that a removed effect has a same-name redirect target. */
  entityPages?: Map<string, { name: string; kind: string; slug: string }>;
  redirectedPageKeys?: Set<string>;
  placeMerges?: readonly PlaceMerge[];
  placeDocuments?: ReadonlyMap<string, Json>;
  guideConsoleSpots?: ReadonlySet<string>;
  itemKeys: Set<string>;
  regionKeys: Set<string>;
  placementIds: Set<string>;
  placementLocations: Map<string, PublishedPlacementLocation>;
  boundsByMap: Map<string, Bounds>;
  listKinds: Set<string>;
  /** Kinds whose current registry declares a list, including recipes without pages. */
  declaredListKinds?: Set<string>;
  /** The kinds that have pages. A kind can lose its pages when its entities move onto other pages. */
  pageKinds: Set<string>;
  artworkAssets: Set<string>;
  /** For each artwork file, the keys of the pages, list rows, and search entries that show it. */
  artworkOwners: Map<string, Set<string>>;
  /** The keys that a reviewed exclusion or an unreleased content seed of this publication names. A baseline without the list has none. */
  excludedKeys: Set<string>;
  /** The keys that this publication withholds only as dependents of unreleased content, with their group. */
  dependentKeys: Map<string, string>;
  /** Derived copies omitted from the map and the host object that proves each one. */
  placementCopies: Map<string, string>;
  placementCount: number;
}

/**
 * The withheld keys of an exclusions resource, read by field shape: v1 entries and reviewed v2 entries name a reviewed
 * key, and unreleased v2 entries name a seed or a dependent of their group.
 */
function withheldKeys(entries: ReadonlyArray<Record<string, unknown>>): Pick<PublicationSummary, "excludedKeys" | "dependentKeys"> {
  const excludedKeys = new Set<string>(), dependentKeys = new Map<string, string>();
  for (const entry of entries) {
    const key = text(entry.key);
    if (!key) continue;
    if (entry.role === "dependent") dependentKeys.set(key, text(entry.group));
    else excludedKeys.add(key);
  }
  return { excludedKeys, dependentKeys };
}

/** A publication graph. A baseline from an earlier release uses the schemas of that release. */
export interface PublicationView {
  publication: unknown;
  resources: ReadonlyMap<string, unknown>;
  references: ReadonlyMap<string, StaticResourceReference>;
}

type Json = Record<string, unknown>;
const object = (value: unknown): Json => value !== null && typeof value === "object" && !Array.isArray(value) ? value as Json : {};
const array = (value: unknown): readonly unknown[] => Array.isArray(value) ? value : [];
const text = (value: unknown): string => typeof value === "string" ? value : "";
const keyOf = (value: unknown): string => text(object(value).key);
const spotKey = (value: unknown): string => `${text(object(value).mapSpaceId)}:${text(object(value).placementId)}`;
const number = (value: unknown): number => typeof value === "number" ? value : Number.NaN;
const point = (value: unknown): { x: number; y: number } => {
  const record = object(value);
  return { x: number(record.x), y: number(record.y) };
};

function tileLayer(value: unknown): ParityTileLayer {
  const layer = object(value);
  const [minX = Number.NaN, minY = Number.NaN, maxX = Number.NaN, maxY = Number.NaN] = array(layer.extent).map(number);
  return {
    id: text(layer.id), mapSpaceId: text(layer.mapSpaceId), kind: text(layer.kind),
    tileSize: number(layer.tileSize), minZoom: number(layer.minZoom), maxZoom: number(layer.maxZoom), extent: [minX, minY, maxX, maxY],
    tiles: array(layer.tiles).map(object).map((tile) => ({ z: number(tile.z), x: number(tile.x), y: number(tile.y), sha256: text(tile.sha256) })),
  };
}

function increment(counts: Map<string, number>, key: string): void {
  counts.set(key, (counts.get(key) ?? 0) + 1);
}

function uniqueSet(values: Iterable<string>, subject: string): Set<string> {
  const result = new Set<string>();
  for (const value of values) {
    if (result.has(value)) throw new Error(`Publication repeats ${subject} ${value}.`);
    result.add(value);
  }
  return result;
}

/** Attribute an icon in a reference to the referenced entity, not the page that happens to mention it. */
function ownArtwork(value: unknown, owner: string, owners: Map<string, Set<string>>): void {
  if (Array.isArray(value)) {
    for (const entry of value) ownArtwork(entry, owner, owners);
    return;
  }
  if (value === null || typeof value !== "object") return;
  const record = value as Json;
  const source = typeof record.key === "string" && typeof record.kind === "string" ? record.key : owner;
  if (typeof record.url === "string" && record.url.startsWith("art/")) {
    const keys = owners.get(record.url) ?? new Set<string>();
    keys.add(source);
    owners.set(record.url, keys);
  }
  for (const child of Object.values(record)) ownArtwork(child, source, owners);
}

/**
 * Reads the parity facts of a publication by field names, so one reader serves the candidate and a baseline from an
 * earlier schema version.
 */
export function summarizePublication(graph: PublicationView): PublicationSummary {
  const root = object(graph.publication), resource = (reference: unknown) => object(graph.resources.get(text(object(reference).path)));
  const maps = array(root.maps).map(object);
  const placements: Array<{ placementId: string; mapSpaceId: string; position: readonly [number, number]; categories: readonly string[]; entityKeys: readonly string[]; itemKeys: readonly string[] }> = [];
  const regions: Json[] = [], layers: ParityTileLayer[] = [], searchKeys: string[] = [], itemKeys: string[] = [], entityKeys = new Set<string>(), entityPages = new Map<string, { name: string; kind: string; slug: string }>(), listKinds = new Set<string>(), pageKinds = new Set<string>();
  for (const map of maps) {
    const mapSpaceId = text(map.mapSpaceId);
    for (const part of array(map.parts)) {
      const shard = resource(part);
      for (const tuple of array(shard.placements)) {
        const [placementId, position, , , categories, entityKeys, items] = array(tuple);
        const [x = Number.NaN, y = Number.NaN] = array(position).map(number);
        // A baseline map part can list the item keys in the tuple; a current one names an item set of its part.
        const itemKeys = items === null ? [] : typeof items === "number" ? array(array(shard.itemSets)[items]) : array(items);
        placements.push({ placementId: text(placementId), mapSpaceId, position: [x, y], categories: array(categories).map(text), entityKeys: array(entityKeys).map(text), itemKeys: itemKeys.map(text) });
      }
      regions.push(...array(shard.regions).map(object));
    }
    layers.push(...array(resource(map.imagery).layers).map(tileLayer));
  }
  for (const reference of array(root.search)) for (const entry of array(resource(reference).entries)) {
    const ref = object(object(entry).ref);
    searchKeys.push(text(ref.key));
    if (ref.key && ref.kind && ref.name && ref.slug) entityPages.set(text(ref.key), { kind: text(ref.kind), name: text(ref.name), slug: text(ref.slug) });
    if (ref.kind === "items") itemKeys.push(text(ref.key));
  }
  for (const key of uniqueSet(searchKeys, "searchable entity")) entityKeys.add(key);
  const artworkOwners = new Map<string, Set<string>>();
  const own = (key: unknown, value: unknown) => ownArtwork(value, text(key), artworkOwners);
  const placeDocuments = new Map<string, Json>(), guideConsoleSpots = new Set<string>();
  for (const value of graph.resources.values()) {
    const record = object(value), document = object(record.document);
    if (Array.isArray(record.rows) && typeof record.kind === "string") listKinds.add(record.kind);
    for (const row of array(record.rows)) own(object(object(row).ref).key, object(row).ref);
    for (const entry of array(record.entries)) own(object(object(entry).ref).key, object(entry).ref);
    if (!("ref" in document)) continue;
    own(object(document.ref).key, document);
    pageKinds.add(text(object(document.ref).kind));
    entityKeys.add(text(object(document.ref).key));
    if (document.ref && object(document.ref).slug) entityPages.set(text(object(document.ref).key), { kind: text(object(document.ref).kind), name: text(object(document.ref).name), slug: text(object(document.ref).slug) });
    if (object(document.ref).kind === "places") placeDocuments.set(keyOf(document.ref), document);
    if (document.topic === "heroic-tier") for (const console of array(document.consoles)) guideConsoleSpots.add(spotKey(object(console).spot));
    for (const variant of array(document.variants)) entityKeys.add(text(object(variant).key));
    for (const version of array(document.versions)) for (const key of array(object(version).keys)) entityKeys.add(text(key));
    for (const craft of [document.crafting, document.teaches]) entityKeys.add(text(object(object(craft).recipe).key));
    for (const row of array(document.recipes)) entityKeys.add(text(object(object(row).recipe).key));
    // A gear set has no page. It is published in full on the page of each member item.
    entityKeys.add(text(object(object(document.facts).gearSet).key));
  }
  entityKeys.delete("");
  const placementsByMap = new Map<string, number>(), placementsByCategory = new Map<string, number>(), placementIds = new Set<string>();
  for (const placement of placements) {
    if (placementIds.has(placement.placementId)) throw new Error(`Publication repeats placement ${placement.placementId}.`);
    placementIds.add(placement.placementId);
    increment(placementsByMap, placement.mapSpaceId);
    for (const category of placement.categories) increment(placementsByCategory, category);
  }
  const tileLayers = new Map<string, ParityTileLayer>();
  for (const layer of layers) {
    const key = `${layer.mapSpaceId}:${layer.kind}:${layer.id}`;
    if (tileLayers.has(key)) throw new Error(`Publication repeats imagery layer ${key}.`);
    tileLayers.set(key, layer);
  }
  const offsets = new Map(array(object(root.world).offsets).map(object).filter((offset) => offset.status === "placed")
    .map((offset) => [text(offset.mapSpaceId), { worldX: number(offset.worldX), worldY: number(offset.worldY) }] as const));
  // A region stays when its identity and its geometry stay. Its displayed name is presentation.
  const regionKeys = regions.map((region) => {
    const offset = offsets.get(text(region.mapSpaceId));
    if (!offset) throw new Error(`Publication lacks a placed world offset for region ${text(region.id)}.`);
    return JSON.stringify({
      mapSpaceId: region.mapSpaceId,
      id: region.id,
      shape: region.shape,
      polygon: array(region.polygon).map((vertex) => {
        const [x = Number.NaN, y = Number.NaN] = array(vertex).map(number);
        return [Math.round((x - offset.worldX) * 1e6) / 1e6, Math.round((y - offset.worldY) * 1e6) / 1e6];
      }),
    });
  });
  return {
    mapIds: new Set(maps.map((map) => text(map.mapSpaceId))),
    offsets,
    placementsByMap, placementsByCategory, tileLayers,
    entityKeys, entityPages, itemKeys: uniqueSet(itemKeys, "searchable item"),
    placeMerges: array(root.placeMerges) as readonly PlaceMerge[], placeDocuments, guideConsoleSpots,
    regionKeys: uniqueSet(regionKeys, "map region"),
    placementIds,
    placementLocations: new Map(placements.map((placement) => [placement.placementId, { mapSpaceId: placement.mapSpaceId, position: placement.position, categories: placement.categories, entityKeys: placement.entityKeys, itemKeys: placement.itemKeys }])),
    boundsByMap: new Map(maps.map((map) => [text(map.mapSpaceId), { min: point(object(map.bounds).min), max: point(object(map.bounds).max) }])),
    listKinds, declaredListKinds: new Set(array(root.kinds).map(object).filter((entry) => entry.list === true || entry.list === undefined && entry.pages === true).map((entry) => text(entry.kind))), pageKinds,
    artworkAssets: new Set([...graph.references.values()].filter((reference) => reference.schemaId === "image/webp" && reference.path.startsWith("art/")).map((reference) => reference.path)),
    artworkOwners,
    ...withheldKeys(array(resource(root.exclusions).exclusions).map(object)),
    placementCopies: new Map(array(resource(root.exclusions).placementCopies).map((entry) => {
      const copy = object(entry);
      return [text(copy.placementId), text(copy.hostPlacementId)] as const;
    })),
    placementCount: placements.length,
  };
}

function assertAtLeast(candidate: Map<string, number>, baseline: Map<string, number>, subject: string): void {
  const deficits = [...baseline].filter(([key, count]) => (candidate.get(key) ?? 0) < count).map(([key, count]) => `${key}: ${candidate.get(key) ?? 0} < ${count}`);
  if (deficits.length > 0) throw new Error(`Publication regresses ${subject}: ${deficits.join(", ")}.`);
}

function assertContains(candidate: Set<string>, baseline: Set<string>, subject: string, excused: (key: string) => boolean = () => false): void {
  const missing = [...baseline].filter((key) => !candidate.has(key) && !excused(key));
  if (missing.length === 0) return;
  const remainder = missing.length > 20 ? ` (+${missing.length - 20} more)` : "";
  throw new Error(`Publication removes ${subject}: ${missing.slice(0, 20).join(", ")}${remainder}.`);
}

// Regions with equal names and geometry fold into the one with the first ID, so a new equal region can take over the
// group. A region therefore stays when the candidate keeps a region of the same map, shape, and geometry.
function assertRegions(candidate: PublicationSummary, baseline: PublicationSummary): void {
  const geometry = (key: string) => {
    const { id: _id, ...rest } = JSON.parse(key) as Record<string, unknown>;
    return JSON.stringify(rest);
  };
  const kept = new Set([...candidate.regionKeys].map(geometry));
  assertContains(candidate.regionKeys, baseline.regionKeys, "map regions", (key) => kept.has(geometry(key)));
}

function retains(actual: unknown, previous: unknown, key: (value: unknown) => string): boolean {
  const keys = new Set(array(actual).map(key));
  return array(previous).every((value) => keys.has(key(value)));
}

function mergedPlaceKeys(candidate: PublicationSummary, baseline: PublicationSummary): Set<string> {
  const merged = new Set<string>();
  const merges = candidate.placeMerges ?? [];
  for (const old of baseline.placeMerges ?? []) {
    if (!merges.some((merge) => merge.sceneKey === old.sceneKey && merge.regionKey === old.regionKey
      && merge.canonicalSlug === old.canonicalSlug && merge.previousRegionSlug === old.previousRegionSlug)) {
      throw new Error(`Publication changes the reviewed place redirect for ${old.sceneKey}.`);
    }
  }
  for (const { sceneKey, regionKey, canonicalSlug, previousRegionSlug } of merges) {
    if (!baseline.entityKeys.has(sceneKey) || candidate.entityKeys.has(sceneKey)) continue;
    const scene = baseline.placeDocuments?.get(sceneKey), region = baseline.placeDocuments?.get(regionKey);
    const zone = candidate.placeDocuments?.get(regionKey), replacement = candidate.entityPages?.get(regionKey);
    if (!scene || !zone || baseline.entityPages?.get(sceneKey)?.slug !== canonicalSlug || replacement?.slug !== canonicalSlug
      || (region && baseline.entityPages?.get(regionKey)?.slug !== previousRegionSlug)) {
      throw new Error(`Publication place merge does not retain both expected addresses: ${sceneKey} and ${regionKey}.`);
    }
    const sourceArt = { ...object(scene.art), ...object(region?.art) };
    const targetArt = object(zone.art);
    const artworkRetained = Object.entries(sourceArt).every(([role, art]) => object(targetArt[role]).url === object(art).url);
    const space = object(zone.space), oldSpace = object(region?.space);
    const mapRetained = Boolean(zone.space) && (!region?.space || space.mapSpaceId === oldSpace.mapSpaceId
      && retains(space.regionIds, oldSpace.regionIds, text) && retains(space.placementIds, oldSpace.placementIds, text));
    const zoneLinks = ["regions", "bosses", "quests", "questObjectives", "questTurnIns"];
    const linksRetained = zoneLinks.every((field) => retains(zone[field], region?.[field], keyOf))
      && retains(zone.creatures, region?.creatures, (row) => keyOf(object(row).counterpart))
      && retains(zone.heroicConsoles, scene.heroicConsoles, spotKey)
      && retains(zone.heroicConsoles, region?.heroicConsoles, spotKey)
      && [...baseline.guideConsoleSpots ?? []].every((spot) => candidate.guideConsoleSpots?.has(spot));
    if (!artworkRetained || !mapRetained || !linksRetained || (region?.description ?? scene.description) !== zone.description) {
      throw new Error(`Publication place merge loses artwork, lore, links, or map facts: ${regionKey}.`);
    }
    merged.add(sceneKey);
  }
  return merged;
}

// The candidate may leave out an entity that a reviewed exclusion or an unreleased content seed names, and the artwork
// that only such entities showed. A record that the candidate withholds only as a dependent of unreleased content does
// not excuse a removal: released content leaves only through a reviewed key.
function assertListedRemovals(candidate: PublicationSummary, baseline: PublicationSummary): void {
  const excluded = (key: string) => candidate.excludedKeys.has(key);
  const dependents = [...baseline.entityKeys].filter((key) => !candidate.entityKeys.has(key) && !excluded(key) && candidate.dependentKeys.has(key));
  if (dependents.length > 0) throw new Error(`Publication withdraws released records as dependents of unreleased content: ${dependents.map((key) => `${key} (${candidate.dependentKeys.get(key)})`).join(", ")}.`);
  const merged = mergedPlaceKeys(candidate, baseline);
  assertContains(candidate.entityKeys, baseline.entityKeys, "published entities", (key) => excluded(key) || merged.has(key) || Boolean(candidate.redirectedPageKeys?.has(key)));
  assertContains(candidate.itemKeys, baseline.itemKeys, "searchable items", excluded);
  // A later scan can read the same picture sharper, which gives the file a new name, so a picture may go when every
  // record that showed it still has one.
  const illustrated = new Set([...candidate.artworkOwners.values()].flatMap((owners) => [...owners]));
  assertContains(candidate.artworkAssets, baseline.artworkAssets, "published artwork", (path) => {
    const owners = baseline.artworkOwners.get(path);
    return owners !== undefined && owners.size > 0 && [...owners].every((key) => excluded(key) || illustrated.has(key));
  });
}

// A page may group entities or change its URL. Parity requires every entity to stay published, not every URL.
export function assertNonRegressivePublication(candidate: PublicationSummary, baseline: PublicationSummary): void {
  const missingMaps = [...baseline.mapIds].filter((mapSpaceId) => !candidate.mapIds.has(mapSpaceId));
  if (missingMaps.length > 0) throw new Error(`Publication removes map spaces: ${missingMaps.join(", ")}.`);
  if (candidate.placementCount < baseline.placementCount) throw new Error(`Publication regresses placement coverage: ${candidate.placementCount} < ${baseline.placementCount}.`);
  assertContains(candidate.placementIds, baseline.placementIds, "deployed placements");
  assertAtLeast(candidate.placementsByMap, baseline.placementsByMap, "per-map placement coverage");
  assertAtLeast(candidate.placementsByCategory, baseline.placementsByCategory, "per-category placement coverage");
  assertListedRemovals(candidate, baseline);
  assertRegions(candidate, baseline);
  assertContains(candidate.listKinds, new Set([...baseline.listKinds].filter((kind) => (candidate.declaredListKinds ?? candidate.pageKinds).has(kind))), "published lists");
  for (const [mapSpaceId, expected] of baseline.offsets) {
    const actual = candidate.offsets.get(mapSpaceId);
    if (!actual || actual.worldX !== expected.worldX || actual.worldY !== expected.worldY) throw new Error(`Publication changes the reviewed world offset for ${mapSpaceId}.`);
  }
  for (const [key, expected] of baseline.tileLayers) {
    const actual = candidate.tileLayers.get(key);
    if (!actual) throw new Error(`Publication removes imagery layer ${key}.`);
    if (actual.tileSize !== expected.tileSize || actual.minZoom !== expected.minZoom || actual.maxZoom !== expected.maxZoom) throw new Error(`Publication changes imagery zoom metadata for ${key}.`);
    if (JSON.stringify(actual.extent) !== JSON.stringify(expected.extent)) throw new Error(`Publication changes imagery extent for ${key}.`);
    const actualTiles = new Set(actual.tiles.map((tile) => `${tile.z}:${tile.x}:${tile.y}:${tile.sha256}`));
    const missingTiles = expected.tiles.filter((tile) => !actualTiles.has(`${tile.z}:${tile.x}:${tile.y}:${tile.sha256}`));
    if (missingTiles.length > 0) throw new Error(`Publication removes ${missingTiles.length} imagery tiles from ${key}.`);
  }
}

// A baseline that the reader cannot read summarizes as empty, and every check would pass against it.
function summarizeBaseline(baseline: PublicationView): PublicationSummary {
  const summary = summarizePublication(baseline);
  if (summary.mapIds.size === 0 || summary.placementCount === 0 || summary.entityKeys.size === 0) throw new Error("Baseline publication has no readable maps, placements, or entities.");
  return summary;
}

export function verifyPublicationParity(candidate: PublicationView, baseline: string | PublicationView): void {
  assertNonRegressivePublication(summarizePublication(candidate), summarizeBaseline(typeof baseline === "string" ? readPublicationBaseline(baseline) : baseline));
}

export function assertUpdatePublicationParity(candidate: PublicationSummary, baseline: PublicationSummary): void {
  const missingMaps = [...baseline.mapIds].filter((mapSpaceId) => !candidate.mapIds.has(mapSpaceId));
  if (missingMaps.length > 0) throw new Error(`Publication update removes map spaces: ${missingMaps.join(", ")}.`);
  if (candidate.placementCount < baseline.placementCount) throw new Error(`Publication update regresses placement coverage: ${candidate.placementCount} < ${baseline.placementCount}.`);
  assertImageryKinds(candidate, baseline);
}

/** An update may redraw a map, but each map keeps the kinds of imagery that readers could choose. */
function assertImageryKinds(candidate: PublicationSummary, baseline: PublicationSummary): void {
  const kinds = (summary: PublicationSummary) => new Set([...summary.tileLayers.values()].map((layer) => `${layer.mapSpaceId}: ${layer.kind}`));
  assertContains(kinds(candidate), kinds(baseline), "map imagery");
}

function within(bounds: { min: { x: number; y: number }; max: { x: number; y: number } }, position: readonly [number, number]): boolean {
  return position[0] >= bounds.min.x && position[1] >= bounds.min.y && position[0] < bounds.max.x && position[1] < bounds.max.y;
}

// Objects that the game places at run time can shift slightly between two scans of one build. Four interactables
// moved by up to about 1 map unit on build 25434619. A correction may move a placement by less than this distance,
// which is well under the size of a map marker.
const PLACEMENT_CORRECTION_TOLERANCE = 2;

/** The map spots of the baseline that the candidate drops although they lie on its map and no other spot stands in for them. */
function removedPlacementEntries(candidate: PublicationSummary, baseline: PublicationSummary): [string, PublishedPlacementLocation][] {
  return [...baseline.placementLocations].filter(([id, placement]) => {
    if (candidate.placementIds.has(id)) return false;
    const bounds = candidate.boundsByMap.get(placement.mapSpaceId);
    const candidateOffset = candidate.offsets.get(placement.mapSpaceId), baselineOffset = baseline.offsets.get(placement.mapSpaceId);
    if (!bounds || !candidateOffset || !baselineOffset) return true;
    const translatedPosition = [
      placement.position[0] - baselineOffset.worldX + candidateOffset.worldX,
      placement.position[1] - baselineOffset.worldY + candidateOffset.worldY,
    ] as const;
    if (!within(bounds, translatedPosition)) return false;
    const hostId = candidate.placementCopies.get(id);
    if (hostId) {
      const sameMarker = (replacement: PublishedPlacementLocation) =>
        replacement.mapSpaceId === placement.mapSpaceId
        && Math.abs(replacement.position[0] - translatedPosition[0]) < 0.05
        && Math.abs(replacement.position[1] - translatedPosition[1]) < 0.05
        && JSON.stringify(replacement.categories) === JSON.stringify(placement.categories)
        && JSON.stringify(replacement.entityKeys ?? []) === JSON.stringify(placement.entityKeys ?? [])
        && JSON.stringify(replacement.itemKeys ?? []) === JSON.stringify(placement.itemKeys ?? []);
      const host = candidate.placementLocations.get(hostId);
      if (host ? sameMarker(host) : [...candidate.placementLocations.values()].some(sameMarker)) return false;
    }
    const foldedIntoDungeon = placement.categories.length === 1 && placement.categories[0] === "travelPoint" && [...candidate.placementLocations.values()].some((replacement) => replacement.mapSpaceId === placement.mapSpaceId && replacement.categories.includes("dungeonEntrance") && replacement.categories.includes("travelPoint") && Math.hypot(replacement.position[0] - translatedPosition[0], replacement.position[1] - translatedPosition[1]) <= 6);
    // Equal travel points at one spot fold into the one with the first placement ID, so a new equal travel point can take
    // over the marker of a baseline one.
    const foldedTravel = placement.categories.includes("travelPoint") && [...candidate.placementLocations.values()].some((replacement) => replacement.mapSpaceId === placement.mapSpaceId && replacement.categories.includes("travelPoint") && Math.hypot(replacement.position[0] - translatedPosition[0], replacement.position[1] - translatedPosition[1]) <= 0.1);
    return !foldedIntoDungeon && !foldedTravel;
  });
}

/** @param reviewedRemovals the IDs of removed map spots that the review report names */
export function assertCorrectedPublicationParity(candidate: PublicationSummary, baseline: PublicationSummary, reviewedRemovals: ReadonlySet<string> = new Set()): void {
  const missingMaps = [...baseline.mapIds].filter((mapSpaceId) => !candidate.mapIds.has(mapSpaceId));
  if (missingMaps.length > 0) throw new Error(`Publication correction removes map spaces: ${missingMaps.join(", ")}.`);
  if ([...candidate.placementCopies].some(([id, hostId]) => !id || !hostId || id === hostId || candidate.placementIds.has(id))) {
    throw new Error("Publication correction declares a copy without a distinct, omitted host placement.");
  }
  for (const [mapSpaceId, bounds] of candidate.boundsByMap) {
    const offset = candidate.offsets.get(mapSpaceId);
    const gameMaps = [...candidate.tileLayers.values()].filter((layer) => layer.mapSpaceId === mapSpaceId && layer.kind === "game-map");
    if (!offset || gameMaps.length !== 1) throw new Error(`Publication correction lacks one reviewed game-map extent for ${mapSpaceId}.`);
    const extent = gameMaps[0]!.extent;
    const expected = [extent[0] + offset.worldX, extent[1] + offset.worldY, extent[2] + offset.worldX, extent[3] + offset.worldY];
    if (bounds.min.x !== expected[0] || bounds.min.y !== expected[1] || bounds.max.x !== expected[2] || bounds.max.y !== expected[3]) throw new Error(`Publication correction has non-imagery bounds for ${mapSpaceId}.`);
  }
  const outsideCandidate = [...candidate.placementLocations].filter(([, placement]) => {
    const bounds = candidate.boundsByMap.get(placement.mapSpaceId);
    return !bounds || !within(bounds, placement.position);
  });
  if (outsideCandidate.length > 0) throw new Error(`Publication correction retains out-of-bounds placements: ${outsideCandidate.slice(0, 20).map(([id]) => id).join(", ")}.`);
  const changedLocalPlacements = [...candidate.placementLocations].filter(([id, placement]) => {
    const previous = baseline.placementLocations.get(id);
    if (!previous) return false;
    if (placement.mapSpaceId !== previous.mapSpaceId) return true;
    const candidateOffset = candidate.offsets.get(placement.mapSpaceId), baselineOffset = baseline.offsets.get(previous.mapSpaceId);
    if (!candidateOffset || !baselineOffset) return true;
    return Math.hypot((placement.position[0] - candidateOffset.worldX) - (previous.position[0] - baselineOffset.worldX),
      (placement.position[1] - candidateOffset.worldY) - (previous.position[1] - baselineOffset.worldY)) > PLACEMENT_CORRECTION_TOLERANCE;
  });
  if (changedLocalPlacements.length > 0) throw new Error(`Publication correction changes local placement coordinates: ${changedLocalPlacements.slice(0, 20).map(([id]) => id).join(", ")}.`);
  const unexpectedRemovals = removedPlacementEntries(candidate, baseline).filter(([id]) => !reviewedRemovals.has(id));
  if (unexpectedRemovals.length > 0) throw new Error(`Publication correction removes in-bounds placements: ${unexpectedRemovals.slice(0, 20).map(([id]) => id).join(", ")}.`);
  assertImageryKinds(candidate, baseline);
  assertListedRemovals(candidate, baseline);
  assertRegions(candidate, baseline);
  assertContains(candidate.listKinds, new Set([...baseline.listKinds].filter((kind) => candidate.pageKinds.has(kind))), "published lists");
}

export function mergedEffectRedirectKeys(candidate: PublicationSummary, baseline: PublicationSummary, redirects: ReadonlyMap<string, string>): Set<string> {
  const destinations = new Map<string, { key: string; ref: { name: string; kind: string; slug: string } }>();
  for (const [key, ref] of candidate.entityPages ?? []) destinations.set(`/${ref.kind}/${ref.slug}/`, { key, ref });
  const retained = new Set<string>();
  for (const [key, original] of baseline.entityPages ?? []) {
    if (candidate.entityKeys.has(key) || original.kind !== 'effects') continue;
    const replacement = destinations.get(redirects.get(`/effects/${original.slug}/`) ?? '');
    if (replacement?.ref.kind === 'effects' && replacement.ref.name === original.name && replacement.key !== key) retained.add(key);
  }
  return retained;
}

export interface RemovedPlacement extends PublishedPlacementLocation { id: string }

/** Two publications of one build describe the same world, so the review must explain every map spot that goes away. */
export function removedPlacements(candidate: PublicationView, baseline: PublicationView): RemovedPlacement[] {
  if (object(candidate.publication).buildId !== object(baseline.publication).buildId) return [];
  return removedPlacementEntries(summarizePublication(candidate), summarizePublication(baseline))
    .map(([id, placement]) => ({ id, ...placement })).sort((a, b) => a.id < b.id ? -1 : 1);
}

export function verifyUpdatePublicationParity(candidate: PublicationView, baselineInput: string | PublicationView, redirects?: ReadonlyMap<string, string>, reviewedRemovals?: ReadonlySet<string>): void {
  const baseline = typeof baselineInput === "string" ? readPublicationBaseline(baselineInput) : baselineInput;
  const candidateSummary = summarizePublication(candidate), baselineSummary = summarizeBaseline(baseline);
  if (redirects) candidateSummary.redirectedPageKeys = mergedEffectRedirectKeys(candidateSummary, baselineSummary, redirects);
  if (object(candidate.publication).buildId === object(baseline.publication).buildId) assertCorrectedPublicationParity(candidateSummary, baselineSummary, reviewedRemovals);
  else assertUpdatePublicationParity(candidateSummary, baselineSummary);
}
