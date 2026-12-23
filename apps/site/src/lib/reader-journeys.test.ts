import { expect, test } from 'bun:test';
import type { PublicSearchEntry } from '@afallon/contracts/public';
import { destinations, search, searchIndex } from './discovery';
import { plan, type Catalog } from './craft-plan';

const item = (name: string, slug: string): PublicSearchEntry => ({
  ref: { name, kind: 'items', key: slug, slug }, sourceKinds: [], hasPlacements: false,
});
const entries = [item('Makeshift Angler','makeshift-angler'), item('Bolt of Linen','bolt-of-linen'), item('Bolt of Linen Cloth','long')];
const index = searchIndex(entries, destinations([], [
  { title: 'Finding Flights', href: '/mechanics/travel/#finding-flights', detail: 'Travel' },
  { title: 'Talent Points', href: '/mechanics/character-progression/#talent-points', detail: 'Character Progression' },
  { title: 'Meeting and Inviting', href: '/mechanics/adventurers/#meeting-and-inviting', detail: 'Adventurers' },
  { title: 'Crafting', href: '/mechanics/crafting-and-gathering/#crafting', detail: 'Crafting and Gathering' },
  { title: 'Enchanting', href: '/mechanics/crafting-and-gathering/#enchanting', detail: 'Crafting and Gathering' },
]));
test('player language reaches the requested destination first', () => {
  for (const [q, key] of Object.entries({
    'TAILORING guide': '/skills/tailoring/#getting-started', 'tailroing guide': '/skills/tailoring/#getting-started',
    'fast travel': '/mechanics/travel/#finding-flights', 'skill points': '/mechanics/character-progression/#talent-points',
    companions: '/mechanics/adventurers/#meeting-and-inviting', mounts: '/items/?itemType=MOUNT',
    enchanting: '/mechanics/crafting-and-gathering/#enchanting', 'how to craft': '/mechanics/crafting-and-gathering/#crafting',
    'fishing rod': 'makeshift-angler', 'linen bolt': 'bolt-of-linen', 'Bólt-of-Linen': 'bolt-of-linen',
  })) expect(search(q, index)[0]?.key).toBe(key);
  expect(search('!   ', index)).toEqual([]);
  expect(search('xyzabc', index)).toEqual([]);
});

function supply(key: string, ingredients: Record<string, number>, output = 1) {
  return { ref: item(key,key).ref, vendors: [], mapped: false,
    formula: Object.keys(ingredients).length ? { output, known: true, teachers: [],
      ingredients: Object.entries(ingredients).map(([key,count]) => ({key,count})) } : undefined };
}

test('combined demand rounds up batches and uses dependency order', () => {
  const graph: Catalog = { a: supply('a',{b:1,c:1}), b:supply('b',{d:3}), c:supply('c',{d:2}), d:supply('d',{e:3},2), e:supply('e',{}) };
  const rows = plan(graph,'a',3);
  expect(rows[0]).toMatchObject({key:'e',total:24});
  expect(rows[1]).toMatchObject({key:'d',total:15,batches:8,spare:1});
  expect(rows.at(-1)?.key).toBe('a');
  expect(() => plan(graph,'a',1.2)).toThrow();
  expect(() => plan(graph,'x',1)).toThrow();
  expect(() => plan({...graph,e:supply('e',{a:1})},'a',1)).toThrow();
});
