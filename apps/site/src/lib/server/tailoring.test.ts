import { expect, test } from 'bun:test';
import type { LoadedMapData } from '../map-data';
import { stationView } from './tailoring';

test('station previews join the north and south tiles and omit unrelated imagery', () => {
  const tile = { z: 1, x: 0, y: -1, state: 'captured', url: 'https://map.invalid/data/assets/north.webp' };
  const map = {
    placements: [{ placementId: 'station', position: [64, -128] }],
    imagery: { layers: [{ kind: 'captured', maxZoom: 1, tileSize: 256, tiles: [
      tile, { ...tile, y: -2, url: 'https://map.invalid/data/assets/south.webp' },
      { ...tile, x: 4 }, { ...tile, z: 0 }, { ...tile, state: 'empty' },
    ] }] },
  } as unknown as LoadedMapData;
  expect(stationView(map, 'station')).toEqual([
    { x: -128, y: -256, size: 256, path: '/data/assets/north.webp' },
    { x: -128, y: 0, size: 256, path: '/data/assets/south.webp' },
  ]);
  expect(stationView(map, 'missing')).toEqual([]);
  expect(stationView({ ...map, imagery: null }, 'station')).toEqual([]);
});
