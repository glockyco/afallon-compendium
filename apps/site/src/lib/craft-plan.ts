import type { Ref } from '@afallon/contracts/public';
export interface Ingredient { key: string; count: number }
export interface Formula {
  output: number; ingredients: Ingredient[]; skill?: Ref; station?: Ref; level?: number; xp?: number;
  teachers: Ref[]; known: boolean;
}
export interface Supply {
  ref: Ref; formula?: Formula; mapped: boolean; vendors: { seller: Ref; amount: number; currency: Ref; conditional: boolean }[];
  source?: string;
}
export type Catalog = Record<string, Supply>;

export function plan(catalog: Catalog, product: string, quantity: number, stock: Record<string, number>) {
  const order: string[] = [];
  const active = new Set<string>();
  const visited = new Set<string>();
  function visit(key: string) {
    if (active.has(key)) throw Error('Circular recipe. Check the individual ingredients.');
    if (visited.has(key)) return;
    const item = catalog[key];
    if (!item) throw Error('A material is missing from this release.');
    active.add(key);
    for (const ingredient of item.formula?.ingredients ?? []) visit(ingredient.key);
    active.delete(key);
    order.push(key);
    visited.add(key);
  }
  visit(product);
  const needed = new Map([[product, quantity]]);
  const rows = order.reverse().map((key) => {
    const item = catalog[key]!;
    const total = needed.get(key) ?? 0;
    const owned = key === product ? 0 : stock[key] ?? 0;
    const missing = Math.max(0, total - owned);
    const recipe = item.formula;
    const batches = recipe ? Math.ceil(missing / recipe.output) : 0;
    if (![total, owned, batches].every((n) => Number.isSafeInteger(n) && n >= 0)) throw Error('Check quantities. Use whole numbers within the supported range.');
    for (const ingredient of recipe?.ingredients ?? []) {
      needed.set(ingredient.key, (needed.get(ingredient.key) ?? 0) + batches * ingredient.count);
    }
    return { key, item, total, missing, batches, spare: recipe ? batches * recipe.output - missing : 0 };
  });
  return rows.reverse();
}
