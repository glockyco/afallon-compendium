import { expect, test } from "bun:test";
import type { CatalogEntityRow, CatalogFacts, CatalogQuestRow, CatalogRelations, CatalogVendorRow } from "@afallon/contracts/catalog";
import type { UnreleasedContentGroup } from "@afallon/contracts/public";
import { assertNoUnreleasedMentions, buildProviderGraph, unclassifiedReferencePaths, unreleasedExclusions, unreleasedName, WORLD, type UnreleasedCheckInput } from "./unreleased";

const entity = (entityKey: string, name: string): CatalogEntityRow => ({ entityKey, kind: entityKey.split(":")[0]!, nativeId: Number(entityKey.split(":")[1]), name, description: null, iconAssetName: null, artwork: [] });
const endpoint = (entityKey: string, label = `Label of `) => ({ entityKey, label });
const relations: CatalogRelations = { drops: [], vendors: [], gathers: [], containers: [], interactions: [], quests: [], recipes: [], placements: [], transitions: [], conditions: [], gatedSources: [] };
const facts: CatalogFacts = { entities: [], items: [], npcs: [], quests: [], tasks: [], places: [], raceStarts: [], properties: [], abilities: [], recipes: [], gearSets: [], progression: { facts: [], links: [], talentNodes: [], spellbookNodes: [], learners: [], unlocks: [], appliers: [], offeredClasses: [], mechanicsRules: [] }, gatheringNodes: [], adventurerItems: [], adventurerWorld: null, dungeonFinderTank: null, adventurerInviteEffects: [], itemLootTables: [] };
const quest = (kind: CatalogQuestRow["kind"], questKey: string, counterpart: string | null): CatalogQuestRow => ({ associationId: `${questKey}:${kind}:${counterpart}`, quest: endpoint(questKey), kind, index: 0, counterpart: counterpart ? endpoint(counterpart) : null, task: null, count: null, rewardType: null, sourceId: null, label: null, availability: [], completions: [], worldOffer: null, placementIds: [] });
const vendor = (npc: string, item: string): CatalogVendorRow => ({ npc: endpoint(npc), item: endpoint(item), currency: null, cost: 5, merchantTableId: 1, stockIndex: 0, conditionIds: [], placementIds: [] });
const placed = (npc: string) => ({ placementId: `p-${npc}`, sceneNativeId: 47, sceneKey: "scenes:47", mapSpaceId: "world", label: null, area: null, roles: [{ role: "npc", npcEntityKey: npc, scope: "authored" }], families: [], randomChoices: [] });

// Ssarith gives The Tide-Mother, which rewards a pendant. Abel sells Major health Potion, which Greengrocer, a placed
// merchant, also sells. Grey Sap is only an objective of The Tide-Mother. The Briar Queen's quest is the only provider
// of a cloak that a sourceless loot table also holds.
const entities = [
  entity("npcs:600", "Tide-Mother Ssarith"), entity("npcs:601", "Abel Wick"), entity("npcs:10", "Greengrocer"),
  entity("quests:200", "The Tide-Mother"), entity("items:1300", "Bogwater Pendant"), entity("items:55", "Major health Potion"),
  entity("items:1345", "Grey Sap"), entity("items:1", "Iron Bar"), entity("scenes:47", "Coalway outdoors"),
  entity("lootTables:238", "World loot lvl 31-40"), entity("items:1320", "Sylvan Scholar's Slippers"), entity("quests:241", "Oil for the Lamps"),
  entity("npcs:602", "Captain Sabine Crowe"),
];
const sylvanRelations: CatalogRelations = {
  ...relations,
  quests: [quest("giver", "quests:200", "npcs:600"), quest("reward", "quests:200", "items:1300"), quest("objective", "quests:200", "items:1345"),
    quest("objective", "quests:200", "npcs:10"), quest("turnIn", "quests:200", "npcs:10"),
    quest("giver", "quests:241", "npcs:602"), quest("rewardChoice", "quests:241", "items:1320")],
  vendors: [vendor("npcs:601", "items:55"), vendor("npcs:10", "items:55")],
  placements: [placed("npcs:10")],
};
const sylvanFacts: CatalogFacts = { ...facts, itemLootTables: [{ id: 238, name: "World loot lvl 31-40", includeWorldLoot: false, worldLootShare: 50, bonusDropChance: 0, levelBandGear: true,
  hasMinimumDrops: true, minDroppedItems: 1, limitDroppedItems: true, maxDroppedItems: 2, worldLootStats: null, worldLootArmorType: null, entries: [{ item: endpoint("items:1320"), min: 1, max: 1, rate: 4 }] }] };
const sylvan: UnreleasedContentGroup = { id: "sylvan-thickets", label: "Sylvan Thickets", evidence: "The 0.16.7 patch notes say the region did not ship.", seeds: ["npcs:600", "npcs:601", "npcs:602"] };
const input: UnreleasedCheckInput = { entities, facts: sylvanFacts, relations: sylvanRelations, spawnCandidates: new Set(), groups: [sylvan], exclusions: [] };
const withheld = (value: UnreleasedCheckInput) => Object.fromEntries(unreleasedExclusions(value).map((entry) => [entry.key, entry.role]));

test("a group withholds its seeds and what only they provide", () => {
  expect(withheld(input)).toEqual({ "npcs:600": "seed", "npcs:601": "seed", "npcs:602": "seed", "quests:200": "dependent", "items:1300": "dependent", "items:1345": "dependent", "quests:241": "dependent" });
  expect(unreleasedExclusions(input).find((entry) => entry.key === "items:1300")).toEqual({ key: "items:1300", reason: "unreleased-content", group: "sylvan-thickets", role: "dependent" });
});

test("a record that a published record or the world also provides stays published", () => {
  // Major health Potion keeps its placed merchant, and the turn-in NPC Greengrocer is not provided by the quest.
  const result = withheld(input);
  expect(result["items:55"]).toBeUndefined();
  expect(result["npcs:10"]).toBeUndefined();
  // The slippers are also in a loot table with no source, which stays published until a seed names it.
  expect(result["items:1320"]).toBeUndefined();
  expect(withheld({ ...input, groups: [{ ...sylvan, seeds: [...sylvan.seeds, "lootTables:238"] }] })).toMatchObject({ "lootTables:238": "seed", "items:1320": "dependent" });
});

test("a record with no provider is never withheld", () => {
  expect(withheld(input)["items:1"]).toBeUndefined();
  expect(unreleasedExclusions({ ...input, groups: [] })).toEqual([]);
});

test("a cycle that only seeds reach is withheld, and a reviewed exclusion does not keep a record published", () => {
  // Rot in the Hollow rewards a Hollow Charm, and using the charm starts the quest again. Only the seed Ssarith gives the
  // quest from outside the cycle. The test recipe DEV RING also makes the charm.
  const item = (entityKey: string, target: string) => ({ ...({} as CatalogFacts["items"][number]), entityKey, currency: null, enchantment: null, stats: [], randomStats: [], gem: null,
    gameActions: [{ ...({} as CatalogFacts["items"][number]["gameActions"][number]), target: endpoint(target), alterAction: "Gain" }] });
  const looped: UnreleasedCheckInput = { ...input,
    entities: [...entities, entity("quests:201", "Rot in the Hollow"), entity("items:1301", "Hollow Charm"), entity("recipes:417", "DEV RING")],
    relations: { ...sylvanRelations, quests: [...sylvanRelations.quests, quest("giver", "quests:201", "npcs:600"), quest("reward", "quests:201", "items:1301")],
      recipes: [{ ...({} as CatalogRelations["recipes"][number]), recipe: endpoint("recipes:417"), item: endpoint("items:1301"), role: "product" }] },
    facts: { ...sylvanFacts, items: [item("items:1301", "quests:201")] },
    exclusions: [{ key: "recipes:417", reason: "test-record", evidence: "DEV RING is a developer recipe." }] };
  expect(withheld(looped)).toMatchObject({ "quests:201": "dependent", "items:1301": "dependent" });
  // A published provider outside the cycle keeps both published.
  expect(withheld({ ...looped, exclusions: [] })).not.toHaveProperty("items:1301");
});

test("a seed fails the publication when it gains a placement, a spawn, or a published provider", () => {
  expect(() => unreleasedExclusions({ ...input, relations: { ...sylvanRelations, placements: [...sylvanRelations.placements, placed("npcs:600")] } }))
    .toThrow("Unreleased content seeds no longer hold: sylvan-thickets seed npcs:600: a placement, spawner, or world source provides it.");
  expect(() => unreleasedExclusions({ ...input, spawnCandidates: new Set(["npcs:601"]) })).toThrow("sylvan-thickets seed npcs:601: a placement, spawner, or world source provides it");
  const rewarded = { ...sylvanRelations, quests: [...sylvanRelations.quests, quest("reward", "quests:9", "lootTables:238")] };
  expect(() => unreleasedExclusions({ ...input, entities: [...entities, entity("quests:9", "Supplies")], relations: rewarded, groups: [{ ...sylvan, seeds: ["lootTables:238"] }] }))
    .toThrow("sylvan-thickets seed lootTables:238: it is provided by quests:9");
  expect(() => unreleasedExclusions({ ...input, groups: [{ ...sylvan, seeds: ["npcs:999"] }] })).toThrow("Unreleased content group sylvan-thickets names a seed that the catalog lacks: npcs:999.");
  const scene = { ...input, groups: [{ ...sylvan, seeds: ["scenes:47"] }] };
  expect(() => unreleasedExclusions(scene)).toThrow("sylvan-thickets seed scenes:47: the scene has a placement");
  expect(() => unreleasedExclusions({ ...scene, relations: { ...sylvanRelations, placements: [] }, facts: { ...sylvanFacts, places: [{ entityKey: "scenes:47", mapSpaceIds: ["world"] } as CatalogFacts["places"][number]] } }))
    .toThrow("sylvan-thickets seed scenes:47: the scene has a map space");
});

test("provider edges follow the reference families", () => {
  const graph = buildProviderGraph(input);
  expect([...graph.providers.get("quests:200") ?? []]).toEqual(["npcs:600"]);
  expect([...graph.providers.get("items:55") ?? []].sort()).toEqual(["npcs:10", "npcs:601"]);
  expect([...graph.providers.get("npcs:10") ?? []]).toEqual([WORLD]);
  expect([...graph.providers.get("items:1345") ?? []]).toEqual(["quests:200"]);
  expect(graph.providers.has("lootTables:238")).toBe(false);
  // Drops make the owner provide its table, world drops come from the world, and only product recipes provide items.
  const dropped = buildProviderGraph({ ...input, relations: { ...relations,
    drops: [{ context: "npc", owner: endpoint("npcs:600"), item: endpoint("items:1300"), lootTableId: 248, entryIndex: 0, min: 1, max: 1, rawRate: 5, displayedChance: null, tableRate: null } as CatalogRelations["drops"][number],
      { context: "world", owner: endpoint("npcs:0"), item: endpoint("items:1"), lootTableId: 142, entryIndex: 0, min: 1, max: 1, rawRate: 5, displayedChance: null, tableRate: null } as CatalogRelations["drops"][number]],
    recipes: [{ recipe: endpoint("recipes:5"), item: endpoint("items:55"), role: "material" } as CatalogRelations["recipes"][number]] } });
  expect([...dropped.providers.get("lootTables:248") ?? []]).toEqual(["npcs:600"]);
  expect([...dropped.providers.get("items:1300") ?? []]).toEqual(["lootTables:248"]);
  expect([...dropped.providers.get("lootTables:142") ?? []]).toEqual([WORLD]);
  expect(dropped.providers.has("items:55")).toBe(false);
  // A requirement names a record without providing it.
  const required = { ...relations, conditions: [{ conditionId: "c1", semantics: "quest", scope: null, label: "Requires Iron Bar", requirements: [{ mode: "all", checkCount: false, requiredCount: null,
    requirements: [{ references: { item: endpoint("items:1") }, spans: [{ endpoint: endpoint("items:1") }] }] }] }] } as unknown as CatalogRelations;
  expect(buildProviderGraph({ ...input, relations: required }).providers.has("items:1")).toBe(false);
});

test("a race provides stats from its selected custom list, not legacy or inactive inline rows", () => {
  const race = entity("races:6", "Dwarf"), legacy = entity("stats:2", "Mana");
  const inline = entity("stats:27", "Strength"), selected = entity("stats:0", "Health");
  const source = { path: "support.json", sha256: "a".repeat(64) };
  const custom = (stat: string) => ({ stat: endpoint(stat), addedValue: 1, valuePerLevel: 0, isPercent: false, minValue: null, maxValue: null, startPercentage: null, chance: 100, source });
  const current: CatalogFacts = { ...facts, progression: { ...facts.progression, facts: [{
    entityKey: race.entityKey, name: race.name, kind: "races", details: { offeredClasses: [], statCapture: {
      legacy: { complete: true, rows: [{ stat: endpoint(legacy.entityKey), amount: 1, isPercent: false, source }] },
      inline: { complete: true, rows: [custom(inline.entityKey)] }, useStatListTemplate: true,
      template: { nativeId: -1, name: null, fileName: "DwarfStats", sourceFieldPath: "Dwarf.StatListTemplate",
        stats: { complete: true, rows: [custom(selected.entityKey)] } },
    } },
  }] } };
  const graph = buildProviderGraph({ ...input, entities: [race, legacy, inline, selected], facts: current, relations });
  expect(graph.provides.get(race.entityKey)).toEqual(new Set([selected.entityKey]));
});

test("a catalog reference outside the declared families fails the publication", () => {
  const unknown = { ...sylvanFacts, items: [{ entityKey: "items:1", favouriteNpc: endpoint("npcs:600") }] } as unknown as CatalogFacts;
  expect(unclassifiedReferencePaths({ entities, facts: unknown, relations })).toEqual(["facts.items[].favouriteNpc.entityKey"]);
  expect(() => buildProviderGraph({ ...input, facts: unknown })).toThrow("Catalog references have no provider classification: facts.items[].favouriteNpc.entityKey.");
});

test("a published resource that names a withheld unreleased record fails the publication", () => {
  assertNoUnreleasedMentions([["quests:3", { requirements: [{ key: null, label: "Iron Bar" }] }]]);
  expect(() => assertNoUnreleasedMentions([["quests:3", { requirements: [{ key: null, label: unreleasedName("items:1345") }] }], ["the items list", [{ name: unreleasedName("npcs:600") }]]]))
    .toThrow("Published resources name withheld unreleased records: quests:3 names items:1345; the items list names npcs:600.");
});
