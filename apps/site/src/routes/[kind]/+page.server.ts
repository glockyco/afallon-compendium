import { error } from '@sveltejs/kit';
import type { EntryGenerator, PageServerLoad } from './$types';
import { listPageEntries } from '$lib/server/page-entries';
import { loadCharacterLevelCap } from '$lib/server/character-level-cap';
import { serverMapLoader } from '$lib/server/publication';
import { categoryLabel, isPublicPageKind, placeCoverageNotes } from '@afallon/contracts/public';
import { formatNumber } from '$lib/format';
import { placeOnMap } from '$lib/map-links';
import { placeDestination } from '$lib/place-destinations';
import type { ProgressionEntry } from '$lib/progression-overview';

export const entries: EntryGenerator = listPageEntries;

export const load: PageServerLoad = async ({ params }) => {
  const loader = serverMapLoader();
  const registry = await loader.loadRegistry();
  const kind = registry.find((entry) => entry.list && entry.route === params.kind);
  if (!kind || (!isPublicPageKind(kind.kind) && kind.kind !== 'recipes')) error(404, 'This compendium section is unavailable.');
  const list = await loader.loadList(kind.kind);
  const placeWorld = kind.kind === 'places' ? list.rows.find((row) => placeDestination(row.ref.key, String(row.values.placeType)) === 'world')?.ref : undefined;
  const places: ProgressionEntry[] = kind.kind === 'places'
    ? (await Promise.all(list.rows.flatMap((row) => {
      const category = placeDestination(row.ref.key, String(row.values.placeType));
      if (!row.ref.slug || category === 'world' || category === 'area') return [];
      return [loader.loadDocument('places', row.ref.slug)];
    }))).flatMap((page) => {
      if (page.kind !== 'places') return [];
      const place = page.document;
      const bosses = place.bosses.length;
      return [{
        ref: place.ref, group: categoryLabel(place.facts.placeType),
        range: place.facts.levelRange ?? null,
        ...(place.challengeStoneStart ? { unrangedGroup: 'Challenge Stones' } : {}),
        detail: place.challengeStoneStart ? `Costs ${formatNumber(place.challengeStoneStart.count)} ${place.challengeStoneStart.heart.name}` : bosses > 0 ? `${formatNumber(bosses)} ${bosses === 1 ? 'Boss' : 'Bosses'}` : undefined,
        artwork: place.art.artworkSmall ?? place.art.artwork ?? null,
        coverage: placeCoverageNotes(place),
        ...(place.space ? { mapHref: placeOnMap(place.ref.key, place.variantOf ? 'all' : undefined) } : {}),
      }];
    })
    : [];
  const levelCap = kind.kind === 'places' ? await loadCharacterLevelCap(loader, registry) : undefined;
  return { kind, list, places, placeWorld, levelCap };
};
