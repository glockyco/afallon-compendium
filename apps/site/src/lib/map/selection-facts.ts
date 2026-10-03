import { spawnerChances, spawnerWeight, type ArtRef, type ContainerRow, type EntityRef, type GatherRow, type PublicPlacement, type PublicationData, type Ref, type SpawnerGroup, type StaticDocument } from '@afallon/contracts/public';
import type { SearchIndexes } from '../map-search';
import { alternativeText, durationRangeText, eventChanceText, formatDuration, formatNumber, nameOf, npcLevelText, rangeText } from '../format';
import { itemSourcePlacementIds } from '../map-state';
import { markerFor } from './marker-registry';
import { mapLabel, spotPlace, spotTitle } from './selection-context';
import { resolveTravelDestination, type TravelDestinationContext } from './travel-destination';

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
  skillControl?: { readerId: string; label: string; max: number; level: number };
  travelTarget?: TravelDestinationContext;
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
  readerLevels?: Readonly<Record<string, number>>;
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
    ? ` · about 1 in ${formatNumber(Math.round(100 / chance))} gathers`
    : ` · ${precisePercent.format(chance)}% per gather`;
  return ` · ${eventChanceText(chance, event)}${chance > 0 && chance < 1 ? '' : ` per ${event}`}`;
}
function priced(amount: number, currency: Ref): string {
  return `${formatNumber(amount)} ${nameOf(currency)}`;
}
function availability(item: Extract<StaticDocument, { kind: 'items' }>['document'], index: number): string[] {
  return (item.sourceAvailabilities[index] ?? []).flatMap((rule) => rule.requirements.flatMap((group) => group.requirements.map((requirement) => requirement.label)));
}
function sourceAtSpot(item: Extract<StaticDocument, { kind: 'items' }>['document'], selected: PublicPlacement): string | null {
  for (const collection of ['gatheredFrom', 'inContainers', 'collectedFrom'] as const) {
    const index = item[collection].findIndex((row) => idsAt(row.places, selected.placementId));
    if (index !== -1) return `${collection}:${index}`;
  }
  return null;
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
  return value && 'openChanceLevel' in row && row.openChanceLevel !== undefined ? `${value} · at player level ${formatNumber(row.openChanceLevel)}` : value;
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
  container: 'Container', gatheringNode: 'Gathering Node', craftingStation: 'Crafting Station', travelPoint: 'Travel Point',
  place: 'Place', altar: 'Altar of Corruption', challengeStone: 'Challenge Stone', heroicConsole: 'Heroic Console',
  property: 'Property Sign', itemSource: 'Item Source', object: 'Map Object',
};
const ANSWERS: Record<SelectionFactKind, string> = {
  creature: 'Drops', boss: 'Boss Drops', merchant: 'Goods for Sale', questGiver: 'Quests here', banker: 'Bank Location',
  flightMaster: 'Flights from here', container: 'Contents', gatheringNode: 'Gathering',
  craftingStation: 'Crafting here', travelPoint: 'Travel', place: 'About this place', altar: 'Corruption Altar',
  challengeStone: 'Begin a challenge', heroicConsole: 'Heroic Tier', property: 'Property Details', itemSource: 'How to get this item', object: 'About this spot',
};

const RESOURCE_CATEGORIES = ['oreVein', 'herb', 'mushroom', 'fishingSpot'] as const;
type NodePage = Extract<StaticDocument, { kind: 'gatheringNodes' }>;
function groupSignature(group: SpawnerGroup): string {
  return JSON.stringify([group.skill?.key, group.skillCap, group.respawnSeconds, group.jitterSeconds,
    group.despawnSeconds, group.playerRange, group.oddsVerified, group.options]);
}
function resourceOptions(selected: PublicPlacement, documents: ReadonlyMap<string, StaticDocument>): NodePage[] {
  const category = RESOURCE_CATEGORIES.find((id) => selected.categories.includes(id));
  if (!category) return [];
  return [...documents.values()].filter((page): page is NodePage =>
    page.kind === 'gatheringNodes' && idsAt(page.document.places, selected.placementId));
}

function possibleSpawns(result: SelectionFacts, selected: PublicPlacement, nodes: readonly NodePage[],
  readerLevels: Readonly<Record<string, number>>, data: PublicationData | null,
  add: (label: string, value: string, ref?: Ref, art?: ArtRef, more?: boolean) => void): void {
  if (!nodes.length) return;
  result.answerHeading = 'Possible spawns';
  result.summary = 'One of these resources can appear here.';
  const place = nodes.flatMap((page) => page.document.places).find((row) => row.mapSpaceId === selected.mapSpaceId && row.placementIds.includes(selected.placementId));
  result.placeName = place?.label ?? null;
  const category = RESOURCE_CATEGORIES.find((id) => selected.categories.includes(id));
  if (place && category && data) {
    const ids = new Set(nodes.flatMap((page) => page.document.places.filter((row) => row.mapSpaceId === place.mapSpaceId && row.label === place.label)
      .flatMap((row) => row.placementIds)));
    result.stepperPlacementIds = data.placements.filter((spot) => ids.has(spot.placementId) && spot.categories.includes(category)).map((spot) => spot.placementId);
  }
  const groups = new Map<string, SpawnerGroup>();
  for (const page of nodes) for (const group of page.document.spawners) {
    if (group.options.some((option) => option.node.key === page.document.ref.key)) {
      groups.set(groupSignature(group), group);
    }
  }
  const signature = groups.size === 1 ? [...groups.keys()][0] : undefined;
  const group = signature && nodes.every((page) => page.document.spawners.some((candidate) => groupSignature(candidate) === signature))
    ? groups.get(signature) : undefined;
  const skill = group?.skill;
  const readerId = skill ? `skill:${skill.key ?? ('name' in skill ? skill.name : skill.label)}` : undefined;
  const rawLevel = readerId ? readerLevels[readerId] : undefined;
  const level = rawLevel && Number.isInteger(rawLevel) && rawLevel > 0 ? rawLevel : 1;
  if (group && skill && readerId) result.skillControl = { readerId, label: nameOf(skill), max: Math.max(1, group.skillCap), level };
  const chances = group?.oddsVerified && group.options.every((option) => nodes.some((page) => page.document.ref.key === option.node.key))
    ? spawnerChances(group.options, level, group.skillCap) : null;
  const odds = chances?.some((chance) => chance.weight > 0) ? chances : null;
  const optionWeights = group && !odds ? group.options.map((option) => spawnerWeight(option, level, group.skillCap)) : [];
  const highest = optionWeights.length ? Math.max(...optionWeights) : 0;
  const lowest = optionWeights.length ? Math.min(...optionWeights) : 0;
  const rankedNodes = nodes.map((page) => {
    const optionIndex = group?.options.findIndex((option) => option.node.key === page.document.ref.key) ?? -1;
    const likelihood = optionIndex < 0 ? -1 : odds?.[optionIndex]?.percent ?? optionWeights[optionIndex] ?? -1;
    return { page, optionIndex, likelihood };
  }).sort((left, right) => right.likelihood - left.likelihood || left.page.document.ref.name.localeCompare(right.page.document.ref.name));
  for (const { page, optionIndex } of rankedNodes) {
    const node = page.document;
    const chance = optionIndex >= 0 ? odds?.[optionIndex]?.percent : undefined;
    const relative = optionIndex < 0 || highest === lowest ? 'Chance not confirmed'
      : optionWeights[optionIndex] === highest ? 'More likely than other resources'
      : optionWeights[optionIndex] === lowest ? 'Less likely than other resources' : 'Relative chance varies';
    const oddsText = chance === undefined ? relative : `${precisePercent.format(chance)}% base chance${skill ? ` at ${nameOf(skill)} level ${formatNumber(level)}` : ''}`;
    add('Possible Spawns', `${node.ref.name} · ${oddsText}`, node.ref, node.art.icon ?? node.ref.icon);
  }
}

/** Computes player-facing facts only from the exact published spot and the documents supplied for it. */
export function deriveSelectionFacts({ selected, page, itemPage = null, itemSource = null, data = null, indexes, documents = new Map(), coLocated = [], readerLevels = {} }: SelectionFactsInput): SelectionFacts {
  const entityPage = matchesPage(selected, page) ? page : null;
  const item = itemPage?.kind === 'items' ? itemPage.document : page?.kind === 'items' ? page.document : null;
  const itemAtSpot = Boolean(item && selected.itemKeys.includes(item.ref.key));
  const sourceKey = itemSource ?? (item && itemAtSpot ? sourceAtSpot(item, selected) : null);
  const source = item && sourceKey ? rowsForSource(item, sourceKey, selected) : null;
  const sale = item && itemAtSpot && !source && !itemSource && selected.categories.includes('merchant')
    ? item.soldBy.find((row) => selected.entityKeys.includes(row.counterpart.key ?? '')) : null;
  const kind = source || sale || (itemAtSpot && !itemSource) ? 'itemSource' : placementKind(selected);
  const mapName = mapLabel(data?.maps.find((map) => map.mapSpaceId === selected.mapSpaceId)?.label ?? selected.mapSpaceId.replace(/[-_]+/g, ' '));
  const result: SelectionFacts = {
    kind, kindLabel: kind === 'itemSource' ? 'Source for' : kind === 'container' && selected.label.toLowerCase().includes('chest') ? 'Chest' : KIND_LABELS[kind], title: kind === 'itemSource' && item ? item.ref.name : spotTitle(selected, indexes),
    art: kind === 'itemSource' && item ? item.art.icon ?? item.ref.icon ?? null : entityPage?.document.art.portrait ?? entityPage?.document.art.artwork ?? entityPage?.document.art.icon ?? entityPage?.document.ref.icon ?? null,
    summary: null, chips: [], answerHeading: ANSWERS[kind], answerRows: [], disclosureRows: [], placeName: kind === 'flightMaster' ? spotPlace(selected) : null, mapName,
    stepperPlacementIds: source && item && itemSource ? [...itemSourcePlacementIds(item, itemSource)].filter((id) => indexes.placementsById.has(id)) : [],
    coLocatedPlacementIds: [...new Set(coLocated.map((placement) => placement.placementId))],
  };
  if (kind === 'flightMaster' && result.placeName) result.summary = `Flight master at ${result.placeName}.`;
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
      add('Only If', `${row.counterpart ? nameOf(row.counterpart) : row.label} appears here`, row.counterpart);
    }
    if (!chance) add('Chance', 'Chance varies');
    if ('availabilityIndex' in row) for (const requirement of availability(item, row.availabilityIndex)) add('Requires', requirement, undefined, undefined, true);
    if ('requirements' in row) for (const group of row.requirements) for (const requirement of group.requirements) add('Requires', requirement.label, undefined, undefined, true);
    if (itemSource && row.placementCount > 0) result.chips.push(`${formatNumber(row.placementCount)} ${row.placementCount === 1 ? 'spot' : 'spots'}`);
  }
  if (sale && item) {
    result.placeName = entityPage?.kind === 'npcs' ? placeAt(entityPage.document.places, selected.placementId) : null;
    result.summary = `Sold by ${nameOf(sale.counterpart)}${result.placeName ? ` in ${result.placeName}` : ''}.`;
    add('For Sale', `${item.ref.name} · ${priced(sale.price.amount, sale.price.currency)}`, item.ref, item.art.icon ?? item.ref.icon);
  } else if (kind === 'itemSource' && !source && item) {
    result.summary = `Found at ${selected.label}.`;
    add('This Spot', item.ref.name, item.ref, item.art.icon ?? item.ref.icon);
  }
  if (entityPage?.kind === 'npcs' && kind !== 'itemSource') {
    const npc = entityPage.document;
    const location = npc.locations.find((row) => row.placements.some((spot) => spot.placementId === selected.placementId));
    result.placeName = placeAt(npc.places, selected.placementId) ?? location?.label ?? null;
    if (kind === 'flightMaster') {
      const stop = spotPlace(selected);
      result.title = npc.ref.name;
      result.summary = stop && result.placeName && stop !== result.placeName
        ? `Flight master at ${stop}, in ${result.placeName}.`
        : `Flight master at ${stop ?? result.placeName ?? result.mapName}.`;
    }
    const variant = location && npc.variants.find((row) => row.key && selected.entityKeys.includes(row.key));
    result.art = variant?.portrait ?? npc.art.portrait ?? npc.ref.portrait ?? npc.art.icon ?? npc.ref.icon ?? null;
    const level = selected.level ?? location?.level ?? variant?.level ?? npc.facts.level;
    if (level) result.chips.push(`Level ${npcLevelText(level)}`);
    if (selected.alternative) result.chips.push(alternativeText(selected.alternative.chance, selected.alternative.options));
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
        const levels = drop.creatureLevel ? ` · creature levels ${drop.creatureLevel.max === undefined ? `${formatNumber(drop.creatureLevel.min)}+` : rangeText(drop.creatureLevel.min, drop.creatureLevel.max)}` : '';
        const measured = drop.chanceLevel === undefined ? '' : ` · at creature level ${formatNumber(drop.chanceLevel)}`;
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
        const destinations = [...flight.destinations].sort((left, right) => Number(right.direct) - Number(left.direct));
        for (const [index, destination] of destinations.entries()) add(index < 4 ? 'Flight' : 'More Flights', `${destination.destination.name}${destination.fare !== undefined ? ` · ${destination.fare === 0 ? 'Free' : `${formatNumber(destination.fare)} ${destination.currency ? nameOf(destination.currency) : 'Fare'}`}` : ''}${destination.direct ? ' · Direct' : ''}`, undefined, undefined, index >= 4);
      }
    } else if (kind === 'banker') add('Banker', npc.ref.name, npc.ref);
    else if (kind === 'object') for (const quest of (location?.quests ?? []).slice(0, 3)) add(quest.role === 'gives' ? 'Starts' : 'Turn In', nameOf(quest.counterpart), quest.counterpart);
  }
  if (kind === 'container' || kind === 'itemSource') {
    // Item keys and exact source-row placement IDs must both agree with this container.
    const chanceOf = (source: { row: ContainerRow; event: 'open' | 'collect' }): number =>
      source.row.openChance ?? (source.event === 'open' ? source.row.chance : undefined) ?? -1;
    const contents = selected.itemKeys.flatMap((key) => {
      const document = documents.get(key);
      if (document?.kind !== 'items') return [];
      const item = document.document;
      return [
        ...item.inContainers.filter((row) => idsAt(row.places, selected.placementId)).map((row) => ({ item, row, event: 'open' as const })),
        ...item.collectedFrom.filter((row) => idsAt(row.places, selected.placementId)).map((row) => ({ item, row, event: 'collect' as const })),
      ];
    }).sort((a, b) => chanceOf(b) - chanceOf(a));
    if (kind === 'container') {
      result.placeName = contents.map(({ row }) => placeAt(row.places, selected.placementId)).find(Boolean) ?? null;
      if (contents.length && contents.length === selected.itemKeys.length) result.chips.push(`${formatNumber(contents.length)} possible ${contents.length === 1 ? 'item' : 'items'}`);
      result.summary = result.placeName ? `A ${selected.label.toLowerCase()} in ${result.placeName}.` : null;
      if (!selected.itemKeys.length) add('Contents', 'No items are listed for this container.');
      const oddsShown = new Set<number>();
      for (const entry of contents) {
        const { item: found, row, event } = entry;
        const chance = chanceOf(entry);
        const more = oddsShown.size >= 4 || oddsShown.has(chance) && contents.some((other) => chanceOf(other) < chance && !oddsShown.has(chanceOf(other)));
        if (!more) oddsShown.add(chance);
        const odds = sourceOdds(row, event);
        add(more ? 'More Contents' : 'May Contain', `${found.ref.name}${quantity(row)}${odds || ' · Chance unknown'}`, found.ref, found.art.icon ?? found.ref.icon, more);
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
      for (const { item: found, row, event } of contents) if (found.ref.key !== item?.ref.key) add('Also Inside', `${found.ref.name}${quantity(row)}${sourceOdds(row, event)}`, found.ref, found.art.icon ?? found.ref.icon, true);
    }
  }
  if (entityPage?.kind === 'gatheringNodes' && kind === 'gatheringNode' && selected.label === entityPage.document.ref.name && idsAt(entityPage.document.places, selected.placementId)) {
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
    const nodes = resourceOptions(selected, entityPage?.kind === 'gatheringNodes' && !documents.has(entityPage.document.ref.key)
      ? new Map([...documents, [entityPage.document.ref.key, entityPage]]) : documents);
    if (nodes.length) possibleSpawns(result, selected, nodes, readerLevels, data, add);
    else {
      result.summary = `This ${selected.label.toLowerCase()} can yield different resources.`;
      add('Resource', 'The resource can vary here.');
    }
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
      if (facts.income) add('Income', `${priced(facts.income.amount, facts.income.currency)}${facts.incomeInterval ? ` every ${formatDuration(facts.incomeInterval)}` : ''}`);
      if (facts.sellPrice) add('Resale', priced(facts.sellPrice.amount, facts.sellPrice.currency), undefined, undefined, true);
    }
  }
  if (kind === 'travelPoint') {
    if (selected.travel?.enabled === false) result.chips.push('Disabled');
    const destination = data ? resolveTravelDestination(selected, data, indexes) : null;
    if (destination) {
      result.travelTarget = destination;
      add('Destination', destination.placeName ?? destination.mapName, destination.placeRef ?? undefined);
      if (destination.placeName && destination.placeName !== destination.mapName) add('Map', destination.mapName);
    } else add('Destination', 'Destination not available.');
  }
  if (kind === 'altar') {
    const guide = documents.get('mechanics:corruption');
    const altars = guide?.kind === 'mechanics' && guide.document.topic === 'corruption' ? guide.document.sections.find((section) => section.id === 'altars') : null;
    add('Purpose', altars ? 'Raises corruption once per timed dungeon.' : 'Altar of Corruption');
    const dungeon = [...documents.values()].find((document) => document.kind === 'places' && document.document.timedDungeon?.altars.some((spot) => spot.placementId === selected.placementId));
    if (dungeon?.kind === 'places') add('Dungeon', dungeon.document.ref.name, dungeon.document.ref);
  }
  if (kind === 'heroicConsole') {
    const guide = documents.get('mechanics:heroic-tier');
    const heroicGuide = guide?.kind === 'mechanics' && guide.document.topic === 'heroic-tier' ? guide.document : null;
    const matched = heroicGuide?.consoles?.find((console) => console.spot.placementId === selected.placementId);
    add('Action', matched ? 'Confirm here to enter Heroic Tier.' : 'Turn Heroic Tier on or off.');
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
    } else add('Purpose', 'Start a challenge here.');
  }
  if (kind === 'property' && !result.answerRows.length) add('Property', 'Property sign here.');
  if (!result.stepperPlacementIds.length) {
    const entityKey = selected.entityKeys.find((key) => indexes.placementsByEntryKey.get(key)?.some((spot) => spot.placementId === selected.placementId));
    result.stepperPlacementIds = entityKey ? (indexes.placementsByEntryKey.get(entityKey) ?? []).map((spot) => spot.placementId) : [selected.placementId];
  }
  if (result.coLocatedPlacementIds.length === 0) result.coLocatedPlacementIds = [selected.placementId];
  if (!result.placeName && item && source) result.placeName = source.place;
  if (!result.summary && entityPage?.document.description && kind !== 'itemSource' && kind !== 'flightMaster') result.summary = entityPage.document.description;
  if (kind === 'creature' && selected.movement.some((movement) => movement.kind === 'roaming' && !movement.usePois && movement.distance > 0)) {
    result.summary = 'Roams within this circle.';
  }
  if (!result.summary && result.placeName) {
    if (kind === 'creature') result.summary = selected.movement.some((movement) => movement.kind === 'roaming')
      ? `Roams ${result.placeName}.` : `Found in ${result.placeName}.`;
    else if (kind === 'merchant') result.summary = `Goods for sale in ${result.placeName}.`;
  }
  if (!result.summary) {
    const where = result.placeName ?? result.mapName;
    if (kind === 'boss') result.summary = `A boss in ${where}.`;
    else if (kind === 'questGiver') result.summary = `Quests start or finish here in ${where}.`;
    else if (kind === 'banker') result.summary = `Banker in ${where}.`;
    else if (kind === 'flightMaster') result.summary = `Flights leave from ${where}.`;
    else if (kind === 'craftingStation') result.summary = `A crafting station in ${where}.`;
    else if (kind === 'place') result.summary = `Marked on the ${result.mapName} map.`;
    else if (kind === 'travelPoint') result.summary = `Travel point in ${where}.`;
    else if (kind === 'altar') result.summary = `An altar in ${where}.`;
    else if (kind === 'challengeStone') result.summary = `A challenge stone in ${where}.`;
    else if (kind === 'heroicConsole') result.summary = `A Heroic console in ${where}.`;
    else if (kind === 'property') result.summary = `A property sign in ${where}.`;
    else if (kind === 'container') result.summary = `A ${selected.label.toLowerCase()} in ${where}.`;
  }
  if (!result.answerRows.length && kind !== 'travelPoint' && kind !== 'gatheringNode') add('Location', result.placeName ?? result.mapName);
  return result;
}
