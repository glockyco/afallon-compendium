import { expect, test } from 'bun:test';
import type { DropRow, EntityRef, PublicItem, PublicKindEntry, VendorRow } from '@afallon/contracts/public';
import { nameOf } from '../format';
import { itemSourceLines, lineHref, setSources, summaryText, unboundLootTableNames } from './item-sources';

const npc = (id: number, name: string): EntityRef => ({ key: `npcs:${id}`, kind: 'npcs', name, slug: name.toLowerCase().replaceAll(' ', '-') });
const gold: EntityRef = { key: 'currencies:0', kind: 'currencies', name: 'Gold Coin' };
const drop = (counterpart: DropRow['counterpart'], chance: number, extra: Partial<DropRow> = {}): DropRow => ({ counterpart, chance, requirements: [], ...extra });
const sale = (counterpart: EntityRef, amount: number): VendorRow => ({ counterpart, price: { amount, currency: gold }, requirements: [] });

function item(droppedBy: DropRow[], soldBy: VendorRow[], startingGearOf: PublicItem['startingGearOf'] = []): PublicItem {
  return {
    ref: { key: 'items:1', kind: 'items', name: 'Iron Bar', slug: 'iron-bar' }, description: null, art: {}, sourceSpotCount: 0, sourceAvailabilities: [[]],
    facts: { stats: [], randomStats: [], randomStatsMax: 0, sockets: [], stackLimit: 20, questDropOnly: false, corruptionToken: false, actionAbilities: [], useLines: [], equipmentRequirements: [], useConditions: [] },
    droppedBy, soldBy, buys: [], gatheredFrom: [], inContainers: [], collectedFrom: [], rewardedBy: [], givenBy: [], usedInRecipes: [], usedInQuests: [], startingGearOf, startingGearOfAdventurers: [], gainedFromItems: [], lootTables: [], fromItems: [], questPickups: [], placedRules: [], adventurers: [], whenUsed: { chests: [], packs: [], itemChanges: [] }, appliesEffects: [],
  };
}

test('routes keep loot probabilities separate from guarantees and lowest vendor price', () => {
  const thornmaw = npc(1, 'Thornmaw'), wraith = npc(2, 'Frost Wraith');
  const source = item([drop(thornmaw, 100), drop(wraith, 12)], [sale(npc(4, 'Wizard Merchant'), 55), sale(npc(5, 'General Goods'), 50)]);
  source.worldLoot = { min: 1, max: 1, levels: [{ minLevel: 18, maxLevel: 26, chance: 0.3 }] };
  const lines = itemSourceLines(source);
  expect(lines.map((entry) => entry.label)).toEqual(['Buy', 'Loot', 'World Loot']);
  expect(lines[1]?.guaranteedYield).toBeUndefined();
  expect(lines[1]?.drop).toBeUndefined();
  expect(lines[2]?.killChances).toEqual({ low: 0.3, high: 0.3 });
  expect(lines[0]?.lowestPrice?.amount).toBe(50);
});

test('known spot count ranks distinct place spots ahead of unplaced chance routes', () => {
  const ore = item([drop(npc(1, 'Miner'), 90)], []);
  ore.gatheredFrom = [{ label: 'Iron Vein', skill: { key: 'skills:1', kind: 'skills', name: 'Mining', slug: 'mining' }, chance: 40, requirements: [], availability: [], placementCount: 2,
    places: [{ label: 'Hills', mapSpaceId: 'world', spotCount: 2, placementIds: ['a', 'b'] }] }];
  ore.inContainers = [{ label: 'Chest', chance: 100, availabilityIndex: 0, placementCount: 1,
    places: [{ label: 'Hills', mapSpaceId: 'world', spotCount: 1, placementIds: ['a'] }] }];
  expect(itemSourceLines(ore).map((entry) => [entry.label, entry.spotCount])).toEqual([['Mine', 2], ['Search', 1], ['Loot', undefined]]);
});

test('starting gear only links published classes and no source remains unknown', () => {
  const heroClass = (id: number, name: string): EntityRef => ({ key: `classes:${id}`, kind: 'classes', name, slug: name.toLowerCase() });
  const registry = [{ kind: 'classes', route: 'classes' }] as PublicKindEntry[];
  expect(itemSourceLines(item([], []))).toEqual([]);
  const lines = itemSourceLines(item([], [], [{ class: heroClass(1, 'Wizard') }, { class: { ...heroClass(2, 'Berserker'), slug: undefined } }]));
  expect(summaryText(lines[0]!)).toBe('Wizard');
  expect(lineHref(lines[0]!, registry, '/base')).toBe('/base/classes/wizard/#starting-gear');
});

test('unbound loot tables and consuming an item are not acquisition routes, but adventurer inventory is', () => {
  const unbound = item([], []);
  unbound.lootTables = [{ name: 'Halloween Loot' }];
  unbound.whenUsed.itemChanges = [{ action: 'Remove', item: unbound.ref, count: 1 }];
  expect(itemSourceLines(unbound)).toEqual([]);
  unbound.startingGearOfAdventurers = [npc(412, 'Agra Emberhide')];
  expect(itemSourceLines(unbound).map(summaryText)).toEqual(['Agra Emberhide']);
});

test('loot-list context is only shown when the page cannot explain an acquisition route', () => {
  const bulwark = item([drop(npc(8, 'Footman'), 25)], []);
  bulwark.lootTables = [{ name: 'World Loot Level 1 to 10', world: true }];
  expect(unboundLootTableNames(bulwark, itemSourceLines(bulwark).length > 0)).toEqual([]);
  const candy = item([], []);
  candy.lootTables = [{ name: 'Halloween Loot' }, { name: 'Halloween Loot' }, { name: 'Known Creature Table', source: npc(9, 'Wraith') }];
  expect(unboundLootTableNames(candy, itemSourceLines(candy).length > 0)).toEqual(['Halloween Loot']);
  candy.fromItems = [{ kind: 'pack', source: bulwark.ref, classes: [], min: 1, max: 1 }];
  expect(unboundLootTableNames(candy, itemSourceLines(candy).length > 0)).toEqual([]);
  const intestine = item([], []);
  intestine.lootTables = [{ name: 'Grave' }];
  expect(unboundLootTableNames(intestine, itemSourceLines(intestine).length > 0)).toEqual(['Grave']);
});

test('craft output outranks chance routes and links its own section', () => {
  const crafted = item([drop(npc(1, 'Thornmaw'), 100)], []);
  crafted.crafting = { recipe: { key: 'recipes:1', name: 'Ring of Bleed Damage' }, skill: { key: 'skills:1', kind: 'skills', name: 'Smithing', slug: 'smithing' },
    learnedByDefault: false, materials: [], product: { counterpart: crafted.ref, count: 2 }, ranks: [{ rank: 1, requiredLevel: 150, highestLevel: 300, baseExperience: 42, bands: [] }], taughtBy: [] };
  const lines = itemSourceLines(crafted);
  expect(lines.map((entry) => entry.label)).toEqual(['Craft', 'Loot']);
  expect(lines[0]?.guaranteedYield).toBe(2);
  expect(lineHref(lines[0]!, [], '')).toBe('#crafting');
});

test('timed dungeon reward distinguishes a guaranteed token from chance gear', () => {
  const places = Array.from({ length: 5 }, (_, index): EntityRef => ({
    key: `scenes:${index}`, kind: 'places', name: `Dungeon ${index}`, slug: `dungeon-${index}`,
  }));
  const token = item([], []);
  token.ref = { ...token.ref, name: 'Corruption Token' };
  token.facts.dungeonRewards = places.map((place) => ({ place, bosses: [npc(1, 'Guardian')], guaranteed: true }));
  const [tokenRoute] = itemSourceLines(token);
  expect(tokenRoute?.guaranteedYield).toBe(1);
  expect(summaryText(tokenRoute!)).toBe('Every timed dungeon run ends with a reward bag that holds one Corruption Token.');
  const gear = item([], []);
  gear.facts.dungeonRewards = [{ place: places[0]!, bosses: [npc(1, 'Guardian')], guaranteed: false }];
  const [gearRoute] = itemSourceLines(gear);
  expect(gearRoute?.guaranteedYield).toBeUndefined();
  expect(gearRoute?.detail).toBe('Chance from boss reward bags');
});

test('World Loot names its whole level ranges and rank, and the range of its chances per kill', () => {
  const gear = item([], []);
  gear.worldLoot = { minimumRank: 'Elite', levels: [{ minLevel: 21, maxLevel: 22, chance: 0.35 }, { minLevel: 23, maxLevel: 29, chance: 0.21 }] };
  const [route] = itemSourceLines(gear);
  expect(route).toMatchObject({ id: 'world-loot', text: 'Elite or higher creatures of levels 21 to 29 can drop it', killChances: { low: 0.21, high: 0.35 } });
  gear.worldLoot = { levels: [{ minLevel: 7, maxLevel: 12, chance: 5 }, { minLevel: 15, maxLevel: 20, chance: 5 }] };
  expect(itemSourceLines(gear)[0]?.text).toBe('Creatures of levels 7 to 12 or 15 to 20 can drop it');
  gear.worldLoot = { levels: [{ minLevel: 1, chance: 0.24 }] };
  expect(itemSourceLines(gear)[0]?.text).toBe('Creatures of any level can drop it');
  gear.worldLoot = { levels: [{ minLevel: 35 }], oddsUnavailable: 'A World Loot table roll rate is unavailable.' };
  expect(itemSourceLines(gear)[0]).toMatchObject({ text: 'Creatures of levels 35 and higher can drop it' });
  expect(itemSourceLines(gear)[0]).not.toHaveProperty('killChances');
});

test('chest and gathering summary chances name the triggering action', () => {
  const ore = item([], []);
  ore.gatheredFrom = [{ label: 'Iron Vein', chance: 40, requirements: [], availability: [], placementCount: 1, places: [] }];
  ore.fromItems = [{ kind: 'chest', source: npc(1, 'Adventurer Chest'), min: 1, max: 1, chance: 20 }];
  const lines = itemSourceLines(ore);
  expect(lines.find((entry) => entry.id === 'gathered-from')?.detail?.toLowerCase()).toContain('40% per use');
  expect(lines.find((entry) => entry.id === 'from-items')?.detail?.toLowerCase()).toContain('20% per open');
});

test('cloth names its highest chance per kill and the creature level that gives it', () => {
  const cloth = item([], []);
  cloth.clothDrop = { creatureTypes: ['HUMANOID'], chance: 80, min: 1, max: 3,
    levels: [{ minLevel: 1, maxLevel: 6, startChance: 20, endChance: 35 }, { minLevel: 7, startChance: 12 }] };
  const route = itemSourceLines(cloth).find((entry) => entry.id === 'cloth-loot');
  expect(route?.detail).toBe('Up to 35% per kill at creature level 6');
});

test('a shop that sells to anyone precedes a possible container without implying a guaranteed yield', () => {
  const tool = item([], [sale(npc(1, 'Smith'), 50)]);
  tool.inContainers = [{ label: 'Chest', chance: 100, availabilityIndex: 0, placementCount: 1,
    places: [{ label: 'Cave', mapSpaceId: 'world', spotCount: 1, placementIds: ['chest'] }] }];
  const ranked = itemSourceLines(tool);
  expect(ranked.map(line => line.id)).toEqual(['sold-by', 'found-in-containers']);
  expect(ranked[0]?.guaranteedYield).toBeUndefined();
  tool.soldBy = [{ ...sale(npc(1, 'Smith'), 50), requirements: [{}] as VendorRow['requirements'] }];
  expect(itemSourceLines(tool).map(line => line.id)).toEqual(['found-in-containers', 'sold-by']);
});

test('chests of one kind name their places once, and several kinds name only themselves', () => {
  const chest = (label: string, id: number, name: string) => ({ label, counterpart: { kind: 'places', key: `scenes:${id}`, name, slug: name.toLowerCase() }, min: 1, max: 1, availabilityIndex: 0, placementCount: 0, places: [] }) as unknown as PublicItem['inContainers'][number];
  const gear = item([], []);
  const text = () => summaryText(itemSourceLines(gear).find((entry) => entry.id === 'found-in-containers')!);
  gear.inContainers = [chest('Chest', 47, 'Afallon'), chest('Chest', 2, 'Glacier Cave'), chest('Chest', 2, 'Glacier Cave')];
  expect(text()).toBe('Chest in the open world and Glacier Cave');
  gear.inContainers.push(chest('Chest', 3, 'Castle Ruins'), chest('Chest', 4, 'Lumberjack'));
  expect(text()).toBe('Chest in the open world, Glacier Cave, and 2 more places');
  gear.inContainers.push(chest('Backpack', 4, 'Lumberjack'));
  expect(text()).toBe('Chest and Backpack');
});

test('a gear set names only the merchants who sell every piece on the same terms', () => {
  const smith = sale(npc(1, 'Smith'), 50), trader = sale(npc(2, 'Trader'), 40);
  const gated = { ...trader, requirements: [{}] as VendorRow['requirements'] };
  const boots = { ...item([drop(npc(3, 'Thornmaw'), 5)], [smith, trader]), ref: { key: 'items:2', kind: 'items', name: 'Boots', slug: 'boots' } } as PublicItem;
  const sold = setSources([item([], [smith, gated]), boots]);
  expect(sold.sellers.map((row) => nameOf(row.counterpart))).toEqual(['Smith']);
  expect(sold.pieces['items:2']).toMatchObject({ price: { amount: 50 }, routes: [] });
  const dropped = setSources([item([], []), boots]);
  expect(dropped.sellers).toEqual([]);
  expect(dropped.pieces['items:2']?.routes.map((entry) => entry.id)).toEqual(['sold-by', 'dropped-by']);
});
