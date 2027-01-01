import { expect, test } from 'bun:test';
import type { PlacementRef } from '@afallon/contracts/public';
import { questPlaces } from './quest-places';

test('the place where the quest starts comes first, then the places with the most spots', () => {
  const spots = (label: string, ids: string[]) => ids.map((placementId): PlacementRef => ({ placementId, mapSpaceId: label, label }));
  const places = questPlaces([...spots('Mine', ['m1']), ...spots('Cave', ['c1', 'c2']), ...spots('Quarry', ['q1']), ...spots('Cave', ['c2'])], {
    href: ({ label }) => label === 'Mine' ? '/places/mine/' : undefined, starts: new Set(['Quarry']), mapHref: (_, { length }) => `map-${length}`,
  });
  expect(places.map(({ label, spots: count, start }) => [label, count, start])).toEqual([['Quarry', 1, true], ['Cave', 2, false], ['Mine', 1, false]]);
  expect(places.map(({ href }) => href)).toEqual([undefined, undefined, '/places/mine/']);
});
