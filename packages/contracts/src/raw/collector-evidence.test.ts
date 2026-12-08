import { expect, test } from "bun:test";
import { decodeContract } from "../decode";
import { Assert } from "typebox/value";
import { ArtworkSchema, CanonicalSchema, CanonicalV7Schema, SupportSchema, WorldSourcesSchema, WorldSourcesV11Schema, validateCanonicalIdentityAndCounts } from "./index";

const context = { objectId: "fixture", target: "collector" };
const totals = { items: 1, npcs: 0, quests: 0, lootTables: 0, scenes: 0, resources: 0, stats: 0, regions: 2, properties: 0, worldPositions: 0 };
const base = { name: "West", internalName: null, description: null, localization: {}, icon: {} };
const region = (sourceKey: string, parentMajorRegion: { sourceKey: string } | null) => ({
  ...base, sourceKey, nativeId: null, sourceFieldPath: `GameDatabase.RegionTemplates[${JSON.stringify(sourceKey)}]`,
  gameplay: { regionType: parentMajorRegion ? { value: 0, name: "MinorSubregion" } : { value: 1, name: "MajorRegion" },
    parentMajorRegion, levelRangeMin: 5, levelRangeMax: 10, includedInAdventureGuide: true, adventureGuideDescription: "Lore" },
});
const item = { ...base, sourceKey: 3, nativeId: 3, gameplay: {} };
const canonical = {
  schemaVersion: "compendium.canonical.v8", databaseAvailable: true, localization: { apiAvailable: true, language: "en", loadedEntryCount: 0 },
  sourceTotals: { ...totals, regions: 3 }, exportedTotals: totals, guideCoverage: { regionsObserved: 3, regionsExported: 2, regionsNull: 1 },
  items: [item], npcs: [], quests: [], lootTables: [], scenes: [], resources: [], stats: [], properties: [], worldPositions: [], ownerActions: [], petEffects: [],
  regions: [region("West/Outer", null), region("West:Outer", { sourceKey: "West/Outer" })],
};

test("admits distinct region keys with duplicate names and nullable runtime identity", () => {
  const decoded = decodeContract(CanonicalSchema, canonical, context);
  expect(decoded.regions.map(({ sourceKey, nativeId, name }) => [sourceKey, nativeId, name])).toEqual([["West/Outer", null, "West"], ["West:Outer", null, "West"]]);
  validateCanonicalIdentityAndCounts(decoded);
  expect(() => validateCanonicalIdentityAndCounts({ ...decoded, regions: [decoded.regions[0]!, decoded.regions[0]!] })).toThrow("Canonical regions identities or counts do not reconcile.");
  expect(() => validateCanonicalIdentityAndCounts({ ...decoded, sourceTotals: totals })).toThrow("Canonical regions identities or counts do not reconcile.");
  expect(() => validateCanonicalIdentityAndCounts({ ...decoded, items: [{ ...decoded.items[0]!, sourceKey: 4 }] })).toThrow("Canonical items identities or counts do not reconcile.");
  expect(() => decodeContract(CanonicalSchema, { ...canonical, regions: [region(" ", null)] }, context)).toThrow();
  const older = decodeContract(CanonicalV7Schema, { ...canonical, schemaVersion: "compendium.canonical.v7", regions: [], exportedTotals: { ...totals, regions: 0 }, guideCoverage: { regionsObserved: 3, regionsExported: 0, regionsOmittedReason: "integer IDs unavailable" } }, context);
  validateCanonicalIdentityAndCounts(older);
  expect(older.regions).toEqual([]);
});

test("validates typed gear source keys without requiring them in older gameplay", () => {
  const gameplay = { weaponType: { available: true, nativeId: -1, sourceAsset: { source: "RPGBWeaponType.entryFileName", key: "BOW_WEAPON_TYPE" } },
    armorSlot: { available: true, nativeId: -1, sourceAsset: { source: "GameDatabase.ArmorSlots", key: "RING 2" } },
    sockets: [{ gemSocketType: { available: true, nativeId: -1, sourceAsset: { source: "GameDatabase.GemSocketTypes", key: "Yellow Gem" } } }],
    gemData: { gemSocketType: { available: true, nativeId: -1, sourceAsset: null } } };
  const decode = (value: unknown) => decodeContract(CanonicalSchema, { ...canonical, items: [{ ...item, gameplay: value }] }, context).items[0]!.gameplay;
  expect(decode(gameplay)).toMatchObject({
    weaponType: { sourceAsset: { source: "RPGBWeaponType.entryFileName", key: "BOW_WEAPON_TYPE" } },
    armorSlot: { sourceAsset: { source: "GameDatabase.ArmorSlots", key: "RING 2" } },
    sockets: [{ gemSocketType: { sourceAsset: { source: "GameDatabase.GemSocketTypes", key: "Yellow Gem" } } }],
    gemData: { gemSocketType: { sourceAsset: null } },
  });
  expect(decode({ weaponType: { available: true, nativeId: -1 } }).weaponType?.sourceAsset).toBeUndefined();
  expect(() => decode({ weaponType: { available: true, nativeId: -1, sourceAsset: { source: "nativeId", key: "-1" } } })).toThrow();
});

test("keys both region sprite roles and keeps no-sprite evidence", () => {
  const sprite = { family: "regions", nativeId: null, sourceKey: "West/Outer", role: "icon", sourceName: "", sourceFieldPath: "GameDatabase.RegionTemplates[\"West/Outer\"].entryIcon", status: "missing", reason: "No sprite", image: null };
  const decode = (record: unknown) => decodeContract(ArtworkSchema, {
    schemaVersion: "compendium.artwork.v2", frame: 1, totals: { extracted: 0, missing: 1, unsupported: 0, families: { regions: 1 } }, records: [record],
  }, context).records[0];
  expect(decode(sprite)).toMatchObject({ nativeId: null, sourceKey: "West/Outer", image: null });
  expect(decode({ ...sprite, role: "artwork", sourceKey: "West:Outer" })).toMatchObject({ role: "artwork", sourceKey: "West:Outer" });
  expect(() => decode({ ...sprite, sourceKey: null, nativeId: -1 })).toThrow();
  expect(decode({ ...sprite, family: "items", nativeId: 4, sourceKey: null })).toMatchObject({ nativeId: 4, sourceKey: null });
});

test("world evidence distinguishes a captured unresolved key from the old absence", () => {
  const source = { componentInstanceId: 2, gameObjectInstanceId: 3, sourceScene: null,
    source: { componentIndex: 0, observationIndex: 0, componentType: "Region", hierarchyPath: null, hierarchyNodes: [] },
    sourceIdentity: { status: "unresolved", provenStable: false, hierarchyPathCandidate: null, saverIdentifierCandidate: null, addressableAssetGuidCandidate: null },
    position: { x: 0, y: 0, z: 0 }, activeSelf: true, activeInHierarchy: true, enabled: true };
  const row = { source, disposition: "extracted", regionShape: { value: 0, name: "Cube" }, regionTemplate: null, regionTemplateProjection: null, captureBoundsValidated: false };
  const current = WorldSourcesSchema.properties.regions.items, legacy = WorldSourcesV11Schema.properties.regions.items;
  Assert(legacy, row);
  const keyed = { ...row, regionTemplateKey: null };
  Assert(current, keyed);
  expect(keyed).toMatchObject({ regionTemplateKey: null, regionTemplate: null });
  expect(() => Assert(current, row)).toThrow();
  expect(() => Assert(current, { ...row, regionTemplateKey: 1 })).toThrow();
});

test("support v6 preserves absent templates, empty lists and authored custom stat values", () => {
  const unavailable = { unavailable: "null list", sourceFieldPath: "GameDatabase.Races[2].CustomStats" };
  const custom = { sourceIndex: 1, statId: 0, overrideMinValue: true, minValue: 1, overrideMaxValue: false, maxValue: 0, overrideStartPercentage: true, startPercentage: 50, addedValue: 5, valuePerLevel: 10, isPercent: false, chance: 100 };
  const race = { sourceKey: 2, entry: { nativeId: 2, name: "Dwarf", internalName: "Dwarf" }, gameplay: { stats: [], customStats: unavailable, useStatListTemplate: false, statListTemplate: null } };
  const slot = { sourceKey: "RING 2", sourceFieldPath: "GameDatabase.ArmorSlots[\"RING 2\"]", entry: { nativeId: -1, name: "Ring", internalName: "Ring" }, gameplay: { itemSlotKey: "RING 2", itemCategoryKey: "RING" } };
  const source = { schemaVersion: "compendium.support.v6", language: "en", requirementIssues: [], sourceTotals: { races: 1 },
    heroicTierSettings: { unavailable: "No settings", sourceFieldPath: "HeroicTierSettings.Get()" }, healthStatId: 0, tables: { races: [race] },
    gearAssets: { armorSlots: [slot], gemSocketTypes: [{ sourceKey: "White Gem", sourceFieldPath: "GameDatabase.GemSocketTypes[\"White Gem\"]", unavailable: "null record" }] } };
  expect(decodeContract(SupportSchema, source, context)).toMatchObject({ tables: { races: [race] }, gearAssets: source.gearAssets });
  const gameplay = { ...race.gameplay, customStats: [custom], useStatListTemplate: true, statListTemplate: { nativeId: -1, name: "Base stats", fileName: "BaseStats", sourceFieldPath: "GameDatabase.Races[2].StatListTemplate", customStats: [custom] } };
  expect(decodeContract(SupportSchema, { ...source, tables: { races: [{ ...race, gameplay }] } }, context).tables.races[0]).toMatchObject({ gameplay });
  expect(() => decodeContract(SupportSchema, { ...source, tables: { races: [{ ...race, gameplay: { ...race.gameplay, useStatListTemplate: undefined } }] } }, context)).toThrow();
});
