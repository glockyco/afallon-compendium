/** Complete gameplay records as the probes write them. A test passes only the fields that matter to it. */
const none = { available: false };
const sourced = { available: false, sourceName: "" };
const gear = { available: false, sourceName: null, sourceAsset: null };
const enumValue = (value: number, name: string) => ({ value, name });

export const itemTypeValue = (name: string) => ({ available: true, nativeId: 1, name, sourceName: name, canBeEquipped: true });
export const sourcedValue = (name: string) => ({ available: true, nativeId: 1, name, sourceName: name });
export const gearValue = (name: string) => ({ available: true, nativeId: -1, name, sourceName: null, sourceAsset: null });

export const itemGameplay = (value: Record<string, unknown> = {}) => ({
  itemType: itemTypeValue("MISC"), armorSlot: gear, weaponType: gear, armorType: sourced, weaponSlot: sourced, rarity: sourcedValue("Common"), weaponDamageType: none,
  questDropOnly: false, attackSpeed: 0, minDamage: 0, maxDamage: 0, attackMode: "Melee", physicalLabel: "Slashing", autoAttackAbilityId: -1,
  sellPrice: 0, convertToCurrencyId: -1, sellCurrencyId: -1, buyPrice: 0, buyCurrencyId: -1, stackLimit: 1, isCorruptionToken: false, enchantmentId: -1, randomStatsMax: 0,
  stats: [], randomStats: [], sockets: [], gemData: null, actionAbilities: [], gameActions: { useTemplateFlag: false, template: null, available: true, actions: [] },
  nativeUseTooltip: { generator: "ConsumableTooltip.Build(RPGItem, false)", includeHint: false, succeeded: true, text: null, error: null },
  requirementsGroupCount: 0, useRequirementsTemplate: false, requirementsTemplateId: null, ...value,
});

export const npcGameplay = (value: Record<string, unknown> = {}) => ({
  npcType: enumValue(0, "MOB"), creatureType: enumValue(0, "NONE"), npcFamily: none, factionId: -1, speciesId: -1, hunterTamable: false, hunterBeastRole: enumValue(0, "Ravager"), equipmentAppearanceSelections: "",
  adventurer: { authored: false, classId: -1, preferredTreeId: -1, keepPhaseAbilities: false, raceId: -1, specialization: none, aiLogicTemplateKey: "" }, inviteEffectId: -1,
  isAuctioneer: false, isBanker: false, isFlightMaster: false, flightNetworkResourcePath: "", flightStopId: "", flightInteractionDistance: 0, flightNetwork: { available: false, reason: "not authored" },
  minLevel: 1, maxLevel: 1, aiPhases: [], guideStats: [], isScalingWithPlayer: false, minExperience: 0, maxExperience: 0, lowerLevelExperienceModifier: 0, higherLevelExperienceModifier: 0, experienceBonusPerLevel: 0, minRespawn: 0, maxRespawn: 0,
  isCombatEnabled: false, isDummyTarget: false, isMerchant: false, isQuestGiver: false, linkedNpcId: null, hasLinkedNpc: false,
  hasLootSpecialization: false, lootSpecializationArmorType: none, lootSpecializationWeaponType: none, lootSpecializationWeaponType2: none, lootSpecializationWeaponType3: none, lootSpecializationStatId: -1,
  useAggroRange: false, aggroRange: 0, immuneToStun: false, immuneToSlow: false, startItems: [], ...value,
});

export const questGameplay = (value: Record<string, unknown> = {}) => ({
  questChainOrder: 0, repeatable: false, canBeTurnedInWithoutNpc: false, itemsGiven: [], objectives: [], rewardsGiven: [], rewardsToPick: [],
  requirementsGroupCount: 0, useRequirementsTemplate: false, requirementsTemplateId: null, ...value,
});

export const taskGameplay = (value: Record<string, unknown> = {}) => ({
  taskType: "enterScene", taskTypeValue: 0, sceneName: "", abilityToLearnID: -1, npcToKillID: -1, npcToKillName: null, NPCFamily: null, itemToGetID: -1, itemToGetName: null, keepItems: false,
  classRequiredID: -1, skillRequiredID: -1, skillRequiredName: null, itemToUseID: -1, itemToUseName: null, npcToTalkToID: -1, npcToTalkToName: null, weaponTemplateRequiredID: -1, taskValue: 0, ...value,
});
