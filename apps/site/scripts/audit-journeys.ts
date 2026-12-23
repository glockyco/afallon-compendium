import { load as loadPlanner } from '../src/routes/planner/+page.server';
import { load as loadProgress } from '../src/routes/progress/+page.server';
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
const index = searchIndex(entries, links);
const bytes = (path: string) => statSync(join(outputDir,path)).size;
const html = (path: string) => readFileSync(join(outputDir,path,'index.html'),'utf8');

const { groups } = await loadProgress();
const progress = Object.values(groups).flat();
const targets = new Set([...links.map(link => link.href), ...progress.flatMap(row => row.map ? [row.href, row.map] : [row.href])]);
const planner = await loadPlanner();
for (const job of planner.classes) {
  const page = html('/classes/' + job.slug + '/');
  for (const tree of job.trees) for (const node of tree.nodes) {
    assert(page.includes('id="' + node.anchor + '"'), 'Missing talent ' + node.anchor);
    assert(node.costs.every(cost => Number.isSafeInteger(cost) && cost >= 0), 'Invalid cost for ' + node.anchor);
  }
}
for (const gear of planner.gear) targets.add('/items/' + gear.slug + '/');
for (const person of planner.members) targets.add('/npcs/' + person.slug + '/');
for (const href of targets) {
  const url = new URL(href, 'https://compendium.invalid');
  const body = html(url.pathname);
  if (url.hash) assert(body.includes('id="' + url.hash.slice(1) + '"'), 'Missing heading ' + href);
}
for (const [q, target] of Object.entries({
  'fishing rod': '/items/makeshift-angler/', 'tailoring guide': '/skills/tailoring/#getting-started',
  'enchanting': '/mechanics/crafting-and-gathering/#enchanting', 'fast travel': '/mechanics/travel/#finding-flights',
  'skill points': '/mechanics/character-progression/#talent-points', 'companions': '/mechanics/adventurers/#meeting-and-inviting',
  'how to craft': '/mechanics/crafting-and-gathering/#crafting', 'mounts': '/items/?itemType=MOUNT',
})) {
  const hit = search(q, index)[0];
  assert(hit, 'No match for ' + q);
  assert.equal('link' in hit ? hit.link.href : '/' + hit.entry.ref.kind + '/' + hit.entry.ref.slug + '/', target, q);
}
assert(html('/quests/a-bite-in-the-brew/').includes('Gather in Oakenvale'), 'Recheck the Oakenvale quest route');
const sizes = Object.fromEntries(['discover.json','plan/__data.json','planner/__data.json','progress/__data.json','start/__data.json','skills/fishing/__data.json','skills/tailoring/__data.json'].map((path) => [path, bytes(path)]));
const gaps = Object.fromEntries(coverage.gaps.map(({ gap, pages }) => [gap,pages.length]));
console.log(JSON.stringify({ build: root.buildId, entries: entries.length, destinations: links.length, progress: progress.length, targets: targets.size, gaps, sizes },null,2));
