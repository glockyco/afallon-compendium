import { camp } from '../src/lib/camp';
import { questSpots } from '../src/lib/quest-spots';
import { CHALLENGE_GOALS } from '../src/lib/challenge-goals';
import { stationAreas } from '../src/lib/server/station-areas';
import { join } from 'node:path';
import { statSync, readFileSync } from 'node:fs';
import { strict as assert } from 'node:assert';
import type { NpcFlights, Ref } from '@afallon/contracts/public';
import { destinations, search, searchIndex, type Destination } from '../src/lib/discovery';
import { serverMapLoader } from '../src/lib/server/publication';
import { deploymentPaths } from '../deployment-paths.mjs';

const { outputDir } = deploymentPaths(join(import.meta.dirname, '..'));
const loader = serverMapLoader();
const [root, coverage, { entries }] = await Promise.all([loader.loadRoot(), loader.loadCoverage(), loader.loadIndexes()]);
const sections: Destination[] = JSON.parse(readFileSync(join(outputDir,'discover.json'),'utf8'));
const links = destinations(root.kinds, sections);
assert(links.some(link => link.href === '/plan/'), 'Missing crafting planner');
const index = searchIndex(entries, links);
const bytes = (path: string) => statSync(join(outputDir,path)).size;
const slugOf = (ref: Ref) => ref.key === null ? undefined : ref.slug;
const html = (path: string) => readFileSync(join(outputDir,path,'index.html'),'utf8');

const targets = new Set(links.map(link => link.href));
for (const href of targets) {
  const url = new URL(href, 'https://compendium.invalid');
  const body = html(url.pathname);
  if (url.hash) assert(body.includes('id="' + url.hash.slice(1) + '"'), 'Missing heading ' + href);
}
for (const [q, target] of Object.entries({
  'fishing rod': '/items/makeshift-angler/', 'tailoring guide': '/skills/tailoring/#getting-started',
  'enchanting': '/mechanics/crafting-and-gathering/#enchanting', 'fast travel': '/mechanics/travel/#finding-flights',
  'skill points': '/mechanics/character-progression/#talent-points', 'companions': '/mechanics/adventurers/#meeting-and-inviting',
  'how to craft': '/mechanics/crafting-and-gathering/#crafting', 'mounts': '/items/?itemType=MOUNT', 'strafe': '/controls/#movement', 'hotbar': '/controls/#action-bar', 'respec': '/mechanics/character-progression/#talent-points',
})) {
  const hit = search(q, index)[0];
  assert(hit, 'No match for ' + q);
  assert.equal('link' in hit ? hit.link.href : '/' + hit.entry.ref.kind + '/' + hit.entry.ref.slug + '/', target, q);
}
assert(html('/quests/a-bite-in-the-brew/').includes('Gather in Oakenvale'), 'Recheck the Oakenvale quest route');
for (const [slug, id] of [['toadstalker-merchant', camp.merchant], ['lysander-blazeborn', camp.lysander], ['aradia-stormweaver', camp.aradia], ['grimforge-ironshaper', camp.smith], ['lily-meadowsong', camp.lily]] as const) {
  const npc = await loader.loadDocument('npcs', slug);
  assert(npc.kind === 'npcs' && npc.document.locations.some(group =>
    group.placements.some(spot => spot.placementId === id)), 'Review camp directions for ' + slug);
}
const pickaxe = await loader.loadDocument('items', 'pickaxe');
assert(pickaxe.kind === 'items' && pickaxe.document.collectedFrom.some(source => source.chance === 100 && source.places.some(place =>
  place.label === 'Abandoned Quarry (Level 1–5)' && place.placementIds.includes(camp.freePickaxe))), 'Check the free pickaxe in the quarry');
const venom = await loader.loadDocument('effects', 'numbing-venom');
assert(venom.kind === 'effects' && venom.document.durationSeconds === 6 && venom.document.ranks[0]?.actions.some((action) => action.amount === -40), 'Check what an Exploding Mushroom does');
const surface = new Set<string>();
for (const map of root.maps) for (const spot of (await loader.loadMap(map.mapSpaceId)).placements) surface.add(spot.placementId);
for (const [name, id] of Object.entries(questSpots)) assert(surface.has(id), 'The map does not show the quest spot ' + name);
for (const { ref } of entries.filter((entry) => entry.ref.kind === 'places')) {
  const place = ref.slug && await loader.loadDocument('places', ref.slug);
  if (place && place.kind === 'places' && place.document.challengeStoneStart) assert(CHALLENGE_GOALS[ref.slug!], 'Describe the goal of ' + ref.slug);
}
const skywarden = await loader.loadDocument('npcs', 'skywarden');
assert(skywarden.kind === 'npcs');
for (const [from, to, pin] of [
  ['aradias-camp', 'oakenvale', camp.departure],
  ['oakenvale', 'aradias-camp', camp.arrival],
] as const) {
  const flight: NpcFlights | undefined = skywarden.document.flights?.find(row => row.stop.id === from);
  assert(flight?.stop.knownInitially && flight.destinations.some(route =>
    route.destination.id === to && route.direct && route.fare === 0 && !route.currency), 'Check flight from ' + from);
  assert(skywarden.document.locations.some(group => group.placements.some(spot =>
    spot.placementId === pin)), 'Check Skywarden pin for ' + from);
}
const tutorial = ['web-of-danger', 'scorched-silk', 'wrath-of-the-matriarch', 'explosive-escape'];
for (const [index, slug] of tutorial.entries()) {
  const page = await loader.loadDocument('quests', slug);
  assert(page.kind === 'quests');
  const quest = page.document;
  assert.equal(quest.facts.chain?.order, index + 1, slug);
  assert(quest.starts.some(start => start.kind === 'npc' && slugOf(start.npc) === 'darian'), slug);
  assert(html('/quests/' + slug + '/').includes('id="directions"'), slug);
  const gold = quest.rewards.filter(r => ['gold', 'gold-coin'].includes(slugOf(r.counterpart) ?? '') && !r.choice);
  assert.equal(gold.reduce((sum, reward) => sum + reward.count, 0), [40, 30, 0, 40][index], slug);
  if (slug === 'explosive-escape') assert.equal(quest.rewardChoices.length, 3);
  const target = index === tutorial.length - 1 ? 'lysander-blazeborn' : 'darian';
  assert(quest.turnIns.some(end => slugOf(end.npc) === target), slug);
}
for (const [slug, gold] of [['whispers-of-the-meadow-song', 20], ['return-to-the-arcane-weaver', 50]] as const) {
  const page = await loader.loadDocument('quests', slug);
  assert(page.kind === 'quests' && page.document.rewards.some(reward =>
    !reward.choice && slugOf(reward.counterpart) === 'gold-coin' && reward.count === gold), 'Review reward for ' + slug);
  assert(html('/quests/' + slug).includes('id="directions"'));
}
for (const [slug, counts] of [
  ['web-of-danger', [['orbweaver-hatchling', 6]]], ['cleansing-the-swamp', [['living-sludge', 10]]],
  ['a-frosty-brew', [['frosthollow-hops', 10]]], ['a-bite-in-the-brew', [['embercap', 3]]], ['carvings-in-the-deep', [['etched-chitin-shard', 6]]],
] as const) {
  const page = await loader.loadDocument('quests', slug);
  assert(page.kind === 'quests');
  assert.deepEqual(page.document.objectives.map(row => 'target' in row && 'count' in row && [slugOf(row.target), row.count]), counts, 'Review the amounts in the directions for ' + slug);
}
const pour = await loader.loadDocument('quests', 'the-final-pour');
assert(pour.kind === 'quests' && pour.document.objectives.length === 3, 'Review the objectives of the-final-pour');
const shard = await loader.loadDocument('items', 'etched-chitin-shard');
assert(shard.kind === 'items' && shard.document.droppedBy.some(row => slugOf(row.counterpart) === 'mandrith-stalker' && row.killChance! > 50), 'Review how many Mandrith Stalkers drop a shard');
const potion = await loader.loadDocument('items', 'strong-potion-of-speed');
assert(potion.kind === 'items' && potion.document.collectedFrom.some(row => row.places.length && row.min === 2 && row.max === 2), 'Review the number of speed potions');
assert(potion.document.facts.useLines?.some(line => line.spans.map(span => span.text).join('').includes('by 90% for 30 sec')), 'Review the effect of the speed potion');
for (const [slug, seller, price] of [['pickaxe', 'grimforge-ironshaper', 50], ['frosthollow-hops', 'edda', 8]] as const) {
  const item = await loader.loadDocument('items', slug);
  assert(item.kind === 'items' && item.document.soldBy.some(sale => slugOf(sale.counterpart) === seller && !sale.requirements.length &&
    slugOf(sale.price.currency) === 'gold-coin' && sale.price.amount === price), 'Review the price of ' + slug);
}
const farm = await loader.loadDocument('places', 'frosthollow-farm');
assert(farm.kind === 'places');
assert.deepEqual(farm.document.facts.levelRange, { min: 15, max: 30 }, 'Review the levels of Frosthollow Farm');
const progression = await loader.loadDocument('mechanics', 'character-progression');
assert(progression.kind === 'mechanics' && progression.document.topic === 'character-progression');
assert.deepEqual(progression.document.talentPoints.map(row => [row.start, row.gains]), [[1, [{ trigger: 'characterLevelUp', amount: 3 }]]], 'Review the talent points in Getting Started');
const broodspinner = await loader.loadDocument('npcs', 'coalway-broodspinner');
assert(broodspinner.kind === 'npcs' && broodspinner.document.places.some(place => place.label === 'Coalway Woods') && broodspinner.document.drops.some(row =>
  slugOf(row.counterpart) === 'spider-leg' && row.min === 1 && row.max === 2 && Math.round(row.killChance!) === 100), 'Review the Spider Legs in the Cooking guide');
const mysticleaf = await loader.loadDocument('gatheringNodes', 'mysticleaf');
assert(mysticleaf.kind === 'gatheringNodes' && !mysticleaf.document.facts.requirements.length
  && ['Coalway Swamp', 'Coalway Woods'].every(label => mysticleaf.document.places.some(place => place.label === label)), 'Review the Mysticleaf in the Alchemy guide');
const fishing = await loader.loadDocument('gatheringNodes', 'fishing-hole-coalway');
assert(fishing.kind === 'gatheringNodes');
assert.deepEqual(fishing.document.yields.map(row => [slugOf(row.counterpart), row.min, row.max]),
  [['frostscale-pike', 1, 1], ['shadowfin-eel', 1, 1], ['soaked-bag', 1, 1]], 'Review the catch in the Fishing guide');
const loom = await loader.loadDocument('craftingStations', 'tailoring');
assert(loom.kind === 'craftingStations');
assert.deepEqual(loom.document.places.map(place => place.label).sort(), ['Oakenvale', 'Oakreach Trading Post'], 'Review the stations and photos in the Tailoring guide');
const linen = await loader.loadDocument('items', 'linen-cloth');
const cloth = linen.kind === 'items' ? linen.document.clothDrop : undefined;
assert.deepEqual(cloth?.creatureTypes, ['HUMANOID', 'UNDEAD'], 'Review who drops linen in the Tailoring guide');
const [low, ...higher] = [...cloth!.levels].sort((a, b) => b.startChance - a.startChance);
assert(low!.minLevel === 1 && low!.maxLevel === 7 && higher.every(row => row.startChance < low!.endChance!), 'Review the levels that drop linen most often');
const warrior = await loader.loadDocument('npcs', 'skeleton-warrior');
assert(warrior.kind === 'npcs' && warrior.document.facts.creatureType === 'UNDEAD' && warrior.document.places.some(place => place.label === 'Oakenvale Cemetary'), 'Review the Skeleton Warriors in the Tailoring guide');
// Creature, item and corruption pages look these stats up by ID or name. Without a match they leave the stat out.
const statNames = new Map(entries.map(({ ref }) => [ref.key, ref.name]));
for (const [key, name] of [['stats:0', 'Health'], ['stats:20', 'Armor'], ['stats:21', 'Magic Armor'], ['stats:27', 'Strength'], ['stats:53', 'Item Power']]) {
  assert.equal(statNames.get(key!), name, 'Review the pages that use the stat ' + name);
}
const corruption = await loader.loadDocument('mechanics', 'corruption');
assert(corruption.kind === 'mechanics' && corruption.document.topic === 'corruption');
const corrupted = corruption.document.gearStatBonuses?.map(bonus => bonus.stat.toLowerCase());
for (const name of ['health', 'item power']) assert(corrupted?.includes(name), 'Corruption no longer names its bonus to ' + name);
// Other pages repeat parts of these reviewed mechanics rules in their own words.
for (const [topic, id, fact] of [
  ['combat', 'chance-onhit-two-rolls', 'a 1% chance to trigger'],
  ['combat', 'combat-gear-set-tier-bonuses-stack', 'Two of the same piece count once'],
  ['heroic-tier', 'heroic-tier-affix-rolls', 'always get at least 1 affix'],
  ['loot', 'random-run-supply-pack', 'gives you 1 '],
  ['loot', 'supply-pack-world-loot', 'Until your first gear drop'],
] as const) {
  const page = await loader.loadDocument('mechanics', topic);
  assert(page.kind === 'mechanics');
  const rule = page.document.sections.flatMap(section => section.rules).find(row => row.id === id);
  assert(rule?.status === 'verified' && rule.phrase.replace(/\{(\w+)\}/g, (_, name) => String(rule.operands[name])).includes(fact), 'Review the pages that repeat the rule ' + id);
}
const taming = await loader.loadDocument('abilities', 'tame-beast');
assert(taming.kind === 'abilities' && taming.document.versions.every(version => version.ranks.every(rank =>
  rank.lines.some(line => line.spans.some(span => span.text.includes('Range: 30m'))))), 'Review the taming range on the creature pages');
const veins = await loader.loadDocument('gatheringNodes', 'small-iron-vein');
assert(veins.kind === 'gatheringNodes' && veins.document.yields.some(row =>
  slugOf(row.counterpart) === 'iron-ore' && row.min === 1 && row.max === 2 && row.chance === 100), 'Review the ore per vein in the guides');
const spots = veins.document.places.flatMap(group => group.placementIds);
for (const id of [camp.vein, camp.second]) assert(spots.includes(id), 'Review camp vein ' + id);
for (const [slug, id] of [['furnace', camp.furnace], ['smithing', camp.anvil]] as const) {
  const station = await loader.loadDocument('craftingStations', slug);
  assert(station.kind === 'craftingStations' && station.document.places.some(group => group.placementIds.includes(id)));
  assert.equal((await stationAreas(loader))[id], "Aradia's Camp");
}
for (const [slug, ingredient, count] of [['chest-key', 'iron-bar', 2], ['iron-bar', 'iron-ore', 3]] as const) {
  const item = await loader.loadDocument('items', slug);
  assert(item.kind === 'items' && item.document.crafting?.learnedByDefault);
  const recipe = item.document.crafting;
  assert.equal(recipe.product?.count, 1);
  assert.deepEqual(recipe.materials.map(row => [slugOf(row.counterpart), row.count]), [[ingredient, count]]);
}
const alternative = await loader.loadDocument('quests', 'cleansing-the-swamp');
assert(alternative.kind === 'quests' && alternative.document.rewards.some(reward =>
  !reward.choice && slugOf(reward.counterpart) === 'iron-bar' && reward.count === 2));
for (const id of Object.values(camp)) {
  const path = id === camp.lily || id === camp.merchant ? '/quests/whispers-of-the-meadow-song/' : '/start/';
  assert(html(path).includes('selected=' + id), 'Missing exact destination on ' + path);
}
// Uncompressed HTML, with room for content growth but not a return to the
// previous cost of initializing an icon and tooltip per hidden link.
for (const [path, budget] of Object.entries({
  'items/gold': 1900000, 'places/coalway-woods': 775000, 'places/afallon': 1000000, 'items/pickaxe': 70000,
})) {
  const size = bytes(path + '/index.html');
  assert(size <= budget, path + ' HTML grew to ' + size + ' bytes. Profile before revising the budget.');
}
const sizes = Object.fromEntries(['discover.json','plan/__data.json','start/__data.json','skills/fishing/__data.json','skills/tailoring/__data.json'].map((path) => [path, bytes(path)]));
const gaps = Object.fromEntries(coverage.gaps.map(({ gap, pages }) => [gap,pages.length]));
console.log(JSON.stringify({ build: root.buildId, entries: entries.length, destinations: links.length, targets: targets.size, gaps, sizes },null,2));
