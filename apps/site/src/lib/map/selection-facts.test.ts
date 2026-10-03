import { expect, test } from 'bun:test';
import type { PublicPlacement, StaticDocument } from '@afallon/contracts/public';
import type { SearchIndexes } from '../map-search';
import { deriveSelectionFacts } from './selection-facts';

const chestIds = [
  '580d7059221da615a45485ed7842840e97a40136b5980fa71b32b565cee22af4',
  '9afd49e646cf383a8d07013675c109007884d1f4c0d2f82d380210b9d611c27b',
];
const ref = { key: 'items:16', kind: 'items', name: 'Novice Plate Chest', slug: 'novice-plate-chest' } as const;
const item = {
  kind: 'items', document: {
    ref, art: {}, description: null, sourceAvailabilities: [[], [], []],
    inContainers: [
      { label: 'Backpack', chance: 100, availabilityIndex: 0, placementCount: 1, places: [{ label: 'Coalway Woods', mapSpaceId: 'world-surface', placementIds: ['unrelated'], spotCount: 1 }] },
      { label: 'Other Chest', chance: 35, availabilityIndex: 0, placementCount: 1, places: [{ label: 'Abandoned Quarry', mapSpaceId: 'abandoned-quarry', placementIds: ['wrong'], spotCount: 1 }] },
      { label: 'Another Chest', chance: 5, availabilityIndex: 1, placementCount: 1, places: [{ label: 'Abandoned Quarry', mapSpaceId: 'abandoned-quarry', placementIds: ['also-wrong'], spotCount: 1 }] },
      { label: 'Chest', chance: 8, min: 1, max: 1, availabilityIndex: 2, placementCount: 2, places: [{ label: 'Abandoned Quarry', mapSpaceId: 'abandoned-quarry', placementIds: chestIds, spotCount: 2 }] },
    ], gatheredFrom: [], collectedFrom: [],
  },
} as unknown as Extract<StaticDocument, { kind: 'items' }>;
const art = { url: `art/${'a'.repeat(64)}.webp`, sha256: 'a'.repeat(64), bytes: 400, width: 128, height: 128 };
function placement(placementId: string, categories: PublicPlacement['categories'], overrides: Partial<PublicPlacement> = {}): PublicPlacement {
  return {
    placementId, mapSpaceId: 'abandoned-quarry', position: [10, 20], height: 0,
    label: 'Chest', categories, entityKeys: [], itemKeys: [], searchText: '', areas: [], movement: [], ...overrides,
  };
}
const chest = placement(chestIds[0]!, ['container'], { itemKeys: ['items:16'] });
const otherChest = placement(chestIds[1]!, ['container'], { itemKeys: ['items:16'] });
const wrongChest = placement('wrong', ['container'], { itemKeys: ['items:16'] });
const indexes = {
  placementsById: new Map([chest, otherChest, wrongChest].map((spot) => [spot.placementId, spot])),
  placementsByEntryKey: new Map([['items:16', [chest, otherChest, wrongChest]]]), entriesByKey: new Map(), searchEntries: [], placementSearchText: new Map(), placementSummaries: new Map(),
} satisfies SearchIndexes;
const input = { selected: chest, page: null, indexes };

test('an item link answers only the selected exact source, retaining its per-open rate and source-specific spots', () => {
  const facts = deriveSelectionFacts({ ...input, itemPage: item, itemSource: 'inContainers:3', coLocated: [chest, wrongChest] });
  expect(facts.kind).toBe('itemSource');
  expect(`${facts.kindLabel} ${facts.title}`).toBe('Source for Novice Plate Chest');
  expect(facts.answerRows[0]).toMatchObject({ label: 'This Spot', value: 'Novice Plate Chest × 1 · 8% per open', ref });
  expect(facts.stepperPlacementIds).toEqual(chestIds);
  expect(facts.coLocatedPlacementIds).toEqual([chest.placementId, wrongChest.placementId]);
  expect(facts.placeName).toBe('Abandoned Quarry');
  expect(facts.answerRows.some((row) => row.value.includes('35%'))).toBe(false);
});

test('a matching chest shows available items; absent documents do not imply empty loot', () => {
  const known = deriveSelectionFacts({ ...input, documents: new Map([['items:16', item]]) });
  expect(known.answerRows[0]).toMatchObject({ label: 'May Contain', value: 'Novice Plate Chest × 1 · 8% per open', ref });
  expect(known.summary).toBe('A chest in Abandoned Quarry.');
  expect(known.stepperPlacementIds).toEqual(chestIds);
  const unavailable = deriveSelectionFacts(input);
  expect(unavailable.answerRows).toEqual([{ label: 'Location', value: 'Abandoned Quarry' }]);
  expect(unavailable.summary).toBeNull();
});

test('unmatched item source cannot borrow a same-named chest or an unrelated source row', () => {
  const facts = deriveSelectionFacts({ ...input, selected: wrongChest, itemPage: item, itemSource: 'inContainers:3', documents: new Map([['items:16', item]]) });
  expect(facts.kind).toBe('container');
  expect(facts.answerRows[0]?.value).toContain('35% per open');
  expect(facts.stepperPlacementIds).toEqual(['wrong']);
});

test('a collected object never calls an incomplete listed rate a chance per open', () => {
  const row = { label: 'Sealed Cache', chance: 9, availabilityIndex: 0, placementCount: 1,
    places: [{ label: 'Abandoned Quarry', mapSpaceId: chest.mapSpaceId, spotCount: 1, placementIds: [chest.placementId] }] };
  const collected = { ...item, document: { ...item.document, collectedFrom: [row] } } as Extract<StaticDocument, { kind: 'items' }>;
  const unknown = deriveSelectionFacts({ ...input, itemPage: collected, itemSource: 'collectedFrom:0' });
  expect(unknown.answerRows.map(({ label, value }) => [label, value])).toEqual([
    ['This Spot', 'Novice Plate Chest'], ['Chance', 'Chance Varies'],
  ]);
  const exact = deriveSelectionFacts({ ...input, itemPage: { ...collected, document: { ...collected.document, collectedFrom: [{ ...row, openChance: 2.5, openChanceLevel: 10 }] } }, itemSource: 'collectedFrom:0' });
  expect(exact.answerRows[0]?.value).toBe('Novice Plate Chest · 2.5% per open · At Player Level 10');
});

test('a generic ore spawner shows a possible node item only after that node appears', () => {
  const ore = placement('b537c68f5934a36aeb0268b4106126e52970ec2de558cef5e2f6b96e176cb6b3', ['oreVein'], { label: 'Ore Vein', entityKeys: [] });
  const oreItem = { kind: 'items', document: {
    ref: { key: 'items:878', kind: 'items', name: 'Deepiron Ore', slug: 'deepiron-ore' },
    art: {}, sourceAvailabilities: [],
    gatheredFrom: [{ counterpart: { key: 'gatheringNodes:deepiron-vein', kind: 'gatheringNodes', name: 'Deepiron Vein', slug: 'deepiron-vein' }, label: 'Deepiron Vein', chance: 100, min: 1, max: 2, placementCount: 1, places: [{ label: 'Coalway Woods', placementIds: [ore.placementId] }] }],
    inContainers: [], collectedFrom: [],
  } } as unknown as Extract<StaticDocument, { kind: 'items' }>;
  const facts = deriveSelectionFacts({ ...input, selected: ore, itemPage: oreItem, itemSource: 'gatheredFrom:0' });
  expect(facts.answerRows).toEqual([
    expect.objectContaining({ label: 'This Spot', value: 'Deepiron Ore × 1–2 · 100% per gather' }),
    expect.objectContaining({ label: 'Only If', value: 'Deepiron Vein Appears Here' }),
  ]);
  expect(facts.answerRows.some((row) => row.value.includes('spawn chance'))).toBe(false);
});

test('a creature reports its published per-kill chance and respawn but does not invent a quest link', () => {
  const bandit = placement('05e019', ['enemy'], { label: 'Bandit', entityKeys: ['npcs:27'], itemKeys: [], level: { min: 15, max: 30, scales: true }, alternative: { chance: 40, options: 1 } });
  const page = { kind: 'npcs', document: {
    ref: { key: 'npcs:27', kind: 'npcs', name: 'Bandit', slug: 'bandit' }, art: { portrait: art }, description: null,
    facts: { level: { min: 15, max: 30, scales: true }, respawn: { min: 60, max: 120 }, stats: [], roles: ['enemy'] },
    variants: [], places: [{ label: 'Oakshade Logging Camp', placementIds: [bandit.placementId] }],
    locations: [{ label: 'Oakshade Logging Camp', placements: [{ placementId: bandit.placementId }], variants: [] }],
    drops: [
      { counterpart: { key: 'items:30', kind: 'items', name: 'Gold', slug: 'gold' }, min: 5, max: 15, killChance: 99.99999999999999 },
      { counterpart: { key: 'items:31', kind: 'items', name: 'Fine String', slug: 'fine-string' }, min: 1, max: 2, killChance: 99.91 },
    ], usedInQuests: [], quests: [],
  } } as unknown as Extract<StaticDocument, { kind: 'npcs' }>;
  const facts = deriveSelectionFacts({ ...input, selected: bandit, page });
  expect(facts.art).toBe(art);
  expect(facts.placeName).toBe('Oakshade Logging Camp');
  expect(facts.chips).toContain('Level 15–30, Scales with the Player');
  expect(facts.answerRows).toEqual(expect.arrayContaining([
    { label: 'Respawn', value: '1–2 min' },
    expect.objectContaining({ label: 'Drop', value: 'Gold × 5–15 · 100% per kill' }),
    expect.objectContaining({ label: 'Drop', value: 'Fine String × 1–2 · 99.91% per kill' }),
  ]));
  expect(facts.disclosureRows.some((row) => row.label === 'Quest Objective')).toBe(false);
});

test('a merchant preserves published currency and a generic resource does not promise one node', () => {
  const byron = placement('10735f', ['merchant'], { label: 'Stable Master Byron', entityKeys: ['npcs:67'] });
  const merchant = { kind: 'npcs', document: {
    ref: { key: 'npcs:67', kind: 'npcs', name: 'Stable Master Byron', slug: 'stable-master-byron' }, art: {}, description: null,
    facts: { roles: ['merchant'], stats: [] }, variants: [], locations: [], places: [],
    sells: [{ counterpart: { key: 'items:129', kind: 'items', name: 'Black Stalion', slug: 'black-stalion' }, price: { amount: 2000, currency: { key: 'currencies:0', kind: 'currencies', name: 'Gold Coin', slug: 'gold-coin' } }, requirements: [] }],
  } } as unknown as Extract<StaticDocument, { kind: 'npcs' }>;
  expect(deriveSelectionFacts({ ...input, selected: byron, page: merchant }).answerRows[0]?.value).toBe('Black Stalion · 2,000 Gold Coin');
  const ore = placement('b537c68', ['oreVein'], { label: 'Ore Vein', itemKeys: [], entityKeys: [] });
  const resource = deriveSelectionFacts({ ...input, selected: ore, page: merchant });
  expect(resource.kind).toBe('gatheringNode');
  expect(resource.answerRows).toEqual([{ label: 'Resource', value: 'The resource can vary here.' }]);
});

test('unmapped travel points never inherit a flight itinerary', () => {
  const travel = placement('646130', ['travelPoint'], { label: 'Travel Point', entityKeys: [], travelEnabled: true });
  const facts = deriveSelectionFacts({ ...input, selected: travel, page: null });
  expect(facts.answerRows).toEqual([{ label: 'Destination', value: 'No destination is listed for this travel point.' }]);
});

test('altar and console show category-specific actions, but precise mechanic relations require an exact spot', () => {
  const altar = placement('altar-a', ['corruptionAltar'], { label: 'Altar of Corruption' });
  const consoleSpot = placement('0101f86a76bd53e2e31b12718a573147241c3edbbb4e619be4da95717a8e3305', ['heroicConsole'], { label: 'Heroic Console' });
  const guide = { kind: 'mechanics', document: {
    topic: 'heroic-tier', sections: [{ id: 'entering', lead: 'A Heroic Console opens a panel that asks you to confirm.', rules: [] }],
    consoles: [{ place: { key: 'scenes:3', kind: 'places', name: 'Coalway Woods', slug: 'coalway-woods' }, spot: { placementId: consoleSpot.placementId, label: 'Oakenvale', mapSpaceId: 'world-surface' } }],
  } } as unknown as Extract<StaticDocument, { kind: 'mechanics' }>;
  const altarFacts = deriveSelectionFacts({ ...input, selected: altar });
  expect(altarFacts.answerRows).toEqual([{ label: 'Purpose', value: 'Altar Of Corruption' }]);
  const consoleFacts = deriveSelectionFacts({ ...input, selected: consoleSpot, documents: new Map([['mechanics:heroic-tier', guide]]) });
  expect(consoleFacts.answerRows).toEqual([{ label: 'Action', value: 'Confirm Here To Enter Heroic Tier' }]);
  expect(consoleFacts.placeName).toBe('Coalway Woods');
  const unrelated = deriveSelectionFacts({ ...input, selected: placement('another-console', ['heroicConsole']), documents: new Map([['mechanics:heroic-tier', guide]]) });
  expect(unrelated.placeName).toBeNull();
  expect(unrelated.answerRows).toEqual([{ label: 'Action', value: 'Turn Heroic Tier On Or Off' }]);
});

test('a challenge stone spends a Heart only when its published start spot matches', () => {
  const stone = placement('89e079d49fcbf3b47e808cca650abf3a2458ebc9708037256782899aac66d4cb', ['challengeStone'], { label: 'Challenge Stone' });
  const challenge = { kind: 'places', document: {
    ref: { key: 'scenes:14', kind: 'places', name: 'Challenge Stone Poison', slug: 'challenge-stone-poison' },
    challengeStoneStart: {
      count: 1, heart: { key: 'items:162', kind: 'items', name: 'Heart of Corruption', slug: 'heart-of-corruption' },
      regionName: 'Coalway Swamp', stoneName: 'Challenge Stone Poison Sellect',
      spot: { placementId: stone.placementId, mapSpaceId: 'world-surface', label: 'Coalway Swamp' },
    },
  } } as unknown as Extract<StaticDocument, { kind: 'places' }>;
  const documents = new Map([['scenes:14', challenge]]);
  const matched = deriveSelectionFacts({ ...input, selected: stone, documents });
  expect(matched.answerRows.map((row) => row.value)).toEqual(['Challenge Stone Poison', '1 Heart of Corruption']);
  const other = deriveSelectionFacts({ ...input, selected: placement('elsewhere', ['challengeStone']), documents });
  expect(other.answerRows).toEqual([{ label: 'Purpose', value: 'Start A Challenge Here' }]);
});

test('a property sign preserves price, income interval and the distinction from resale', () => {
  const sign = placement('16c8c3329e99cfc935d5168b046adeae3989bf2f85fb394060e11e38ed8d671f', ['property'], { label: 'Oakenvale Inn', entityKeys: ['properties:2'] });
  const coin = { key: 'currencies:0', kind: 'currencies', name: 'Gold Coin', slug: 'gold-coin' };
  const page = { kind: 'properties', document: {
    ref: { key: 'properties:2', kind: 'properties', name: 'Oakenvale Inn', slug: 'oakenvale-inn' },
    art: {}, description: null, locations: [{ placementId: sign.placementId, label: 'Oakenvale', mapSpaceId: 'world-surface' }],
    place: { key: 'scenes:1', kind: 'places', name: 'Oakenvale', slug: 'oakenvale' },
    facts: { propertyType: 'Business', price: { amount: 16000, currency: coin }, income: { amount: 360, currency: coin }, incomeInterval: 300, sellPrice: { amount: 12000, currency: coin } },
  } } as unknown as Extract<StaticDocument, { kind: 'properties' }>;
  const facts = deriveSelectionFacts({ ...input, selected: sign, page });
  expect(facts.answerRows).toEqual([{ label: 'Purchase', value: '16,000 Gold Coin' }, { label: 'Income', value: '360 Gold Coin Every 5 min' }]);
  expect(facts.disclosureRows).toEqual([{ label: 'Resale', value: '12,000 Gold Coin' }]);
  expect(facts.placeName).toBe('Oakenvale');
});

test('flight routes and quest starts stay at their matching NPC location', () => {
  const skywarden = placement('skywarden-oakenvale', ['flightPoint'], { label: 'Skywarden', entityKeys: ['npcs:399'] });
  const npc = { kind: 'npcs', document: {
    ref: { key: 'npcs:399', kind: 'npcs', name: 'Skywarden', slug: 'skywarden' }, art: {}, description: null,
    facts: { roles: ['flightPoint'], stats: [] }, variants: [], places: [],
    locations: [{ label: 'Lake Thaldrin', placements: [{ placementId: skywarden.placementId }], variants: ['lake-thaldrin'], quests: [] }],
    flights: [
      { stop: { name: 'Oakenvale', master: { key: 'npcs:399', kind: 'npcs', name: 'Skywarden', variant: 'lake-thaldrin' } }, destinations: [{ destination: { name: 'Fort Duskwatch' }, direct: true, fare: 0 }] },
      { stop: { name: 'Fort Frostveil', master: { key: 'npcs:399', kind: 'npcs', name: 'Skywarden', variant: 'fort-frostveil' } }, destinations: [{ destination: { name: 'Oakenvale' }, direct: true, fare: 0 }] },
    ],
  } } as unknown as Extract<StaticDocument, { kind: 'npcs' }>;
  const facts = deriveSelectionFacts({ ...input, selected: skywarden, page: npc });
  expect(facts.answerRows.map((row) => row.value)).toEqual(['Oakenvale', 'Fort Duskwatch · Free · Direct']);
  expect(facts.placeName).toBe('Lake Thaldrin');
  const elsewhere = deriveSelectionFacts({ ...input, selected: placement('other-skywarden', ['flightPoint'], { label: 'Skywarden', entityKeys: ['npcs:399'] }), page: npc });
  expect(elsewhere.answerRows.some((row) => row.label === 'To')).toBe(false);

  const giver = placement('d67986283aefe3465cb956c3707a7e102c4e8b508720c1001a24cee1ce507fd3', ['questGiver'], { label: 'Mara Dreggs', entityKeys: ['npcs:287'] });
  const giverPage = { kind: 'npcs', document: {
    ref: { key: 'npcs:287', kind: 'npcs', name: 'Mara Dreggs', slug: 'mara-dreggs' }, art: {}, description: null,
    facts: { roles: ['questGiver'], stats: [] }, variants: [], places: [],
    quests: [{ role: 'gives', counterpart: { key: 'quests:83', kind: 'quests', name: 'Restless Beneath', slug: 'restless-beneath' } }],
    locations: [{ label: 'Oakenvale Catacombs', placements: [{ placementId: giver.placementId }], variants: [], quests: [{ role: 'completes', counterpart: { key: 'quests:80', kind: 'quests', name: 'What the Dead Left Behind', slug: 'what-the-dead-left-behind' } }] }],
  } } as unknown as Extract<StaticDocument, { kind: 'npcs' }>;
  expect(deriveSelectionFacts({ ...input, selected: giver, page: giverPage }).answerRows).toEqual([
    { label: 'Turn In', value: 'What the Dead Left Behind', ref: { key: 'quests:80', kind: 'quests', name: 'What the Dead Left Behind', slug: 'what-the-dead-left-behind' } },
  ]);
});

test('specific gathering yields require a matching node spot, not just a matching page key', () => {
  const nodeSpot = placement('specific-vein', ['oreVein'], { label: 'Deepiron Vein', entityKeys: ['gatheringNodes:deepiron-vein'] });
  const nodePage = { kind: 'gatheringNodes', document: {
    ref: { key: 'gatheringNodes:deepiron-vein', kind: 'gatheringNodes', name: 'Deepiron Vein', slug: 'deepiron-vein' },
    art: {}, description: null, places: [{ label: 'Coalway Woods', placementIds: [nodeSpot.placementId] }],
    facts: { skill: { key: 'skills:7', kind: 'skills', name: 'Mining', slug: 'mining' }, requiredLevel: 125, requirements: [{ requirements: [{ label: 'has Pickaxe' }] }] },
    yields: [{ counterpart: { key: 'items:878', kind: 'items', name: 'Deepiron Ore', slug: 'deepiron-ore' }, min: 1, max: 2, chance: 100 }],
    spawners: [],
  } } as unknown as Extract<StaticDocument, { kind: 'gatheringNodes' }>;
  const exact = deriveSelectionFacts({ ...input, selected: nodeSpot, page: nodePage });
  expect(exact.answerRows).toEqual(expect.arrayContaining([
    expect.objectContaining({ label: 'Skill', value: 'Mining 125' }),
    { label: 'Requires', value: 'has Pickaxe' },
    expect.objectContaining({ label: 'May Gather', value: 'Deepiron Ore × 1–2 · 100% per gather' }),
  ]));
  const conditional = deriveSelectionFacts({ ...input, selected: { ...nodeSpot, label: 'Ore Vein', entityKeys: [] }, page: nodePage });
  expect(conditional.answerHeading).toBe('If Deepiron Vein Appears');
  expect(conditional.summary).toBe('If Deepiron Vein appears here, you can gather its materials.');
  expect(conditional.answerRows).toEqual(expect.arrayContaining([expect.objectContaining({ value: 'Deepiron Ore × 1–2 · 100% per gather' })]));
  const another = deriveSelectionFacts({ ...input, selected: placement('generic', ['oreVein'], { label: 'Ore Vein', entityKeys: ['gatheringNodes:deepiron-vein'] }), page: nodePage });
  expect(another.answerRows).toEqual([{ label: 'Resource', value: 'The resource can vary here.' }]);
});

test('a place exposes its level and linked boss, while a station shows only its own recipes', () => {
  const area = placement('place-entrance', ['dungeonEntrance'], { label: 'Duskfall Depths', entityKeys: ['scenes:10'] });
  const placePage = { kind: 'places', document: {
    ref: { key: 'scenes:10', kind: 'places', name: 'Duskfall Depths', slug: 'duskfall-depths' },
    art: {}, description: null, facts: { levelRange: { min: 18, max: 20 } }, bosses: [
      { key: 'npcs:286', kind: 'npcs', name: 'Kraath the Hivebreaker', slug: 'kraath-the-hivebreaker' },
    ], services: [{ category: 'questGiver', placementCount: 1 }],
  } } as unknown as Extract<StaticDocument, { kind: 'places' }>;
  const areaFacts = deriveSelectionFacts({ ...input, selected: area, page: placePage });
  expect(areaFacts.answerRows).toEqual(expect.arrayContaining([
    { label: 'Level', value: '18–20' }, expect.objectContaining({ label: 'Boss', value: 'Kraath the Hivebreaker' }),
  ]));
  expect(areaFacts.disclosureRows).toEqual([{ label: 'Service', value: 'Quest Giver' }]);

  const station = placement('station-a', ['alchemyStation'], { label: 'Alchemy', entityKeys: ['craftingStations:0'] });
  const stationPage = { kind: 'craftingStations', document: {
    ref: { key: 'craftingStations:0', kind: 'craftingStations', name: 'Alchemy', slug: 'alchemy' },
    art: {}, description: null, places: [{ label: 'Oakenvale', placementIds: [station.placementId] }],
    skills: [{ key: 'skills:0', kind: 'skills', name: 'Alchemy', slug: 'alchemy' }],
    recipes: [{ recipe: { key: 'items:13', kind: 'items', name: 'Minor Health Potion', slug: 'minor-health-potion' }, product: { key: 'items:13', kind: 'items', name: 'Minor Health Potion', slug: 'minor-health-potion' }, requiredLevel: 1 }],
  } } as unknown as Extract<StaticDocument, { kind: 'craftingStations' }>;
  const stationFacts = deriveSelectionFacts({ ...input, selected: station, page: stationPage });
  expect(stationFacts.answerRows).toEqual(expect.arrayContaining([
    expect.objectContaining({ label: 'Skill', value: 'Alchemy' }),
    expect.objectContaining({ label: 'Can Make', value: 'Minor Health Potion · Skill 1' }),
  ]));
  expect(deriveSelectionFacts({ ...input, selected: placement('unrelated-station', ['alchemyStation'], { entityKeys: ['craftingStations:0'] }), page: stationPage }).answerRows).toEqual([{ label: 'Location', value: 'Abandoned Quarry' }]);
});
