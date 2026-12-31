import { expect, test } from 'bun:test';
import type { PublicPlacement, PublicationData } from '@afallon/contracts/public';
import { emptySearchIndexes } from '../map-search';
import { arrivalView, entityResults, framePlacements, linkedPlacements, placeView } from './map-navigation';

const map = {
  maps: [
    { mapSpaceId: 'surface', bounds: { min: { x: -2000, y: -2000 }, max: { x: 2000, y: 2000 } } },
    { mapSpaceId: 'dungeon', bounds: { min: { x: 900, y: 0 }, max: { x: 1200, y: 200 } } },
  ],
  regions: [],
  world: { offsets: [{ mapSpaceId: 'surface', worldX: 0, worldY: 0 }, { mapSpaceId: 'dungeon', worldX: 1000, worldY: 0 }] },
  tileLayers: [
    { mapSpaceId: 'surface', kind: 'game-map', maxZoom: 0 },
    { mapSpaceId: 'surface', kind: 'captured', maxZoom: 1 },
    { mapSpaceId: 'dungeon', kind: 'game-map', maxZoom: 3 },
    { mapSpaceId: 'dungeon', kind: 'captured', maxZoom: 4 },
  ],
} as unknown as PublicationData;
const spot = (id: string, x: number, y: number, mapSpaceId = 'surface') => ({ placementId: id, position: [x, y], mapSpaceId, label: id }) as PublicPlacement;
const bandits = [spot('bandit-a', -200, 100), spot('bandit-b', 250, -100), spot('bandit-c', 1050, 200, 'dungeon')];
const unrelated = spot('unrelated', -700, 400);
const indexes = { ...emptySearchIndexes(),
  placementsById: new Map([...bandits, unrelated].map((placement) => [placement.placementId, placement])),
  placementsByEntryKey: new Map([['npcs:27', bandits]]),
};

function contains(view: { target: readonly number[]; zoom: number }, points: readonly PublicPlacement[], width: number, height: number): boolean {
  return points.every((placement) => {
    return Math.abs(placement.position[0] - view.target[0]!) <= width / 2 ** view.zoom / 2
      && Math.abs(placement.position[1] - view.target[1]!) <= height / 2 ** view.zoom / 2;
  });
}

test('an inbound selected link frames only its selected spot and respects an explicit camera', () => {
  const link = { selectedPlacementId: 'bandit-a', entityKey: 'npcs:27', view: null };
  const spots = linkedPlacements(link, indexes);
  expect(spots.map((placement) => placement.placementId)).toEqual(['bandit-a']);
  const view = framePlacements(map, spots, {}, 600, 400)!;
  expect(view.target).toEqual([-200, 100, 0]);
  expect(view.zoom).toBe(1);
  expect(linkedPlacements({ ...link, view: view }, indexes)).toEqual([]);
  expect(linkedPlacements({ ...link, selectedPlacementId: 'deleted' }, indexes)).toEqual([]);
  expect(framePlacements(map, [], {}, 600, 400)).toBeNull();
});

test('a dungeon spot frames no closer than its own imagery while a multi-map frame respects the least detailed map', () => {
  const dungeonView = framePlacements(map, [bandits[2]!], {}, 1600, 1000)!;
  expect(dungeonView.target).toEqual([1050, 200, 0]);
  expect(dungeonView.zoom).toBe(4);
  const multiMapView = framePlacements(map, [bandits[0]!, bandits[2]!], {}, 10000, 6000)!;
  expect(multiMapView.zoom).toBe(1);
  expect(contains(multiMapView, [bandits[0]!, bandits[2]!], 10000, 6000)).toBe(true);
});

test('entity spot framing includes translated distant spots in landscape and portrait views', () => {
  const spots = linkedPlacements({ selectedPlacementId: null, entityKey: 'npcs:27', view: null }, indexes);
  for (const [width, height] of [[1100, 650], [390, 640]]) {
    const view = framePlacements(map, spots, {}, width!, height!)!;
    expect(contains(view, bandits, width!, height!)).toBe(true);
    expect(contains(view, [unrelated], width!, height!)).toBe(false);
  }
  const moved = framePlacements(map, spots, { dungeon: { worldX: 1300, worldY: 0 } }, 1100, 650)!;
  expect(moved.target[0]).toBeGreaterThan(framePlacements(map, spots, {}, 1100, 650)!.target[0]);
});

test('an arrival stays back in a large map and shows a small map as a whole', () => {
  const surface = arrivalView(map, [bandits[0]!], {}, 1600, 1000)!;
  expect(framePlacements(map, [bandits[0]!], {}, 1600, 1000)!.zoom).toBe(1);
  expect(surface).toEqual({ target: [-200, 100, 0], zoom: -1 });
  const dungeon = arrivalView(map, [bandits[2]!], {}, 1200, 1000)!;
  expect(dungeon.target).toEqual([1050, 100, 0]);
  // The 300 units of the map fill 90% of the 1,200 px.
  expect(dungeon.zoom).toBeCloseTo(Math.log2(3.6));
  // A map that is larger than the view at the arrival zoom keeps that zoom and the spot in its middle.
  expect(arrivalView(map, [bandits[2]!], {}, 100, 80)).toEqual({ target: [1050, 200, 0], zoom: -1 });
  expect(arrivalView(map, [], {}, 1600, 1000)).toBeNull();
});

test('a place shows its own map, its spots in the overworld, or its outline when nothing is marked there', () => {
  const overworld = { ...map, maps: map.maps.map((entry) => entry.mapSpaceId === 'surface' ? { ...entry, mapSpaceId: 'world-surface' } : entry),
    regions: [{ id: 'gate', mapSpaceId: 'world-surface', name: 'Gate', shape: 'box', polygon: [[400, 400], [600, 400], [600, 500], [400, 500]] }] } as unknown as PublicationData;
  expect(placeView(overworld, { mapSpaceId: 'dungeon', regionIds: [] }, [], {}, 1200, 1000)!.target).toEqual([1050, 100, 0]);
  const camp = [spot('a', 0, 0, 'world-surface'), spot('b', 100, 0, 'world-surface')];
  expect(placeView(overworld, { mapSpaceId: 'world-surface', regionIds: ['gate'] }, camp, {}, 1200, 1000)).toEqual({ target: [50, 0, 0], zoom: -1 });
  expect(placeView(overworld, { mapSpaceId: 'world-surface', regionIds: ['gate'] }, [], {}, 1200, 1000)).toEqual({ target: [500, 450, 0], zoom: -1 });
  expect(placeView(overworld, { mapSpaceId: 'world-surface', regionIds: [] }, [], {}, 1200, 1000)!.target).toEqual([0, 0, 0]);
});

test('distant arrival sources retain the wider fitted zoom and translated center', () => {
  const distant = [spot('first', 0, 0), spot('second', 2000, 0)];
  const fitted = framePlacements(map, distant, {}, 390, 500)!;
  const arrival = arrivalView(map, distant, {}, 390, 500)!;
  expect(fitted.zoom).toBeLessThan(-1);
  expect(arrival).toEqual(fitted);
  expect(contains(arrival, distant, 390, 500)).toBe(true);
});

test('entity results include every linked enemy despite default category and viewport filters', () => {
  const visibleByDefault = [unrelated];
  const all = [...visibleByDefault, ...bandits];
  const entity = entityResults(all, 'npcs:27', indexes);
  expect(entity.map((placement) => placement.placementId)).toEqual(['bandit-a', 'bandit-b', 'bandit-c']);
  expect(entityResults(all, 'npcs:missing', indexes)).toEqual([]);
});
