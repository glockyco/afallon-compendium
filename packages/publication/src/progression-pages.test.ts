import { expect, test } from "bun:test";
import { HEROIC_TIER_KEY } from "@afallon/contracts/catalog";
import type { CatalogEntityRow, CatalogFacts, CatalogProgressionFact, CatalogRelations, CatalogRequirement, CatalogRequirementSpan, ProgressionAbility, ProgressionBonusRank, ProgressionClass, ProgressionCustomStat, ProgressionEffect, ProgressionEffectRank, ProgressionPetStat, ProgressionSkill, ProgressionStatRules, CatalogMechanicsRule, RaceStatCapture } from "@afallon/contracts/catalog";
import type { PublicAbility, PublicClass, PublicEffect, PublicItem, PublicRace, PublicSkill, PublicStat } from "@afallon/contracts/public";
import { readerCoverage } from "./coverage";
import { rankScaling } from "./documents/effects";
import type { DocumentProjectionInput } from "./documents/projection";
import { projectStat } from "./documents/stats";
import { projectPublicDocuments } from "./documents";
import { PUBLIC_KIND_REGISTRY } from "./kind-registry";
import { buildKindLists } from "./lists";
import { buildEntityReferences, createReferenceResolver } from "./references";
import { auditPublicTooltipCoverage } from "./tooltip-coverage";

const entity = (kind: string, nativeId: number, name: string): CatalogEntityRow => ({ entityKey: `${kind}:${nativeId}`, kind, nativeId, name, description: null, iconAssetName: null, artwork: [] });
const entities = [
  entity("classes", 0, "Shieldmaster"), entity("classes", 5, "Assassin"), entity("classes", 6, "Hunter"), entity("races", 1, "Dwarf"),
  entity("abilities", 0, "Cleave"), entity("abilities", 1, "Barbed Quarrel"), entity("abilities", 2, "Auto attack"),
  entity("skills", 0, "Alchemy"), entity("skills", 3, "Axes"), entity("skills", 11, "Savers"), entity("recipes", 81, "Elixir"), entity("items", 1, "Potion"),
  entity("stats", 121, "Mana"), entity("stats", 125, "Block chance"),
];
const ref = (key: string, label: string) => ({ entityKey: key, label });
const named = (value: number, name: string) => ({ value, name });
const emptyReferences: CatalogRequirement["references"] = { ability: null, bonus: null, recipe: null, resource: null, effect: null, npc: null, stat: null, faction: null, combo: null, race: null, levels: null, class: null, species: null, item: null, currency: null, point: null, talentTree: null, skill: null, spellbook: null, weaponTemplate: null, enchantment: null, gearSet: null, gameScene: null, quest: null, dialogue: null };
function requirement(type: string, spans: CatalogRequirementSpan[]): CatalogRequirement {
  const label = spans.map((span) => "text" in span ? span.text : span.endpoint.label ?? "").join("");
  return { type: { value: 0, name: type }, rule: { value: 0, name: "Mandatory" }, label, spans, references: emptyReferences, knowledge: null, state: null, comparison: null, value: null, ownership: null, itemCondition: null, progression: null, entity: null, pointType: null, dialogueNodeState: null, effectCondition: null, amountType: null, timeType: null, timeValue: null, effectType: null, questState: null, amounts: { primary: 0, secondary: 0, float: 0, isPercent: false }, flags: { consume: false, first: false, second: false, third: false }, subtypes: { effectTag: null, factionStance: null, itemType: null, weaponType: null, weaponSlot: null, armorType: null, armorSlot: null, gender: null, npcFamily: null, region: null }, dialogueNode: null, times: [null, null] };
}
const condition = (conditionId: string, type: string, spans: CatalogRequirementSpan[]) => ({ conditionId, semantics: "inline-requirements", scope: null, label: "", requirements: [{ mode: "all" as const, checkCount: false, requiredCount: null, requirements: [requirement(type, spans)] }] });

const classDetails = (autoAttack: string | null): ProgressionClass => ({ autoAttackAbility: autoAttack ? ref(autoAttack, "Auto attack") : null, levelTemplate: ref("levels:0", "ClassLevels"), stats: [], customStats: [], statListTemplate: null, skillBonuses: [], startItems: [{ item: ref("items:1", "Potion"), count: 2, equipped: false }], actionAbilities: [], allocationStatPoints: 0, allocatedStats: [] });
const skillDetails = (maxLevel: number): ProgressionSkill => ({ automaticallyAdded: maxLevel > 0, maxLevel, levelTemplate: ref("levels:3", "GatheringSkillProgression"), stats: [], customStats: [], statListTemplate: null, startItems: [], actionAbilities: [] });
const abilityDetails = (conditionId: string | null): ProgressionAbility => ({ abilityType: named(0, "Normal"), learnedByDefault: false, requiresRangedWeapon: false, ranks: [{ rank: 0, unlockCost: 0, activationType: named(0, "Instant"), castTime: 0, channelTime: 0, cooldown: 0, usesGlobalCooldown: true, minRange: 0, maxRange: 0, targetType: named(0, "Self"), areaRadius: 0, coneDegree: 0, coneRange: 0, projectileCount: 0, maxUnitsHit: 0, conditionId, effectsApplied: [], casterEffectsApplied: [] }] });
const bonusRank = (rank: number, amount: number) => ({ rank, unlockCost: 1, isEmpty: false, emptyTooltip: null, conditionId: null, statEffects: [{ stat: ref("stats:125", "Block chance"), amount, isPercent: false }], petStatEffects: [] });
const statRules: ProgressionStatRules = { minValue: null, maxValue: null, baseValue: 0, isPercentStat: false, isVitalityStat: false,
  isPersistent: false, startPercentage: 0, regeneration: [], shiftsInSprint: false, shiftsInBlock: false,
  uiCategory: "Offense", statCategory: "Offense", procCooldown: 0, statBonuses: [], onHitEffects: [] };
const customStat = (stat: ReturnType<typeof ref>, addedValue: number, valuePerLevel: number, isPercent = false): ProgressionCustomStat => ({
  stat, addedValue, valuePerLevel, isPercent, minValue: null, maxValue: null, startPercentage: null, chance: 100,
});
const progressionFacts: CatalogProgressionFact[] = [
  { entityKey: "classes:0", name: "Shieldmaster", kind: "classes", details: classDetails("abilities:2") },
  { entityKey: "classes:5", name: "Assassin", kind: "classes", details: classDetails(null) },
  { entityKey: "classes:6", name: "Hunter", kind: "classes", details: classDetails(null) },
  { entityKey: "races:1", name: "Dwarf", kind: "races", details: { offeredClasses: [ref("classes:0", "Shieldmaster"), ref("classes:5", "Assassin")] } },
  { entityKey: "levels:0", name: null, kind: "levels", details: { levels: 3, baseExperience: 20, increaseAmount: 0, rows: [{ level: 1, name: null, experienceRequired: 20 }, { level: 2, name: null, experienceRequired: 40 }, { level: 3, name: null, experienceRequired: 50 }] } },
  { entityKey: "levels:3", name: null, kind: "levels", details: { levels: 3, baseExperience: 4, increaseAmount: 0, rows: [4, 8, 12].map((experienceRequired, index) => ({ level: 0, name: `Point ${index + 1}`, experienceRequired })) } },
  { entityKey: "treePoints:0", name: "Talent Points", kind: "treePoints", details: { startAmount: 1, maxPoints: 180, gainRules: [{ trigger: named(0, "characterLevelUp"), amount: 3, class: null, skill: null, item: null, itemCount: 0, npc: null, weaponTemplateId: null }] } },
  { entityKey: "talentTrees:0", name: "Bastion Breaker", kind: "talentTrees", details: { tiers: 9, slotsPerTier: 4, treePoint: ref("treePoints:0", "Talent Points") } },
  { entityKey: "talentTrees:23", name: "Heroic Ascension", kind: "talentTrees", details: { tiers: 4, slotsPerTier: 4, treePoint: null } },
  { entityKey: "talentTrees:27", name: "Heroic Ascension", kind: "talentTrees", details: { tiers: 4, slotsPerTier: 4, treePoint: null } },
  { entityKey: "bonuses:288", name: "Weighted Strikes", kind: "bonuses", details: { learnedByDefault: false, ranks: [1, 2, 3, 4, 5].map((rank, index) => bonusRank(index, rank * 2)) } },
  { entityKey: "bonuses:103", name: "Heroic Might", kind: "bonuses", details: { learnedByDefault: false, ranks: [bonusRank(0, 1)] } },
  { entityKey: "bonuses:104", name: "Heroic Resolve", kind: "bonuses", details: { learnedByDefault: false, ranks: [bonusRank(0, 1)] } },
  { entityKey: "skills:0", name: "Alchemy", kind: "skills", details: skillDetails(2) },
  { entityKey: "skills:3", name: "Axes", kind: "skills", details: skillDetails(3) },
  { entityKey: "skills:11", name: "Savers", kind: "skills", details: skillDetails(0) },
  { entityKey: "abilities:0", name: "Cleave", kind: "abilities", details: abilityDetails(null) },
  { entityKey: "abilities:1", name: "Barbed Quarrel", kind: "abilities", details: abilityDetails("cost") },
  { entityKey: "abilities:2", name: "Auto attack", kind: "abilities", details: abilityDetails(null) },
];
const node = (tree: string, nodeIndex: number, nodeType: string, target: string, label: string, tier: number, row: number, conditionId: string | null = null) => ({ tree, nodeIndex, nodeType, target: ref(target, label), tier, row, conditionId });
const lines = [{ spans: [{ text: "Hits", tone: null, italic: false }] }];
// The recorded crafting rule and the weapon skill mapping, which recipe and skill pages read.
const craftingRule = (ruleId: string, operands: Record<string, number>, links: Array<{ entityKey: string; label: string }> = []): CatalogMechanicsRule => ({
  ruleId, topic: "crafting-and-gathering", section: "crafting", ordinal: 0, status: "verified", phrase: "Rule.", operands, links, placements: [],
  sources: [{ method: "CraftingDifficulty.GetScaledExperience", description: "Bounded decompilation", object: { sha256: "a".repeat(64), bytes: 1 } }],
});
const craftingRules: CatalogMechanicsRule[] = [
  craftingRule("recipe-rank-gate", { minimumRequiredLevel: 1 }), craftingRule("recipe-experience-bands", { halfFromLevels: 20, noneFromLevels: 35, halfMultiplier: 0.5 }),
  craftingRule("recipe-experience-rounding", {}), craftingRule("weapon-skill-hit", { hitExperience: 2 }), craftingRule("weapon-skills", {}, [{ entityKey: "skills:11", label: "Axes" }]),
];
const facts: CatalogFacts = {
  entities, items: [], npcs: [], quests: [], tasks: [], places: [], raceStarts: [], properties: [], gearSets: [], gatheringNodes: [], adventurerItems: [], adventurerWorld: null, dungeonFinderTank: null, adventurerInviteEffects: [], itemLootTables: [],
  abilities: ["abilities:0", "abilities:1", "abilities:2"].map((entityKey) => ({ entityKey, ranks: [{ rankIndex: 0, lines }] })),
  recipes: [{ entityKey: "recipes:81", skill: ref("skills:0", "Alchemy"), station: null, learnedByDefault: true, ranks: [] }],
  progression: {
    facts: progressionFacts,
    links: [
      { owner: "classes:0", linkIndex: 0, linkKind: "talentTree", target: ref("talentTrees:0", "Bastion Breaker") },
      { owner: "classes:0", linkIndex: 1, linkKind: "talentTree", target: ref("talentTrees:23", "Heroic Ascension") },
      { owner: "classes:5", linkIndex: 0, linkKind: "talentTree", target: ref("talentTrees:27", "Heroic Ascension") },
    ],
    talentNodes: [
      node("talentTrees:0", 0, "ability", "abilities:0", "Cleave", 1, 2),
      node("talentTrees:0", 2, "bonus", "bonuses:104", "Heroic Resolve", 3, 1, "needs-strikes"),
      node("talentTrees:0", 1, "bonus", "bonuses:288", "Weighted Strikes", 2, 1),
      node("talentTrees:23", 0, "bonus", "bonuses:103", "Heroic Might", 1, 1),
      node("talentTrees:27", 0, "bonus", "bonuses:103", "Heroic Might", 1, 1),
      node("talentTrees:27", 1, "bonus", "bonuses:104", "Heroic Resolve", 2, 1, "needs-might"),
    ],
    spellbookNodes: [],
    learners: [
      { ability: "abilities:0", owner: ref("classes:0", "Shieldmaster"), via: "talentTree", source: ref("talentTrees:0", "Bastion Breaker"), level: null, tier: 1, row: 2 },
      { ability: "abilities:1", owner: ref("classes:6", "Hunter"), via: "talentTree", source: ref("talentTrees:40", "Trailcraft"), level: null, tier: 1, row: 1 },
      { ability: "abilities:2", owner: ref("classes:0", "Shieldmaster"), via: "autoAttack", source: null, level: null, tier: null, row: null },
    ],
    unlocks: [], appliers: [], offeredClasses: ["classes:0", "classes:5"], mechanicsRules: craftingRules,
  },
};
const relations: CatalogRelations = {
  drops: [], vendors: [], gathers: [], containers: [], interactions: [], quests: [], placements: [], transitions: [], gatedSources: [],
  recipes: [{ recipe: ref("recipes:81", "Elixir"), item: ref("items:1", "Potion"), role: "product", count: 1, chance: 100, rank: 0 }],
  conditions: [
    condition("needs-strikes", "Bonus", [{ endpoint: ref("bonuses:288", "Weighted Strikes") }, { text: " rank 4 or higher" }]),
    condition("needs-might", "Bonus", [{ endpoint: ref("bonuses:103", "Heroic Might") }, { text: " learned" }]),
    condition("cost", "StatCost", [{ text: "costs 9 " }, { endpoint: ref("stats:121", "Mana") }]),
  ],
};

function project(current = facts) {
  const references = buildEntityReferences(current.entities, { facts: current, relations });
  const documents = projectPublicDocuments({ entities: current.entities, facts: current, relations, references, resolve: createReferenceResolver(references.refs), artByEntity: new Map(), placements: new Map(), regionIdsByMapSpace: new Map(), npcLevels: new Map(), placementIdsByKey: new Map(), classWeapons: new Map([["classes:0", ["Shield"]]]) });
  return { refs: references.refs, documents };
}

test("only classes that a race offers get a page", () => {
  const { refs, documents } = project();
  expect(refs.get("classes:0")?.slug).toBe("shieldmaster");
  expect(refs.get("classes:6")?.slug).toBeUndefined();
  expect(documents.has("classes:6")).toBe(false);
});

test("a class page shows its trees in order, talent ranks, requirements, and progression", () => {
  const shieldmaster = project().documents.get("classes:0") as PublicClass;
  expect(shieldmaster.facts).toEqual({ races: [{ key: "races:1", kind: "races", name: "Dwarf", slug: "dwarf" }], weapons: ["Shield"], autoAttack: { key: "abilities:2", kind: "abilities", name: "Auto Attack", slug: "auto-attack" }, talentPoints: [{ name: "Talent Points", start: 1, max: 180, gains: [{ trigger: "characterLevelUp", amount: 3 }] }], highestLevel: 3 });
  const [breaker, heroic] = shieldmaster.trees;
  expect([breaker?.name, breaker?.points, heroic?.name, heroic?.points]).toEqual(["Bastion Breaker", "Talent Points", "Heroic Ascension", undefined]);
  expect(breaker?.rows.map((row) => [row.tier, row.name, row.anchor])).toEqual([[1, "Cleave", "talent-0-0"], [2, "Weighted Strikes", "talent-0-1"], [3, "Heroic Resolve", "talent-0-2"]]);
  const strikes = breaker!.rows[1]!;
  expect([strikes.ranks, strikes.first?.rank, strikes.first?.stats[0]?.amount, strikes.last?.rank, strikes.last?.stats[0]?.amount]).toEqual([5, 1, 2, 5, 10]);
  expect(breaker!.rows[2]!.requirements[0]?.requirements[0]?.spans[0]).toEqual({ ref: { key: "classes:0", kind: "classes", name: "Weighted Strikes", slug: "shieldmaster", variant: "talent-0-1" } });
  expect(shieldmaster.startingGear).toEqual([{ item: { key: "items:1", kind: "items", name: "Potion", slug: "potion" }, count: 2, equipped: false }]);
  expect("experience" in shieldmaster).toBe(false);
});

test("class and stat pages agree on custom-only starting stats and per-level growth", () => {
  const health = ref("stats:0", "Health"), mana = ref("stats:121", "Mana"), block = ref("stats:125", "Block chance"), resistance = ref("stats:8", "Fire Resistance");
  const definitions = [health, mana, block, resistance].map((stat): CatalogProgressionFact => ({
    entityKey: stat.entityKey, name: stat.label, kind: "stats", details: { ...statRules, isPercentStat: stat === resistance },
  }));
  const { documents } = project({
    ...facts, entities: [...entities, entity("stats", 0, "Health"), entity("stats", 8, "Fire Resistance")],
    progression: { ...facts.progression, facts: [...progressionFacts.map((source): CatalogProgressionFact => {
      if (source.kind !== "classes") return source;
      if (source.entityKey === "classes:5") return { ...source, details: { ...source.details,
        customStats: [customStat(health, 0, 12), customStat(resistance, 2, 0), customStat(mana, 0, 0), customStat(ref("stats:999", "No page"), 1, 0)],
      } };
      if (source.entityKey === "classes:0") return { ...source, details: { ...source.details,
        stats: [{ stat: health, amount: 120, bonusPerLevel: 18, isPercent: false }, { stat: mana, amount: 2, bonusPerLevel: 0, isPercent: false }],
        customStats: [customStat(health, 0, 20), customStat(block, 0, 0.5, true)],
      } };
      return source;
    }), ...definitions] },
  });
  const assassin = documents.get("classes:5") as PublicClass;
  const shieldmaster = documents.get("classes:0") as PublicClass;
  expect(assassin.stats).toEqual([
    { stat: expect.objectContaining({ key: resistance.entityKey, slug: "fire-resistance" }), starting: 2, growth: 0, isPercent: true },
    { stat: expect.objectContaining({ key: health.entityKey, slug: "health" }), starting: 0, growth: 12, isPercent: false },
  ]);
  expect(shieldmaster.stats).toEqual([
    { stat: expect.objectContaining({ key: block.entityKey, slug: "block-chance" }), starting: 0, growth: 0.5, isPercent: true },
    { stat: expect.objectContaining({ key: health.entityKey, slug: "health" }), starting: 0, growth: 20, isPercent: false },
  ]);
  for (const character of [assassin, shieldmaster]) {
    for (const { stat, starting, growth, isPercent } of character.stats) {
      const statPage = documents.get(stat.key) as PublicStat;
      expect(statPage.sources.classes.find((row) => row.class.key === character.ref.key)).toEqual({ class: character.ref, starting, growth, isPercent });
    }
  }
  expect((documents.get(mana.entityKey) as PublicStat).sources.classes).toEqual([]);
});

test("race pages keep start bonuses and flat growth separate and report incomplete capture", () => {
  const health = ref("stats:121", "Mana"), block = ref("stats:125", "Block chance");
  const authored = (row: ProgressionCustomStat) => ({ ...row, source: { path: "support.json", sha256: "a".repeat(64), pointer: "/customStats" } });
  const inline = { complete: true, rows: [authored(customStat(health, 5, 0, true)), authored(customStat(health, 0, 10)),
    authored(customStat(block, 2, 0)), authored(customStat(block, -2, 0)), authored(customStat(ref("stats:999", "No page"), 5, 0))] };
  const capture: RaceStatCapture = {
    legacy: { complete: true, rows: [{ stat: health, amount: 99, isPercent: false, source: inline.rows[0]!.source }] },
    inline, useStatListTemplate: false, template: null,
  };
  function dwarf(statCapture?: RaceStatCapture) {
    const progression = progressionFacts.map((fact): CatalogProgressionFact => fact.kind === "races"
      ? { ...fact, details: { ...fact.details, statCapture } }
      : fact);
    for (const stat of [health, block]) progression.push({ entityKey: stat.entityKey, name: stat.label, kind: "stats", details: statRules });
    return project({ ...facts, progression: { ...facts.progression, facts: progression } }).documents.get("races:1") as PublicRace;
  }
  const stats = [
    { stat: expect.objectContaining({ key: health.entityKey, slug: "mana" }), starting: 5, growth: 0, isPercent: true },
    { stat: expect.objectContaining({ key: health.entityKey, slug: "mana" }), starting: 0, growth: 10, isPercent: false },
  ];
  expect(dwarf(capture).stats).toEqual(stats);
  expect(dwarf({ ...capture, inline: { ...inline, complete: false } })).toMatchObject({ stats, statsIncomplete: true });
  expect(dwarf()).toMatchObject({ stats: [], statsIncomplete: true });
  expect(dwarf({ ...capture, useStatListTemplate: true })).toMatchObject({ stats: [], statsIncomplete: true });
  const emptyTemplate = dwarf({ ...capture, useStatListTemplate: true, template: {
    nativeId: -1, name: "Base stats", fileName: null, sourceFieldPath: "Dwarf.StatListTemplate", stats: { complete: true, rows: [] },
  } });
  expect(emptyTemplate.stats).toEqual([]);
  expect(emptyTemplate.statsIncomplete).toBeUndefined();
});

test("an item names the offered classes that start with it, and coverage counts them as a source", () => {
  const uncrafted = { ...relations, recipes: [] };
  const references = buildEntityReferences(entities, { facts, relations: uncrafted });
  const documents = projectPublicDocuments({ entities, facts, relations: uncrafted, references, resolve: createReferenceResolver(references.refs), artByEntity: new Map(), placements: new Map(), regionIdsByMapSpace: new Map(), npcLevels: new Map(), placementIdsByKey: new Map(), classWeapons: new Map() });
  const potion = documents.get("items:1") as PublicItem;
  // Hunter also starts with the potion, but no race offers Hunter, so it has no page.
  expect(potion.startingGearOf).toEqual([{ class: references.refs.get("classes:0")! }, { class: references.refs.get("classes:5")! }]);
  const withoutSource = (document: PublicItem) => readerCoverage([document]).gaps.some((gap) => gap.gap === "itemWithoutSource");
  expect(withoutSource(potion)).toBe(false);
  expect(withoutSource({ ...potion, startingGearOf: [], fromItems: [] })).toBe(true);
});

test("a tree costs the sum of its rank costs, and the first rank of an ability that the class knows from the start is free", () => {
  const paid = (rank: ProgressionBonusRank, unlockCost: number) => ({ ...rank, unlockCost });
  const cleave = abilityDetails(null);
  const priced = progressionFacts.map((fact) => fact.entityKey === "bonuses:288" && fact.kind === "bonuses" ? { ...fact, details: { ...fact.details, ranks: fact.details.ranks.map((rank, index) => paid(rank, index + 1)) } }
    : fact.entityKey === "abilities:0" ? { ...fact, details: { ...cleave, learnedByDefault: true, ranks: [{ ...cleave.ranks[0]!, unlockCost: 1 }, { ...cleave.ranks[0]!, rank: 1, unlockCost: 4 }] } } as CatalogProgressionFact : fact);
  const source = { ...facts, progression: { ...facts.progression, facts: priced } };
  const references = buildEntityReferences(entities, { facts: source, relations });
  const documents = projectPublicDocuments({ entities, facts: source, relations, references, resolve: createReferenceResolver(references.refs), artByEntity: new Map(), placements: new Map(), regionIdsByMapSpace: new Map(), npcLevels: new Map(), placementIdsByKey: new Map(), classWeapons: new Map() });
  // Weighted Strikes costs 1 to 5 for its five ranks, Heroic Resolve 1, and Cleave only its second rank.
  expect((documents.get("classes:0") as PublicClass).trees.map((tree) => tree.cost)).toEqual([15 + 1 + 4, 1]);
});

test("only a tree that spends Heroic Essence links the Heroic Tier guide's Essence section", () => {
  const essence = ref("treePoints:2", "Heroic Essence");
  const heroic = { entityKey: HEROIC_TIER_KEY, name: "Heroic Tier", kind: "heroicTier", details: { essenceTreePoint: essence } } as unknown as CatalogProgressionFact;
  const withEssence = progressionFacts.map((fact) => fact.entityKey === "talentTrees:23" && fact.kind === "talentTrees" ? { ...fact, details: { ...fact.details, treePoint: essence } } : fact);
  const heroicRule = { ...craftingRules[0]!, ruleId: "heroic-kill-experience", topic: "heroic-tier" as const, section: "kill-experience" };
  const source = { ...facts, progression: { ...facts.progression, facts: [...withEssence, heroic], mechanicsRules: [...craftingRules, heroicRule] } };
  const references = buildEntityReferences(entities, { facts: source, relations });
  const documents = projectPublicDocuments({ entities, facts: source, relations, references, resolve: createReferenceResolver(references.refs), artByEntity: new Map(), placements: new Map(), regionIdsByMapSpace: new Map(), npcLevels: new Map(), placementIdsByKey: new Map(), classWeapons: new Map() });
  const [breaker, ascension] = (documents.get("classes:0") as PublicClass).trees;
  expect(breaker?.pointsGuide).toBeUndefined();
  expect(ascension?.pointsGuide).toEqual({ target: "tree-points", guide: expect.objectContaining({ key: "mechanics:heroic-tier" }), section: "essence" });
});

test("a talent shared by several trees resolves to the row of the class that owns the page", () => {
  const assassin = project().documents.get("classes:5") as PublicClass;
  expect(assassin.trees[0]!.rows[1]!.requirements[0]?.requirements[0]?.spans[0]).toEqual({ ref: { key: "classes:5", kind: "classes", name: "Heroic Might", slug: "assassin", variant: "talent-27-0" } });
});

test("a talent rank groups its pet changes by the pets, and the audit reports changes that it cannot show", () => {
  const beast = named(3, "HunterBeast"), specific = named(1, "SpecificNPC");
  const change = (stat: string, amount: number, targetType: { value: number; name: string }, npc: { entityKey: string; label: string } | null = null): ProgressionPetStat => ({ stat: ref(stat, stat), amount, isPercent: true, targetType, npc, speciesId: null });
  const rank = (petStatEffects: ProgressionPetStat[]): ProgressionBonusRank => ({ rank: 0, unlockCost: 1, isEmpty: false, emptyTooltip: null, conditionId: null, statEffects: [], petStatEffects });
  const withTalents = (ranks: ProgressionBonusRank[]): CatalogFacts => ({ ...facts, progression: { ...facts.progression,
    facts: [...progressionFacts, ...ranks.map((details, index): CatalogProgressionFact => ({ entityKey: `bonuses:${600 + index}`, name: `Talent ${index}`, kind: "bonuses", details: { learnedByDefault: false, ranks: [details] } }))],
    talentNodes: [...facts.progression.talentNodes, ...ranks.map((_, index) => node("talentTrees:27", 2 + index, "bonus", `bonuses:${600 + index}`, `Talent ${index}`, 3 + index, 1))] } });
  const publish = (current: CatalogFacts) => {
    const references = buildEntityReferences(entities, { facts: current, relations });
    const documents = projectPublicDocuments({ entities, facts: current, relations, references, resolve: createReferenceResolver(references.refs), artByEntity: new Map(), placements: new Map(), regionIdsByMapSpace: new Map(), npcLevels: new Map(), placementIdsByKey: new Map(), classWeapons: new Map() });
    return { documents, talentIssues: auditPublicTooltipCoverage(current, relations, documents).filter((issue) => issue.startsWith("Talent ")) };
  };

  const shown = publish(withTalents([rank([change("stats:36", 2, beast), change("stats:27", 3, beast), change("stats:3", 2, specific, ref("npcs:178", "Skeleton Warrior")), change("stats:3", 1, specific)])]));
  const groups = (shown.documents.get("classes:5") as PublicClass).trees[0]!.rows.find((row) => row.name === "Talent 0")!.first!.petStats;
  // A summon change whose NPC is missing names every summon, as the game does.
  expect(groups.map((group) => [group.pets.kind, group.stats.map((row) => row.amount)])).toEqual([["beast", [2, 3]], ["npc", [2]], ["summons", [1]]]);
  // The fixture has no page for the NPC, so its reference names it without a link.
  expect(groups[1]?.pets.kind === "npc" ? groups[1].pets.npc : null).toEqual({ key: null, label: "Skeleton Warrior" });
  expect(shown.talentIssues).toEqual([]);

  const species = change("stats:3", 1, named(2, "Species"));
  const hidden = publish(withTalents([rank([change("stats:36", 2, beast), species]), rank([])]));
  expect(hidden.talentIssues).toEqual(["Talent bonuses:600 rank 1 on classes:5 shows 1 of its 2 stat changes.", "Talent bonuses:601 rank 1 on classes:5 shows no effect."]);
});

test("skill pages show recipes, their highest level, and their level curve", () => {
  const { documents } = project();
  const alchemy = documents.get("skills:0") as PublicSkill, axes = documents.get("skills:3") as PublicSkill, savers = documents.get("skills:11") as PublicSkill;
  expect(alchemy.recipes).toEqual([{ recipe: { key: "recipes:81", name: "Elixir" }, anchor: "recipe-elixir",
    product: { key: "items:1", kind: "items", name: "Potion", slug: "potion", variant: "crafting" } }]);
  expect([alchemy.facts.highestLevel, axes.recipes.length, axes.facts.highestLevel]).toEqual([2, 0, 3]);
  expect(savers.facts).toEqual({ automatic: false });
  // Skill templates store level 0 in every row, so a row takes its level from its position. The curve ends at the highest level.
  expect(alchemy.curve).toEqual({ template: "Skill levels", cap: 2, rows: [{ level: 1, toNext: 4 }] });
  expect([axes.curve?.rows.map((row) => row.toNext), savers.curve]).toEqual([[4, 8], undefined]);
});

test("ability pages name the classes that learn them and their use requirements", () => {
  const { documents } = project();
  const cleave = (documents.get("abilities:0") as PublicAbility).versions[0]!, quarrel = (documents.get("abilities:1") as PublicAbility).versions[0]!, auto = (documents.get("abilities:2") as PublicAbility).versions[0]!;
  expect(cleave.learnedBy).toEqual([{ class: { key: "classes:0", kind: "classes", name: "Shieldmaster", slug: "shieldmaster" }, via: "talentTree", tree: "Bastion Breaker", tier: 1, talent: { key: "classes:0", kind: "classes", name: "Shieldmaster", slug: "shieldmaster", variant: "talent-0-0" }, requirements: [] }]);
  expect(quarrel.learnedBy).toEqual([]);
  expect(quarrel.useRequirements[0]?.requirements[0]?.label).toBe("costs 9 Mana");
  expect(auto.learnedBy.map((row) => row.via)).toEqual(["autoAttack"]);
});

test("class and skill lists count trees, abilities, and recipes", () => {
  const { documents, refs } = project();
  const lists = buildKindLists({ buildId: "b", catalogId: "c" }, PUBLIC_KIND_REGISTRY, documents, facts, refs);
  expect(lists.get("classes")?.[0]?.rows.map((row) => [row.ref.name, row.values.talentTrees, row.values.abilities])).toEqual([["Shieldmaster", 2, 2], ["Assassin", 1, 0]]);
  const recipe = lists.get("recipes")?.[0]?.rows[0];
  expect(recipe?.ref.variant).toBe("crafting");
  expect(recipe?.relations?.skill).toEqual([refs.get("skills:0")!]);
  expect(lists.get("skills")?.[0]?.rows.find((row) => row.ref.name === "Alchemy")?.values.recipes).toBe(1);
});

test("an ability's applied rank publishes its real stat, weapon and flat contributions with reverse sources", () => {
  const intelligence = ref("stats:3", "Intellect");
  const effectRank = {
    rank: 0, damageType: named(1, "Magical"), customDamageType: "Slicing Damage", customHealingType: null,
    hitValueType: named(0, "FLAT"),
    damage: 25, alteredStat: null, flatCalculation: false, cannotCrit: false,
    skillModifier: 0, skillModifierSkill: null, weaponDamageModifier: 200,
    useWeapon1Damage: true, useWeapon2Damage: false, useRangedWeaponDamage: false,
    lifesteal: 0, maxHealthModifier: 0, missingHealthModifier: 0, delay: 0,
    requiredEffect: null, requiredEffectDamageModifier: 0, damageStat: null, damageStatModifier: 0,
    scaling: [{ stat: intelligence, coefficientPercent: 100, source: "damageType" as const }],
    teleportType: named(0, "None"), teleportScene: null, lootTable: null, pet: null, petDuration: 0, petSpawnCount: 0,
    knockbackDistance: 0, motionDistance: 0, dispelType: named(0, "None"),
    dispelEffectType: named(0, "None"), dispelEffectTag: null, dispelEffect: null,
    tauntFlatThreat: 0, resurrectHealthPercent: 0, statEffects: [], nestedEffects: [],
  };
  const extra = [entity("abilities", 394, "Brutal Slice"), entity("effects", 394, "Brutal Slice damage"),
    entity("stats", 3, "Intellect"), entity("stats", 4, "Strength"), entity("stats", 0, "Health")];
  const applied = { effect: ref("effects:394", "Brutal Slice damage"), chance: 100, rank: 0, target: named(1, "Target"), delay: 0 };
  const source: CatalogFacts = {
    ...facts, entities: [...entities, ...extra],
    abilities: [...facts.abilities, { entityKey: "abilities:394", ranks: [{ rankIndex: 0, lines }] }],
    progression: {
      ...facts.progression,
      facts: [...progressionFacts,
        { entityKey: "abilities:394", name: "Brutal Slice", kind: "abilities", details: { ...abilityDetails(null),
          ranks: [{ ...abilityDetails(null).ranks[0]!, effectsApplied: [applied] }] } },
        { entityKey: "effects:394", name: "Brutal Slice damage", kind: "effects", details: {
          effectType: named(1, "InstantDamage"), tag: null, isState: false, isBuffOnSelf: false, stackLimit: 1,
          allowMultiple: false, allowMixedCaster: false, pulses: 0, duration: 0, endless: false,
          canBeManuallyRemoved: false, isPersistent: false, ranks: [effectRank],
        } },
        { entityKey: "stats:3", name: "Intellect", kind: "stats", details: statRules },
        { entityKey: "stats:4", name: "Strength", kind: "stats", details: statRules },
        { entityKey: "stats:0", name: "Health", kind: "stats", details: statRules }],
      talentNodes: [...facts.progression.talentNodes, node("talentTrees:27", 2, "ability", "abilities:394", "Brutal Slice", 3, 1)],
      learners: [...facts.progression.learners, { ability: "abilities:394", owner: ref("classes:5", "Assassin"),
        via: "talentTree", source: ref("talentTrees:27", "Heroic Ascension"), level: null, tier: 3, row: 1 }],
      appliers: [...facts.progression.appliers, { effect: "effects:394", source: ref("abilities:394", "Brutal Slice"),
        via: "ability", rank: 0, chance: 100 }],
    },
  };
  const references = buildEntityReferences(source.entities, { facts: source, relations });
  const documents = projectPublicDocuments({ entities: source.entities, facts: source, relations, references,
    resolve: createReferenceResolver(references.refs), artByEntity: new Map(), placements: new Map(),
    regionIdsByMapSpace: new Map(), npcLevels: new Map(), placementIdsByKey: new Map() });
  const ability = documents.get("abilities:394") as PublicAbility;
  const effect = documents.get("effects:394") as PublicEffect;
  const intellect = documents.get("stats:3") as PublicStat;
  const strength = documents.get("stats:4") as PublicStat;
  expect(effect.ranks[0]?.scaling).toMatchObject({ mainType: "Magical", baseAmount: 25, baseKind: "flat", weaponPercent: 200, weapons: ["main hand"],
    stats: [{ stat: references.refs.get("stats:3"), coefficientPercent: 100, source: "damageType" }] });
  expect(ability.versions[0]?.appliedEffects[0]).toMatchObject({ rank: 0, effectRank: 0,
    scaling: { mainType: "Magical", baseAmount: 25, baseKind: "flat", weaponPercent: 200, stats: [{ stat: references.refs.get("stats:3") }] } });
  expect(ability.versions[0]?.scalesWith.map((stat) => stat.key)).toEqual(["stats:3"]);
  expect(intellect.scalesWith.playerAbilities.map((row) => row.key)).toEqual(["abilities:394"]);
  expect(intellect.scalesWith.playerEffects.map((row) => row.key)).toEqual(["effects:394"]);
  expect(intellect.scalesWith.creatureAbilities).toEqual([]);
  expect(strength.scalesWith.playerAbilities).toEqual([]);
  const rows = buildKindLists({ buildId: "b", catalogId: "c" }, PUBLIC_KIND_REGISTRY, documents, source, references.refs)
    .get("abilities")!.flatMap((part) => part.rows);
  expect(rows.find((row) => row.ref.key === "abilities:394")?.facets.scalesWith).toEqual(["Intellect"]);
  expect(rows.find((row) => row.ref.key === "abilities:0")?.facets.scalesWith).toEqual([]);
  const input = { resolve: createReferenceResolver(references.refs) } as DocumentProjectionInput;
  const effectDetails = source.progression.facts.find((row) => row.entityKey === "effects:394")!.details as ProgressionEffect;
  const percent = rankScaling(effectDetails, { ...effectRank, alteredStat: ref("stats:4", "Strength"), hitValueType: named(1, "PERCENT_OF_MAX") } as ProgressionEffectRank, input);
  expect(percent).toMatchObject({ baseAmount: 25, baseKind: "percentMax", baseStat: references.refs.get("stats:4") });
  const unknown = rankScaling(effectDetails, { ...effectRank, hitValueType: null } as ProgressionEffectRank, input);
  expect(unknown).toMatchObject({ baseAmount: 25, baseKind: "unknown" });
  const healing = rankScaling({ ...effectDetails, effectType: named(2, "InstantHeal") },
    { ...effectRank, damage: 150, alteredStat: ref("stats:0", "Health"), weaponDamageModifier: 0 } as ProgressionEffectRank, input);
  expect(healing).toMatchObject({ healing: true, baseKind: "flat", baseAmount: 150, baseStat: references.refs.get("stats:0") });
  const statInput: DocumentProjectionInput = { entities: source.entities, facts: source, relations, references,
    resolve: input.resolve, artByEntity: new Map(), placements: new Map(), regionIdsByMapSpace: new Map(),
    npcLevels: new Map(), placementIdsByKey: new Map() };
  const creature = { adventurer: null, abilityPhases: [{ abilities: [{ ability: ref("abilities:394", "Brutal Slice") }] }] } as unknown as CatalogFacts["npcs"][number];
  const shared = projectStat(extra[2]!, references.refs.get("stats:3")!, { ...statInput, facts: { ...source, npcs: [creature] } });
  expect(shared.scalesWith.creatureAbilities.map((row) => row.key)).toEqual(["abilities:394"]);
  expect(shared.scalesWith.creatureEffects.map((row) => row.key)).toEqual(["effects:394"]);
  const unassigned = projectStat(extra[2]!, references.refs.get("stats:3")!, { ...statInput,
    facts: { ...source, progression: { ...source.progression,
      learners: source.progression.learners.filter((row) => row.ability !== "abilities:394") } } });
  expect(unassigned.scalesWith.otherAbilities.map((row) => row.key)).toEqual(["abilities:394"]);
  expect(unassigned.scalesWith.otherEffects.map((row) => row.key)).toEqual(["effects:394"]);
  expect(unassigned.scalesWith.playerAbilities).toEqual([]);
});
