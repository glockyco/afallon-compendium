import type { Facts } from './read';

export interface Target {
  id: string; name: string; href: string; map?: string; boss?: boolean; zones?: string[]; ambiguous?: boolean;
}
export function match(facts: Facts, targets: Target[]) {
  const known = new Set(targets.map((t) => t.id));
  const unmatched = [...facts.rows.keys()].filter((id) => !known.has(id)).length;
  const rows = targets.map((target) => {
    const evidence = facts.rows.get(target.id);
    return { ...target, recorded: !!evidence, status: target.ambiguous || !evidence ? 'Unknown' as const : evidence.value,
      count: target.ambiguous ? undefined : evidence?.count };
  });
  return { rows, unmatched, available:facts.available, unreadable:facts.unreadable };
}
