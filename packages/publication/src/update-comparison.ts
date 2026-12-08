import type { CatalogEndpoint, CatalogEntityRow, CatalogFacts, CatalogRelations, CatalogStatValue } from "@afallon/contracts/catalog";
import { categoryLabel, type PublicPageKind, type PublicSearchEntry, type StaticDocument, type StaticUpdate } from "@afallon/contracts/public";
import { classStatValues } from "./documents/classes";
import { baseName, groupEntities } from "./grouping";
import { displayName, plainText } from "./text";

type ComparisonResult = Pick<StaticUpdate, "changes" | "coverage">;
type PageChange = StaticUpdate["changes"][number];
type PageLink = NonNullable<PageChange["link"]>;
type ChangeFact = PageChange["facts"][number];

export interface ComparisonPage {
  link: PageLink;
  name: string;
  members: string[];
  recipes: string[];
}
export interface ComparisonCohort {
  pages: ComparisonPage[];
  excluded: ReadonlySet<string>;
}

type ComparisonDocument =
  | { kind: "npcs"; document: { ref: PublicSearchEntry["ref"]; variants: { key: string }[] } }
  | { kind: "abilities"; document: { ref: PublicSearchEntry["ref"]; versions: { keys: string[] }[] } }
  | { kind: "items"; document: { ref: PublicSearchEntry["ref"]; crafting?: { recipe: { key: string | null } } } }
  | { kind: "skills"; document: { ref: PublicSearchEntry["ref"]; recipes: { recipe: { key: string | null } }[] } };

export function comparisonPage(entry: Pick<PublicSearchEntry, "ref">, value: StaticDocument | ComparisonDocument): ComparisonPage {
  const { key, name, slug } = entry.ref;
  if (!slug || key !== value.document.ref.key || slug !== value.document.ref.slug || entry.ref.kind !== value.kind) {
    throw new Error(`Comparison search entry does not match its public document: ${key}.`);
  }
  const members = value.kind === "npcs" ? value.document.variants.map((row) => row.key)
    : value.kind === "abilities" ? value.document.versions.flatMap((row) => row.keys) : [];
  const recipes = value.kind === "items" ? [value.document.crafting?.recipe.key]
    : value.kind === "skills" ? value.document.recipes.map((recipe) => recipe.recipe.key) : [];
  return { link: { key, slug, kind: value.kind }, name, members: [...new Set([key, ...members])],
    recipes: recipes.filter((recipe): recipe is string => typeof recipe === "string") };
}

type ComparisonFacts = Pick<CatalogFacts, "items" | "npcs" | "quests" | "places" | "properties" | "recipes" | "gearSets" | "abilities" | "progression">;
type ComparisonRelations = Pick<CatalogRelations, "vendors" | "quests" | "drops">;
type Input = {
  cohort: ComparisonCohort;
  catalog: { entities: { records: CatalogEntityRow[] }; facts: { records: ComparisonFacts }; relations: { records: ComparisonRelations } };
};
type Value = { key: string; label: string };
type Fields = Map<string, Value[]>;
type SelectedPage = ComparisonPage & { records: CatalogEntityRow[] };

function clean(value: string): string {
  return plainText(value).normalize("NFKC").replaceAll(/[‘’]/gu, "'").replaceAll(/\s+/gu, " ").trim();
}

function selectPages(cohort: ComparisonCohort, entities: Map<string, CatalogEntityRow>, excluded: ReadonlySet<string>): SelectedPage[] {
  return cohort.pages.flatMap((page) => {
    const records = page.members.flatMap((key) => {
      const entity = entities.get(key);
      return entity && !excluded.has(key) ? [entity] : [];
    });
    if (!records.length) return [];
    const name = excluded.has(page.link.key) ? groupEntities(records).find((group) => group.kind === page.link.kind)?.name : page.name;
    return name ? [{ ...page, name, records }] : [];
  });
}

function add(fields: Fields, label: string, value: string | number | null | undefined, identity: readonly (string | number)[] = []): void {
  if (value === undefined) return;
  let values = fields.get(label);
  if (!values) fields.set(label, values = []);
  if (value !== null) {
    const name = clean(String(value));
    if (name) values.push({ key: JSON.stringify(identity), label: name });
  }
}

function sourceFacts(records: ComparisonRelations, facts: ComparisonFacts, visible: ReadonlySet<string>, endpoint: (ref: CatalogEndpoint | null) => Value | null) {
  const byEntity = new Map<string, Fields>();
  const fields = (key: string) => {
    let value = byEntity.get(key);
    if (!value) byEntity.set(key, value = new Map());
    return value;
  };
  if (records.vendors.length) for (const { entityKey } of facts.items) if (visible.has(entityKey)) add(fields(entityKey), "Merchants", null);
  for (const row of records.vendors) {
    if (!row.item.entityKey || !visible.has(row.item.entityKey) || !row.npc.entityKey) continue;
    const merchant = endpoint(row.npc), currency = endpoint(row.currency), item = endpoint(row.item);
    if (!merchant || !item || (row.currency && !currency)) continue;
    const price = `${Math.max(0, row.cost)}${currency ? ` ${currency.label}` : ""}`;
    add(fields(row.item.entityKey), "Merchants", `${merchant.label}: ${price}`, [merchant.key, currency?.key ?? ""]);
  }
  if (records.drops.some((row) => row.context === "npc")) for (const { entityKey } of facts.items) if (visible.has(entityKey)) add(fields(entityKey), "Creature drops", null);
  for (const row of records.drops) {
    if (row.context !== "npc" || !row.item.entityKey || !visible.has(row.item.entityKey) || !row.owner.entityKey) continue;
    const owner = endpoint(row.owner);
    if (!owner) continue;
    const quantity = row.min === null ? "" : `, ${range(row.min, row.max)}`;
    const chance = row.displayedChance === null ? "" : `, ${row.displayedChance}%`;
    const tableRate = row.tableRate !== null && row.tableRate < 100 ? ` (${row.tableRate}% table chance)` : "";
    add(fields(row.item.entityKey), "Creature drops", `${owner.label}${quantity}${chance}${tableRate}`, [owner.key]);
  }
  if (records.quests.some((row) => row.kind === "reward" || row.kind === "rewardChoice")) for (const { entityKey } of facts.quests) if (visible.has(entityKey)) {
    for (const label of ["Rewards", "Reward choices", "Items given"]) add(fields(entityKey), label, null);
  }
  for (const row of records.quests) {
    if (!row.quest.entityKey || !visible.has(row.quest.entityKey)) continue;
    const label = row.kind === "reward" ? "Rewards" : row.kind === "rewardChoice" ? "Reward choices" : row.kind === "itemGiven" ? "Items given" : null;
    const target = label ? endpoint(row.counterpart) : null;
    if (label && target) add(fields(row.quest.entityKey), label, row.count === null ? target.label : `${row.count} × ${target.label}`, [row.rewardType ?? "", target.key]);
  }
  return byEntity;
}

const range = (min: number | null, max: number | null): string | null => min === null ? null : max === null || min === max ? String(min) : `${min} to ${max}`;

const gapsByKind: Partial<Record<PublicPageKind, readonly string[]>> = {
  items: ["Weight", "Other ways to get items", "Item use and equipment requirements"],
  npcs: ["NPC abilities and behavior"],
  quests: ["Quest objectives and requirements"],
  places: ["Map and world interactions"],
  abilities: ["Ability use requirements"],
  classes: ["Other class progression"],
  skills: ["Skill progression"],
  races: ["Race progression"],
  effects: ["Other effect behavior"],
  stats: ["Stat behavior"],
  craftingStations: ["Crafting station requirements"],
  gatheringNodes: ["Gathering nodes"],
  mechanics: ["Mechanics guides"],
};

function project(input: Input, candidates: Map<string, CatalogEntityRow>, excluded: ReadonlySet<string>, withheldText: RegExp | null) {
  const pages = selectPages(input.cohort, candidates, excluded);
  const byMember = new Map(pages.flatMap((page) => page.records.map((record) => [record.entityKey, page] as const)));
  const publicNames = new Map(pages.flatMap((page) => page.records.map((record) => [record.entityKey, page.name] as const)));
  const visible = new Set(publicNames.keys());
  const endpoint = (ref: CatalogEndpoint | null): Value | null => {
    if (!ref || (ref.entityKey !== null && excluded.has(ref.entityKey))) return null;
    const label = displayName(ref.entityKey === null ? ref.label : (publicNames.get(ref.entityKey) ?? candidates.get(ref.entityKey)?.name ?? ref.label ?? ""));
    return label && !/^[\w]+:-?\d+$/.test(label) && !withheldText?.test(label) ? { key: ref.entityKey ?? label, label } : null;
  };
  const facts = input.catalog.facts.records;
  const byRecord = sourceFacts(input.catalog.relations.records, facts, visible, endpoint);
  const text = (value: string | null) => value !== null && withheldText?.test(clean(value)) ? undefined : value;
  const stats = (fields: Fields, label: string, values: readonly CatalogStatValue[]) => {
    add(fields, label, null);
    for (const { stat, amount, isPercent } of values) {
      const target = endpoint(stat);
      if (target) add(fields, label, `${target.label}: ${amount}${isPercent ? "%" : ""}`, [target.key]);
    }
  };
  const named = (fields: Fields, label: string, ref: CatalogEndpoint | null) => {
    const target = endpoint(ref);
    add(fields, label, target?.label ?? null, target ? [target.key] : []);
  };
  const price = (fields: Fields, label: string, amount: number | null, ref: CatalogEndpoint | null) => {
    const currency = endpoint(ref);
    if (!ref || currency) add(fields, label, amount === null ? null : `${amount}${currency ? ` ${currency.label}` : ""}`, currency ? [currency.key] : []);
  };
  for (const page of pages) for (const row of page.records) {
    const key = row.entityKey;
    let fields = byRecord.get(key);
    if (!fields) byRecord.set(key, fields = new Map());
    add(fields, "Name", baseName(row, page.link.kind));
    add(fields, "Description", text(row.description));
  }
  for (const row of facts.items) {
    const fields = byRecord.get(row.entityKey);
    if (!fields) continue;
    for (const [label, value] of [["Rarity", row.rarity], ["Item type", row.itemType], ["Armor type", row.armorType], ["Weapon type", row.weaponType], ["Slot", row.weaponSlot ?? row.armorSlot]] as const) add(fields, label, value ? categoryLabel(value) : null);
    add(fields, "Attack speed", row.attackSpeed && row.attackSpeed > 0 ? `${row.attackSpeed} s` : null);
    add(fields, "Damage", range(row.minDamage, row.maxDamage));
    add(fields, "Required level", row.levelRequirement);
    add(fields, "Stack limit", row.stackLimit);
    price(fields, "Sell price", row.sellPrice, row.sellCurrency);
    stats(fields, "Stats", row.stats);
    stats(fields, "Gem stats", row.gem?.stats ?? []);
    add(fields, "Random stats", null);
    for (const stat of row.randomStats) {
      const target = endpoint(stat.stat);
      if (target) add(fields, "Random stats", `${target.label}: ${range(stat.min, stat.max)}${stat.isPercent ? "%" : ""}${stat.chance === null ? "" : ` (${stat.chance}% chance)`}`, [target.key]);
    }
  }
  for (const row of facts.npcs) {
    const fields = byRecord.get(row.entityKey);
    if (!fields) continue;
    add(fields, "NPC type", row.npcType);
    add(fields, "Creature type", row.creatureType);
    named(fields, "Faction", row.faction);
    stats(fields, "Stats", row.stats);
    add(fields, "Faction rewards", null);
    for (const reward of row.factionRewards) {
      const faction = endpoint(reward.faction);
      if (faction) add(fields, "Faction rewards", `${faction.label}: ${reward.amount}`, [faction.key]);
    }
  }
  for (const row of facts.quests) {
    const fields = byRecord.get(row.entityKey);
    if (!fields) continue;
    add(fields, "Required level", row.levelRequirement);
    add(fields, "Experience", row.experience);
    add(fields, "Completion text", text(row.completedDescription));
    add(fields, "Objective text", text(row.objectiveText));
    add(fields, "Repeatable", row.repeatable ? "Yes" : "No");
    if (row.worldQuest) {
      add(fields, "World quest duration", `${row.worldQuest.availableSeconds} s`);
      add(fields, "Cooldown after completion", `${row.worldQuest.cooldownAfterCompletionSeconds} s`);
      add(fields, "Cooldown after expiry", `${row.worldQuest.cooldownAfterExpirySeconds} s`);
    }
  }
  for (const row of facts.places) {
    const fields = byRecord.get(row.entityKey);
    if (!fields) continue;
    add(fields, "Place type", categoryLabel(row.placeType));
    add(fields, "Guide description", text(row.guideDescription));
    add(fields, "Level range", range(row.levelRange?.min ?? null, row.levelRange?.max ?? null));
  }
  for (const row of facts.properties) {
    const fields = byRecord.get(row.entityKey);
    if (!fields) continue;
    price(fields, "Purchase price", row.purchasePrice, row.currency);
    price(fields, "Sell price", row.sellPrice, row.currency);
    price(fields, "Income", row.income, row.currency);
    add(fields, "Income interval", row.incomeInterval === null ? null : `${row.incomeInterval} s`);
  }
  for (const row of facts.gearSets) {
    const fields = byRecord.get(row.entityKey);
    if (!fields) continue;
    add(fields, "Set items", null);
    for (const member of row.members) {
      const target = endpoint(member);
      if (target) add(fields, "Set items", target.label, [target.key]);
    }
    for (const tier of row.tiers) stats(fields, `Set bonus at ${tier.equipped} items`, tier.stats);
  }
  for (const ability of facts.abilities) {
    const fields = byRecord.get(ability.entityKey);
    if (!fields) continue;
    add(fields, "Ability ranks", ability.ranks.length);
    for (const rank of ability.ranks) add(fields, `Rank ${rank.rankIndex + 1} tooltip`, text(rank.lines.map((line) => line.spans.map((span) => span.text).join("")).join(" ")));
  }
  const percentStats = new Set(facts.progression.facts.flatMap((fact) => fact.kind === "stats" && fact.details.isPercentStat ? [fact.entityKey] : []));
  for (const row of facts.progression.facts) {
    const fields = byRecord.get(row.entityKey);
    if (!fields) continue;
    if (row.kind === "classes") {
      add(fields, "Stat growth", null);
      const byStat = new Map([...row.details.stats, ...row.details.customStats].map(({ stat }) => [stat.entityKey, stat]));
      for (const [key, stat] of byStat) {
        if (key === null || !visible.has(key)) continue;
        const values = classStatValues(row.details, key), target = endpoint(stat);
        if (!values || !target) continue;
        const unit = values.isPercent || percentStats.has(key) ? "%" : "";
        add(fields, "Stat growth", `${target.label}: ${values.starting}${unit}, ${values.growth}${unit} per level`, [key]);
      }
    } else if (row.kind === "effects") {
      add(fields, "Persistent", row.details.isPersistent ? "Yes" : "No");
      add(fields, "Duration", row.details.endless ? "Endless" : `${row.details.duration} s`);
      add(fields, "Stack limit", row.details.stackLimit);
      for (const rank of row.details.ranks) {
        const prefix = `Rank ${rank.rank + 1}`;
        if (["InstantDamage", "DamageOverTime"].includes(row.details.effectType.name)) {
          add(fields, `${prefix} damage type`, categoryLabel(rank.customDamageType?.trim() || rank.damageType.name));
        }
        if (rank.scaling === undefined) continue;
        const scaling = `${prefix} scaling`;
        add(fields, scaling, null);
        for (const term of rank.scaling) {
          const target = endpoint(term.stat);
          if (target) add(fields, scaling, `${term.coefficientPercent}% of ${target.label}`, [target.key]);
        }
      }
    } else if (row.kind === "abilities") {
      for (const rank of row.details.ranks) {
        const label = `Rank ${rank.rank + 1} applied effects`;
        add(fields, label, null);
        for (const applied of [...rank.effectsApplied, ...rank.casterEffectsApplied]) {
          const key = applied.effect.entityKey;
          if (key === null || !visible.has(key)) continue;
          const effect = endpoint(applied.effect);
          if (effect) add(fields, label, `${effect.label} (rank ${applied.rank + 1}, ${categoryLabel(applied.target.name)}, ${applied.chance}%)`, [effect.key]);
        }
      }
    }
  }
  const recipes = new Map(facts.recipes.map((recipe) => [recipe.entityKey, recipe]));
  for (const page of pages) {
    const fields = byRecord.get(page.records[0]!.entityKey)!;
    if ((page.link.kind === "items" || page.link.kind === "skills") && recipes.size) {
      add(fields, "Crafting materials", null);
      add(fields, "Crafting products", null);
      for (const key of page.recipes) {
        if (excluded.has(key)) continue;
        const recipe = recipes.get(key), name = displayName(candidates.get(key)?.name ?? "");
        if (!recipe || !name) continue;
        for (const rank of recipe.ranks) {
          const prefix = `${name}${recipe.ranks.length > 1 ? ` (rank ${rank.rank})` : ""}`;
          for (const row of rank.materials) {
            const item = endpoint(row.item);
            if (item) add(fields, "Crafting materials", `${prefix}: ${row.count} × ${item.label}`, [key, rank.rank, item.key]);
          }
          for (const row of rank.products) {
            const item = endpoint(row.item);
            if (item) add(fields, "Crafting products", `${prefix}: ${row.count} × ${item.label}${row.chance === 100 ? "" : ` (${row.chance}% chance)`}`, [key, rank.rank, item.key]);
          }
        }
      }
    }
  }
  return { pages, byMember, byRecord };
}

const render = (values: Value[]) => [...new Map(values.map((value) => [`${value.key}\0${value.label}`, value.label])).values()].sort((a, b) => a.localeCompare(b));
const same = (left: readonly string[], right: readonly string[]) => left.length === right.length && left.every((value, i) => value === right[i]);

export function comparePublishedCatalogs(previous: Input, current: Input, serving: ComparisonCohort): ComparisonResult {
  const excluded = new Set([...previous.cohort.excluded, ...current.cohort.excluded, ...serving.excluded]);
  const oldEntities = new Map(previous.catalog.entities.records.map((row) => [row.entityKey, row]));
  const newEntities = new Map(current.catalog.entities.records.map((row) => [row.entityKey, row]));
  const availableNames = new Set<string>(), withheldNames = new Set<string>();
  for (const entities of [oldEntities, newEntities]) for (const row of entities.values()) {
    const name = clean(row.name ?? "").toLowerCase();
    if (name) (excluded.has(row.entityKey) ? withheldNames : availableNames).add(name);
  }
  const names = [...withheldNames].filter((name) => !availableNames.has(name)).map((name) => name.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&"));
  const withheldText = names.length ? new RegExp(`(?<![\\p{L}\\p{N}])(?:${names.join("|")})(?![\\p{L}\\p{N}])`, "iu") : null;
  const before = project(previous, oldEntities, excluded, withheldText), after = project(current, newEntities, excluded, withheldText);
  const servingPages = new Map<string, PageLink>();
  for (const page of serving.pages) if (!excluded.has(page.link.key)) {
    for (const member of page.members) if (!excluded.has(member)) servingPages.set(member, page.link);
  }
  const oldKinds = new Set(before.pages.map((page) => page.link.kind));
  const changes: PageChange[] = [];
  const compared = new Map<PublicPageKind, number>();
  const gaps = new Map<PublicPageKind, Set<string>>();
  function gap(kind: PublicPageKind, label: string) {
    let labels = gaps.get(kind);
    if (!labels) gaps.set(kind, labels = new Set());
    labels.add(label);
  }
  for (const page of [...previous.cohort.pages, ...current.cohort.pages]) {
    if (page.members.every((key) => excluded.has(key))) continue;
    for (const label of gapsByKind[page.link.kind] ?? []) gap(page.link.kind, label);
  }
  for (const page of after.pages) {
    const kind = page.link.kind;
    const linked = [...new Set(page.records.map((row) => servingPages.get(row.entityKey)).filter((link) => link !== undefined))];
    const link = linked.length === 1 ? linked[0] : undefined;
    const matched = page.records.filter((row) => before.byMember.has(row.entityKey));
    if (!matched.length) {
      if (page.records.every((row) => !oldEntities.has(row.entityKey))) {
        if (oldKinds.has(kind)) changes.push({ status: "added", kind, name: page.name, ...(link && { link }), facts: [] });
        else gap(kind, "Published pages");
      }
      continue;
    }
    compared.set(kind, (compared.get(kind) ?? 0) + 1);
    const oldPages = new Set(matched.map((row) => before.byMember.get(row.entityKey)!));
    const oldMembers = [...new Map([...oldPages].flatMap((old) => old.records.map((row) => [row.entityKey, row] as const))).values()]
      .filter((row) => after.byMember.has(row.entityKey) || !newEntities.has(row.entityKey));
    const newMembers = page.records.filter((row) => before.byMember.has(row.entityKey) || !oldEntities.has(row.entityKey));
    const facts: ChangeFact[] = [];
    if (!same(oldMembers.map((row) => row.entityKey).sort(), newMembers.map((row) => row.entityKey).sort())) {
      const names = (members: CatalogEntityRow[]) => members.map((row) => baseName(row, kind)).sort();
      facts.push({ label: "Page members", before: names(oldMembers), after: names(newMembers) });
    }
    for (const row of matched) {
      const old = before.byRecord.get(row.entityKey)!, next = after.byRecord.get(row.entityKey)!;
      for (const label of new Set([...old.keys(), ...next.keys()])) {
        const left = old.get(label), right = next.get(label);
        if (!left || !right) { gap(kind, label); continue; }
        const prior = render(left), candidate = render(right);
        if (!same(prior, candidate)) facts.push({ label: matched.length > 1 ? `${baseName(row, kind)}: ${label}` : label, before: prior, after: candidate });
      }
    }
    if (facts.length) changes.push({ status: "changed", kind, name: page.name, ...(link && { link }), facts });
  }
  for (const page of before.pages) if (page.records.every((row) => !newEntities.has(row.entityKey))) {
    changes.push({ status: "removed", kind: page.link.kind, name: page.name, facts: [] });
  }
  changes.sort((a, b) => a.status.localeCompare(b.status) || a.kind.localeCompare(b.kind) || a.name.localeCompare(b.name));
  return { changes, coverage: {
    compared: [...compared].sort(([a], [b]) => a.localeCompare(b)).map(([kind, count]) => ({ kind, count })),
    gaps: [...gaps].sort(([a], [b]) => a.localeCompare(b)).map(([kind, facts]) => ({ kind, facts: [...facts].sort() })),
  } };
}
