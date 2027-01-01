import { questGuide } from './guide-refs';
import { textRefs } from './text-refs';
import { CHALLENGE_GOALS } from '../challenge-goals';
import { stationPage } from '../station-places';
import { stationAreas } from './station-areas';
import { directShops } from './shops';
import { walkthrough, questPlacePages, questRoutes } from './walkthrough';
import { loadTailoring } from './tailoring';
import { error, redirect } from '@sveltejs/kit';
import { serverMapLoader } from './publication';
import { pageTitle } from './page-title';
import { isEntityRef, isPublicPageKind, type PublicGearSet, type StaticDocument } from '@afallon/contracts/public';
import { heroicItemOption, sortHeroicItemOptions, type ItemPickerOption } from '../detail/item-picker-options';
import { setSources, type SetSources } from '../detail/item-sources';
import { TEXT_ENTITIES } from '../text-links';
import { PET_ABILITIES } from '../pet-abilities';
import { lootAtLevel, type LevelLoot } from '../detail/level-loot';

type InlineItem = Extract<StaticDocument, { kind: 'items' }>['document'];

/** Resolve the item whose sources also explain how a currency can be obtained. */
export async function loadGuideInlineItem(
  page: StaticDocument,
  loader: Pick<ReturnType<typeof serverMapLoader>, 'loadPageForRef'>,
): Promise<InlineItem | undefined> {
  const ref = page.kind === 'currencies' ? page.document.item
    : page.kind === 'mechanics' && page.document.topic === 'corruption' ? page.document.tryIt.defaultItem : undefined;
  if (!ref || !isEntityRef(ref) || !ref.slug) return undefined;
  const item = await loader.loadPageForRef(ref);
  if (item.kind !== 'items' || item.document.ref.key !== ref.key) {
    throw new Error(`Inline item ${ref.key} does not resolve to its published item page.`);
  }
  return item.document;
}

/** What World Loot and cloth give at a creature page's lowest level, from the Loot guide, when the page shows them. */
async function loadLevelLoot(page: StaticDocument, loader: Pick<ReturnType<typeof serverMapLoader>, 'loadDocument'>): Promise<LevelLoot | undefined> {
  if (page.kind !== 'npcs' || !page.document.sharedDrops.length || !page.document.facts.level) return undefined;
  const guide = await loader.loadDocument('mechanics', 'loot');
  if (guide.kind !== 'mechanics' || guide.document.topic !== 'loot') throw new Error('The Loot guide does not resolve to its published page.');
  return lootAtLevel(guide.document, page.document.facts.level.min);
}

async function loadPieceSources(set: PublicGearSet, loader: Pick<ReturnType<typeof serverMapLoader>, 'loadPageForRef'>): Promise<SetSources> {
  const pieces = await Promise.all(set.pieces.flatMap(({ item }) => isEntityRef(item) && item.slug ? [loader.loadPageForRef(item)] : []));
  return setSources(pieces.flatMap((piece) => piece.kind === 'items' ? [piece.document] : []));
}

/** The data of one entity page. `kindRoute` is the first segment of its address. */
export async function loadEntityPage(kindRoute: string, slug: string, url: URL) {
  const loader = serverMapLoader();
  const [registry, indexes] = await Promise.all([loader.loadRegistry(), loader.loadIndexes()]);
  const kind = registry.find((entry) => entry.pages && entry.route === kindRoute);
  if (!kind || !isPublicPageKind(kind.kind)) error(404, 'This compendium section is unavailable.');
  const entry = indexes.entries.find((candidate) => candidate.ref.kind === kind.kind && candidate.ref.slug === slug && candidate.document);
  if (!entry?.document) {
    const merge = kind.kind === 'places' ? (await loader.loadRoot()).placeMerges?.find((row) => row.previousRegionSlug === slug) : undefined;
    if (merge) {
      const parent = url.pathname.endsWith('/') ? '../' : './';
      const destination = new URL(`${parent}${merge.canonicalSlug}/${url.search}`, url);
      redirect(301, destination.pathname + destination.search);
    }
    error(404, 'This compendium page is unavailable.');
  }
  const source = await loader.loadDocument(kind.kind, slug);
  const page = source.kind === 'craftingStations' ? stationPage(source, await stationAreas(loader)) : source;
  const [inlineItem, titleData, levelLoot] = await Promise.all([loadGuideInlineItem(page, loader), pageTitle(page, registry, indexes, loader), loadLevelLoot(page, loader)]);
  const heroicItems = page.kind === 'mechanics' && page.document.topic === 'heroic-tier'
    ? await (async () => {
      const rows = (await loader.loadList('items')).rows.filter((row) =>
        row.facets.itemType?.some((type) => type === 'ARMOR' || type === 'WEAPON' || type === 'Trinket') && row.ref.slug);
      const choices = [];
      for (let start = 0; start < rows.length; start += 48) {
        const batch = await Promise.all(rows.slice(start, start + 48).map((row) => loader.loadDocument('items', row.ref.slug!)));
        for (const item of batch) {
          if (item.kind !== 'items') continue;
          const option = heroicItemOption(item.document);
          if (option) choices.push(option);
        }
      }
      return sortHeroicItemOptions(choices);
    })()
    : undefined;
  const corruptionGuide = page.kind === 'mechanics' && page.document.topic === 'corruption' ? page.document : undefined;
  const corruptionItems = corruptionGuide
    ? await (async () => {
      const byKey = new Map<string, ItemPickerOption>();
      for (const group of corruptionGuide.tryIt.groups) {
        const documents = await Promise.all(group.items.map((entry) => loader.loadPageForRef(entry.item)));
        for (const document of documents) {
          if (document.kind !== 'items') continue;
          const existing = byKey.get(document.document.ref.key);
          if (existing) {
            if (existing.slot !== group.place.name) existing.slot = 'Multiple dungeons';
          } else byKey.set(document.document.ref.key, {
            ref: document.document.ref, slot: group.place.name, rarity: document.document.facts.rarity,
          });
        }
      }
      return [...byKey.values()].sort((a, b) => a.slot.localeCompare(b.slot, 'en') || a.ref.name.localeCompare(b.ref.name, 'en'));
    })()
    : undefined;
  const zones = page.kind === 'places' && page.document.zones ? await Promise.all(page.document.zones.map(async ({ place, label }) => {
    const merge = (await loader.loadRoot()).placeMerges?.find((row) => row.regionKey === place.key);
    const zone = await loader.loadPageForRef(place);
    if (zone.kind !== 'places' || zone.document.ref.key !== place.key) throw new Error(`Zone ${place.key} does not resolve to its published place page.`);
    return { label, document: zone.document, previousTab: merge?.previousRegionSlug };
  })) : undefined;
  const tailoring = page.kind === 'skills' && page.document.ref.slug === 'tailoring'
    ? await loadTailoring(page.document, loader) : undefined;
  const supplement = page.kind === 'skills' && !tailoring ? { starter: await walkthrough(page.document, loader, await stationAreas(loader)) }
    : page.kind === 'items' && page.document.soldBy.length ? { shops: await directShops(page.document.soldBy, loader) }
    : page.kind === 'quests' ? { guideRefs: questGuide(indexes.entries, slug), nearby: await questRoutes(page.document, loader), placePages: questPlacePages(page.document, indexes.entries) }
    : page.kind === 'gearSets' ? { pieceSources: await loadPieceSources(page.document, loader) } : {};
  // Our own sentences on the page. A page component writes some of them itself, so a guide gets every name.
  const texts = page.kind === 'mechanics' ? TEXT_ENTITIES.flatMap((row) => row.terms)
    : page.kind === 'effects' ? page.document.explainedBy.map((row) => row.rule.phrase)
    : page.kind === 'places' ? [CHALLENGE_GOALS[slug]?.text ?? '']
    : page.kind === 'abilities' ? [PET_ABILITIES[page.document.ref.key] ?? '']
    : 'starter' in supplement && supplement.starter ? [supplement.starter.summary, ...supplement.starter.steps.map((step) => step.text)]
    : tailoring ? ['Linen Cloth, Bolt of Linen, Tailoring, Magic Armor, Intellect'] : [];
  return { kind, page, ...supplement, textRefs: await textRefs(texts, indexes.entries, loader), tailoring, zones, inlineItem, heroicItems, corruptionItems, levelLoot, documentPath: entry.document.path, ...titleData };
}
