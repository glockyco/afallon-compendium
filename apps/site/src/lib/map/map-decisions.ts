import { matcher } from '../discovery';
import type { PublicPlacement, PublicationData } from '@afallon/contracts/public';
import type { SearchIndexes } from '../map-search';
import { getCategoryCounts } from '../map-search';
import type { MapState, MapView } from '../map-state';
import { readMapUrl, repairMapUrl } from '../map-state';
import type { MarkerId } from './marker-registry';
import { arrivalView, entityResults, linkedPlacements } from './map-navigation';
import type { WorldOffsetOverrides } from './world-layout';

export function restoredLink(url: URL): { url: URL; state: MapState; repaired: boolean } {
  const repairedUrl = repairMapUrl(new URL(url));
  return { url: repairedUrl, state: readMapUrl(repairedUrl.search), repaired: repairedUrl.search !== url.search };
}

export function boundsView(bounds: PublicationData['world']['bounds'], width: number, height: number): { target: [number, number, number]; zoom: number } {
  const x = (bounds.min.x + bounds.max.x) / 2;
  const y = (bounds.min.y + bounds.max.y) / 2;
  const scale = Math.min(width / Math.max(bounds.max.x - bounds.min.x, 1), height / Math.max(bounds.max.y - bounds.min.y, 1));
  return { target: [x, y, 0], zoom: Math.log2(scale * 0.9) };
}

export function inboundCameraView(link: MapState, indexes: SearchIndexes, data: PublicationData, offsets: WorldOffsetOverrides, width: number, height: number, filters: { sourceIds?: ReadonlySet<string> | null; placeIds?: ReadonlySet<string> | null; nodeIds?: ReadonlySet<string> | null } = {}): MapView | null {
  return arrivalView(data, linkedPlacements(link, indexes, filters), offsets, width, height);
}

export interface MapResultsOptions {
  placements: readonly PublicPlacement[];
  indexes: SearchIndexes;
  categories: readonly MarkerId[];
  entityKey: string | null;
  itemKey: string | null;
  itemPlacementIds: ReadonlySet<string>;
  itemSource: string | null;
  sourcePlacementIds: ReadonlySet<string> | null;
  nodeSelected: boolean;
  nodePlacementIds: ReadonlySet<string>;
  nodePlace: string | null;
  nodePlaceIds: ReadonlySet<string> | null;
  variantPlacementIds: ReadonlySet<string> | null;
  searchLoaded: boolean;
  searchNeedle: string;
}
export function deriveMapResults(options: MapResultsOptions) {
  const { placements, indexes, categories, entityKey, itemKey, itemPlacementIds, itemSource, sourcePlacementIds, nodeSelected, nodePlacementIds, nodePlace, nodePlaceIds, variantPlacementIds, searchLoaded, searchNeedle } = options;
  const match = matcher(searchNeedle);
  const queryPlacementIds = new Set(searchNeedle ? indexes.searchEntries.filter(({ text }) => Number.isFinite(match(text))).flatMap(({ entry }) => indexes.placementsByEntryKey.get(entry.ref.key)?.map((placement) => placement.placementId) ?? []) : []);
  const candidates = entityResults(placements.filter((placement) =>
    (!variantPlacementIds || variantPlacementIds.has(placement.placementId))
    && (!itemKey || (searchLoaded && !indexes.entriesByKey.has(itemKey)) || itemPlacementIds.has(placement.placementId))
    && (!itemSource || sourcePlacementIds?.has(placement.placementId))
    && (!nodeSelected || nodePlacementIds.has(placement.placementId))
    && (!nodePlace || nodePlaceIds?.has(placement.placementId))
    && (!searchNeedle || Number.isFinite(match(indexes.placementSearchText.get(placement.placementId) ?? '', false)) || queryPlacementIds.has(placement.placementId))
  ), entityKey, indexes);
  const matching = searchNeedle || entityKey || (itemKey && indexes.entriesByKey.has(itemKey)) ? candidates
    : candidates.filter((placement) => categories.length === 0 || categories.some((category) => placement.categories.includes(category)));
  return { matching, results: matching, categoryCounts: getCategoryCounts(candidates) };
}
