import type { Database } from "bun:sqlite";
import type { EntityDetail, NormalizedPatrolPath, CatalogEndpoint, CatalogEntityRow, CatalogFacts, CatalogItemFacts, CatalogStatValue, CatalogNpcFacts, CatalogNpcAdventurer, CatalogNpcFlightNetwork, NormalizedNpcAdventurer, NormalizedNpcFlightNetwork, CatalogTaskFacts, CatalogQuestFacts, CatalogPlaceFacts, CatalogPropertyFacts, CatalogAbilityFacts, CatalogRecipeFacts, CatalogGearSetFacts, CatalogDropRow, CatalogVendorRow, CatalogGatherRow, CatalogContainerRow, CatalogInteractionRow, CatalogGatedSourceRow, CatalogAvailabilityRule, CatalogQuestRow, CatalogRecipeRow, CatalogPlacementRow, CatalogTransitionRow, CatalogCondition, CatalogRequirement, CatalogRequirementSpan, CatalogRequirementGroup, CatalogRequirementNamedValue, CatalogRequirementEntry, CatalogRequirementTime, CatalogRelations } from "@afallon/contracts/catalog";
import type { CatalogClothDrops, CatalogCorruptionFacts } from "@afallon/contracts/catalog";
import type { CatalogGatheringNode, CatalogMechanicsRule, CatalogProgression, CatalogProgressionApplier, CatalogProgressionFact, CatalogProgressionLearner, CatalogProgressionUnlock, CatalogRandomChoice, NormalizedOwnerGameAction, NormalizedReference, ProgressionDetails } from "@afallon/contracts/catalog";
import { regionEntityKey, type ProvenanceReference } from "@afallon/contracts/catalog";
import { assertSchema, type RegionGameplaySchema } from "@afallon/contracts";
import { Type, type Static } from "typebox";
import { categoryLabel } from "@afallon/contracts/public";
import { readCoverageAccountingSummary, type CoverageAccountingSummary } from "./coverage-accounting";
import { CREATURE_TYPES } from "./decoders";
import { containerTypeFromHierarchyPath } from "./world";

export interface CatalogQueryIdentity {
  buildId: string;
  catalogId: string;
}

export interface CatalogMapSummary {
  mapSpaceId: string;
  label: string;
  placementCount: number;
  regionCount: number;
}

export interface CatalogMapPlacement {
  placementId: string;
  sceneNativeId: number;
  scenePath: string;
  mapSpaceId: string;
  worldPosition: { x: number; y: number; z: number };
  position: [number, number];
  height: number;
  label: string | null;
  shape: unknown;
  roles: Array<{ role: string; scope: string; npcEntityKey: string | null }>;
  itemEntityKeys: string[];
  sourceDetails: Array<{ sourceId: string; family: string; data: Record<string, unknown> }>;
  randomChoices: ReadonlyArray<CatalogRandomChoice>;
}

export interface CatalogMapRegion {
  regionId: string;
  mapSpaceId: string;
  name: string;
  shape: "box" | "sphere";
  geometry: unknown;
}

export interface CatalogMapConnection {
  transitionId: string;
  sourcePlacementId: string | null;
  destinationMapSpaceId: string | null;
  kind: string;
}

export interface CatalogSpatialContext {
  bindings: Array<{ mapSpaceId: string; sceneNativeId: number; scenePath: string; frame: Record<string, unknown>; domain: Record<string, unknown> }>;
  sceneSpawns: Array<{ sceneNativeId: number; position: { x: number; y: number; z: number } }>;
  patrolPaths: NormalizedPatrolPath[];
}

export interface CatalogMapFacts {
  mapSpaceId: string;
  label: string;
  placements: CatalogMapPlacement[];
  regions: CatalogMapRegion[];
  connections: CatalogMapConnection[];
}

export interface CatalogSearchSummary {
  entityKey: string;
  kind: string;
  nativeId: number | null;
  name: string | null;
  description: string | null;
}

export interface CatalogRegionTemplate extends CatalogSearchSummary {
  sourceKey: string;
  sourceFieldPath: string;
  gameplay: Static<typeof RegionGameplaySchema>;
  parentMajorRegionEntityKey: string | null;
  instances: { regionId: string; sceneNativeId: number; mapSpaceId: string | null }[];
  provenance: ProvenanceReference[];
}

export interface CatalogImageryMetadata {
  assetId: string;
  mapSpaceId: string;
  kind: "game-map" | "captured";
  sha256: string;
  bytes: number;
  metadata: unknown;
  provenance: unknown;
}

export interface CatalogCoverage {
  accounting: CoverageAccountingSummary;
  unresolvedIssues: Array<{ issueId: string; kind: string; subjectKey: string; semanticDiscriminator: string; occurrenceCount: number }>;
  exclusions: Array<{ exclusionId: string; kind: string; subjectKey: string; detail: string; mapSpaceIds: string[] }>;
  occurrenceCount: number;
}

export interface CatalogQueryResult<T> extends CatalogQueryIdentity {
  records: T;
}

function identity(db: Database): CatalogQueryIdentity {
  const row = db.query<{ build_id: string; catalog_id: string }, []>("SELECT build_id, catalog_id FROM catalog_metadata").get();
  if (!row) throw new Error("Catalog metadata is missing.");
  return { buildId: row.build_id, catalogId: row.catalog_id };
}

function parse(value: string): unknown { return JSON.parse(value); }
function object(value: string): Record<string, unknown> {
  const parsed = parse(value);
  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("Catalog JSON column does not contain an object.");
  return parsed as Record<string, unknown>;
}
function recordPosition(value: unknown): { x: number; y: number; z: number } | null {
  if (value === null || typeof value !== "object" || !("x" in value) || !("y" in value) || !("z" in value)) return null;
  return typeof value.x === "number" && Number.isFinite(value.x) && typeof value.y === "number" && Number.isFinite(value.y) && typeof value.z === "number" && Number.isFinite(value.z) ? { x: value.x, y: value.y, z: value.z } : null;
}
function textArray(value: string): string[] {
  const parsed = parse(value);
  if (!Array.isArray(parsed) || parsed.some((entry) => typeof entry !== "string")) throw new Error("Catalog JSON column does not contain a string array.");
  return parsed;
}

// The random choices that can disable each placement, from the outermost to the innermost. A choice whose target is an
// ancestor of another choice's target has the shorter target path, so the target path length orders the nesting.
function randomChoicesByPlacement(db: Database, mapSpaceId: string | null = null): Map<string, ReadonlyArray<CatalogRandomChoice>> {
  const rows = db.query<{ placement_id: string; choice_id: string; number_to_enable: number; entry_count: number; option_count: number; entry_index: number; depth: number }, [string | null, string | null]>(`
    SELECT DISTINCT ps.placement_id, c.choice_id, c.number_to_enable, c.entry_count, e.entry_index, length(e.target_path) AS depth,
      (SELECT COUNT(DISTINCT COALESCE(o.target_path, 'entry ' || o.entry_index)) FROM random_choice_entries o WHERE o.choice_id = c.choice_id) AS option_count
    FROM random_choice_entries e
    JOIN random_choices c ON c.choice_id = e.choice_id
    JOIN json_each(e.source_ids_json) s
    JOIN placement_sources ps ON ps.source_id = s.value
    JOIN placements p ON p.placement_id = ps.placement_id
    WHERE ? IS NULL OR p.map_space_id = ?
    ORDER BY ps.placement_id, c.choice_id, e.entry_index
  `).all(mapSpaceId, mapSpaceId);
  const grouped = new Map<string, Map<string, { entryCount: number; optionCount: number; numberToEnable: number; entryIndexes: number[]; depth: number }>>();
  for (const row of rows) {
    const choices = grouped.get(row.placement_id) ?? new Map();
    const choice = choices.get(row.choice_id) ?? { entryCount: row.entry_count, optionCount: row.option_count, numberToEnable: row.number_to_enable, entryIndexes: [], depth: row.depth };
    if (!choice.entryIndexes.includes(row.entry_index)) choice.entryIndexes.push(row.entry_index);
    choice.depth = Math.min(choice.depth, row.depth);
    choices.set(row.choice_id, choice);
    grouped.set(row.placement_id, choices);
  }
  const result = new Map<string, ReadonlyArray<CatalogRandomChoice>>();
  for (const [placementId, choices] of grouped) {
    result.set(placementId, [...choices].sort(([idA, a], [idB, b]) => a.depth - b.depth || idA.localeCompare(idB)).map(([choiceId, choice]) => ({
      // RandomActivator.Start clamps numberToEnable into 0..entries. An entry without a known target is its own option.
      choiceId, entries: choice.entryCount, options: choice.optionCount, enabled: Math.max(0, Math.min(choice.numberToEnable, choice.entryCount)),
      entryIndexes: [...choice.entryIndexes].sort((left, right) => left - right),
    })));
  }
  return result;
}

export function queryCatalogMaps(db: Database): CatalogQueryResult<CatalogMapSummary[]> {
  const records = db.query<{ map_space_id: string; label: string; placement_count: number; region_count: number }, []>(`
    SELECT m.map_space_id, m.label,
      (SELECT count(*) FROM placements p WHERE p.build_id = m.build_id AND p.map_space_id = m.map_space_id) AS placement_count,
      (SELECT count(*) FROM regions r WHERE r.build_id = m.build_id AND r.map_space_id = m.map_space_id) AS region_count
    FROM map_spaces m ORDER BY m.map_space_id
  `).all().map((row) => ({ mapSpaceId: row.map_space_id, label: row.label, placementCount: row.placement_count, regionCount: row.region_count }));
  return { ...identity(db), records };
}

export function queryCatalogMap(db: Database, mapSpaceId: string): CatalogQueryResult<CatalogMapFacts | null> {
  const map = db.query<{ map_space_id: string; label: string }, [string]>("SELECT map_space_id, label FROM map_spaces WHERE map_space_id = ?").get(mapSpaceId);
  if (map === null) return { ...identity(db), records: null };
  const rolesByPlacement = new Map<string, CatalogMapPlacement["roles"]>();
  const randomChoices = randomChoicesByPlacement(db, mapSpaceId);
  for (const row of db.query<{ placement_id: string; role: string; scope: string; npc_entity_key: string | null }, [string]>(`
    SELECT r.placement_id, r.role, r.scope, r.npc_entity_key FROM placement_roles r
    JOIN placements p ON p.placement_id = r.placement_id
    WHERE p.map_space_id = ? ORDER BY r.placement_id, r.role, r.scope, COALESCE(r.npc_entity_key, '')
  `).all(mapSpaceId)) {
    const roles = rolesByPlacement.get(row.placement_id) ?? [];
    roles.push({ role: row.role, scope: row.scope, npcEntityKey: row.npc_entity_key });
    rolesByPlacement.set(row.placement_id, roles);
  }
  const itemsByPlacement = new Map<string, string[]>();
  for (const row of db.query<{ placement_id: string; item_entity_key: string }, [string]>(`
    SELECT DISTINCT p.placement_id, s.item_entity_key FROM placements p
    JOIN item_sources s JOIN json_each(s.placement_ids_json) j ON j.value = p.placement_id
    WHERE p.map_space_id = ? ORDER BY p.placement_id, s.item_entity_key
  `).all(mapSpaceId)) {
    const items = itemsByPlacement.get(row.placement_id) ?? [];
    items.push(row.item_entity_key);
    itemsByPlacement.set(row.placement_id, items);
  }
  const sourceDetailsByPlacement = new Map<string, CatalogMapPlacement["sourceDetails"]>();
  for (const row of db.query<{ placement_id: string; source_id: string; family: string; data_json: string }, [string]>(`
    SELECT d.placement_id, d.source_id, d.family, d.data_json FROM source_details d
    JOIN placements p ON p.placement_id = d.placement_id
    WHERE p.map_space_id = ? ORDER BY d.placement_id, d.source_id, d.family, d.detail_id
  `).all(mapSpaceId)) {
    const details = sourceDetailsByPlacement.get(row.placement_id) ?? [];
    details.push({ sourceId: row.source_id, family: row.family, data: object(row.data_json) });
    sourceDetailsByPlacement.set(row.placement_id, details);
  }
  const placements = db.query<{ placement_id: string; scene_native_id: number; scene_path: string; map_space_id: string; world_x: number; world_y: number; world_z: number; map_x: number; map_y: number; label: string | null; shape_json: string | null }, [string]>(
    "SELECT placement_id, scene_native_id, scene_path, map_space_id, world_x, world_y, world_z, map_x, map_y, label, shape_json FROM placements WHERE map_space_id = ? AND map_x IS NOT NULL AND map_y IS NOT NULL ORDER BY placement_id",
  ).all(mapSpaceId).map((row) => ({ placementId: row.placement_id, sceneNativeId: row.scene_native_id, scenePath: row.scene_path, mapSpaceId: row.map_space_id, worldPosition: { x: row.world_x, y: row.world_y, z: row.world_z }, position: [row.map_x, row.map_y] as [number, number], height: row.world_y, label: row.label, shape: row.shape_json === null ? null : parse(row.shape_json), roles: rolesByPlacement.get(row.placement_id) ?? [], itemEntityKeys: itemsByPlacement.get(row.placement_id) ?? [], sourceDetails: sourceDetailsByPlacement.get(row.placement_id) ?? [], randomChoices: randomChoices.get(row.placement_id) ?? [] }));
  const regions = db.query<{ region_id: string; map_space_id: string; name: string; shape: "box" | "sphere"; map_geometry_json: string }, [string]>(
    "SELECT region_id, map_space_id, name, shape, map_geometry_json FROM regions WHERE map_space_id = ? AND map_geometry_json IS NOT NULL ORDER BY region_id",
  ).all(mapSpaceId).map((row) => ({ regionId: row.region_id, mapSpaceId: row.map_space_id, name: row.name, shape: row.shape, geometry: parse(row.map_geometry_json) }));
  const connections = db.query<{ transition_id: string; source_placement_id: string | null; destination_map_space_id: string | null; transition_kind: string }, [string]>(`
    SELECT t.transition_id, ps.placement_id AS source_placement_id, t.destination_map_space_id, t.transition_kind
    FROM transitions t
    LEFT JOIN placement_sources ps ON ps.source_id = t.source_id
    LEFT JOIN placements p ON p.placement_id = ps.placement_id
    WHERE p.map_space_id = ? ORDER BY t.transition_id, COALESCE(ps.placement_id, '')
  `).all(mapSpaceId).map((row) => ({ transitionId: row.transition_id, sourcePlacementId: row.source_placement_id, destinationMapSpaceId: row.destination_map_space_id, kind: row.transition_kind }));
  return { ...identity(db), records: { mapSpaceId: map.map_space_id, label: map.label, placements, regions, connections } };
}

export function queryCatalogSpatialContext(db: Database): CatalogQueryResult<CatalogSpatialContext> {
  const bindings = db.query<{ map_space_id: string; scene_native_id: number; scene_path: string; frame_json: string; domain_json: string }, []>(
    "SELECT map_space_id, scene_native_id, scene_path, frame_json, domain_json FROM map_space_bindings ORDER BY map_space_id, binding_id",
  ).all().map((row) => ({ mapSpaceId: row.map_space_id, sceneNativeId: row.scene_native_id, scenePath: row.scene_path, frame: object(row.frame_json), domain: object(row.domain_json) }));
  const sceneSpawns = db.query<{ scene_native_id: number; detail_json: string }, []>("SELECT scene_native_id, detail_json FROM scene_spawns ORDER BY scene_native_id").all().map((row) => {
    const detail = object(row.detail_json), position = recordPosition(detail.position);
    if (!position) throw new Error(`Scene spawn ${row.scene_native_id} has no finite position.`);
    return { sceneNativeId: row.scene_native_id, position };
  });
  const patrolPaths = db.query<{ detail_json: string }, []>("SELECT detail_json FROM patrol_paths ORDER BY path_key").all().map((row) => parse(row.detail_json) as NormalizedPatrolPath);
  return { ...identity(db), records: { bindings, sceneSpawns, patrolPaths } };
}

export function queryCatalogSearch(db: Database): CatalogQueryResult<CatalogSearchSummary[]> {
  const records = db.query<{ entity_key: string; kind: string; native_id: number | null; name: string | null; description: string | null }, []>(
    "SELECT entity_key, kind, native_id, name, description FROM canonical_entities ORDER BY kind, native_id, entity_key",
  ).all().map((row) => ({ entityKey: row.entity_key, kind: row.kind, nativeId: row.native_id, name: row.name, description: row.description }));
  return { ...identity(db), records };
}

export function queryCatalogRegionTemplates(db: Database): CatalogQueryResult<CatalogRegionTemplate[]> {
  const rows = db.query<{ entity_key: string; native_id: number | null; source_key: string; name: string | null; description: string | null; details_json: string; provenance_json: string }, []>(
    "SELECT entity_key, native_id, source_key, name, description, details_json, provenance_json FROM canonical_entities WHERE kind = 'regions' AND typeof(source_key) = 'text' ORDER BY entity_key",
  ).all();
  const instances = new Map<string, CatalogRegionTemplate["instances"]>();
  if (rows.length) for (const row of db.query<{ template_entity_key: string; region_id: string; scene_native_id: number; map_space_id: string | null }, []>(`
    SELECT t.template_entity_key, r.region_id, r.scene_native_id, r.map_space_id
    FROM region_template_instances t JOIN regions r USING(region_id)
    ORDER BY t.template_entity_key, r.region_id
  `).all()) {
    let list = instances.get(row.template_entity_key);
    if (!list) instances.set(row.template_entity_key, list = []);
    list.push({ regionId: row.region_id, sceneNativeId: row.scene_native_id, mapSpaceId: row.map_space_id });
  }
  const majors = new Set(rows.filter(row => (parse(row.details_json) as Pick<CatalogRegionTemplate, "gameplay">).gameplay.regionType.value === 1).map(row => row.source_key));
  const records = rows.map((row): CatalogRegionTemplate => {
    const { gameplay, sourceFieldPath } = parse(row.details_json) as Pick<CatalogRegionTemplate, "gameplay" | "sourceFieldPath">;
    const parent = gameplay.parentMajorRegion;
    return {
      entityKey: row.entity_key, kind: "regions", nativeId: row.native_id, sourceKey: row.source_key,
      sourceFieldPath, name: row.name, description: row.description, gameplay,
      parentMajorRegionEntityKey: gameplay.regionType.value === 0 && parent && "sourceKey" in parent && majors.has(parent.sourceKey) ? regionEntityKey(parent.sourceKey) : null,
      instances: instances.get(row.entity_key) ?? [], provenance: parse(row.provenance_json) as ProvenanceReference[],
    };
  });
  return { ...identity(db), records };
}

export function queryCatalogFullEntities(db: Database): CatalogQueryResult<EntityDetail[]> {
  const records = db.query<{ detail_json: string }, []>("SELECT detail_json FROM entity_details ORDER BY entity_key").all().map((row) => parse(row.detail_json) as EntityDetail);
  return { ...identity(db), records };
}

export function queryCatalogImagery(db: Database, mapSpaceId?: string): CatalogQueryResult<CatalogImageryMetadata[]> {
  const rows = mapSpaceId === undefined
    ? db.query<{ asset_id: string; map_space_id: string; kind: "game-map" | "captured"; sha256: string; bytes: number; metadata_json: string; provenance_json: string }, []>("SELECT asset_id, map_space_id, kind, sha256, bytes, metadata_json, provenance_json FROM imagery_assets ORDER BY map_space_id, kind, asset_id").all()
    : db.query<{ asset_id: string; map_space_id: string; kind: "game-map" | "captured"; sha256: string; bytes: number; metadata_json: string; provenance_json: string }, [string]>("SELECT asset_id, map_space_id, kind, sha256, bytes, metadata_json, provenance_json FROM imagery_assets WHERE map_space_id = ? ORDER BY kind, asset_id").all(mapSpaceId);
  const records = rows.map((row) => ({ assetId: row.asset_id, mapSpaceId: row.map_space_id, kind: row.kind, sha256: row.sha256, bytes: row.bytes, metadata: parse(row.metadata_json), provenance: parse(row.provenance_json) }));
  return { ...identity(db), records };
}

export function queryCatalogCoverage(db: Database): CatalogQueryResult<CatalogCoverage> {
  const unresolvedIssues = db.query<{ issue_id: string; kind: string; subject_key: string; semantic_discriminator: string; occurrence_count: number }, []>(`
    SELECT i.issue_id, i.kind, i.subject_key, i.semantic_discriminator, count(o.occurrence_id) AS occurrence_count
    FROM coverage_issues i LEFT JOIN coverage_occurrences o ON o.issue_id = i.issue_id
    WHERE i.state = 'unresolved'
    GROUP BY i.issue_id ORDER BY i.kind, i.subject_key, i.semantic_discriminator, i.issue_id
  `).all().map((row) => ({ issueId: row.issue_id, kind: row.kind, subjectKey: row.subject_key, semanticDiscriminator: row.semantic_discriminator, occurrenceCount: row.occurrence_count }));
  const exclusions = db.query<{ exclusion_id: string; kind: string; subject_key: string; detail: string; map_space_ids_json: string }, []>(
    "SELECT exclusion_id, kind, subject_key, detail, map_space_ids_json FROM coverage_exclusions ORDER BY kind, subject_key, exclusion_id",
  ).all().map((row) => ({ exclusionId: row.exclusion_id, kind: row.kind, subjectKey: row.subject_key, detail: row.detail, mapSpaceIds: textArray(row.map_space_ids_json) }));
  const occurrenceCount = Number(db.query<{ count: number }, []>("SELECT count(*) AS count FROM coverage_occurrences").get()?.count ?? 0);
  const catalog = identity(db);
  return { ...catalog, records: { unresolvedIssues, exclusions, occurrenceCount, accounting: readCoverageAccountingSummary(db, catalog.buildId) } };
}

// Talents, level templates, talent points, and spellbooks are progression records without entity rows. Their names let
// requirements name them instead of showing a record id.
function entityEndpointIndex(db: Database): Map<string, CatalogEndpoint> {
  const rows = db.query<{ entity_key: string; name: string | null }, []>("SELECT entity_key, name FROM canonical_entities UNION ALL SELECT entity_key, name FROM progression_facts WHERE kind IN ('bonuses', 'levels', 'treePoints', 'spellbooks') ORDER BY entity_key").all();
  return new Map(rows.map((row) => [row.entity_key, { entityKey: row.entity_key, label: row.name }]));
}
function endpoint(index: ReadonlyMap<string, CatalogEndpoint>, key: string | null, label: string | null): CatalogEndpoint {
  if (key !== null) return index.get(key) ?? { entityKey: null, label: label ?? key };
  return { entityKey: null, label: label ?? "Unknown" };
}
function endpointJson(index: ReadonlyMap<string, CatalogEndpoint>, value: unknown): CatalogEndpoint {
  if (value === null || typeof value !== "object") return { entityKey: null, label: "Unknown" };
  const key = "entityKey" in value && typeof value.entityKey === "string" ? value.entityKey : null;
  const label = "label" in value && typeof value.label === "string" ? value.label : key ?? "Unknown";
  return endpoint(index, key, label);
}
function nullableEndpointJson(index: ReadonlyMap<string, CatalogEndpoint>, value: unknown): CatalogEndpoint | null {
  return value === null ? null : endpointJson(index, value);
}
function npcAdventurer(index: ReadonlyMap<string, CatalogEndpoint>, value: string | number | null | undefined): CatalogNpcAdventurer | null {
  if (value == null) return null;
  const row = parse(String(value)) as NormalizedNpcAdventurer;
  return {
    class: nullableEndpointJson(index, row.class), race: nullableEndpointJson(index, row.race), preferredTree: nullableEndpointJson(index, row.preferredTree), keepPhaseAbilities: row.keepPhaseAbilities, aiLogicTemplateKey: row.aiLogicTemplateKey,
    specialization: row.specialization === null ? null : { class: nullableEndpointJson(index, row.specialization.class), role: row.specialization.role, preferredTree: nullableEndpointJson(index, row.specialization.preferredTree), behaviorName: row.specialization.behaviorName, priorityAbilities: row.specialization.priorityAbilities.map((entry) => endpointJson(index, entry)), blockedAbilities: row.specialization.blockedAbilities.map((entry) => endpointJson(index, entry)), blockedBonuses: row.specialization.blockedBonuses, allowedForms: row.specialization.allowedForms },
  };
}
function npcFlightNetwork(index: ReadonlyMap<string, CatalogEndpoint>, value: string | number | null | undefined): CatalogNpcFlightNetwork | null {
  if (value == null) return null;
  const row = parse(String(value)) as NormalizedNpcFlightNetwork;
  return { ...row, currency: nullableEndpointJson(index, row.currency) };
}
function placementIdsByNpc(db: Database): Map<string, string[]> {
  const result = new Map<string, string[]>();
  for (const row of db.query<{ npc_entity_key: string; placement_id: string }, []>("SELECT DISTINCT npc_entity_key, placement_id FROM placement_roles WHERE npc_entity_key IS NOT NULL ORDER BY npc_entity_key, placement_id").all()) { const values = result.get(row.npc_entity_key) ?? []; values.push(row.placement_id); result.set(row.npc_entity_key, values); }
  return result;
}

function sourcePlacements(db: Database): Map<string, string[]> {
  const result = new Map<string, string[]>();
  for (const row of db.query<{ source_id: string; placement_id: string }, []>("SELECT source_id, placement_id FROM placement_sources ORDER BY source_id, placement_id").all()) {
    const values = result.get(row.source_id) ?? []; values.push(row.placement_id); result.set(row.source_id, values);
  }
  return result;
}

function availabilityBySource(db: Database): Map<string, CatalogAvailabilityRule[]> {
  const result = new Map<string, CatalogAvailabilityRule[]>();
  for (const row of db.query<{ source_id: string; effect: CatalogAvailabilityRule["effect"]; condition_id: string; duration_seconds: number | null }, []>("SELECT source_id, effect, condition_id, duration_seconds FROM source_gates ORDER BY source_id, effect, condition_id, via_source_id, gate_id").all()) {
    const values = result.get(row.source_id) ?? [];
    if (!values.some((value) => value.effect === row.effect && value.conditionId === row.condition_id && value.durationSeconds === row.duration_seconds)) values.push({ effect: row.effect, conditionId: row.condition_id, durationSeconds: row.duration_seconds });
    result.set(row.source_id, values);
  }
  return result;
}

// A world item source is available under its own requirement conditions and its world source's gates; each
// meaning appears once.
function itemSourceAvailability(conditionIds: readonly string[], gates: readonly CatalogAvailabilityRule[]): CatalogAvailabilityRule[] {
  const own = conditionIds.map((conditionId): CatalogAvailabilityRule => ({ effect: "requires", conditionId, durationSeconds: null }));
  return [...new Map([...own, ...gates].map((rule) => [`${rule.effect}:${rule.conditionId}:${rule.durationSeconds}`, rule])).values()]
    .sort((a, b) => a.effect.localeCompare(b.effect) || a.conditionId.localeCompare(b.conditionId));
}

export function queryCatalogEntities(db: Database): CatalogQueryResult<CatalogEntityRow[]> {
  const artwork = new Map<string, CatalogEntityRow["artwork"]>();
  for (const row of db.query<{ entity_key: string; role: "icon" | "portrait" | "artwork"; asset_id: string; sha256: string; bytes: number; width: number; height: number; source_name: string }, []>(`
    SELECT b.entity_key, b.role, a.asset_id, a.sha256, a.bytes, a.width, a.height, a.source_name FROM artwork_bindings b JOIN artwork_assets a ON a.asset_id = b.asset_id ORDER BY b.entity_key, b.role, a.asset_id
  `).all()) { const values = artwork.get(row.entity_key) ?? []; values.push({ role: row.role, assetId: row.asset_id, sha256: row.sha256, bytes: row.bytes, width: row.width, height: row.height, sourceName: row.source_name }); artwork.set(row.entity_key, values); }
  const records = db.query<{ entity_key: string; kind: string; native_id: number | null; name: string | null; internal_name: string | null; description: string | null; details_json: string }, []>("SELECT entity_key, kind, native_id, name, internal_name, description, details_json FROM canonical_entities ORDER BY kind, native_id, entity_key").all().map((row) => {
    const details = object(row.details_json), icon = details.icon !== null && typeof details.icon === "object" && !Array.isArray(details.icon) ? details.icon as Record<string, unknown> : null;
    const iconAssetName = icon === null ? null : typeof icon.name === "string" ? icon.name : typeof icon.textureName === "string" ? icon.textureName : null;
    return { entityKey: row.entity_key, kind: row.kind, nativeId: row.native_id, name: row.name, internalName: row.internal_name, description: row.description, iconAssetName, artwork: artwork.get(row.entity_key) ?? [] };
  });
  return { ...identity(db), records };
}

function queryTasks(db: Database, refs: ReadonlyMap<string, CatalogEndpoint>): CatalogTaskFacts[] {
  return db.query<{ entity_key: string; task_type: string; target_entity_key: string | null; target_label: string | null; count: number | null; keep_items: number | null; scene_name: string | null }, []>("SELECT entity_key, task_type, target_entity_key, target_label, count, keep_items, scene_name FROM task_facts ORDER BY entity_key").all().map((row) => ({ entityKey: row.entity_key, taskType: row.task_type, target: row.target_entity_key === null && row.target_label === null ? null : endpoint(refs, row.target_entity_key, row.target_label), count: row.count, keepItems: row.keep_items === null ? null : row.keep_items === 1, sceneName: row.scene_name }));
}

export function queryCatalogFacts(db: Database): CatalogQueryResult<CatalogFacts> {
  const refs = entityEndpointIndex(db);
  const conditionById = new Map(queryConditions(db).records.map((condition) => [condition.conditionId, condition]));
  // Gear sets come first: an item's own facts name the set that lists it, so the relation reads
  // from both ends without a second source.
  const gearSetMembers = new Map<string, CatalogEndpoint[]>(), gearSetByItem = new Map<string, CatalogEndpoint>();
  for (const row of db.query<{ entity_key: string; item_entity_key: string | null; item_label: string }, []>("SELECT entity_key, item_entity_key, item_label FROM gear_set_members ORDER BY entity_key, member_index").all()) {
    const values = gearSetMembers.get(row.entity_key) ?? [];
    values.push(endpoint(refs, row.item_entity_key, row.item_label));
    gearSetMembers.set(row.entity_key, values);
    if (row.item_entity_key !== null && !gearSetByItem.has(row.item_entity_key)) gearSetByItem.set(row.item_entity_key, endpoint(refs, row.entity_key, row.entity_key));
  }
  const gearSetTierStats = new Map<string, CatalogStatValue[]>(), gearSetTiers = new Map<string, CatalogGearSetFacts["tiers"]>();
  for (const row of db.query<{ entity_key: string; tier_index: number; stat_entity_key: string | null; stat_label: string; amount: number; is_percent: number }, []>("SELECT entity_key, tier_index, stat_entity_key, stat_label, amount, is_percent FROM gear_set_tier_stats ORDER BY entity_key, tier_index, stat_index").all()) { const key = `${row.entity_key}:${row.tier_index}`, values = gearSetTierStats.get(key) ?? []; values.push({ stat: endpoint(refs, row.stat_entity_key, row.stat_label), amount: row.amount, isPercent: row.is_percent === 1 }); gearSetTierStats.set(key, values); }
  for (const row of db.query<{ entity_key: string; tier_index: number; equipped: number }, []>("SELECT entity_key, tier_index, equipped FROM gear_set_tiers ORDER BY entity_key, tier_index").all()) { const values = gearSetTiers.get(row.entity_key) ?? []; values.push({ equipped: row.equipped, stats: gearSetTierStats.get(`${row.entity_key}:${row.tier_index}`) ?? [] }); gearSetTiers.set(row.entity_key, values); }
  const gearSets = db.query<{ entity_key: string }, []>("SELECT entity_key FROM gear_set_facts ORDER BY entity_key").all().map((row) => ({ entityKey: row.entity_key, members: gearSetMembers.get(row.entity_key) ?? [], tiers: gearSetTiers.get(row.entity_key) ?? [] }));

  const itemStats = new Map<string, CatalogItemFacts["stats"]>(), itemRandomStats = new Map<string, CatalogItemFacts["randomStats"]>(), itemGemStats = new Map<string, CatalogStatValue[]>(), itemSockets = new Map<string, CatalogItemFacts["sockets"]>(), itemGameActions = new Map<string, CatalogItemFacts["gameActions"]>();
  for (const row of db.query<{ entity_key: string; stat_entity_key: string | null; stat_label: string; amount: number; is_percent: number }, []>("SELECT entity_key, stat_entity_key, stat_label, amount, is_percent FROM item_stats ORDER BY entity_key, stat_index").all()) { const values = itemStats.get(row.entity_key) ?? []; values.push({ stat: endpoint(refs, row.stat_entity_key, row.stat_label), amount: row.amount, isPercent: row.is_percent === 1 }); itemStats.set(row.entity_key, values); }
  for (const row of db.query<{ entity_key: string; stat_entity_key: string | null; stat_label: string; min_value: number; max_value: number; is_percent: number; whole: number; chance: number | null }, []>("SELECT entity_key, stat_entity_key, stat_label, min_value, max_value, is_percent, whole, chance FROM item_random_stats ORDER BY entity_key, stat_index").all()) { const values = itemRandomStats.get(row.entity_key) ?? []; values.push({ stat: endpoint(refs, row.stat_entity_key, row.stat_label), min: row.min_value, max: row.max_value, isPercent: row.is_percent === 1, whole: row.whole === 1, chance: row.chance }); itemRandomStats.set(row.entity_key, values); }
  for (const row of db.query<{ entity_key: string; stat_entity_key: string | null; stat_label: string; amount: number; is_percent: number }, []>("SELECT entity_key, stat_entity_key, stat_label, amount, is_percent FROM item_gem_stats ORDER BY entity_key, stat_index").all()) { const values = itemGemStats.get(row.entity_key) ?? []; values.push({ stat: endpoint(refs, row.stat_entity_key, row.stat_label), amount: row.amount, isPercent: row.is_percent === 1 }); itemGemStats.set(row.entity_key, values); }
  for (const row of db.query<{ entity_key: string; template_json: string | null; action_type: string; chance: number; node_action: string; progression_type: string; teleport_type: string; amount: number; alter_action: string | null; requirements_json: string; visual_effect_json: string; target_key: string | null; target_label: string | null }, []>("SELECT entity_key, template_json, action_type, chance, node_action, progression_type, teleport_type, amount, alter_action, requirements_json, visual_effect_json, target_key, target_label FROM item_game_actions ORDER BY entity_key, action_index").all()) {
    const values = itemGameActions.get(row.entity_key) ?? [];
    values.push({ template: row.template_json === null ? null : JSON.parse(row.template_json) as CatalogItemFacts["gameActions"][number]["template"], type: row.action_type, chance: row.chance, nodeAction: row.node_action, progressionType: row.progression_type, teleportType: row.teleport_type, amount: row.amount, alterAction: row.alter_action, requirements: JSON.parse(row.requirements_json), visualEffect: JSON.parse(row.visual_effect_json), target: row.target_key === null && row.target_label === null ? null : endpoint(refs, row.target_key, row.target_label) });
    itemGameActions.set(row.entity_key, values);
  }
  for (const row of db.query<{ entity_key: string; socket_type: string | null; gem_type: string | null }, []>("SELECT entity_key, socket_type, gem_type FROM item_sockets ORDER BY entity_key, socket_index").all()) { const values = itemSockets.get(row.entity_key) ?? []; values.push({ socketType: row.socket_type, gemType: row.gem_type }); itemSockets.set(row.entity_key, values); }
  const items = db.query<{ entity_key: string; rarity: string | null; item_type: string | null; armor_slot: string | null; weapon_slot: string | null; weapon_type: string | null; armor_type: string | null; attack_speed: number | null; min_damage: number | null; max_damage: number | null; weapon_damage_type: string | null; attack_mode: string | null; physical_label: string | null; random_stats_max: number; gem_type: string | null; enchantment_entity_key: string | null; enchantment_label: string | null; sell_price: number | null; sell_currency_entity_key: string | null; sell_currency_label: string | null; buy_price: number | null; buy_currency_entity_key: string | null; buy_currency_label: string | null; currency_entity_key: string | null; currency_label: string | null; stack_limit: number; quest_drop_only: number; corruption_token: number; level_requirement: number | null; action_abilities_json: string; use_lines_json: string; condition_ids_json: string }, []>("SELECT * FROM item_facts ORDER BY entity_key").all().map((row) => ({ entityKey: row.entity_key, rarity: row.rarity, itemType: row.item_type, armorSlot: row.armor_slot, weaponSlot: row.weapon_slot, weaponType: row.weapon_type, armorType: row.armor_type, attackSpeed: row.attack_speed, minDamage: row.min_damage, maxDamage: row.max_damage, weaponDamageType: row.weapon_damage_type, attackMode: row.attack_mode, physicalLabel: row.physical_label, stats: itemStats.get(row.entity_key) ?? [], randomStatsMax: row.random_stats_max, randomStats: itemRandomStats.get(row.entity_key) ?? [], sockets: itemSockets.get(row.entity_key) ?? [], gameActions: itemGameActions.get(row.entity_key) ?? [], gem: row.gem_type === null && !itemGemStats.has(row.entity_key) ? null : { gemType: row.gem_type, stats: itemGemStats.get(row.entity_key) ?? [] }, enchantment: row.enchantment_entity_key === null && row.enchantment_label === null ? null : endpoint(refs, row.enchantment_entity_key, row.enchantment_label), sellPrice: row.sell_price, sellCurrency: row.sell_currency_entity_key === null && row.sell_currency_label === null ? null : endpoint(refs, row.sell_currency_entity_key, row.sell_currency_label), buyPrice: row.buy_price, buyCurrency: row.buy_currency_entity_key === null && row.buy_currency_label === null ? null : endpoint(refs, row.buy_currency_entity_key, row.buy_currency_label), currency: row.currency_entity_key === null && row.currency_label === null ? null : endpoint(refs, row.currency_entity_key, row.currency_label), stackLimit: row.stack_limit, questDropOnly: row.quest_drop_only === 1, corruptionToken: row.corruption_token === 1, levelRequirement: row.level_requirement, equipmentRequirements: itemRequirementGroups(conditionById, textArray(row.condition_ids_json), "equipment", row.level_requirement), useConditions: itemRequirementGroups(conditionById, textArray(row.condition_ids_json), "use", null), actionAbilities: (parse(row.action_abilities_json) as Array<{ ability: unknown; rankIndex: number }>).map((value) => ({ ability: endpointJson(refs, value.ability), rankIndex: value.rankIndex })), useLines: parse(row.use_lines_json) as CatalogItemFacts["useLines"], conditionIds: textArray(row.condition_ids_json), gearSet: gearSetByItem.get(row.entity_key) ?? null }));

  const npcStats = new Map<string, CatalogNpcFacts["stats"]>(), phases = new Map<string, CatalogNpcFacts["abilityPhases"]>(), rewards = new Map<string, CatalogNpcFacts["factionRewards"]>();
  const phaseAbilities = new Map<string, CatalogNpcFacts["abilityPhases"][number]["abilities"]>();
  for (const row of db.query<{ entity_key: string; phase_index: number; ability_entity_key: string | null; ability_label: string; rank_index: number }, []>("SELECT entity_key, phase_index, ability_entity_key, ability_label, rank_index FROM npc_phase_abilities ORDER BY entity_key, phase_index, ability_index").all()) { const key = `${row.entity_key}:${row.phase_index}`, values = phaseAbilities.get(key) ?? []; values.push({ ability: endpoint(refs, row.ability_entity_key, row.ability_label), rankIndex: row.rank_index }); phaseAbilities.set(key, values); }
  for (const row of db.query<{ entity_key: string; phase_index: number; name: string | null; requirement: string | null }, []>("SELECT entity_key, phase_index, name, requirement FROM npc_ability_phases ORDER BY entity_key, phase_index").all()) { const values = phases.get(row.entity_key) ?? []; values.push({ phaseIndex: row.phase_index, name: row.name, requirement: row.requirement, abilities: phaseAbilities.get(`${row.entity_key}:${row.phase_index}`) ?? [] }); phases.set(row.entity_key, values); }
  for (const row of db.query<{ entity_key: string; stat_entity_key: string | null; stat_label: string; amount: number; is_percent: number; starting_value: number | null; per_level: number | null; min_value: number | null; max_value: number | null; start_percentage: number | null }, []>("SELECT entity_key, stat_entity_key, stat_label, amount, is_percent, starting_value, per_level, min_value, max_value, start_percentage FROM npc_stats ORDER BY entity_key, stat_index").all()) { const values = npcStats.get(row.entity_key) ?? []; values.push({ stat: endpoint(refs, row.stat_entity_key, row.stat_label), amount: row.amount, isPercent: row.is_percent === 1, startingValue: row.starting_value, perLevel: row.per_level, minValue: row.min_value, maxValue: row.max_value, startPercentage: row.start_percentage }); npcStats.set(row.entity_key, values); }
  for (const row of db.query<{ entity_key: string; faction_entity_key: string | null; faction_label: string; amount: number }, []>("SELECT entity_key, faction_entity_key, faction_label, amount FROM npc_faction_rewards ORDER BY entity_key, reward_index").all()) { const values = rewards.get(row.entity_key) ?? []; values.push({ faction: endpoint(refs, row.faction_entity_key, row.faction_label), amount: row.amount }); rewards.set(row.entity_key, values); }
  const npcs = db.query<Record<string, string | number | null>, []>("SELECT * FROM npc_facts ORDER BY entity_key").all().map((row) => { const specialization = row.loot_specialization_json === null ? null : object(String(row.loot_specialization_json)); return { entityKey: String(row.entity_key), minLevel: row.min_level as number | null, maxLevel: row.max_level as number | null, scalesWithPlayer: row.scales_with_player === 1, npcType: row.npc_type as string | null, creatureType: row.creature_type as string | null, family: row.family as string | null, faction: row.faction_entity_key === null && row.faction_label === null ? null : endpoint(refs, row.faction_entity_key as string | null, row.faction_label as string | null), species: row.species_entity_key === null && row.species_label === null ? null : endpoint(refs, row.species_entity_key as string | null, row.species_label as string | null), isMerchant: row.is_merchant === 1, isQuestGiver: row.is_quest_giver === 1, isCombatEnabled: row.is_combat_enabled === 1, isDummyTarget: row.is_dummy_target === 1, isAuctioneer: row.is_auctioneer === 1, isBanker: row.is_banker === 1, isFlightMaster: row.is_flight_master === 1, hunterTamable: row.hunter_tamable === 1, hunterBeastRole: row.hunter_beast_role as string | null, equipmentAppearanceSelections: row.equipment_appearance_selections as string | null, adventurer: npcAdventurer(refs, row.adventurer_json), flightNetwork: npcFlightNetwork(refs, row.flight_network_json), minRespawn: row.min_respawn as number | null, maxRespawn: row.max_respawn as number | null, minExperience: row.min_experience as number | null, maxExperience: row.max_experience as number | null, lowerLevelExperienceModifier: row.lower_level_experience_modifier as number | null, higherLevelExperienceModifier: row.higher_level_experience_modifier as number | null, experienceBonusPerLevel: row.experience_bonus_per_level as number | null, immuneToStun: row.immune_to_stun === 1, immuneToSlow: row.immune_to_slow === 1, aggroRange: row.aggro_range as number | null, stats: npcStats.get(String(row.entity_key)) ?? [], abilityPhases: phases.get(String(row.entity_key)) ?? [], factionRewards: rewards.get(String(row.entity_key)) ?? [], linkedNpc: row.linked_npc_entity_key === null && row.linked_npc_label === null ? null : endpoint(refs, row.linked_npc_entity_key as string | null, row.linked_npc_label as string | null), lootSpecialization: specialization === null ? null : { armorType: typeof specialization.armorType === "string" ? specialization.armorType : null, weaponTypes: Array.isArray(specialization.weaponTypes) ? specialization.weaponTypes.filter((value): value is string => typeof value === "string") : [], stat: nullableEndpointJson(refs, specialization.stat) } }; });
  const tasks = queryTasks(db, refs);
  const worldQuestFacts = new Map(db.query<{ entity_key: string; available_seconds: number; cooldown_after_completion_seconds: number; cooldown_after_expiry_seconds: number; cooldown_jitter_seconds: number; initial_roll_seconds: number }, []>("SELECT entity_key, available_seconds, cooldown_after_completion_seconds, cooldown_after_expiry_seconds, cooldown_jitter_seconds, initial_roll_seconds FROM world_quest_facts ORDER BY entity_key").all().map((row) => [row.entity_key, { availableSeconds: row.available_seconds, cooldownAfterCompletionSeconds: row.cooldown_after_completion_seconds, cooldownAfterExpirySeconds: row.cooldown_after_expiry_seconds, cooldownJitterSeconds: row.cooldown_jitter_seconds, initialRollSeconds: row.initial_roll_seconds }] as const));
  const quests = db.query<{ entity_key: string; chain_name: string | null; chain_order: number | null; repeatable: number; turn_in_without_npc: number; completed_description: string | null; objective_text: string | null; level_requirement: number | null; level_min: number | null; level_max: number | null; dungeon_entity_key: string | null; dungeon_label: string | null; experience: number | null; condition_ids_json: string }, []>("SELECT entity_key, chain_name, chain_order, repeatable, turn_in_without_npc, completed_description, objective_text, level_requirement, level_min, level_max, dungeon_entity_key, dungeon_label, experience, condition_ids_json FROM quest_facts ORDER BY entity_key").all().map((row) => ({ entityKey: row.entity_key, chainName: row.chain_name, chainOrder: row.chain_order, repeatable: row.repeatable === 1, turnInWithoutNpc: row.turn_in_without_npc === 1, completedDescription: row.completed_description, objectiveText: row.objective_text, levelRequirement: row.level_requirement, levelRange: row.level_min === null || row.level_max === null ? null : { min: row.level_min, max: row.level_max }, dungeon: row.dungeon_entity_key === null && row.dungeon_label === null ? null : endpoint(refs, row.dungeon_entity_key, row.dungeon_label ?? row.dungeon_entity_key ?? ""), experience: row.experience, conditionIds: textArray(row.condition_ids_json), worldQuest: worldQuestFacts.get(row.entity_key) ?? null }));
  const places = db.query<{ entity_key: string; place_type: CatalogPlaceFacts["placeType"]; guide_included: number; guide_description: string | null; level_min: number | null; level_max: number | null; map_space_ids_json: string; bosses_json: string; parent_scene_key: string | null }, []>("SELECT entity_key, place_type, guide_included, guide_description, level_min, level_max, map_space_ids_json, bosses_json, parent_scene_key FROM place_facts ORDER BY entity_key").all().map((row) => ({ entityKey: row.entity_key, placeType: row.place_type, guideIncluded: row.guide_included === 1, guideDescription: row.guide_description, levelRange: row.level_min === null || row.level_max === null ? null : { min: row.level_min, max: row.level_max }, mapSpaceIds: textArray(row.map_space_ids_json), bosses: (parse(row.bosses_json) as unknown[]).map((value) => endpointJson(refs, value)), parentSceneKey: row.parent_scene_key }));
  const properties = db.query<{ entity_key: string; income: number | null; income_interval: number | null; purchase_price: number | null; sell_price: number | null; currency_entity_key: string | null; currency_label: string | null; property_type: string | null }, []>("SELECT entity_key, income, income_interval, purchase_price, sell_price, currency_entity_key, currency_label, property_type FROM property_facts ORDER BY entity_key").all().map((row) => ({ entityKey: row.entity_key, income: row.income, incomeInterval: row.income_interval, purchasePrice: row.purchase_price, sellPrice: row.sell_price, currency: row.currency_entity_key === null && row.currency_label === null ? null : endpoint(refs, row.currency_entity_key, row.currency_label), propertyType: row.property_type }));
  const abilities = db.query<{ entity_key: string; ranks_json: string }, []>("SELECT entity_key, ranks_json FROM ability_facts ORDER BY entity_key").all().map((row): CatalogAbilityFacts => ({ entityKey: row.entity_key, ranks: (parse(row.ranks_json) as Array<{ rankIndex: number; lines: CatalogAbilityFacts["ranks"][number]["lines"] }>).map((rank) => ({ rankIndex: rank.rankIndex, lines: rank.lines })) }));
  const ranks = new Map<string, CatalogRecipeFacts["ranks"]>();
  const products = new Map<string, CatalogRecipeFacts["ranks"][number]["products"]>(), materials = new Map<string, CatalogRecipeFacts["ranks"][number]["materials"]>();
  for (const row of db.query<{ entity_key: string; rank: number; item_entity_key: string | null; item_label: string; count: number; chance: number }, []>("SELECT entity_key, rank, item_entity_key, item_label, count, chance FROM recipe_products ORDER BY entity_key, rank, product_index").all()) { const key = `${row.entity_key}:${row.rank}`, values = products.get(key) ?? []; values.push({ item: endpoint(refs, row.item_entity_key, row.item_label), count: row.count, chance: row.chance }); products.set(key, values); }
  for (const row of db.query<{ entity_key: string; rank: number; item_entity_key: string | null; item_label: string; count: number }, []>("SELECT entity_key, rank, item_entity_key, item_label, count FROM recipe_materials ORDER BY entity_key, rank, material_index").all()) { const key = `${row.entity_key}:${row.rank}`, values = materials.get(key) ?? []; values.push({ item: endpoint(refs, row.item_entity_key, row.item_label), count: row.count }); materials.set(key, values); }
  for (const row of db.query<{ entity_key: string; rank: number; unlock_cost: number; experience: number; craft_time: number }, []>("SELECT entity_key, rank, unlock_cost, experience, craft_time FROM recipe_ranks ORDER BY entity_key, rank").all()) { const values = ranks.get(row.entity_key) ?? []; values.push({ rank: row.rank, unlockCost: row.unlock_cost, experience: row.experience, craftTime: row.craft_time, products: products.get(`${row.entity_key}:${row.rank}`) ?? [], materials: materials.get(`${row.entity_key}:${row.rank}`) ?? [] }); ranks.set(row.entity_key, values); }
  const recipes = db.query<{ entity_key: string; skill_entity_key: string | null; skill_label: string | null; station_entity_key: string | null; station_label: string | null; learned_by_default: number }, []>("SELECT entity_key, skill_entity_key, skill_label, station_entity_key, station_label, learned_by_default FROM recipe_facts ORDER BY entity_key").all().map((row) => ({ entityKey: row.entity_key, skill: row.skill_entity_key === null && row.skill_label === null ? null : endpoint(refs, row.skill_entity_key, row.skill_label), station: row.station_entity_key === null && row.station_label === null ? null : endpoint(refs, row.station_entity_key, row.station_label), learnedByDefault: row.learned_by_default === 1, ranks: ranks.get(row.entity_key) ?? [] }));
  const adventurerItems = db.query<{ item_entity_key: string; kind: "kitUpgradeItem" | "equipmentBand" | "equipmentReward"; npc_entity_key: string | null; minimum_content_level: number | null; equipment_reward_chance: number | null }, []>(`
    SELECT l.item_entity_key, l.kind, l.npc_entity_key, l.minimum_content_level, s.equipment_reward_chance
    FROM adventurer_world_links l JOIN adventurer_world_settings s ON s.build_id = l.build_id
    WHERE l.item_entity_key IS NOT NULL AND l.kind IN ('kitUpgradeItem', 'equipmentBand', 'equipmentReward')
    ORDER BY l.position, l.item_position
  `).all().map((row) => ({
    itemKey: row.item_entity_key, kind: row.kind,
    adventurer: row.npc_entity_key === null ? null : endpoint(refs, row.npc_entity_key, row.npc_entity_key),
    minimumContentLevel: row.minimum_content_level,
    rewardChance: row.kind === "equipmentReward" ? row.equipment_reward_chance : null,
  }));
  const entriesByTable = new Map<number, CatalogFacts["itemLootTables"][number]["entries"]>();
  for (const row of db.query<{ loot_table_id: number; item_entity_key: string; min_count: number; max_count: number; raw_rate: number | null }, []>("SELECT loot_table_id, item_entity_key, min_count, max_count, raw_rate FROM loot_entries ORDER BY loot_table_id, entry_index").all()) {
    const entries = entriesByTable.get(row.loot_table_id) ?? [];
    entries.push({ item: endpoint(refs, row.item_entity_key, row.item_entity_key), min: row.min_count, max: row.max_count, rate: row.raw_rate });
    entriesByTable.set(row.loot_table_id, entries);
  }
  const itemLootTables = db.query<{ loot_table_id: number; level_band_gear: number; payload_json: string }, []>("SELECT loot_table_id, level_band_gear, payload_json FROM loot_tables ORDER BY loot_table_id").all().map((row) => {
    const payload = JSON.parse(row.payload_json) as { includeWorldLoot: boolean; worldLootShare: number; bonusDropChance: number; hasMinimumDrops: boolean; minDroppedItems: number; limitDroppedItems: boolean; maxDroppedItems: number; worldLootStats: number[] | null; worldLootArmorType: { nativeId: number; name: string | null } | null };
    return { id: row.loot_table_id, name: refs.get(`lootTables:${row.loot_table_id}`)?.label ?? `Loot table ${row.loot_table_id}`, ...payload, levelBandGear: row.level_band_gear === 1, entries: entriesByTable.get(row.loot_table_id) ?? [] };
  });
  const corruptionRow = db.query<{ facts_json: string }, []>("SELECT facts_json FROM corruption_facts").get();
  const corruption = corruptionRow === null ? null : parse(corruptionRow.facts_json) as CatalogCorruptionFacts;
  const itemGrantRow = db.query<{ quest_pickups_json: string; dungeon_finder_json: string }, []>("SELECT quest_pickups_json, dungeon_finder_json FROM item_grant_facts").get();
  const questPickups = itemGrantRow === null ? [] : parse(itemGrantRow.quest_pickups_json) as NonNullable<CatalogFacts["questPickups"]>;
  const dungeonFinder = itemGrantRow === null ? null : parse(itemGrantRow.dungeon_finder_json) as CatalogFacts["dungeonFinder"];
  const ownerGameActions: NonNullable<CatalogFacts["ownerGameActions"]> = db.query<{ action_json: string }, []>("SELECT action_json FROM owner_game_actions ORDER BY owner_kind, owner_path, action_index").all().map(({ action_json }) => {
    const row = JSON.parse(action_json) as NormalizedOwnerGameAction;
    return { ownerKind: row.ownerKind, ownerId: row.ownerId, ownerName: row.ownerName, ownerPath: row.ownerPath, owner: row.ownerEntityKey === null ? null : endpoint(refs, row.ownerEntityKey, row.ownerEntityKey),
      sceneNativeId: row.sceneNativeId, actionIndex: row.actionIndex, targets: row.targets, template: row.template, type: row.type, chance: row.chance, nodeAction: row.nodeAction,
      progressionType: row.progressionType, teleportType: row.teleportType, amount: row.amount, alterAction: row.alterAction,
      requirements: row.requirements, visualEffect: row.visualEffect, target: row.target === null ? null : endpoint(refs, row.target.entityKey, row.target.label) };
  });
  const raceStarts: CatalogFacts["raceStarts"] = db.query<{ race_key: string; starting_scene_id: number; scene_key: string | null; starting_position_id: number; position_json: string | null }, []>(
    "SELECT race_key, starting_scene_id, scene_key, starting_position_id, position_json FROM race_starts ORDER BY race_key",
  ).all().map((row) => ({
    race: endpoint(refs, row.race_key, row.race_key),
    scene: row.scene_key === null ? null : endpoint(refs, row.scene_key, row.scene_key),
    startingSceneId: row.starting_scene_id,
    startingPositionId: row.starting_position_id,
    position: row.position_json === null ? null : parse(row.position_json) as { x: number; y: number; z: number },
  }));
  const worldRow = db.query<{ asset: string; job_region_names_json: string | null; maximum_present: number; minimum_job_seconds: number; maximum_job_seconds: number; experience_bar_per_job: number; gold_per_level_per_job: number; equipment_reward_chance: number; source_field_paths_json: string; provenance_json: string }, []>(
    "SELECT asset, job_region_names_json, maximum_present, minimum_job_seconds, maximum_job_seconds, experience_bar_per_job, gold_per_level_per_job, equipment_reward_chance, source_field_paths_json, provenance_json FROM adventurer_world_settings",
  ).get();
  const adventurerWorld: CatalogFacts["adventurerWorld"] = worldRow === null ? null : {
    asset: worldRow.asset, jobRegionNames: worldRow.job_region_names_json === null ? null : JSON.parse(worldRow.job_region_names_json),
    maximumPresent: worldRow.maximum_present, minimumJobSeconds: worldRow.minimum_job_seconds,
    maximumJobSeconds: worldRow.maximum_job_seconds, experienceBarPerJob: worldRow.experience_bar_per_job,
    arrivals: db.query<{ npc_entity_key: string; starting_level: number; join_after_hours: number }, []>(
      "SELECT npc_entity_key, starting_level, join_after_hours FROM adventurer_world_links WHERE kind = 'arrival' ORDER BY position",
    ).all().map((row) => ({ adventurer: endpoint(refs, row.npc_entity_key, row.npc_entity_key), startingLevel: row.starting_level, joinAfterHours: row.join_after_hours })),
    goldPerLevelPerJob: worldRow.gold_per_level_per_job, equipmentRewardChance: worldRow.equipment_reward_chance,
    sourceFieldPaths: JSON.parse(worldRow.source_field_paths_json), provenance: JSON.parse(worldRow.provenance_json),
  };
  const tankRow = db.query<{ tank_item_power_share: number; tank_gear_pieces: number; source_field_paths_json: string; provenance_json: string }, []>(
    "SELECT tank_item_power_share, tank_gear_pieces, source_field_paths_json, provenance_json FROM dungeon_finder_tank_settings",
  ).get();
  const dungeonFinderTank: CatalogFacts["dungeonFinderTank"] = tankRow === null ? null : {
    tankItemPowerShare: tankRow.tank_item_power_share, tankGearPieces: tankRow.tank_gear_pieces,
    sourceFieldPaths: JSON.parse(tankRow.source_field_paths_json), provenance: JSON.parse(tankRow.provenance_json),
  };
  const adventurerInviteEffects: CatalogFacts["adventurerInviteEffects"] = db.query<{ adventurer_key: string; effect_key: string; effect_type_json: string; duration: number; endless: number; first_rank_json: string | null; invite_effect_source_field_path: string; source_field_path: string; first_rank_source_field_path: string | null; source_field_paths_json: string; provenance_json: string }, []>(
    "SELECT adventurer_key, effect_key, effect_type_json, duration, endless, first_rank_json, invite_effect_source_field_path, source_field_path, first_rank_source_field_path, source_field_paths_json, provenance_json FROM adventurer_invite_effects ORDER BY adventurer_key",
  ).all().map((row) => {
    const first = row.first_rank_json === null ? null : JSON.parse(row.first_rank_json) as { petNpcId: number; petDuration: number; petSpawnCount: number; sourceFieldPaths: { petNpcId: string; petDuration: string; petSpawnCount: string } };
    return { adventurer: endpoint(refs, row.adventurer_key, row.adventurer_key), effect: endpoint(refs, row.effect_key, row.effect_key),
      effectType: JSON.parse(row.effect_type_json), duration: row.duration, endless: row.endless === 1,
      firstRank: first === null ? null : { ...first, pet: endpoint(refs, `npcs:${first.petNpcId}`, `NPC ${first.petNpcId}`) },
      inviteEffectSourceFieldPath: row.invite_effect_source_field_path, sourceFieldPath: row.source_field_path, firstRankSourceFieldPath: row.first_rank_source_field_path, sourceFieldPaths: JSON.parse(row.source_field_paths_json), provenance: JSON.parse(row.provenance_json) };
  });
  return { ...identity(db), records: { entities: queryCatalogEntities(db).records, items, npcs, quests, tasks, places, raceStarts, properties, abilities, recipes, gearSets, progression: queryProgression(db), gatheringNodes: queryGatheringNodes(db), adventurerItems, adventurerWorld, dungeonFinderTank, adventurerInviteEffects, itemLootTables, ownerGameActions, corruption, questPickups, dungeonFinder, clothDrops: queryClothDrops(db, refs) } };
}

// ClothDrops.Roll gives cloth only for a creature whose creature type (+0xF8) has the value 2 or 3.
const CLOTH_CREATURE_TYPES = [CREATURE_TYPES[2], CREATURE_TYPES[3]];

// The supplemental cloth drops from the cloth sources of the item index. Every tier carries the same roll settings.
function queryClothDrops(db: Database, refs: ReadonlyMap<string, CatalogEndpoint>): CatalogClothDrops | null {
  const rows = db.query<{ item_entity_key: string; context_json: string }, []>("SELECT item_entity_key, context_json FROM item_sources WHERE source_kind = 'world-loot' AND source_key LIKE 'cloth:%'").all()
    .map((row) => ({ item: endpoint(refs, row.item_entity_key, row.item_entity_key), context: JSON.parse(row.context_json) as { tier: { tierIndex: number; startLevel: number; rampEnd: number; lowWeight: number; highWeight: number; teaserWeight: number }; rawRate: number; min: number; max: number } }))
    .sort((a, b) => a.context.tier.tierIndex - b.context.tier.tierIndex);
  const first = rows[0]?.context;
  if (!first) return null;
  return { creatureTypes: CLOTH_CREATURE_TYPES, dropChance: first.rawRate, minCount: first.min, maxCount: first.max, tiers: rows.map(({ item, context: { tier } }) => ({ item, startLevel: tier.startLevel, rampEnd: tier.rampEnd, lowWeight: tier.lowWeight, highWeight: tier.highWeight, teaserWeight: tier.teaserWeight })) };
}

// Gathering nodes with each source and the placement of that source, when the source has one.
function queryGatheringNodes(db: Database): CatalogGatheringNode[] {
  const sources = new Map<string, CatalogGatheringNode["sources"]>();
  for (const row of db.query<{ node_key: string; source_id: string; source_kind: "spawner-option" | "placed-object"; option_index: number | null; cooldown: number | null; spawner_json: string | null; placement_id: string | null }, []>("SELECT s.node_key, s.source_id, s.source_kind, s.option_index, s.cooldown, s.spawner_json, (SELECT ps.placement_id FROM placement_sources ps WHERE ps.source_id = s.source_id ORDER BY ps.placement_id LIMIT 1) AS placement_id FROM gathering_node_sources s ORDER BY s.node_key, s.source_id, s.option_index").all()) {
    sources.set(row.node_key, [...sources.get(row.node_key) ?? [], { nodeKey: row.node_key, sourceId: row.source_id, sourceKind: row.source_kind, optionIndex: row.option_index, cooldown: row.cooldown, spawner: row.spawner_json === null ? null : JSON.parse(row.spawner_json), placementId: row.placement_id }]);
  }
  const ref = (key: string | null, label: string | null) => key === null && label === null ? null : { entityKey: key, label: label ?? key ?? "Unknown" };
  return db.query<{ entity_key: string; name: string; level_hint: string | null; variant: number; skill_key: string | null; skill_label: string | null; skill_experience: number | null; character_experience: number | null; loot_table_key: string | null; loot_table_label: string | null; condition_id: string | null }, []>("SELECT entity_key, name, level_hint, variant, skill_key, skill_label, skill_experience, character_experience, loot_table_key, loot_table_label, condition_id FROM gathering_nodes ORDER BY entity_key").all()
    .map((row) => ({ entityKey: row.entity_key, name: row.name, levelHint: row.level_hint, variant: row.variant === 1, skill: ref(row.skill_key, row.skill_label), skillExperience: row.skill_experience, characterExperience: row.character_experience, lootTable: ref(row.loot_table_key, row.loot_table_label), conditionId: row.condition_id, sources: sources.get(row.entity_key) ?? [] }));
}

// The world loot settings and the level band that the loot relations keep with each world and level-band entry.
// A world loot binding reaches a creature of at least the minimum rank. A level-band table gives an item only to a
// creature within `levelBandRange` levels of the item's level requirement.
interface LootRules { minimumRank: number; minimumRankName: string; levelBandRange: number | null }

function lootRules(db: Database): LootRules {
  // Supplemental cloth loot is also world loot, but only the binding entries carry the world loot settings.
  const settings = db.query<{ value: string }, []>("SELECT DISTINCT json_extract(context_json, '$.worldLootSettings') AS value FROM item_sources WHERE source_kind = 'world-loot' AND json_extract(context_json, '$.worldLootSettings') IS NOT NULL").all();
  const ranges = db.query<{ value: number }, []>("SELECT DISTINCT json_extract(context_json, '$.levelEligibility.levelBand.range') AS value FROM item_sources WHERE source_kind IN ('npc-loot', 'world-loot') AND json_extract(context_json, '$.levelEligibility') IS NOT NULL").all();
  if (settings.length > 1 || ranges.length > 1) throw new Error("Loot relations disagree on the world loot settings or the level band range.");
  const world = settings.length === 0 ? {} : object(settings[0]!.value);
  return {
    minimumRank: typeof world.minimumNPCRank === "number" ? world.minimumNPCRank : 0,
    minimumRankName: typeof world.minimumNPCRankName === "string" ? world.minimumNPCRankName : "",
    levelBandRange: ranges.length === 0 ? null : ranges[0]!.value,
  };
}

// The creature levels that a world loot binding gives an item to. The binding range bounds the creature level, and 0
// leaves a bound open. An item with a positive level requirement in a level-band table also needs a creature within
// the band range of that requirement. Null means that no creature level qualifies.
function worldCreatureLevel(minimum: number, maximum: number, requiredLevel: number | null, bandRange: number | null): CatalogDropRow["creatureLevel"] {
  let min = Math.max(1, minimum), max = maximum >= 1 ? maximum : null;
  if (requiredLevel !== null && requiredLevel > 0) {
    if (bandRange === null) throw new Error("A level-band world loot entry has no level band range.");
    min = Math.max(min, requiredLevel - bandRange);
    max = Math.min(max ?? Number.POSITIVE_INFINITY, requiredLevel + bandRange);
  }
  return max !== null && max < min ? null : { min, max };
}

export function queryDropRows(db: Database): CatalogQueryResult<CatalogDropRow[]> {
  const refs = entityEndpointIndex(db), placements = placementIdsByNpc(db), rules = lootRules(db), records: CatalogDropRow[] = [];
  const requiredLevels = new Map(db.query<{ item_entity_key: string; source_key: string; required_level: number | null }, []>("SELECT item_entity_key, source_key, json_extract(context_json, '$.levelEligibility.requiredLevel') AS required_level FROM item_sources WHERE source_kind = 'world-loot'").all()
    .map((row) => [`${row.item_entity_key}|${row.source_key}`, row.required_level]));
  const worldOwner = rules.minimumRank <= 0 ? "Any creature" : `Creatures of rank ${rules.minimumRankName || rules.minimumRank} or higher`;
  for (const row of db.query<{ context: "npc" | "world"; owner_entity_key: string | null; binding_index: number; table_rate: number | null; condition_id: string | null; binding_json: string; loot_table_id: number; level_band_gear: number; table_json: string; entry_count: number; entry_index: number; item_entity_key: string; min_count: number; max_count: number; raw_rate: number | null }, []>(`
    SELECT b.context, b.owner_entity_key, b.binding_index, b.raw_rate AS table_rate, b.condition_id, b.payload_json AS binding_json, b.loot_table_id, t.level_band_gear, t.payload_json AS table_json,
      (SELECT COUNT(*) FROM loot_entries n WHERE n.build_id = b.build_id AND n.loot_table_id = b.loot_table_id) AS entry_count,
      e.entry_index, e.item_entity_key, e.min_count, e.max_count, e.raw_rate
    FROM loot_bindings b JOIN loot_tables t ON t.build_id = b.build_id AND t.loot_table_id = b.loot_table_id JOIN loot_entries e ON e.build_id = b.build_id AND e.loot_table_id = b.loot_table_id
    ORDER BY b.context, COALESCE(b.owner_entity_key, ''), b.binding_index, e.entry_index
  `).all()) {
    const binding = object(row.binding_json), table = object(row.table_json);
    const limit = table.limitDroppedItems === true && typeof table.maxDroppedItems === "number" && table.maxDroppedItems >= 1 ? table.maxDroppedItems : null;
    // The minimum-drop pass fills up to the minimum, never past the limit, and picks each entry at most once.
    const minimum = table.hasMinimumDrops === true && typeof table.minDroppedItems === "number" && table.minDroppedItems >= 1 ? Math.min(table.minDroppedItems, limit ?? row.entry_count, row.entry_count) : null;
    let creatureLevel: CatalogDropRow["creatureLevel"] = null;
    if (row.context === "world") {
      const sourceKey = `${row.item_entity_key}|${row.binding_index}:${row.entry_index}`;
      if (row.level_band_gear === 1 && !requiredLevels.has(sourceKey)) throw new Error(`World loot entry ${sourceKey} of a level-band table has no level eligibility.`);
      const requiredLevel = row.level_band_gear === 1 ? requiredLevels.get(sourceKey) ?? null : null;
      creatureLevel = worldCreatureLevel(typeof binding.minimumNPCLevel === "number" ? binding.minimumNPCLevel : 0, typeof binding.maximumNPCLevel === "number" ? binding.maximumNPCLevel : 0, requiredLevel, rules.levelBandRange);
      // No creature level passes both the binding range and the level band, so the game never gives this entry.
      if (creatureLevel === null) continue;
    }
    records.push({
      context: row.context,
      owner: row.owner_entity_key === null ? { entityKey: null, label: worldOwner } : endpoint(refs, row.owner_entity_key, row.owner_entity_key),
      item: endpoint(refs, row.item_entity_key, row.item_entity_key), lootTableId: row.loot_table_id, entryIndex: row.entry_index,
      min: row.min_count, max: row.max_count, rawRate: row.raw_rate, displayedChance: row.raw_rate === null ? null : Math.round(row.raw_rate * 10) / 10,
      tableRate: row.table_rate, tableMinimum: minimum, tableLimit: limit !== null && row.entry_count > limit ? limit : null, creatureLevel,
      conditionIds: row.condition_id === null ? [] : [row.condition_id], placementIds: row.owner_entity_key === null ? [] : placements.get(row.owner_entity_key) ?? [],
    });
  }
  return { ...identity(db), records };
}

/** The NPCs that a spawner can spawn, including the candidates of spawners without a placement. */
export function querySpawnCandidateNpcs(db: Database): CatalogQueryResult<string[]> {
  const records = db.query<{ npc_entity_key: string }, []>("SELECT DISTINCT npc_entity_key FROM spawn_candidates WHERE npc_entity_key IS NOT NULL ORDER BY npc_entity_key").all().map((row) => row.npc_entity_key);
  return { ...identity(db), records };
}

export function queryVendorRows(db: Database): CatalogQueryResult<CatalogVendorRow[]> {
  const refs = entityEndpointIndex(db), placements = placementIdsByNpc(db);
  const records = db.query<{ owner_entity_key: string; item_entity_key: string; currency_entity_key: string | null; cost: number; merchant_table_id: number; stock_index: number; binding_condition: string | null }, []>(`
    SELECT b.owner_entity_key, s.item_entity_key, s.currency_entity_key, s.cost, s.merchant_table_id, s.stock_index, b.condition_id AS binding_condition FROM merchant_bindings b JOIN npc_facts n ON n.entity_key = b.owner_entity_key AND n.is_merchant = 1 JOIN merchant_stock s ON s.build_id = b.build_id AND s.merchant_table_id = b.merchant_table_id ORDER BY b.owner_entity_key, s.merchant_table_id, s.stock_index, b.binding_index
  `).all().map((row) => ({ npc: endpoint(refs, row.owner_entity_key, row.owner_entity_key), item: endpoint(refs, row.item_entity_key, row.item_entity_key), currency: row.currency_entity_key === null ? null : endpoint(refs, row.currency_entity_key, row.currency_entity_key), cost: row.cost, merchantTableId: row.merchant_table_id, stockIndex: row.stock_index, conditionIds: row.binding_condition === null ? [] : [row.binding_condition], placementIds: placements.get(row.owner_entity_key) ?? [] }));
  return { ...identity(db), records };
}

export function queryGatherRows(db: Database): CatalogQueryResult<CatalogGatherRow[]> {
  const refs = entityEndpointIndex(db), records: CatalogGatherRow[] = [];
  for (const row of db.query<{ yield_id: string; source_id: string | null; resource_entity_key: string | null; gathering_node_key: string | null; gathering_node_name: string | null; item_entity_key: string | null; rank: number | null; min_count: number | null; max_count: number | null; payload_json: string }, []>("SELECT y.yield_id, y.source_id, y.resource_entity_key, y.gathering_node_key, n.name AS gathering_node_name, y.item_entity_key, y.rank, y.min_count, y.max_count, y.payload_json FROM resource_yields y LEFT JOIN gathering_nodes n ON n.entity_key = y.gathering_node_key WHERE y.item_entity_key IS NOT NULL ORDER BY y.yield_id").all()) {
    const source = row.source_id === null ? null : db.query<{ placement_id: string; scene_native_id: number; label: string | null }, [string]>("SELECT p.placement_id, p.scene_native_id, p.label FROM placement_sources ps JOIN placements p ON p.placement_id = ps.placement_id WHERE ps.source_id = ? ORDER BY p.placement_id LIMIT 1").get(row.source_id), payload = object(row.payload_json);
    const skillId = typeof payload.gatheringSkillId === "number" ? payload.gatheringSkillId : null, skill = skillId === null || skillId < 0 ? null : endpoint(refs, `skills:${skillId}`, `Skill ${skillId}`);
    records.push({ producerLabel: source?.label ?? (row.resource_entity_key === null ? "Resource" : refs.get(row.resource_entity_key)?.label ?? row.resource_entity_key), sourceId: row.source_id, sceneNativeId: source?.scene_native_id ?? null, resource: row.resource_entity_key === null ? null : endpoint(refs, row.resource_entity_key, row.resource_entity_key), gatheringNode: row.gathering_node_key === null ? null : { entityKey: row.gathering_node_key, label: row.gathering_node_name }, item: endpoint(refs, row.item_entity_key, row.item_entity_key), skill, rank: row.rank, min: row.min_count, max: row.max_count, rawRate: typeof payload.rawRate === "number" ? payload.rawRate : null, conditionIds: [], placementIds: source ? [source.placement_id] : [] });
  }
  return { ...identity(db), records };
}

export function queryContainerRows(db: Database): CatalogQueryResult<CatalogContainerRow[]> {
  const refs = entityEndpointIndex(db), gates = availabilityBySource(db), sources = sourcePlacements(db), records: CatalogContainerRow[] = [];
  for (const row of db.query<{ item_entity_key: string; source_key: string; placement_ids_json: string; condition_ids_json: string; context_json: string }, []>("SELECT item_entity_key, source_key, placement_ids_json, condition_ids_json, context_json FROM item_sources WHERE source_kind = 'container' ORDER BY item_entity_key, source_key").all()) {
    const context = object(row.context_json), sourceId = typeof context.sourceId === "string" ? context.sourceId : null;
    if (sourceId === null) throw new Error(`Container source ${row.source_key} has no source identity.`);
    const placementIds = textArray(row.placement_ids_json);
    if (placementIds.length === 0) placementIds.push(...sources.get(sourceId) ?? []);
    const placement = placementIds.length === 0 ? null : db.query<{ scene_native_id: number }, [string]>("SELECT scene_native_id FROM placements WHERE placement_id = ?").get(placementIds[0]!);
    records.push({ containerType: typeof context.containerType === "string" ? context.containerType : null, sourceId, place: placement === null ? null : endpoint(refs, `scenes:${placement.scene_native_id}`, `Scene ${placement.scene_native_id}`), item: endpoint(refs, row.item_entity_key, row.item_entity_key), min: typeof context.min === "number" ? context.min : null, max: typeof context.max === "number" ? context.max : null, rawRate: typeof context.rawRate === "number" ? context.rawRate : null, availability: itemSourceAvailability(textArray(row.condition_ids_json), gates.get(sourceId) ?? []), placementIds });
  }
  return { ...identity(db), records };
}

export function queryInteractionRows(db: Database): CatalogQueryResult<CatalogInteractionRow[]> {
  const refs = entityEndpointIndex(db), gates = availabilityBySource(db), sources = sourcePlacements(db);
  const records: CatalogInteractionRow[] = [];
  for (const row of db.query<{ item_entity_key: string; source_key: string; placement_ids_json: string; condition_ids_json: string; context_json: string }, []>("SELECT item_entity_key, source_key, placement_ids_json, condition_ids_json, context_json FROM item_sources WHERE source_kind = 'interaction' ORDER BY item_entity_key, source_key").all()) {
    const context = object(row.context_json), sourceId = typeof context.sourceId === "string" ? context.sourceId : null;
    if (sourceId === null) throw new Error(`Interaction source ${row.source_key} has no source identity.`);
    const placementIds = textArray(row.placement_ids_json);
    if (placementIds.length === 0) placementIds.push(...sources.get(sourceId) ?? []);
    const placement = placementIds.length === 0 ? null : db.query<{ scene_native_id: number }, [string]>("SELECT scene_native_id FROM placements WHERE placement_id = ?").get(placementIds[0]!);
    records.push({
      objectName: typeof context.objectName === "string" ? context.objectName : null,
      sourceId,
      place: placement === null ? null : endpoint(refs, `scenes:${placement.scene_native_id}`, `Scene ${placement.scene_native_id}`),
      item: endpoint(refs, row.item_entity_key, row.item_entity_key),
      min: typeof context.min === "number" ? context.min : null,
      max: typeof context.max === "number" ? context.max : null,
      rawRate: typeof context.rawRate === "number" ? context.rawRate : null,
      ...(typeof context.lootTableId === "number" ? { lootTableId: context.lootTableId } : {}),
      ...(typeof context.authoredActionChance === "number" ? { actionChance: context.authoredActionChance } : {}),
      ...(typeof context.gameActionChance === "number" ? { gameActionChance: context.gameActionChance } : {}),
      ...(typeof context.gameActionTemplate === "string" || context.gameActionTemplate === null ? { gameActionTemplate: context.gameActionTemplate } : {}),
      ...(typeof context.prefabChoices === "number" ? { prefabChoices: context.prefabChoices } : {}),
      ...(typeof context.costCurrencyId === "number" && typeof context.costAmount === "number" ? {
        cost: { currency: endpoint(refs, `currencies:${context.costCurrencyId}`, `Currency ${context.costCurrencyId}`), amount: context.costAmount },
      } : {}),
      ...(typeof context.pickOne === "number" ? { pickOne: context.pickOne } : {}),
      ...(typeof context.choiceLabel === "string" ? { choiceLabel: context.choiceLabel } : {}),
      availability: itemSourceAvailability(textArray(row.condition_ids_json), gates.get(sourceId) ?? []),
      placementIds,
    });
  }
  return { ...identity(db), records };
}

export function queryQuestRows(db: Database): CatalogQueryResult<CatalogQuestRow[]> {
  const refs = entityEndpointIndex(db), npcPlacements = placementIdsByNpc(db), sources = sourcePlacements(db), gates = availabilityBySource(db);
  const tasks = new Map(queryTasks(db, refs).map((row) => [row.entityKey, row]));
  const associations = db.query<{ association_id: string; association_kind: string; owner_entity_key: string | null; quest_entity_key: string | null; task_entity_key: string | null; source_id: string | null; payload_json: string }, []>(`
    SELECT a.association_id, a.association_kind, a.owner_entity_key, a.quest_entity_key, a.task_entity_key, a.source_id, a.payload_json
    FROM quest_associations a LEFT JOIN npc_facts n ON n.entity_key = a.owner_entity_key
    WHERE a.association_kind = 'interaction-task' OR (a.quest_entity_key IS NOT NULL AND (a.association_kind <> 'npc-quest' OR n.is_quest_giver = 1))
    ORDER BY a.quest_entity_key, a.association_kind, a.association_id
  `).all();
  const completions = new Map<string, CatalogQuestRow["completions"]>();
  for (const row of associations) if (row.association_kind === "interaction-task" && row.task_entity_key && row.source_id) {
    const payload = object(row.payload_json), action = payload.payload && typeof payload.payload === "object" ? payload.payload as Record<string, unknown> : payload;
    const entries = completions.get(row.task_entity_key) ?? [];
    if (!entries.some((entry) => entry.sourceId === row.source_id)) entries.push({ sourceId: row.source_id, label: typeof action.objectName === "string" ? action.objectName : null, placementIds: sources.get(row.source_id) ?? [], availability: gates.get(row.source_id) ?? [] });
    completions.set(row.task_entity_key, entries);
  }
  for (const entries of completions.values()) entries.sort((a, b) => a.sourceId.localeCompare(b.sourceId));
  const records: CatalogQuestRow[] = [];
  for (const row of associations) {
    if (row.quest_entity_key === null) continue;
    const payload = object(row.payload_json), action = payload.payload && typeof payload.payload === "object" ? payload.payload as Record<string, unknown> : payload;
    let kind: CatalogQuestRow["kind"];
    if (row.association_kind === "npc-quest") kind = payload.association === "completed" ? "turnIn" : "giver";
    else if (row.association_kind === "quest-objective") kind = "objective";
    else if (row.association_kind === "world-quest-offer") kind = "worldOffer";
    else if (row.association_kind === "interaction-quest") kind = "objectStart";
    else continue;
    const sourceId = kind === "worldOffer" || kind === "objectStart" ? row.source_id : null;
    const task = row.task_entity_key === null ? null : tasks.get(row.task_entity_key) ?? null;
    // An objective's counterpart is its task's target, so the NPC, item, scene, or ability that the task names
    // lists the quest. Every other row names the NPC that owns the binding, if any.
    const counterpart = kind === "objective" ? task?.target ?? null : row.owner_entity_key === null ? null : endpoint(refs, row.owner_entity_key, row.owner_entity_key);
    const pool = Array.isArray(action.poolQuestIDs) ? action.poolQuestIDs.flatMap((id) => typeof id === "number" && id >= 0 ? [endpoint(refs, `quests:${id}`, `Quest ${id}`)] : []) : [];
    records.push({ associationId: row.association_id, quest: endpoint(refs, row.quest_entity_key, row.quest_entity_key), kind, index: typeof payload.objectiveIndex === "number" ? payload.objectiveIndex : typeof payload.associationIndex === "number" ? payload.associationIndex : 0, counterpart, task, count: null, rewardType: null, sourceId, label: kind === "objectStart" && typeof action.objectName === "string" ? action.objectName : null, availability: sourceId === null ? [] : gates.get(sourceId) ?? [], completions: row.task_entity_key === null ? [] : completions.get(row.task_entity_key) ?? [], worldOffer: kind === "worldOffer" ? { zoneDelaySeconds: typeof action.zoneRespawnCooldown === "number" ? action.zoneRespawnCooldown : null, pool } : null, placementIds: sourceId !== null ? sources.get(sourceId) ?? [] : row.owner_entity_key === null ? [] : npcPlacements.get(row.owner_entity_key) ?? [] });
  }
  for (const row of db.query<{ quest_entity_key: string; reward_set: "given" | "pick" | "itemGiven"; reward_index: number; reward_type: string; target_entity_key: string | null; target_label: string | null; count: number | null }, []>("SELECT quest_entity_key, reward_set, reward_index, reward_type, target_entity_key, target_label, count FROM quest_rewards WHERE target_entity_key IS NOT NULL OR target_label IS NOT NULL ORDER BY quest_entity_key, reward_set, reward_index").all()) {
    records.push({ associationId: `reward:${row.quest_entity_key}:${row.reward_set}:${row.reward_index}`, quest: endpoint(refs, row.quest_entity_key, row.quest_entity_key), kind: row.reward_set === "given" ? "reward" : row.reward_set === "pick" ? "rewardChoice" : "itemGiven", index: row.reward_index, counterpart: endpoint(refs, row.target_entity_key, row.target_label), task: null, count: row.count, rewardType: row.reward_type, sourceId: null, label: null, availability: [], completions: [], worldOffer: null, placementIds: [] });
  }
  records.sort((a, b) => String(a.quest.entityKey).localeCompare(String(b.quest.entityKey)) || a.kind.localeCompare(b.kind) || a.index - b.index || a.associationId.localeCompare(b.associationId));
  return { ...identity(db), records };
}

// The world source families whose presence a reader can observe: a creature spawner, an interactive object, a
// container, a gathering node, a crafting station, and a world quest zone.
const GATED_SOURCE_FAMILY: Readonly<Record<string, CatalogGatedSourceRow["family"]>> = {
  npcProducer: "npcProducer", interactableObject: "interaction", enhancedInteractableObject: "interaction", chest: "container",
  oreSpawner: "resource", craftingStation: "craftingStation", worldQuestZone: "worldQuestZone",
};

export function queryGatedSources(db: Database): CatalogQueryResult<CatalogGatedSourceRow[]> {
  const refs = entityEndpointIndex(db), gates = availabilityBySource(db), placements = sourcePlacements(db);
  const details = new Map<string, { family: string; data: Record<string, unknown> }>();
  for (const row of db.query<{ source_id: string; family: string; data_json: string }, []>("SELECT source_id, family, data_json FROM source_details ORDER BY source_id, detail_id").all()) if (!details.has(row.source_id)) details.set(row.source_id, { family: row.family, data: object(row.data_json) });
  const candidates = new Map<string, CatalogEndpoint[]>();
  for (const row of db.query<{ source_id: string; npc_entity_key: string }, []>("SELECT DISTINCT source_id, npc_entity_key FROM spawn_candidates WHERE npc_entity_key IS NOT NULL ORDER BY source_id, npc_entity_key").all()) {
    const entries = candidates.get(row.source_id) ?? []; entries.push(endpoint(refs, row.npc_entity_key, row.npc_entity_key)); candidates.set(row.source_id, entries);
  }
  const records: CatalogGatedSourceRow[] = [];
  for (const [sourceId, availability] of gates) {
    if (!(placements.get(sourceId)?.length)) continue;
    const detail = details.get(sourceId);
    if (!detail) continue;
    const family: CatalogGatedSourceRow["family"] | null = GATED_SOURCE_FAMILY[detail.family] ?? null;
    if (!family) continue;
    const data = detail.data, stationId = typeof data.stationID === "number" ? data.stationID : null;
    const subjects = family === "npcProducer" ? candidates.get(sourceId) ?? [] : family === "craftingStation" && stationId !== null && refs.has(`craftingStations:${stationId}`) ? [refs.get(`craftingStations:${stationId}`)!] : [];
    const objectName = typeof data.interactableName === "string" && data.interactableName ? data.interactableName : null;
    const source = data.source && typeof data.source === "object" ? data.source as { source?: { hierarchyPath?: string | null } } : null;
    const label = family === "interaction" ? objectName : family === "container" ? containerTypeFromHierarchyPath(source?.source?.hierarchyPath ?? null) : null;
    records.push({ sourceId, family, label, subjects, placementIds: placements.get(sourceId)!, availability });
  }
  records.sort((a, b) => a.sourceId.localeCompare(b.sourceId));
  return { ...identity(db), records };
}


export function queryRecipeRows(db: Database): CatalogQueryResult<CatalogRecipeRow[]> {
  const refs = entityEndpointIndex(db), records: CatalogRecipeRow[] = [];
  for (const row of db.query<{ entity_key: string; rank: number; item_entity_key: string | null; item_label: string; count: number; chance: number }, []>("SELECT entity_key, rank, item_entity_key, item_label, count, chance FROM recipe_products ORDER BY entity_key, rank, product_index").all()) records.push({ recipe: endpoint(refs, row.entity_key, row.entity_key), item: endpoint(refs, row.item_entity_key, row.item_label), role: "product", rank: row.rank, count: row.count, chance: row.chance });
  for (const row of db.query<{ entity_key: string; rank: number; item_entity_key: string | null; item_label: string; count: number }, []>("SELECT entity_key, rank, item_entity_key, item_label, count FROM recipe_materials ORDER BY entity_key, rank, material_index").all()) records.push({ recipe: endpoint(refs, row.entity_key, row.entity_key), item: endpoint(refs, row.item_entity_key, row.item_label), role: "material", rank: row.rank, count: row.count, chance: null });
  return { ...identity(db), records };
}

export function queryContainment(db: Database): CatalogQueryResult<CatalogPlacementRow[]> {
  const roles = new Map<string, CatalogPlacementRow["roles"]>(), families = new Map<string, Set<string>>(), randomChoices = randomChoicesByPlacement(db);
  const zones = new Map<string, NonNullable<CatalogPlacementRow["zone"]>>();
  if (db.query("SELECT 1 FROM sqlite_schema WHERE name = 'placement_zones'").get()) {
    for (const row of db.query<{ placement_id: string; major_key: string | null; minor_key: string | null }, []>("SELECT placement_id, major_key, minor_key FROM placement_zones").all()) {
      zones.set(row.placement_id, { majorKey: row.major_key, minorKey: row.minor_key });
    }
  }
  for (const row of db.query<{ placement_id: string; role: string; npc_entity_key: string | null; scope: string }, []>("SELECT placement_id, role, npc_entity_key, scope FROM placement_roles ORDER BY placement_id, role, scope, COALESCE(npc_entity_key, '')").all()) { const values = roles.get(row.placement_id) ?? []; values.push({ role: row.role, npcEntityKey: row.npc_entity_key, scope: row.scope }); roles.set(row.placement_id, values); }
  for (const row of db.query<{ placement_id: string; families_json: string }, []>("SELECT placement_id, families_json FROM placement_sources ORDER BY placement_id, source_id").all()) { const values = families.get(row.placement_id) ?? new Set<string>(); for (const family of textArray(row.families_json)) values.add(family); families.set(row.placement_id, values); }
  const records = db.query<{ placement_id: string; scene_native_id: number; map_space_id: string | null; label: string | null; area_name: string | null }, []>("SELECT p.placement_id, p.scene_native_id, p.map_space_id, p.label, a.area_name FROM placements p LEFT JOIN placement_areas a ON a.placement_id = p.placement_id ORDER BY p.placement_id").all().map((row) => ({ placementId: row.placement_id, sceneNativeId: row.scene_native_id, sceneKey: `scenes:${row.scene_native_id}`, mapSpaceId: row.map_space_id, label: row.label, area: row.area_name, roles: roles.get(row.placement_id) ?? [], families: [...families.get(row.placement_id) ?? []].sort(), randomChoices: randomChoices.get(row.placement_id) ?? [] }));
  for (const row of records as CatalogPlacementRow[]) {
    const zone = zones.get(row.placementId);
    if (zone !== undefined) row.zone = zone;
  }
  return { ...identity(db), records };
}

export function queryTransitions(db: Database): CatalogQueryResult<CatalogTransitionRow[]> {
  const placementIds = db.query<{ placement_id: string }, [string]>("SELECT placement_id FROM placement_sources WHERE source_id = ? ORDER BY placement_id");
  const records = db.query<{ transition_id: string; source_scene_native_id: number | null; destination_scene_entity_key: string | null; transition_kind: string; source_id: string | null; map_space_id: string | null; map_x: number | null; map_y: number | null; world_x: number | null; world_y: number | null; world_z: number | null }, []>(
    `SELECT t.transition_id, t.source_scene_native_id, t.destination_scene_entity_key, t.transition_kind, t.source_id, p.map_space_id, p.map_x, p.map_y, p.world_x, p.world_y, p.world_z
     FROM transitions t LEFT JOIN source_identities s ON s.source_id = t.source_id LEFT JOIN placements p ON p.placement_id = s.placement_id
     ORDER BY t.transition_id`,
  ).all().map((row): CatalogTransitionRow => ({
    transitionId: row.transition_id,
    sourceSceneKey: row.source_scene_native_id === null ? null : `scenes:${row.source_scene_native_id}`,
    destinationSceneKey: row.destination_scene_entity_key,
    transitionKind: row.transition_kind,
    placementIds: row.source_id === null ? [] : placementIds.all(row.source_id).map((placement) => placement.placement_id),
    start: row.world_x === null || row.world_y === null || row.world_z === null ? null : {
      mapSpaceId: row.map_space_id,
      mapPosition: row.map_x === null || row.map_y === null ? null : [row.map_x, row.map_y],
      worldPosition: [row.world_x, row.world_y, row.world_z],
    },
  }));
  return { ...identity(db), records };
}
/** A global world loot table: its player level window, where 0 or less leaves a bound open, and its rows. */
export interface CatalogWorldLootTable { lootTableId: number; tableRate: number | null; worldLimit: number | null; minimumRank: number | null; levelBandRange: number | null; minimumLevel: number; maximumLevel: number; hasRequirements: boolean; entries: Array<{ itemKey: string; rate: number | null }> }

/** The world loot tables of the economy settings, which also feed the world loot of supply packs. */
export function queryWorldLootTables(db: Database): CatalogQueryResult<CatalogWorldLootTable[]> {
  const tables = new Map<number, CatalogWorldLootTable>();
  const settings = db.query<{ world_limit: number | null; rank: number | null }, []>(`
    SELECT DISTINCT json_extract(context_json, '$.worldLootSettings.maximumItemsPerNPC') AS world_limit,
      json_extract(context_json, '$.worldLootSettings.minimumNPCRank') AS rank
    FROM item_sources WHERE source_kind = 'world-loot' AND json_extract(context_json, '$.worldLootSettings') IS NOT NULL`).all();
  if (settings.length > 1) throw new Error("World loot sources disagree on the world loot settings.");
  const worldLimit = settings[0]?.world_limit ?? null, minimumRank = settings[0]?.rank ?? null;
  const ranges = db.query<{ range: number }, []>(`
    SELECT DISTINCT json_extract(context_json, '$.levelEligibility.levelBand.range') AS range
    FROM item_sources WHERE source_kind = 'world-loot'
      AND json_extract(context_json, '$.levelEligibility.levelBand.range') IS NOT NULL`).all();
  if (ranges.length > 1) throw new Error("World loot sources disagree on the level band range.");
  const levelBandRange = ranges[0]?.range ?? null;
  for (const row of db.query<{ binding_index: number; loot_table_id: number; payload_json: string; table_rate: number | null; item_entity_key: string; raw_rate: number | null }, []>(`
    SELECT b.binding_index, b.loot_table_id, b.payload_json, b.raw_rate AS table_rate, e.item_entity_key, e.raw_rate
    FROM loot_bindings b JOIN loot_entries e ON e.build_id = b.build_id AND e.loot_table_id = b.loot_table_id
    WHERE b.context = 'world' ORDER BY b.binding_index, e.entry_index`).all()) {
    let table = tables.get(row.binding_index);
    if (!table) {
      const binding = object(row.payload_json);
      table = { lootTableId: row.loot_table_id, tableRate: row.table_rate, worldLimit, minimumRank, levelBandRange,
        minimumLevel: typeof binding.minimumNPCLevel === "number" ? binding.minimumNPCLevel : 0,
        maximumLevel: typeof binding.maximumNPCLevel === "number" ? binding.maximumNPCLevel : 0, hasRequirements: binding.requirementsTemplate != null, entries: [] };
      tables.set(row.binding_index, table);
    }
    table.entries.push({ itemKey: row.item_entity_key, rate: row.raw_rate });
  }
  return { ...identity(db), records: [...tables.values()] };
}

/**
 * The reward types of each quest, from its given and choice rewards. A reward without a target, such as experience,
 * counts. A choice reward counts as its type and as that type's choice, such as `item` and `item choice`. An item
 * that a quest supplies (`itemGiven`) is not a reward.
 */
export function queryQuestRewardTypes(db: Database): CatalogQueryResult<ReadonlyMap<string, readonly string[]>> {
  const types = new Map<string, Set<string>>();
  for (const row of db.query<{ quest: string; set: "given" | "pick"; type: string }, []>(
    "SELECT DISTINCT quest_entity_key AS quest, reward_set AS \"set\", reward_type AS type FROM quest_rewards WHERE reward_set IN ('given', 'pick')",
  ).all()) {
    const set = types.get(row.quest) ?? new Set<string>();
    set.add(row.type);
    if (row.set === "pick") set.add(`${row.type} choice`);
    types.set(row.quest, set);
  }
  const records = new Map([...types].sort(([left], [right]) => left.localeCompare(right)).map(([quest, set]) => [quest, [...set].sort()] as const));
  return { ...identity(db), records };
}
/** A Heart-gated stone owns its inactive and active bowl actions, not copied generic game-action teleports. */
export function queryChallengeStoneRoutes(db: Database, parentSourceIds: readonly string[]): Array<{ sourceId: string; placementId: string; stoneName: string; regionName: string; transitionIds: string[] }> {
  if (parentSourceIds.length === 0) return [];
  const parent = db.query<{ placement_id: string; path: string | null }, [string]>(`
    SELECT DISTINCT s.placement_id, json_extract(d.data_json, '$.source.source.hierarchyPath') AS path
    FROM source_identities s JOIN source_details d ON d.source_id = s.source_id
    WHERE s.source_id = ? AND d.family = 'interactableObject'`);
  const children = db.query<{ transition_id: string; path: string | null; destination_name: string | null }, []>(`
    SELECT DISTINCT t.transition_id, json_extract(d.data_json, '$.source.source.hierarchyPath') AS path, e.name AS destination_name
    FROM transitions t JOIN source_details d ON d.source_id = t.source_id
    LEFT JOIN canonical_entities e ON e.entity_key = t.destination_scene_entity_key
    WHERE d.family = 'interactableObject' AND t.transition_kind = 'effect-teleport'`).all();
  const sceneFamily = (name: string) => name.toLowerCase().replace(/ corrupted$/, "");
  const title = (name: string) => name.replace(/\b[a-z]/g, (letter) => letter.toUpperCase());
  return parentSourceIds.map((sourceId) => {
    const parents = parent.all(sourceId);
    if (parents.length !== 1 || !parents[0]?.path) throw new Error(`Challenge stone ${sourceId} lacks a unique placed source hierarchy.`);
    const { placement_id: placementId, path } = parents[0];
    const segments = path.split("/");
    const stone = segments[segments.length - 1]?.replace(/\[\d+\]$/, "");
    const region = segments.find((segment) => /^Coalway (woods|swamp)\[\d+\]$/i.test(segment))?.replace(/\[\d+\]$/, "");
    if (!stone || !region) throw new Error(`Challenge stone ${sourceId} lacks an authored name or Coalway region.`);
    const placedChildren = children.filter((child): child is { transition_id: string; path: string; destination_name: string } =>
      child.path !== null && child.path.startsWith(`${path}/`) && child.destination_name !== null);
    const inactive = placedChildren.filter((child) => child.path.includes("/AltarBowl inactive["));
    const normalScenes = new Set(inactive.map((child) => sceneFamily(child.destination_name)));
    const active = placedChildren.filter((child) => child.path.includes("/AltarBowl active[")
      && normalScenes.has(sceneFamily(child.destination_name)));
    // Two stones carry working names such as "Challenge stone Logging camp 2", so a stone takes the name of its challenge.
    return { sourceId, placementId, stoneName: title(inactive[0]?.destination_name ?? stone), regionName: title(region),
      transitionIds: [...inactive, ...active].map((child) => child.transition_id) };
  });
}

/** The part of a stored world source that names the effects of its actions. */
const actionEffect = Type.Object({ effect: Type.Union([Type.Null(), Type.Object({ nativeId: Type.Integer() })]) });
const unreadAction = Type.Object({ unavailable: Type.String() });
const gameActionEffects = Type.Object({ actions: Type.Array(Type.Union([unreadAction, actionEffect])) });
const WorldActionsSchema = Type.Object({
  interactableName: Type.Union([Type.String(), Type.Null()]),
  actions: Type.Array(Type.Union([unreadAction, Type.Object({ ...actionEffect.properties, gameActions: Type.Object({ template: Type.Union([Type.Null(), gameActionEffects]), inline: gameActionEffects }) })])),
});
export interface CatalogWorldEffectSource { effectId: number; sourceId: string; family: string; placementId: string; sceneId: number; label: string | null }

/** The effects that interactable objects apply, including those of nested game actions, which the relation query does not have. */
export function queryWorldEffectSources(db: Database): CatalogQueryResult<CatalogWorldEffectSource[]> {
  const records = new Map<string, CatalogWorldEffectSource>();
  for (const row of db.query<{ sourceId: string; family: string; placementId: string; sceneId: number; data: string }, []>(`
    SELECT d.source_id AS sourceId, d.family, d.placement_id AS placementId, p.scene_native_id AS sceneId, d.data_json AS data
    FROM source_details d JOIN placements p ON p.placement_id = d.placement_id
    WHERE d.family = 'interactableObject' ORDER BY d.source_id, d.placement_id`).iterate()) {
    const value: unknown = JSON.parse(row.data);
    assertSchema(WorldActionsSchema, value, `Interactable object ${row.sourceId}`);
    const actions = value.actions.flatMap((action) => "unavailable" in action ? [] : [action, ...action.gameActions.template?.actions ?? [], ...action.gameActions.inline.actions]);
    for (const action of actions) {
      if ("unavailable" in action || action.effect === null || action.effect.nativeId < 0) continue;
      const source = { effectId: action.effect.nativeId, sourceId: row.sourceId, family: row.family, placementId: row.placementId, sceneId: row.sceneId, label: value.interactableName };
      records.set(JSON.stringify(source), source);
    }
  }
  return { ...identity(db), records: [...records.values()].sort((a, b) => a.effectId - b.effectId) };
}

const HeroicConsoleSchema = Type.Object({ source: Type.Object({
  sourceScene: Type.Union([Type.Null(), Type.Object({ nativeId: Type.Union([Type.Integer(), Type.Null()]) })]),
  source: Type.Object({ hierarchyNodes: Type.Array(Type.Object({ siblingIndex: Type.Integer() }), { minItems: 2 }) }),
}) });
/** The Heroic consoles in the scene that they were placed in, in the order of that scene's regions. */
export function queryHeroicConsoles(db: Database): CatalogQueryResult<Array<{ placementId: string; sceneId: number }>> {
  const consoles = new Map<string, { placementId: string; sceneId: number; order: number }>();
  for (const row of db.query<{ sourceId: string; placementId: string; sceneId: number; data: string }, []>(`
    SELECT d.source_id AS sourceId, d.placement_id AS placementId, p.scene_native_id AS sceneId, d.data_json AS data
    FROM source_details d JOIN placements p ON p.placement_id = d.placement_id
    WHERE d.family = 'heroicConsole' ORDER BY d.placement_id`).all()) {
    const value: unknown = JSON.parse(row.data);
    assertSchema(HeroicConsoleSchema, value, `Heroic console ${row.sourceId}`);
    if (value.source.sourceScene?.nativeId !== row.sceneId) continue;
    const order = Math.min(value.source.source.hierarchyNodes[1]!.siblingIndex, consoles.get(row.placementId)?.order ?? Infinity);
    consoles.set(row.placementId, { placementId: row.placementId, sceneId: row.sceneId, order });
  }
  return { ...identity(db), records: [...consoles.values()].sort((a, b) => a.order - b.order).map(({ placementId, sceneId }) => ({ placementId, sceneId })) };
}

export interface CatalogWorldCondition { conditionId: string; sourceId: string; family: string | null; sceneId: number | null }
/** The conditions of world sources. A source without a verified identity is named by its place in a scene's scan. */
export function queryWorldConditions(db: Database): CatalogQueryResult<CatalogWorldCondition[]> {
  const records: CatalogWorldCondition[] = [];
  for (const row of db.query<{ conditionId: string; ownerKey: string }, []>(
    "SELECT condition_id AS conditionId, owner_key AS ownerKey FROM conditions WHERE owner_type = 'world-source' ORDER BY condition_id",
  ).all()) {
    const observed = /:(build-scene|streamed-source):(\d+):(?:[^:]+:)?([^:]+):\d+$/.exec(row.ownerKey);
    if (!observed && !row.ownerKey.startsWith("source:")) throw new Error(`World condition ${row.conditionId} names neither a source nor a scene: ${row.ownerKey}.`);
    // The key of a streamed source names its scene too, but the effect pages do not show that scene yet.
    const scene = observed?.[1] === "build-scene" ? observed : null;
    records.push({ conditionId: row.conditionId, sourceId: row.ownerKey, family: scene?.[3] ?? null, sceneId: scene ? Number(scene[2]) : null });
  }
  records.push(...db.query<CatalogWorldCondition, []>(`
    SELECT DISTINCT c.condition_id AS conditionId, s.source_id AS sourceId,
      (SELECT d.family FROM source_details d WHERE d.source_id = s.source_id ORDER BY d.detail_id LIMIT 1) AS family,
      p.scene_native_id AS sceneId
    FROM conditions c JOIN source_identities s ON s.source_id = substr(c.owner_key, 8)
      JOIN placements p ON p.placement_id = s.placement_id
    WHERE c.owner_type = 'source'`).all());
  return { ...identity(db), records };
}

const InviteSchema = Type.Object({ gameplay: Type.Object({ inviteEffectId: Type.Integer() }) });
/** The invitations of NPCs outside the adventurer roster. The facts already hold those of the roster. */
export function queryInvitesOutsideRoster(db: Database): CatalogQueryResult<Array<{ entityKey: string; name: string | null; effectId: number }>> {
  const records = db.query<{ entityKey: string; name: string | null; data: string }, []>(`
    SELECT entity_key AS entityKey, name, details_json AS data FROM canonical_entities
    WHERE kind = 'npcs' AND entity_key NOT IN (SELECT adventurer_key FROM adventurer_invite_effects) ORDER BY entity_key`).all().flatMap(({ entityKey, name, data }) => {
    const value: unknown = JSON.parse(data);
    assertSchema(InviteSchema, value, `NPC ${entityKey}`);
    const effectId = value.gameplay.inviteEffectId;
    return effectId < 0 ? [] : [{ entityKey, name, effectId }];
  });
  return { ...identity(db), records };
}

function requirementNamedValue(value: unknown): CatalogRequirementNamedValue | null {
  if (value === null || typeof value !== "object") return null;
  const row = value as Record<string, unknown>;
  return typeof row.value === "number" && typeof row.name === "string" ? { value: row.value, name: row.name } : null;
}

function requirementEntry(value: unknown): CatalogRequirementEntry | null {
  if (value === null || typeof value !== "object") return null;
  const row = value as Record<string, unknown>;
  if (typeof row.nativeId !== "number" || typeof row.nativeType !== "string" || typeof row.text !== "string") return null;
  const optionalText = (field: string) => typeof row[field] === "string" ? row[field] as string : null;
  return { nativeId: row.nativeId, name: optionalText("name"), internalName: optionalText("internalName"), fileName: optionalText("fileName"), description: optionalText("description"), nativeType: row.nativeType, text: row.text };
}

function requirementTime(value: unknown): CatalogRequirementTime | null {
  if (value === null || typeof value !== "object") return null;
  const row = value as CatalogRequirementTime;
  return row;
}

// Progression records with the relations that pages read: who learns each ability, which talent node unlocks each
// recipe or resource node, and what applies each effect. Relations follow the facts, so the catalog stores them once.
function queryProgression(db: Database): CatalogProgression {
  const ref = (key: string | null, label: string | null): NormalizedReference => ({ entityKey: key, label: label ?? key ?? "Unknown" });
  const bonusArtwork = new Map<string, CatalogEntityRow["artwork"]>();
  for (const row of db.query<{ fact_key: string; role: CatalogEntityRow["artwork"][number]["role"]; asset_id: string; sha256: string; bytes: number; width: number; height: number; source_name: string }, []>(`
    SELECT b.fact_key, b.role, a.asset_id, a.sha256, a.bytes, a.width, a.height, a.source_name
    FROM bonus_artwork_bindings b JOIN artwork_assets a ON a.asset_id = b.asset_id
    ORDER BY b.fact_key, b.role
  `).all()) {
    const values = bonusArtwork.get(row.fact_key) ?? [];
    values.push({ role: row.role, assetId: row.asset_id, sha256: row.sha256, bytes: row.bytes, width: row.width, height: row.height, sourceName: row.source_name });
    bonusArtwork.set(row.fact_key, values);
  }
  const facts: CatalogProgressionFact[] = db.query<{ entity_key: string; name: string | null; kind: string; details_json: string }, []>("SELECT entity_key, name, kind, details_json FROM progression_facts ORDER BY entity_key").all().map((row) => {
    const details: ProgressionDetails = JSON.parse(`{"kind":${JSON.stringify(row.kind)},"details":${row.details_json}}`);
    return { ...details, entityKey: row.entity_key, name: row.name, ...(details.kind === "bonuses" ? { artwork: bonusArtwork.get(row.entity_key) ?? [] } : {}) };
  });
  const names = new Map(facts.map((fact) => [fact.entityKey, fact.name]));
  const links = db.query<{ owner_key: string; link_kind: "talentTree" | "spellbook"; link_index: number; target_key: string | null; target_label: string }, []>("SELECT owner_key, link_kind, link_index, target_key, target_label FROM progression_links ORDER BY owner_key, link_kind, link_index").all()
    .map((row) => ({ owner: row.owner_key, linkIndex: row.link_index, linkKind: row.link_kind, target: ref(row.target_key, row.target_label) }));
  const talentNodes = db.query<{ tree_key: string; node_index: number; node_type_json: string; target_key: string | null; target_label: string | null; tier: number; row: number; condition_id: string | null }, []>("SELECT tree_key, node_index, node_type_json, target_key, target_label, tier, row, condition_id FROM talent_nodes ORDER BY tree_key, node_index").all()
    .map((row) => ({ tree: row.tree_key, nodeIndex: row.node_index, nodeType: enumName(row.node_type_json), target: row.target_label === null ? null : ref(row.target_key, row.target_label), tier: row.tier, row: row.row, conditionId: row.condition_id }));
  const spellbookNodes = db.query<{ book_key: string; node_index: number; node_type_json: string; target_key: string | null; target_label: string | null; unlock_level: number }, []>("SELECT book_key, node_index, node_type_json, target_key, target_label, unlock_level FROM spellbook_nodes ORDER BY book_key, node_index").all()
    .map((row) => ({ book: row.book_key, nodeIndex: row.node_index, nodeType: enumName(row.node_type_json), target: row.target_label === null ? null : ref(row.target_key, row.target_label), unlockLevel: row.unlock_level }));
  const owners = new Map<string, string[]>();
  for (const link of links) if (link.target.entityKey !== null) owners.set(link.target.entityKey, [...owners.get(link.target.entityKey) ?? [], link.owner]);
  const learners: CatalogProgressionLearner[] = [], unlocks: CatalogProgressionUnlock[] = [], appliers: CatalogProgressionApplier[] = [];
  for (const node of talentNodes) {
    if (node.target?.entityKey == null) continue;
    const tree = ref(node.tree, names.get(node.tree) ?? null), treeOwners = owners.get(node.tree) ?? [];
    if (node.nodeType === "ability") for (const owner of treeOwners) learners.push({ ability: node.target.entityKey, owner: ref(owner, names.get(owner) ?? null), via: "talentTree", source: tree, level: null, tier: node.tier, row: node.row });
    if (node.nodeType === "recipe" || node.nodeType === "resourceNode") {
      if (treeOwners.length === 0) unlocks.push({ target: node.target.entityKey, owner: null, tree, tier: node.tier, row: node.row });
      for (const owner of treeOwners) unlocks.push({ target: node.target.entityKey, owner: ref(owner, names.get(owner) ?? null), tree, tier: node.tier, row: node.row });
    }
  }
  for (const node of spellbookNodes) {
    if (node.nodeType !== "ability" || node.target?.entityKey == null) continue;
    for (const owner of owners.get(node.book) ?? []) learners.push({ ability: node.target.entityKey, owner: ref(owner, names.get(owner) ?? null), via: "spellbook", source: ref(node.book, names.get(node.book) ?? null), level: node.unlockLevel, tier: null, row: null });
  }
  for (const fact of facts) {
    const owner = ref(fact.entityKey, fact.name);
    if (fact.kind === "classes" && fact.details.autoAttackAbility?.entityKey) learners.push({ ability: fact.details.autoAttackAbility.entityKey, owner, via: "autoAttack", source: null, level: null, tier: null, row: null });
    if (fact.kind === "classes" || fact.kind === "skills") for (const action of fact.details.actionAbilities) if (action.ability.entityKey !== null) learners.push({ ability: action.ability.entityKey, owner, via: "actionAbility", source: null, level: null, tier: null, row: null });
    if (fact.kind === "abilities") for (const rank of fact.details.ranks) {
      for (const effect of rank.effectsApplied) if (effect.effect.entityKey !== null) appliers.push({ effect: effect.effect.entityKey, source: owner, via: "ability", rank: rank.rank, chance: effect.chance });
      for (const effect of rank.casterEffectsApplied) if (effect.effect.entityKey !== null) appliers.push({ effect: effect.effect.entityKey, source: owner, via: "casterAbility", rank: rank.rank, chance: effect.chance });
    }
    if (fact.kind === "effects") for (const rank of fact.details.ranks) for (const effect of rank.nestedEffects) if (effect.effect.entityKey !== null) appliers.push({ effect: effect.effect.entityKey, source: owner, via: "effect", rank: rank.rank, chance: effect.chance });
    if (fact.kind === "stats") for (const hit of fact.details.onHitEffects) if (hit.effect.entityKey !== null) appliers.push({ effect: hit.effect.entityKey, source: owner, via: "statOnHit", rank: null, chance: hit.chance });
  }
  const order = (value: number | null) => value ?? -1;
  learners.sort((a, b) => a.ability.localeCompare(b.ability) || a.owner.label.localeCompare(b.owner.label) || order(a.level) - order(b.level) || order(a.tier) - order(b.tier) || order(a.row) - order(b.row) || a.via.localeCompare(b.via));
  unlocks.sort((a, b) => a.target.localeCompare(b.target) || (a.owner?.label ?? "").localeCompare(b.owner?.label ?? "") || a.tier - b.tier || a.row - b.row);
  appliers.sort((a, b) => a.effect.localeCompare(b.effect) || a.source.label.localeCompare(b.source.label) || order(a.rank) - order(b.rank) || a.via.localeCompare(b.via));
  const offeredClasses = [...new Set(facts.flatMap((fact) => fact.kind === "races" ? fact.details.offeredClasses.flatMap((row) => row.entityKey === null ? [] : [row.entityKey]) : []))].sort();
  const mechanicsRules = db.query<{ rule_id: string; topic: CatalogMechanicsRule["topic"]; section: string; ordinal: number; status: CatalogMechanicsRule["status"]; phrase: string; operands_json: string; links_json: string; sources_json: string; placements_json: string }, []>("SELECT rule_id, topic, section, ordinal, status, phrase, operands_json, links_json, sources_json, placements_json FROM mechanics_rules ORDER BY topic, ordinal").all()
    .map((row): CatalogMechanicsRule => ({ ruleId: row.rule_id, topic: row.topic, section: row.section, ordinal: row.ordinal, status: row.status, phrase: row.phrase, operands: JSON.parse(row.operands_json), links: JSON.parse(row.links_json), sources: JSON.parse(row.sources_json), placements: JSON.parse(row.placements_json) }));
  return { facts, links, talentNodes, spellbookNodes, learners, unlocks, appliers, offeredClasses, mechanicsRules };
}

function enumName(value: string): string {
  const parsed: unknown = JSON.parse(value);
  return parsed !== null && typeof parsed === "object" && "name" in parsed && typeof parsed.name === "string" ? parsed.name : "Unknown";
}

function requirementEndpoint(refs: ReadonlyMap<string, CatalogEndpoint>, requirement: Record<string, unknown>, field: string, kind: string): CatalogEndpoint | null {
  const nativeId = requirement[field];
  return typeof nativeId === "number" && nativeId >= 0 ? endpoint(refs, `${kind}:${nativeId}`, `${kind} ${nativeId}`) : null;
}

// A requirement reads as a phrase inside a sentence, because pages join requirements with "and" and "or": "has Iron
// Key and level 16 or higher". Generated words are lowercase and names keep their case. The text that starts a
// sentence capitalizes its first letter.
function requirementSpans(requirement: CatalogRequirement): CatalogRequirementSpan[] {
  const spans: CatalogRequirementSpan[] = [];
  const text = (value: string) => { if (value) spans.push({ text: value }); };
  const reference = (value: CatalogEndpoint | null, fallback: string) => value ? spans.push({ endpoint: value }) : text(fallback);
  const amount = requirement.amounts.primary;
  const numberPhrase = requirement.value?.name === "EqualOrAbove" ? `${amount} or higher` : requirement.value?.name === "EqualOrBelow" ? `${amount} or lower` : requirement.value?.name === "Above" ? `above ${amount}` : requirement.value?.name === "Below" ? `below ${amount}` : String(amount);
  if (requirement.type.name === "Quest") {
    reference(requirement.references.quest, "Unresolved quest");
    const state: Record<string, string> = { onGoing: "in progress", completed: "completed", abandonned: "abandoned", failed: "failed", turnedIn: "turned in", Tracked: "tracked", TrackedOngoing: "in progress and tracked", TrackedCompleted: "completed and tracked" };
    if (requirement.questState) text(` ${state[requirement.questState.name] ?? requirement.questState.name}`);
  } else if (requirement.type.name === "Level") text(`level ${numberPhrase}`);
  else if (requirement.type.name === "Bonus" || requirement.type.name === "Ability") {
    // "Weighted Strikes rank 4 or higher", "Cleave learned". Rank 0 means any rank.
    reference(requirement.type.name === "Bonus" ? requirement.references.bonus : requirement.references.ability, requirement.type.name === "Bonus" ? "Unresolved talent" : "Unresolved ability");
    if (requirement.knowledge?.name === "NotKnown") text(" not learned");
    else if (amount > 0 && requirement.value?.name === "EqualOrAbove") text(` rank ${amount} or higher`);
    else if (amount > 0) text(` rank ${amount}`);
    else text(" learned");
  } else if (requirement.type.name === "StatCost") {
    text(`costs ${amount}${requirement.amounts.isPercent ? "%" : ""} `);
    reference(requirement.references.stat, "Unresolved stat");
  }
  else if (requirement.type.name === "Class") reference(requirement.references.class, "Unresolved class");
  else if (requirement.type.name === "Race") reference(requirement.references.race, "Unresolved race");
  else if (requirement.type.name === "Species") reference(requirement.references.species, "Unresolved species");
  else if (requirement.type.name === "Gender") text(requirement.subtypes.gender?.name ?? "Unresolved gender");
  else if (requirement.type.name === "Effect") {
    // The game compares the stacks of the effect with the amount only when the first flag is set: "Stacking Effect
    // Done is active with 34 stacks". Without the flag, any stack count passes.
    reference(requirement.references.effect, "Unresolved effect");
    if (requirement.state) text(` is ${requirement.state.name.toLowerCase()}`);
    if (requirement.flags.first) {
      const stacks = requirement.value?.name === "EqualOrAbove" ? `${amount} or more` : requirement.value?.name === "EqualOrBelow" ? `${amount} or fewer` : requirement.value?.name === "Above" ? `more than ${amount}` : requirement.value?.name === "Below" ? `fewer than ${amount}` : String(amount);
      text(` with ${stacks} ${amount === 1 && requirement.value?.name === "Equal" ? "stack" : "stacks"}`);
    }
  }
  else if (requirement.type.name === "Item") {
    // "has Iron Key", "does not have Iron Key", "One Handed Sword equipped". An item type is a category value, so
    // AXE reads as "Axe" and "One handed sword" as "One Handed Sword". ProcessConsume removes Amount1 of the
    // authored item when a consuming requirement passes: "uses up 1 Fish Bait".
    const ownership = requirement.ownership?.name;
    const subtype = requirement.subtypes.weaponType ?? requirement.subtypes.weaponSlot ?? requirement.subtypes.armorType ?? requirement.subtypes.armorSlot ?? requirement.subtypes.itemType;
    if (requirement.flags.consume && ownership === "Owned" && !subtype && requirement.references.item) {
      text(`uses up ${amount} `);
      reference(requirement.references.item, "Unresolved item");
      return spans;
    }
    if (ownership === "Owned") text("has ");
    else if (ownership === "NotOwned") text("does not have ");
    if (subtype) text(subtype.name ? categoryLabel(subtype.name) : "Unresolved item type"); else reference(requirement.references.item, "Unresolved item");
    if (ownership === "Equipped") text(" equipped");
    else if (ownership !== undefined && ownership !== "Owned" && ownership !== "NotOwned") text(` (${ownership})`);
  } else if (requirement.type.name === "Currency" && requirement.flags.consume) {
    // ProcessConsume removes Amount1 of the currency whatever the comparison rule: "costs 100 Gold Coin".
    text(`costs ${amount} `);
    reference(requirement.references.currency, "Unresolved currency");
  } else if (requirement.type.name === "Region") text(["region", requirement.subtypes.region?.name].filter(Boolean).join(" "));
  else if (requirement.type.name === "CombatState") text(requirement.flags.first ? "in combat" : "out of combat");
  else {
    // RequirementsManager.IsRequirementMet reads only the identifier field of the requirement's own type. An authored row
    // can keep a stale identifier of another type, such as the Fish bait item on a Fishing skill requirement.
    const field = REQUIREMENT_TYPE_REFERENCE[requirement.type.name];
    const target = field === undefined ? null : requirement.references[field];
    if (target) spans.push({ endpoint: target });
    else text(Object.values(requirement.subtypes).find((value) => value !== null)?.name ?? requirement.type.name);
    if (amount !== 0) text(` ${numberPhrase}`);
  }
  return spans;
}

// The reference that each requirement type without its own wording reads.
const REQUIREMENT_TYPE_REFERENCE: Readonly<Record<string, keyof CatalogRequirement["references"]>> = {
  Recipe: "recipe", Resource: "resource", NPCKilled: "npc", Stat: "stat", Faction: "faction", FactionStance: "faction", Combo: "combo", Currency: "currency",
  Point: "point", TalentTree: "talentTree", Skill: "skill", Spellbook: "spellbook", WeaponTemplate: "weaponTemplate", Enchantment: "enchantment",
  GearSet: "gearSet", GameScene: "gameScene", DialogueNode: "dialogue",
};

function projectRequirement(refs: ReadonlyMap<string, CatalogEndpoint>, requirement: Record<string, unknown>): CatalogRequirement {
  const type = { value: typeof requirement.requirementTypeValue === "number" ? requirement.requirementTypeValue : -1, name: typeof requirement.requirementType === "string" ? requirement.requirementType : "Unknown" };
  const rule = { value: typeof requirement.conditionRuleValue === "number" ? requirement.conditionRuleValue : -1, name: typeof requirement.conditionRule === "string" ? requirement.conditionRule : "Unknown" };
  const projected: CatalogRequirement = {
    type, rule, label: "", spans: [],
    references: {
      ability: requirementEndpoint(refs, requirement, "abilityID", "abilities"), bonus: requirementEndpoint(refs, requirement, "bonusID", "bonuses"), recipe: requirementEndpoint(refs, requirement, "recipeID", "recipes"), resource: requirementEndpoint(refs, requirement, "resourceID", "resources"), effect: requirementEndpoint(refs, requirement, "effectID", "effects"), npc: requirementEndpoint(refs, requirement, "NPCID", "npcs"), stat: requirementEndpoint(refs, requirement, "statID", "stats"), faction: requirementEndpoint(refs, requirement, "factionID", "factions"), combo: requirementEndpoint(refs, requirement, "comboID", "combos"), race: requirementEndpoint(refs, requirement, "raceID", "races"), levels: requirementEndpoint(refs, requirement, "levelsID", "levels"), class: requirementEndpoint(refs, requirement, "classID", "classes"), species: requirementEndpoint(refs, requirement, "speciesID", "species"), item: requirementEndpoint(refs, requirement, "itemID", "items"), currency: requirementEndpoint(refs, requirement, "currencyID", "currencies"), point: requirementEndpoint(refs, requirement, "pointID", "points"), talentTree: requirementEndpoint(refs, requirement, "talentTreeID", "talentTrees"), skill: requirementEndpoint(refs, requirement, "skillID", "skills"), spellbook: requirementEndpoint(refs, requirement, "spellbookID", "spellbooks"), weaponTemplate: requirementEndpoint(refs, requirement, "weaponTemplateID", "weaponTemplates"), enchantment: requirementEndpoint(refs, requirement, "enchantmentID", "enchantments"), gearSet: requirementEndpoint(refs, requirement, "gearSetID", "gearSets"), gameScene: requirementEndpoint(refs, requirement, "gameSceneID", "scenes"), quest: requirementEndpoint(refs, requirement, "questID", "quests"), dialogue: requirementEndpoint(refs, requirement, "dialogueID", "dialogues"),
    },
    knowledge: requirementNamedValue(requirement.knowledge), state: requirementNamedValue(requirement.state), comparison: requirementNamedValue(requirement.comparison), value: requirementNamedValue(requirement.value), ownership: requirementNamedValue(requirement.ownership), itemCondition: requirementNamedValue(requirement.itemCondition), progression: requirementNamedValue(requirement.progression), entity: requirementNamedValue(requirement.entity), pointType: requirementNamedValue(requirement.pointType), dialogueNodeState: requirementNamedValue(requirement.dialogueNodeState), effectCondition: requirementNamedValue(requirement.effectCondition), amountType: requirementNamedValue(requirement.amountType), timeType: requirementNamedValue(requirement.timeType), timeValue: requirementNamedValue(requirement.timeValue), effectType: requirementNamedValue(requirement.effectType), questState: requirementNamedValue(requirement.questState),
    amounts: { primary: typeof requirement.amount1 === "number" ? requirement.amount1 : 0, secondary: typeof requirement.amount2 === "number" ? requirement.amount2 : 0, float: typeof requirement.float1 === "number" ? requirement.float1 : 0, isPercent: requirement.isPercent === true },
    flags: { consume: requirement.consume === true, first: requirement.boolBalue1 === true, second: requirement.boolBalue2 === true, third: requirement.boolBalue3 === true },
    subtypes: { effectTag: requirementEntry(requirement.effectTag), factionStance: requirementEntry(requirement.factionStance), itemType: requirementEntry(requirement.itemType), weaponType: requirementEntry(requirement.weaponType), weaponSlot: requirementEntry(requirement.weaponSlot), armorType: requirementEntry(requirement.armorType), armorSlot: requirementEntry(requirement.armorSlot), gender: requirementEntry(requirement.gender), npcFamily: requirementEntry(requirement.NPCFamily), region: requirementEntry(requirement.region) },
    dialogueNode: requirement.dialogueNode !== null && typeof requirement.dialogueNode === "object" && typeof (requirement.dialogueNode as Record<string, unknown>).nativeType === "string" && typeof (requirement.dialogueNode as Record<string, unknown>).text === "string" ? requirement.dialogueNode as { nativeType: string; text: string } : null,
    times: [requirementTime(requirement.timeRequirement1), requirementTime(requirement.timeRequirement2)],
  };
  projected.spans = requirementSpans(projected);
  projected.label = projected.spans.map((span) => "text" in span ? span.text : span.endpoint.label ?? span.endpoint.entityKey ?? "Unknown").join("");
  return projected;
}

function requirementIdentity(requirement: CatalogRequirement): string {
  const { label: _label, ...identity } = requirement;
  return JSON.stringify(identity);
}

function deduplicateRequirementGroups(groups: CatalogRequirementGroup[], seen = new Set<string>()): CatalogRequirementGroup[] {
  return groups.flatMap((group) => {
    const requirements = group.requirements.filter((requirement) => {
      const identity = requirementIdentity(requirement);
      if (seen.has(identity)) return false;
      seen.add(identity);
      return true;
    });
    if (requirements.length === 0) return [];
    const requiredCount = group.requiredCount === null ? null : Math.min(group.requiredCount, requirements.length);
    return [{ ...group, requiredCount, requirements }];
  });
}

function itemRequirementGroups(conditionById: ReadonlyMap<string, CatalogCondition>, conditionIds: string[], scope: "equipment" | "use", scalarLevel: number | null): CatalogRequirementGroup[] {
  const groups = deduplicateRequirementGroups(conditionIds.flatMap((id) => {
    const condition = conditionById.get(id);
    return condition?.scope === scope ? condition.requirements : [];
  }));
  if (scope !== "equipment" || scalarLevel === null || scalarLevel <= 0 || groups.some((group) => group.requirements.some((requirement) => requirement.type.name === "Level" && requirement.amounts.primary === scalarLevel))) return groups;
  const requirement = projectRequirement(new Map(), { requirementType: "Level", requirementTypeValue: 13, conditionRule: "Mandatory", conditionRuleValue: 0, amount1: scalarLevel, amount2: 0, float1: 0, consume: false, isPercent: false });
  return [...groups, { mode: "all", checkCount: false, requiredCount: null, requirements: [requirement] }];
}

function conditionRequirements(refs: ReadonlyMap<string, CatalogEndpoint>, payload: unknown): CatalogRequirementGroup[] {
  if (payload === null || typeof payload !== "object") return [];
  const root = payload as Record<string, unknown>, groups = Array.isArray(root.groups) ? root.groups : Array.isArray(root.requirements) ? [{ requirements: root.requirements }] : [];
  const result: CatalogRequirementGroup[] = [];
  for (const groupValue of groups) {
    if (groupValue === null || typeof groupValue !== "object") continue;
    const group = groupValue as Record<string, unknown>, values = Array.isArray(group.requirements) ? group.requirements : [];
    const requirements = values.flatMap((value) => value !== null && typeof value === "object" ? [projectRequirement(refs, value as Record<string, unknown>)] : []);
    if (requirements.length === 0) continue;
    const checkCount = group.checkCount === true, requiredCount = checkCount && typeof group.requiredCount === "number" && group.requiredCount > 0 ? group.requiredCount : null;
    result.push({ mode: requirements.some((requirement) => requirement.rule.name === "Optional") ? "any" : "all", checkCount, requiredCount, requirements });
  }
  return result;
}

// Each condition keeps its own requirements: a toggle's activation set and its inline set, or a spawner's template
// and inline groups, are separate rules that consumers select by condition ID. Consumers that combine several
// conditions of one owner, such as item requirement groups, remove repeats themselves.
export function queryConditions(db: Database): CatalogQueryResult<CatalogCondition[]> {
  const refs = entityEndpointIndex(db);
  const records = db.query<{ condition_id: string; semantics: string; scope: "equipment" | "use" | null; payload_json: string }, []>("SELECT condition_id, semantics, scope, payload_json FROM conditions ORDER BY condition_id").all().flatMap((row) => {
    const payload = parse(row.payload_json);
    if (row.semantics === "inline-requirements" && payload !== null && typeof payload === "object" && "groups" in payload && Array.isArray(payload.groups) && payload.groups.length === 0) return [];
    const requirements = deduplicateRequirementGroups(conditionRequirements(refs, payload));
    const sourceName = payload !== null && typeof payload === "object" && "sourceName" in payload && typeof payload.sourceName === "string" && payload.sourceName.length > 0 ? payload.sourceName : null;
    const joined = requirements.flatMap((group) => group.requirements.map((requirement) => requirement.label).join(group.mode === "any" ? " or " : " and ")).join(", ");
    // The joined phrases form one sentence, so only its first letter is capitalized.
    const label = joined.charAt(0).toUpperCase() + joined.slice(1);
    return [{ conditionId: row.condition_id, semantics: row.semantics, scope: row.scope, label: (sourceName ?? label) || row.semantics, requirements }];
  });
  return { ...identity(db), records };
}

export function queryCatalogRelations(db: Database): CatalogQueryResult<CatalogRelations> {
  return { ...identity(db), records: { drops: queryDropRows(db).records, vendors: queryVendorRows(db).records, gathers: queryGatherRows(db).records, containers: queryContainerRows(db).records, interactions: queryInteractionRows(db).records, quests: queryQuestRows(db).records, recipes: queryRecipeRows(db).records, placements: queryContainment(db).records, transitions: queryTransitions(db).records, conditions: queryConditions(db).records, gatedSources: queryGatedSources(db).records } };
}
