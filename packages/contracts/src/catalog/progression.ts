import type { CatalogMechanicsRule } from "./mechanics";
import type { CatalogArtworkBinding } from "./facts";
import type { NormalizedReference, ProvenanceReference } from "./query";

// Progression facts: how characters progress and what game systems do. The catalog resolves each native id to a
// reference. A reference whose record is missing keeps the id in its label and has no entity key, and the catalog
// records a missing-reference coverage issue for it. An enum keeps its native number and name.

export interface ProgressionEnum { value: number; name: string }
export interface ProgressionStat { stat: NormalizedReference; amount: number; isPercent: boolean }
export interface ProgressionCustomStat { stat: NormalizedReference; minValue: number | null; maxValue: number | null; startPercentage: number | null; addedValue: number; valuePerLevel: number; isPercent: boolean; chance: number }
export interface ProgressionStartItem { item: NormalizedReference; count: number; equipped: boolean }
export interface ProgressionActionAbility { ability: NormalizedReference; keyType: ProgressionEnum }
export interface ProgressionAllocatedStat { stat: NormalizedReference; maxValue: number; cost: number; valueAdded: number; isPercent: boolean }
export interface ProgressionAppliedEffect { effect: NormalizedReference; chance: number; rank: number; target: ProgressionEnum; delay: number }

export interface ProgressionClass {
  autoAttackAbility: NormalizedReference | null;
  levelTemplate: NormalizedReference | null;
  // `stats` preserves the legacy rows. The player provider uses only `customStats`.
  // A class that uses a stat list template takes `customStats` from the template.
  stats: Array<ProgressionStat & { bonusPerLevel: number }>;
  customStats: ProgressionCustomStat[];
  statListTemplate: { nativeId: number; name: string | null } | null;
  skillBonuses: Array<{ skill: NormalizedReference; amount: number }>;
  startItems: ProgressionStartItem[];
  actionAbilities: ProgressionActionAbility[];
  allocationStatPoints: number;
  allocatedStats: ProgressionAllocatedStat[];
}

export interface ProgressionSkill {
  automaticallyAdded: boolean;
  maxLevel: number;
  levelTemplate: NormalizedReference | null;
  stats: Array<ProgressionStat & { bonusPerLevel: number }>;
  customStats: ProgressionCustomStat[];
  statListTemplate: { nativeId: number; name: string | null } | null;
  startItems: ProgressionStartItem[];
  actionAbilities: ProgressionActionAbility[];
}

export interface ProgressionLevelTemplate { levels: number; baseExperience: number; increaseAmount: number; rows: Array<{ level: number; name: string | null; experienceRequired: number }> }

// A selected stat contributes its current value to one effect-rank action. The coefficient
// is in percent: 100 means one point of action value per point of the caster's stat.
export interface ProgressionEffectScaling {
  stat: NormalizedReference;
  coefficientPercent: number;
  source: "damageType" | "healing" | "globalHealing" | "explicit";
}

export interface ProgressionEffectRank {
  rank: number;
  damageType: ProgressionEnum; customDamageType: string | null; customHealingType: string | null;
  damage: number; hitValueType: ProgressionEnum | null; alteredStat: NormalizedReference | null; flatCalculation: boolean; cannotCrit: boolean;
  skillModifier: number; skillModifierSkill: NormalizedReference | null; weaponDamageModifier: number; useWeapon1Damage: boolean; useWeapon2Damage: boolean; useRangedWeaponDamage: boolean;
  lifesteal: number; maxHealthModifier: number; missingHealthModifier: number; delay: number;
  requiredEffect: NormalizedReference | null; requiredEffectDamageModifier: number; damageStat: NormalizedReference | null; damageStatModifier: number;
  scaling?: ProgressionEffectScaling[];
  teleportType: ProgressionEnum; teleportScene: NormalizedReference | null; lootTable: NormalizedReference | null;
  pet: NormalizedReference | null; petDuration: number; petSpawnCount: number;
  knockbackDistance: number; motionDistance: number;
  dispelType: ProgressionEnum; dispelEffectType: ProgressionEnum; dispelEffectTag: string | null; dispelEffect: NormalizedReference | null;
  tauntFlatThreat: number; resurrectHealthPercent: number;
  statEffects: ProgressionStat[];
  nestedEffects: ProgressionAppliedEffect[];
}
export interface ProgressionEffect {
  effectType: ProgressionEnum; tag: string | null; isState: boolean; isBuffOnSelf: boolean; stackLimit: number; allowMultiple: boolean; allowMixedCaster: boolean;
  pulses: number; duration: number; endless: boolean; canBeManuallyRemoved: boolean; isPersistent: boolean;
  ranks: ProgressionEffectRank[];
}

export interface ProgressionEnchantment {
  appliesTo: Array<{ type: ProgressionEnum; itemType: string | null; itemRarity: string | null; weaponType: string | null; armorType: string | null; armorSlot: string | null; weaponSlot: string | null }>;
  tiers: Array<{ tier: number; successRate: number; enchantTime: number; skill: NormalizedReference | null; skillExperience: number; currencyCosts: Array<{ currency: NormalizedReference; amount: number }>; itemCosts: Array<{ item: NormalizedReference; count: number }>; stats: ProgressionStat[] }>;
}

export interface ProgressionStatRules {
  minValue: number | null; maxValue: number | null; baseValue: number; isPercentStat: boolean; isVitalityStat: boolean; isPersistent: boolean; startPercentage: number;
  regeneration: Array<{ when: "outside-combat" | "in-combat"; amount: number; interval: number }>;
  shiftsInSprint: boolean; shiftsInBlock: boolean;
  uiCategory: string | null; statCategory: string | null; procCooldown: number;
  statBonuses: Array<{ statType: ProgressionEnum; modifyValue: number; damageType: ProgressionEnum; customDamageType: string | null; customHealingType: string | null; resistanceStat: NormalizedReference | null; penetrationStat: NormalizedReference | null; stat: NormalizedReference | null; creatureType: ProgressionEnum }>;
  onHitEffects: Array<{ effect: NormalizedReference; rank: number; target: ProgressionEnum; tag: ProgressionEnum; chance: number }>;
}

export interface ProgressionFaction {
  showInReputation: boolean;
  stances: Array<{ stance: string | null; pointsRequired: number; alignmentToPlayer: ProgressionEnum }>;
  relations: Array<{ faction: NormalizedReference; defaultStance: string | null; startingPoints: number }>;
}

export interface ProgressionTreePoint {
  startAmount: number; maxPoints: number;
  gainRules: Array<{ trigger: ProgressionEnum; amount: number; class: NormalizedReference | null; skill: NormalizedReference | null; item: NormalizedReference | null; itemCount: number; npc: NormalizedReference | null; weaponTemplateId: number | null }>;
}

// A talent's stat changes. `isPercent` is true when the change or its stat is a percentage, which is how the game's
// talent tooltip shows the change. Other progression stat rows keep their authored flag.
export interface ProgressionPetStat extends ProgressionStat { targetType: ProgressionEnum; npc: NormalizedReference | null; speciesId: number | null }
export interface ProgressionBonusRank { rank: number; unlockCost: number; isEmpty: boolean; emptyTooltip: string | null; conditionId: string | null; statEffects: ProgressionStat[]; petStatEffects: ProgressionPetStat[] }
export interface ProgressionBonus { learnedByDefault: boolean; ranks: ProgressionBonusRank[] }

export interface ProgressionTalentTree { tiers: number; slotsPerTier: number; treePoint: NormalizedReference | null }
export interface ProgressionSpellbook { sourceType: ProgressionEnum }
interface RaceStatList<T> {
  complete: boolean;
  rows: Array<T & { source: ProvenanceReference }>;
}
export interface RaceStatCapture {
  legacy: RaceStatList<ProgressionStat>;
  inline: RaceStatList<ProgressionCustomStat>;
  useStatListTemplate: boolean;
  template: { nativeId: number; name: string | null; fileName: string | null; sourceFieldPath: string; stats: RaceStatList<ProgressionCustomStat> } | null;
}
// The classes that a race offers are in authored order. Historical catalogs have no stat capture.
export interface ProgressionRace {
  offeredClasses: NormalizedReference[];
  statCapture?: RaceStatCapture;
}

export interface ProgressionAbility {
  abilityType: ProgressionEnum; learnedByDefault: boolean; requiresRangedWeapon: boolean;
  ranks: Array<{ rank: number; unlockCost: number; activationType: ProgressionEnum; castTime: number; channelTime: number; cooldown: number; usesGlobalCooldown: boolean; minRange: number; maxRange: number; targetType: ProgressionEnum; areaRadius: number; coneDegree: number; coneRange: number; projectileCount: number; maxUnitsHit: number; conditionId: string | null; effectsApplied: ProgressionAppliedEffect[]; casterEffectsApplied: ProgressionAppliedEffect[] }>;
}

// The live `HeroicTierSettings` asset. The catalog stores it as the single fact `HEROIC_TIER_KEY`.
export const HEROIC_TIER_KEY = "heroicTier:settings";
export interface ProgressionHeroicTier {
  asset: string;
  killExperienceMultiplier: number;
  essenceTreePoint: NormalizedReference | null;
  essenceBaseAmount: number; essencePerAffix: number;
  essenceEliteMultiplier: number; essenceRareMultiplier: number; essenceBossMultiplier: number;
  essenceHealthBaseline: number; essenceHealthFactorMin: number; essenceHealthFactorMax: number;
  baseHealthMultiplier: number; baseDamageMultiplier: number;
  gearScoreCoefficient: number; maxGearBonus: number;
  affixChance: number; extraAffixChance: number; maxAffixes: number; rareGuaranteedAffixes: number;
  affixLootDropMultiplier: number; heroicGearStatBonusPercent: number;
}

export type ProgressionDetails =
  | { kind: "classes"; details: ProgressionClass }
  | { kind: "skills"; details: ProgressionSkill }
  | { kind: "levels"; details: ProgressionLevelTemplate }
  | { kind: "effects"; details: ProgressionEffect }
  | { kind: "enchantments"; details: ProgressionEnchantment }
  | { kind: "stats"; details: ProgressionStatRules }
  | { kind: "factions"; details: ProgressionFaction }
  | { kind: "treePoints"; details: ProgressionTreePoint }
  | { kind: "bonuses"; details: ProgressionBonus }
  | { kind: "talentTrees"; details: ProgressionTalentTree }
  | { kind: "spellbooks"; details: ProgressionSpellbook }
  | { kind: "races"; details: ProgressionRace }
  | { kind: "abilities"; details: ProgressionAbility }
  | { kind: "heroicTier"; details: ProgressionHeroicTier };
export type ProgressionKind = ProgressionDetails["kind"];

export type NormalizedProgressionFact = ProgressionDetails & { entityKey: string; name: string | null; provenance: ProvenanceReference[] };
// A class or skill that holds a talent tree or a spellbook, in authored order.
export interface NormalizedProgressionLink { ownerKey: string; linkIndex: number; linkKind: "talentTree" | "spellbook"; target: NormalizedReference; provenance: ProvenanceReference[] }
export interface NormalizedTalentNode { treeKey: string; nodeIndex: number; nodeType: ProgressionEnum; target: NormalizedReference | null; tier: number; row: number; conditionId: string | null; provenance: ProvenanceReference[] }
export interface NormalizedSpellbookNode { bookKey: string; nodeIndex: number; nodeType: ProgressionEnum; target: NormalizedReference | null; unlockLevel: number; provenance: ProvenanceReference[] }

// Query output. `learners` answers who gives an ability, `unlocks` which talent node unlocks a recipe or a resource
// node, and `appliers` what applies an effect.
export type CatalogProgressionFact = ProgressionDetails & { entityKey: string; name: string | null; artwork?: CatalogArtworkBinding[] };
export interface CatalogProgressionLearner {
  ability: string;
  owner: NormalizedReference;
  via: "talentTree" | "spellbook" | "autoAttack" | "actionAbility";
  source: NormalizedReference | null;
  level: number | null; tier: number | null; row: number | null;
}
export interface CatalogProgressionUnlock { target: string; owner: NormalizedReference | null; tree: NormalizedReference; tier: number; row: number }
export interface CatalogProgressionApplier { effect: string; source: NormalizedReference; via: "ability" | "casterAbility" | "effect" | "statOnHit"; rank: number | null; chance: number }
export interface CatalogProgression {
  facts: CatalogProgressionFact[];
  links: Array<{ owner: string; linkIndex: number; linkKind: "talentTree" | "spellbook"; target: NormalizedReference }>;
  talentNodes: Array<{ tree: string; nodeIndex: number; nodeType: string; target: NormalizedReference | null; tier: number; row: number; conditionId: string | null }>;
  spellbookNodes: Array<{ book: string; nodeIndex: number; nodeType: string; target: NormalizedReference | null; unlockLevel: number }>;
  learners: CatalogProgressionLearner[];
  unlocks: CatalogProgressionUnlock[];
  appliers: CatalogProgressionApplier[];
  // Keys of the classes that at least one race offers.
  offeredClasses: string[];
  // The reviewed calculation rules of the build, in authored order within each topic.
  mechanicsRules: CatalogMechanicsRule[];
}
