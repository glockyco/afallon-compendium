import type { PlannerNode, Ref, StaticPlanner, TalentWeb } from '@afallon/contracts/public';
import type { TalentWebTree } from '../../detail/sections/TalentWeb.svelte';
import type { PlannerBuild, TalentPurchase } from '../build';
import type { TalentTree as PlannerTree } from '../talents';

const treeId = (key: string) => key.slice(key.indexOf(':') + 1);
export const nodeAnchor = (row: TalentPurchase) => `talent-${treeId(row.tree)}-${row.node}`;
export const statusText = (status: string) => status === 'verified' ? 'Verified' : status === 'blocked' ? 'Blocked' : 'Not Verified';
export function identityRef(identity: { key: string | null; name: string; icon?: Ref['icon']; ref?: Ref }): Ref {
  return identity.ref ?? { key: null, label: identity.name, ...(identity.icon ? { icon: identity.icon } : {}) };
}
export function newBuild(payload: StaticPlanner, race: string, characterClass: string, level: number): PlannerBuild {
  return { catalog: payload.catalogId, race, class: characterClass, level, points: [], talents: { kind: 'ordered', purchases: [] }, heroic: [], gear: [], party: { role: null, members: [] } };
}
export function workspaceWeb(trees: readonly PlannerTree[], web: TalentWeb): { trees: TalentWebTree[]; web: TalentWeb } {
  const publicTrees: TalentWebTree[] = trees.map(tree => ({ anchor: `tree-${treeId(tree.key!)}`, name: tree.name, rows: tree.nodes.map(node => ({
    anchor: nodeAnchor({ tree: tree.key!, node: node.index }), tier: node.tier, position: node.row, name: node.target.name,
    ...(node.target.ref?.kind === 'abilities' ? { ability: node.target.ref } : {}),
    ranks: node.rankLimit ?? node.ranks.length, ...(node.target.icon ? { icon: node.target.icon } : {}), requirements: [],
  })) }));
  return { trees: publicTrees, web };
}
export function requirementLabel(raw: Record<string, unknown> | null, node: PlannerNode | undefined): string {
  if (!raw) return 'Requirement not recorded';
  if (raw.requirementType !== 'Ability' && raw.requirementType !== 'Bonus') return 'Purchase rule not verified';
  const enumName = (value: unknown) => value && typeof value === 'object' && 'name' in value ? String(value.name) : '';
  const knowledge = enumName(raw.knowledge);
  if (knowledge !== 'Known' && knowledge !== 'Unknown') return 'Knowledge requirement not verified';
  const comparisons: Record<string, string> = { Equal: 'equal to', EqualOrAbove: 'at least', Above: 'greater than', EqualOrBelow: 'at most', Below: 'less than' };
  return `${node?.target.name ?? 'External ability or bonus'} ${knowledge === 'Unknown' ? 'must not be learned' : 'must be learned'}${raw.boolBalue1 ? ` with a rank ${comparisons[enumName(raw.value)] ?? 'with an unverified comparison to'} ${raw.amount1}` : ''}`;
}
