import type { PlacementRef, Price, PublicQuest, PublicSkill, Ref } from '@afallon/contracts/public';
import type { MapDataLoader } from '../map-data';
import { groupStationPlaces, type StationAreas } from '../station-places';
import { killChanceRangeText, nameOf } from '../format';
import { sortRows } from '../table';
import { collectPlacementRefs } from '@afallon/contracts/public/helpers';
import { directShops } from './shops';
import { stationView } from './tailoring';

type Reader = Pick<MapDataLoader, 'loadMap' | 'loadDocument'>;
interface Place { mapSpaceId: string; label: string }
interface Step { stage: 'prepare' | 'locate' | 'use'; title: string; text: string; links: { ref: Ref; note?: string; map?: boolean }[] }
export interface Walkthrough {
  slug: string;
  steps: Step[];
  destination: Ref;
  target: string;
  place: Place;
  overview: ReturnType<typeof stationView>;
  product?: string;
  recipeName?: string;
  summary: string;
  spot: string;
  marker: string;
  alternatives?: number;
  landmark?: { label: string };
  source?: { label: string; href: string };
}
interface StarterRecipe {
  item: string;
  query: string;
  town: string;
  station: string;
  placement: string;
  directions: string;
  ingredient: string;
  amount: number;
  material: string;
  source: { text: string; href: string; label: string };
}

const recipes: Record<string, StarterRecipe> = {
  smithing: {
    item: 'chest-key', query: 'chest key', town: 'Oakenvale', station: 'anvil',
    placement: 'ee612c396c30422f141de8775b5682b479e263fc7c178bd067039f4b38ee0d59',
    directions: 'The anvil sits on a wooden stump under the green awning beside the furnace.',
    ingredient: 'iron-bar', amount: 2, material: 'Iron Bars',
    source: { text: 'Smelt Iron Ore at the furnace beside the anvil. Each Iron Bar takes 3 Iron Ore.', href: '/skills/metallurgy/#getting-started', label: 'How to smelt Iron Bars' },
  },
  metallurgy: {
    item: 'iron-bar', query: 'iron bar', town: 'Oakenvale', station: 'furnace',
    placement: '56ee66beeb4cef25c966c358b053ee3062d731f0db1c78e8201af9d627d75938',
    directions: 'From the statue in the town square, head northwest to the tall clay furnace beside the green awning. Use the arched opening at the base.',
    ingredient: 'iron-ore', amount: 3, material: 'Iron Ore',
    source: { text: 'Each Small Iron Vein near Oakenvale yields 1 or 2 Iron Ore. You need to mine at least two veins.', href: '/skills/mining/#getting-started', label: 'Where to mine Iron Ore' },
  },
  alchemy: {
    item: 'minor-health-potion', query: 'minor health', town: "Aradia's Camp", station: 'cauldron',
    placement: '46266513174b9959d64e95b2dc66f670a692a4e3dfc3fd57fb639ef42d453267',
    directions: 'The black cauldron stands beside the furnace in the camp. It has white runes around the rim and bright green liquid inside.',
    ingredient: 'mysticleaf', amount: 2, material: 'Mysticleaf',
    source: { text: 'Gather Mysticleaf in Coalway Swamp or Coalway Woods. You can pick it without a tool.', href: '/gathering-nodes/mysticleaf/', label: 'Find Mysticleaf' },
  },
  cooking: {
    item: 'spider-pie', query: 'spider', town: 'Oakenvale', station: 'cooking fire',
    placement: '0fdc14490d26970e8f36e0a3a172bb84bd3283cf2ab9b092583bc931512a5709',
    directions: 'The cooking fire is beside the statue in the town square. A metal spit hangs over the flames.',
    ingredient: 'spider-leg', amount: 2, material: 'Spider Legs',
    source: { text: 'Every Coalway Broodspinner drops 1 or 2 Spider Legs. They live in Coalway Woods.', href: '/npcs/coalway-broodspinner/', label: 'Find Coalway Broodspinners' },
  },
};
const gathering: Record<string, [string,string,string[]]> = {
  fishing: ['fishing-hole-coalway','Lake Thaldrin',['makeshift-angler','fish-bait']],
  mining: ['small-iron-vein','Oakenvale',['pickaxe']],
  herbalism: ['embercap','Oakenvale',[]],
};

// Keep each photograph tied to its published placement, even when the other spawns change.
const fieldNotes = {
  mining: {
    resource: 'Small Iron Vein',
    id: '63d386fbc01f29948a9d5e865d6a91da7e416c179fb110bc1e80fdfd32e3d403',
    marker: 'Iron vein', title: 'Find a Small Iron Vein',
    route: 'From the statue in Oakenvale, head southwest. Look for a large gray boulder beside the road. The silver crystals at its base mark the vein.',
    action: 'Mine the vein and take the ore',
    result: (amount: (item: string) => string) => 'When the loot window opens, choose "Take All". Each vein yields ' + amount('iron-ore') + ' and sometimes Rough Stone.',
    summary: 'Buy a pickaxe in Oakenvale and mine a Small Iron Vein southwest of the square. Save 3 Iron Ore for your first Iron Bar.',
  },
  herbalism: {
    resource: 'Embercap',
    id: 'b7cada8b223bb8dfe6f7ecbe75007d349dc651e744e380a1dbd20157a751ed2d',
    marker: 'Embercap', title: 'Look for a red cap in the grass',
    route: 'Head southeast from the square. Look for a red mushroom with pale spots in the grass beside the rocks. Small sparks float above it.',
    action: 'Pick the mushroom',
    result: (amount: (item: string) => string) => 'Choose "Take All" to put ' + amount('embercap') + ' in your bag.',
    summary: 'Pick an Embercap southeast of the town square in Oakenvale. You can gather it without a tool.',
  },
  fishing: {
    resource: 'Fishing Hole',
    id: '758d9ed50f3527489e38991e6dccc144bd197d79ba7aa20f8416bb0515c8e31a',
    marker: 'Fishing hole', title: 'Find the shore of Lake Thaldrin',
    route: 'Head north from Oakenvale toward the snow line. Look for the stone bridge and reeds along the shore. The drawn map leaves out the water, so use the pin to find the bank.',
    action: 'Cast at a fishing hole',
    result: () => 'When the cast finishes, choose "Take All". You may catch a Frostscale Pike, a Shadowfin Eel or a Soaked Bag.',
    summary: 'Bring a rod and bait to Lake Thaldrin, north of Oakenvale. Fish at a marked hole along the shore.',
  },
};
export function guidePlacement(ids: string[], photographed?: string) {
  const id = photographed ?? (ids.length === 1 ? ids[0] : undefined);
  if (!id || !ids.includes(id)) throw Error('Review guide photo and placement before publishing');
  return id;
}

export async function walkthrough(skill: PublicSkill, reader: Reader, areas: StationAreas = {}): Promise<Walkthrough | undefined> {
  const slug = skill.ref.slug ?? '';
  const craft = recipes[slug], gather = gathering[slug];
  if (!craft && !gather) return;
  const first = craft?.item ?? gather![0];
  const town = craft?.town ?? gather![1];
  const steps: Step[] = [];
  let summary: string;
  const notes = Object.hasOwn(fieldNotes, slug) ? fieldNotes[slug as keyof typeof fieldNotes] : undefined;
  const page = await reader.loadDocument(craft ? 'items' : 'gatheringNodes', first);
  const recipe = page.kind === 'items' ? page.document.crafting : undefined;
  const station = recipe?.station;
  const destination = station?.key && station.slug ? await reader.loadDocument('craftingStations', station.slug) : page;
  if (destination.kind !== 'craftingStations' && destination.kind !== 'gatheringNodes') throw Error('Missing destination for ' + slug);
  const site = destination.document;
  const places = destination.kind === 'craftingStations' ? groupStationPlaces(site.places, areas) : site.places;
  const place = places.find((row) => row.label === town && row.mapSpaceId === 'world-surface');
  if (!place?.placementIds.length) throw Error('Check the starter location for ' + slug);
  if (craft) {
    const rank = recipe?.ranks[0];
    if (!recipe?.learnedByDefault || recipe.skill?.key !== skill.ref.key || recipe.product?.counterpart.key !== page.document.ref.key ||
        rank?.requiredLevel !== 1 || station?.key !== site.ref.key) throw Error('Recheck the first recipe for ' + slug);
    const product = page.document.ref.name;
    const ingredient = recipe.materials[0];
    if (!ingredient || recipe.materials.length !== 1 || !ingredient.counterpart.key ||
        ingredient.counterpart.slug !== craft.ingredient || ingredient.count !== craft.amount ||
        !recipe.recipe.name.toLowerCase().includes(craft.query) || recipe.product.count !== 1) throw Error('Review starter materials for ' + slug);
    const amount = ingredient.count + ' ' + craft.material;
    const location = (slug === 'alchemy' ? 'at ' : 'in ') + town;
    summary = 'At level 1, use ' + amount + ' at the ' + craft.station + ' ' + location + ' to make ' + product + ' for ' + rank.baseExperience + ' base XP.';
    steps.push(
      { stage: 'prepare', title: 'Collect ' + amount, text: craft.source.text, links: [{ ref: ingredient.counterpart }] },
      { stage: 'locate', title: 'Find the ' + craft.station + ' ' + location, text: craft.directions, links: [] },
      { stage: 'use', title: 'Make your first ' + product,
        text: 'Open the crafting window at the ' + craft.station + ' and search for "' + craft.query + '". If the recipe is missing, uncheck "Have Materials".',
        links: [{ ref: page.document.ref, note: rank.baseExperience + ' base XP' }] },
    );
  } else {
    if (!notes) throw Error('Missing capture for ' + slug);
    summary = notes.summary;
    const node = skill.gatheringNodes.find((row) => row.node.key === site.ref.key);
    const tools = await Promise.all(gather![2].map(async (item) => {
      const result = await reader.loadDocument('items', item);
      if (result.kind !== 'items') throw Error('Missing ' + item);
      return result.document;
    }));
    const labels = node?.requirements.flatMap((g) => g.requirements.map((r) => r.label));
    const expected = tools.map((tool,i) => (i ? 'uses up 1 ' : 'has ') + tool.ref.name);
    if (!node || labels?.length !== expected.length || !expected.every((label) => labels.includes(label))) throw Error('Check starter requirements for ' + slug);
    const sellers = (tools[0]?.soldBy ?? []).flatMap(({ counterpart }) => {
      const prices = tools.map((t) => t.soldBy.find((sale) => sale.counterpart.key === counterpart.key &&
        !sale.requirements.length && sale.price.currency.key !== null && sale.price.currency.slug === 'gold-coin')?.price.amount);
      if (!counterpart.key || prices.some((p) => p === undefined)) return [];
      return [{ ref: counterpart, prices: prices.map(Number) }];
    });
    const firstSeller = sellers[0];
    if (tools.length && (!firstSeller || sellers.some((s) => s.prices.some((p,i) => p !== firstSeller.prices[i])))) {
      throw Error('Review starter tool prices for ' + slug);
    }
    const merchants = await Promise.all(sellers.map(async ({ ref }) => {
      const npc = ref.slug && await reader.loadDocument('npcs',ref.slug);
      if (!npc || npc.kind !== 'npcs' || !npc.document.locations.length) throw Error('Missing vendor for ' + slug);
      const note = [...new Set(npc.document.locations.map((loc) => loc.label))].join(', ');
      return { ref, note, map: true };
    }));
    const fishing = slug === 'fishing';
    const cost = firstSeller?.prices.reduce((sum,n) => sum + n, 0);
    steps.push(tools.length ? { stage: 'prepare', title: fishing ? 'Buy a rod and bait' : 'Buy a pickaxe',
      text: fishing ? 'A Makeshift Angler and one Fish Bait cost ' + cost + ' gold together. You keep the rod. Buy one bait per cast.' : 'If you took the free pickaxe from the quarry where you started, go straight to the vein. Otherwise, buy one. From the statue in Oakenvale, head north up the slope. Take the steps on the west side of the road into General Goods. A pickaxe costs ' + cost + ' gold. Keep it in your bag. If the merchant is asleep, come back during the day.',
      links: [...tools.map(({ ref },i) => ({ ref, note: firstSeller!.prices[i] + ' gold' })), ...merchants] }
      : { stage: 'prepare', title: 'Start in Oakenvale', text: 'Leave a free slot in your bag. Start at the statue beside the cooking fire in the town square.', links: [] },
      { stage: 'locate', title: notes.title, text: notes.route, links: [] });
    const next = skill.gatheringNodes.flatMap((row) => {
      const label = row.requirements.flatMap((group) => group.requirements).find((r) => r.label.startsWith(skill.ref.name + ' '))?.label;
      const level = Number(label?.match(/\d+/)?.[0]);
      return Number.isFinite(level) ? [{ ...row, level }] : [];
    }).sort((a,b) => a.level - b.level)[0];
    const amount = (item: string) => {
      const loot = destination.kind === 'gatheringNodes' ? destination.document.yields.find(({ counterpart }) => counterpart.key !== null && counterpart.slug === item) : undefined;
      if (!loot?.min || !loot.max) throw Error('Check what you gather for ' + slug);
      return loot.min + (loot.min === loot.max ? '' : (loot.max === loot.min + 1 ? ' or ' : ' to ') + loot.max) + ' ' + nameOf(loot.counterpart);
    };
    const gate = next?.requirements.flatMap((g) => g.requirements).find((r) => r.label.startsWith(skill.ref.name + ' '));
    steps.push({ stage: 'use', title: notes.action,
      text: 'Move close enough to see "' + notes.resource + '" and press the key shown (F by default). ' + notes.result(amount) + ' Each use gives ' + node.experience + ' base XP.',
      links: next ? [{ ref: next.node, note: gate?.label }] : [] });
  }

  const world = await reader.loadMap('world-surface');
  const spot = guidePlacement(place.placementIds, notes?.id ?? craft?.placement);
  let square: string | undefined;
  if (notes) {
    const fire = await reader.loadDocument('craftingStations', 'cooking');
    if (fire.kind !== 'craftingStations') throw Error('Missing cooking fire');
    square = guidePlacement(fire.document.places.find((p) => p.label === 'Oakenvale' && p.mapSpaceId === world.mapSpaceId)?.placementIds ?? []);
  }
  const overview = stationView(world, [spot, square], 'paired');
  if (overview?.markers.length !== (square ? 2 : 1)) throw Error('Check the drawn map for ' + slug);
  return {
    slug, steps, summary, destination: site.ref, target: site.ref.key, spot,
    place: { label: town, mapSpaceId: place.mapSpaceId }, marker: notes?.marker ?? town,
    overview, product: craft?.item, alternatives: notes ? place.spotCount : undefined,
    landmark: square ? { label: 'Oakenvale' } : undefined,
    source: craft?.source,
    recipeName: recipe?.recipe.name,
  };
}

type ObjectiveRoute =
  | { kind: 'gather'; index: number; key: string; label: string; mapSpaceId: string; count: number }
  | { kind: 'drop'; index: number; creatures: { ref: Ref; rate?: string }[]; more: number }
  | { kind: 'search'; index: number; key: string; count: number }
  | { kind: 'purchase'; index: number; vendor: Ref; location: PlacementRef; unit: Price; total: Price };
export type QuestRoutes = ObjectiveRoute[];
const NAMED_CREATURES = 2;

// Only suggest a specific shop when the listing and the placement are unconditional.
// A merchant with several locations may be following a schedule.
export async function questRoutes(quest: PublicQuest, reader: Pick<Reader, 'loadDocument'>): Promise<QuestRoutes> {
  const locations = quest.starts.flatMap((start) => 'locations' in start ? start.locations ?? [] : []);
  const areas = locations.flatMap((loc) => [loc.label, loc.zone?.tab.name].map((label) => ({ label, mapSpaceId: loc.mapSpaceId })));
  const routes: QuestRoutes = [];
  for (const objective of quest.objectives) {
    if (objective.type !== 'getItem' || !objective.target.key || !objective.target.slug || objective.target.kind !== 'items') continue;
    const item = await reader.loadDocument('items', objective.target.slug);
    if (item.kind !== 'items') continue;
    const index = objective.index;
    if (item.document.soldBy.length === 1) {
      for (const { offer, location } of await directShops(item.document.soldBy, reader)) {
        routes.push({ kind: 'purchase', index, vendor: offer.counterpart, location,
          unit: offer.price, total: { ...offer.price, amount: offer.price.amount * objective.count } });
      }
    }
    nearby: for (const area of areas) {
      for (const source of item.document.gatheredFrom) {
        if (!source.counterpart?.key) continue;
        const place = source.places.find(p => p.label === area.label && p.mapSpaceId === area.mapSpaceId && p.placementIds.length);
        if (!place) continue;
        routes.push({ kind: 'gather', index, key: source.counterpart.key,
          label: place.label, mapSpaceId: place.mapSpaceId, count: place.placementIds.length });
        break nearby;
      }
    }
    if (routes.some((route) => route.index === index)) continue;
    const seen = new Set<string | null>();
    const drops = sortRows(item.document.droppedBy, (row) => row.killChance ?? row.chance, { id: 'chance', dir: 'desc' })
      .filter(({ counterpart: { key } }) => !seen.has(key) && Boolean(seen.add(key)));
    if (drops.length) routes.push({ kind: 'drop', index, more: Math.max(0, drops.length - NAMED_CREATURES),
      creatures: drops.slice(0, NAMED_CREATURES).map((row) => ({ ref: row.counterpart, ...(row.killChance === undefined ? {} : { rate: killChanceRangeText(row.killChance, row.killChance) }) })) });
    else if (item.document.sourceSpotCount) routes.push({ kind: 'search', index, key: objective.target.key, count: item.document.sourceSpotCount });
  }
  return routes;
}

/** The slug of every place page that a quest names, by name. The spots of a quest carry names and not pages. */
export function questPlacePages(quest: PublicQuest, entries: readonly { ref: Ref }[]): Record<string, string> {
  const names = new Set([
    ...[...quest.starts, ...quest.turnIns].flatMap((side) => 'areas' in side ? side.areas : []),
    ...collectPlacementRefs([quest.starts, quest.turnIns, quest.objectives]).map(({ label }) => label),
  ]);
  return Object.fromEntries(entries.flatMap(({ ref }) => ref.key !== null && ref.kind === 'places' && ref.slug && names.has(ref.name)
    ? [[ref.name, ref.slug]] : []));
}
