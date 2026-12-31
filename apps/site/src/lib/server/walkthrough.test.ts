import { expect, test } from 'bun:test';
import type { PublicQuest, StaticDocument, VendorRow } from '@afallon/contracts/public';
import { guidePlacement, questRoutes } from './walkthrough';

test('a photographed resource stays on its placement when the group changes', () => {
  expect(guidePlacement(['another', 'photo', 'centre'], 'photo')).toBe('photo');
  expect(guidePlacement(['centre', 'photo'], 'photo')).toBe('photo');
  expect(() => guidePlacement(['replacement'], 'photo')).toThrow('Review guide photo');
});

test('an orientation landmark must resolve unambiguously', () => {
  expect(guidePlacement(['square'])).toBe('square');
  expect(() => guidePlacement([])).toThrow();
  expect(() => guidePlacement(['first', 'second'])).toThrow();
});

test('a shop route keeps the objective index and currency and excludes conditional or ambiguous offers', async () => {
  const vendor = { kind: 'npcs', key: 'npcs:1', name: 'Merchant', slug: 'merchant' } as const;
  const price = { amount: 8, currency: { kind: 'currencies', key: 'currencies:1', name: 'Token' } } as const;
  const offer: VendorRow = { counterpart: vendor, price, requirements: [] };
  const target = { key: 'items:1', slug: 'hops', kind: 'items', name: 'Hops' };
  const quest = { starts: [], objectives: [{ type: 'getItem', target, count: 10, index: 4 }] } as unknown as PublicQuest;
  const location = { placementId: 'camp', mapSpaceId: 'world', label: 'Camp' };
  const place = { availability: [], placements: [location] };
  const routes = (locations: unknown[], soldBy: VendorRow[] = [offer]) => questRoutes(quest, {
    loadDocument: async kind => (kind === 'items'
      ? { kind, document: { soldBy, gatheredFrom: [], droppedBy: [] } }
      : { kind, document: { ref: vendor, locations } }) as unknown as StaticDocument,
  });
  expect(await routes([place])).toEqual([{ kind: 'purchase', index: 4, vendor, location, unit: price, total: { ...price, amount: 80 } }]);
  expect(await routes([])).toEqual([]);
  expect(await routes([place, place])).toEqual([]);
  expect(await routes([{ ...place, availability: ['night'] }])).toEqual([]);
  expect(await routes([{ ...place, placements: [location, location] }])).toEqual([]);
  expect(await routes([place], [offer, offer])).toEqual([]);
  expect(await routes([place], [{ ...offer, requirements: [{}] as VendorRow['requirements'] }])).toEqual([]);
});

test('an item without a shop route names the creatures that drop it most often, and then the spots to search', async () => {
  const quest = { starts: [], objectives: [{ type: 'getItem', target: { key: 'items:1', slug: 'hide', kind: 'items', name: 'Hide' }, count: 3, index: 0 }] } as unknown as PublicQuest;
  const drop = (id: number, killChance: number) => ({ counterpart: { kind: 'npcs', key: `npcs:${id}`, name: `Wolf ${id}` }, killChance });
  const routes = (document: object) => questRoutes(quest, { loadDocument: async () => ({ kind: 'items', document: { soldBy: [], gatheredFrom: [], droppedBy: [], ...document } }) as unknown as StaticDocument });
  const [route] = await routes({ droppedBy: [drop(1, 5), drop(2, 40), drop(1, 20), drop(3, 10)], sourceSpotCount: 9 });
  expect(route).toMatchObject({ kind: 'drop', index: 0, more: 1, creatures: [{ ref: { name: 'Wolf 2' }, rate: '40% per kill' }, { ref: { name: 'Wolf 1' }, rate: '20% per kill' }] });
  expect(await routes({ sourceSpotCount: 9 })).toEqual([{ kind: 'search', index: 0, key: 'items:1', count: 9 }]);
});
