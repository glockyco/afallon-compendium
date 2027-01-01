import { Type, type Static, type TObject, type TOptional, type TProperties, type TSchema, type TUnknown } from "typebox";
import { Check } from "typebox/value";
import { accepts, decodeContract, GearSourceAssetSchema, RegionGameplaySchema as RegionCaptureSchema, schemaRegistry, type Canonical, type Relationships, type Support } from "@afallon/contracts";
import { entityKey, regionEntityKey, type ArtifactReference } from "@afallon/contracts/catalog";
import { record } from "./context";

const integer = Type.Integer();
const number = Type.Number();
const boolean = Type.Boolean();
const text = Type.String();
const nullableText = Type.Union([text, Type.Null()]);
const nullableInteger = Type.Union([integer, Type.Null()]);
const optional = <T extends TSchema>(schema: T) => Type.Optional(schema);
// The probes write every field of a gameplay record, also when the game has no value for it. A missing or unknown field
// therefore means that the game or a probe changed, and the catalog must not read it as null, false or an empty list.
const strict = <T extends TProperties>(properties: T): TObject<T> => Type.Object(properties, { additionalProperties: false });
/** Fields that the probes write and the catalog deliberately does not read. */
const ignored = <K extends string>(...keys: K[]) => Object.fromEntries(keys.map((key) => [key, Type.Optional(Type.Unknown())])) as Record<K, TOptional<TUnknown>>;

const valueEnum = strict({ value: integer, name: text });
// A reference to a record of the game. Without a record, only the older text field can name a source.
const recordReference = Type.Union([strict({ available: Type.Literal(false) }), strict({ available: Type.Literal(true), nativeId: integer, name: text })]);
const sourcedReference = Type.Union([strict({ available: Type.Literal(false), sourceName: nullableText }), strict({ available: Type.Literal(true), nativeId: integer, name: text, sourceName: nullableText })]);
const itemTypeReference = Type.Union([strict({ available: Type.Literal(false), sourceName: nullableText }), strict({ available: Type.Literal(true), nativeId: integer, name: text, sourceName: nullableText, ...ignored("canBeEquipped") })]);
export const GearReferenceSchema = Type.Union([
  strict({ available: Type.Literal(false), sourceName: nullableText, sourceAsset: Type.Null() }),
  strict({ available: Type.Literal(true), nativeId: integer, name: nullableText, sourceName: nullableText, sourceAsset: Type.Union([Type.Null(), strict(GearSourceAssetSchema.properties)]) }),
]);
const stat = strict({ sourceIndex: integer, statId: integer, amount: number, isPercent: boolean });
const nonEmptyText = Type.String({ minLength: 1, pattern: "\\S" });
const position = Type.Integer({ minimum: 0 });
const itemAbilityReference = strict({ sourceIndex: position, abilityId: position, rankIndex: position, ...ignored("keyType", "key", "actionKeyName") });
const phaseAbilityReference = strict({ behaviorIndex: position, potentialIndex: position, sourceIndex: position, abilityId: position, rankIndex: position });
const itemNativeTooltip = strict({
  generator: Type.Literal("ConsumableTooltip.Build(RPGItem, false)"), includeHint: Type.Literal(false),
  succeeded: Type.Literal(true), text: Type.Union([nonEmptyText, Type.Null()]), error: Type.Null(),
});
const generatedAbilityRank = strict({
  rankIndex: position, generator: Type.Literal("AbilityTooltipGenerator.Generate(null, RPGAbility, RPGAbilityRankData)"),
  succeeded: Type.Literal(true), text: nonEmptyText, error: Type.Null(),
});
const reward = strict({ sourceIndex: integer, rewardType: valueEnum, itemId: integer, currencyId: integer, treePointId: integer, factionId: integer, weaponTemplateId: integer, count: number, experience: number });
const MovementSchema = Type.Union([
  Type.Null(),
  strict({ kind: Type.Literal("roaming"), roamDistance: number, roamAroundSpawner: boolean, usePOIs: boolean, poiPathName: nullableText, poiRoamRadius: number }),
  strict({ kind: Type.Literal("patrol"), patrolPathName: nullableText, patrolPathNames: Type.Array(text), randomPath: boolean, pauseAtFirstPointSeconds: number, pauseAtLastPointSeconds: number, pauseAtPointSeconds: number }),
]);
const BehaviorSchema = strict({ behaviorIndex: integer, chance: number, name: text, defaultStateType: nullableText, defaultStateTemplateType: nullableText, movement: MovementSchema });
const AdventurerSpecializationSchema = Type.Union([
  strict({ available: Type.Literal(false) }),
  strict({ available: Type.Literal(true), classId: integer, role: valueEnum, preferredTreeId: integer, behaviorName: nullableText, priorityAbilities: Type.Array(integer), blockedAbilities: Type.Array(integer), blockedBonuses: Type.Array(integer), allowedForms: Type.Array(integer) }),
]);
const AdventurerSchema = strict({ authored: boolean, classId: integer, preferredTreeId: integer, keepPhaseAbilities: boolean, raceId: integer, specialization: AdventurerSpecializationSchema, aiLogicTemplateKey: nullableText });
const Vector3Schema = strict({ x: number, y: number, z: number });
// The waypoints don't give a flight time. The game smooths the path at runtime, and the raw points miss its duration.
const FlightNetworkSchema = Type.Union([
  strict({ available: Type.Literal(false), reason: text }),
  strict({
    available: Type.Literal(true), networkId: text, sceneName: text, mapWorldBounds: strict({ x: number, y: number, width: number, height: number }), minimumFlyoverHeight: number, currencyId: nullableInteger,
    stops: Type.Array(strict({ id: text, name: text, landingPosition: Vector3Schema, landingYaw: number, knownInitially: boolean })),
    routes: Type.Array(strict({ from: text, to: text, bidirectional: boolean, fare: number, speed: number, departureCruiseWaypoint: integer, arrivalCruiseWaypoint: integer, waypoints: Type.Array(Vector3Schema) })),
  }),
]);

const gameActionTargets = strict({
  abilityId: integer, bonusId: integer, recipeId: integer, resourceId: integer, effectId: integer, npcId: integer, factionId: integer, itemId: integer, currencyId: integer,
  pointId: integer, talentTreeId: integer, skillId: integer, weaponTemplateId: integer, questId: integer, dialogueId: integer, gameSceneId: integer, lootTableId: integer,
});
const visualEffect = Type.Union([Type.Null(), strict({
  name: nullableText,
  prefabs: Type.Array(strict({
    key: text, loaded: boolean, prefabAvailable: boolean,
    chests: Type.Array(strict({ name: text, maxDrops: integer, rows: Type.Array(strict({
      sourceIndex: integer, itemId: integer, min: integer, max: integer, chance: number,
    })) })),
  })),
})]);
const actionRequirements = Type.Array(strict({
  checkCount: boolean, requiredCount: integer, checks: Type.Array(strict({
    type: text, rule: text, classId: integer, level: number, levelMax: number, comparison: text,
  })),
}));
// The list that ItemTooltip.GetRecipeRankUpID reads: the template's actions when the flag is set and the template exists,
// otherwise the item's own actions.
export const ItemGameActionsSchema = strict({
  useTemplateFlag: boolean, template: Type.Union([strict({ nativeId: integer, internalName: nullableText, fileName: nullableText }), Type.Null()]), available: boolean,
  actions: Type.Array(Type.Union([
    strict({ sourceIndex: integer, unavailable: text }),
    strict({ sourceIndex: integer, type: valueEnum, chance: number, alterAction: text, requirements: actionRequirements, visualEffect, nodeAction: valueEnum, progressionType: valueEnum, teleportType: valueEnum, amount: integer, targets: gameActionTargets }),
  ])),
});

export const ItemGameplaySchema = strict({
  itemType: itemTypeReference, armorSlot: GearReferenceSchema, weaponType: GearReferenceSchema, armorType: sourcedReference, weaponSlot: sourcedReference, rarity: sourcedReference,
  questDropOnly: boolean, attackSpeed: number, minDamage: number, maxDamage: number, weaponDamageType: recordReference, attackMode: text, physicalLabel: text, autoAttackAbilityId: integer,
  sellPrice: number, convertToCurrencyId: integer, sellCurrencyId: integer, buyPrice: number, buyCurrencyId: integer, stackLimit: integer,
  isCorruptionToken: boolean, enchantmentId: integer, randomStatsMax: integer, stats: Type.Array(stat),
  randomStats: Type.Array(strict({ sourceIndex: integer, statId: integer, minValue: number, maxValue: number, isPercent: boolean, isInt: boolean, chance: number })), sockets: Type.Array(strict({ sourceIndex: integer, socketType: nullableText, gemSocketType: GearReferenceSchema })),
  gemData: Type.Union([Type.Null(), strict({ socketType: nullableText, gemSocketType: GearReferenceSchema, stats: Type.Array(stat), ...ignored("statsAvailable") })]),
  actionAbilities: Type.Array(itemAbilityReference), gameActions: ItemGameActionsSchema, nativeUseTooltip: itemNativeTooltip,
  requirementsGroupCount: integer, useRequirementsTemplate: boolean, requirementsTemplateId: nullableInteger,
  ...ignored("statsAvailable", "randomStatsAvailable", "socketsAvailable", "gemDataAvailable", "actionAbilitiesAvailable", "requirementsAvailable",
    "dropInWorld", "durationInWorld", "worldInteractableLayer", "isEnchantmentConsumed", "modelName", "weaponModelKey", "itemWorldModelKey", "buildingPrefabKey"),
});
export type ItemGameplay = Static<typeof ItemGameplaySchema>;

export const NpcGameplaySchema = strict({
  npcType: valueEnum, creatureType: valueEnum, npcFamily: recordReference, factionId: integer, speciesId: integer,
  hunterTamable: boolean, hunterBeastRole: valueEnum, equipmentAppearanceSelections: nullableText, adventurer: AdventurerSchema, inviteEffectId: integer,
  isAuctioneer: boolean, isBanker: boolean, isFlightMaster: boolean, flightNetworkResourcePath: nullableText, flightStopId: nullableText, flightInteractionDistance: number, flightNetwork: FlightNetworkSchema,
  minLevel: integer, maxLevel: integer, aiPhases: Type.Array(strict({ phaseIndex: integer, name: nullableText, requirement: nullableText, abilityRefs: Type.Array(phaseAbilityReference), behaviors: Type.Array(BehaviorSchema) })),
  guideStats: Type.Array(strict({ statId: integer, value: number, perLevel: number, isPercent: boolean, minValue: Type.Union([number, Type.Null()]), maxValue: Type.Union([number, Type.Null()]), startPercentage: Type.Union([number, Type.Null()]) })),
  isScalingWithPlayer: boolean, minExperience: number, maxExperience: number, lowerLevelExperienceModifier: number, higherLevelExperienceModifier: number, experienceBonusPerLevel: number, minRespawn: number, maxRespawn: number,
  isCombatEnabled: boolean, isDummyTarget: boolean, isMerchant: boolean, isQuestGiver: boolean, linkedNpcId: nullableInteger, hasLinkedNpc: boolean,
  hasLootSpecialization: boolean, lootSpecializationArmorType: recordReference, lootSpecializationWeaponType: recordReference, lootSpecializationWeaponType2: recordReference, lootSpecializationWeaponType3: recordReference, lootSpecializationStatId: integer,
  useAggroRange: boolean, aggroRange: number, immuneToStun: boolean, immuneToSlow: boolean,
  startItems: Type.Array(strict({ sourceIndex: integer, itemId: integer, count: number, equipped: boolean })),
  // The relationship evidence holds the loot tables, merchant tables and quests of an NPC.
  ...ignored("lootTablesAvailable", "lootTables", "merchantTableId", "merchantTablesAvailable", "merchantTables", "givenQuestsAvailable", "givenQuests", "completedQuestsAvailable", "completedQuests",
    "startItemsAvailable", "requirementsNote", "dialogueId", "isDialogue", "isInspectable", "isTradable", "corpseDespawnTime", "isMovementEnabled", "isCollisionEnabled", "isTargetable", "isNameplateEnabled",
    "isPlayerInteractable", "resetPhaseAfterCombat", "instantlyHealAfterCombat"),
});
export type NpcGameplay = Static<typeof NpcGameplaySchema>;

export const QuestGameplaySchema = strict({
  questChainOrder: integer, repeatable: boolean, canBeTurnedInWithoutNpc: boolean,
  itemsGiven: Type.Array(strict({ sourceIndex: integer, itemId: integer, count: number })),
  objectives: Type.Array(strict({ sourceIndex: integer, objectiveType: valueEnum, taskId: integer, timeLimit: number })),
  rewardsGiven: Type.Array(reward), rewardsToPick: Type.Array(reward), requirementsGroupCount: integer, useRequirementsTemplate: boolean, requirementsTemplateId: nullableInteger,
  ...ignored("questItemsGivenAvailable", "objectivesAvailable", "rewardsGivenAvailable", "rewardsToPickAvailable", "requirementsAvailable"),
});
export type QuestGameplay = Static<typeof QuestGameplaySchema>;

export const QuestLocalizationSchema = Type.Object({ questChainName: nullableText, objectiveText: nullableText, completedDescription: nullableText });
export function decodeQuestLocalization(value: unknown, reference: ArtifactReference, path: string) {
  const decoded = decode(QuestLocalizationSchema, value, reference, path);
  const clean = (text: string | null) => text?.trim() || null;
  return { questChainName: clean(decoded.questChainName), objectiveText: clean(decoded.objectiveText), completedDescription: clean(decoded.completedDescription) };
}
/** A requirement group in a condition payload, as the conditions collector projects it; a null native group is null. */
export interface RequirementGroupPayload {
  checkCount?: boolean; requiredCount?: number;
  requirements: readonly ({ requirementType?: string; conditionRule?: string; value?: { name: string }; amount1?: number } | null)[];
}
export function questMinimumLevel(groups: readonly (RequirementGroupPayload | null)[]): number | null {
  let minimum: number | null = null;
  for (const group of groups) {
    if (group === null) continue;
    const requirements = group.requirements.filter((row) => row !== null);
    if (group.checkCount && group.requiredCount !== requirements.length || requirements.some((row) => row!.conditionRule === "Optional")) continue;
    for (const row of requirements) {
      if (row?.requirementType !== "Level" || row.conditionRule !== "Mandatory" || typeof row.amount1 !== "number") continue;
      const threshold = row.value?.name === "EqualOrAbove" ? row.amount1 : row.value?.name === "Above" ? row.amount1 + 1 : null;
      if (threshold !== null) minimum = Math.max(minimum ?? threshold, threshold);
    }
  }
  return minimum;
}

export const LootTableGameplaySchema = strict({
  entries: Type.Array(strict({ sourceIndex: integer, itemId: integer, min: integer, max: integer, dropRate: number })),
  limitDroppedItems: boolean, maxDroppedItems: integer, hasMinimumDrops: boolean, minDroppedItems: integer, levelBandGear: boolean, includeWorldLoot: boolean, worldLootShare: number, bonusDropChance: number,
  worldLootStats: Type.Union([Type.Null(), Type.Array(integer)]), worldLootArmorType: recordReference,
  requirementsGroupCount: integer, useRequirementsTemplate: boolean, requirementsTemplateId: nullableInteger,
  ...ignored("entriesAvailable", "requirementsAvailable", "probabilitySemantics"),
});

export const SceneGameplaySchema = strict({
  startPositionId: integer, includedInAdventureGuide: boolean, dungeonLevelMin: integer, dungeonLevelMax: integer, zoneScalingMinLevel: integer, zoneScalingMaxLevel: integer, defaultRegionName: nullableText,
  adventureGuideBosses: Type.Array(strict({ sourceIndex: integer, npcId: integer })),
  ...ignored("mapBounds", "mapSize", "isProceduralScene", "spawnPointName", "alwaysSpawnAtPoint", "defaultRegionAvailable", "adventureGuideBossesAvailable", "regionsAvailable", "regions"),
});
export type SceneGameplay = Static<typeof SceneGameplaySchema>;

// Build 27015156 has no resource records, so this schema follows the probe alone.
export const ResourceGameplaySchema = strict({
  learnedByDefault: boolean, skillRequiredId: integer,
  ranks: Type.Array(strict({ sourceIndex: integer, unlockCost: number, lootTableId: integer, skillLevelRequired: integer, experience: number, distanceMax: number, gatherTime: number, respawnTime: number, ...ignored("showedInEditor") })),
  ...ignored("ranksAvailable"),
});

export const StatGameplaySchema = strict({ isPercentStat: boolean, isVitalityStat: boolean, baseValue: number, procCooldown: number });

export const RegionGameplaySchema = strict(RegionCaptureSchema.properties);
export type RegionGameplay = Static<typeof RegionGameplaySchema>;

// A property's price, type and currency come from its sign in the world.
export const PropertyGameplaySchema = strict({ income: number });
export type PropertyGameplay = Static<typeof PropertyGameplaySchema>;

export const TaskGameplaySchema = strict({
  taskType: text, taskTypeValue: integer, sceneName: nullableText, abilityToLearnID: integer, npcToKillID: integer, npcToKillName: nullableText,
  NPCFamily: Type.Union([strict({ name: text, ...ignored("nativeId", "internalName", "fileName", "description", "nativeType", "text") }), Type.Null()]),
  itemToGetID: integer, itemToGetName: nullableText, keepItems: boolean, classRequiredID: integer, skillRequiredID: integer, skillRequiredName: nullableText, itemToUseID: integer, itemToUseName: nullableText,
  npcToTalkToID: integer, npcToTalkToName: nullableText, weaponTemplateRequiredID: integer, taskValue: number,
  ...ignored("nativeId", "dictionaryKey", "name", "internalName", "fileName", "description", "legacyName", "legacyFileName", "legacyDisplayName", "legacyDescription", "sourceFieldPath"),
});
export type TaskGameplay = Static<typeof TaskGameplaySchema>;

export const RecipeGameplaySchema = strict({
  learnedByDefault: boolean, craftingSkillId: integer, craftingStationId: integer,
  ranks: Type.Array(strict({ rankIndex: integer, unlockCost: number, experience: number, craftTime: number, craftedItems: Type.Array(strict({ sourceIndex: integer, itemId: integer, count: number, chance: number })), components: Type.Array(strict({ sourceIndex: integer, itemId: integer, count: number })) })),
});
export type RecipeGameplay = Static<typeof RecipeGameplaySchema>;

export const CraftingStationGameplaySchema = strict({ maxDistance: number, craftSkillIds: Type.Array(integer) });
export type CraftingStationGameplay = Static<typeof CraftingStationGameplaySchema>;

export const GearSetGameplaySchema = strict({
  itemsInSet: Type.Array(strict({ sourceIndex: integer, itemId: integer })),
  gearSetTiers: Type.Array(strict({ tierIndex: integer, equippedAmount: integer, stats: Type.Array(stat) })),
});
export type GearSetGameplay = Static<typeof GearSetGameplaySchema>;

// progression.ts decodes the other fields of an ability.
export const AbilityGameplaySchema = strict({ ranks: Type.Array(generatedAbilityRank, { minItems: 1 }), ...ignored("abilityType", "learnedByDefault", "requiresRangedWeapon", "rankMechanics") });
export type AbilityGameplay = Static<typeof AbilityGameplaySchema>;

/** The fields that relations and scene arrivals read for a record of any kind. */
export type SupportedGameplay = Partial<Pick<NpcGameplay, "isMerchant" | "isQuestGiver"> & Pick<SceneGameplay, "startPositionId">>;

export interface GameplayCoverageIssue { path: string; detail: string }
export interface DecodedGameplay<T> { value: T; issues: GameplayCoverageIssue[] }
export interface DecodedReference { nativeId: number | null; label: string }
export interface DecodedPrice { amount: number; currencyId: number | null }

// The values of the native NPC_TYPE enum in order. An NPC's rank compares by this order.
export const NPC_TYPES = ["MOB", "ELITE", "RARE", "BOSS", "MERCHANT", "BANK", "QUEST_GIVER", "DIALOGUE", "COMPANION", "ADVENTURER", "QUEST_COMPANION"] as const;
export const CREATURE_TYPES = ["NONE", "BEAST", "HUMANOID", "UNDEAD", "DEMON", "DRAGONKIN", "ELEMENTAL", "GIANT", "MECHANICAL"] as const;
const taskTypes = ["enterScene", "enterRegion", "learnAbility", "learnRecipe", "killNPC", "getItem", "reachLevel", "reachSkillLevel", "useItem", "talkToNPC", "reachWeaponTemplateLevel", "killNPCFamily"] as const;
const rewardTypes = ["item", "currency", "treePoint", "Experience", "FactionPoint", "weaponTemplateEXP"] as const;
const hunterBeastRoles = ["Ravager", "Guardian", "Scout"] as const;
const adventurerRoles = ["Damage", "Tank", "Healer"] as const;

function decode<T extends TSchema>(schema: T, value: unknown, reference: ArtifactReference, path: string): Static<T> {
  return decodeContract(schema, value, { objectId: reference.sha256, target: `${reference.path}${path}` });
}
function valueEnumIssue(value: { value: number; name: string }, names: readonly string[], path: string, issues: GameplayCoverageIssue[]): void {
  if (value.value < 0 || value.value >= names.length || names[value.value] !== value.name) issues.push({ path, detail: `Unsupported enum value ${value.value} (${value.name}).` });
}
export function availableEnumName(value: { available: false } | { available: true; name: string | null }, path: string, issues: GameplayCoverageIssue[]): string | null {
  if (!value.available || !value.name) { issues.push({ path, detail: "Enum value is unavailable." }); return null; }
  return value.name;
}
export function decodedReference(nativeId: number | null | undefined, label: string): DecodedReference | null {
  if (nativeId === undefined || nativeId === null) return null;
  return nativeId < 0 ? null : { nativeId, label };
}
export function decodedPrice(amount: number | null | undefined, currencyId: number | null | undefined): DecodedPrice | null {
  if (amount === undefined || amount === null || amount === 0 && (currencyId === undefined || currencyId === null || currencyId < 0)) return null;
  return { amount, currencyId: currencyId === undefined || currencyId === null || currencyId < 0 ? null : currencyId };
}

export function decodeItemGameplay(value: unknown, reference: ArtifactReference, path: string): DecodedGameplay<ItemGameplay> {
  const decoded = decode(ItemGameplaySchema, value, reference, path), issues: GameplayCoverageIssue[] = [];
  const itemType = availableEnumName(decoded.itemType, `${path}/itemType`, issues);
  availableEnumName(decoded.rarity, `${path}/rarity`, issues);
  const equipmentFields = itemType === "WEAPON" ? ["weaponType", "weaponSlot"] as const : itemType === "ARMOR" || itemType === "Trinket" ? ["armorSlot", "armorType"] as const : [];
  for (const field of equipmentFields) availableEnumName(decoded[field], `${path}/${field}`, issues);
  if (itemType === "WEAPON" && decoded.weaponDamageType.available) availableEnumName(decoded.weaponDamageType, `${path}/weaponDamageType`, issues);
  decoded.sockets.forEach((row, index) => availableEnumName(row.gemSocketType, `${path}/sockets/${index}/gemSocketType`, issues));
  return { value: decoded, issues };
}
export function decodeNpcGameplay(value: unknown, reference: ArtifactReference, path: string): DecodedGameplay<NpcGameplay> {
  const decoded = decode(NpcGameplaySchema, value, reference, path), issues: GameplayCoverageIssue[] = [];
  valueEnumIssue(decoded.npcType, NPC_TYPES, `${path}/npcType`, issues); valueEnumIssue(decoded.creatureType, CREATURE_TYPES, `${path}/creatureType`, issues);
  valueEnumIssue(decoded.hunterBeastRole, hunterBeastRoles, `${path}/hunterBeastRole`, issues);
  if (decoded.adventurer.specialization.available) valueEnumIssue(decoded.adventurer.specialization.role, adventurerRoles, `${path}/adventurer/specialization/role`, issues);
  for (const field of ["npcFamily", "lootSpecializationArmorType", "lootSpecializationWeaponType", "lootSpecializationWeaponType2", "lootSpecializationWeaponType3"] as const) if (decoded[field].available) availableEnumName(decoded[field], `${path}/${field}`, issues);
  if (!decoded.flightNetwork.available) {
    if (decoded.isFlightMaster) issues.push({ path: `${path}/flightNetwork`, detail: decoded.flightNetwork.reason });
  } else {
    const stops = new Set(decoded.flightNetwork.stops.map((stop) => stop.id));
    if (stops.size !== decoded.flightNetwork.stops.length) issues.push({ path: `${path}/flightNetwork/stops`, detail: "Flight network contains duplicate stop IDs." });
    if (decoded.isFlightMaster && (!decoded.flightStopId || !stops.has(decoded.flightStopId))) issues.push({ path: `${path}/flightStopId`, detail: `Flight master stop ${decoded.flightStopId ?? "<empty>"} is absent from its network.` });
    decoded.flightNetwork.routes.forEach((route, index) => {
      if (!stops.has(route.from)) issues.push({ path: `${path}/flightNetwork/routes/${index}/from`, detail: `Flight route references missing stop ${route.from}.` });
      if (!stops.has(route.to)) issues.push({ path: `${path}/flightNetwork/routes/${index}/to`, detail: `Flight route references missing stop ${route.to}.` });
    });
  }
  return { value: decoded, issues };
}
export function decodeQuestGameplay(value: unknown, reference: ArtifactReference, path: string): DecodedGameplay<QuestGameplay> {
  const decoded = decode(QuestGameplaySchema, value, reference, path), issues: GameplayCoverageIssue[] = [];
  decoded.objectives.forEach((row, index) => valueEnumIssue(row.objectiveType, ["task"], `${path}/objectives/${index}/objectiveType`, issues));
  for (const field of ["rewardsGiven", "rewardsToPick"] as const) decoded[field].forEach((row, index) => valueEnumIssue(row.rewardType, rewardTypes, `${path}/${field}/${index}/rewardType`, issues));
  return { value: decoded, issues };
}
export function decodeSceneGameplay(value: unknown, reference: ArtifactReference, path: string): DecodedGameplay<SceneGameplay> { return { value: decode(SceneGameplaySchema, value, reference, path), issues: [] }; }
export function decodeRegionGameplay(value: unknown, reference: ArtifactReference, path: string): DecodedGameplay<RegionGameplay> {
  const decoded = decode(RegionGameplaySchema, value, reference, path), issues: GameplayCoverageIssue[] = [];
  valueEnumIssue(decoded.regionType, ["MinorSubregion", "MajorRegion"], `${path}/regionType`, issues);
  if (decoded.parentMajorRegion && "unavailable" in decoded.parentMajorRegion) {
    issues.push({ path: `${path}/parentMajorRegion`, detail: `${decoded.parentMajorRegion.unavailable} At ${decoded.parentMajorRegion.sourceFieldPath}.` });
  }
  return { value: decoded, issues };
}
export function decodePropertyGameplay(value: unknown, reference: ArtifactReference, path: string): DecodedGameplay<PropertyGameplay> { return { value: decode(PropertyGameplaySchema, value, reference, path), issues: [] }; }
export function decodeTaskGameplay(value: unknown, reference: ArtifactReference, path: string): DecodedGameplay<TaskGameplay> { const decoded = decode(TaskGameplaySchema, value, reference, path), issues: GameplayCoverageIssue[] = []; if (decoded.taskTypeValue < 0 || decoded.taskTypeValue >= taskTypes.length || taskTypes[decoded.taskTypeValue] !== decoded.taskType) issues.push({ path: `${path}/taskType`, detail: `Unsupported task type ${decoded.taskTypeValue} (${decoded.taskType}).` }); return { value: decoded, issues }; }
export function decodeRecipeGameplay(value: unknown, reference: ArtifactReference, path: string): DecodedGameplay<RecipeGameplay> { return { value: decode(RecipeGameplaySchema, value, reference, path), issues: [] }; }
export function decodeCraftingStationGameplay(value: unknown, reference: ArtifactReference, path: string): DecodedGameplay<CraftingStationGameplay> { return { value: decode(CraftingStationGameplaySchema, value, reference, path), issues: [] }; }
export function decodeGearSetGameplay(value: unknown, reference: ArtifactReference, path: string): DecodedGameplay<GearSetGameplay> { return { value: decode(GearSetGameplaySchema, value, reference, path), issues: [] }; }
export function decodeAbilityGameplay(value: unknown, reference: ArtifactReference, path: string): DecodedGameplay<AbilityGameplay> {
  const decoded = decode(AbilityGameplaySchema, value, reference, path);
  decoded.ranks.forEach((rank, index) => {
    if (rank.rankIndex !== index) throw new Error(`Ability rank identity ${rank.rankIndex} does not match source position ${index} at ${path}/ranks/${index}.`);
  });
  return { value: decoded, issues: [] };
}

const RequirementEnumSchema = Type.Object({ value: integer, name: text });
const RequirementEntrySchema = Type.Union([Type.Null(), Type.Object({ nativeId: integer, name: nullableText, internalName: nullableText, fileName: nullableText, description: nullableText, nativeType: text, text })]);
const RequirementObjectSchema = Type.Union([Type.Null(), Type.Object({ nativeType: text, text })]);
const TimeRequirementSchema = Type.Object({ checkYear: boolean, checkMonth: boolean, checkWeek: boolean, checkDay: boolean, checkHour: boolean, checkMinute: boolean, checkSecond: boolean, checkGlobalSpeed: boolean, year: integer, month: integer, week: integer, day: integer, hour: integer, minute: integer, second: integer, globalSpeed: number });
const RequirementSchema = Type.Object({
  sourceFieldPath: optional(text), groupIndex: optional(integer), requirementIndex: optional(integer), requirementType: optional(text), requirementTypeValue: optional(integer), conditionRule: optional(text), conditionRuleValue: optional(integer), evaluation: optional(text),
  abilityID: optional(integer), bonusID: optional(integer), recipeID: optional(integer), resourceID: optional(integer), effectID: optional(integer), NPCID: optional(integer), statID: optional(integer), factionID: optional(integer), comboID: optional(integer), raceID: optional(integer), levelsID: optional(integer), classID: optional(integer), speciesID: optional(integer), itemID: optional(integer), currencyID: optional(integer), pointID: optional(integer), talentTreeID: optional(integer), skillID: optional(integer), spellbookID: optional(integer), weaponTemplateID: optional(integer), enchantmentID: optional(integer), gearSetID: optional(integer), gameSceneID: optional(integer), questID: optional(integer), dialogueID: optional(integer),
  knowledge: optional(RequirementEnumSchema), state: optional(RequirementEnumSchema), comparison: optional(RequirementEnumSchema), value: optional(RequirementEnumSchema), ownership: optional(RequirementEnumSchema), itemCondition: optional(RequirementEnumSchema), progression: optional(RequirementEnumSchema), entity: optional(RequirementEnumSchema), pointType: optional(RequirementEnumSchema), dialogueNodeState: optional(RequirementEnumSchema), effectCondition: optional(RequirementEnumSchema), amountType: optional(RequirementEnumSchema), timeType: optional(RequirementEnumSchema), timeValue: optional(RequirementEnumSchema), effectType: optional(RequirementEnumSchema), questState: optional(RequirementEnumSchema),
  amount1: optional(number), amount2: optional(number), float1: optional(number), consume: optional(boolean), boolBalue1: optional(boolean), boolBalue2: optional(boolean), boolBalue3: optional(boolean), isPercent: optional(boolean),
  effectTag: optional(RequirementEntrySchema), factionStance: optional(RequirementEntrySchema), itemType: optional(RequirementEntrySchema), weaponType: optional(RequirementEntrySchema), weaponSlot: optional(RequirementEntrySchema), armorType: optional(RequirementEntrySchema), armorSlot: optional(RequirementEntrySchema), gender: optional(RequirementEntrySchema), NPCFamily: optional(RequirementEntrySchema), region: optional(RequirementEntrySchema), dialogueNode: optional(RequirementObjectSchema), timeRequirement1: optional(TimeRequirementSchema), timeRequirement2: optional(TimeRequirementSchema),
});
const RequirementGroupSchema = Type.Object({ nativeRequirementCount: integer, checkCount: optional(boolean), requiredCount: optional(integer), requirements: Type.Array(Type.Union([RequirementSchema, Type.Null()])) });
export const RequirementTemplateSchema = Type.Union([Type.Null(), Type.Object({ nativeId: integer, sourceName: Type.Union([text, Type.Null()]), groups: Type.Array(Type.Union([RequirementGroupSchema, Type.Null()])) })]);
export const RelationshipExtrasSchema = Type.Object({ sourceFieldPath: optional(text), dropRateSemantics: optional(text), rewardSource: optional(text), rewardIndex: optional(integer), itemIndex: optional(integer), count: optional(number), useRequirementsTemplate: optional(boolean) });

schemaRegistry.register("compendium.catalog-item-gameplay.v5", ItemGameplaySchema);
schemaRegistry.register("compendium.catalog-npc-gameplay.v2", NpcGameplaySchema);
schemaRegistry.register("compendium.catalog-quest-gameplay.v2", QuestGameplaySchema);
schemaRegistry.register("compendium.catalog-quest-localization.v2", QuestLocalizationSchema);
schemaRegistry.register("compendium.catalog-loot-table-gameplay.v1", LootTableGameplaySchema);
schemaRegistry.register("compendium.catalog-scene-gameplay.v2", SceneGameplaySchema);
schemaRegistry.register("compendium.catalog-resource-gameplay.v1", ResourceGameplaySchema);
schemaRegistry.register("compendium.catalog-stat-gameplay.v1", StatGameplaySchema);
schemaRegistry.register("compendium.catalog-region-gameplay.v3", RegionGameplaySchema);
schemaRegistry.register("compendium.catalog-property-gameplay.v2", PropertyGameplaySchema);
schemaRegistry.register("compendium.catalog-task-gameplay.v2", TaskGameplaySchema);
schemaRegistry.register("compendium.catalog-recipe-gameplay.v2", RecipeGameplaySchema);
schemaRegistry.register("compendium.catalog-crafting-station-gameplay.v2", CraftingStationGameplaySchema);
schemaRegistry.register("compendium.catalog-gear-set-gameplay.v2", GearSetGameplaySchema);
schemaRegistry.register("compendium.catalog-ability-gameplay.v2", AbilityGameplaySchema);
schemaRegistry.register("compendium.catalog-requirement-template.v1", RequirementTemplateSchema);
schemaRegistry.register("compendium.catalog-relationship-extras.v1", RelationshipExtrasSchema);

/** Names the fields of a gameplay record that its schema does not accept, without list positions, so that equal problems compare equal. */
function gameplayProblems(schema: TSchema, value: unknown, field: string): string[] {
  const fits: boolean = Check(schema, value), fields = record(value);
  if (fits) return [];
  if (Type.IsUnion(schema)) {
    // The shape that the value is meant to have is the one that it fits best.
    const shapes = schema.anyOf.filter((shape) => Type.IsObject(shape) && fields !== null).map((shape) => gameplayProblems(shape, value, field));
    if (shapes.length > 0) return shapes.reduce((best, shape) => shape.length < best.length ? shape : best);
  } else if (Type.IsArray(schema) && Array.isArray(value)) {
    return value.flatMap((row) => gameplayProblems(schema.items, row, `${field}[]`));
  } else if (Type.IsObject(schema) && fields !== null) {
    const name = (key: string) => field === "gameplay" ? key : `${field}.${key}`;
    return [
      ...Object.keys(fields).filter((key) => !Object.hasOwn(schema.properties, key)).map((key) => `the field ${name(key)} is unknown`),
      ...Object.entries(schema.properties).flatMap(([key, property]) => Object.hasOwn(fields, key) ? gameplayProblems(property, fields[key], name(key))
        : Type.IsOptional(property) ? [] : [`the field ${name(key)} is missing`]),
    ];
  }
  return [`the field ${field} has an unexpected value`];
}

/** Checks every gameplay record before the catalog reads one, so that a single run reports all fields that changed. */
export function validateSupportedSemantics(canonical: Canonical, relationships: Relationships, support: Support, relationshipReference: ArtifactReference) {
  const gameplay = new Map<string, SupportedGameplay>();
  const problems = new Map<string, { kind: string; problem: string; count: number; example: string }>(), totals = new Map<string, number>();
  const check = <T extends TSchema>(kind: string, key: string, name: string | null, schema: T, value: unknown): Static<T> | undefined => {
    totals.set(kind, (totals.get(kind) ?? 0) + 1);
    if (accepts(schema, value)) return value;
    for (const problem of new Set(gameplayProblems(schema, value, "gameplay"))) {
      const row = problems.get(`${kind}: ${problem}`) ?? { kind, problem, count: 0, example: name ? `${key} (${name})` : key };
      row.count += 1;
      problems.set(`${kind}: ${problem}`, row);
    }
  };
  const canonicalSchemas = { items: ItemGameplaySchema, quests: QuestGameplaySchema, lootTables: LootTableGameplaySchema, resources: ResourceGameplaySchema, stats: StatGameplaySchema, properties: PropertyGameplaySchema } as const;
  for (const kind of ["items", "quests", "lootTables", "resources", "stats", "properties"] as const) for (const row of canonical[kind]) check(kind, entityKey(kind, row.nativeId), row.name, canonicalSchemas[kind], row.gameplay);
  for (const row of canonical.npcs) gameplay.set(entityKey("npcs", row.nativeId), check("npcs", entityKey("npcs", row.nativeId), row.name, NpcGameplaySchema, row.gameplay) ?? {});
  for (const row of canonical.scenes) gameplay.set(entityKey("scenes", row.nativeId), check("scenes", entityKey("scenes", row.nativeId), row.name, SceneGameplaySchema, row.gameplay) ?? {});
  if (canonical.schemaVersion === "compendium.canonical.v8") for (const row of canonical.regions) check("regions", regionEntityKey(row.sourceKey), row.name, RegionGameplaySchema, row.gameplay);
  for (const row of relationships.tasks) check("tasks", entityKey("tasks", row.nativeId), row.name, TaskGameplaySchema, row);
  const supportSchemas = { abilities: AbilityGameplaySchema, recipes: RecipeGameplaySchema, craftingStations: CraftingStationGameplaySchema, gearSets: GearSetGameplaySchema } as const;
  for (const kind of ["abilities", "recipes", "craftingStations", "gearSets"] as const) for (const row of (support.tables[kind] ?? [])) {
    if (!("unavailable" in row)) check(kind, entityKey(kind, row.entry.nativeId), row.entry.name, supportSchemas[kind], row.gameplay);
  }
  if (problems.size > 0) throw new Error(["The gameplay records differ from the fields that packages/catalog/src/decoders.ts reads:",
    ...[...problems.values()].map((row) => `${row.kind}: ${row.problem} in ${row.count} of ${totals.get(row.kind)} records, for example in ${row.example}.`)].join("\n"));
  for (const [family, rows] of Object.entries(relationships)) {
    if (!Array.isArray(rows)) continue;
    for (const [index, row] of rows.entries()) {
      if (row === null || typeof row !== "object" || Array.isArray(row)) continue;
      decodeContract(RelationshipExtrasSchema, row, { objectId: relationshipReference.sha256, target: `relationships/${family}/${index}` });
      if ("requirementsTemplate" in row) decodeContract(RequirementTemplateSchema, row.requirementsTemplate, { objectId: relationshipReference.sha256, target: `relationships/${family}/${index}/requirementsTemplate` });
    }
  }
  return gameplay;
}
