import { expect, test } from 'bun:test';
import type { ContainerRow } from '@afallon/contracts/public';
import { itemSourcePlacementIds } from '../map-state';
import { containerGroups } from './container-rows';

const scene = (id: number, name: string) => ({ key: `scenes:${id}`, kind: 'places', name, slug: name.toLowerCase() }) as const;
const chest = (counterpart: ContainerRow['counterpart'], placementIds: string[], overrides: Partial<ContainerRow> = {}): ContainerRow => ({
  label: 'Wooden Treasure Chest (Locked)', min: 1, max: 1, chance: 4, availabilityIndex: 0, placementCount: placementIds.length, ...(counterpart ? { counterpart } : {}),
  places: placementIds.length ? [{ label: counterpart && 'name' in counterpart ? counterpart.name : 'Woods', mapSpaceId: 'world', spotCount: placementIds.length, placementIds }] : [], ...overrides,
});

test('a chest that stands in several places is listed once, and its map link still shows every spot', () => {
  const rows = [chest(scene(47, 'Afallon'), ['a', 'b']), chest(scene(15, 'Lumberjack'), []), chest(scene(9, 'Castle Ruins'), ['c']), chest(scene(9, 'Castle Ruins'), ['d'], { availabilityIndex: 1 })];
  const groups = containerGroups(rows);
  expect(groups.map(({ areas, spotCount, indices }) => ({ areas, spotCount, indices }))).toEqual([
    { areas: ['Afallon', 'Castle Ruins'], spotCount: 3, indices: [0, 2] },
    { areas: ['Castle Ruins'], spotCount: 1, indices: [3] },
  ]);
  expect([...itemSourcePlacementIds({ gatheredFrom: [], collectedFrom: [], inContainers: rows }, `inContainers:${groups[0]!.indices.join('.')}`)]).toEqual(['a', 'b', 'c']);
});
