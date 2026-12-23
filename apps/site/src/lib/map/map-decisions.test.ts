import { expect, test } from 'bun:test';
import type { PublicPlacement, PublicationData } from '@afallon/contracts/public';
import { emptySearchIndexes, type SearchIndexes } from '../map-search';
import { DEFAULT_MAP_STATE } from '../map-state';
import { boundsView, deriveMapResults, inboundCameraView, restoredLink, type MapResultsOptions } from './map-decisions';
const spot = (id: string, category: 'enemy' | 'container', x: number): PublicPlacement => ({
  placementId: id, position: [x, 0], mapSpaceId: 'world', label: id, categories: [category], entityKeys: [], itemKeys: [], movement: [], searchText: id,
}) as unknown as PublicPlacement;
const banditA = spot('bandit-a', 'enemy', 0), banditB = spot('bandit-b', 'enemy', 100), chest = spot('chest', 'container', 200);
const placements = [banditA, banditB, chest];
const indexes = { ...emptySearchIndexes(), placementsById: new Map(placements.map((placement) => [placement.placementId, placement])),
  entriesByKey: new Map([['items:shield', { ref: { key: 'items:shield' } }]]),
  placementsByEntryKey: new Map([['npcs:bandit', [banditA, banditB]], ['items:shield', [banditB, chest]], ['gatheringNodes:herb', [banditA, banditB]]]),
  placementSearchText: new Map(placements.map((placement) => [placement.placementId, placement.searchText])),
  searchEntries: [{ text: 'footman shield', entry: { ref: { key: 'items:shield' } } }],
} as unknown as SearchIndexes;
const data = { world: { bounds: { min: { x: -500, y: -500 }, max: { x: 500, y: 500 } }, offsets: [{ mapSpaceId: 'world', worldX: 0, worldY: 0 }] }, tileLayers: [{ mapSpaceId: 'world', maxZoom: 1 }], placements } as PublicationData;

function results(overrides: Partial<MapResultsOptions> = {}) {
  return deriveMapResults({ placements, indexes, categories: ['container'], entityKey: null, itemKey: null,
    itemPlacementIds: new Set(), itemSource: null, sourcePlacementIds: null, nodeSelected: false,
    nodePlacementIds: new Set(), nodePlace: null, nodePlaceIds: null, variantPlacementIds: null,
    searchLoaded: true, searchNeedle: '', ...overrides });
}

test('URL repair and initial camera intent preserve an explicit saved view and missing selections', () => {
  const restored = restoredLink(new URL('https://example.test/map/?amp;selected=bandit-a&x=1&y=2&z=0&zoom=1'));
  expect(restored.repaired).toBe(true);
  expect(restored.state.selectedPlacementId).toBe('bandit-a');
  expect(restored.state.view).toEqual({ target: [1, 2, 0], zoom: 1 });
  expect(inboundCameraView(restored.state, indexes, data, {}, 390, 500)).toBeNull();
  expect(inboundCameraView({ ...DEFAULT_MAP_STATE, selectedPlacementId: 'removed' }, indexes, data, {}, 390, 500)).toBeNull();
  expect(boundsView(data.world.bounds, 390, 500).target).toEqual([0, 0, 0]);
});

test('inbound item, source, entity, and place links frame only their published spots', () => {
  const item = { ...DEFAULT_MAP_STATE, itemKey: 'items:shield' };
  const framed = inboundCameraView(item, indexes, data, {}, 390, 500)!;
  expect(framed.target).toEqual([150, 0, 0]);
  expect(inboundCameraView({ ...item, itemSource: 'loot:chest' }, indexes, data, {}, 390, 500, { sourceIds: new Set(['chest']) })?.target).toEqual([200, 0, 0]);
  expect(inboundCameraView({ ...item, itemSource: 'loot:chest' }, indexes, data, {}, 390, 500)).toBeNull();
  expect(inboundCameraView({ ...DEFAULT_MAP_STATE, entityKey: 'npcs:bandit' }, indexes, data, {}, 390, 500)?.target).toEqual([50, 0, 0]);
  expect(inboundCameraView({ ...DEFAULT_MAP_STATE, placeKey: 'places:world' }, indexes, data, {}, 390, 500, { placeIds: new Set(['bandit-a']) })?.target).toEqual([0, 0, 0]);
  expect(inboundCameraView({ ...DEFAULT_MAP_STATE, entityKey: 'gatheringNodes:herb', nodePlace: 'world-herb' }, indexes, data, {}, 390, 500, { nodeIds: new Set(['bandit-b']) })?.target).toEqual([100, 0, 0]);
  expect(inboundCameraView({ ...item, view: { target: [8, 9, 0], zoom: 0 } }, indexes, data, {}, 390, 500)).toBeNull();
  expect(framed.zoom).toBe(-1);
});

test('inbound links to widely separated sources retain the full fitted view', () => {
  const distant = spot('far-bandit', 'enemy', 2000);
  const distantIndexes = { ...indexes, placementsByEntryKey: new Map([['npcs:distant', [banditA, distant]]]) };
  const view = inboundCameraView({ ...DEFAULT_MAP_STATE, entityKey: 'npcs:distant' }, distantIndexes, data, {}, 390, 500)!;
  expect(view.target).toEqual([1000, 0, 0]);
  expect(view.zoom).toBeLessThan(-1);
  expect(Math.abs(banditA.position[0] - view.target[0])).toBeLessThan(390 / 2 ** view.zoom / 2);
  expect(Math.abs(distant.position[0] - view.target[0])).toBeLessThan(390 / 2 ** view.zoom / 2);
});

test('filtering keeps stable all-map results while category counts ignore category selection', () => {
  expect(results().matching.map((placement) => placement.placementId)).toEqual(['chest']);
  expect(results().categoryCounts.enemy).toBe(2);
  expect(results({ entityKey: 'npcs:bandit' }).results.map((placement) => placement.placementId)).toEqual(['bandit-a', 'bandit-b']);
  expect(results({ searchNeedle: 'footman' }).results.map((placement) => placement.placementId)).toEqual(['bandit-b', 'chest']);
  expect(results({ itemKey: 'items:shield', itemPlacementIds: new Set(['bandit-b', 'chest']), itemSource: 'loot:chest', sourcePlacementIds: new Set(['chest']) }).results.map((placement) => placement.placementId)).toEqual(['chest']);
  expect(results({ itemKey: 'items:shield', itemPlacementIds: new Set(['bandit-b', 'chest']), categories: ['boss'] }).results.map((placement) => placement.placementId)).toEqual(['bandit-b', 'chest']);
  expect(results({ variantPlacementIds: new Set(['bandit-a', 'chest']) }).results.map((placement) => placement.placementId)).toEqual(['chest']);
});

test('clearing the final category leaves the counts available without showing every marker', () => {
  expect(results({ categories: [] }).matching).toEqual([]);
  expect(results({ categories: [] }).categoryCounts).toEqual(results().categoryCounts);
});
