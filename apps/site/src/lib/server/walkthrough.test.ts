import { expect, test } from 'bun:test';
import { guidePlacement } from './walkthrough';

test('a photographed resource stays on its placement when the group changes', () => {
  expect(guidePlacement(['another', 'photo', 'centre'], 'photo')).toBe('photo');
  expect(guidePlacement(['centre', 'photo'], 'photo')).toBe('photo');
  expect(() => guidePlacement(['replacement'], 'photo')).toThrow('Review guide photo');
});

test('an orientation landmark must resolve unambiguously', () => {
  expect(guidePlacement(['square'])).toBe('square');
  expect(() => guidePlacement([])).toThrow();
  expect(() => guidePlacement(['first', 'second'])).toThrow();
});
