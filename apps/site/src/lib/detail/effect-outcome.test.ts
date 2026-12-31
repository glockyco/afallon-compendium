import { expect, test } from 'bun:test';
import type { PublicEffect } from '@afallon/contracts/public';
import { actionSummary, effectImpact, isNamedAppliedEffect } from './effect-outcome';

test('missing travel scenes use a plain explanation while present scenes stay singular', () => {
  expect(actionSummary({ label: 'Destination Scene' })).toBe('Its destination is not part of this version of the game.');
  expect(actionSummary({ label: 'Destination Scene', target: { key: 'scenes:10', kind: 'places', name: 'Duskfall Depths', slug: 'duskfall-depths' } }))
    .toBe('Takes you to Duskfall Depths');
});

test('ability effects distinguish publication fallback names from authored names', () => {
  const effect = (key: string, name: string, chance?: number) => ({
    effect: { key: `effects:${key}`, kind: 'effects' as const, name, slug: key },
    ...(chance === undefined ? {} : { chance }),
  });
  const rows = [
    effect('teleport', 'Unnamed Teleport Effect', 30),
    effect('damage', 'Unnamed Damage Over Time Effect'),
    effect('teleport-2', 'Unnamed Teleport Effect (2)'),
    effect('bleeding', 'Bleeding', 25),
    effect('teleport-authored', 'Teleport Effect'),
  ];
  expect(rows.filter(isNamedAppliedEffect).map(({ effect, chance }) => [effect.name, chance])).toEqual([
    ['Bleeding', 25],
    ['Teleport Effect', undefined],
  ]);
});

test('a pet summary mentions time only when the summon has a Pet Duration action', () => {
  const ref = { key: 'effects:21', kind: 'effects', name: 'Guardian', slug: 'guardian' } as const;
  const summon = { label: 'Summons', target: { key: 'npcs:2', kind: 'npcs', name: 'Guardian', slug: 'guardian' } } as const;
  const effect: PublicEffect = {
    ref, art: {}, description: null, type: 'Pet', isState: false, durationSeconds: 0, endless: true, pulses: 1,
    stackLimit: 1, persistent: true, canBeManuallyRemoved: true, appliedBy: [], checkedBy: [], worldSources: [], explainedBy: [],
    ranks: [{ rank: 0, actions: [summon] }],
  };
  expect(effectImpact(effect)).toBe('Summons Guardian.');
  expect(effectImpact(effect, { rank: 0, actions: [summon, { label: 'Pet Duration', amount: 3600, unit: 'Seconds' }] }))
    .toBe('Summons Guardian for 1 hour.');
});
