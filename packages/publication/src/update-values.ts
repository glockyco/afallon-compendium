import { canonicalJsonSha256 } from "@afallon/contracts";
import type { Ref, UpdateFact, UpdateValue } from "@afallon/contracts/public";

export const blocked = Symbol("withheld");
type Scalar = UpdateValue | null;
export type FieldLabel = readonly [field: string, label: string];
type Location = { rank?: number; threshold?: number };
type Meta = { field: string; label: string } & Location;
export type Field = Meta & ({ kind: "scalar"; value: Scalar | typeof blocked } | { kind: "entries"; entries: ProjectedEntry[] });
export type AppliedRank = { effect: string; rank: number };
export type ProjectedEntry = { key: string; subject: Ref; attrs: Attribute[]; withheld?: boolean; applied?: AppliedRank; context?: Attribute };
export type Attribute = readonly [field: FieldLabel, value: Scalar | undefined];
type EntryDelta = Extract<UpdateFact, { kind: "entries" }>["entries"][number];

export function fieldKey({ field, rank, threshold }: Meta): string {
  return `${field}:${rank ?? ""}:${threshold ?? ""}`;
}

export class FieldSet {
  readonly fields = new Map<string, Field>();
  readonly supported = new Set<string>();
  readonly unavailable = new Map<string, string>();

  scalar([field, label]: FieldLabel, value: Scalar | typeof blocked, scope: Location = {}) {
    const fact: Field = { field, label, kind: "scalar", value, ...scope };
    this.supported.add(field);
    this.fields.set(fieldKey(fact), fact);
  }

  entries([field, label]: FieldLabel, scope: Location = {}): ProjectedEntry[] {
    const meta = { field, label, ...scope };
    const key = fieldKey(meta), old = this.fields.get(key);
    if (old?.kind === "entries") return old.entries;
    const entries: ProjectedEntry[] = [];
    this.supported.add(field);
    this.fields.set(key, { ...meta, kind: "entries", entries });
    return entries;
  }
}

function signature(value: unknown): string {
  return JSON.stringify(value, (_field, child) => {
    if (child && typeof child === "object" && !Array.isArray(child)) {
      if (typeof child.key === "string" && typeof child.kind === "string" && typeof child.name === "string") return [child.kind, child.key];
      if (typeof child.coefficientPercent === "number" && child.stat) return { stat: child.stat, coefficientPercent: child.coefficientPercent };
      return Object.fromEntries(Object.keys(child).sort().map((key) => [key, child[key]]));
    }
    return child;
  });
}

export function equivalent(before: Scalar, after: Scalar): boolean {
  if (before === after) return true;
  if (!before || !after || before.kind !== after.kind) return false;
  switch (before.kind) {
    case "quantity": return after.kind === "quantity" && before.amount === after.amount && before.unit === after.unit;
    case "range": return after.kind === "range" && before.min === after.min && before.max === after.max && before.unit === after.unit;
    case "text": return after.kind === "text" && before.text === after.text;
    case "category": return after.kind === "category" && before.label === after.label;
    case "boolean": return after.kind === "boolean" && before.value === after.value;
    default: return signature(before) === signature(after);
  }
}

export function changedValues(before: Scalar, after: Scalar): { before: Scalar; after: Scalar } {
  if (before?.kind !== "scaling" || after?.kind !== "scaling" || before.formula.healing !== after.formula.healing) return { before, after };
  const left = before.formula, right = after.formula;
  const sameBase = left.baseAmount === right.baseAmount && left.baseKind === right.baseKind && signature(left.baseStat) === signature(right.baseStat);
  const sameWeapon = left.weaponPercent === right.weaponPercent && signature(left.weapons) === signature(right.weapons);
  const removed = left.stats.slice(), added = right.stats.slice();
  for (let i = removed.length - 1; i >= 0; i--) {
    const same = added.findIndex((term) => signature(removed[i]) === signature(term));
    if (same !== -1) { removed.splice(i, 1); added.splice(same, 1); }
  }
  const present = (formula: typeof left, stats: typeof left.stats): Scalar => {
    const { baseStat, ...rest } = formula;
    const baseAmount = sameBase ? 0 : formula.baseAmount, weaponPercent = sameWeapon ? 0 : formula.weaponPercent;
    if (!stats.length && baseAmount === 0 && weaponPercent === 0) return null;
    return { kind: "scaling", formula: { ...rest, stats, baseAmount, weaponPercent,
      ...(baseAmount && baseStat ? { baseStat } : {}), ...(sameWeapon ? { weapons: [] } : {}) } };
  };
  return { before: present(left, removed), after: present(right, added) };
}

function buckets(rows: readonly ProjectedEntry[]) {
  const byKey = new Map<string, ProjectedEntry[]>();
  for (const row of rows) {
    const list = byKey.get(row.key);
    if (list) list.push(row);
    else byKey.set(row.key, [row]);
  }
  return byKey;
}

function attributes(before: ProjectedEntry | undefined, after: ProjectedEntry | undefined): EntryDelta["attributes"] {
  const old = new Map(before?.attrs.map(([[field], value]) => [field, value]));
  const next = new Map(after?.attrs.map(([[field], value]) => [field, value]));
  if (!after && before?.context) old.set(before.context[0][0], before.context[1]);
  if (!before && after?.context) next.set(after.context[0][0], after.context[1]);
  const fields = new Map([...(before?.attrs ?? []), ...(after?.attrs ?? []),
    ...(before?.context && !after ? [before.context] : after?.context && !before ? [after.context] : []),
  ].map(([[field, label]]) => [field, label]));
  const changes: EntryDelta["attributes"] = [];
  for (const [field, label] of fields) {
    const left = old.has(field) ? old.get(field) : null, right = next.has(field) ? next.get(field) : null;
    if (left !== undefined && right !== undefined && !equivalent(left, right)) changes.push({ field, label, ...changedValues(left, right) });
  }
  return changes;
}

export function entryDeltas(before: readonly ProjectedEntry[], after: readonly ProjectedEntry[], owner?: (rank: AppliedRank) => string | undefined): EntryDelta[] {
  if (!before.length && !after.length) return [];
  const old = buckets(before), next = buckets(after), deltas: EntryDelta[] = [];
  const related = owner ? new Map<string, { subject: Ref; delta?: EntryDelta }>() : undefined;
  const relate = (entry: ProjectedEntry, delta?: EntryDelta) => {
    const change = entry.applied && owner?.(entry.applied);
    if (!change || !related) return;
    const existing = related.get(change);
    if (!existing || (delta && !existing.delta)) related.set(change, { subject: entry.subject, ...(delta && { delta }) });
  };
  for (const key of new Set([...old.keys(), ...next.keys()])) {
    const left = old.get(key) ?? [], right = next.get(key) ?? [];
    // Do not turn a visible older value into an apparent removal if the same entry now depends on withheld content.
    if (left.some((entry) => entry.withheld) || right.some((entry) => entry.withheld)) continue;
    const fingerprint = (entry: ProjectedEntry) => signature(entry.attrs.map(([[field], value]) => [field, value]));
    const remaining = new Map<string, ProjectedEntry[]>();
    for (const row of right) {
      const token = fingerprint(row), same = remaining.get(token);
      if (same) same.push(row);
      else remaining.set(token, [row]);
    }
    const removed = left.filter((row) => {
      const match = remaining.get(fingerprint(row))?.pop();
      if (match) relate(match);
      return !match;
    });
    const added = [...remaining.values()].flat();
    let occurrence = 0;
    const add = (before: ProjectedEntry | undefined, after: ProjectedEntry | undefined) => {
      const delta = attributes(before, after);
      if (before && after && !delta.length) { relate(after); return; }
      const entry: EntryDelta = { id: canonicalJsonSha256([key, occurrence++]).slice(0, 24),
        status: before ? after ? "changed" : "removed" : "added", subject: (after ?? before)!.subject, attributes: delta };
      deltas.push(entry);
      if (before && after) relate(after, entry);
    };
    if (removed.length === 1 && added.length === 1) add(removed[0]!, added[0]!);
    else {
      for (const row of removed) add(row, undefined);
      for (const row of added) add(undefined, row);
    }
  }
  for (const [relatedChange, { subject, delta }] of related ?? []) {
    if (delta) delta.relatedChange = relatedChange;
    else deltas.push({ id: relatedChange, status: "changed", subject, relatedChange, attributes: [] });
  }
  return deltas;
}

export const textValue = (text: string | null | undefined): Scalar => text ? { kind: "text", text } : null;
export const category = (label: string | null | undefined): Scalar => label ? { kind: "category", label } : null;
export const bool = (value: boolean): UpdateValue => ({ kind: "boolean", value });
export const quantity = (amount: number | null | undefined, unit: Extract<UpdateValue, { kind: "quantity" }>["unit"] = "number"): Scalar =>
  amount == null ? null : { kind: "quantity", amount, unit };
export const range = (min: number | null | undefined, max: number | null | undefined, unit: Extract<UpdateValue, { kind: "range" }>["unit"] = "number"): Scalar =>
  min == null ? null : max == null || min === max ? quantity(min, unit) : { kind: "range", min, max, unit };
export const refValue = (ref: Ref | undefined): Scalar => ref ? { kind: "entity", ref } : null;
