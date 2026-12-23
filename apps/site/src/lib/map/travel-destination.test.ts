import { expect, test } from 'bun:test';
import type { PublicPlacement, PublicationData, PublicRegion } from '@afallon/contracts/public';
import { emptySearchIndexes, type SearchIndexes } from '../map-search';
import { resolveTravelDestination } from './travel-destination';

const origin = { placementId: 'cave-door', mapSpaceId: 'surface', position: [0, 0], label: 'Cave', categories: ['travelPoint'],
  travel: { enabled: true, transitionId: 'door', destination: { status: 'resolved', mapSpaceId: 'cave', position: [100, 100] } },
} as PublicPlacement;
const arrival = { placementId: 'arrival-marker', mapSpaceId: 'cave', position: [122, 105], categories: ['travelPoint'], label: 'Return Point' } as PublicPlacement;
const creature = { placementId: 'nearby-enemy', mapSpaceId: 'cave', position: [100, 101], categories: ['enemy'], label: 'Wolf' } as PublicPlacement;
const unrelated = { placementId: 'different-area', mapSpaceId: 'cave', position: [202, 100], categories: ['travelPoint'], label: 'Other Door' } as PublicPlacement;
const region = { id: 'glacier', name: 'Glacier Cave', mapSpaceId: 'cave', shape: 'box', polygon: [[0, 0], [200, 0], [200, 200], [0, 200]] } as PublicRegion;
const otherRegion = { id: 'other', name: 'Other Cave', mapSpaceId: 'cave', shape: 'box', polygon: [[200, 0], [400, 0], [400, 200], [200, 200]] } as PublicRegion;
const data = { maps: [{ mapSpaceId: 'cave', label: 'Glacier Cave' }], regions: [region, otherRegion],
  placements: [origin, creature, arrival, unrelated] } as PublicationData;
const indexes: SearchIndexes = { ...emptySearchIndexes(), placementsById: new Map(data.placements.map((placement) => [placement.placementId, placement])),
  entriesByKey: new Map([['scenes:44', { ref: { key: 'scenes:44', kind: 'places' as const, name: 'Glacier Cave', slug: 'glacier-cave' }, hasPlacements: false, sourceKinds: [] }]]) };

test('resolved travel leads to its destination area and nearest published doorway, not the closest creature', () => {
  expect(resolveTravelDestination(origin, data, indexes)).toMatchObject({
    mapSpaceId: 'cave', mapName: 'Glacier Cave', placeName: 'Glacier Cave',
    placeRef: { name: 'Glacier Cave', slug: 'glacier-cave' }, placementId: arrival.placementId,
  });
});

test('missing destination doorway retains the exact arrival position without selecting an unrelated marker', () => {
  const withoutArrival = { ...data, placements: [origin, creature, unrelated] } as PublicationData;
  expect(resolveTravelDestination(origin, withoutArrival, indexes)).toMatchObject({ position: [100, 100], placeName: 'Glacier Cave', placementId: null });
  expect(resolveTravelDestination({ ...origin, travel: { ...origin.travel!, destination: { status: 'unresolved' } } }, data, indexes)).toBeNull();
});
