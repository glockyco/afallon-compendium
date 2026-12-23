import { expect, test } from 'bun:test';
import type { LoadedMapData } from '../map-data';
import { stationView } from './tailoring';

test('the drawn overview joins tiles north-up and keeps station links in source order', () => {
  const tile = { z: 1, x: 0, y: -1, state: 'captured', url: 'https://map.invalid/data/assets/north.webp' };
  const map = {
    placements: [{ placementId: 'station', position: [64, -128] }, { placementId: 'west', position: [-64, -192] }],
    imagery: { layers: [{ kind: 'captured', tiles: [] }, { kind: 'game-map', maxZoom: 1, tileSize: 256, tiles: [
      tile, { ...tile, y: -2, url: 'https://map.invalid/data/assets/south.webp' },
      { ...tile, x: 4 }, { ...tile, z: 0 }, { ...tile, state: 'empty' },
    ] }] },
  } as unknown as LoadedMapData;
  const view = stationView(map, ['station', undefined, 'west']);
  expect(view?.tiles).toEqual([
    { x: 480, y: -70, size: 256, path: '/data/assets/north.webp' },
    { x: 480, y: 186, size: 256, path: '/data/assets/south.webp' },
  ]);
  expect(view?.markers.map((m) => m.index)).toEqual([0, 2]);
  expect(view!.markers[0]!.x).toBeGreaterThan(view!.markers[1]!.x);
  expect(view!.markers[0]!.y).toBeLessThan(view!.markers[1]!.y);
  expect(stationView(map, ['missing'])).toBeUndefined();
  expect(stationView({ ...map, imagery: null }, ['station'])).toBeUndefined();
});

test('paired guide maps preserve the full north–south span and expand to 16:9 before projecting pins', () => {
  const tile = { z: 0, x: 0, y: -1, state: 'captured', url: 'https://map.invalid/map.webp' };
  const map = {
    placements: [{ placementId: 'shore', position: [0, 0] }, { placementId: 'town', position: [0, -400] }],
    imagery: { layers: [{ kind: 'game-map', maxZoom: 0, tileSize: 256, tiles: [tile] }] },
  } as unknown as LoadedMapData;
  const single = stationView(map, ['shore'], 'paired')!;
  expect([single.width, single.height]).toEqual([960, 540]);
  const pair = stationView(map, ['shore', 'town'], 'paired')!;
  expect([pair.width, pair.height]).toEqual([1280, 720]);
  expect(pair.markers[0]!.x * pair.width / 100).toBe(pair.tiles[0]!.x);
  expect(pair.markers[0]!.y * pair.height / 100).toBeCloseTo(pair.tiles[0]!.y);
  expect(pair.markers[1]!.y * pair.height / 100).toBeCloseTo(pair.tiles[0]!.y + 400);
});
