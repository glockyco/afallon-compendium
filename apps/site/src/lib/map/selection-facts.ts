import type { ArtRef, ContainerRow, EntityRef, GatherRow, PublicPlacement, PublicationData, Ref, StaticDocument } from '@afallon/contracts/public';
import type { SearchIndexes } from '../map-search';
import { alternativeText, durationRangeText, eventChanceText, formatDuration, formatNumber, nameOf, npcLevelText, rangeText } from '../format';
import { itemSourcePlacementIds } from '../map-state';
import { markerFor } from './marker-registry';

export type SelectionFactKind = 'creature' | 'boss' | 'merchant' | 'questGiver' | 'banker' | 'flightMaster' | 'container' | 'gatheringNode' | 'craftingStation' | 'travelPoint' | 'place' | 'altar' | 'challengeStone' | 'heroicConsole' | 'property' | 'itemSource' | 'object';
export interface FactRow { label: string; value: string; ref?: EntityRef; art?: ArtRef }
export interface SelectionFacts {
  kind: SelectionFactKind;
  kindLabel: string;
  title: string;
  art: ArtRef | null;
  summary: string | null;
  chips: string[];
  answerHeading: string;
  answerRows: FactRow[];
  disclosureRows: FactRow[];
  placeName: string | null;
  mapName: string;
  stepperPlacementIds: string[];
  coLocatedPlacementIds: string[];
}
export interface SelectionFactsInput {
  selected: PublicPlacement;
  page: StaticDocument | null;
  itemPage?: StaticDocument | null;
  itemSource?: string | null;
  data?: PublicationData | null;
  indexes: SearchIndexes;
  /** Documents keyed by published entity key. In particular, the selected container's itemKeys can supply item documents. */
  documents?: ReadonlyMap<string, StaticDocument>;
  /** Already resolved by the map's world-offset-aware co-location calculation. */
  coLocated?: readonly PublicPlacement[];
}

function idsAt(places: readonly { placementIds: readonly string[] }[], id: string): boolean {
  return places.some((place) => place.placementIds.includes(id));
}
function placeAt(places: readonly { label: string; placementIds: readonly string[] }[], id: string): string | null {
  return places.find((place) => place.placementIds.includes(id))?.label ?? null;
}
function quantity(row: { min?: number; max?: number }): string {
  const amount = rangeText(row.min, row.max);
  return amount ? ` × ${amount}` : '';
}
const precisePercent = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
function rate(chance: number | undefined, event: 'kill' | 'open' | 'gather'): string {
  if (chance === undefined) return '';
  if (event === 'gather') return chance > 0 && chance < 1
    ? ` · About 1 in ${formatNumber(Math.round(100 / chance))} gathers`
    : ` · ${precisePercent.format(chance)}% per gather`;
  return ` · ${eventChanceText(chance, event)}${chance > 0 && chance < 1 ? '' : ` per ${event}`}`;
}
function priced(amount: number, currency: Ref): string {
  return `${formatNumber(amount)} ${nameOf(currency)}`;
}
function availability(item: Extract<StaticDocument, { kind: 'items' }>['document'], index: number): string[] {
  return (item.sourceAvailabilities[index] ?? []).flatMap((rule) => rule.requirements.flatMap((group) => group.requirements.map((requirement) => requirement.label)));
}
function rowsForSource(item: Extract<StaticDocument, { kind: 'items' }>['document'], source: string, selected: PublicPlacement): { row: ContainerRow | GatherRow; event: 'open' | 'gather' | 'collect'; place: string | null } | null {
  const match = /^(inContainers|collectedFrom|gatheredFrom):([0-9]+)$/.exec(source);
  if (!match) return null;
  const index = Number(match[2]);
  const collection = match[1];
  const row = collection === 'gatheredFrom' ? item.gatheredFrom[index] : collection === 'inContainers' ? item.inContainers[index] : item.collectedFrom[index];
  if (!row || !idsAt(row.places, selected.placementId)) return null;
  return { row, event: collection === 'gatheredFrom' ? 'gather' : collection === 'inContainers' ? 'open' : 'collect', place: placeAt(row.places, selected.placementId) };
}
function sourceOdds(row: ContainerRow | GatherRow, event: 'open' | 'gather' | 'collect'): string {
  if (event === 'gather') return rate(row.chance, event);
  const chance = 'openChance' in row && row.openChance !== undefined ? row.openChance
    : event === 'open' && !('actionChance' in row && (row.actionChance !== undefined || row.prefabChoices !== undefined || row.oddsUnavailable !== undefined)) ? row.chance : undefined;
  const value = rate(chance, 'open');
  return value && 'openChanceLevel' in row && row.openChanceLevel !== undefined ? `${value} · At Player Level ${formatNumber(row.openChanceLevel)}` : value;
}
function matchesPage(selected: PublicPlacement, page: StaticDocument | null): boolean {
  if (!page) return false;
  if (selected.entityKeys.includes(page.document.ref.key)) return true;
  if (page.kind === 'npcs' || page.kind === 'gatheringNodes' || page.kind === 'craftingStations') return idsAt(page.document.places, selected.placementId);
  if (page.kind === 'places') return Boolean(page.document.space?.placementIds?.includes(selected.placementId));
  if (page.kind === 'properties') return page.document.locations.some((spot) => spot.placementId === selected.placementId);
  return false;
}
function placementKind(selected: PublicPlacement): SelectionFactKind {
  const categories = selected.categories;
  if (categories.includes('boss')) return 'boss';
  if (categories.includes('enemy') || categories.includes('neutral')) return 'creature';
  if (categories.includes('merchant')) return 'merchant';
  if (categories.includes('questGiver')) return 'questGiver';
  if (categories.includes('banker')) return 'banker';
  if (categories.includes('flightPoint')) return 'flightMaster';
  if (categories.includes('container')) return 'container';
  if (categories.some((category) => ['oreVein', 'herb', 'mushroom', 'fishingSpot'].includes(category))) return 'gatheringNode';
  if (categories.some((category) => ['alchemyStation', 'cookingStation', 'smithingStation', 'furnace', 'tailoringStation', 'craftingStation'].includes(category))) return 'craftingStation';
  if (categories.includes('corruptionAltar')) return 'altar';
  if (categories.includes('challengeStone')) return 'challengeStone';
  if (categories.includes('heroicConsole')) return 'heroicConsole';
  if (categories.includes('property')) return 'property';
  if (categories.some((category) => ['town', 'fort', 'camp', 'dungeonEntrance', 'graveyard'].includes(category))) return 'place';
  if (categories.includes('travelPoint')) return 'travelPoint';
  return 'object';
}
const KIND_LABELS: Record<SelectionFactKind, string> = {
  creature: 'Creature', boss: 'Boss', merchant: 'Merchant', questGiver: 'Quest Giver', banker: 'Banker', flightMaster: 'Flight Master',
  container: 'Chest / Container', gatheringNode: 'Gathering Node', craftingStation: 'Crafting Station', travelPoint: 'Travel Point',
  place: 'Place', altar: 'Altar of Corruption', challengeStone: 'Challenge Stone', heroicConsole: 'Heroic Console',
  property: 'Property Sign', itemSource: 'Item Source', object: 'Map Object',
};
const ANSWERS: Record<SelectionFactKind, string> = {
  creature: 'Drops and Respawn', boss: 'Boss and Rewards', merchant: 'Goods for Sale', questGiver: 'Quests Here', banker: 'Bank Location',
  flightMaster: 'Flights from Here', container: 'What Can Be Inside?', gatheringNode: 'What Can Be Gathered?',
  craftingStation: 'Crafting Here', travelPoint: 'Where Does This Go?', place: 'About This Place', altar: 'Corruption Altar',
  challengeStone: 'Begin a Challenge', heroicConsole: 'Heroic Tier', property: 'Property Details', itemSource: 'How to Get This Item', object: 'About This Spot',
};

/** Computes player-facing facts only from the exact published spot and the documents supplied for it. */
export function deriveSelectionFacts({ selected, page, itemPage = null, itemSource = null, data = null, indexes, documents = new Map(), coLocated = [] }: SelectionFactsInput): SelectionFacts {
  const entityPage = matchesPage(selected, page) ? page : null;
  const item = itemPage?.kind === 'items' ? itemPage.document : page?.kind === 'items' ? page.document : null;
  const source = item && itemSource ? rowsForSource(item, itemSource, selected) : null;
  const kind = source ? 'itemSource' : placementKind(selected);
  const mapName = (data?.maps.find((map) => map.mapSpaceId === selected.mapSpaceId)?.label ?? selected.mapSpaceId.replace(/[-_]+/g, ' ')).replace(/\b[a-z]/g, (letter) => letter.toUpperCase());
  const result: SelectionFacts = {
    kind, kindLabel: source ? 'Source for' : KIND_LABELS[kind], title: source && item ? item.ref.name : selected.label,
    art: source && item ? item.art.icon ?? item.ref.icon ?? null : entityPage?.document.art.portrait ?? entityPage?.document.art.artwork ?? entityPage?.document.art.icon ?? entityPage?.document.ref.icon ?? null,
    summary: null, chips: [], answerHeading: ANSWERS[kind], answerRows: [], disclosureRows: [], placeName: null, mapName,
    stepperPlacementIds: source && item ? [...itemSourcePlacementIds(item, itemSource!)].filter((id) => indexes.placementsById.has(id)) : [],
    coLocatedPlacementIds: [...new Set(coLocated.map((placement) => placement.placementId))],
  };
  const add = (label: string, value: string | null | undefined, ref?: Ref, art?: ArtRef, more = false) => {
    if (value) (more ? result.disclosureRows : result.answerRows).push({ label, value, ...(ref?.key !== null && ref !== undefined ? { ref } : {}), ...(art ? { art } : {}) });
  };
  if (source && item) {
    result.placeName = source.place;
    const row = source.row;
    result.summary = source.place ? `From a ${row.label.toLowerCase()} in ${source.place}.` : `From a ${row.label.toLowerCase()}.`;
    const chance = sourceOdds(row, source.event);
    add('This Spot', `${item.ref.name}${quantity(row)}${chance}`, item.ref, item.art.icon ?? item.ref.icon);
    if (source.event === 'gather' && (!row.counterpart || row.counterpart.key === null || !selected.entityKeys.includes(row.counterpart.key))) {
      add('Only If', `${row.counterpart ? nameOf(row.counterpart) : row.label} Appears Here`, row.counterpart);
    }
    if (!chance) add('Chance', 'Chance Varies');
    if ('availabilityIndex' in row) for (const requirement of availability(item, row.availabilityIndex)) add('Requires', requirement, undefined, undefined, true);
    if ('requirements' in row) for (const group of row.requirements) for (const requirement of group.requirements) add('Requires', requirement.label, undefined, undefined, true);
    if (row.placementCount > 0) result.chips.push(`${formatNumber(row.placementCount)} ${row.placementCount === 1 ? 'Spot' : 'Spots'}`);
  }
  if (entityPage?.kind === 'npcs' && kind !== 'itemSource') {
    const npc = entityPage.document;
    const location = npc.locations.find((row) => row.placements.some((spot) => spot.placementId === selected.placementId));
    result.placeName = placeAt(npc.places, selected.placementId) ?? location?.label ?? null;
    const variant = location && npc.variants.find((row) => row.key && selected.entityKeys.includes(row.key));
    result.art = variant?.portrait ?? npc.art.portrait ?? npc.ref.portrait ?? npc.art.icon ?? npc.ref.icon ?? null;
    const level = selected.level ?? location?.level ?? variant?.level ?? npc.facts.level;
    if (level) result.chips.push(`Level ${npcLevelText(level).replace('scales with the player', 'Scales with the Player')}`);
    if (selected.alternative) result.chips.push(alternativeText(selected.alternative.chance, selected.alternative.options).replace('random spots', 'Random Spots').replace('Random spawn', 'Random Spawn').replace('% chance', '% Chance'));
    if (selected.movement.some((row) => row.kind === 'patrol')) result.chips.push('Patrolling');
    if (selected.movement.some((row) => row.kind === 'roaming')) result.chips.push('Roaming');
    if (kind === 'creature' || kind === 'boss') {
      const respawn = variant?.facts.respawn ?? npc.facts.respawn;
      if (respawn) add('Respawn', durationRangeText(respawn.min, respawn.max));
      if (kind === 'boss') {
        for (const place of npc.bossOf.slice(0, 2)) add('Boss Of', nameOf(place), place);
        const health = (variant?.facts.stats ?? npc.facts.stats).find((stat) => nameOf(stat.stat) === 'Health');
        if (health) add('Health', formatNumber(health.amount));
      }
      const drops = npc.drops.filter((row) => !row.variants || (location && row.variants.some((anchor) => location.variants.includes(anchor))))
        .sort((a, b) => (b.killChance ?? -1) - (a.killChance ?? -1));
      for (const [index, drop] of drops.entries()) {
        const levels = drop.creatureLevel ? ` · Creature Levels ${drop.creatureLevel.max === undefined ? `${formatNumber(drop.creatureLevel.min)}+` : rangeText(drop.creatureLevel.min, drop.creatureLevel.max)}` : '';
        const measured = drop.chanceLevel === undefined ? '' : ` · At Creature Level ${formatNumber(drop.chanceLevel)}`;
        add(index < 4 ? 'Drop' : 'More Drops', `${nameOf(drop.counterpart)}${quantity(drop)}${rate(drop.killChance, 'kill')}${levels}${measured}`, drop.counterpart, drop.counterpart.icon, index >= 4);
      }
      for (const quest of npc.usedInQuests) add('Quest Objective', nameOf(quest.counterpart), quest.counterpart, undefined, true);
    } else if (kind === 'merchant') {
      const wares = npc.sells.filter((row) => !row.variants || (location && row.variants.some((anchor) => location.variants.includes(anchor))));
      for (const [index, ware] of wares.entries()) add(index < 3 ? 'For Sale' : 'More Goods', `${nameOf(ware.counterpart)} · ${priced(ware.price.amount, ware.price.currency)}`, ware.counterpart, ware.counterpart.icon, index >= 3);
    } else if (kind === 'questGiver') {
      for (const [index, quest] of (location?.quests ?? []).entries()) add(quest.role === 'gives' ? 'Starts' : 'Turn In', nameOf(quest.counterpart), quest.counterpart, undefined, index >= 3);
    } else if (kind === 'flightMaster') {
      const flights = npc.flights?.filter((row) => {
        if (!location) return false;
        const master = row.stop.master;
        return master?.key && master.variant ? location.variants.includes(master.variant) : npc.flights?.length === 1;
      }) ?? [];
      for (const flight of flights) {
        add('From', flight.stop.name);
        for (const [index, destination] of flight.destinations.entries()) add(index < 3 ? 'To' : 'More Destinations', `${destination.destination.name}${destination.fare !== undefined ? ` · ${destination.fare === 0 ? 'Free' : `${formatNumber(destination.fare)} ${destination.currency ? nameOf(destination.currency) : 'Fare'}`}` : ''}${destination.direct ? ' · Direct' : ''}`, destination.destination.master, undefined, index >= 3);
      }
    } else if (kind === 'banker') add('Banker', npc.ref.name, npc.ref);
    else if (kind === 'object') for (const quest of (location?.quests ?? []).slice(0, 3)) add(quest.role === 'gives' ? 'Starts' : 'Turn In', nameOf(quest.counterpart), quest.counterpart);
  }
  if (kind === 'container' || kind === 'itemSource') {
    // Item keys and source-row placement IDs must both agree with this chest.
    const contents = selected.itemKeys.flatMap((key) => {
      const document = documents.get(key);
      if (document?.kind !== 'items') return [];
      return document.document.inContainers.filter((row) => idsAt(row.places, selected.placementId)).map((row) => ({ item: document.document, row }));
    }).sort((a, b) => (b.row.openChance ?? b.row.chance ?? -1) - (a.row.openChance ?? a.row.chance ?? -1));
    if (kind === 'container') {
      result.placeName = contents.map(({ row }) => placeAt(row.places, selected.placementId)).find(Boolean) ?? null;
      if (contents.length && contents.length === selected.itemKeys.length) result.chips.push(`${formatNumber(contents.length)} Possible Items`);
      result.summary = result.placeName ? `A chest in ${result.placeName}.` : null;
      const oddsShown = new Set<number>();
      for (const { item: found, row } of contents) {
        const chance = row.openChance ?? row.chance ?? -1;
        const more = oddsShown.size >= 4 || oddsShown.has(chance) && contents.some((entry) => (entry.row.openChance ?? entry.row.chance ?? -1) < chance && !oddsShown.has(entry.row.openChance ?? entry.row.chance ?? -1));
        if (!more) oddsShown.add(chance);
        add(more ? 'More Contents' : 'May Contain', `${found.ref.name}${quantity(row)}${sourceOdds(row, 'open')}`, found.ref, found.art.icon ?? found.ref.icon, more);
      }
      if (selected.itemKeys.length) {
        const keys = new Set(selected.itemKeys);
        const matchingRows = contents.flatMap(({ row }) => row.places.flatMap((place) => place.placementIds));
        const matchingIds = matchingRows.length ? new Set(matchingRows) : null;
        const candidates = indexes.placementsByEntryKey.get(selected.itemKeys[0]!) ?? [selected];
        result.stepperPlacementIds = candidates.filter((spot) =>
          spot.mapSpaceId === selected.mapSpaceId && spot.label === selected.label &&
          spot.itemKeys.length === keys.size && spot.itemKeys.every((key) => keys.has(key)) &&
          (!matchingIds || matchingIds.has(spot.placementId))
        ).map((spot) => spot.placementId);
      }
    } else {
      for (const { item: found, row } of contents) if (found.ref.key !== item?.ref.key) add('Also Inside', `${found.ref.name}${quantity(row)}${sourceOdds(row, 'open')}`, found.ref, found.art.icon ?? found.ref.icon, true);
    }
  }
  if (entityPage?.kind === 'gatheringNodes' && kind === 'gatheringNode' && idsAt(entityPage.document.places, selected.placementId)) {
    const node = entityPage.document;
    result.placeName = placeAt(node.places, selected.placementId);
    if (selected.label !== node.ref.name) {
      result.summary = `If ${node.ref.name} appears here, you can gather its materials.`;
      result.answerHeading = `If ${node.ref.name} Appears`;
    }
    if (node.facts.skill) add('Skill', `${nameOf(node.facts.skill)}${node.facts.requiredLevel !== undefined ? ` ${formatNumber(node.facts.requiredLevel)}` : ''}`, node.facts.skill);
    for (const group of node.facts.requirements) for (const requirement of group.requirements) add('Requires', requirement.label);
    for (const [index, yieldRow] of node.yields.entries()) add(index < 3 ? 'May Gather' : 'More Materials', `${nameOf(yieldRow.counterpart)}${quantity(yieldRow)}${rate(yieldRow.chance, 'gather')}`, yieldRow.counterpart, yieldRow.counterpart.icon, index >= 3);
    if (node.spawners.length === 1) add('Respawn', `${formatDuration(node.spawners[0]!.respawnSeconds)}${node.spawners[0]!.jitterSeconds ? ` + up to ${formatDuration(node.spawners[0]!.jitterSeconds)}` : ''}`, undefined, undefined, true);
  } else if (kind === 'gatheringNode') {
    result.summary = `This ${selected.label.toLowerCase()} can yield different resources.`;
    add('Resource', 'The resource can vary here.');
  }
  if (entityPage?.kind === 'craftingStations' && kind === 'craftingStation' && idsAt(entityPage.document.places, selected.placementId)) {
    const station = entityPage.document;
    result.placeName = placeAt(station.places, selected.placementId);
    for (const skill of station.skills) add('Skill', nameOf(skill), skill);
    for (const [index, recipe] of station.recipes.entries()) add(index < 3 ? 'Can Make' : 'More Recipes', `${recipe.product ? nameOf(recipe.product) : nameOf(recipe.recipe)}${recipe.requiredLevel !== undefined ? ` · Skill ${formatNumber(recipe.requiredLevel)}` : ''}`, recipe.product ?? recipe.recipe, recipe.product?.icon, index >= 3);
  }
  if (entityPage?.kind === 'places' && kind === 'place') {
    const place = entityPage.document;
    result.placeName = place.ref.name;
    const level = place.facts.levelRange;
    if (level) add('Level', rangeText(level.min, level.max));
    if (place.parent) add('Within', nameOf(place.parent), place.parent);
    for (const [index, boss] of place.bosses.entries()) add('Boss', nameOf(boss), boss, boss.icon, index >= 3);
    for (const service of place.services) add('Service', markerFor(service.category).label, undefined, undefined, true);
  }
  if (entityPage?.kind === 'properties' && kind === 'property') {
    const property = entityPage.document;
    if (property.locations.some((spot) => spot.placementId === selected.placementId)) {
      result.placeName = property.place ? nameOf(property.place) : null;
      if (property.facts.propertyType) result.chips.push(property.facts.propertyType);
      const facts = property.facts;
      if (facts.price) add('Purchase', priced(facts.price.amount, facts.price.currency));
      if (facts.income) add('Income', `${priced(facts.income.amount, facts.income.currency)}${facts.incomeInterval ? ` Every ${formatDuration(facts.incomeInterval)}` : ''}`);
      if (facts.sellPrice) add('Resale', priced(facts.sellPrice.amount, facts.sellPrice.currency), undefined, undefined, true);
    }
  }
  if (kind === 'travelPoint') {
    // The map travel tuple marks an arrival, not an outbound route. Only an
    // explicit place entrance tied to this placement could name a destination.
    add('Destination', 'No destination is listed for this travel point.');
  }
  if (kind === 'altar') {
    const guide = documents.get('mechanics:corruption');
    const altars = guide?.kind === 'mechanics' && guide.document.topic === 'corruption' ? guide.document.sections.find((section) => section.id === 'altars') : null;
    add('Purpose', altars ? 'Raises Corruption Once Per Timed Dungeon' : 'Altar Of Corruption');
    const dungeon = [...documents.values()].find((document) => document.kind === 'places' && document.document.timedDungeon?.altars.some((spot) => spot.placementId === selected.placementId));
    if (dungeon?.kind === 'places') add('Dungeon', dungeon.document.ref.name, dungeon.document.ref);
  }
  if (kind === 'heroicConsole') {
    const guide = documents.get('mechanics:heroic-tier');
    const heroicGuide = guide?.kind === 'mechanics' && guide.document.topic === 'heroic-tier' ? guide.document : null;
    const matched = heroicGuide?.consoles?.find((console) => console.spot.placementId === selected.placementId);
    add('Action', matched ? 'Confirm Here To Enter Heroic Tier' : 'Turn Heroic Tier On Or Off');
    if (matched) result.placeName = matched.place.name;
  }
  if (kind === 'challengeStone') {
    const challenge = entityPage?.kind === 'places' && entityPage.document.challengeStoneStart?.spot.placementId === selected.placementId
      ? entityPage : [...documents.values()].find((document) => document.kind === 'places' && document.document.challengeStoneStart?.spot.placementId === selected.placementId);
    if (challenge?.kind === 'places' && challenge.document.challengeStoneStart) {
      const stone = challenge.document.challengeStoneStart;
      result.placeName = stone.regionName;
      add('Challenge', challenge.document.ref.name, challenge.document.ref);
      add('Requires', `${formatNumber(stone.count)} ${stone.heart.name}`, stone.heart);
    } else add('Purpose', 'Start A Challenge Here');
  }
  if (kind === 'property' && !result.answerRows.length) add('Property', 'Property Sign Here');
  if (!result.stepperPlacementIds.length) {
    const entityKey = selected.entityKeys.find((key) => indexes.placementsByEntryKey.get(key)?.some((spot) => spot.placementId === selected.placementId));
    result.stepperPlacementIds = entityKey ? (indexes.placementsByEntryKey.get(entityKey) ?? []).map((spot) => spot.placementId) : [selected.placementId];
  }
  if (result.coLocatedPlacementIds.length === 0) result.coLocatedPlacementIds = [selected.placementId];
  if (!result.placeName && item && source) result.placeName = source.place;
  if (!result.summary && entityPage?.document.description && kind !== 'itemSource') result.summary = entityPage.document.description;
  if (!result.summary && result.placeName) {
    if (kind === 'creature') result.summary = selected.movement.some((movement) => movement.kind === 'roaming')
      ? `Roams ${result.placeName}.` : `Found in ${result.placeName}.`;
    else if (kind === 'merchant') result.summary = `Goods for sale in ${result.placeName}.`;
  }
  if (!result.answerRows.length && kind !== 'travelPoint' && kind !== 'gatheringNode') add('Location', result.placeName ?? result.mapName);
  return result;
}
