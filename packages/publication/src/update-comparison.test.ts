import { expect, test } from "bun:test";
import type { CatalogAbilityFacts, CatalogCondition, CatalogEntityRow, CatalogProgressionFact, CatalogQuestRow, CatalogVendorRow, ProgressionAbility, ProgressionAppliedEffect, ProgressionEffectRank } from "@afallon/contracts/catalog";
import type { PublicPageKind } from "@afallon/contracts/public";
import { comparePublishedCatalogs, type ComparisonPage } from "./update-comparison";

const row = (entityKey: string, name: string, description = ""): CatalogEntityRow => ({ entityKey, kind: entityKey.split(":")[0]!, nativeId: Number(entityKey.split(":")[1]), name, description, iconAssetName: null, artwork: [] });
const endpoint = (entity: CatalogEntityRow) => ({ entityKey: entity.entityKey, label: entity.name! });
const quest = row("quests:1", "Village Fair"), apple = row("items:1", "Apple"), pear = row("items:2", "Pear");
const grove = row("npcs:1", "Grove Keeper"), twin = row("npcs:2", "Grove Keeper"), innkeeper = row("npcs:3", "Innkeeper"), crown = row("currencies:1", "Crown");
const bolt = row("abilities:1", "Prismatic Bolt"), fire = row("effects:2", "Prismatic Bolt Damage"), mark = row("effects:3", "Exposing Mark");
const intellect = row("stats:3", "Intellect"), strength = row("stats:4", "Strength");

function page(entity: CatalogEntityRow, ...members: CatalogEntityRow[]): ComparisonPage {
  const name = entity.name!;
  return { link: { key: entity.entityKey, kind: entity.kind as PublicPageKind, slug: name.toLowerCase().replaceAll(" ", "-") }, name, members: [entity, ...members].map(({ entityKey }) => entityKey), recipes: [] };
}

function fixture(rows: CatalogEntityRow[], options: { pages?: ComparisonPage[]; excluded?: string[]; quests?: CatalogQuestRow[] | null; vendors?: CatalogVendorRow[]; position?: number;
  conditions?: CatalogCondition[]; progression?: CatalogProgressionFact[]; abilities?: CatalogAbilityFacts[] } = {}) {
  const facts = { items: [], npcs: [], quests: [], places: [], properties: [], gearSets: [], abilities: options.abilities ?? [], progression: {
    facts: options.progression ?? [], links: [], talentNodes: [], spellbookNodes: [], learners: [], unlocks: [], appliers: [], offeredClasses: [], mechanicsRules: [],
  } };
  const relations = { vendors: options.vendors ?? [], quests: options.quests === null ? undefined : options.quests ?? [], drops: [], recipes: [], conditions: options.conditions ?? [], placements: [{ position: [options.position ?? 0, 0, 0] }] };
  return { cohort: { pages: options.pages ?? rows.map((row) => page(row)), excluded: new Set(options.excluded) },
    catalog: { entities: { records: rows }, facts: { records: facts }, relations: { records: relations } } };
}

function reward(item: CatalogEntityRow, count: number): CatalogQuestRow {
  return { associationId: "scan-reward-id", quest: endpoint(quest), kind: "reward", index: 0, counterpart: endpoint(item), count, rewardType: "item", task: null,
    sourceId: null, label: null, placementIds: [], availability: [], completions: [], worldOffer: null };
}

function offer(merchant: CatalogEntityRow, cost = 5, placement = "scan-source-id"): CatalogVendorRow {
  return { npc: endpoint(merchant), item: endpoint(apple), currency: endpoint(crown), cost, merchantTableId: 77, stockIndex: 4, conditionIds: [], placementIds: [placement] };
}

const named = (value: number, name: string) => ({ value, name });
const application = (entity: CatalogEntityRow): ProgressionAppliedEffect => ({ effect: endpoint(entity), target: named(0, "Target"), chance: 100, rank: 0, delay: 0 });
function ability(applications: ProgressionAppliedEffect[], overrides: Partial<ProgressionAbility["ranks"][number]> = {}): Extract<CatalogProgressionFact, { kind: "abilities" }> {
  return { kind: "abilities", entityKey: bolt.entityKey, name: bolt.name, details: { abilityType: named(0, "Spell"), learnedByDefault: false, requiresRangedWeapon: false,
    ranks: [{ rank: 0, unlockCost: 0, activationType: named(0, "Instant"), castTime: 0, channelTime: 0, cooldown: 2, usesGlobalCooldown: false,
      minRange: 0, maxRange: 18, targetType: named(0, "Target"), areaRadius: 0, coneDegree: 0, coneRange: 0, projectileCount: 0, maxUnitsHit: 1,
      conditionId: null, effectsApplied: applications, casterEffectsApplied: [], ...overrides }] } };
}
function effect(entity: CatalogEntityRow, overrides: Partial<ProgressionEffectRank> = {}): Extract<CatalogProgressionFact, { kind: "effects" }> {
  const none = named(0, "None");
  return { kind: "effects", entityKey: entity.entityKey, name: entity.name, details: {
    effectType: named(1, "InstantDamage"), tag: null, isState: false, isBuffOnSelf: false, duration: 0, endless: false, pulses: 1, stackLimit: 1,
    allowMultiple: false, allowMixedCaster: false, isPersistent: false, canBeManuallyRemoved: false,
    ranks: [{ rank: 0, damageType: named(1, "Magical"), customDamageType: "Fire Damage", customHealingType: null, damage: 0, hitValueType: named(0, "Flat"),
      alteredStat: null, flatCalculation: false, cannotCrit: false, skillModifier: 0, skillModifierSkill: null,
      weaponDamageModifier: 50, useWeapon1Damage: true, useWeapon2Damage: false, useRangedWeaponDamage: false,
      lifesteal: 0, maxHealthModifier: 0, missingHealthModifier: 0, delay: 0, requiredEffect: null, requiredEffectDamageModifier: 0,
      damageStat: null, damageStatModifier: 0, scaling: [], teleportType: none, teleportScene: null, lootTable: null, pet: null, petDuration: 0, petSpawnCount: 0,
      knockbackDistance: 0, motionDistance: 0, dispelType: none, dispelEffectType: none, dispelEffectTag: null, dispelEffect: null,
      tauntFlatThreat: 0, resurrectHealthPercent: 0, statEffects: [], nestedEffects: [], ...overrides }],
  } };
}

const tooltip = (text: string): CatalogAbilityFacts => ({ entityKey: bolt.entityKey, ranks: [{ rankIndex: 0, lines: [{ spans: [{ text, tone: null, italic: false }] }] }] });

function compare(previous: ReturnType<typeof fixture>, current: ReturnType<typeof fixture>) {
  return comparePublishedCatalogs(previous, current, current.cohort);
}

test("pairs a same-participant reward edit and keeps an absent historical page unlinked", () => {
  const rows = [quest, apple, pear];
  const previous = fixture(rows, { quests: [reward(apple, 2), reward(pear, 1)] });
  const current = fixture([quest, apple], { quests: [reward(apple, 3)] });
  expect(compare(previous, current).changes.find((entry) => entry.name === quest.name)?.facts).toMatchObject([
    { field: "rewards", entries: [
      { status: "changed", subject: { key: apple.entityKey, name: "Apple", slug: "apple" }, attributes: [{ field: "count", before: { amount: 2 }, after: { amount: 3 } }] },
      { status: "removed", subject: { key: null, label: "Pear" }, attributes: [{ before: { amount: 1 }, after: null }] },
    ] },
  ]);
});

test("separates known empty rewards from unavailable capture", () => {
  const rows = [quest, apple], current = fixture(rows, { quests: [reward(apple, 2)] });
  const unknown = compare(fixture(rows, { quests: null }), current);
  expect(unknown.changes).toEqual([]);
  expect(unknown.coverage.gaps.find(({ kind }) => kind === "quests")?.facts).toContainEqual({ id: "rewards", label: "Rewards", reason: "unavailable" });
  expect(compare(fixture(rows), current).changes[0]?.facts).toMatchObject([{ field: "rewards", entries: [{ status: "added", subject: { name: "Apple" } }] }]);
});

test("class stat comparison excludes changes to legacy rows", () => {
  const druid = row("classes:6", "Druid"), health = row("stats:0", "Health");
  const snapshot = (legacy: number, growth: number) => fixture([druid, health], { progression: [{
    entityKey: druid.entityKey, name: druid.name, kind: "classes", details: {
      autoAttackAbility: null, levelTemplate: null, statListTemplate: null, skillBonuses: [], startItems: [], actionAbilities: [], allocationStatPoints: 0, allocatedStats: [],
      stats: [{ stat: endpoint(health), amount: legacy, bonusPerLevel: legacy, isPercent: false }],
      customStats: [{ stat: endpoint(health), addedValue: 0, valuePerLevel: growth, isPercent: false, minValue: null, maxValue: null, startPercentage: null, chance: 100 }],
    },
  }] });
  expect(compare(snapshot(120, 20), snapshot(140, 20)).changes).toEqual([]);
  expect(compare(snapshot(120, 20), snapshot(140, 22)).changes[0]?.facts).toMatchObject([
    { field: "classStats", entries: [{ subject: { key: health.entityKey }, attributes: [{ field: "perLevel", before: { amount: 20 }, after: { amount: 22 } }] }] },
  ]);
});

test("race stat comparison separates modes and does not report uncaptured contributions as additions", () => {
  const dwarf = row("races:6", "Dwarf"), health = row("stats:0", "Health");
  const custom = (addedValue: number, valuePerLevel: number, isPercent: boolean) => ({
    stat: endpoint(health), addedValue, valuePerLevel, isPercent, minValue: null, maxValue: null, startPercentage: null,
    chance: 100, source: { path: "support.json", sha256: "a".repeat(64) },
  });
  const snapshot = (growth?: number) => fixture([dwarf, health], { progression: [{
    entityKey: dwarf.entityKey, name: dwarf.name, kind: "races",
    details: { offeredClasses: [], ...(growth === undefined ? {} : { statCapture: {
      legacy: { complete: true, rows: [] }, inline: { complete: true, rows: [custom(5, 0, true), custom(0, growth, false)] },
      useStatListTemplate: false, template: null,
    } }) },
  }] });
  const comparison = compare(snapshot(), snapshot(10));
  expect(comparison.changes).toEqual([]);
  expect(comparison.coverage.gaps.find(({ kind }) => kind === "races")?.facts).toContainEqual({ id: "raceStats", label: "Stats", reason: "unavailable" });
  expect(compare(snapshot(10), snapshot(12)).changes[0]?.facts).toMatchObject([
    { field: "raceStats", entries: [{ subject: { key: health.entityKey },
      attributes: [{ field: "perLevel", before: { amount: 10, unit: "number" }, after: { amount: 12, unit: "number" } }] }] },
  ]);
});

test("reports an NPC split in both pages, not an addition or removal", () => {
  const renamed = { ...twin, name: "Forest Warden" };
  const previous = fixture([grove, twin], { pages: [page(grove, twin)] });
  const current = fixture([grove, renamed]);
  expect(compare(previous, current).changes).toMatchObject([
    { status: "changed", name: "Forest Warden", link: page(renamed).link, facts: [
      { field: "members", entries: [{ status: "removed", subject: { key: grove.entityKey } }] },
      { field: "name", before: { text: "Grove Keeper" }, after: { text: "Forest Warden" } },
    ] },
    { status: "changed", name: "Grove Keeper", link: page(grove).link, facts: [{ field: "members", entries: [{ status: "removed", subject: { key: twin.entityKey } }] }] },
  ]);
});

test("keeps removed names without links and does not report shifts in site coverage", () => {
  const hidden = row("items:3", "Unpublished Relic");
  const previous = fixture([apple, pear, hidden], { pages: [page(apple), page(pear)] });
  const current = fixture([apple, hidden], { pages: [page(hidden)] });
  expect(compare(previous, current).changes).toMatchObject([{ status: "removed", kind: "items", name: "Pear", facts: [] }]);
  expect(compare(previous, current).changes[0]?.link).toBeUndefined();
});

test("pairs a price with the same merchant and currency despite a rescan, and keeps distinct same-name merchants", () => {
  const secondGrove = page(twin); secondGrove.link.slug = "grove-keeper-other";
  const rows = [apple, grove, twin, crown], pages = [page(apple), page(grove), secondGrove, page(crown)];
  const previous = fixture(rows, { pages, position: 100, vendors: [offer(grove)] });
  const rescanned = fixture(rows, { pages, position: 900, vendors: [offer(grove, 5, "different-scan-id")] });
  expect(compare(previous, rescanned).changes).toEqual([]);
  const current = fixture(rows, { pages, position: 900, vendors: [offer(grove, 7, "different-scan-id"), offer(twin)] });
  expect(compare(previous, current).changes).toMatchObject([{ status: "changed", name: "Apple", facts: [{ label: "Sold by", entries: [
    { status: "changed", subject: { key: grove.entityKey }, attributes: [{ field: "price", before: { price: { amount: 5 } }, after: { price: { amount: 7, currency: { key: crown.entityKey } } } }] },
    { status: "added", subject: { key: twin.entityKey } },
  ] }] }]);
  const replacement = compare(previous, fixture(rows, { pages, vendors: [offer(twin)] }));
  expect(replacement.changes[0]?.facts).toMatchObject([{ field: "soldBy", entries: [{ status: "removed", subject: { key: grove.entityKey } }, { status: "added", subject: { key: twin.entityKey } }] }]);
  const renamed = { ...grove, name: "Forest Warden" };
  expect(compare(previous, fixture([apple, renamed, twin, crown], { pages: [page(apple), page(renamed), secondGrove, page(crown)], vendors: [offer(renamed)] })).changes.map(({ kind }) => kind)).toEqual(["npcs"]);
});

test("cancels identical repeated offers without arbitrarily pairing the remainder", () => {
  const rows = [apple, grove, crown];
  const side = (amounts: number[]) => fixture(rows, { vendors: amounts.map((amount) => offer(grove, amount)) });
  expect(compare(side([5, 6, 5]), side([5, 5, 6])).changes).toEqual([]);
  expect(compare(side([5, 6, 5]), side([5, 9, 8])).changes[0]?.facts).toMatchObject([{ field: "soldBy", entries: [
    { status: "removed", attributes: [{ before: { price: { amount: 6 } } }] }, { status: "removed", attributes: [{ before: { price: { amount: 5 } } }] },
    { status: "added", attributes: [{ after: { price: { amount: 9 } } }] }, { status: "added", attributes: [{ after: { price: { amount: 8 } } }] },
  ] }]);
});

test("withholds both sides and serving-only exclusions before comparing names, values, and counts", () => {
  const dependent = row("items:30", "Real-name Dependent");
  const rows = [apple, grove, innkeeper, crown, dependent];
  const previous = fixture(rows, { vendors: [offer(grove)] });
  const current = fixture(rows, { excluded: [innkeeper.entityKey, dependent.entityKey], vendors: [offer(grove), offer(innkeeper)] });
  const retained = fixture(rows, { vendors: [offer(grove), offer(innkeeper)] });
  const expected: { kind: PublicPageKind; count: number }[] = [{ kind: "currencies", count: 1 }, { kind: "items", count: 1 }, { kind: "npcs", count: 1 }];
  for (const [before, after] of [[previous, current], [current, previous], [previous, retained]] as const) {
    const comparison = comparePublishedCatalogs(before, after, current.cohort);
    expect(comparison.changes).toEqual([]);
    expect(comparison.coverage.compared).toEqual(expected);
  }
  const absent = fixture([apple, grove, crown], { excluded: [innkeeper.entityKey, dependent.entityKey], vendors: [offer(grove)] });
  expect(compare(previous, absent).changes).toEqual([]);
  const hiddenPrice = fixture(rows, { excluded: [crown.entityKey], vendors: [offer(grove, 91)] });
  expect(compare(previous, hiddenPrice).changes).toEqual([]);
  expect(compare(previous, hiddenPrice).coverage.compared.some(({ kind }) => kind === "currencies")).toBe(false);
});

test("suppresses a compound vendor entry whose nested requirement is withheld", () => {
  const condition = { conditionId: "gate", semantics: "fixture", scope: null, label: "Gate", requirements: [{ mode: "all", checkCount: false, requiredCount: null,
    requirements: [{ type: named(0, "Quest"), rule: named(1, "Completed"), label: "Village Fair", spans: [{ endpoint: endpoint(quest) }], references: { quest: endpoint(quest) } }],
  }] } as CatalogCondition;
  const rows = [apple, grove, quest, crown];
  const before = fixture(rows, { vendors: [offer(grove)] });
  const after = fixture(rows, { vendors: [{ ...offer(grove, 99), conditionIds: ["gate"] }], excluded: [quest.entityKey], conditions: [condition] });
  expect(compare(before, after).changes).toEqual([]);
});

test("compares a new linked application and cast change without using generated wording", () => {
  const rows = [bolt, fire, mark], oldRank = ability([application(fire)]);
  const before = fixture(rows, { progression: [oldRank, effect(fire), effect(mark)], abilities: [tooltip("Talent: Deals fire damage")] });
  const cosmetic = fixture(rows, { progression: [oldRank, effect(fire), effect(mark)], abilities: [tooltip("Deals fire damage")] });
  expect(compare(before, cosmetic).changes).toEqual([]);
  expect(compare(before, cosmetic).coverage.gaps.find(({ kind }) => kind === "abilities")?.facts).toContainEqual({ id: "generatedText", label: "Ability text generated by the game", reason: "notCompared" });
  const after = fixture(rows, { progression: [ability([application(fire), application(mark)], { castTime: 1.25 }), effect(fire), effect(mark)], abilities: [tooltip("Talent: Deals fire damage")] });
  expect(compare(before, after).changes[0]?.facts).toMatchObject([
    { field: "castTime", scope: { ranks: [1] }, before: null, after: { kind: "quantity", amount: 1.25, unit: "seconds" } },
    { field: "appliedEffects", entries: [{ status: "added", subject: { key: mark.entityKey, slug: "exposing-mark" }, attributes: expect.arrayContaining([
      { field: "chance", label: "Chance", before: null, after: { kind: "quantity", amount: 100, unit: "chancePerHit" } },
      { field: "target", label: "Target", before: null, after: { kind: "effectTarget", target: "Target" } },
    ]) }] },
  ]);
});

test("the effect entry owns its rank facts and the ability links to it without duplicating them", () => {
  const rows = [bolt, fire, intellect, strength], spell = ability([application(fire)]);
  const old = effect(fire, { scaling: [{ stat: endpoint(intellect), coefficientPercent: 100, source: "damageType" }] });
  const before = fixture(rows, { progression: [spell, old], abilities: [tooltip("Fire Damage")] });
  const arcane = effect(fire, { customDamageType: "Arcane Damage", scaling: old.details.ranks[0]!.scaling });
  arcane.details.isPersistent = true;
  const changed = compare(before, fixture(rows, { progression: [spell, arcane], abilities: [tooltip("Arcane Damage")] }));
  const [abilityChange, effectChange] = changed.changes;
  expect(abilityChange?.facts).toMatchObject([
    { field: "appliedEffects", entries: [{ subject: { key: fire.entityKey }, status: "changed", relatedChange: effectChange?.id, attributes: [] }] },
  ]);
  expect(effectChange?.facts).toMatchObject([{ field: "damageCategory", before: { label: "Fire Damage" }, after: { label: "Arcane Damage" } }]);
  const physical = effect(fire, { damageType: named(2, "Physical"), scaling: [{ stat: endpoint(strength), coefficientPercent: 100, source: "damageType" }] });
  expect(compare(before, fixture(rows, { progression: [spell, physical] })).changes.find(({ kind }) => kind === "effects")?.facts).toMatchObject([
    { field: "damageType", before: { label: "Magical" }, after: { label: "Physical" } },
    { field: "scaling", before: { formula: { weaponPercent: 0, stats: [{ stat: { key: intellect.entityKey } }] } },
      after: { formula: { weaponPercent: 0, stats: [{ stat: { key: strength.entityKey } }] } } },
  ]);
  const withheld = fixture(rows, { progression: [spell, physical], excluded: [strength.entityKey] });
  expect(compare(before, withheld).changes).toEqual([]);
});

test("a shared effect change has one link and any application edit keeps only its own attributes", () => {
  const second = row("abilities:9", bolt.name!);
  const grouped = { ...page(bolt, second), variants: new Map([[bolt.entityKey, "first"], [second.entityKey, "second"]]) };
  const pages = [grouped, page(fire)], rows = [bolt, second, fire];
  const old = effect(fire), next = effect(fire, { customDamageType: "Arcane Damage" });
  const spell = (entity: CatalogEntityRow, chance: number) => ({
    ...ability([application(fire), { ...application(fire), chance }]), entityKey: entity.entityKey,
  });
  const before = fixture(rows, { pages, progression: [spell(bolt, 25), spell(second, 25), old] });
  const shared = compare(before, fixture(rows, { pages, progression: [spell(bolt, 25), spell(second, 25), next] }));
  expect(shared.changes[0]?.facts).toMatchObject([{ scope: { ranks: [1] }, entries: [{ relatedChange: shared.changes[1]?.id, attributes: [] }] }]);
  expect(shared.changes[0]?.facts[0]?.scope?.members).toBeUndefined();
  const distinct = compare(before, fixture(rows, { pages, progression: [spell(bolt, 25), spell(second, 50), next] }));
  expect(distinct.changes[0]?.facts).toMatchObject([
    { scope: { members: [{ variant: "first" }] }, entries: [{ relatedChange: distinct.changes[1]?.id, attributes: [] }] },
    { scope: { members: [{ variant: "second" }] }, entries: [{ relatedChange: distinct.changes[1]?.id, attributes: [
      { field: "chance", before: { amount: 25 }, after: { amount: 50 } },
    ] }] },
  ]);
});

test("an effect change to a rank the ability does not apply creates no ability entry", () => {
  const rows = [bolt, fire], spell = ability([application(fire)]), old = effect(fire);
  old.details.ranks.push({ ...old.details.ranks[0]!, rank: 1 });
  const next = { ...old, details: { ...old.details, ranks: [old.details.ranks[0]!, { ...old.details.ranks[1]!, customDamageType: "Arcane Damage" }] } };
  expect(compare(fixture(rows, { progression: [spell, old] }), fixture(rows, { progression: [spell, next] })).changes.map(({ kind }) => kind)).toEqual(["effects"]);
});

test("the same effect link shared by two ability ranks only needs one entry", () => {
  const rows = [bolt, fire], spell = ability([application(fire)]), old = effect(fire);
  spell.details.ranks.push({ ...spell.details.ranks[0]!, rank: 1 });
  const next = effect(fire, { customDamageType: "Arcane Damage" });
  const { changes } = compare(fixture(rows, { progression: [spell, old] }), fixture(rows, { progression: [spell, next] }));
  expect(changes[0]?.facts).toMatchObject([{ scope: { ranks: [1, 2] }, entries: [{ relatedChange: changes[1]?.id, attributes: [] }] }]);
});

test("compares authored ability prose once and suppresses affected paragraphs with serving-only names", () => {
  const before = fixture([bolt], { abilities: [tooltip("Fire Damage")] });
  const updated = { ...bolt, description: "Strikes from a distance." };
  const after = fixture([updated], { abilities: [tooltip("Fire Damage; strikes from a distance.")] });
  expect(compare(before, after).changes[0]?.facts).toMatchObject([{ label: "What it does", before: null, after: { text: updated.description } }]);
  const secret = row("npcs:9", "The Hidden Steward");
  const onlyNew = fixture([{ ...updated, description: `Call ${secret.name}.` }]);
  const serving = { ...onlyNew.cohort, entities: [secret], excluded: new Set([secret.entityKey]) };
  expect(comparePublishedCatalogs(before, onlyNew, serving).changes).toEqual([]);
});
