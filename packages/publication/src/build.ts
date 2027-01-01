import type { Database } from "bun:sqlite";
import { createReadStream } from "node:fs";
import { createGzip } from "node:zlib";
import { Writable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { Assert } from "typebox/value";
import { ArtifactStore, type ObjectWriteProtection } from "@afallon/artifacts";
import { queryCatalogMaps, queryChallengeStoneRoutes, type CatalogGateResult } from "@afallon/catalog";
import type { ComparisonSource, ContentIdentity } from "@afallon/contracts";
import { type PublishedArtwork, StaticCoverageSchema,
  StaticExclusionsSchema,
  StaticRootManifestSchema,
  type PublicationExclusion,
  type UnreleasedContentGroup,
  type UnreleasedExclusion,
  type PublicationEffectDisplayName,
  type PublicationPlaceMerge,
  type PublicRelease,
  type PublicWorldOffset,
  type StaticCoverage,
  type StaticExclusions,
  type StaticRootManifest, type StaticImagery, type StaticUpdate, OVERWORLD_KEY } from "@afallon/contracts/public";
import { type PublishedPlacement } from "./documents/projection";
import { pagesOfRecords } from "./grouping";
import { generateImageryResources } from "./imagery";
import { generateIndexResources, queryCatalogSnapshot } from "./index-resources";
import { assertCompleteTooltipCoverage } from "./tooltip-coverage";
import { PUBLIC_KIND_REGISTRY } from "./kind-registry";
import { generateMapShards } from "./map-shards";
import { catalogPlaceVariants } from "./place-variants";
import { writeStaticJson, type GeneratedStaticResource } from "./resources";
import { verifyPublicationGraph, type PublicationCandidateAsset, type PublicationCandidateResource } from "./selection";
import { unreleasedExclusions } from "./unreleased";
import { generateUpdateResources } from "./update-resources";

export interface PublicationResourceGroup { resources: number; bytes: number; gzipBytes: number | null }
export interface PublicationMeasurements {
  groups: Record<string, PublicationResourceGroup>;
  essentialBytes: number;
  essentialRequests: number;
  applicationCode: { bytes: null; reason: string };
}
export interface StaticPublicationBuildResult {
  manifest: StaticRootManifest;
  root: PublicationCandidateResource;
  resources: PublicationCandidateResource[];
  assets: PublicationCandidateAsset[];
  comparisonInputs: ContentIdentity[];
  measurements: PublicationMeasurements;
  /** Tooltip and schema findings of the publication audit. A release accepts none. */
  publicationIssues: string[];
}

export async function buildStaticPublication(
  db: Database,
  store: ArtifactStore,
  mode: "preview" | "release",
  gate: CatalogGateResult,
  release: PublicRelease,
  worldOffsets: readonly PublicWorldOffset[],
  capturedMapSpaceIds: readonly string[] = [],
  exclusions: readonly PublicationExclusion[] = [],
  protection?: ObjectWriteProtection,
  effectDisplayNames: readonly PublicationEffectDisplayName[] = [],
  unreleasedContent: readonly UnreleasedContentGroup[] = [],
  comparisonSources: readonly ComparisonSource[] = [],
  placeMerges: readonly PublicationPlaceMerge[] = [],
  publishedUpdates: readonly StaticUpdate[] = [],
  publishedImagery: readonly StaticImagery[] = [],
  publishedArtwork?: PublishedArtwork,
): Promise<StaticPublicationBuildResult> {
  if (!gate.accepted) throw new Error("Publication candidate failed its catalog gate.");
  const imagery = await generateImageryResources(db, store, publishedImagery, protection);
  for (const map of imagery) for (const layer of map.resource.value.layers) {
    if (layer.kind === "captured" && !capturedMapSpaceIds.includes(layer.mapSpaceId)) throw new Error(`Captured imagery is outside the reviewed overworld scope: ${layer.id}.`);
  }
  const gameMapByMap = new Map(imagery.map((entry) => {
    const gameMaps = entry.resource.value.layers.filter((layer) => layer.kind === "game-map");
    if (gameMaps.length !== 1) throw new Error(`Publication requires one game-map extent for ${entry.mapSpaceId}; found ${gameMaps.length}.`);
    return [entry.mapSpaceId, gameMaps[0]!] as const;
  }));
  const publishedMapIds = new Set(imagery.map((entry) => entry.mapSpaceId));
  const allMaps = queryCatalogMaps(db).records;
  const allMapIds = new Set(allMaps.map((map) => map.mapSpaceId));
  const mapSpaceLabels = new Map(allMaps.filter((map) => publishedMapIds.has(map.mapSpaceId)).map((map) => [map.mapSpaceId, map.label]));
  for (const mapId of publishedMapIds) if (!allMapIds.has(mapId)) throw new Error(`Imagery references an unknown catalog map: ${mapId}.`);
  const publishedOffsets = worldOffsets.filter((offset) => publishedMapIds.has(offset.mapSpaceId)).sort((left, right) => left.mapSpaceId.localeCompare(right.mapSpaceId));
  if (publishedOffsets.length !== publishedMapIds.size || new Set(publishedOffsets.map((offset) => offset.mapSpaceId)).size !== publishedMapIds.size) throw new Error("Publication requires one reviewed world offset per published map.");
  const publishedExtents = new Map([...gameMapByMap].map(([mapSpaceId, layer]) => [mapSpaceId, layer.extent] as const));
  // Map markers link creature pages, so the grouping of creature records into pages comes first. An excluded record has
  // no page, so it takes no part in the grouping. Unreleased content groups withhold their seeds and every record that
  // only withheld records provide.
  const catalog = queryCatalogSnapshot(db);
  const unreleased: UnreleasedExclusion[] = unreleasedExclusions({
    entities: catalog.entities.records, facts: catalog.facts.records, relations: catalog.relations.records,
    spawnCandidates: new Set(catalog.spawnCandidates.records), groups: unreleasedContent, exclusions,
  });
  const excluded = new Set([...exclusions, ...unreleased].map((exclusion) => exclusion.key));
  const pageOf = pagesOfRecords(catalog.entities.records.filter((entity) => !excluded.has(entity.entityKey)), "npcs");
  const variants = catalogPlaceVariants(db, publishedMapIds);
  const excludedRegionIds = new Set(catalog.regionTemplates.records.flatMap(template => excluded.has(template.entityKey) ? template.instances.map(instance => instance.regionId) : []));
  const sceneOfTransition = new Map(catalog.relations.records.transitions.map((transition) => [transition.transitionId, transition.destinationSceneKey] as const));
  const stones = new Map(queryChallengeStoneRoutes(db, catalog.facts.records.corruption?.heartRequirements?.map((row) => row.sourceId) ?? []).map((route) => [route.placementId, {
    label: route.stoneName,
    destinations: [...new Set(route.transitionIds.flatMap((id) => { const scene = sceneOfTransition.get(id); return scene && !excluded.has(scene) ? [scene] : []; }))].sort(),
  }] as const));
  const mapShards = await generateMapShards(db, store, pageOf, publishedOffsets, protection, publishedMapIds, publishedExtents, variants.copiedPlacementIds, excludedRegionIds, {
    areaOf: new Map(catalog.relations.records.placements.flatMap((placement) => placement.zone?.minorKey && !excluded.has(placement.zone.minorKey) ? [[placement.placementId, placement.zone.minorKey] as const] : [])),
    // The overworld is behind almost every exit, so its page would say nothing about the marker.
    scenes: new Set(catalog.entities.records.flatMap((entity) => entity.kind === "places" && entity.entityKey.startsWith("scenes:") && entity.entityKey !== OVERWORLD_KEY && !excluded.has(entity.entityKey) ? [entity.entityKey] : [])),
    stones,
  });
  const npcLevels = new Map(mapShards.flatMap((entry) => [...entry.npcLevels]));
  const imageryByMap = new Map(imagery.map((entry) => [entry.mapSpaceId, entry.resource]));
  const placements = new Map<string, PublishedPlacement>();
  const placementIdsByKeySets = new Map<string, Set<string>>();
  const regionIdsByMapSpace = new Map<string, string[]>();
  for (const entry of mapShards) {
    const regionIds = new Set<string>();
    for (const resource of entry.resources) {
      for (const region of resource.value.regions) regionIds.add(region.id);
      for (const placement of resource.value.placements) {
        placements.set(placement[0], { placementId: placement[0], mapSpaceId: entry.summary.mapSpaceId, label: mapSpaceLabels.get(entry.summary.mapSpaceId) ?? entry.summary.label, categories: placement[4] });
        for (const key of [...placement[5], ...(placement[6] === null ? [] : resource.value.itemSets[placement[6]] ?? [])]) {
          const ids = placementIdsByKeySets.get(key) ?? new Set<string>();
          ids.add(placement[0]);
          placementIdsByKeySets.set(key, ids);
        }
      }
    }
    regionIdsByMapSpace.set(entry.summary.mapSpaceId, [...regionIds].sort());
  }
  const placementIdsByKey = new Map([...placementIdsByKeySets].map(([key, ids]) => [key, [...ids].sort()]));
  // A page that names a placement that a fold merged links the marker that shows it.
  const spots = new Map(placements);
  for (const entry of mapShards) for (const [placementId, target] of entry.mergedInto) spots.set(placementId, placements.get(target)!);
  const indexes = await generateIndexResources(db, store, spots, placementIdsByKey, regionIdsByMapSpace, npcLevels, publishedExtents, exclusions, protection, variants.byScene, new Set(capturedMapSpaceIds), effectDisplayNames, unreleased, catalog, placeMerges, publishedArtwork);
  const identity = queryCatalogMaps(db);
  assertCompleteTooltipCoverage(gate.complete, indexes.publicationIssues);
  const coverage: StaticCoverage = {
    schemaVersion: "compendium.static-coverage.v4", buildId: identity.buildId, catalogId: identity.catalogId,
    ...indexes.coverage, mapCount: mapShards.length, placementCount: placements.size,
  };
  Assert(StaticCoverageSchema, coverage);
  const coverageResource = await writeStaticJson(store, coverage.schemaVersion, coverage, protection);
  // Staging parity reads the withheld records and derived placement copies; the site loads neither.
  const exclusionsValue: StaticExclusions = {
    schemaVersion: "compendium.static-exclusions.v2", buildId: identity.buildId, catalogId: identity.catalogId,
    exclusions: [...exclusions.map((exclusion) => ({ key: exclusion.key, reason: exclusion.reason })), ...unreleased].sort((left, right) => left.key.localeCompare(right.key)),
    placementCopies: [...variants.copyHostByPlacement].sort(([left], [right]) => left.localeCompare(right))
      .map(([placementId, hostPlacementId]) => ({ placementId, hostPlacementId })),
  };
  Assert(StaticExclusionsSchema, exclusionsValue);
  const exclusionsResource = await writeStaticJson(store, exclusionsValue.schemaVersion, exclusionsValue, protection);
  const offsetByMap = new Map(worldOffsets.map((offset) => [offset.mapSpaceId, offset]));
  const maps = mapShards.map((entry) => {
    const mapImagery = imageryByMap.get(entry.summary.mapSpaceId), offset = offsetByMap.get(entry.summary.mapSpaceId);
    if (!mapImagery || !offset) throw new Error(`Publication map has no imagery metadata or reviewed world offset: ${entry.summary.mapSpaceId}.`);
    const gameMap = gameMapByMap.get(entry.summary.mapSpaceId);
    if (!gameMap) throw new Error(`Publication map has no game-map extent: ${entry.summary.mapSpaceId}.`);
    const bounds = {
      min: { x: gameMap.extent[0] + offset.worldX, y: gameMap.extent[1] + offset.worldY },
      max: { x: gameMap.extent[2] + offset.worldX, y: gameMap.extent[3] + offset.worldY },
    };
    return { ...entry.summary, bounds, imagery: mapImagery.reference };
  });
  if (maps.length === 0) throw new Error("Publication has no maps.");
  const worldBounds = maps.reduce((bounds, map) => ({
    min: { x: Math.min(bounds.min.x, map.bounds.min.x), y: Math.min(bounds.min.y, map.bounds.min.y) },
    max: { x: Math.max(bounds.max.x, map.bounds.max.x), y: Math.max(bounds.max.y, map.bounds.max.y) },
  }), structuredClone(maps[0]!.bounds));
  const updates = await generateUpdateResources(store, comparisonSources, catalog, indexes, excluded, release, publishedUpdates, protection);
  const manifest: StaticRootManifest = {
    schemaVersion: "compendium.static-root.v9", buildId: identity.buildId, catalogId: identity.catalogId, mode, complete: gate.complete, release,
    world: { mapSpaceId: "world", label: "Afallon", bounds: worldBounds, offsets: publishedOffsets, unplacedMapSpaceIds: [...allMapIds].filter((mapSpaceId) => !publishedMapIds.has(mapSpaceId)).sort() },
    maps, kinds: [...PUBLIC_KIND_REGISTRY], lists: Object.fromEntries([...indexes.lists].map(([kind, resources]) => [kind, resources.map((resource) => resource.reference)])),
    search: indexes.search.map((resource) => resource.reference), coverage: coverageResource.reference, exclusions: exclusionsResource.reference,
    ...(updates.index.length > 0 ? { updates: updates.index } : {}),
    ...(placeMerges.length ? { placeMerges: placeMerges.map(({ evidence: _evidence, ...merge }) => merge) } : {}),
  };
  Assert(StaticRootManifestSchema, manifest);
  const rootResource = await writeStaticJson(store, manifest.schemaVersion, manifest, protection);
  const groups: Record<string, GeneratedStaticResource<unknown>[]> = {
    root: [rootResource], map: mapShards.flatMap((entry) => entry.resources), imageryMetadata: imagery.map((entry) => entry.resource),
    search: indexes.search, lists: [...indexes.lists.values()].flat(), documents: [...indexes.documents.values()],
    optionalGeometry: mapShards.flatMap((entry) => entry.geometry), coverage: [coverageResource], exclusions: [exclusionsResource],
    ...(updates.resources.length > 0 ? { updates: updates.resources } : {}),
  };
  // The map loads the root, its map parts, and imagery declarations before it is ready. Other groups load on demand.
  const essentialBytes = [...groups.root!, ...groups.map!, ...groups.imageryMetadata!].reduce((sum, resource) => sum + resource.identity.bytes, 0);
  const resources = [...new Map(Object.entries(groups).filter(([name]) => name !== "root").flatMap(([, values]) => values).map((resource) => [resource.reference.path, { reference: resource.reference, identity: resource.identity }])).values()];
  const assetsByPath = new Map<string, PublicationCandidateAsset>();
  for (const entry of imagery) for (const layer of entry.resource.value.layers) for (const tile of layer.tiles) assetsByPath.set(tile.url, { path: tile.url, identity: { sha256: tile.sha256, bytes: tile.bytes } });
  for (const asset of indexes.artwork) assetsByPath.set(asset.path, asset);
  const assets = [...assetsByPath.values()].sort((left, right) => left.path.localeCompare(right.path));
  const root = { reference: rootResource.reference, identity: rootResource.identity };
  await verifyPublicationGraph(store, root, resources, assets, gate);
  const measurements: PublicationMeasurements = {
    groups: {}, essentialBytes,
    essentialRequests: groups.root!.length + groups.map!.length + groups.imageryMetadata!.length,
    applicationCode: { bytes: null, reason: "Application code is measured separately by the static site build." },
  };
  for (const [name, values] of Object.entries(groups)) {
    const unique = [...new Map(values.map((resource) => [resource.identity.sha256, resource])).values()];
    let gzipBytes = 0;
    for (const resource of unique) {
      await pipeline(
        createReadStream(store.objectPath(resource.identity.sha256), { highWaterMark: 1024 * 1024 }),
        createGzip({ level: 9 }),
        new Writable({ write(chunk: Buffer, _encoding, callback) { gzipBytes += chunk.length; callback(); } }),
      );
    }
    measurements.groups[name] = { resources: unique.length, bytes: unique.reduce((sum, resource) => sum + resource.identity.bytes, 0), gzipBytes };
  }
  measurements.groups.images = { resources: assets.length, bytes: assets.reduce((sum, asset) => sum + asset.identity.bytes, 0), gzipBytes: null };
  measurements.groups.artwork = { resources: indexes.artwork.length, bytes: indexes.artwork.reduce((sum, asset) => sum + asset.identity.bytes, 0), gzipBytes: null };
  return { manifest, root, resources, assets, comparisonInputs: [...updates.retained.values()], measurements, publicationIssues: indexes.publicationIssues };
}
