import { expect, test } from "bun:test";
import type { Canonical, Relationships, Support } from "@afallon/contracts";
import { decodeAbilityGameplay, decodeItemGameplay, decodeNpcGameplay, decodeQuestGameplay, decodeRegionGameplay, decodeTaskGameplay, decodedPrice, decodedReference, validateSupportedSemantics } from "./decoders";
import { gearValue, itemGameplay, itemTypeValue, npcGameplay, questGameplay, sourcedValue, taskGameplay } from "./gameplay-fixture.test";
import { decodeRaceGameplay } from "./progression";

const reference = { path: "objects/gameplay.json", sha256: "a".repeat(64) };
const successfulItemTooltip = { generator: "ConsumableTooltip.Build(RPGItem, false)", includeHint: false, succeeded: true, text: null, error: null } as const;
const successfulAbilityRank = { rankIndex: 0, generator: "AbilityTooltipGenerator.Generate(null, RPGAbility, RPGAbilityRankData)", succeeded: true, text: "Instant\nRange: 3 m", error: null } as const;
const enumValue = (value: number, name: string) => ({ value, name });
const reward = (value: number, name: string) => ({ sourceIndex: value, rewardType: enumValue(value, name), itemId: -1, currencyId: -1, treePointId: -1, factionId: -1, weaponTemplateId: -1, count: 1, experience: 0 });

test("decodes every supported canonical gameplay enum", () => {
  expect(decodeItemGameplay(itemGameplay({ itemType: itemTypeValue("WEAPON"), armorSlot: gearValue("HEAD"), weaponType: gearValue("SWORD"), armorType: sourcedValue("PLATE"), weaponSlot: sourcedValue("MAIN_HAND"), rarity: sourcedValue("RARE"), sockets: [{ sourceIndex: 0, socketType: "", gemSocketType: gearValue("RED") }] }), reference, "/items/0/gameplay").issues).toEqual([]);
  expect(decodeNpcGameplay(npcGameplay({ npcType: enumValue(3, "BOSS"), creatureType: enumValue(6, "ELEMENTAL"), npcFamily: { available: true, nativeId: 1, name: "FAMILY" }, lootSpecializationArmorType: { available: true, nativeId: 1, name: "PLATE" }, lootSpecializationWeaponType: { available: true, nativeId: 1, name: "SWORD" }, lootSpecializationWeaponType2: { available: true, nativeId: 1, name: "AXE" }, lootSpecializationWeaponType3: { available: true, nativeId: 1, name: "MACE" } }), reference, "/npcs/0/gameplay").issues).toEqual([]);
  expect(decodeQuestGameplay(questGameplay({ objectives: [{ sourceIndex: 0, objectiveType: enumValue(0, "task"), taskId: 7, timeLimit: 0 }], rewardsGiven: [reward(0, "item"), reward(1, "currency"), reward(2, "treePoint"), reward(3, "Experience"), reward(4, "FactionPoint"), reward(5, "weaponTemplateEXP")] }), reference, "/quests/0/gameplay").issues).toEqual([]);
  for (const [taskTypeValue, taskType] of ["enterScene", "enterRegion", "learnAbility", "learnRecipe", "killNPC", "getItem", "reachLevel", "reachSkillLevel", "useItem", "talkToNPC", "reachWeaponTemplateLevel", "killNPCFamily"].entries()) expect(decodeTaskGameplay(taskGameplay({ taskType, taskTypeValue }), reference, `/tasks/${taskTypeValue}/gameplay`).issues).toEqual([]);
});

test("validates adventurer roles and flight network references", () => {
  const fields = {
    npcType: enumValue(9, "ADVENTURER"), creatureType: enumValue(2, "HUMANOID"), hunterBeastRole: enumValue(1, "Guardian"), isFlightMaster: true, flightStopId: "camp",
    adventurer: { authored: true, classId: 1, preferredTreeId: 3, keepPhaseAbilities: true, raceId: 6, aiLogicTemplateKey: "Templates/Healer", specialization: { available: true, classId: 1, role: enumValue(2, "Healer"), preferredTreeId: 3, behaviorName: "Support", priorityAbilities: [10], blockedAbilities: [], blockedBonuses: [], allowedForms: [] } },
    flightNetwork: { available: true, networkId: "Afallon", sceneName: "Coalway outdoors", mapWorldBounds: { x: 0, y: 0, width: 100, height: 100 }, minimumFlyoverHeight: 40, currencyId: 1, stops: [{ id: "camp", name: "Camp", landingPosition: { x: 1, y: 2, z: 3 }, landingYaw: 90, knownInitially: true }], routes: [{ from: "camp", to: "missing", bidirectional: true, fare: 5, speed: 20, departureCruiseWaypoint: 0, arrivalCruiseWaypoint: 1, waypoints: [] }] },
  };
  const gameplay = npcGameplay(fields);
  expect(decodeNpcGameplay(gameplay, reference, "/npcs/0/gameplay").issues).toEqual([{ path: "/npcs/0/gameplay/flightNetwork/routes/0/to", detail: "Flight route references missing stop missing." }]);
  fields.adventurer.specialization.role = enumValue(7, "Unknown");
  expect(decodeNpcGameplay(gameplay, reference, "/npcs/0/gameplay").issues[0]).toEqual({ path: "/npcs/0/gameplay/adventurer/specialization/role", detail: "Unsupported enum value 7 (Unknown)." });
});

test("decodes projected gem data without inventing absent values", () => {
  const decoded = decodeItemGameplay(itemGameplay({ gemDataAvailable: true, gemData: { socketType: "", gemSocketType: gearValue("Blue Gem"), statsAvailable: true, stats: [{ sourceIndex: 0, statId: 27, amount: 8, isPercent: false }] } }), reference, "/items/0/gameplay");
  expect(decoded.value.gemData).toEqual({ socketType: "", gemSocketType: gearValue("Blue Gem"), statsAvailable: true, stats: [{ sourceIndex: 0, statId: 27, amount: 8, isPercent: false }] });
});

test("decodes generated tooltip text and contextual ranks", () => {
  expect(decodeAbilityGameplay({ ranks: [successfulAbilityRank] }, reference, "/abilities/0/gameplay").value.ranks[0]?.text).toBe("Instant\nRange: 3 m");
  expect(decodeItemGameplay(itemGameplay({ actionAbilities: [{ sourceIndex: 0, abilityId: 31, rankIndex: 2 }] }), reference, "/items/0/gameplay").value.actionAbilities[0]?.rankIndex).toBe(2);
  expect(decodeNpcGameplay(npcGameplay({ aiPhases: [{ phaseIndex: 0, name: "Enraged", requirement: null, abilityRefs: [{ behaviorIndex: 1, potentialIndex: 0, sourceIndex: 2, abilityId: 31, rankIndex: 3 }], behaviors: [] }] }), reference, "/npcs/0/gameplay").value.aiPhases[0]?.abilityRefs[0]?.rankIndex).toBe(3);
});

test("validates NPC growth and override operands", () => {
  const source = { guideStats: [
    { statId: 0, value: 187.20001, perLevel: 84.240005, isPercent: false, minValue: null, maxValue: null, startPercentage: null },
    { statId: 27, value: 0, perLevel: 3.825, isPercent: false, minValue: null, maxValue: null, startPercentage: null },
    { statId: 20, value: 100, perLevel: 21.2, isPercent: false, minValue: 200, maxValue: 1000, startPercentage: 50 },
  ] };
  const decoded = decodeNpcGameplay(npcGameplay(source), reference, "/npcs/356/gameplay").value.guideStats;
  expect(decoded[1]?.value).toBe(0);
  expect(() => decodeNpcGameplay(npcGameplay({ guideStats: [{ ...source.guideStats[0], statId: 0, value: 187, perLevel: "84.24" }] }), reference, "/npcs/356/gameplay")).toThrow();
  expect(() => decodeNpcGameplay(npcGameplay({ guideStats: [{ ...source.guideStats[0], statId: 0, value: 187, minValue: "200" }] }), reference, "/npcs/356/gameplay")).toThrow();
});

test("rejects incomplete or failed generated tooltip evidence", () => {
  expect(() => decodeAbilityGameplay({ ranks: [{ ...successfulAbilityRank, rankIndex: undefined }] }, reference, "/abilities/0/gameplay")).toThrow();
  expect(() => decodeAbilityGameplay({ ranks: [{ ...successfulAbilityRank, text: "  \n" }] }, reference, "/abilities/0/gameplay")).toThrow();
  expect(() => decodeAbilityGameplay({ ranks: [{ ...successfulAbilityRank, succeeded: false, text: null, error: "generator failed" }] }, reference, "/abilities/0/gameplay")).toThrow();
  expect(() => decodeItemGameplay(itemGameplay({ nativeUseTooltip: { ...successfulItemTooltip, succeeded: false, error: "generator failed" } }), reference, "/items/0/gameplay")).toThrow();
});

test("records unsupported and unavailable enum values as coverage issues", () => {
  expect(decodeNpcGameplay(npcGameplay({ npcType: enumValue(99, "UNKNOWN") }), reference, "/npcs/0/gameplay").issues).toEqual([{ path: "/npcs/0/gameplay/npcType", detail: "Unsupported enum value 99 (UNKNOWN)." }]);
  expect(decodeItemGameplay(itemGameplay({ itemType: { available: false, sourceName: "" } }), reference, "/items/0/gameplay").issues).toEqual([{ path: "/items/0/gameplay/itemType", detail: "Enum value is unavailable." }]);
  expect(decodeItemGameplay(itemGameplay({ itemType: itemTypeValue("Trinket"), rarity: sourcedValue("Rare"), armorSlot: gearValue("Trinket"), armorType: sourcedValue("JEWELRY") }), reference, "/items/1/gameplay").issues).toEqual([]);
});

test("turns negative reference sentinels into absent facts", () => {
  expect(decodedReference(-1, "Unknown ability")).toBeNull();
  expect(decodedPrice(0, -1)).toBeNull();
  expect(decodedReference(12, "Known ability")).toEqual({ nativeId: 12, label: "Known ability" });
});

test("decodes gear references independently of equal labels and unavailable native IDs", () => {
  const sourceAsset = (source: string, key: string) => ({ available: true, nativeId: -1, name: "Shared", sourceName: null, sourceAsset: { source, key } });
  const weapon = sourceAsset("RPGBWeaponType.entryFileName", "BOW_WEAPON_TYPE");
  const slot = sourceAsset("GameDatabase.ArmorSlots", "ring-two");
  const socket = sourceAsset("GameDatabase.GemSocketTypes", "white-socket");
  const gem = sourceAsset("GameDatabase.GemSocketTypes", "white-other");
  const source = { weaponType: weapon, armorSlot: slot, sockets: [{ sourceIndex: 0, socketType: "", gemSocketType: socket }], gemData: { socketType: "", gemSocketType: gem, stats: [] } };
  expect(decodeItemGameplay(itemGameplay(source), reference, "/items/0/gameplay").value).toMatchObject(source);
  expect(() => decodeItemGameplay(itemGameplay({ weaponType: sourceAsset("RPGBWeaponType.entryFileName", "") }), reference, "/items/0/gameplay")).toThrow();
});

test("decodes a region's declared parent separately from type and guide fields", () => {
  const guide = { levelRangeMin: 5, levelRangeMax: 10, includedInAdventureGuide: false, adventureGuideDescription: null };
  const path = "/regions/0/gameplay";
  const parent = { sourceKey: "Overworld:West/Outer" };
  expect(decodeRegionGameplay({ ...guide, regionType: enumValue(0, "MinorSubregion"), parentMajorRegion: parent }, reference, path))
    .toMatchObject({ value: { parentMajorRegion: parent, ...guide }, issues: [] });
  const missing = { unavailable: "No unique key.", sourceFieldPath: "GameDatabase.RegionTemplates[\"Outer\"].parentMajorRegion" };
  expect(decodeRegionGameplay({ ...guide, regionType: enumValue(3, "3"), parentMajorRegion: missing }, reference, path).issues.map((row) => row.path))
    .toEqual([`${path}/regionType`, `${path}/parentMajorRegion`]);
});

test("decodes race stats, missing lists and legacy absence without fabricating growth", () => {
  const start = { startingSceneId: 47, startingPositionId: 5, availableClasses: [] };
  const legacy = decodeRaceGameplay(start, reference, "/tables/races/0/gameplay", false);
  expect(legacy).not.toHaveProperty("stats");
  const ordinary = { sourceIndex: 2, statId: 0, amount: 5, isPercent: true };
  const custom = { sourceIndex: 0, statId: 0, overrideMinValue: false, minValue: 1, overrideMaxValue: true, maxValue: 100, overrideStartPercentage: true, startPercentage: 50, addedValue: 0, valuePerLevel: 10, isPercent: false, chance: 100 };
  const empty = { unavailable: "null list", sourceFieldPath: "GameDatabase.Races[2].CustomStats" };
  const capture = { ...start, stats: [ordinary], customStats: empty, useStatListTemplate: true, statListTemplate: { nativeId: -1, name: null, fileName: "DwarfStats", sourceFieldPath: "GameDatabase.Races[2].StatListTemplate", customStats: [custom] } };
  const decoded = decodeRaceGameplay(capture, reference, "/tables/races/0/gameplay", true);
  expect(decoded).toEqual(capture);
  expect(decoded).toHaveProperty("stats.0", ordinary);
  expect(() => decodeRaceGameplay({ ...capture, statListTemplate: { ...capture.statListTemplate, customStats: [{ ...custom, chance: "100" }] } }, reference, "/tables/races/0/gameplay", true)).toThrow();
});

test("reports every renamed field of every kind with its record, and accepts the fields that the catalog ignores", () => {
  const row = (nativeId: number, name: string, gameplay: unknown) => ({ nativeId, name, gameplay });
  const canonical = (rows: Record<string, unknown[]>) => ({ schemaVersion: "compendium.canonical.v7", items: [], npcs: [], quests: [], lootTables: [], scenes: [], resources: [], stats: [], properties: [], ...rows }) as unknown as Canonical;
  const validate = (rows: Record<string, unknown[]>) => validateSupportedSemantics(canonical(rows), { tasks: [] } as unknown as Relationships, { tables: {} } as unknown as Support, reference);
  const { objectives, ...quest } = questGameplay();
  const { isMerchant, ...npc } = npcGameplay();
  const weapon = { available: true, nativeId: -1, label: "Axe", sourceName: null, sourceAsset: null };

  expect(validate({ npcs: [row(7, "Edda", { ...npcGameplay({ isMerchant: true }), isTargetable: true })] }).get("npcs:7")?.isMerchant).toBe(true);
  expect(() => validate({
    quests: [row(1, "First", { ...quest, goals: objectives }), row(2, "Second", { ...quest, goals: objectives }), row(3, "Third", questGameplay())],
    npcs: [row(7, "Edda", { ...npc, sells: isMerchant })],
    items: [row(5, "Axe", itemGameplay({ weaponType: weapon, sellPrice: "5" }))],
  })).toThrow([
    "items: the field weaponType.label is unknown in 1 of 1 records, for example in items:5 (Axe).",
    "items: the field weaponType.name is missing in 1 of 1 records, for example in items:5 (Axe).",
    "items: the field sellPrice has an unexpected value in 1 of 1 records, for example in items:5 (Axe).",
    "quests: the field goals is unknown in 2 of 3 records, for example in quests:1 (First).",
    "quests: the field objectives is missing in 2 of 3 records, for example in quests:1 (First).",
    "npcs: the field sells is unknown in 1 of 1 records, for example in npcs:7 (Edda).",
    "npcs: the field isMerchant is missing in 1 of 1 records, for example in npcs:7 (Edda).",
  ].join("\n"));
});
