import { serverMapLoader } from '$lib/server/publication';
import { itemSourceLines, summaryText } from '$lib/detail/item-sources';
import type { Catalog } from '$lib/craft-plan';

export async function load() {
  const loader = serverMapLoader();
  const catalog: Catalog = {};
  const rows = (await loader.loadList('recipes')).rows;
  const refs = new Map(rows.filter(({ ref }) => ref.kind === 'items' && ref.slug).map(({ ref }) => [ref.key, ref]));
  const pending = new Set([...refs.values()].map((ref) => ref.slug!));
  // Traverse only the ingredient closure. Send this projection only on the planning route.
  while (pending.size) {
    const batch = [...pending].slice(0, 24);
    const pages = await Promise.all(batch.map((slug) => loader.loadDocument('items', slug)));
    for (const page of pages) {
      if (page.kind !== 'items') throw Error('Expected recipe item');
      const item = page.document;
      const recipe = item.crafting;
      pending.delete(item.ref.slug!);
      const ingredients = recipe?.materials.map(({ counterpart, count }) => {
        if (!counterpart.key || !counterpart.slug) throw Error('Unresolved ingredient for ' + item.ref.name);
        if (!catalog[counterpart.key]) pending.add(counterpart.slug);
        return { key: counterpart.key, count };
      });
      const first = itemSourceLines(item)[0];
      catalog[item.ref.key] = {
        ref: item.ref, mapped: item.sourceSpotCount > 0, source: first ? summaryText(first) : undefined,
        vendors: item.soldBy.map((sale) => ({ seller: sale.counterpart, amount: sale.price.amount, currency: sale.price.currency, conditional: !!sale.requirements.length })),
        formula: recipe && ingredients?.length && recipe.product?.count && recipe.product.counterpart.key === item.ref.key ? {
          output: recipe.product.count, ingredients, skill: recipe.skill, station: recipe.station, level: recipe.ranks[0]?.requiredLevel,
          xp: recipe.ranks[0]?.baseExperience, teachers: recipe.taughtBy, known: recipe.learnedByDefault,
        } : undefined,
      };
    }
  }
  return { catalog };
}
