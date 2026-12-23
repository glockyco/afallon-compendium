import { expect, test } from 'bun:test';
import type { PublicPlacement, PublicationData, StaticDocument } from '@afallon/contracts/public';
import { emptySearchIndexes } from '../map-search';
import { mapLabel, selectionContext, spotMemberLabel, spotPlace, spotTitle } from './selection-context';

const spot = (id: string, x: number, entityKeys: string[] = [], category: 'enemy' | 'container' = 'enemy'): PublicPlacement => ({
  placementId: id, position: [x, 0], mapSpaceId: 'world', label: id, categories: [category], entityKeys, itemKeys: [], movement: [], searchText: id,
}) as unknown as PublicPlacement;
const first = spot('Bandit One', 10, ['npcs:bandit']);
const second = spot('Bandit Two', 20, ['npcs:bandit']);
const third = spot('Bandit Three', 30, ['npcs:bandit']);
const chest = spot('Treasure Chest', 20, [], 'container');
const unrelated = spot('Another Enemy', 21);
const placements = [first, second, third, chest, unrelated];
const data = { placements, maps: [{ mapSpaceId: 'world', label: 'Afallon' }], world: { offsets: [{ mapSpaceId: 'world', worldX: 0, worldY: 0 }] } } as PublicationData;
const indexes = { ...emptySearchIndexes(), placementsByEntryKey: new Map([['npcs:bandit', [first, second, third]]]) };

test('other spots retain publication order and wrap in both directions', () => {
  const start = selectionContext(first, data, indexes, {})!;
  const middle = selectionContext(second, data, indexes, {})!;
  const end = selectionContext(third, data, indexes, {})!;
  expect(start.previous?.placementId).toBe(third.placementId);
  expect(start.next?.placementId).toBe(second.placementId);
  expect(middle.spots.map((placement) => placement.placementId)).toEqual([first, second, third].map((placement) => placement.placementId));
  expect(middle.spotIndex).toBe(1);
  expect(middle.previous?.placementId).toBe(first.placementId);
  expect(middle.next?.placementId).toBe(third.placementId);
  expect(end.next?.placementId).toBe(first.placementId);
  expect(middle.mapName).toBe('Afallon');
  expect(selectionContext(chest, data, indexes, {})?.previous).toBeNull();
  expect(selectionContext(chest, data, indexes, {})?.next).toBeNull();
});

test('exact-overlap groups expose every member but exclude nearby spots', () => {
  const context = selectionContext(second, data, indexes, {})!;
  expect(context.members.map((member) => member.placementId)).toEqual([second.placementId, chest.placementId]);
  expect(context.members).not.toContain(unrelated);
  expect(selectionContext(chest, data, indexes, {})?.spots.map((placement) => placement.placementId)).toEqual([chest.placementId]);
  expect(selectionContext(null, data, indexes, {})).toBeNull();
});

test('co-located members identify the kind of repeated spot or a distinguishing level', () => {
  const same = [
    { ...first, label: 'Bandit' }, { ...second, label: 'Bandit' },
  ];
  expect(same.map((member) => spotMemberLabel(member, same))).toEqual(['Bandit Spawn Point 1 of 2', 'Bandit Spawn Point 2 of 2']);
  const different = [{ ...same[0]!, level: { min: 15, max: 20, scales: true } }, { ...same[1]!, level: { min: 21, max: 25, scales: true } }];
  expect(spotMemberLabel(different[0]!, different)).toContain('Level 15–20');
  expect(spotMemberLabel(chest, [chest, second])).toBe(chest.label);
});

test('flight results and hover name the NPC while identifying its particular stop', () => {
  const flight = { ...first, label: "Aradia's Camp Flight Point", categories: ['flightPoint'], entityKeys: ['npcs:399'] } as PublicPlacement;
  const named = { ...indexes, entriesByKey: new Map([['npcs:399', { ref: { key: 'npcs:399', kind: 'npcs', name: 'Skywarden' } }]]) } as unknown as typeof indexes;
  expect(spotTitle(flight, named)).toBe('Skywarden');
  expect(spotPlace(flight)).toBe("Aradia's Camp");
  expect(spotTitle(flight, indexes)).toBe("Aradia's Camp Flight Point");
  expect(spotTitle(chest, named)).toBe('Treasure Chest');
  expect(spotPlace(chest)).toBeNull();
});

test('map names use title case without capitalizing joining words', () => {
  expect(mapLabel('Afallon surface')).toBe('Afallon Surface');
  expect(mapLabel('Sanctum of the Veilpiercer')).toBe('Sanctum of the Veilpiercer');
});


test('place context names a published area only when its row contains the selected spot', () => {
  const npc = { kind: 'npcs', document: { places: [
    { label: 'Coalway Woods', placementIds: [first.placementId] },
    { label: 'Everleaf', placementIds: [second.placementId] },
  ] } } as unknown as StaticDocument;
  expect(selectionContext(second, data, indexes, {}, npc)?.placeName).toBe('Everleaf');
  expect(selectionContext(third, data, indexes, {}, npc)?.placeName).toBeNull();
  const item = { kind: 'items', document: { gatheredFrom: [], inContainers: [
    { places: [{ label: 'Afallon Chest', placementIds: [chest.placementId] }] },
  ], collectedFrom: [] } } as unknown as StaticDocument;
  expect(selectionContext(chest, data, indexes, {}, item)?.placeName).toBe('Afallon Chest');
});
