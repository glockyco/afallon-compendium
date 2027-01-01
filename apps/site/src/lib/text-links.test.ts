import { expect, test } from 'bun:test';
import type { EntityRef } from '@afallon/contracts/public';
import { linkText, namedEntities } from './text-links';

const ref = (kind: EntityRef['kind'], slug: string, name: string, variant?: string): EntityRef => ({ key: `${kind}:${slug}`, kind, slug, name, ...(variant ? { variant } : {}) });
const refs = { Druid: ref('classes', 'druid', 'Druid'), 'Verdant Restoration': ref('classes', 'druid', 'Verdant Restoration', 'tree-9'), Armor: ref('stats', 'armor', 'Armor') };
const links = (text: string, page = '/mechanics/adventurers/', seen = new Set<string>()) =>
  linkText(text, { page, refs, seen }).flatMap((part) => part.kind === 'text' ? [] : [part.text]);

test('links names with their plural, and a talent tree apart from its class', () => {
  expect(links('Druids learn it in the Verdant Restoration tree.')).toEqual(['Druids', 'Verdant Restoration']);
  expect(links("A Druid's class")).toEqual(['Druid']);
});

test('keeps the whole text in order', () => {
  const text = 'If you play a Druid yourself, join World Quests. Druids heal.';
  expect(linkText(text, { page: '/', refs, seen: new Set() }).map((part) => part.text).join('')).toBe(text);
});

test('links each target once, also when the text before it has the link', () => {
  expect(links('A Druid and a Druid')).toEqual(['Druid']);
  const seen = new Set<string>();
  links('Druids heal.', '/', seen);
  expect(links('A Druid can revive you.', '/', seen)).toEqual([]);
});

test('never links a page to itself', () => {
  expect(links('The Dungeon Finder gives loot.', '/mechanics/loot/')).toEqual([]);
  expect(links('The Dungeon Finder fills a party.')).toEqual(['Dungeon Finder']);
  expect(links('A Druid', '/classes/druid/')).toEqual([]);
});

test('tells names from ordinary words, and prefers the longest topic', () => {
  expect(links('armor, Armor')).toEqual(['Armor']);
  expect(links('Heroic gear')).toEqual(['Heroic gear']);
  expect([...namedEntities('Gold Attunement and Templars')]).toEqual(['Gold Attunement', 'Templar']);
});
