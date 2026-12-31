import { categoryLabel, type ContainerRow, type Craft, type DropRow, type EntityRef, type FromItemRow, type GatherRow, type ItemWorldLoot, type LevelChance, type Price, type PublicItem, type PublicKindEntry, type Ref, type RequirementGroup, type VendorRow } from '@afallon/contracts/public';
import { formatNumber, listText, nameOf, percentText } from '../format';
import { chanceRange } from './level-loot';
import { sortRows, type SortValue } from '../table';
import { itemQuestSourceRows } from './quest-rows';
import { OVERWORLD_KEY } from '../place-destinations';

export type SummaryName = { ref: Ref } | { text: string };

/** One acquisition route, linked to its complete source relation. A chance never counts as guaranteed yield. */
export interface SummaryLine {
  id: string;
  label: string;
  names: SummaryName[];
  more: number;
  lowestPrice?: Price;
  /** What the cheapest seller or the best node asks for, such as an Item Power or a skill level and a tool. */
  requirements?: RequirementGroup[];
  text?: string;
  section?: EntityRef;
  guaranteedYield?: number;
  /** How many one quest gives: "up to 370 each". */
  yields?: string;
  spotCount?: number;
  detail?: string;
  /** A creature item's rate, kept separate from the loot list roll. */
  drop?: Pick<DropRow, 'chance' | 'killChance' | 'oddsUnavailable' | 'questOnly'>;
  /** The lowest and highest chance per kill of a route whose chance depends on the creature's level. */
  killChances?: { low: number; high: number };
  /** The text of the link to the full source section, when "See full <label> sources" reads badly. */
  linkText?: string;
}

const NAMED = 2;

function line(id: string, label: string, names: readonly SummaryName[], extra: Partial<SummaryLine> = {}): SummaryLine | undefined {
  if (!names.length) return undefined;
  const key = (name: SummaryName) => 'ref' in name ? name.ref.key ?? `label:${name.ref.label}` : `text:${name.text}`;
  const distinct = [...new Map(names.map((name) => [key(name), name])).values()];
  return { id, label, names: distinct.slice(0, NAMED), more: Math.max(0, distinct.length - NAMED), ...extra };
}

const byChance = <Row extends { chance?: number }>(rows: readonly Row[]) => sortRows(rows, (row): SortValue => row.chance, { id: 'chance', dir: 'desc' });
const spotTotal = (rows: readonly { places: readonly { mapSpaceId: string; placementIds: readonly string[] }[] }[]) =>
  new Set(rows.flatMap((row) => row.places.flatMap((place) => place.placementIds.map((id) => `${place.mapSpaceId}:${id}`)))).size;

/** The game calls its overworld Afallon, which tells a reader nothing about where to look. */
export const sceneName = (scene: Ref): string => scene.key === OVERWORLD_KEY ? 'the open world' : nameOf(scene);

/** One kind of object names the places where it stands. Several kinds name only themselves, because the map link has all spots. */
function containerNames(rows: readonly ContainerRow[]): SummaryName[] {
  const labels = [...new Set(byChance(rows).map((row) => row.label))];
  if (labels.length !== 1) return labels.map((text) => ({ text }));
  const scenes = [...new Set([...rows].sort((a, b) => Number(b.counterpart?.key === OVERWORLD_KEY) - Number(a.counterpart?.key === OVERWORLD_KEY)).flatMap((row) => row.counterpart ? [sceneName(row.counterpart)] : []))];
  if (!scenes.length) return [{ text: labels[0]! }];
  const named = scenes.length > NAMED + 1 ? [...scenes.slice(0, NAMED), `${formatNumber(scenes.length - NAMED)} more places`] : scenes;
  return [{ text: `${labels[0]} in ${listText(named)}` }];
}
function gatherName(row: GatherRow): SummaryName {
  return row.counterpart ? { ref: row.counterpart } : { text: row.label };
}
function lowestPrice(rows: readonly VendorRow[]): Price | undefined {
  return [...rows].sort((left, right) => left.price.amount - right.price.amount)[0]?.price;
}

/** The creature levels of World Loot as whole ranges: "of levels 21 to 29", "of levels 35 and higher", or "of any level". */
export function worldLootLevelPhrase(levels: readonly LevelChance[]): string {
  const ranges: { min: number; max?: number }[] = [];
  for (const run of levels) {
    const last = ranges.at(-1);
    if (last && last.max !== undefined && last.max + 1 === run.minLevel) last.max = run.maxLevel;
    else ranges.push({ min: run.minLevel, ...(run.maxLevel === undefined ? {} : { max: run.maxLevel }) });
  }
  if (ranges.length === 1 && ranges[0]!.min <= 1 && ranges[0]!.max === undefined) return 'of any level';
  const text = ranges.map(({ min, max }) => max === undefined ? `${formatNumber(min)} and higher` : min === max ? formatNumber(min) : `${formatNumber(min)} to ${formatNumber(max)}`);
  return `of ${ranges.length === 1 && ranges[0]!.min === ranges[0]!.max ? 'level' : 'levels'} ${text.join(' or ')}`;
}

/** The creatures that can drop an item as World Loot: "Creatures of levels 21 to 29", or "Elite or higher creatures of any level". */
export function worldLootSubject(world: ItemWorldLoot, sentenceStart = true): string {
  const creatures = world.minimumRank ? `${world.minimumRank} or higher creatures` : sentenceStart ? 'Creatures' : 'creatures';
  return `${creatures} ${worldLootLevelPhrase(world.levels)}`;
}

function worldLootLine(item: PublicItem): SummaryLine | undefined {
  const world = item.worldLoot;
  if (!world) return undefined;
  const chances = chanceRange(world.levels);
  return { id: 'world-loot', label: 'World Loot', names: [], more: 0, text: `${worldLootSubject(world)} can drop it`,
    ...(chances ? { killChances: chances } : {}) };
}

function startingGearLine(item: PublicItem): SummaryLine | undefined {
  const classes = item.startingGearOf.map((row) => ({ ...row.class, variant: 'starting-gear' })).filter((ref) => ref.slug);
  const entry = line('starting-gear-of', 'Starting gear', classes.map((ref) => ({ ref })));
  return entry && { ...entry, section: classes[0] };
}

/** The classes and the levels of a supply pack band: "Druid · Levels 6–11". */
export function packBandText(band: { classes: readonly Ref[]; minLevel?: number; maxLevel?: number }): string {
  const classes = band.classes.map(nameOf).join(', ') || 'All classes';
  const levels = band.minLevel === undefined ? 'All levels' : `Levels ${formatNumber(band.minLevel)}${band.maxLevel === undefined ? ' and higher' : `–${formatNumber(band.maxLevel)}`}`;
  return `${classes} · ${levels}`;
}

/** "Humanoid or Undead creatures", with the highest chance per kill and the creature level that gives it. */
function clothLootLine(item: PublicItem): SummaryLine | undefined {
  const cloth = item.clothDrop;
  if (!cloth) return undefined;
  const points = cloth.levels.flatMap((row) => row.maxLevel === undefined
    ? [{ level: row.minLevel, orHigher: true, chance: row.startChance }]
    : [{ level: row.minLevel, orHigher: false, chance: row.startChance }, { level: row.maxLevel, orHigher: false, chance: row.endChance ?? row.startChance }]);
  const best = points.reduce((top, point) => point.chance > top.chance ? point : top);
  const at = best.orHigher ? best.level <= 1 ? 'at every creature level' : `at creature levels ${formatNumber(best.level)} and higher` : `at creature level ${formatNumber(best.level)}`;
  return { id: 'cloth-loot', label: 'Cloth Loot', names: [], more: 0, text: `${cloth.creatureTypes.map(categoryLabel).join(' or ')} creatures can drop this cloth.`,
    detail: `Up to ${percentText(best.chance)} per kill ${at}` };
}

/** "Level 8", "Levels 8–14", "Levels 40 and higher", or "Every level". */
export function levelRangeText(minLevel: number, maxLevel: number | undefined): string {
  if (maxLevel === undefined) return minLevel <= 1 ? 'Every level' : `Levels ${formatNumber(minLevel)} and higher`;
  return minLevel === maxLevel ? `Level ${formatNumber(minLevel)}` : `Levels ${formatNumber(minLevel)}–${formatNumber(maxLevel)}`;
}

function fromItemsDetail(row: FromItemRow | undefined): string | undefined {
  if (!row) return undefined;
  return row.kind === 'chest' ? `${formatNumber(row.chance)}% per open` : packBandText(row);
}

export function lineHref(entry: SummaryLine, registry: readonly PublicKindEntry[], base: string): string | undefined {
  if (!entry.section) return `#${entry.id}`;
  const route = registry.find((kind) => kind.kind === entry.section!.kind)?.route;
  return route && entry.section.slug ? `${base}/${route}/${entry.section.slug}/#${entry.section.variant ?? ''}` : undefined;
}

/** Routes: known guaranteed quantities first; then shops that sell to anyone before chance sources, then known map spots, then stable source-kind order. */
export function itemSourceLines(item: PublicItem): SummaryLine[] {
  const creatureDrops = item.droppedBy;
  const firstDrop = byChance(creatureDrops)[0];
  const commonDropRate = firstDrop && creatureDrops.every((row) => row.chance === firstDrop.chance && row.killChance === firstDrop.killChance && row.oddsUnavailable === firstDrop.oddsUnavailable) ? firstDrop : undefined;
  const firstGather = byChance(item.gatheredFrom)[0];
  const vendors = sortRows(item.soldBy, (row): SortValue => row.price.amount, { id: 'price', dir: 'asc' });
  const quests = itemQuestSourceRows(item.rewardedBy, item.givenBy);
  const questYields = [...item.givenBy.map((row) => row.count), ...item.rewardedBy.filter((row) => !row.choice).map((row) => row.count)];
  const most = Math.max(0, ...questYields);
  const objects = line('collected-from', 'Search', containerNames(item.collectedFrom), { spotCount: spotTotal(item.collectedFrom) });
  const containers = line('found-in-containers', 'Search', containerNames(item.inContainers), { spotCount: spotTotal(item.inContainers) });
  const search = (objects?.spotCount ?? 0) >= (containers?.spotCount ?? 0) ? objects ?? containers : containers;
  const loot = line('dropped-by', 'Loot', byChance(creatureDrops).map((row) => ({ ref: row.counterpart })));
  const dungeonRewards = item.facts.dungeonRewards;
  const dungeon = dungeonRewards?.length
    ? line('dungeon-rewards', 'Dungeon reward', dungeonRewards.map((row) => ({ ref: row.place })), {
      ...(dungeonRewards.every((row) => row.guaranteed) ? {
        guaranteedYield: 1, text: `Every timed dungeon run ends with a reward bag that holds one ${item.ref.name}.`,
      } : { detail: 'Chance from boss reward bags' }),
    })
    : undefined;
  const routes: (SummaryLine | undefined)[] = [
    dungeon,
    item.crafting && { id: 'crafting', label: 'Craft', names: [], more: 0, guaranteedYield: item.crafting.product?.count,
      text: [item.crafting.skill ? nameOf(item.crafting.skill) : undefined, item.crafting.ranks[0] ? `level ${item.crafting.ranks[0].requiredLevel}` : undefined, item.crafting.station ? `at ${nameOf(item.crafting.station)} station` : undefined].filter(Boolean).join(' ') || item.crafting.recipe.name },
    line('gathered-from', firstGather?.skill && nameOf(firstGather.skill).toLowerCase() === 'mining' ? 'Mine' : 'Gather', byChance(item.gatheredFrom).map(gatherName), { spotCount: spotTotal(item.gatheredFrom), detail: firstGather?.chance !== undefined ? `${formatNumber(firstGather.chance)}% per use` : undefined, ...(firstGather?.requirements.length ? { requirements: firstGather.requirements } : {}) }),
    loot && { ...loot, ...(commonDropRate ? { drop: commonDropRate } : {}) },
    worldLootLine(item),
    search,
    line('sold-by', 'Buy', vendors.map((row) => ({ ref: row.counterpart })), { lowestPrice: lowestPrice(vendors), ...(vendors[0]?.requirements.length ? { requirements: vendors[0].requirements } : {}) }),
    line('from-quests', 'Quest reward', quests.map((row) => ({ ref: row.quest })), { guaranteedYield: most || undefined, ...(quests.length > 1 && most > 1 ? { yields: `${questYields.every((count) => count === most) ? '' : 'up to '}${formatNumber(most)} each` } : {}) }),
    clothLootLine(item),
    line('quest-pickups', 'Quest pickup', item.questPickups.map((row): SummaryName => row.quest ? { ref: row.quest } : row.kind === 'creature' ? { ref: row.counterpart } : { text: 'Placed pickup' }),
      { detail: 'While the quest needs it' }),
    item.dungeonFinder && { id: 'dungeon-finder', label: 'Dungeon Finder', names: [], more: 0, text: `Each successful Random run gives one ${item.ref.name}` },
    line('from-items', 'Open', item.fromItems.map((row) => ({ ref: row.source })), { detail: fromItemsDetail(item.fromItems[0]), linkText: 'See all items that give it' }),
    line('adventurer-starting-gear', 'Adventurer starting gear', item.startingGearOfAdventurers.map((ref) => ({ ref }))),
    line('gained-from-items', 'Use', item.gainedFromItems.map((ref) => ({ ref })), { linkText: 'See items that give it' }),
    startingGearLine(item),
  ];
  const direct = (route: SummaryLine) => Number(route.id === 'sold-by' && item.soldBy.some((row) => !row.requirements.length));
  return routes.filter((entry): entry is SummaryLine => entry !== undefined)
    .sort((a, b) => (b.guaranteedYield ?? 0) - (a.guaranteedYield ?? 0) || direct(b) - direct(a) || (b.spotCount ?? 0) - (a.spotCount ?? 0) || routes.indexOf(a) - routes.indexOf(b));
}

const PIECE_ROUTES = ['sold-by', 'crafting', 'dungeon-rewards', 'dropped-by', 'found-in-containers', 'collected-from', 'from-quests', 'world-loot', 'from-items'];

export interface SetSources {
  /** The merchants who sell every piece, with what they ask for first. */
  sellers: VendorRow[];
  pieces: Record<string, { price?: Price; routes: SummaryLine[] }>;
}

/** Where the pieces of a gear set come from. A shop always works, so only dungeons are worth naming beside one. */
export function setSources(pieces: readonly PublicItem[]): SetSources {
  const terms = (row: VendorRow) => JSON.stringify([row.counterpart.key, row.requirements]);
  const sellers = (pieces[0]?.soldBy ?? []).filter((row) => pieces.every((piece) => piece.soldBy.some((offer) => terms(offer) === terms(row))));
  const sold = new Set(sellers.map(terms));
  const rank = (route: SummaryLine) => PIECE_ROUTES.indexOf(route.id);
  return { sellers, pieces: Object.fromEntries(pieces.map((piece) => {
    const routes = itemSourceLines(piece).filter((route) => sellers.length ? route.id === 'dungeon-rewards' : rank(route) >= 0).sort((a, b) => rank(a) - rank(b)).slice(0, 2);
    return [piece.ref.key, { ...(sellers.length ? { price: lowestPrice(piece.soldBy.filter((offer) => sold.has(terms(offer)))) } : {}), routes }];
  })) };
}

/** An unbound loot list adds context only when the item has no published acquisition route. */
export function unboundLootTableNames(item: PublicItem, hasSources: boolean): string[] {
  return hasSources ? [] : [...new Set(item.lootTables.filter((table) => !table.source && !table.world).map((table) => table.name))];
}

export function summaryText(entry: SummaryLine): string {
  if (entry.text) return entry.text;
  const names = entry.names.map((name) => 'ref' in name ? nameOf(name.ref) : name.text);
  if (entry.more > 0) names.push(`${entry.more} more`);
  return names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0] ?? '';
}

