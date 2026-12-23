import type { PublicQuest, PublicSkill, Ref } from '@afallon/contracts/public';
import type { MapDataLoader } from '../map-data';
import { stationView } from './tailoring';

type Reader = Pick<MapDataLoader, 'loadMap' | 'loadDocument'>;
interface Place { mapSpaceId: string; label: string }
interface Step { title: string; text: string; links: { ref: Ref; note?: string; map?: boolean }[] }
export interface Walkthrough {
  slug: string;
  steps: Step[];
  destination: Ref;
  target: string;
  place: Place;
  overview: ReturnType<typeof stationView>;
  product?: string;
  landmark?: { label: string; key: string };
}
const directions: Record<string, string> = {
  smithing: 'Look under the green awning beside the furnace. Use the dark iron anvil on a wooden stump.',
  metallurgy: 'Look for a tall clay furnace beside the green awning. Use the arched opening at the base.',
  cooking: 'Find the open fire beside the statue in the town square. Look for a metal spit over the flames.',
  alchemy: 'Look outside the cabin for a black cauldron with white runes around the rim and bright green liquid inside.',
};
const queries: Record<string, string> = { smithing: 'chest key', metallurgy: 'iron bar', cooking: 'spider', alchemy: 'minor health' };
const recipes: Record<string, [string,string]> = {
  smithing: ['chest-key','Oakenvale'], metallurgy: ['iron-bar','Oakenvale'],
  alchemy: ['minor-health-potion',"Lily's Cabin"], cooking: ['spider-pie','Oakenvale'],
};
const gathering: Record<string, [string,string,string[]]> = {
  fishing: ['fishing-hole-coalway','Lake Thaldrin',['makeshift-angler','fish-bait']],
  mining: ['small-iron-vein','Coalway Woods',['pickaxe']],
  herbalism: ['embercap','Oakenvale',[]],
};

export async function walkthrough(skill: PublicSkill, reader: Reader): Promise<Walkthrough | undefined> {
  const slug = skill.ref.slug ?? '';
  const craft = recipes[slug], gather = gathering[slug];
  if (!craft && !gather) return;
  const [first, town] = craft ?? gather!;
  const steps: Step[] = [];
  const page = await reader.loadDocument(craft ? 'items' : 'gatheringNodes', first);
  const recipe = page.kind === 'items' ? page.document.crafting : undefined;
  const station = recipe?.station;
  const destination = station?.key && station.slug ? await reader.loadDocument('craftingStations', station.slug) : page;
  if (destination.kind !== 'craftingStations' && destination.kind !== 'gatheringNodes') throw Error('Missing destination for ' + slug);
  const site = destination.document;
  const place = site.places.find((row) => row.label === town && row.mapSpaceId === 'world-surface');
  if (!place?.placementIds.length) throw Error('Check the starter location for ' + slug);
  if (craft) {
    const rank = recipe?.ranks[0];
    if (!recipe?.learnedByDefault || recipe.skill?.key !== skill.ref.key || recipe.product?.counterpart.key !== page.document.ref.key ||
        rank?.requiredLevel !== 1 || station?.key !== site.ref.key) throw Error('Recheck the first recipe for ' + slug);
    steps.push({ title: 'Gather the ingredients', text: 'For one craft, bring the following. Select an ingredient to see where to get it.',
      links: recipe.materials.map(({ count, counterpart }) => ({ ref: counterpart, note: count + ' needed' })) },
      { title: 'Find the station in ' + town, text: directions[slug]!, links: [{ ref: site.ref }] },
      { title: 'Make ' + page.document.ref.name, text: 'You know this recipe at level 1. Search for “' + queries[slug] + '”, select ' + (slug==='smithing'?'Simple Chest Key':recipe.recipe.name) + ' and choose Create. Each craft gives ' + rank.baseExperience + ' base XP before modifiers.',
        links: [{ ref: page.document.ref }] });
  } else {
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
    steps.push(tools.length ? { title: fishing ? 'Buy a rod and bait' : 'Buy a pickaxe',
      text: fishing ? 'Bring ' + cost + ' gold for a rod and one bait. You keep the rod, but each cast uses one Fish Bait. Buy extra if you plan to stay.' : 'You only need one pickaxe. Either merchant sells it.',
      links: [...tools.map(({ ref },i) => ({ ref, note: firstSeller!.prices[i] + ' gold' })), ...merchants] }
      : { title: 'Start with Embercap', text: 'You can gather this mushroom without buying a tool. Look around Oakenvale before heading into Coalway Woods.', links: [] },
      { title: 'Look around ' + town, text: (fishing ? 'Head north from Oakenvale toward the snow line. The drawn map leaves out the water. ' : '') + 'The map shows ' + place.spotCount + ' possible spots. If one is empty, check another marker.',
        links: [{ ref: site.ref }] });
    const next = skill.gatheringNodes.flatMap((row) => {
      const label = row.requirements.flatMap((group) => group.requirements).find((r) => r.label.startsWith(skill.ref.name + ' '))?.label;
      const level = Number(label?.match(/\d+/)?.[0]);
      return Number.isFinite(level) ? [{ ...row, level }] : [];
    }).sort((a,b) => a.level - b.level)[0];
    const gate = next?.requirements.flatMap((g) => g.requirements).find((r) => r.label.startsWith(skill.ref.name + ' '));
    steps.push({ title: fishing ? 'Fish at the marked holes' : 'Gather at the marked spots',
      text: 'Each use gives ' + node.experience + ' base XP.' + (next ? ' As your skill rises, try the next resource.' : ' See the full list below for other resources.'),
      links: next ? [{ ref: next.node, note: gate?.label }] : [] });
  }
  const world = await reader.loadMap('world-surface');
  const ids = new Set(place.placementIds);
  const spots = world.placements.filter((spot) => ids.has(spot.placementId));
  if (spots.length !== ids.size) throw Error('Missing map placements for ' + slug);
  // Mark an actual spot near the centre of the group, independent of publication order.
  const distance = (point: number[]) => spots.reduce((sum, spot) =>
    sum + Math.hypot(point[0]! - spot.position[0], point[1]! - spot.position[1]), 0);
  const centre = spots.map((spot) => ({ id: spot.placementId, distance: distance([...spot.position]) }))
    .sort((a,b) => a.distance - b.distance || a.id.localeCompare(b.id))[0]!;
  let landmark;
  if (slug === 'fishing') {
    const townNpc = await reader.loadDocument('npcs','thorne-ambercask');
    if (townNpc.kind !== 'npcs') throw Error('Missing Oakenvale landmark');
    const inn = townNpc.document.locations.find((row) => row.label === 'Oakenvale')?.placements[0];
    if (!inn || inn.mapSpaceId !== world.mapSpaceId) throw Error('Check Oakenvale landmark');
    landmark = { label: inn.label, key: inn.placementId };
  }
  const overview = stationView(world, [centre.id, landmark?.key]);
  return { slug, steps, destination: site.ref, target: site.ref.key, place: { label: town, mapSpaceId: place.mapSpaceId }, overview, product: craft?.[0], landmark };
}

export async function questRoutes(quest: PublicQuest, reader: Reader) {
  const locations = quest.starts.flatMap((start) => 'locations' in start ? start.locations ?? [] : []);
  const areas = locations.flatMap((loc) => [loc.label, loc.zone?.tab.name].map((label) => ({ label, mapSpaceId: loc.mapSpaceId })));
  return (await Promise.all(quest.objectives.map(async (o) => {
    if (o.type !== 'getItem' || !o.target.key || !o.target.slug || o.target.kind !== 'items') return [];
    const item = await reader.loadDocument('items', o.target.slug);
    if (item.kind !== 'items') return [];
    for (const area of areas) for (const source of item.document.gatheredFrom) {
      const place = source.places.find((p) => p.label === area.label && p.mapSpaceId === area.mapSpaceId);
      if (place && source.counterpart?.key && place.placementIds.length) return [{ index: o.index, key: source.counterpart.key,
        label: place.label, mapSpaceId: place.mapSpaceId, count: place.placementIds.length }];
    }
    return [];
  }))).flat();
}
export type QuestRoutes = Awaited<ReturnType<typeof questRoutes>>;
