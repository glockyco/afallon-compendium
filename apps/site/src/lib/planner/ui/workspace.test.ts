import { expect, test } from 'bun:test';
import type { StaticPlanner, TalentWeb } from '@afallon/contracts/public';
import fixture from '../talents.fixture.json';
import { createTalentEvaluator } from '../talents';
import { identityRef, newBuild, nodeAnchor, requirementLabel, workspaceWeb } from './workspace';

const payload = fixture.payload as StaticPlanner;
test('new setup is a complete build, keeping source data and no implicit point or feature choices', () => {
  const build = newBuild(payload, 'races:1', 'classes:7', 30);
  expect(build).toEqual({ catalog: payload.catalogId, race: 'races:1', class: 'classes:7', level: 30, points: [], talents: { kind: 'ordered', purchases: [] }, heroic: [], gear: [], party: { role: null, members: [] } });
});
test('planner selections and display rows match the published web anchors', () => {
  const build = newBuild(payload, 'races:1', 'classes:7', 30);
  const { trees } = createTalentEvaluator(payload).scope(build);
  const web: TalentWeb = {
    wedges: [{ tree: 'tree-29', angle: 90, width: 70 }],
    nodes: [{ talent: 'talent-29-0', x: 0, y: 300 }],
    edges: [],
  };
  const drawing = workspaceWeb(trees, web);
  const wedge = drawing.trees.find(tree => tree.anchor === web.wedges[0]!.tree);
  const anchor = nodeAnchor({ tree: 'talentTrees:29', node: 0 });
  expect(wedge?.rows.find(row => row.anchor === anchor)?.name).toBe(trees[0]!.nodes[0]!.target.name);
  expect(anchor).toBe(web.nodes[0]!.talent);
});
test('planner identities use published references without inventing routes', () => {
  expect(identityRef({ key: 'bonuses:1', name: 'Passive' })).toEqual({ key: null, label: 'Passive' });
  const ref = { key: 'classes:7', kind: 'classes' as const, name: 'Hunter', slug: 'hunter' };
  expect(identityRef({ key: ref.key, name: ref.name, ref })).toBe(ref);
});
test('requirement rows explain native comparison operands without showing internal identifiers', () => {
  const node = payload.trees.flatMap(tree => tree.nodes)[0]!;
  expect(requirementLabel({ requirementType: 'Ability', knowledge: { name: 'Known' }, boolBalue1: true, value: { name: 'EqualOrAbove' }, amount1: 3 }, node)).toBe(`${node.target.name} must be learned with a rank at least 3`);
  expect(requirementLabel({ requirementType: 'Ability', knowledge: { name: 'Unknown' }, boolBalue1: false }, node)).toBe(`${node.target.name} must not be learned`);
  expect(requirementLabel(null, undefined)).toBe('Requirement not recorded');
  expect(requirementLabel({ requirementType: 'Future' }, undefined)).toBe('Purchase rule not verified');
});
