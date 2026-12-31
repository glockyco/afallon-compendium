import type { CatalogEndpoint, CatalogEntityRow, CatalogFacts, CatalogRelations, ProgressionEffectRank } from "@afallon/contracts/catalog";
import { categoryLabel, isEntityRef, isNamedEffect, type EffectScaling, type Price, type Ref, type RequirementGroup, type StatRow, type UpdateValue } from "@afallon/contracts/public";
import { recordStats } from "./adventurers";
import { appliedEffectContext, appliedRankEffects, rankDamageLabels, rankScaling } from "./documents/effects";
import { gearSetTiers } from "./documents/gear-sets";
import { craftRecipeRows, itemCoreFacts, itemVendorOffer } from "./documents/items";
import { lootQuantity, tableChanceOf } from "./documents/loot";
import { optionalChance, optionalCount } from "./json";
import { conditionsById, description, pushIndex, type ReferenceResolver, requirementsFor } from "./documents/projection";
import { propertyFacts } from "./documents/properties";
import { questReward } from "./documents/quests";
import { selectedRaceStats, statContributionValues } from "./documents/stat-contributions";
import { baseName } from "./grouping";
import { displayName } from "./text";
import { shownNpcStats } from "./variants";
import type { ComparisonPage } from "./update-comparison";
import { blocked, bool, category, type FieldLabel, FieldSet, type ProjectedEntry, quantity, range, refValue, textValue } from "./update-values";

type Facts = Pick<CatalogFacts, "items" | "npcs" | "quests" | "places" | "properties" | "gearSets" | "progression">;
type Relations = Pick<CatalogRelations, "vendors" | "drops" | "conditions" | "recipes"> & Partial<Pick<CatalogRelations, "quests">>;
export type ComparisonCatalog = { entities: { records: CatalogEntityRow[] }; facts: { records: Facts }; relations: { records: Relations } };
type Projection = { resolve: ReferenceResolver; tainted: (value: unknown) => boolean; excluded: ReadonlySet<string> };

const PRICE = ["price", "Price"] as const;
const COUNT = ["count", "Quantity"] as const;
const AMOUNT = ["amount", "Amount"] as const;
const DAMAGE_TYPE = ["damageType", "Damage type"] as const;
const DAMAGE_CATEGORY = ["damageCategory", "Damage category"] as const;
const SCALING = ["scaling", "Scaling"] as const;
const APPLICATIONS = ["appliedEffects", "Applies Effects"] as const;
const AUTHORED_DELAY = ["delay", "Delay"] as const;
const DURATION = ["duration", "Duration"] as const;
const EFFECT_RANK = ["effectRank", "Effect rank"] as const;
const OFFER = ["soldBy", "Sold by"] as const;
const ABILITY_FIELDS = {
  activation: ["activation", "Activation"], cast: ["castTime", "Cast time"], channel: ["channelTime", "Channel time"],
  range: ["range", "Range"], target: ["target", "Target"], cooldown: ["cooldown", "Cooldown"], global: ["globalCooldown", "Global cooldown"],
  area: ["areaRadius", "Area radius"], cone: ["coneAngle", "Cone angle"], coneRange: ["coneRange", "Cone range"],
  projectiles: ["projectileCount", "Projectiles"], units: ["maxUnitsHit", "Maximum targets"],
} as const satisfies Record<string, FieldLabel>;
const QUEST_REWARDS = {
  reward: ["rewards", "Rewards"], rewardChoice: ["rewardChoices", "Choose one"], itemGiven: ["itemsGiven", "Given at the start"],
} as const satisfies Record<string, FieldLabel>;

const price = (price: Price | undefined): UpdateValue | null => price ? { kind: "price", price } : null;
const requirements = (groups: RequirementGroup[]): UpdateValue | null => groups.length ? { kind: "requirements", groups } : null;
const refKey = (ref: Ref) => ref.key ?? ref.label;
const endpointKey = (ref: CatalogEndpoint | null) => ref?.entityKey ?? ref?.label ?? "";
const keyOf = (...parts: readonly (string | number)[]) => JSON.stringify(parts);
const positive = (value: number | null | undefined) => value != null && value > 0 ? value : null;
const namedCategory = (name: string | null | undefined) => category(name && categoryLabel(name));

// The scaling table does not show contribution provenance or parameters for zero terms. Type and category have their own fields.
function formulaValue(scaling: EffectScaling | undefined): UpdateValue | null {
  if (!scaling || (!scaling.stats.length && scaling.baseAmount === 0 && scaling.weaponPercent === 0)) return null;
  const { mainType: _type, category: _category, baseStat, ...formula } = scaling;
  return { kind: "scaling", formula: { ...formula,
    stats: scaling.stats.slice()
      .sort((a, b) => refKey(a.stat).localeCompare(refKey(b.stat)) || a.coefficientPercent - b.coefficientPercent),
    ...(scaling.baseAmount === 0 ? { baseKind: "flat" } : baseStat ? { baseStat } : {}),
    ...(scaling.weaponPercent === 0 ? { weapons: [] } : {}),
  } };
}

function indexBy<T>(rows: readonly T[], key: (row: T) => string | null) {
  const index = new Map<string, T[]>();
  for (const row of rows) pushIndex(index, key(row), row);
  return index;
}

export function projectUpdateFacts(catalog: ComparisonCatalog, { resolve, tainted, excluded }: Projection) {
  const facts = catalog.facts.records, relations = catalog.relations.records;
  const entities = new Map(catalog.entities.records.map((row) => [row.entityKey, row]));
  const byKey = <T extends { entityKey: string }>(rows: readonly T[]) => new Map(rows.map((row) => [row.entityKey, row]));
  const items = byKey(facts.items), quests = byKey(facts.quests), npcs = byKey(facts.npcs), places = byKey(facts.places);
  const properties = byKey(facts.properties), sets = byKey(facts.gearSets), progression = byKey(facts.progression.facts);
  const conditionMap = conditionsById(relations.conditions);
  const vendors = indexBy(relations.vendors, (row) => row.item.entityKey);
  const drops = indexBy(relations.drops.filter((row) => row.context === "npc"), (row) => row.item.entityKey);
  const rewards = indexBy(relations.quests ?? [], (row) => row.quest.entityKey);
  const recipes = indexBy(relations.recipes, (row) => row.recipe.entityKey);
  const explained = new Set(facts.progression.mechanicsRules.flatMap((rule) => rule.status === "verified" && rule.topic ? rule.links.map((link) => link.entityKey) : []));
  const conditionWithheld = (ids: readonly string[]) => ids.some((id) => tainted(conditionMap.get(id)?.requirements));
  const guarded = (value: UpdateValue | null) => tainted(value) ? blocked : value;
  const authoredText = (value: string | null | undefined) => guarded(textValue(value?.replaceAll("\r\n", "\n").trim()));
  const addStats = (entries: ProjectedEntry[], rows: readonly StatRow[]) => {
    for (const { stat, amount, isPercent } of rows) entries.push({ key: refKey(stat), subject: stat, withheld: tainted(stat),
      attrs: [[AMOUNT, quantity(amount, isPercent ? "signedPercent" : "signed")]] });
  };
  const statRef = (key: string) => {
    if (excluded.has(key)) return undefined;
    const ref = resolve({ entityKey: key, label: key });
    return isEntityRef(ref) ? ref : undefined;
  };

  function effectTypes(rank: ProgressionEffectRank | undefined, scaling: EffectScaling | undefined) {
    return rank && scaling && !scaling.healing ? rankDamageLabels(rank) : { mainType: undefined, category: undefined };
  }

  return (record: CatalogEntityRow, page: ComparisonPage): FieldSet => {
    const fields = new FieldSet(), key = record.entityKey, kind = page.link.kind;
    const mechanics = progression.get(key);
    fields.scalar(["name", "Name"], textValue(baseName(record, kind)));
    const place = places.get(key);
    fields.scalar(["description", kind === "abilities" ? "What it does" : kind === "quests" ? "Offer" : "Description"],
      authoredText(kind === "effects" && explained.has(key) ? null : description(record, place?.guideDescription)));

    const item = items.get(key);
    if (item) {
      const core = itemCoreFacts(item, resolve);
      for (const [field, label, value] of [
        ["rarity", "Rarity", core.rarity], ["itemType", "Item type", core.armorType || core.weaponType ? null : core.itemType],
        ["armorType", "Armor type", core.armorType], ["weaponType", "Weapon type", core.weaponType], ["slot", "Slot", core.slot],
      ] as const) fields.scalar([field, label], namedCategory(value));
      const damage = core.minDamage !== undefined && core.maxDamage !== undefined && core.weaponDamageLabel;
      fields.scalar(["weaponDamage", "Damage"], damage ? range(core.minDamage, core.maxDamage) : null);
      fields.scalar(["weaponDamageCategory", "Damage category"], damage ? category(core.weaponDamageLabel) : null);
      fields.scalar(["attackSpeed", "Speed"], quantity(damage ? positive(core.attackSpeed) : null, "seconds"));
      fields.scalar(["itemPower", "Item power"], item.stats.some((row) => row.stat.entityKey === "stats:53" && tainted(row.stat)) ? blocked : quantity(core.itemPower));
      fields.scalar(["stackSize", "Stack size"], quantity(core.stackLimit > 1 ? core.stackLimit : null));
      fields.scalar(["questItem", "Quest item"], core.questDropOnly ? bool(true) : null);
      fields.scalar(["corruptionToken", "Corruption token"], core.corruptionToken ? bool(true) : null);
      fields.scalar(["sellPrice", "Sell price"], guarded(price(core.sellPrice)));
      fields.scalar(["buyPrice", "Buy price"], guarded(price(core.buyPrice)));
      fields.scalar(["requiredLevel", "Required level"], tainted(item.equipmentRequirements) ? blocked : quantity(core.levelRequirement));
      addStats(fields.entries(["stats", "Stats"]), core.stats);
      addStats(fields.entries(["gemStats", "Gem stats"]), core.gem?.stats ?? []);
      fields.scalar(["randomStatsMax", "Maximum random stats"], core.randomStats.some(({ stat }) => tainted(stat)) ? blocked
        : quantity(core.randomStats.length && core.randomStatsMax > 0 ? core.randomStatsMax : null));
      const randomStats = fields.entries(["randomStats", "Random stats"]);
      for (const { stat, min, max, isPercent, chance } of core.randomStats) randomStats.push({ key: refKey(stat), subject: stat, withheld: tainted(stat),
        attrs: [[AMOUNT, range(min, max, isPercent ? "signedPercent" : "signed")], [["chance", "Chance"], quantity(chance, "percent")]] });
      const sockets = fields.entries(["sockets", "Sockets"]);
      for (const socket of core.sockets) {
        const label = categoryLabel(socket.socketType ?? socket.gemType ?? "socket");
        sockets.push({ key: label, subject: { key: null, label }, attrs: [] });
      }
      fields.scalar(["enchantment", "Enchantment"], item.enchantment?.entityKey === key ? null : guarded(refValue(item.enchantment?.entityKey ? resolve(item.enchantment) : undefined)));
    }
    if (kind === "items") {
      // A sealed catalog exposes these typed relation tables even when this item has no rows.
      const offers = fields.entries(OFFER);
      for (const row of vendors.get(key) ?? []) {
        const offer = itemVendorOffer(row, conditionMap, resolve);
        offers.push({ key: keyOf(endpointKey(row.npc), endpointKey(row.currency)), subject: offer.counterpart,
          withheld: tainted([row.npc, row.currency]) || conditionWithheld(row.conditionIds),
          attrs: [[PRICE, price(offer.price)], [["unlockRequirement", "Unlock Requirement"], requirements(offer.requirements)]] });
      }
      const droppers = fields.entries(["droppedBy", "Dropped by"]);
      for (const row of drops.get(key) ?? []) {
        const { min, max } = lootQuantity(row);
        droppers.push({ key: endpointKey(row.owner), subject: resolve(row.owner),
          withheld: tainted(row.owner) || conditionWithheld(row.conditionIds), attrs: [
            [COUNT, range(min, max, "count")], [["chance", "Listed chance"], quantity(optionalChance(row.rawRate), "percent")],
            [["lootListChance", "Loot list roll chance"], quantity(tableChanceOf(row), "percent")],
            [["requirements", "Requirements"], requirements(requirementsFor(row.conditionIds, conditionMap, resolve))],
          ] });
      }
      const materials = fields.entries(["craftMaterials", "Crafting materials"]);
      const products = fields.entries(["craftProducts", "Crafting products"]);
      for (const recipe of page.recipes) {
        const { materials: inputs, product } = craftRecipeRows(recipes.get(recipe) ?? []);
        for (const row of inputs) materials.push({ key: keyOf(recipe, endpointKey(row.item)), subject: resolve(row.item),
          withheld: excluded.has(recipe) || tainted(row.item), attrs: [[COUNT, quantity(Math.max(0, row.count), "count")]] });
        if (product) products.push({ key: keyOf(recipe, endpointKey(product.item)), subject: resolve(product.item),
          withheld: excluded.has(recipe) || tainted(product.item), attrs: [[COUNT, quantity(Math.max(0, product.count), "count")]] });
      }
    }
    if (kind === "skills") {
      const entries = fields.entries(["recipes", "Recipes"]);
      for (const recipe of page.recipes) {
        const entity = entities.get(recipe), product = recipes.get(recipe)?.find((row) => row.role === "product");
        if (!entity?.name) continue;
        entries.push({ key: recipe, subject: resolve({ entityKey: recipe, label: displayName(entity.name) }),
          withheld: excluded.has(recipe) || tainted(product?.item),
          attrs: [[["product", "Product"], refValue(product ? resolve(product.item) : undefined)]] });
      }
    }

    const npc = npcs.get(key);
    if (npc) {
      fields.scalar(["npcType", "NPC type"], namedCategory(npc.npcType === "MOB" ? null : npc.npcType));
      fields.scalar(["creatureType", "Creature type"], namedCategory(npc.creatureType));
      fields.scalar(["faction", "Faction"], guarded(refValue(npc.faction ? resolve(npc.faction) : undefined)));
      const stats = fields.entries(["stats", "Stats"]);
      for (const row of shownNpcStats(recordStats(npc))) stats.push({ key: endpointKey(row.stat), subject: resolve(row.stat), withheld: tainted(row.stat),
        attrs: [[AMOUNT, quantity(row.amount, row.isPercent ? "percent" : "number")],
          [["starting", "Starting"], quantity(row.startingValue, row.isPercent ? "percent" : "number")],
          [["perLevel", "Per Level"], quantity(row.perLevel, row.isPercent ? "percent" : "number")]] });
      const standings = fields.entries(["factionStanding", "Faction standing per kill"]);
      for (const { faction, amount } of npc.factionRewards) standings.push({ key: endpointKey(faction), subject: resolve(faction),
        withheld: tainted(faction), attrs: [[AMOUNT, quantity(amount, "signed")]] });
    }

    const quest = quests.get(key);
    if (quest) {
      fields.scalar(["minimumLevel", "Minimum level"], quantity(optionalCount(quest.levelRequirement)));
      fields.scalar(["experience", "Experience"], quantity(optionalCount(quest.experience)));
      fields.scalar(["objective", "Objective"], authoredText(quest.objectiveText));
      fields.scalar(["completion", "On Completion"], authoredText(quest.completedDescription));
      fields.scalar(["repeatable", "Repeatable"], quest.repeatable ? bool(true) : null);
      fields.scalar(["activeFor", "Active for"], quantity(quest.worldQuest?.availableSeconds, "seconds"));
      fields.scalar(["afterCompletion", "After completion"], quantity(quest.worldQuest?.cooldownAfterCompletionSeconds, "seconds"));
      fields.scalar(["afterExpiry", "After expiry"], quantity(quest.worldQuest?.cooldownAfterExpirySeconds, "seconds"));
    }
    if (kind === "quests" && relations.quests) {
      for (const field of Object.values(QUEST_REWARDS)) fields.entries(field);
      for (const row of rewards.get(key) ?? []) {
        const reward = questReward(row, resolve);
        if (!reward || !row.counterpart) continue;
        const field = QUEST_REWARDS[row.kind as keyof typeof QUEST_REWARDS];
        fields.entries(field).push({ key: keyOf(row.rewardType ?? "", endpointKey(row.counterpart)), subject: reward.counterpart,
          withheld: tainted(row.counterpart), attrs: [[COUNT, quantity(reward.count, "count")]] });
      }
    }
    if (place) {
      fields.scalar(["placeType", "Place type"], namedCategory(place.placeType));
      fields.scalar(["levelRange", "Levels"], range(place.levelRange?.min, place.levelRange?.max));
    }
    const property = properties.get(key);
    if (property) {
      const projected = propertyFacts(property, resolve);
      fields.scalar(["propertyType", "Property type"], namedCategory(projected.propertyType));
      fields.scalar(["purchasePrice", "Purchase price"], guarded(price(projected.price)));
      fields.scalar(["sellPrice", "Sell price"], guarded(price(projected.sellPrice)));
      fields.scalar(["income", "Income"], guarded(price(projected.income)));
      fields.scalar(["incomeInterval", "Income interval"], tainted(projected.income) ? blocked : quantity(projected.incomeInterval, "seconds"));
    }
    const set = sets.get(key);
    if (set) {
      const pieces = fields.entries(["pieces", "Set Pieces"]);
      for (const member of set.members) pieces.push({ key: endpointKey(member), subject: resolve(member), withheld: tainted(member), attrs: [] });
      fields.supported.add("setBonuses");
      for (const tier of gearSetTiers(set, resolve)) addStats(fields.entries(["setBonuses", "Set Bonuses"], { threshold: tier.equipped }), tier.stats);
    }
    if (mechanics?.kind === "classes" || mechanics?.kind === "races") {
      const race = mechanics.kind === "races" ? selectedRaceStats(mechanics.details.statCapture) : undefined;
      const field = [mechanics.kind === "classes" ? "classStats" : "raceStats", "Stats"] as const;
      if (mechanics.kind === "races" && !race?.complete) fields.unavailable.set(...field);
      else {
        const stats = fields.entries(field);
        const custom = mechanics.kind === "classes" ? mechanics.details.customStats : race?.rows ?? [];
        for (const { statKey, starting, growth, percentModifier } of statContributionValues(custom)) {
          const stat = statRef(statKey);
          if (stat?.kind !== "stats" || !stat.slug) continue;
          const definition = progression.get(statKey);
          const unit = percentModifier || (definition?.kind === "stats" && definition.details.isPercentStat) ? "percent" : "number";
          stats.push({ key: `${statKey}:${percentModifier}`, subject: stat,
            attrs: [[["starting", "Starting"], quantity(starting, unit)], [["perLevel", "Per Level"], quantity(growth, unit)]] });
        }
      }
    } else if (mechanics?.kind === "effects") {
      const effect = mechanics.details;
      fields.scalar(["effectType", "Effect type"], namedCategory(effect.effectType.name));
      fields.scalar(DURATION, effect.isState && effect.duration > 0 ? quantity(effect.duration, "seconds") : effect.isState && effect.endless ? category("Until removed") : null);
      fields.scalar(["stackLimit", "Stack limit"], quantity(effect.stackLimit > 1 ? effect.stackLimit : null));
      fields.scalar(["pulses", "Pulses"], quantity(effect.pulses > 1 ? effect.pulses : null));
      for (const field of [DAMAGE_TYPE, DAMAGE_CATEGORY, SCALING]) fields.supported.add(field[0]);
      for (const rank of effect.ranks) {
        const scope = { rank: rank.rank + 1 };
        const scaling = rankScaling(effect, rank, { resolve });
        const { mainType, category: damageCategory } = effectTypes(rank, scaling);
        const hidden = tainted(rank);
        fields.scalar(DAMAGE_TYPE, hidden ? blocked : category(mainType), scope);
        fields.scalar(DAMAGE_CATEGORY, hidden ? blocked : category(damageCategory), scope);
        if (hidden) fields.scalar(SCALING, blocked, scope);
        else if (scaling && rank.scaling === undefined) {
          fields.scalar(SCALING, blocked, scope);
          fields.unavailable.set(...SCALING);
        } else fields.scalar(SCALING, guarded(formulaValue(scaling)), scope);
      }
    } else if (mechanics?.kind === "abilities") {
      const ability = mechanics.details;
      fields.scalar(["requiresRangedWeapon", "Requires a ranged weapon"], ability.requiresRangedWeapon ? bool(true) : null);
      for (const field of [...Object.values(ABILITY_FIELDS), APPLICATIONS]) fields.supported.add(field[0]);
      for (const rank of ability.ranks) {
        const scope = { rank: rank.rank + 1 }, field = ABILITY_FIELDS;
        const hiddenRequirements = rank.conditionId !== null && conditionWithheld([rank.conditionId]);
        const scalar = (label: FieldLabel, value: UpdateValue | null) => fields.scalar(label, hiddenRequirements ? blocked : value, scope);
        scalar(field.activation, namedCategory(rank.activationType.name));
        scalar(field.cast, quantity(positive(rank.castTime), "seconds"));
        scalar(field.channel, quantity(positive(rank.channelTime), "seconds"));
        scalar(field.range, rank.maxRange > 0 ? range(Math.max(0, rank.minRange), rank.maxRange, "metres") : null);
        scalar(field.target, namedCategory(rank.targetType.name));
        scalar(field.cooldown, quantity(positive(rank.cooldown), "seconds"));
        scalar(field.global, bool(rank.usesGlobalCooldown));
        scalar(field.area, quantity(positive(rank.areaRadius), "metres"));
        scalar(field.cone, quantity(positive(rank.coneDegree), "degrees"));
        scalar(field.coneRange, quantity(positive(rank.coneRange), "metres"));
        scalar(field.projectiles, quantity(positive(rank.projectileCount), "count"));
        scalar(field.units, quantity(positive(rank.maxUnitsHit), "count"));
        const applications = fields.entries(APPLICATIONS, scope);
        for (const role of ["ability", "casterAbility"] as const) for (const entry of appliedRankEffects(rank, role)) {
          const subject = resolve(entry.effect);
          if (!isEntityRef(subject) || !subject.slug || !isNamedEffect(subject.name)) continue;
          const outcome = progression.get(subject.key);
          const details = appliedEffectContext(outcome?.kind === "effects" ? outcome.details : undefined, entry.rank);
          applications.push({ key: keyOf(role, subject.key), subject, applied: { effect: subject.key, rank: entry.rank + 1 },
            context: [DURATION, details.endless ? category("Ongoing") : quantity(details.durationSeconds, "seconds")],
            withheld: hiddenRequirements || tainted([entry.effect, details.rank]), attrs: [
              [EFFECT_RANK, quantity(entry.rank + 1)], [["chance", "Chance"], quantity(entry.chance, "chancePerHit")],
              [["target", "Target"], { kind: "effectTarget", target: categoryLabel(entry.target.name) }],
              [AUTHORED_DELAY, quantity(positive(entry.delay), "seconds")],
            ] });
        }
      }
    }
    return fields;
  };
}
