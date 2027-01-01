import type { EntityRef, PublicPageKind } from '@afallon/contracts/public';

/** A published page that a word in our own text leads to. `tree` names a talent tree of a class. */
export interface TextEntity { terms: readonly string[]; kind: PublicPageKind; slug: string; tree?: string }

const entity = (kind: PublicPageKind, slug: string, ...terms: string[]): TextEntity => ({ kind, slug, terms });

/**
 * Names in our own text, spelled as on their pages. A name can also be an ordinary word or belong to several pages, so
 * each one is listed with the page that our text means. The deployment audit reports a name that is missing here.
 */
export const TEXT_ENTITIES: readonly TextEntity[] = [
  entity('classes', 'assassin', 'Assassin'), entity('classes', 'druid', 'Druid'), entity('classes', 'hunter', 'Hunter'),
  entity('classes', 'necromancer', 'Necromancer'), entity('classes', 'shieldmaster', 'Shieldmaster'), entity('classes', 'wizard', 'Wizard'),
  { kind: 'classes', slug: 'druid', tree: 'Verdant Restoration', terms: ['Verdant Restoration'] },
  { kind: 'classes', slug: 'shieldmaster', tree: 'Templar', terms: ['Templar'] },
  entity('abilities', 'resurrect', 'Resurrect'),
  ...['Armor', 'Critical Hit Chance', 'Endurance', 'Energy', 'Experience Bonus', 'Health', 'Intellect', 'Item Power', 'Loot Chance', 'Luck', 'Magic Armor', 'Mana', 'Stamina', 'Strength']
    .map((name) => entity('stats', name.toLowerCase().replaceAll(' ', '-'), name)),
  entity('skills', 'bows', 'Bows'), entity('skills', 'crossbows', 'crossbows'), entity('skills', 'tailoring', 'Tailoring'),
  entity('effects', 'heroic-world-tier', 'Heroic World Tier'), entity('effects', 'prospecting', 'Prospecting'),
  ...['Silver', 'Gold', 'Duskmetal', 'Dawnpetal', 'Stormleaf', 'Ghostbloom']
    .map((name) => entity('effects', `${name.toLowerCase()}-attunement`, `${name} Attunement`)),
  entity('npcs', 'bloodshroom-colossus', 'Bloodshroom Colossus'), entity('npcs', 'ignivar-the-unhinged', 'Ignivar the Unhinged'),
  entity('npcs', 'vehlari-minion', 'Vehlari Minion'), entity('npcs', 'coalway-broodspinner', 'Coalway Broodspinner'),
  entity('npcs', 'general-goods', 'General Goods'), entity('npcs', 'entling', 'Entling', 'Entlings'),
  entity('places', 'oakenvale', 'Oakenvale'), entity('places', 'lake-thaldrin', 'Lake Thaldrin'), entity('places', 'aradias-camp', "Aradia's Camp"),
  entity('places', 'coalway-swamp', 'Coalway Swamp'), entity('places', 'coalway-woods', 'Coalway Woods'), entity('places', 'the-underglow', 'The Underglow'),
  entity('gatheringNodes', 'small-iron-vein', 'Small Iron Vein'), entity('gatheringNodes', 'embercap', 'Embercap'), entity('gatheringNodes', 'mysticleaf', 'Mysticleaf'),
  entity('items', 'corruption-token', 'Corruption Token'), entity('items', 'heart-of-corruption', 'Heart of Corruption'),
  entity('items', 'iron-ore', 'Iron Ore'), entity('items', 'iron-bar', 'Iron Bar'), entity('items', 'rough-stone', 'Rough Stone'),
  entity('items', 'makeshift-angler', 'Makeshift Angler'), entity('items', 'fish-bait', 'Fish Bait'), entity('items', 'frostscale-pike', 'Frostscale Pike'),
  entity('items', 'shadowfin-eel', 'Shadowfin Eel'), entity('items', 'soaked-bag', 'Soaked Bag'), entity('items', 'spider-leg', 'Spider Leg'),
  entity('items', 'linen-cloth', 'Linen Cloth'), entity('items', 'bolt-of-linen', 'Bolt of Linen'),
  entity('items', 'slippers-of-speed', 'Slippers of Speed'), entity('items', 'chest-key', 'Chest Key'),
];

/** Topics in our own text, in any letter case, with the guide section or the list that explains them. */
export const TEXT_TOPICS: Readonly<Record<string, string>> = {
  'need and greed': '/mechanics/loot/#need-and-greed',
  'dungeon finder': '/mechanics/loot/#dungeon-finder',
  'world loot': '/mechanics/loot/#creature-drops',
  'supply pack': '/mechanics/loot/#supply-packs',
  'heroic tier': '/mechanics/heroic-tier/#entering',
  'heroic console': '/mechanics/heroic-tier/#entering',
  'heroic creature': '/mechanics/heroic-tier/#empowered-creatures',
  'heroic gear': '/mechanics/heroic-tier/#heroic-gear',
  'heroic essence': '/mechanics/heroic-tier/#essence',
  'world quest': '/mechanics/world-quests/#participation',
  'heroic cache': '/mechanics/world-quests/#rewards',
  'quest experience': '/mechanics/character-progression/#quest-experience',
  'talent point': '/mechanics/character-progression/#talent-points',
  'talent tree': '/classes/', talents: '/classes/',
  adventurer: '/mechanics/adventurers/#meeting-and-inviting', 'your party': '/mechanics/adventurers/#meeting-and-inviting', 'party member': '/mechanics/adventurers/#meeting-and-inviting',
  'corruption altar': '/mechanics/corruption/#altars',
  'timed dungeon': '/mechanics/corruption/#timed-dungeons',
  corruption: '/mechanics/corruption/#altars',
  'critical hit': '/mechanics/combat/#critical-hits',
  'auto-attack': '/mechanics/combat/#damage-and-defense',
  enchanting: '/mechanics/crafting-and-gathering/#enchanting', enchantment: '/mechanics/crafting-and-gathering/#enchanting',
  attunement: '/mechanics/crafting-and-gathering/#attunement',
  crafting: '/mechanics/crafting-and-gathering/#crafting',
  gathering: '/mechanics/crafting-and-gathering/#node-selection',
  'crafting skill': '/skills/', 'gathering skill': '/skills/',
  'world modifier': '/controls/#world-modifiers',
  'auction house': '/auction-house/',
  'flight master': '/npcs/?role=flightPoint', vendor: '/npcs/?role=merchant', bosses: '/npcs/?role=boss',
  dungeons: '/places/?placeType=dungeon',
  'gear set': '/gear-sets/', gems: '/items/?itemType=GEM', faction: '/factions/', race: '/races/',
};

export type TextPart = { kind: 'text'; text: string } | { kind: 'topic'; text: string; href: string } | { kind: 'entity'; text: string; ref: EntityRef };
export interface TextLinkOptions {
  /** The address of the page that shows the text, without the site's base. A text never links to its own page. */
  page: string;
  /** The published references of the page, by term. */
  refs?: Readonly<Record<string, EntityRef>>;
  /** What the text around it already links. Every link adds its own target, so a later mention stays plain. */
  seen: Set<string>;
}

const escape = (term: string) => term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const terms = [...TEXT_ENTITIES.flatMap((row) => row.terms), ...Object.keys(TEXT_TOPICS)].sort((a, b) => b.length - a.length);
const PATTERN = new RegExp(`(?<![\\w-])(${terms.map(escape).join('|')})s?(?![\\w-])`, 'gi');
const names = new Set(TEXT_ENTITIES.flatMap((row) => row.terms));
export const refTarget = (ref: EntityRef) => `${ref.kind}/${ref.slug}${ref.variant ? `#${ref.variant}` : ''}`;

/** The text with a link on the first mention of each name and topic. */
export function linkText(text: string, { page, refs, seen }: TextLinkOptions): TextPart[] {
  const parts: TextPart[] = [];
  let last = 0;
  for (const match of text.matchAll(PATTERN)) {
    const term = match[1]!;
    const ref = names.has(term) ? refs?.[term] : undefined;
    const href = names.has(term) ? undefined : TEXT_TOPICS[term.toLowerCase()];
    if (!ref && !href) continue;
    const target = ref ? refTarget(ref) : href!;
    const own = ref ? page.endsWith(`/${ref.slug}/`) : href!.split(/[?#]/)[0] === page;
    if (own || seen.has(target)) continue;
    seen.add(target);
    // "The Verdant Restoration talent tree" needs no second link to all classes.
    if (ref?.kind === 'classes') seen.add('/classes/');
    if (match.index > last) parts.push({ kind: 'text', text: text.slice(last, match.index) });
    parts.push(ref ? { kind: 'entity', text: match[0], ref } : { kind: 'topic', text: match[0], href: href! });
    last = match.index + match[0].length;
  }
  if (last < text.length) parts.push({ kind: 'text', text: text.slice(last) });
  return parts;
}

/** The terms of entities that a text names. */
export const namedEntities = (text: string): Set<string> =>
  new Set([...text.matchAll(PATTERN)].map((match) => match[1]!).filter((term) => names.has(term)));
