import { expect, test } from 'bun:test';
import type { PublicPlace, PublicPlacement } from '@afallon/contracts/public';
import { derivePlaceFacts, opensWithEverySpot, placeSpotIds } from './place-facts';

const npc = (id: number, name: string) => ({ key: `npcs:${id}`, kind: 'npcs', name, slug: name.toLowerCase().replaceAll(' ', '-') }) as const;
const place = (overrides: Partial<PublicPlace>) => ({
  ref: { key: 'scenes:46', kind: 'places', name: 'Barrowdeep', slug: 'barrowdeep' }, facts: { placeType: 'dungeon', levelRange: { min: 27, max: 31 }, guideIncluded: true },
  space: { mapSpaceId: 'barrowdeep', regionIds: [] }, bosses: [], creatures: [], services: [], entrances: [], ...overrides,
}) as unknown as PublicPlace;
const spot = (placementId: string, mapSpaceId: string) => ({ placementId, mapSpaceId }) as PublicPlacement;
const spots = [spot('gravemaw', 'barrowdeep'), spot('exit', 'barrowdeep'), spot('entrance', 'world-surface'), spot('banker', 'world-surface')];

test('a dungeon holds the spots on its map, and an area only the spots listed for it', () => {
  expect([...placeSpotIds(place({}), spots)]).toEqual(['gravemaw', 'exit']);
  expect([...placeSpotIds(place({ space: { mapSpaceId: 'world-surface', regionIds: [], placementIds: ['banker'] } }), spots)]).toEqual(['banker']);
  expect(placeSpotIds(place({ space: null }), spots).size).toBe(0);
});

test('a challenge in a copy of the overworld does not claim every overworld spot', () => {
  const heart = { key: 'items:162', kind: 'items', name: 'Heart of Corruption', slug: 'heart-of-corruption' } as const;
  const challenge = place({ space: { mapSpaceId: 'world-surface', regionIds: [] }, challengeStoneStart: { heart, count: 1, stoneName: 'Challenge Stone Blood', regionName: 'Coalway Swamp',
    spot: { placementId: 'entrance', mapSpaceId: 'world-surface', label: 'Coalway Swamp' } } });
  expect([...placeSpotIds(challenge, spots)]).toEqual(['entrance']);
  expect(derivePlaceFacts(challenge, 1).answerRows).toEqual([
    { label: 'Start', value: 'Challenge Stone in Coalway Swamp', placementId: 'entrance' },
    { label: 'Cost', value: '1 Heart of Corruption', ref: heart },
  ]);
});

test('only the overworld and its zones open with the usual categories', () => {
  const surface = { mapSpaceId: 'world-surface', regionIds: [], placementIds: [] };
  expect(opensWithEverySpot(place({}))).toBe(true);
  expect(opensWithEverySpot(place({ facts: { placeType: 'region', guideIncluded: false }, space: surface }))).toBe(true);
  expect(opensWithEverySpot(place({ facts: { placeType: 'zone', guideIncluded: false }, space: surface }))).toBe(false);
});

test('a place names its level, the way in, its services and every boss with its level', () => {
  const gravemaw = npc(389, 'Gravemaw the Risen'), alderic = npc(386, 'Ser Alderic the Forsworn');
  const facts = derivePlaceFacts(place({ bosses: [gravemaw, alderic],
    creatures: [{ counterpart: gravemaw, level: { min: 30, max: 30, scales: false }, placementCount: 1, roles: ['boss'] },
      { counterpart: alderic, level: { min: 26, max: 26, scales: false }, placementCount: 1, roles: ['boss'] }],
    services: [{ category: 'banker', placementCount: 1 }, { category: 'merchant', placementCount: 3 }],
    entrances: [{ place: { key: 'scenes:47', kind: 'places', name: 'Afallon', slug: 'afallon' }, placements: [{ placementId: 'entrance', mapSpaceId: 'world-surface', label: 'Oakenvale Cemetary' }] }],
  }), 25);
  expect(facts.title).toBe('Barrowdeep');
  expect(facts.chips).toEqual(['Level 27–31']);
  expect(facts.summary).toBeNull();
  expect(facts.answerRows).toEqual([
    { label: 'Entrance', value: 'Oakenvale Cemetary', placementId: 'entrance' },
    { label: 'Services', value: 'Banker and 3 Merchants' },
    { label: 'Boss', value: 'Ser Alderic the Forsworn · Level 26', ref: alderic },
    { label: 'Boss', value: 'Gravemaw the Risen · Level 30', ref: gravemaw },
  ]);
  expect(derivePlaceFacts(place({}), 0).summary).toBe('No spots are known here.');
});
