import { strict as assert } from 'node:assert';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import type { ChildNode, Element } from 'domhandler';
import { parseDocument } from 'htmlparser2';
import { isPublicPageKind } from '@afallon/contracts/public';
import { serverMapLoader } from '../src/lib/server/publication';
import { CHALLENGE_GOALS } from '../src/lib/challenge-goals';
import { TEXT_TOPICS } from '../src/lib/text-links';
import { deploymentPaths } from '../deployment-paths.mjs';

// Readers find other pages through the names in our own text. This audit reads the built guides and directions, and
// reports every page name that its section never links. Add the name to `TEXT_ENTITIES`, or below when it means no page.
// The game also calls a stance Neutral and a Dungeon Finder run Random, and its ability Shadow Ambush has no page.
const WORDS = new Set(['Afallon', 'Ambush', 'Bear', 'Loot', 'Neutral', 'Random', 'Scroll']);

const { outputDir } = deploymentPaths(join(import.meta.dirname, '..'));
const loader = serverMapLoader();
const [root, { entries }] = await Promise.all([loader.loadRoot(), loader.loadIndexes()]);
const html = (path: string) => readFileSync(join(outputDir, path, 'index.html'), 'utf8');

for (const [topic, href] of Object.entries(TEXT_TOPICS)) {
  const url = new URL(href, 'https://compendium.invalid');
  assert(existsSync(join(outputDir, url.pathname, 'index.html')), `"${topic}" leads to ${href}, which has no page`);
  if (url.hash) assert(html(url.pathname).includes(`id="${url.hash.slice(1)}"`), `"${topic}" leads to ${href}, which has no such section`);
  const kind = root.kinds.find((row) => `/${row.route}/` === url.pathname);
  for (const [facet, value] of url.searchParams) {
    assert(kind && (isPublicPageKind(kind.kind) || kind.kind === 'recipes') && (await loader.loadList(kind.kind)).rows.some((row) => row.facets[facet]?.includes(value)), `"${topic}" leads to ${href}, which lists nothing`);
  }
}

const names = [...new Set(entries.flatMap(({ ref, document }) => document && ref.name.length > 3 && !WORDS.has(ref.name) ? [ref.name] : []))].sort((a, b) => b.length - a.length);
const pattern = new RegExp(`(?<![\\w-])(${names.map((name) => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})s?(?![\\w-])`, 'g');
const isElement = (node: ChildNode): node is Element => 'attribs' in node;
const children = (node: ChildNode): ChildNode[] => 'children' in node ? node.children as ChildNode[] : [];
const text = (node: ChildNode): string => node.type === 'text' ? (node as ChildNode & { data: string }).data : children(node).map(text).join('');
const find = (node: ChildNode, test: (element: Element) => boolean): Element[] => isElement(node) && test(node) ? [node] : children(node).flatMap((child) => find(child, test));
const all = (node: ChildNode, test: (element: Element) => boolean): Element[] => isElement(node) && tooltip(node) ? [] : [...(isElement(node) && test(node) ? [node] : []), ...children(node).flatMap((child) => all(child, test))];
// The sentence without its links. A quoted name is a button or a line in the game.
const plain = (node: ChildNode): string => node.type === 'text' ? (node as ChildNode & { data: string }).data : isElement(node) && ['a', 'button', 'strong'].includes(node.name) ? '\u0001' : children(node).map(plain).join('');
const tooltip = (element: Element) => /(?:^|\s)c-game-frame(?:\s|$)/.test(element.attribs.class ?? '');
const sentence = (element: Element) => element.name === 'p' || /(?:^|\s)rule(?:-line)?(?:\s|$)/.test(element.attribs.class ?? '');

const folders = (kind: string) => readdirSync(join(outputDir, kind), { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => `${kind}/${entry.name}`);
const areas: [string, string?][] = [
  ...folders('mechanics').map((path): [string] => [path]), ['start'], ['controls'],
  ...folders('quests').map((path): [string, string] => [path, 'directions']),
  ...folders('skills').map((path): [string, string] => [path, 'getting-started']),
  ...Object.keys(CHALLENGE_GOALS).map((slug): [string] => [`places/${slug}`]),
];
const missing: string[] = [];
let checked = 0;
for (const [path, id] of areas) {
  const main = find(parseDocument(html(path)), (element) => element.name === 'main')[0];
  assert(main, `${path} has no main content`);
  const title = find(main, (element) => element.name === 'h1').map(text).join(' ');
  const scope = id ? find(main, (element) => element.attribs.id === id) : [main];
  for (const area of scope) for (const line of all(area, sentence)) {
    checked++;
    let section: ChildNode = line;
    while (section.parent && section !== area && !(isElement(section) && section.name === 'section')) section = section.parent as ChildNode;
    const linked = all(section, (element) => element.name === 'a').map(text).join(' | ');
    for (const match of plain(line).replaceAll(/"[^"]*"/g, '\u0001').matchAll(pattern)) {
      if (!linked.includes(match[1]!) && !title.includes(match[1]!)) missing.push(`/${path}/: ${match[1]} in "${text(line).replace(/\s+/g, ' ').trim().slice(0, 150)}"`);
    }
  }
}
assert(!missing.length, `${missing.length} names without a link:\n${[...new Set(missing)].join('\n')}`);
console.log(`Every page name in ${checked} sentences has a link.`);
