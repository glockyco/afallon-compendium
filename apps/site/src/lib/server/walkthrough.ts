import type { PublicQuest, PublicSkill, Ref } from '@afallon/contracts/public';
import type { MapDataLoader } from '../map-data';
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
    directions: 'Look under the green awning beside the furnace. Use the dark iron anvil on a wooden stump.',
    ingredient: 'iron-bar', amount: 2, material: 'Iron Bars',
    source: { text: 'Smelt Iron Ore at the furnace beside the anvil. Each Iron Bar takes 3 Iron Ore.', href: '/skills/metallurgy/#getting-started', label: 'How to smelt Iron Bars' },
  },
  metallurgy: {
    item: 'iron-bar', query: 'iron bar', town: 'Oakenvale', station: 'furnace',
    placement: '56ee66beeb4cef25c966c358b053ee3062d731f0db1c78e8201af9d627d75938',
    directions: 'From the statue in the town square, head northwest to the tall clay furnace beside the green awning. Use the arched opening at the base.',
    ingredient: 'iron-ore', amount: 3, material: 'Iron Ore',
    source: { text: 'Mine Small Iron Veins near Oakenvale. Each gives 1–2 Iron Ore, so check your bag before heading to the furnace.', href: '/skills/mining/#getting-started', label: 'Where to mine Iron Ore' },
  },
  alchemy: {
    item: 'minor-health-potion', query: 'minor health', town: "Lily's Cabin", station: 'cauldron',
    placement: '46266513174b9959d64e95b2dc66f670a692a4e3dfc3fd57fb639ef42d453267',
    directions: 'Travel northeast from Oakenvale to Lily’s Cabin. Look outside for a black cauldron with white runes around the rim and bright green liquid inside.',
    ingredient: 'mysticleaf', amount: 2, material: 'Mysticleaf',
    source: { text: 'Gather Mysticleaf in Coalway Woods. You can pick it without a tool.', href: '/gathering-nodes/mysticleaf/', label: 'Find Mysticleaf' },
  },
  cooking: {
    item: 'spider-pie', query: 'spider', town: 'Oakenvale', station: 'cooking fire',
    placement: '0fdc14490d26970e8f36e0a3a172bb84bd3283cf2ab9b092583bc931512a5709',
    directions: 'Find the open fire beside the statue in the town square. Look for a metal spit over the flames.',
    ingredient: 'spider-leg', amount: 2, material: 'Spider Legs',
    source: { text: 'Hunt Coalway Broodspinners in Coalway Woods. Spider Legs are a possible drop, so check the loot after each fight.', href: '/npcs/coalway-broodspinner/', label: 'Find Coalway Broodspinners' },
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
    route: 'Head southwest from the statue in Oakenvale’s square. Look for silver crystals on a dark lump of ore against a large gray boulder beside the road.',
    action: 'Mine the vein and take the ore',
    result: 'Wait for the mining action to finish, then choose Take All in the loot window. A Small Iron Vein yields 1–2 Iron Ore and can also give Rough Stone.',
    summary: 'Buy a pickaxe in Oakenvale and mine a Small Iron Vein southwest of the square. Save 3 Iron Ore for your first Iron Bar.',
  },
  herbalism: {
    resource: 'Embercap',
    id: 'b7cada8b223bb8dfe6f7ecbe75007d349dc651e744e380a1dbd20157a751ed2d',
    marker: 'Embercap', title: 'Look for a red cap in the grass',
    route: 'From the statue in Oakenvale’s square, head southeast. Look low in the grass beside the rocks for a red mushroom with pale spots and drifting sparks.',
    action: 'Pick the mushroom',
    result: 'Wait for the gathering action to finish, then choose Take All. Check your bag for one Embercap.',
    summary: 'You can start Herbalism without a tool. Find an Embercap southeast of Oakenvale’s square and collect it for your first Herbalism XP.',
  },
  fishing: {
    resource: 'Fishing Hole',
    id: '758d9ed50f3527489e38991e6dccc144bd197d79ba7aa20f8416bb0515c8e31a',
    marker: 'Fishing hole', title: 'Find the shore of Lake Thaldrin',
    route: 'Head north from Oakenvale toward the snow line. Look for the stone bridge and reeds along the shore. The drawn map leaves out the water, so use the pin to find the bank.',
    action: 'Cast at a fishing hole',
    result: 'Wait for the cast to finish, then choose Take All in the loot window. Your catch can include a Frostscale Pike, a Shadowfin Eel or a Soaked Bag.',
    summary: 'Bring a rod and bait to Lake Thaldrin, north of Oakenvale. Fish at a marked hole along the shore.',
  },
};
export function guidePlacement(ids: string[], photographed?: string) {
  const id = photographed ?? (ids.length === 1 ? ids[0] : undefined);
  if (!id || !ids.includes(id)) throw Error('Review guide photo and placement before publishing');
  return id;
}

export async function walkthrough(skill: PublicSkill, reader: Reader): Promise<Walkthrough | undefined> {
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
  const place = site.places.find((row) => row.label === town && row.mapSpaceId === 'world-surface');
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
    const location = (slug === 'alchemy' ? 'outside ' : 'in ') + town;
    summary = 'Use ' + amount + ' at the ' + craft.station + ' ' + location + ' to make ' + product + ' for ' + rank.baseExperience + ' base XP.';
    steps.push(
      { stage: 'prepare', title: 'Collect ' + amount, text: craft.source.text, links: [{ ref: ingredient.counterpart }] },
      { stage: 'locate', title: 'Find the ' + craft.station + ' ' + location, text: craft.directions, links: [] },
      { stage: 'use', title: 'Make your first ' + product,
        text: 'Interact with the station and search for “' + craft.query + '”. Leave Have Materials unchecked to see the recipe even if you’re short on ingredients.',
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
      text: fishing ? 'Buy a Makeshift Angler and one Fish Bait for ' + cost + ' gold in total. You keep the rod, but each cast uses one Fish Bait. Buy extra if you plan to stay.' : 'Start at General Goods, north of the statue in Oakenvale’s square. Buy a pickaxe for ' + cost + ' gold and keep it in your bag. If you’re at Aradia’s Camp, Grimforge sells the same tool.',
      links: [...tools.map(({ ref },i) => ({ ref, note: firstSeller!.prices[i] + ' gold' })), ...merchants] }
      : { stage: 'prepare', title: 'Start in Oakenvale', text: 'You don’t need to buy anything. Leave a free slot in your bag and start at the statue beside the cooking fire.', links: [] },
      { stage: 'locate', title: notes.title, text: notes.route, links: [] });
    const next = skill.gatheringNodes.flatMap((row) => {
      const label = row.requirements.flatMap((group) => group.requirements).find((r) => r.label.startsWith(skill.ref.name + ' '))?.label;
      const level = Number(label?.match(/\d+/)?.[0]);
      return Number.isFinite(level) ? [{ ...row, level }] : [];
    }).sort((a,b) => a.level - b.level)[0];
    const gate = next?.requirements.flatMap((g) => g.requirements).find((r) => r.label.startsWith(skill.ref.name + ' '));
    steps.push({ stage: 'use', title: notes.action,
      text: 'Move close and look for “' + notes.resource + '” in the interaction prompt. Press the key shown (F by default). ' + notes.result + ' Each use gives ' + node.experience + ' base XP.',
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
