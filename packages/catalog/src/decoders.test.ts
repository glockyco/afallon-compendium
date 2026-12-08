import { expect, test } from "bun:test";
import { decodeAbilityGameplay, decodeItemGameplay, decodeNpcGameplay, decodePropertyGameplay, decodeQuestGameplay, decodeRegionGameplay, decodeTaskGameplay, decodedPrice, decodedReference } from "./decoders";
import { decodeRaceGameplay } from "./progression";

const reference = { path: "objects/gameplay.json", sha256: "a".repeat(64) };
const successfulItemTooltip = { generator: "ConsumableTooltip.Build(RPGItem, false)", includeHint: false, succeeded: true, text: null, error: null } as const;
const itemGameplay = (value: Record<string, unknown>) => ({ actionAbilities: [], nativeUseTooltip: successfulItemTooltip, ...value });
const successfulAbilityRank = { rankIndex: 0, generator: "AbilityTooltipGenerator.Generate(null, RPGAbility, RPGAbilityRankData)", succeeded: true, text: "Instant\nRange: 3 m", error: null } as const;
const enumValue = (value: number, name: string) => ({ value, name });
const reward = (value: number, name: string) => ({ rewardType: enumValue(value, name), itemId: -1, currencyId: -1, treePointId: -1, factionId: -1, weaponTemplateId: -1, count: 1, experience: 0 });

test("decodes every supported canonical gameplay enum", () => {
  expect(decodeItemGameplay(itemGameplay({ itemType: { available: true, name: "WEAPON" }, armorSlot: { available: true, name: "HEAD" }, weaponType: { available: true, name: "SWORD" }, armorType: { available: true, name: "PLATE" }, weaponSlot: { available: true, name: "MAIN_HAND" }, rarity: { available: true, name: "RARE" }, sockets: [{ gemSocketType: { available: true, name: "RED" } }] }), reference, "/items/0/gameplay").issues).toEqual([]);
  expect(decodeNpcGameplay({ npcType: enumValue(3, "BOSS"), creatureType: enumValue(6, "ELEMENTAL"), npcFamily: { available: true, name: "FAMILY" }, lootSpecializationArmorType: { available: true, name: "PLATE" }, lootSpecializationWeaponType: { available: true, name: "SWORD" }, lootSpecializationWeaponType2: { available: true, name: "AXE" }, lootSpecializationWeaponType3: { available: true, name: "MACE" } }, reference, "/npcs/0/gameplay").issues).toEqual([]);
  expect(decodeQuestGameplay({ objectives: [{ objectiveType: enumValue(0, "task"), taskId: 7, timeLimit: 0 }], rewardsGiven: [reward(0, "item"), reward(1, "currency"), reward(2, "treePoint"), reward(3, "Experience"), reward(4, "FactionPoint"), reward(5, "weaponTemplateEXP")] }, reference, "/quests/0/gameplay").issues).toEqual([]);
  expect(decodePropertyGameplay({ propertyType: enumValue(0, "House") }, reference, "/properties/0/gameplay").issues).toEqual([]);
  for (const [taskTypeValue, taskType] of ["enterScene", "enterRegion", "learnAbility", "learnRecipe", "killNPC", "getItem", "reachLevel", "reachSkillLevel", "useItem", "talkToNPC", "reachWeaponTemplateLevel", "killNPCFamily"].entries()) expect(decodeTaskGameplay({ taskType, taskTypeValue }, reference, `/tasks/${taskTypeValue}/gameplay`).issues).toEqual([]);
});

test("validates adventurer roles and flight network references", () => {
  const gameplay = {
    npcType: enumValue(9, "ADVENTURER"), creatureType: enumValue(2, "HUMANOID"), hunterBeastRole: enumValue(1, "Guardian"), isFlightMaster: true, flightStopId: "camp",
    adventurer: { authored: true, classId: 1, preferredTreeId: 3, keepPhaseAbilities: true, raceId: 6, aiLogicTemplateKey: "Templates/Healer", specialization: { available: true, classId: 1, role: enumValue(2, "Healer"), preferredTreeId: 3, behaviorName: "Support", priorityAbilities: [10], blockedAbilities: [], blockedBonuses: [], allowedForms: [] } },
    flightNetwork: { available: true, networkId: "Afallon", sceneName: "Coalway outdoors", mapWorldBounds: { x: 0, y: 0, width: 100, height: 100 }, minimumFlyoverHeight: 40, currencyId: 1, stops: [{ id: "camp", name: "Camp", landingPosition: { x: 1, y: 2, z: 3 }, landingYaw: 90, knownInitially: true }], routes: [{ from: "camp", to: "missing", bidirectional: true, fare: 5, speed: 20, departureCruiseWaypoint: 0, arrivalCruiseWaypoint: 1, waypoints: [] }] },
  };
  expect(decodeNpcGameplay(gameplay, reference, "/npcs/0/gameplay").issues).toEqual([{ path: "/npcs/0/gameplay/flightNetwork/routes/0/to", detail: "Flight route references missing stop missing." }]);
  gameplay.adventurer.specialization.role = enumValue(7, "Unknown");
  expect(decodeNpcGameplay(gameplay, reference, "/npcs/0/gameplay").issues[0]).toEqual({ path: "/npcs/0/gameplay/adventurer/specialization/role", detail: "Unsupported enum value 7 (Unknown)." });
});

test("decodes projected gem data without inventing absent values", () => {
  const decoded = decodeItemGameplay(itemGameplay({ gemDataAvailable: true, gemData: { socketType: "", gemSocketType: { available: true, name: "Blue Gem" }, statsAvailable: true, stats: [{ statId: 27, amount: 8, isPercent: false }] } }), reference, "/items/0/gameplay");
  expect(decoded.value.gemData).toEqual({ socketType: "", gemSocketType: { available: true, name: "Blue Gem" }, statsAvailable: true, stats: [{ statId: 27, amount: 8, isPercent: false }] });
});

test("decodes generated tooltip text and contextual ranks", () => {
  expect(decodeAbilityGameplay({ ranks: [successfulAbilityRank] }, reference, "/abilities/0/gameplay").value.ranks[0]?.text).toBe("Instant\nRange: 3 m");
  expect(decodeItemGameplay(itemGameplay({ actionAbilities: [{ sourceIndex: 0, abilityId: 31, rankIndex: 2 }] }), reference, "/items/0/gameplay").value.actionAbilities[0]?.rankIndex).toBe(2);
  expect(decodeNpcGameplay({ aiPhases: [{ phaseIndex: 0, name: "Enraged", abilityRefs: [{ behaviorIndex: 1, potentialIndex: 0, sourceIndex: 2, abilityId: 31, rankIndex: 3 }] }] }, reference, "/npcs/0/gameplay").value.aiPhases?.[0]?.abilityRefs[0]?.rankIndex).toBe(3);
});

test("validates NPC growth and override operands while accepting an incomplete stat", () => {
  const source = { guideStats: [
    { statId: 0, value: 187.20001, perLevel: 84.240005, isPercent: false, minValue: null, maxValue: null, startPercentage: null },
    { statId: 27, value: 0, perLevel: 3.825, isPercent: false, minValue: null, maxValue: null, startPercentage: null },
    { statId: 20, value: 100, perLevel: 21.2, isPercent: false, minValue: 200, maxValue: 1000, startPercentage: 50 },
    { statId: 21, value: 44.4 },
  ] };
  const decoded = decodeNpcGameplay(source, reference, "/npcs/356/gameplay").value.guideStats!;
  expect(decoded[1]?.value).toBe(0);
  expect(decoded[3]?.perLevel).toBeUndefined();
  expect(() => decodeNpcGameplay({ guideStats: [{ statId: 0, value: 187, perLevel: "84.24" }] }, reference, "/npcs/356/gameplay")).toThrow();
  expect(() => decodeNpcGameplay({ guideStats: [{ statId: 0, value: 187, minValue: "200" }] }, reference, "/npcs/356/gameplay")).toThrow();
});

test("rejects incomplete or failed generated tooltip evidence", () => {
  expect(() => decodeAbilityGameplay({ ranks: [{ ...successfulAbilityRank, rankIndex: undefined }] }, reference, "/abilities/0/gameplay")).toThrow();
  expect(() => decodeAbilityGameplay({ ranks: [{ ...successfulAbilityRank, text: "  \n" }] }, reference, "/abilities/0/gameplay")).toThrow();
  expect(() => decodeAbilityGameplay({ ranks: [{ ...successfulAbilityRank, succeeded: false, text: null, error: "generator failed" }] }, reference, "/abilities/0/gameplay")).toThrow();
  expect(() => decodeItemGameplay(itemGameplay({ nativeUseTooltip: { ...successfulItemTooltip, succeeded: false, error: "generator failed" } }), reference, "/items/0/gameplay")).toThrow();
});

test("records unsupported and unavailable enum values as coverage issues", () => {
  expect(decodeNpcGameplay({ npcType: enumValue(99, "UNKNOWN") }, reference, "/npcs/0/gameplay").issues).toEqual([{ path: "/npcs/0/gameplay/npcType", detail: "Unsupported enum value 99 (UNKNOWN)." }]);
  expect(decodeItemGameplay(itemGameplay({ itemType: { available: false } }), reference, "/items/0/gameplay").issues).toEqual([{ path: "/items/0/gameplay/itemType", detail: "Enum value is unavailable." }]);
  expect(decodeItemGameplay(itemGameplay({ itemType: { available: true, name: "Trinket" }, rarity: { available: true, name: "Rare" }, armorSlot: { available: true, name: "Trinket" }, armorType: { available: true, name: "JEWELRY" }, weaponType: { available: false }, weaponSlot: { available: false } }), reference, "/items/1/gameplay").issues).toEqual([]);
});

test("turns negative reference sentinels into absent facts", () => {
  expect(decodedReference(-1, "Unknown ability")).toBeNull();
  expect(decodedPrice(0, -1)).toBeNull();
  expect(decodedReference(12, "Known ability")).toEqual({ nativeId: 12, label: "Known ability" });
});

test("decodes gear references independently of equal labels and unavailable native IDs", () => {
  const sourceAsset = (source: string, key: string) => ({ available: true, nativeId: -1, name: "Shared", sourceAsset: { source, key } });
  const weapon = sourceAsset("RPGBWeaponType.entryFileName", "BOW_WEAPON_TYPE");
  const slot = sourceAsset("GameDatabase.ArmorSlots", "ring-two");
  const socket = sourceAsset("GameDatabase.GemSocketTypes", "white-socket");
  const gem = sourceAsset("GameDatabase.GemSocketTypes", "white-other");
  const source = { weaponType: weapon, armorSlot: slot, sockets: [{ sourceIndex: 0, gemSocketType: socket }], gemData: { gemSocketType: gem } };
  expect(decodeItemGameplay(itemGameplay(source), reference, "/items/0/gameplay").value).toMatchObject(source);
  const legacy = { available: true, nativeId: -1, name: "Shared" };
  expect(decodeItemGameplay(itemGameplay({ weaponType: legacy }), reference, "/items/0/gameplay").value.weaponType?.sourceAsset).toBeUndefined();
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
