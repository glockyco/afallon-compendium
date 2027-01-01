import type { EntityRef } from '@afallon/contracts/public';
import { serverMapLoader } from './publication';

// The Auction Market settings of the game name what adventurers trade. `planning-evidence.md` says how to read them again.
/** Food and potions that adventurers keep with them. */
const CONSUMABLES = [56, 54, 81, 83, 177, 217, 218, 231, 280, 284];
/** What adventurers craft. They buy the materials. */
const CRAFTED = [56, 54, 81, 83, 93, 177, 217, 218, 231, 272, 280, 284, 959, 1064];

export interface AuctionGoods { consumables: EntityRef[]; materials: { material: EntityRef; products: EntityRef[] }[] }

export async function loadAuctionGoods(): Promise<AuctionGoods> {
  const loader = serverMapLoader();
  const slugs = new Map((await loader.loadList('items')).rows.map(({ ref }) => [ref.key, ref.slug]));
  const item = async (id: number) => {
    const slug = slugs.get(`items:${id}`);
    if (!slug) throw new Error(`Adventurers trade item ${id}, which has no page.`);
    const page = await loader.loadDocument('items', slug);
    if (page.kind !== 'items') throw new Error(`Expected an item at ${slug}.`);
    return page.document;
  };
  const byName = (a: EntityRef, b: EntityRef) => a.name.localeCompare(b.name);
  const materials = new Map<string, { material: EntityRef; products: EntityRef[] }>();
  for (const product of await Promise.all(CRAFTED.map(item))) {
    if (!product.crafting?.materials.length) throw new Error(`Adventurers craft ${product.ref.name}, which has no recipe.`);
    for (const { counterpart } of product.crafting.materials) {
      if (counterpart.key === null) throw new Error(`A material of ${product.ref.name} has no page.`);
      const row = materials.get(counterpart.key) ?? { material: counterpart, products: [] };
      row.products.push(product.ref);
      materials.set(counterpart.key, row);
    }
  }
  return {
    consumables: (await Promise.all(CONSUMABLES.map(item))).map(({ ref }) => ref).sort(byName),
    materials: [...materials.values()].sort((a, b) => byName(a.material, b.material)),
  };
}
