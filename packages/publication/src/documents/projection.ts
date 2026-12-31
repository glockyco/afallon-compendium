import type { CatalogAvailabilityRule, CatalogCondition, CatalogEndpoint, CatalogEntityRow, CatalogFacts, CatalogGatedSourceRow, CatalogGatheringNode, CatalogNpcFacts, CatalogPlacementRow, CatalogRelations, CatalogRequirement, CatalogRequirementGroup } from "@afallon/contracts/catalog";
import { type Art, type AvailabilityRule, type EntityRef, isEntityRef, isPublicPageKind, OVERWORLD_KEY, type PlacementRef, type PlaceSpots, type PublicLevel, type PublicMarkerCategory, type Ref, type RequirementGroup, type RequirementRef, type SourceAction } from "@afallon/contracts/public";
import type { CatalogRegionTemplate, CatalogWorldLootTable } from "@afallon/catalog";
import type { CorruptionRewards } from "../corruption-rewards";
import { type CraftingRule, craftingRule, recipeTeachings } from "../crafting";
import { placedNodeBySource } from "../gathering";
import { placeSpots } from "../place-spots";
import type { PlaceVariant } from "../place-variants";
import type { EntityReferences, PublishedPage } from "../references";
import { displayName, plainText, withoutMarkup } from "../text";

export type ReferenceResolver = (endpoint: CatalogEndpoint) => Ref;

export function placeLocationRefs(
  placements: ReadonlyMap<string, PublishedPlacement>, catalog: ReadonlyMap<string, CatalogPlacementRow>,
  references: EntityReferences, templates: ReadonlyMap<string, CatalogRegionTemplate>, excluded: ReadonlySet<string>,
): ReadonlyMap<string, PlacementRef> {
  const host = references.pages.get(OVERWORLD_KEY)?.ref;
  if (!templates.size) return placements;
  if (!host?.slug) throw new Error(`The overworld page ${OVERWORLD_KEY} is not published. Its scene number may have changed with the build.`);
  const locations = new Map<string, PlacementRef>(placements);
  for (const [id, spot] of placements) {
    const selection = catalog.get(id)?.zone;
    if (!selection) continue;
    // A folded map marker has one owner even if the source observations disagree.
    const marker = catalog.get(spot.placementId)?.zone;
    const major = selection.majorKey === marker?.majorKey ? selection.majorKey : null;
    const tab = major ? references.pages.get(major)?.ref : undefined;
    const area = selection.minorKey && selection.minorKey === marker?.minorKey ? references.pages.get(selection.minorKey)?.ref : undefined;
    const regionName = major ? displayName(templates.get(major)?.name ?? "") : "";
    const withheldArea = selection.minorKey !== null && excluded.has(selection.minorKey);
    const withheldZone = selection.majorKey !== null && excluded.has(selection.majorKey);
    locations.set(id, { placementId: spot.placementId, mapSpaceId: spot.mapSpaceId,
      label: area?.name ?? (tab ? regionName || tab.name : withheldArea || withheldZone ? host.name : spot.label),
      ...(area ? { area } : {}), zone: tab?.slug ? { host, tab } : null,
    });
  }
  return locations;
}

export type PublishedPlacement = PlacementRef & { categories: readonly PublicMarkerCategory[] };
/** An effect action on a scanned world source, before equivalent sources are grouped for a page. */
export interface EffectWorldSource {
  sourceId: string;
  effectKey: string;
  family: string;
  place: CatalogEndpoint | null;
  placementIds: string[];
  label: string | null;
}
export interface EffectWorldCheck {
  conditionId: string;
  family: string;
  place: CatalogEndpoint | null;
  sourceId: string;
}

export interface CatalogLootBinding { tableId: number; sourceKey: string | null; world: boolean }

export interface DocumentProjectionInput {
  entities: readonly CatalogEntityRow[];
  facts: CatalogFacts;
  relations: CatalogRelations;
  references: EntityReferences;
  resolve: ReferenceResolver;
  artByEntity: ReadonlyMap<string, Art>;
  placements: ReadonlyMap<string, PublishedPlacement>;
  regionIdsByMapSpace: ReadonlyMap<string, readonly string[]>;
  regionTemplates?: ReadonlyMap<string, CatalogRegionTemplate>;
  locationPlacements?: ReadonlyMap<string, PlacementRef>;
  /** For each published placement, the level of each creature record that it produces. */
  npcLevels: ReadonlyMap<string, ReadonlyMap<string, PublicLevel>>;
  /** The published placements that the map links to each entity key, such as the for-sale signs of a property. */
  placementIdsByKey: ReadonlyMap<string, readonly string[]>;
  placeVariants?: ReadonlyMap<string, PlaceVariant>;
  /** Console spots filed under their verified zone or containing scene. */
  heroicConsolesByPlace?: ReadonlyMap<string, readonly PlacementRef[]>;
  excluded?: ReadonlySet<string>;
  /** The weapon types that each class can use, as the game names them. */
  classWeapons?: ReadonlyMap<string, readonly string[]>;
  corruptionRewards?: CorruptionRewards;
  /** The map spaces of the overworld. A place on one of them that is not a variant or a challenge stone is the overworld. */
  overworldMapSpaceIds?: ReadonlySet<string>;
  /** The spot of the challenge stone that starts each challenge stone place, by place key. */
  challengeStones?: ReadonlyMap<string, PlacementRef>;
  /** The global world loot tables, which also feed the world loot of supply packs. */
  worldLootTables?: readonly CatalogWorldLootTable[];
  effectWorldSources?: readonly EffectWorldSource[];
  effectWorldChecks?: readonly EffectWorldCheck[];
  /** Starter inventories of adventurers, indexed by item key. */
  adventurerStartingItems?: ReadonlyMap<string, readonly string[]>;
  /** Scanned NPC spawner scenes, indexed by NPC key. */
  npcSpawnerScenes?: ReadonlyMap<string, readonly string[]>;
  lootBindings?: readonly CatalogLootBinding[];
}
/** Unlocks and group additions are grants, not ability casts or creature world spawns. */
export function grantedByActions(input: DocumentProjectionInput, keys: ReadonlySet<string>, kind: "Ability" | "NPC") {
  const result: SourceAction[] = [];
  for (const row of input.facts.ownerGameActions ?? []) {
    if (row.type !== kind || !row.target?.entityKey || !keys.has(row.target.entityKey)
      || row.alterAction !== "Gain" || row.progressionType !== "Unlock") continue;
    if (row.ownerKind !== "dialogues" && (kind !== "Ability" || row.ownerKind !== "interactableObjects")) continue;
    const place = row.sceneNativeId === null ? undefined : input.entities.find((entity) => entity.entityKey === `scenes:${row.sceneNativeId}`);
    const owner = place ? input.resolve({ entityKey: place.entityKey, label: place.name }) : undefined;
    const label = row.ownerKind === "dialogues" ? "Dialogue" : displayName(row.ownerName ?? "").replace(/\s*\[\d+\]$/, "") || "Object";
    const entry = { label, ...(owner ? { owner } : {}) };
    if (!result.some((existing) => JSON.stringify(existing) === JSON.stringify(entry))) result.push(entry);
  }
  return result;
}


export type RelationIndexes = {
  entities: Map<string, CatalogEntityRow>;
  recipes: ReadonlyMap<string, CatalogFacts["recipes"][number]>;
  /** The recipe that each item teaches, and the items that teach each recipe. */
  teachings: ReadonlyMap<string, string>;
  teachersByRecipe: Map<string, string[]>;
  /** The gathering node of each placed-object source, and each node by key. */
  placedNodes: ReadonlyMap<string, string>;
  nodes: ReadonlyMap<string, CatalogGatheringNode>;
  /** The recorded crafting rule, when a recipe with a skill has ranks that need it. */
  crafting: CraftingRule | null;
  npcFacts: Map<string, CatalogNpcFacts>;
  /** The objectives that ask to defeat any creature of a family, by the name of the family. */
  questsByFamily: Map<string, CatalogRelations["quests"][number][]>;
  /** The rows of creatures' own loot lists. World Loot rows feed the World Loot by creature level instead. */
  dropsByOwner: Map<string, CatalogRelations["drops"]>;
  dropsByItem: Map<string, CatalogRelations["drops"]>;
  vendorsByNpc: Map<string, CatalogRelations["vendors"]>;
  vendorsByItem: Map<string, CatalogRelations["vendors"]>;
  vendorsByCurrency: Map<string, CatalogRelations["vendors"]>;
  gathersByResource: Map<string, CatalogRelations["gathers"]>;
  gathersByItem: Map<string, CatalogRelations["gathers"]>;
  containersByItem: Map<string, CatalogRelations["containers"]>;
  interactionsByItem: Map<string, CatalogRelations["interactions"]>;
  interactionsByPlace: Map<string, CatalogRelations["interactions"]>;
  questsByQuest: Map<string, CatalogRelations["quests"]>;
  questsByCounterpart: Map<string, CatalogRelations["quests"]>;
  gatedSourcesBySubject: Map<string, CatalogGatedSourceRow[]>;
  recipesByRecipe: Map<string, CatalogRelations["recipes"]>;
  recipesByItem: Map<string, CatalogRelations["recipes"]>;
  placementsByNpc: Map<string, CatalogPlacementRow[]>;
  placementsByScene: Map<string, CatalogPlacementRow[]>;
  chainOrder: Map<string, number>;
};

export function pushIndex<T>(index: Map<string, T[]>, key: string | null, value: T): void {
  if (key === null) return;
  const rows = index.get(key);
  if (rows) rows.push(value);
  else index.set(key, [value]);
}

export function relationIndexes(entities: readonly CatalogEntityRow[], facts: CatalogFacts, relations: CatalogRelations): RelationIndexes {
  const result: RelationIndexes = {
    entities: new Map(entities.map((entity) => [entity.entityKey, entity])), recipes: new Map(facts.recipes.map((recipe) => [recipe.entityKey, recipe])),
    npcFacts: new Map(facts.npcs.map((fact) => [fact.entityKey, fact])),
    teachings: recipeTeachings(facts), teachersByRecipe: new Map(), placedNodes: placedNodeBySource(facts.gatheringNodes),
    nodes: new Map(facts.gatheringNodes.map((node) => [node.entityKey, node])), crafting: facts.recipes.some((recipe) => recipe.skill?.entityKey && recipe.ranks.length > 0) ? craftingRule(facts) : null,
    dropsByOwner: new Map(), dropsByItem: new Map(), vendorsByNpc: new Map(), vendorsByItem: new Map(), vendorsByCurrency: new Map(),
    gathersByResource: new Map(), gathersByItem: new Map(), containersByItem: new Map(), interactionsByItem: new Map(), interactionsByPlace: new Map(), questsByQuest: new Map(),
    questsByCounterpart: new Map(), questsByFamily: new Map(), gatedSourcesBySubject: new Map(), recipesByRecipe: new Map(), recipesByItem: new Map(), placementsByNpc: new Map(), placementsByScene: new Map(),
    chainOrder: new Map(facts.quests.flatMap((quest) => quest.chainOrder === null ? [] : [[quest.entityKey, quest.chainOrder] as const])),
  };
  for (const [item, recipe] of result.teachings) pushIndex(result.teachersByRecipe, recipe, item);
  for (const row of relations.drops) {
    if (row.context !== "npc") continue;
    pushIndex(result.dropsByOwner, row.owner.entityKey, row);
    pushIndex(result.dropsByItem, row.item.entityKey, row);
  }
  for (const row of relations.vendors) {
    pushIndex(result.vendorsByNpc, row.npc.entityKey, row);
    pushIndex(result.vendorsByItem, row.item.entityKey, row);
    pushIndex(result.vendorsByCurrency, row.currency?.entityKey ?? null, row);
  }
  for (const row of relations.gathers) {
    pushIndex(result.gathersByResource, row.resource?.entityKey ?? null, row);
    pushIndex(result.gathersByItem, row.item.entityKey, row);
  }
  for (const row of relations.containers) pushIndex(result.containersByItem, row.item.entityKey, row);
  for (const row of relations.interactions) {
    pushIndex(result.interactionsByItem, row.item.entityKey, row);
    if (row.place?.entityKey) pushIndex(result.interactionsByPlace, row.place.entityKey, row);
  }
  for (const row of relations.quests) {
    pushIndex(result.questsByQuest, row.quest.entityKey, row);
    pushIndex(result.questsByCounterpart, row.counterpart?.entityKey ?? null, row);
    if (row.kind === "objective" && row.task?.taskType === "killNPCFamily") pushIndex(result.questsByFamily, row.task.target?.label ?? null, row);
  }
  for (const row of relations.gatedSources) for (const subject of row.subjects) pushIndex(result.gatedSourcesBySubject, subject.entityKey, row);
  for (const row of relations.recipes) {
    pushIndex(result.recipesByRecipe, row.recipe.entityKey, row);
    pushIndex(result.recipesByItem, row.item.entityKey, row);
  }
  for (const placement of relations.placements) {
    pushIndex(result.placementsByScene, placement.sceneKey, placement);
    for (const npcKey of new Set(placement.roles.map((role) => role.npcEntityKey))) pushIndex(result.placementsByNpc, npcKey, placement);
  }
  return result;
}

/** The reader name of an object that gives items. The "For sale 2500 gold" signs are not property signs: a use costs Gold Coin and rolls a loot table. */
export function interactionLabel(objectName: string | null): string {
  return /^For sale \d+ gold$/i.test(objectName ?? "") ? "For Sale Sign" : displayName(objectName ?? "") || "Object";
}

export function conditionsById(conditions: readonly CatalogCondition[]): ReadonlyMap<string, CatalogCondition> {
  return new Map(conditions.map((condition) => [condition.conditionId, condition]));
}

export function endpointOrUnknown(resolve: ReferenceResolver, endpoint: CatalogEndpoint | null, label: string): Ref {
  return endpoint === null ? { key: null, label } : resolve(endpoint);
}

export function optionalFactRef(resolve: ReferenceResolver, endpoint: CatalogEndpoint | null | undefined): Ref | undefined {
  return endpoint === null || endpoint === undefined || endpoint.entityKey === null ? undefined : resolve(endpoint);
}

// A record without a page, such as an excluded record or a class that no race offers, reads as text in a requirement.
function requirementSpan(ref: Ref): RequirementRef["spans"][number] {
  return isEntityRef(ref) && (isPublicPageKind(ref.kind) || ref.kind === "recipes") && ref.slug === undefined ? { text: ref.name } : { ref };
}

export function projectRequirement(requirement: CatalogRequirement, resolve: ReferenceResolver): RequirementRef {
  const spans = requirement.spans.map((span) => "text" in span ? { text: withoutMarkup(span.text) } : requirementSpan(resolve(span.endpoint)));
  return {
    type: { value: requirement.type.value, name: plainText(requirement.type.name) }, rule: { value: requirement.rule.value, name: plainText(requirement.rule.name) },
    label: plainText(spans.map((span) => "text" in span ? span.text : "name" in span.ref ? span.ref.name : span.ref.label).join("")),
    spans,
  };
}

// A group that needs every requirement reads a lowest and a highest level as one range: "levels 1–10".
function withLevelRanges(group: CatalogRequirementGroup): CatalogRequirement[] {
  if (group.mode !== "all") return group.requirements;
  const level = (name: string) => group.requirements.filter((requirement) => requirement.type.name === "Level" && requirement.value?.name === name);
  const [lowest, highest] = [level("EqualOrAbove"), level("EqualOrBelow")];
  if (lowest.length !== 1 || highest.length !== 1 || lowest[0]!.rule.value !== highest[0]!.rule.value) return group.requirements;
  const low = lowest[0]!.amounts.primary, high = highest[0]!.amounts.primary;
  if (low > high) return group.requirements;
  const text = low === high ? `level ${low}` : `levels ${low}–${high}`;
  return group.requirements.flatMap((requirement) => requirement === highest[0] ? []
    : requirement === lowest[0] ? [{ ...requirement, label: text, spans: [{ text }] }] : [requirement]);
}

export function projectRequirementGroups(groups: readonly CatalogRequirementGroup[], resolve: ReferenceResolver): RequirementGroup[] {
  return groups.map((group) => ({ mode: group.mode, checkCount: group.checkCount, ...(group.requiredCount === null ? {} : { requiredCount: Math.max(0, group.requiredCount) }), requirements: withLevelRanges(group).map((requirement) => projectRequirement(requirement, resolve)) }));
}

export function requirementsFor(conditionIds: readonly string[], conditions: ReadonlyMap<string, CatalogCondition>, resolve: ReferenceResolver): RequirementGroup[] {
  return conditionIds.flatMap((conditionId): RequirementGroup[] => {
    const condition = conditions.get(conditionId);
    if (!condition) throw new Error(`Missing catalog condition ${conditionId}.`);
    return projectRequirementGroups(condition.requirements, resolve);
  });
}

export function projectAvailability(rules: readonly CatalogAvailabilityRule[], conditions: ReadonlyMap<string, CatalogCondition>, resolve: ReferenceResolver): AvailabilityRule[] {
  return rules.flatMap((rule) => {
    const requirements = requirementsFor([rule.conditionId], conditions, resolve);
    if (requirements.length === 0) return [];
    return [{ effect: rule.effect, requirements, ...(rule.effect === "temporary" && rule.durationSeconds !== null ? { durationSeconds: rule.durationSeconds } : {}) }];
  });
}

export function groupPlacedRows<T extends { placements: PlacementRef[] }>(rows: readonly T[]): T[] {
  const groups = new Map<string, { facts: Omit<T, "placements">; placements: Map<string, PlacementRef> }>();
  for (const row of rows) {
    if (row.placements.length === 0) continue;
    const { placements, ...facts } = row;
    const key = JSON.stringify(facts);
    let current = groups.get(key);
    if (!current) {
      current = { facts: facts as Omit<T, "placements">, placements: new Map() };
      groups.set(key, current);
    }
    for (const placement of placements) current.placements.set(placementLocationKey(placement), placement);
  }
  return [...groups.values()].map(({ facts, placements }) => ({ ...facts, placements: [...placements.values()] }) as T);
}

export function placementLocationKey(placement: PlacementRef): string {
  return placement.zone === undefined ? placement.placementId : JSON.stringify([placement.placementId, placement.zone?.tab.key, placement.area?.key]);
}

export function publishedPlacements(ids: readonly string[], placements: ReadonlyMap<string, PlacementRef>): PlacementRef[] {
  const result: PlacementRef[] = [];
  const seen = new Set<string>();
  for (const id of ids) {
    const placement = placements.get(id);
    if (!placement) continue;
    const key = placementLocationKey(placement);
    if (seen.has(key)) continue;
    const { placementId, mapSpaceId, label, zone, area } = placement;
    result.push({ placementId, mapSpaceId, label, ...(zone !== undefined ? { zone } : {}), ...(area ? { area } : {}) });
    seen.add(key);
  }
  return result;
}

export function groupPlacementCounts<T extends object>(rows: readonly (T & { placements: PlacementRef[] })[]): Array<T & { placementCount: number; places: PlaceSpots[] }> {
  const grouped = new Map<string, { facts: T; placements: Map<string, PlacementRef> }>();
  for (const row of rows) {
    const { placements, ...facts } = row;
    const key = JSON.stringify(facts);
    const current = grouped.get(key) ?? { facts: facts as T, placements: new Map<string, PlacementRef>() };
    for (const placement of placements) current.placements.set(placement.placementId, placement);
    grouped.set(key, current);
  }
  return [...grouped.values()].map(({ facts, placements }) => ({ ...facts, placementCount: placements.size, places: placeSpots([...placements.values()]) }));
}

export function recordLocations(key: string, indexes: RelationIndexes, placements: ReadonlyMap<string, PlacementRef>): PlacementRef[] {
  return publishedPlacements((indexes.placementsByNpc.get(key) ?? []).map((placement) => placement.placementId), placements);
}

/** The page reference for a record reference: no variant, and the page's own name. */
function pageRef(ref: EntityRef, input: DocumentProjectionInput): EntityRef {
  return input.references.pages.get(ref.key)?.ref ?? ref;
}

/** One reference for references to one page: their variant when they all name the same one, else the page. */
export function pageOrVariant(refs: readonly Ref[], input: DocumentProjectionInput): Ref {
  const first = refs[0]!;
  return isEntityRef(first) && refs.some((ref) => isEntityRef(ref) && ref.variant !== first.variant) ? pageRef(first, input) : first;
}

export function refKey(ref: Ref): string {
  return isEntityRef(ref) ? `${ref.kind}\u0000${ref.key}` : `\u0000${ref.label}`;
}

/** References to one page appear once. */
export function mergeRefs(refs: readonly Ref[], input: DocumentProjectionInput): Ref[] {
  const byPage = new Map<string, Ref[]>();
  for (const ref of refs) {
    const same = byPage.get(refKey(ref));
    if (same) same.push(ref);
    else byPage.set(refKey(ref), [ref]);
  }
  return [...byPage.values()].map((same) => pageOrVariant(same, input));
}

/** Rows of one page that match in every other field merge into one row, which references the page or its variant. */
export function mergeCounterpartRows<T extends { counterpart: Ref }>(rows: readonly T[], input: DocumentProjectionInput): T[] {
  const merged = new Map<string, T[]>();
  for (const row of rows) {
    const { counterpart, ...rest } = row;
    const key = JSON.stringify([refKey(counterpart), rest]);
    const same = merged.get(key);
    if (same) same.push(row);
    else merged.set(key, [row]);
  }
  return [...merged.values()].map((same) => ({ ...same[0]!, counterpart: pageOrVariant(same.map((row) => row.counterpart), input) }));
}

// The game breaks some descriptions into lines by padding with a long run of spaces, so the next phrase wraps in its
// narrow tooltip ("Mounted speed 40%" then "Can't be used indoors"). Such a run is a line break.
export function description(entity: CatalogEntityRow, fallback?: string | null): string | null {
  const value = plainText(entity.description ?? fallback ?? "").replace(/(\S) {3,}(?=\S)/g, "$1\n");
  return value || null;
}

export function baseDocument(entity: CatalogEntityRow, ref: EntityRef, input: DocumentProjectionInput, fallbackDescription?: string | null) {
  return { ref, description: description(entity, fallbackDescription), art: input.artByEntity.get(entity.entityKey) ?? {} };
}

// A page shows the first description and the first artwork among its records.
export function pageBase(page: PublishedPage, input: DocumentProjectionInput) {
  const entities = page.members.map((member) => member.entity);
  const art = entities.map((entity) => input.artByEntity.get(entity.entityKey)).find((value) => value !== undefined && Object.keys(value).length > 0);
  return { ref: page.ref, description: entities.map((entity) => description(entity)).find((value) => value !== null) ?? null, art: art ?? {} };
}

export function refName(ref: Ref): string {
  return isEntityRef(ref) ? ref.name : ref.label;
}

export function skillHighestLevel(facts: CatalogFacts, skillKey: string): number | undefined {
  const fact = facts.progression.facts.find((candidate) => candidate.entityKey === skillKey);
  return fact?.kind === "skills" && fact.details.maxLevel > 0 ? fact.details.maxLevel : undefined;
}
