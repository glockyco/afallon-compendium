import { expect, test } from 'bun:test';
import { groupStationPlaces } from './station-places';
import { nodePlacePlacementIds } from './map-state';
import { nodePlaceKey } from './node-place-key';

test('a shared 2D outline does not move a camp furnace to a distant cabin', () => {
  const groups = [
    { label: 'Cabin', mapSpaceId: 'world', placementIds: ['a','b'], spotCount: 2 },
    { label: 'Camp', mapSpaceId: 'world', placementIds: ['c'], spotCount: 1 },
    { label: 'Camp', mapSpaceId: 'cave', placementIds: ['d'], spotCount: 1 },
  ];
  const result = groupStationPlaces(groups, { a: 'Camp' });
  expect(result[0]).toEqual({ label: 'Camp', mapSpaceId: 'world', placementIds: ['a','c'], spotCount: 2 });
  expect(result.find(row => row.label === 'Cabin')?.placementIds).toEqual(['b']);
  expect(result.find(row => row.mapSpaceId === 'cave')).toEqual(groups[2]!);
  expect(groups[0]?.spotCount).toBe(2);
});

test('legacy station links resolve only when a current group is absent', () => {
  const place = { mapSpaceId: 'world', label: 'Cabin', placementIds: ['old'] };
  const key = nodePlaceKey(place);
  const original = { places: [place] };
  expect([...nodePlacePlacementIds({ places: [] }, key, original)]).toEqual(['old']);
  const current = { places: [{ ...place, placementIds: ['new'] }] };
  expect([...nodePlacePlacementIds(current, key, original)]).toEqual(['new']);
});
