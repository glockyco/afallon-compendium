import { expect, test } from 'bun:test';
import type { PublicPlacement, PublicationData, StaticDocument, StaticRootManifest, PublicSearchEntry } from '@afallon/contracts/public';
import { MapController } from '../map-controller';
import type { MapDataLoader } from '../map-data';
import { DEFAULT_MAP_STATE } from '../map-state';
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

test('an item-only map link keeps the item named while identifying each selected source', () => {
  const chestFacts = deriveSelectionFacts({ ...input, itemPage: item });
  expect(`${chestFacts.kindLabel} ${chestFacts.title}`).toBe('Source for Novice Plate Chest');
  expect(chestFacts.answerRows[0]).toMatchObject({ label: 'This Spot', value: 'Novice Plate Chest × 1 · 8% per open' });
  expect(chestFacts.chips).toEqual([]);

  const merchant = placement('merchant', ['merchant'], { label: 'Blacksmith', entityKeys: ['npcs:296'], itemKeys: ['items:16'] });
  const sold = { ...item, document: { ...item.document, soldBy: [{ counterpart: { key: 'npcs:296', kind: 'npcs', name: 'Blacksmith' },
    price: { amount: 100, currency: { key: 'currencies:0', kind: 'currencies', name: 'Gold Coin' } } }] } } as unknown as Extract<StaticDocument, { kind: 'items' }>;
  const wares = deriveSelectionFacts({ ...input, selected: merchant, itemPage: sold });
  expect(wares.title).toBe('Novice Plate Chest');
  expect(wares.answerRows[0]).toMatchObject({ label: 'For Sale', value: 'Novice Plate Chest · 100 Gold Coin' });
});

test('a matching chest shows available items; absent documents do not imply empty loot', () => {
  const known = deriveSelectionFacts({ ...input, documents: new Map([['items:16', item]]) });
  expect(known.answerRows[0]).toMatchObject({ label: 'May Contain', value: 'Novice Plate Chest × 1 · 8% per open', ref });
  expect(known.summary).toBe('A chest in Abandoned Quarry.');
  expect(known.stepperPlacementIds).toEqual(chestIds);
  const unavailable = deriveSelectionFacts(input);
  expect(unavailable.answerRows).toEqual([]);
  expect(unavailable.mapName).toBe('Abandoned Quarry');
  expect(unavailable.summary).toBeNull();
});

test('a container without listed items does not repeat its map as its contents', () => {
  const purse = placement('purse', ['container'], { label: 'Coin Purse', itemKeys: [] });
  expect(deriveSelectionFacts({ ...input, selected: purse }).answerRows).toEqual([
    { label: 'Contents', value: 'No items are listed for this container.' },
  ]);
});

test('a coin purse retains its Gold range without inventing an open chance', () => {
  const purse = placement('purse', ['container'], { label: 'Coin Purse', itemKeys: ['items:30'] });
  const goldRef = { key: 'items:30', kind: 'items', name: 'Gold', slug: 'gold' } as const;
  const gold = { ...item, document: { ...item.document, ref: goldRef, inContainers: [],
    collectedFrom: [{ label: 'Coin Purse', chance: 100, min: 35, max: 60, oddsUnavailable: 'Loot action unknown',
      availabilityIndex: 0, placementCount: 1, places: [{ label: 'Abandoned Quarry', mapSpaceId: purse.mapSpaceId, spotCount: 1, placementIds: [purse.placementId] }] }] } } as Extract<StaticDocument, { kind: 'items' }>;
  const facts = deriveSelectionFacts({ ...input, selected: purse, documents: new Map([['items:30', gold]]) });
  expect(facts.answerRows).toEqual([
    expect.objectContaining({ label: 'May Contain', value: 'Gold × 35–60 · Chance unknown' }),
  ]);
  expect(facts.placeName).toBe('Abandoned Quarry');
  expect(facts.chips).toContain('1 possible item');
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
    ['This Spot', 'Novice Plate Chest'], ['Chance', 'Chance varies'],
  ]);
  const exact = deriveSelectionFacts({ ...input, itemPage: { ...collected, document: { ...collected.document, collectedFrom: [{ ...row, openChance: 2.5, openChanceLevel: 10 }] } }, itemSource: 'collectedFrom:0' });
  expect(exact.answerRows[0]?.value).toBe('Novice Plate Chest · 2.5% per open · at player level 10');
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
    expect.objectContaining({ label: 'Only If', value: 'Deepiron Vein appears here' }),
  ]);
  expect(facts.answerRows.some((row) => row.value.includes('spawn chance'))).toBe(false);
});
test('generic resource options use exact place IDs, a verified spawner, and the saved skill level', () => {
  const ore = placement('ore-a', ['oreVein'], { label: 'Ore Vein', mapSpaceId: 'world-surface' });
  const other = placement('ore-b', ['oreVein'], { label: 'Ore Vein', mapSpaceId: 'world-surface' });
  const herb = placement('herb-a', ['herb'], { label: 'Herb', mapSpaceId: 'world-surface' });
  const elsewhere = placement('ore-elsewhere', ['oreVein'], { label: 'Ore Vein', mapSpaceId: 'world-surface' });
  const skill = { key: 'skills:7', kind: 'skills', name: 'Mining', slug: 'mining' } as const;
  const refs = [
    { key: 'gatheringNodes:iron', kind: 'gatheringNodes', name: 'Iron Vein', slug: 'iron-vein' },
    { key: 'gatheringNodes:deepiron', kind: 'gatheringNodes', name: 'Deepiron Vein', slug: 'deepiron-vein' },
  ] as const;
  const group = { skill, skillCap: 101, respawnSeconds: 60, jitterSeconds: 0, despawnSeconds: 0, playerRange: 20,
    options: [{ node: refs[0], lowSkillWeight: 70, highSkillWeight: 20, teaserWeight: 0 },
      { node: refs[1], lowSkillWeight: 30, highSkillWeight: 80, teaserWeight: 0 }],
    spawners: 2, oddsVerified: true, placementCount: 2, unplaced: 0 };
  const places = [{ label: 'Coalway Woods', mapSpaceId: 'world-surface', spotCount: 3, placementIds: [ore.placementId, other.placementId, herb.placementId] }];
  const nodes = refs.map((node) => ({ kind: 'gatheringNodes', document: {
    ref: node, art: {}, places, placed: [], spawners: [group], facts: { skill, requirements: [], variant: false }, yields: [],
  } })) as unknown as Extract<StaticDocument, { kind: 'gatheringNodes' }>[];
  const unrelated = { ...nodes[0]!, document: { ...nodes[0]!.document,
    ref: { key: 'gatheringNodes:unrelated', kind: 'gatheringNodes', name: 'Unrelated Vein', slug: 'unrelated-vein' },
    places: [{ label: 'Coalway Woods', mapSpaceId: 'world-surface', spotCount: 1, placementIds: [elsewhere.placementId] }] } } as Extract<StaticDocument, { kind: 'gatheringNodes' }>;
  const documents = new Map([...nodes, unrelated].map((node) => [node.document.ref.key, node]));
  const ordered = [elsewhere, herb, other, ore];
  const data = { maps: [{ mapSpaceId: 'world-surface', label: 'World Surface' }], placements: ordered } as unknown as Parameters<typeof deriveSelectionFacts>[0]['data'];
  const context = { ...input, selected: ore, documents, data };
  const atOne = deriveSelectionFacts(context);
  expect(atOne.answerHeading).toBe('Possible spawns');
  expect(atOne.placeName).toBe('Coalway Woods');
  expect(atOne.stepperPlacementIds).toEqual([other.placementId, ore.placementId]);
  expect(atOne.skillControl).toEqual({ readerId: 'skill:skills:7', label: 'Mining', max: 101, level: 1 });
  expect(atOne.answerRows).toEqual([
    { label: 'Possible Spawns', value: 'Iron Vein · 70% base chance at Mining level 1', ref: refs[0] },
    { label: 'Possible Spawns', value: 'Deepiron Vein · 30% base chance at Mining level 1', ref: refs[1] },
  ]);
  const atCap = deriveSelectionFacts({ ...context, readerLevels: { 'skill:skills:7': 101 } });
  expect(atCap.answerRows.map((row) => row.value)).toEqual([
    'Deepiron Vein · 80% base chance at Mining level 101', 'Iron Vein · 20% base chance at Mining level 101',
  ]);
  const alsoPlacedElsewhere = { ...nodes[1]!, document: { ...nodes[1]!.document,
    placed: [{ cooldownSeconds: 30, objects: 1, placementCount: 1, unplaced: 0 }] } };
  const withOtherPlacement = deriveSelectionFacts({ ...context, documents: new Map([nodes[0]!, alsoPlacedElsewhere].map((node) => [node.document.ref.key, node])) });
  expect(withOtherPlacement.answerRows[1]?.value).toBe('Deepiron Vein · 30% base chance at Mining level 1');
  const partial = deriveSelectionFacts({ ...context, documents: new Map([[nodes[0]!.document.ref.key, nodes[0]!]]) });
  expect(partial.answerRows).toEqual([{ label: 'Possible Spawns', value: 'Iron Vein · More likely than other resources', ref: refs[0] }]);
  const unverified = { ...nodes[1]!, document: { ...nodes[1]!.document, spawners: [{ ...group, oddsVerified: false }] } };
  const uncertain = deriveSelectionFacts({ ...context, documents: new Map([nodes[0]!, unverified].map((node) => [node.document.ref.key, node])) });
  expect(uncertain.answerRows.map((row) => row.value)).toEqual([
    'Deepiron Vein · Chance not confirmed', 'Iron Vein · Chance not confirmed',
  ]);
  expect(uncertain.answerRows.every((row) => !row.value.includes('%'))).toBe(true);
  const relative = deriveSelectionFacts({ ...context, documents: new Map(nodes.map((node) => [
    node.document.ref.key, { ...node, document: { ...node.document, spawners: [{ ...group, oddsVerified: false }] } },
  ])) });
  expect(relative.answerRows.map((row) => row.value)).toEqual([
    'Iron Vein · More likely than other resources', 'Deepiron Vein · Less likely than other resources',
  ]);
  expect(relative.answerRows.every((row) => !row.value.includes('%'))).toBe(true);
});

test('generic node pages load on selection, retain successes after one failure, and share the cached documents', async () => {
  const ore = placement('generic-ore', ['oreVein'], { label: 'Ore Vein', mapSpaceId: 'world-surface' });
  const herb = placement('generic-herb', ['herb'], { label: 'Herb', mapSpaceId: 'world-surface' });
  const docs = ['iron', 'deepiron'].map((name) => ({ kind: 'gatheringNodes', document: {
    ref: { key: `gatheringNodes:${name}`, kind: 'gatheringNodes', name, slug: name },
    places: [{ label: 'Coalway Woods', placementIds: [ore.placementId] }],
  } })) as unknown as StaticDocument[];
  const entries = docs.map((doc) => ({ ref: doc.document.ref, sourceKinds: [], hasPlacements: false,
    document: { path: `resources/${doc.document.ref.slug}.json`, bytes: 0, sha256: '0'.repeat(64), schemaId: 'compendium.static-gathering-node.v6' } }) as PublicSearchEntry);
  const root = { buildId: 'test', mode: 'complete', world: {}, maps: [{ mapSpaceId: 'world-surface', label: 'World Surface', bounds: {
    min: { x: 0, y: 0 }, max: { x: 100, y: 100 },
  } }], kinds: [] } as unknown as StaticRootManifest;
  const requests: string[] = [];
  let fail = true;
  const loader = {
    loadRoot: async () => root,
    loadIndexes: async () => ({ entries, entriesByKey: new Map(entries.map((entry) => [entry.ref.key, entry])) }),
    loadRegistry: async () => [],
    loadImagery: async () => null,
    loadMaps: async () => [{ mapSpaceId: 'world-surface', placements: [ore, herb], regions: [], imagery: null }],
    loadGeometry: async () => [],
    loadPageForRef: async (ref: PublicSearchEntry['ref']) => {
      requests.push(ref.key);
      if (fail && ref.key === docs[1]!.document.ref.key) throw new Error('Document Unavailable');
      return docs.find((doc) => doc.document.ref.key === ref.key)!;
    },
  } as unknown as MapDataLoader;
  const controller = new MapController(loader, { onChange: () => {}, onNavigate: () => {}, onRestoreView: () => {} });
  controller.start(DEFAULT_MAP_STATE);
  for (let tick = 0; tick < 20 && controller.snapshot.map.status !== 'loaded'; tick++) await Promise.resolve();
  expect(controller.snapshot.map).toEqual({ status: 'loaded' });
  expect(requests).toEqual([]);
  controller.dispatch({ type: 'select-placement', placementId: ore.placementId });
  for (let tick = 0; tick < 20 && controller.snapshot.search.status !== 'loaded'; tick++) await Promise.resolve();
  expect(controller.snapshot.search).toEqual({ status: 'loaded' });
  for (let tick = 0; tick < 20 && controller.snapshot.detail.status === 'loading'; tick++) await Promise.resolve();
  expect(controller.snapshot.detail.status).toBe('error');
  expect([...controller.snapshot.documents.keys()]).toEqual([docs[0]!.document.ref.key]);
  expect(requests).toEqual(docs.map((doc) => doc.document.ref.key));
  controller.dispatch({ type: 'select-placement', placementId: herb.placementId });
  expect(controller.snapshot.detail.status).toBe('error');
  expect(requests).toEqual(docs.map((doc) => doc.document.ref.key));
  controller.dispatch({ type: 'select-placement', placementId: ore.placementId });
  expect(requests).toEqual(docs.map((doc) => doc.document.ref.key));
  expect(controller.snapshot.detail.status).toBe('error');
  fail = false;
  controller.retry('detail');
  for (let tick = 0; tick < 20 && controller.snapshot.detail.status === 'loading'; tick++) await Promise.resolve();
  expect(controller.snapshot.detail.status).toBe('loaded');
  expect([...controller.snapshot.documents.keys()]).toEqual(docs.map((doc) => doc.document.ref.key));
  controller.dispose();
});

test('a creature reports its published per-kill chance and respawn but does not invent a quest link', () => {
  const bandit = placement('05e019', ['enemy'], { label: 'Bandit', entityKeys: ['npcs:27'], itemKeys: [], level: { min: 15, max: 30, scales: true }, alternative: { chance: 40, options: 1 } });
  const page = { kind: 'npcs', document: {
    ref: { key: 'npcs:27', kind: 'npcs', name: 'Bandit', slug: 'bandit' }, art: { portrait: art }, description: null,
    facts: { level: { min: 15, max: 30, scales: true }, respawn: { min: 60, max: 120 }, roles: ['enemy'],
      stats: [{ stat: { key: 'stats:0', kind: 'stats', name: 'Health' }, startingValue: 100, amount: 103.2, perLevel: 84.24, isPercent: false }] },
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
  expect(facts.chips).toContain('Level 15–30, scales with the player');
  expect(facts.answerRows).toEqual(expect.arrayContaining([
    { label: 'Health', value: '1,466.8–2,730.4' }, { label: 'Respawn', value: '1–2 min' },
    expect.objectContaining({ label: 'Drop', value: 'Gold × 5–15 · 100% per kill' }),
    expect.objectContaining({ label: 'Drop', value: 'Fine String × 1–2 · 99.91% per kill' }),
  ]));
  expect(facts.disclosureRows.some((row) => row.label === 'Quest Objective')).toBe(false);
  const circle = deriveSelectionFacts({ ...input, selected: { ...bandit,
    movement: [{ kind: 'roaming', usePois: false, distance: 80 }] as unknown as PublicPlacement['movement'] }, page });
  expect(circle.summary).toBe('Roams within this circle.');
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

test('a flight master uses the selected stop rather than a shared description or another stop’s routes', () => {
  const skywarden = placement('veilpiercer', ['flightPoint'], {
    label: 'Veilpiercer Staging Grounds Flight Point', entityKeys: ['npcs:399'],
  });
  const skywardenPage = { kind: 'npcs', document: {
    ref: { key: 'npcs:399', kind: 'npcs', name: 'Skywarden', slug: 'skywarden' },
    art: {}, description: "Flight master at Aradia's Camp.", facts: { roles: ['flightPoint'], stats: [] }, variants: [],
    places: [{ label: 'Veilpiercer Staging Grounds', placementIds: [skywarden.placementId] }],
    locations: [{ label: 'Veilpiercer Staging Grounds', placements: [{ placementId: skywarden.placementId }], variants: ['veilpiercer'] }],
    flights: [
      { stop: { name: "Aradia's Camp", master: { key: 'npcs:399', variant: 'aradias' } },
        destinations: [{ destination: { name: 'Wrong Stop' }, fare: 0, direct: true }] },
      { stop: { name: 'Veilpiercer Staging Grounds', master: { key: 'npcs:399', variant: 'veilpiercer' } },
        destinations: [
          { destination: { name: "Edric Waylan's Camp" }, fare: 0, direct: false },
          { destination: { name: 'Fort Duskwatch' }, fare: 0, direct: true },
          { destination: { name: "Aradia's Camp" }, fare: 0, direct: true },
        ] },
    ],
  } } as unknown as Extract<StaticDocument, { kind: 'npcs' }>;
  const facts = deriveSelectionFacts({ ...input, selected: skywarden, page: skywardenPage });
  expect(facts.title).toBe('Skywarden');
  const namedIndexes = { ...indexes, entriesByKey: new Map([['npcs:399', { ref: skywardenPage.document.ref }]]) } as unknown as SearchIndexes;
  const pending = deriveSelectionFacts({ ...input, selected: skywarden, page: null, indexes: namedIndexes });
  expect(pending).toMatchObject({ title: 'Skywarden', placeName: 'Veilpiercer Staging Grounds', summary: 'Flight master at Veilpiercer Staging Grounds.' });
  expect(facts.summary).toBe('Flight master at Veilpiercer Staging Grounds.');
  expect(facts.answerHeading).toBe('Flights from here');
  expect(facts.answerRows).toEqual([
    { label: 'Flight', value: 'Fort Duskwatch · Free · Direct' },
    { label: 'Flight', value: "Aradia's Camp · Free · Direct" },
    { label: 'Flight', value: "Edric Waylan's Camp · Free" },
  ]);
  const aradia = { ...skywarden, label: "Aradia's Camp Flight Point" };
  const aradiaPage = { ...skywardenPage, document: { ...skywardenPage.document,
    places: [{ label: 'Coalway Swamp', placementIds: [aradia.placementId] }],
    locations: [{ label: 'Coalway Swamp', placements: [{ placementId: aradia.placementId }], variants: ['aradias'] }],
  } } as unknown as typeof skywardenPage;
  const aradiaFacts = deriveSelectionFacts({ ...input, selected: aradia, page: aradiaPage });
  expect(aradiaFacts.summary).toBe("Flight master at Aradia's Camp, in Coalway Swamp.");
  expect(aradiaFacts.placeName).toBe('Coalway Swamp');
});

test('unmapped travel points never inherit a flight itinerary', () => {
  const travel = placement('646130', ['travelPoint'], { label: 'Travel Point', entityKeys: [], travelEnabled: true });
  const facts = deriveSelectionFacts({ ...input, selected: travel, page: null });
  expect(facts.answerRows).toEqual([{ label: 'Destination', value: 'Destination not available.' }]);
});

test('a disabled cave doorway still shows its resolved destination and destination map', () => {
  const cave = placement('cave-door', ['travelPoint'], { label: 'Cave', mapSpaceId: 'world-surface',
    travel: { enabled: false, transitionId: 'cave-teleport', destination: { status: 'resolved', mapSpaceId: 'glacier-cave', position: [100, 100] } } });
  const arrival = placement('arrival', ['travelPoint'], { label: 'Return Point', mapSpaceId: 'glacier-cave', position: [122, 105] });
  const published = { maps: [{ mapSpaceId: 'glacier-cave', label: 'Ice cave 1 chillwind' }], placements: [cave, arrival],
    regions: [{ id: 'area', mapSpaceId: 'glacier-cave', name: 'Glacier Cave', shape: 'box', polygon: [[0, 0], [200, 0], [200, 200], [0, 200]] }] } as PublicationData;
  const placeRef = { key: 'scenes:44', kind: 'places', name: 'Glacier Cave', slug: 'glacier-cave' } as const;
  const known = { ...indexes, placementsById: new Map([[cave.placementId, cave], [arrival.placementId, arrival]]),
    entriesByKey: new Map([['scenes:44', { ref: placeRef }]]) } as unknown as SearchIndexes;
  const facts = deriveSelectionFacts({ ...input, selected: cave, page: null, data: published, indexes: known });
  expect(facts.answerRows).toEqual([{ label: 'Destination', value: 'Glacier Cave', ref: placeRef }, { label: 'Map', value: 'Ice Cave 1 Chillwind' }]);
  expect(facts.chips).toContain('Disabled');
  expect(facts.travelTarget?.placementId).toBe(arrival.placementId);
});

test('a dungeon entrance names the dungeon with its level and bosses', () => {
  const entrance = placement('entrance', ['dungeonEntrance', 'travelPoint'], { label: 'Barrowdeep', mapSpaceId: 'world-surface',
    travel: { enabled: true, transitionId: 'barrowdeep', destination: { status: 'resolved', mapSpaceId: 'barrowdeep', position: [10, 10] } } });
  const published = { maps: [{ mapSpaceId: 'barrowdeep', label: 'Barrowdeep' }], placements: [entrance], regions: [] } as unknown as PublicationData;
  const dungeonRef = { key: 'scenes:46', kind: 'places', name: 'Barrowdeep', slug: 'barrowdeep' } as const;
  const bossRef = { key: 'npcs:389', kind: 'npcs', name: 'Gravemaw the Risen', slug: 'gravemaw-the-risen' } as const;
  const known = { ...indexes, entriesByKey: new Map([['scenes:46', { ref: dungeonRef }]]) } as unknown as SearchIndexes;
  const dungeon = { kind: 'places', document: { ref: dungeonRef, facts: { placeType: 'dungeon', levelRange: { min: 27, max: 31 } }, bosses: [bossRef], services: [], entrances: [],
    creatures: [{ counterpart: bossRef, level: { min: 30, max: 30, scales: false }, roles: ['boss'], placementCount: 1 }] } } as unknown as StaticDocument;
  const facts = deriveSelectionFacts({ ...input, selected: entrance, data: published, indexes: known, documents: new Map([['scenes:46', dungeon]]) });
  expect(facts.kindLabel).toBe('Dungeon Entrance');
  expect(facts.chips).toEqual(['Level 27–31']);
  expect(facts.answerRows).toEqual([{ label: 'Dungeon', value: 'Barrowdeep', ref: dungeonRef }, { label: 'Boss', value: 'Gravemaw the Risen · Level 30', ref: bossRef }]);
  expect(facts.travelTarget?.mapSpaceId).toBe('barrowdeep');
  const pending = deriveSelectionFacts({ ...input, selected: entrance, data: published, indexes: known });
  expect(pending.answerRows).toEqual([{ label: 'Dungeon', value: 'Barrowdeep', ref: dungeonRef }]);
});

test('altar and console show category-specific actions, but precise mechanic relations require an exact spot', () => {
  const altar = placement('altar-a', ['corruptionAltar'], { label: 'Altar of Corruption' });
  const consoleSpot = placement('0101f86a76bd53e2e31b12718a573147241c3edbbb4e619be4da95717a8e3305', ['heroicConsole'], { label: 'Heroic Console' });
  const guide = { kind: 'mechanics', document: {
    topic: 'heroic-tier', sections: [{ id: 'entering', lead: 'A Heroic Console opens a panel that asks you to confirm.', rules: [] }],
    consoles: [{ place: { key: 'scenes:3', kind: 'places', name: 'Coalway Woods', slug: 'coalway-woods' }, spot: { placementId: consoleSpot.placementId, label: 'Oakenvale', mapSpaceId: 'world-surface' } }],
  } } as unknown as Extract<StaticDocument, { kind: 'mechanics' }>;
  const altarFacts = deriveSelectionFacts({ ...input, selected: altar });
  expect(altarFacts.answerRows).toEqual([{ label: 'Purpose', value: 'Altar of Corruption' }]);
  const consoleFacts = deriveSelectionFacts({ ...input, selected: consoleSpot, documents: new Map([['mechanics:heroic-tier', guide]]) });
  expect(consoleFacts.answerRows).toEqual([{ label: 'Action', value: 'Confirm here to enter Heroic Tier.' }]);
  expect(consoleFacts.placeName).toBe('Coalway Woods');
  const unrelated = deriveSelectionFacts({ ...input, selected: placement('another-console', ['heroicConsole']), documents: new Map([['mechanics:heroic-tier', guide]]) });
  expect(unrelated.placeName).toBeNull();
  expect(unrelated.answerRows).toEqual([{ label: 'Action', value: 'Turn Heroic Tier on or off.' }]);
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
  const corrupted = { ...challenge, document: { ...challenge.document, ref: { key: 'scenes:16', kind: 'places', name: 'Challenge Stone Poison Corrupted', slug: 'challenge-stone-poison-corrupted' } } } as typeof challenge;
  const documents = new Map([['scenes:16', corrupted], ['scenes:14', challenge]]);
  const matched = deriveSelectionFacts({ ...input, selected: stone, documents });
  expect(matched.answerRows.map((row) => row.value)).toEqual(['Challenge Stone Poison', 'Challenge Stone Poison Corrupted', '1 Heart of Corruption']);
  const other = deriveSelectionFacts({ ...input, selected: placement('elsewhere', ['challengeStone']), documents });
  expect(other.answerRows).toEqual([{ label: 'Purpose', value: 'Start a challenge here.' }]);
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
  expect(facts.answerRows).toEqual([{ label: 'Purchase', value: '16,000 Gold Coin' }, { label: 'Income', value: '360 Gold Coin every 5 min' }]);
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
  expect(facts.answerRows.map((row) => row.value)).toEqual(['Fort Duskwatch · Free · Direct']);
  expect(facts.placeName).toBe('Lake Thaldrin');
  const elsewhere = deriveSelectionFacts({ ...input, selected: placement('other-skywarden', ['flightPoint'], { label: 'Skywarden', entityKeys: ['npcs:399'] }), page: npc });
  expect(elsewhere.answerRows.some((row) => row.label === 'Flight')).toBe(false);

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
  expect(conditional.answerHeading).toBe('Possible spawns');
  expect(conditional.summary).toBe('One of these resources can appear here.');
  expect(conditional.answerRows).toEqual([{ label: 'Possible Spawns', value: 'Deepiron Vein · Chance not confirmed', ref: nodePage.document.ref }]);
  const another = deriveSelectionFacts({ ...input, selected: placement('generic', ['oreVein'], { label: 'Ore Vein', entityKeys: ['gatheringNodes:deepiron-vein'] }), page: nodePage });
  expect(another.answerRows).toEqual([{ label: 'Resource', value: 'The resource can vary here.' }]);
});

test('a station shows only its own recipes', () => {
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
  expect(deriveSelectionFacts({ ...input, selected: placement('unrelated-station', ['alchemyStation'], { entityKeys: ['craftingStations:0'] }), page: stationPage })).toMatchObject({ answerRows: [], mapName: 'Abandoned Quarry' });
});
