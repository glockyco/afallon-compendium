import type { EntityRef, PublicSearchEntry } from '@afallon/contracts/public';
import type { MapDataLoader } from '../map-data';
import { namedEntities, TEXT_ENTITIES } from '../text-links';

/** The references of the names in these texts. A name without its page stops the build. */
export async function textRefs(texts: readonly string[], entries: readonly PublicSearchEntry[], loader: Pick<MapDataLoader, 'loadDocument'>): Promise<Record<string, EntityRef>> {
  const named = new Set(texts.flatMap((text) => [...namedEntities(text)]));
  const rows = TEXT_ENTITIES.filter((row) => row.terms.some((term) => named.has(term)));
  const refs = await Promise.all(rows.map(async ({ kind, slug, tree, terms }) => {
    const entry = entries.find((row) => row.ref.kind === kind && row.ref.slug === slug && row.document);
    if (!entry) throw new Error(`Our text links to ${kind}/${slug}, which has no page.`);
    let ref = entry.ref;
    if (tree) {
      const page = await loader.loadDocument('classes', slug);
      const anchor = page.kind === 'classes' ? page.document.trees.find((row) => row.name === tree)?.anchor : undefined;
      if (!anchor) throw new Error(`Our text links to the talent tree ${tree}, which ${slug} does not have.`);
      ref = { ...ref, name: tree, variant: anchor };
    }
    return terms.map((term) => [term, ref] as const);
  }));
  return Object.fromEntries(refs.flat());
}
