import type { CatalogEndpoint, CatalogEntityRow, CatalogFacts, CatalogRelations } from "@afallon/contracts/catalog";
import type { PublicationExclusion, UnreleasedContentGroup, UnreleasedExclusion } from "@afallon/contracts/public";
import { selectedRaceStats } from "./documents/stat-contributions";

/**
 * Unreleased content groups. A provider edge `A -> B` means that A makes B available to a player: a giver its quest, a
 * quest its rewards, a merchant its stock. The publication withholds each reviewed seed and every record that only
 * withheld records provide. A record with no known provider is never withheld for that reason, because source capture
 * is incomplete.
 */

/** The provider of everything that the world itself holds: placements, spawners, world loot, and similar sources. */
export const WORLD = "@world";

export interface ProviderGraphInput {
  entities: readonly CatalogEntityRow[];
  facts: CatalogFacts;
  /** The relations before exclusion, so that every provider counts. */
  relations: CatalogRelations;
  /** The NPCs that a spawner can spawn. */
  spawnCandidates: ReadonlySet<string>;
}

export interface ProviderGraph {
  /** The providers of each record. */
  providers: ReadonlyMap<string, ReadonlySet<string>>;
  /** The records that each record provides. */
  provides: ReadonlyMap<string, ReadonlySet<string>>;
}

// Every place in the catalog facts and relations where a value names a catalog record. A path is either covered by an
// extractor below, which turns it into provider edges, or listed here as a reference that makes nothing available.
// A catalog path outside both lists fails the publication, so a new reference cannot silently change what is withheld.
const PROVIDER_PATHS = new Set([
  "facts.adventurerInviteEffects[].adventurer.entityKey", "facts.adventurerInviteEffects[].effect.entityKey", "facts.adventurerInviteEffects[].firstRank.pet.entityKey",
  "facts.adventurerItems[].adventurer.entityKey", "facts.adventurerItems[].itemKey",
  "facts.adventurerWorld.arrivals[].adventurer.entityKey",
  "facts.clothDrops.tiers[].item.entityKey",
  "facts.corruption.dungeons[].lootTables[].entityKey", "facts.corruption.dungeons[].token.entityKey", "facts.corruption.token.entityKey", "facts.corruption.heart.entityKey",
  "facts.dungeonFinder.supplyPack.entityKey",
  "facts.gatheringNodes[].lootTable.entityKey",
  "facts.gearSets[].tiers[].stats[].stat.entityKey",
  "facts.itemLootTables[].entries[].item.entityKey",
  "facts.items[].currency.entityKey", "facts.items[].enchantment.entityKey", "facts.items[].gameActions[].target.entityKey",
  "facts.items[].gem.stats[].stat.entityKey", "facts.items[].randomStats[].stat.entityKey", "facts.items[].stats[].stat.entityKey",
  "facts.npcs[].abilityPhases[].abilities[].ability.entityKey", "facts.npcs[].linkedNpc.entityKey",
  "facts.ownerGameActions[].owner.entityKey", "facts.ownerGameActions[].target.entityKey",
  "facts.progression.appliers[].effect", "facts.progression.appliers[].source.entityKey",
  "facts.progression.facts[].details.autoAttackAbility.entityKey", "facts.progression.facts[].details.customStats[].stat.entityKey",
  "facts.progression.facts[].details.offeredClasses[].entityKey", "facts.progression.facts[].details.onHitEffects[].effect.entityKey",
  "facts.progression.facts[].details.statCapture.inline.rows[].stat.entityKey",
  "facts.progression.facts[].details.statCapture.template.stats.rows[].stat.entityKey",
  "facts.progression.facts[].details.ranks[].casterEffectsApplied[].effect.entityKey", "facts.progression.facts[].details.ranks[].effectsApplied[].effect.entityKey",
  "facts.progression.facts[].details.ranks[].lootTable.entityKey", "facts.progression.facts[].details.ranks[].nestedEffects[].effect.entityKey", "facts.progression.facts[].details.ranks[].pet.entityKey",
  "facts.progression.facts[].details.ranks[].statEffects[].stat.entityKey", "facts.progression.facts[].details.ranks[].teleportScene.entityKey",
  "facts.progression.facts[].details.startItems[].item.entityKey", "facts.progression.facts[].details.stats[].stat.entityKey",
  "facts.progression.facts[].details.tiers[].stats[].stat.entityKey",
  "facts.progression.learners[].ability", "facts.progression.learners[].owner.entityKey", "facts.progression.learners[].source.entityKey",
  "facts.progression.links[].owner", "facts.progression.links[].target.entityKey",
  "facts.progression.offeredClasses[]",
  "facts.progression.spellbookNodes[].book", "facts.progression.spellbookNodes[].target.entityKey",
  "facts.progression.talentNodes[].target.entityKey", "facts.progression.talentNodes[].tree",
  "facts.questPickups[].item.entityKey", "facts.questPickups[].quest.entityKey",
  "facts.recipes[].ranks[].products[].item.entityKey", "facts.recipes[].skill.entityKey",
  "relations.containers[].item.entityKey", "relations.containers[].place.entityKey",
  "relations.drops[].item.entityKey", "relations.drops[].owner.entityKey",
  "relations.gathers[].item.entityKey",
  "relations.interactions[].item.entityKey", "relations.interactions[].place.entityKey",
  "relations.placements[].roles[].npcEntityKey",
  "relations.quests[].counterpart.entityKey", "relations.quests[].quest.entityKey", "relations.quests[].task.entityKey",
  "relations.quests[].task.target.entityKey", "relations.quests[].worldOffer.pool[].entityKey",
  "relations.recipes[].item.entityKey", "relations.recipes[].recipe.entityKey",
  "relations.transitions[].destinationSceneKey", "relations.transitions[].sourceSceneKey",
  "relations.vendors[].item.entityKey", "relations.vendors[].npc.entityKey",
]);
const NON_PROVIDER_PATHS = new Set([
  // Identities of the records themselves.
  "facts.abilities[].entityKey", "facts.entities[].entityKey", "facts.gearSets[].entityKey", "facts.items[].entityKey", "facts.npcs[].entityKey",
  "facts.places[].entityKey", "facts.progression.facts[].entityKey", "facts.properties[].entityKey", "facts.quests[].entityKey",
  "facts.recipes[].entityKey", "facts.tasks[].entityKey",
  // Classifications, costs, requirements, targets, and descriptions: they name a record without making it available.
  "facts.corruption.dungeons[].bosses[].entityKey", "facts.corruption.dungeons[].scene.entityKey", "facts.corruption.gearStatBonuses[].stat.entityKey",
  "facts.corruption.heartRequirements[].place.entityKey", "facts.corruption.mobStatBonuses[].stat.entityKey",
  "facts.dungeonFinder.dungeons[].entityKey",
  "facts.gatheringNodes[].skill.entityKey", "facts.gatheringNodes[].sources[].spawner.skill.entityKey",
  "facts.gearSets[].members[].entityKey",
  "facts.items[].buyCurrency.entityKey", "facts.items[].gearSet.entityKey", "facts.items[].sellCurrency.entityKey",
  "facts.items[].useConditions[].requirements[].references.effect.entityKey", "facts.items[].useConditions[].requirements[].spans[].endpoint.entityKey",
  "facts.npcs[].adventurer.class.entityKey", "facts.npcs[].adventurer.preferredTree.entityKey", "facts.npcs[].adventurer.race.entityKey",
  "facts.npcs[].adventurer.specialization.blockedAbilities[].entityKey", "facts.npcs[].adventurer.specialization.class.entityKey",
  "facts.npcs[].adventurer.specialization.preferredTree.entityKey", "facts.npcs[].adventurer.specialization.priorityAbilities[].entityKey",
  "facts.npcs[].faction.entityKey", "facts.npcs[].lootSpecialization.stat.entityKey", "facts.npcs[].stats[].stat.entityKey",
  "facts.places[].bosses[].entityKey",
  "facts.progression.facts[].details.ranks[].alteredStat.entityKey", "facts.progression.facts[].details.ranks[].damageStat.entityKey",
  "facts.progression.facts[].details.ranks[].dispelEffect.entityKey", "facts.progression.facts[].details.ranks[].petStatEffects[].npc.entityKey",
  "facts.progression.facts[].details.ranks[].petStatEffects[].stat.entityKey", "facts.progression.facts[].details.ranks[].requiredEffect.entityKey",
  "facts.progression.facts[].details.ranks[].scaling[].stat.entityKey", "facts.progression.facts[].details.relations[].faction.entityKey",
  "facts.progression.facts[].details.skillBonuses[].skill.entityKey", "facts.progression.facts[].details.statBonuses[].penetrationStat.entityKey",
  "facts.progression.facts[].details.statBonuses[].resistanceStat.entityKey", "facts.progression.facts[].details.statBonuses[].stat.entityKey",
  "facts.progression.facts[].details.statCapture.legacy.rows[].stat.entityKey",
  "facts.progression.mechanicsRules[].links[].entityKey",
  "facts.properties[].currency.entityKey",
  "facts.questPickups[].origin.npc.entityKey", "facts.questPickups[].task.entityKey",
  "facts.quests[].dungeon.entityKey",
  "facts.raceStarts[].race.entityKey", "facts.raceStarts[].scene.entityKey",
  "facts.recipes[].ranks[].materials[].item.entityKey", "facts.recipes[].station.entityKey",
  "facts.tasks[].target.entityKey",
  "relations.conditions[].requirements[].requirements[].references.ability.entityKey", "relations.conditions[].requirements[].requirements[].references.class.entityKey",
  "relations.conditions[].requirements[].requirements[].references.currency.entityKey", "relations.conditions[].requirements[].requirements[].references.effect.entityKey",
  "relations.conditions[].requirements[].requirements[].references.item.entityKey", "relations.conditions[].requirements[].requirements[].references.quest.entityKey",
  "relations.conditions[].requirements[].requirements[].references.race.entityKey", "relations.conditions[].requirements[].requirements[].references.recipe.entityKey",
  "relations.conditions[].requirements[].requirements[].references.skill.entityKey", "relations.conditions[].requirements[].requirements[].references.stat.entityKey",
  "relations.conditions[].requirements[].requirements[].spans[].endpoint.entityKey",
  "relations.gatedSources[].subjects[].entityKey",
  "relations.gathers[].skill.entityKey",
  "relations.interactions[].cost.currency.entityKey",
  "relations.placements[].sceneKey",
  "relations.placements[].zone.majorKey", "relations.placements[].zone.minorKey",
  "relations.vendors[].currency.entityKey",
]);

/** The paths of catalog values that name a catalog record and that neither list classifies. */
export function unclassifiedReferencePaths(input: Pick<ProviderGraphInput, "entities" | "facts" | "relations">): string[] {
  const keys = new Set(input.entities.map((entity) => entity.entityKey)), unknown = new Set<string>();
  const walk = (value: unknown, path: string): void => {
    if (typeof value === "string") {
      if (keys.has(value) && !PROVIDER_PATHS.has(path) && !NON_PROVIDER_PATHS.has(path)) unknown.add(path);
    } else if (Array.isArray(value)) for (const item of value) walk(item, `${path}[]`);
    else if (value !== null && typeof value === "object") for (const [field, item] of Object.entries(value)) walk(item, `${path}.${field}`);
  };
  walk(input.facts, "facts");
  walk(input.relations, "relations");
  return [...unknown].sort();
}

const keyOf = (endpoint: CatalogEndpoint | { entityKey: string | null } | null | undefined): string | null => endpoint?.entityKey ?? null;
const REMOVING_ACTION = "Remove";
const lootTableKey = (id: number) => `lootTables:${id}`;

/** Builds the provider graph and fails when a catalog reference has no classification. */
export function buildProviderGraph(input: ProviderGraphInput): ProviderGraph {
  const unknown = unclassifiedReferencePaths(input);
  if (unknown.length) throw new Error(`Catalog references have no provider classification: ${unknown.join(", ")}.`);
  const providers = new Map<string, Set<string>>(), provides = new Map<string, Set<string>>();
  const edge = (from: string | null, to: string | null): void => {
    if (to === null) return;
    const source = from ?? WORLD;
    if (source === to) return;
    (providers.get(to) ?? providers.set(to, new Set()).get(to)!).add(source);
    (provides.get(source) ?? provides.set(source, new Set()).get(source)!).add(to);
  };
  const { facts, relations } = input;

  for (const row of relations.containers) edge(keyOf(row.place), keyOf(row.item));
  for (const row of relations.interactions) edge(keyOf(row.place), keyOf(row.item));
  for (const row of relations.gathers) edge(WORLD, keyOf(row.item));
  for (const row of relations.vendors) edge(keyOf(row.npc), keyOf(row.item));
  for (const row of relations.drops) {
    const table = lootTableKey(row.lootTableId);
    edge(row.context === "world" ? WORLD : keyOf(row.owner), table);
    edge(table, keyOf(row.item));
  }
  for (const row of relations.placements) for (const role of row.roles) edge(WORLD, role.npcEntityKey);
  for (const npc of input.spawnCandidates) edge(WORLD, npc);
  for (const row of relations.transitions) edge(row.sourceSceneKey, row.destinationSceneKey);
  for (const row of relations.recipes) if (row.role === "product") edge(keyOf(row.recipe), keyOf(row.item));
  for (const row of relations.quests) {
    const quest = keyOf(row.quest), counterpart = keyOf(row.counterpart);
    switch (row.kind) {
      case "giver": edge(counterpart, quest); break;
      case "worldOffer": case "objectStart": edge(WORLD, quest); break;
      case "reward": case "rewardChoice": case "itemGiven": edge(quest, counterpart); break;
      // A quest makes the items that its objectives ask for available, not the creatures or places they name.
      case "objective": if (counterpart?.startsWith("items:")) edge(quest, counterpart); break;
      case "turnIn": break;
    }
    if (row.task) edge(quest, row.task.entityKey);
    for (const pooled of row.worldOffer?.pool ?? []) edge(WORLD, keyOf(pooled));
  }

  for (const row of facts.adventurerInviteEffects) {
    edge(keyOf(row.effect), keyOf(row.adventurer));
    edge(keyOf(row.effect), keyOf(row.firstRank?.pet));
  }
  for (const row of facts.adventurerItems) edge(keyOf(row.adventurer), row.itemKey);
  for (const arrival of facts.adventurerWorld?.arrivals ?? []) edge(WORLD, keyOf(arrival.adventurer));
  for (const tier of facts.clothDrops?.tiers ?? []) edge(WORLD, keyOf(tier.item));
  const corruption = facts.corruption;
  if (corruption) {
    for (const dungeon of corruption.dungeons) {
      for (const table of dungeon.lootTables ?? []) edge(WORLD, keyOf(table));
      edge(WORLD, keyOf(dungeon.token));
    }
    edge(WORLD, keyOf(corruption.token));
    edge(WORLD, keyOf(corruption.heart));
  }
  edge(WORLD, keyOf(facts.dungeonFinder?.supplyPack));
  for (const node of facts.gatheringNodes) edge(WORLD, keyOf(node.lootTable));
  for (const set of facts.gearSets) for (const tier of set.tiers) for (const stat of tier.stats) edge(set.entityKey, keyOf(stat.stat));
  for (const table of facts.itemLootTables) for (const entry of table.entries) edge(lootTableKey(table.id), keyOf(entry.item));
  for (const item of facts.items) {
    edge(item.entityKey, keyOf(item.currency));
    edge(item.entityKey, keyOf(item.enchantment));
    for (const action of item.gameActions) if (action.alterAction !== REMOVING_ACTION) edge(item.entityKey, keyOf(action.target));
    for (const stat of [...item.stats, ...item.randomStats, ...item.gem?.stats ?? []]) edge(item.entityKey, keyOf(stat.stat));
  }
  for (const npc of facts.npcs) {
    for (const phase of npc.abilityPhases) for (const ability of phase.abilities) edge(npc.entityKey, keyOf(ability.ability));
    edge(npc.entityKey, keyOf(npc.linkedNpc));
  }
  for (const action of facts.ownerGameActions ?? []) if (action.alterAction !== REMOVING_ACTION) edge(keyOf(action.owner), keyOf(action.target));
  for (const pickup of facts.questPickups ?? []) edge(keyOf(pickup.quest), keyOf(pickup.item));
  for (const recipe of facts.recipes) {
    edge(keyOf(recipe.skill), recipe.entityKey);
    for (const rank of recipe.ranks) for (const product of rank.products) edge(recipe.entityKey, keyOf(product.item));
  }

  const progression = facts.progression;
  for (const fact of progression.facts) {
    const owner = fact.entityKey;
    switch (fact.kind) {
      case "classes": case "skills":
        if (fact.kind === "classes") edge(owner, keyOf(fact.details.autoAttackAbility));
        if (fact.kind === "skills") for (const row of fact.details.stats) edge(owner, keyOf(row.stat));
        for (const row of fact.details.customStats) edge(owner, keyOf(row.stat));
        for (const row of fact.details.startItems) edge(owner, keyOf(row.item));
        break;
      case "stats": for (const row of fact.details.onHitEffects) edge(owner, keyOf(row.effect)); break;
      case "races": {
        for (const row of fact.details.offeredClasses) edge(owner, keyOf(row));
        const stats = selectedRaceStats(fact.details.statCapture);
        if (stats) for (const row of stats.rows) edge(owner, keyOf(row.stat));
        break;
      }
      case "enchantments": for (const tier of fact.details.tiers) for (const row of tier.stats) edge(owner, keyOf(row.stat)); break;
      case "bonuses": for (const rank of fact.details.ranks) for (const row of rank.statEffects) edge(owner, keyOf(row.stat)); break;
      case "abilities": for (const rank of fact.details.ranks) for (const row of [...rank.effectsApplied, ...rank.casterEffectsApplied]) edge(owner, keyOf(row.effect)); break;
      case "effects":
        for (const rank of fact.details.ranks) {
          for (const row of rank.statEffects) edge(owner, keyOf(row.stat));
          for (const row of rank.nestedEffects) edge(owner, keyOf(row.effect));
          for (const reference of [rank.lootTable, rank.pet, rank.teleportScene]) edge(owner, keyOf(reference));
        }
        break;
      case "levels": case "factions": case "treePoints": case "talentTrees": case "spellbooks": case "heroicTier": break;
    }
  }
  for (const applier of progression.appliers) edge(keyOf(applier.source), applier.effect);
  for (const learner of progression.learners) edge(keyOf(learner.source) ?? keyOf(learner.owner), learner.ability);
  for (const link of progression.links) edge(link.owner, keyOf(link.target));
  for (const node of progression.talentNodes) edge(node.tree, keyOf(node.target));
  for (const node of progression.spellbookNodes) edge(node.book, keyOf(node.target));
  for (const key of progression.offeredClasses) edge(WORLD, key);

  return { providers, provides };
}

export interface UnreleasedCheckInput extends ProviderGraphInput {
  groups: readonly UnreleasedContentGroup[];
  /** The reviewed exclusions. A record that they alone provide is withheld only if a seed also provides it. */
  exclusions: readonly PublicationExclusion[];
}

function checkUnreleasedContent(input: UnreleasedCheckInput, graph: ProviderGraph, requireKnownSeeds: boolean) {
  const known = new Set(input.entities.map((entity) => entity.entityKey));
  const groupOfSeed = new Map(input.groups.flatMap((group) => group.seeds.map((seed) => [seed, group.id] as const)));
  const withheld = new Set([...input.exclusions.map((exclusion) => exclusion.key), ...groupOfSeed.keys()]);
  if (requireKnownSeeds) {
    for (const [seed, group] of groupOfSeed) if (!known.has(seed)) throw new Error(`Unreleased content group ${group} names a seed that the catalog lacks: ${seed}.`);
  }

  // Each dependent belongs to the group whose seeds reach it first, in group order.
  const groupOf = new Map<string, string>();
  for (const group of input.groups) {
    const queue = [...group.seeds];
    while (queue.length) {
      const key = queue.pop()!;
      for (const next of graph.provides.get(key) ?? []) {
        if (withheld.has(next) || groupOf.has(next)) continue;
        groupOf.set(next, group.id);
        queue.push(next);
      }
    }
  }
  const dependents = new Set([...groupOf.keys()].filter((key) => known.has(key) && !graph.providers.get(key)?.has(WORLD)));
  for (let changed = true; changed;) {
    changed = false;
    for (const key of dependents) {
      if ([...graph.providers.get(key) ?? []].some((provider) => !withheld.has(provider) && !dependents.has(provider))) {
        dependents.delete(key);
        changed = true;
      }
    }
  }

  const failures: string[] = [];
  const placedScenes = new Set(input.relations.placements.map((placement) => placement.sceneKey));
  const mappedPlaces = new Set(input.facts.places.filter((place) => place.mapSpaceIds.length > 0).map((place) => place.entityKey));
  for (const [seed, group] of groupOfSeed) {
    if (!known.has(seed)) continue;
    const reasons: string[] = [];
    if (placedScenes.has(seed)) reasons.push("the scene has a placement");
    if (mappedPlaces.has(seed)) reasons.push("the scene has a map space");
    const live = [...graph.providers.get(seed) ?? []].filter((provider) => !withheld.has(provider) && !dependents.has(provider));
    if (live.includes(WORLD)) reasons.push("a placement, spawner, or world source provides it");
    const records = live.filter((provider) => provider !== WORLD);
    if (records.length) reasons.push(`it is provided by ${records.sort().join(", ")}`);
    if (reasons.length) failures.push(`${group} seed ${seed}: ${reasons.join("; ")}`);
  }
  return { failures, groupOfSeed, groupOf, dependents };
}

/** Availability changes for accepted seeds in a candidate catalog. Missing seeds are not availability changes. */
export function unreleasedSeedWarnings(input: UnreleasedCheckInput): string[] {
  if (input.groups.length === 0) return [];
  return checkUnreleasedContent(input, buildProviderGraph(input), false).failures;
}

/**
 * The records that the groups withhold. The dependents are the greatest set within the records that seeds reach whose
 * every provider is a seed, a reviewed exclusion, or another dependent. A record with a world provider never is one.
 */
export function unreleasedExclusions(input: UnreleasedCheckInput, graph: ProviderGraph = buildProviderGraph(input)): UnreleasedExclusion[] {
  if (input.groups.length === 0) return [];
  const { failures, groupOfSeed, groupOf, dependents } = checkUnreleasedContent(input, graph, true);
  if (failures.length) throw new Error(`Unreleased content seeds no longer hold: ${failures.join(". ")}.`);

  return [
    ...[...groupOfSeed].map(([key, group]) => ({ key, reason: "unreleased-content" as const, group, role: "seed" as const })),
    ...[...dependents].map((key) => ({ key, reason: "unreleased-content" as const, group: groupOf.get(key)!, role: "dependent" as const })),
  ].sort((left, right) => left.key.localeCompare(right.key));
}

// A withheld unreleased record keeps a reference for name resolution, but its name is this marker and its key. No
// published resource may hold the marker, so every path that would name the record fails the publication.
const UNRELEASED_NAME_PREFIX = "@unreleased:";
const UNRELEASED_NAME_PATTERN = /@unreleased:([A-Za-z]+:[^"\\\s]+)/g;

/** The name that a withheld unreleased record shows. A published resource that holds it fails the publication. */
export function unreleasedName(key: string): string {
  return `${UNRELEASED_NAME_PREFIX}${key}`;
}

/** Fails and names each published resource that names a withheld unreleased record. */
export function assertNoUnreleasedMentions(resources: ReadonlyArray<readonly [string, unknown]>): void {
  const mentions: string[] = [];
  for (const [owner, value] of resources) {
    const keys = new Set([...JSON.stringify(value).matchAll(UNRELEASED_NAME_PATTERN)].map((match) => match[1]!));
    if (keys.size) mentions.push(`${owner} names ${[...keys].sort().join(", ")}`);
  }
  if (mentions.length) throw new Error(`Published resources name withheld unreleased records: ${mentions.join("; ")}.`);
}
