import type { PublicKindEntry, PublicSearchEntry } from '@afallon/contracts/public';

export interface Destination { title: string; detail: string; href: string; aliases?: string[] }
const intent: Record<string, string[]> = {
  'travel/#finding-flights': ['fast travel', 'flight master', 'teleport'],
  'character-progression/#talent-points': ['skill points', 'talents', 'respec', 'reset talents', 'unlearn'],
  'loot/#need-and-greed': ['need', 'greed', 'loot roll', 'roll'],
  'adventurers/#reviving': ['revive', 'resurrect party', 'dead companion', 'dead party member'],
  'crafting-and-gathering/#crafting': ['how to craft', 'crafting guide'],
  'crafting-and-gathering/#enchanting': ['enchant', 'enchanting', 'apply a hem'],
  'adventurers/#meeting-and-inviting': ['companions', 'companion', 'recruit', 'hire party members'],
  'adventurers/#dungeon-finder-parties': ['dungeon finder', 'party finder'],
};
export function destinations(registry: PublicKindEntry[], sections: Destination[]): Destination[] {
  return [
    ...sections.map((s) => ({ ...s, aliases: intent[s.href.slice('/mechanics/'.length)] })),
    ...registry.filter((r) => r.list).map((r) => ({ title: r.plural, detail: 'Browse', href: '/' + r.route + '/' })),
    { title: 'Getting Started', detail: "Beginner's guide", href: '/start/', aliases: ['new player','beginner','first steps','tutorial cave','quarry tutorial','escape the quarry','first quest','getting started guide'] },
    { title: 'Controls and Settings', detail: 'Help', href: '/controls/', aliases: ['controls','settings','keybindings','keys','options'] },
    { title: 'Action Bar', detail: 'Controls and Settings', href: '/controls/#action-bar', aliases: ['hotbar','hot bar','lock action bar','remove skill'] },
    { title: 'Movement', detail: 'Controls and Settings', href: '/controls/#movement', aliases: ['strafe','strafing'] },
    { title: 'Controller', detail: 'Controls and Settings', href: '/controls/#controller', aliases: ['gamepad','steam deck'] },
    { title: 'World Modifiers', detail: 'Controls and Settings', href: '/controls/#world-modifiers', aliases: ['difficulty','drop rate','xp rate','world settings'] },
    { title: 'Saves', detail: 'Controls and Settings', href: '/controls/#saves', aliases: ['save file','save folder','backup','steam cloud'] },
    { title: 'Auction House', detail: 'Guide', href: '/auction-house/', aliases: ['auction','auctions','auctioneer','ah','sell items','mailbox'] },
    { title: 'Mounts', detail: 'Browse items', href: '/items/?itemType=MOUNT', aliases: ['mount'] },
    { title: 'Interactive Map', detail: 'Explore Afallon', href: '/map/' },
    { title: 'Crafting Planner', detail: 'Materials and costs', href: '/plan/' },
    ...['Tailoring','Fishing','Alchemy','Smithing','Cooking','Metallurgy','Mining','Herbalism'].map((name) => ({
      title: name + ' Guide', detail: 'Getting started', href: '/skills/' + name.toLowerCase() + '/#getting-started',
      aliases: ['how to ' + name.toLowerCase(), ...(name === 'Fishing' ? ['how to fish'] : [])],
    })),
  ];
}

export function normalize(value: string) {
  return value.normalize('NFKD').toLowerCase().replace(/\p{M}|['’]/gu, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

export function entityNames(entry: PublicSearchEntry) {
  return [entry.ref.name, ...entry.aliases ?? [], ...(entry.ref.kind === 'items' && entry.ref.slug === 'makeshift-angler'
    ? ['fishing rod', 'fishing pole'] : [])];
}

// A single insertion, deletion, substitution or adjacent transposition on a substantial word.
function near(a: string, b: string) {
  if (a.length < 5 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (a.length !== b.length) return a.slice(i + Number(a.length > b.length)) === b.slice(i + Number(b.length > a.length));
  return a.slice(i + 1) === b.slice(i + 1) ||
    (a[i] === b[i+1] && a[i+1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
}
export function matcher(query: string) {
  const needle = normalize(query);
  const tokens = needle.split(' ');
  return (text: string, fuzzy = true): number => {
    if (!needle) return Infinity;
    if (text === needle) return 0;
    if (text.startsWith(needle)) return 2;
    if (text.includes(needle)) return 3;
    const words = text.split(' ');
    let score = 4;
    for (const token of tokens) {
      if (words.some((w) => w.startsWith(token))) continue;
      if (!fuzzy || score === 5 || !words.some((w) => near(token, w))) return Infinity;
      score = 5;
    }
    return score;
  };
}

export function searchIndex(entries: readonly PublicSearchEntry[], links: Destination[]) {
  return [
    ...entries.map((entry) => ({ key: entry.ref.key, entry, title: entry.ref.name, names: entityNames(entry).map(normalize) })),
    ...links.map((link) => ({ key: link.href, link, title: link.title, names: [link.title, ...link.aliases ?? [], link.detail + ' ' + link.title].map(normalize) })),
  ];
}

export function search(query: string, index: ReturnType<typeof searchIndex>) {
  const match = matcher(query);
  const hits = index.map((row) => {
    let score = Infinity;
    for (const [i, name] of row.names.entries()) {
      const value = match(name);
      score = Math.min(score, value === 0 && (i || 'link' in row) ? 1 : value);
    }
    return { row, score };
  }).filter(({ score }) => Number.isFinite(score));
  return hits.sort((a,b) => a.score - b.score || a.row.title.localeCompare(b.row.title) || a.row.key.localeCompare(b.row.key))
    .map(({ row }) => row);
}
