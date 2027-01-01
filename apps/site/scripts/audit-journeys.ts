import { camp } from '../src/lib/camp';
import { questSpots } from '../src/lib/quest-spots';
import { CHALLENGE_GOALS } from '../src/lib/challenge-goals';
import { stationAreas } from '../src/lib/server/station-areas';
import { join } from 'node:path';
import { statSync, readFileSync } from 'node:fs';
import { strict as assert } from 'node:assert';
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
  const flight = skywarden.document.flights?.find(row => row.stop.id === from);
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
  assert(quest.starts.some(start => start.kind === 'npc' && start.npc.slug === 'darian'), slug);
  assert(html('/quests/' + slug + '/').includes('id="directions"'), slug);
  const gold = quest.rewards.filter(r => ['gold', 'gold-coin'].includes(r.counterpart.slug) && !r.choice);
  assert.equal(gold.reduce((sum, reward) => sum + reward.count, 0), [40, 30, 0, 40][index], slug);
  if (slug === 'explosive-escape') assert.equal(quest.rewardChoices.length, 3);
  const target = index === tutorial.length - 1 ? 'lysander-blazeborn' : 'darian';
  assert(quest.turnIns.some(end => end.npc.slug === target), slug);
}
for (const [slug, gold] of [['whispers-of-the-meadow-song', 20], ['return-to-the-arcane-weaver', 50]] as const) {
  const page = await loader.loadDocument('quests', slug);
  assert(page.kind === 'quests' && page.document.rewards.some(reward =>
    !reward.choice && reward.counterpart.slug === 'gold-coin' && reward.count === gold), 'Review reward for ' + slug);
  assert(html('/quests/' + slug).includes('id="directions"'));
}
const veins = await loader.loadDocument('gatheringNodes', 'small-iron-vein');
assert(veins.kind === 'gatheringNodes');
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
  assert.equal(recipe.product.count, 1);
  assert.deepEqual(recipe.materials.map(row => [row.counterpart.slug, row.count]), [[ingredient, count]]);
}
const alternative = await loader.loadDocument('quests', 'cleansing-the-swamp');
assert(alternative.kind === 'quests' && alternative.document.rewards.some(reward =>
  !reward.choice && reward.counterpart.slug === 'iron-bar' && reward.count === 2));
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
