import type { PlaceSpace, PublicPlacement, PublicationData } from '@afallon/contracts/public';
import type { MapState, MapView } from '../map-state';
import type { SearchIndexes } from '../map-search';
import { effectiveMapDelta, type WorldOffsetOverrides } from './world-layout';

export function linkedPlacements(
  link: Pick<MapViewLink, 'selectedPlacementId' | 'entityKey' | 'view'> & Partial<Pick<MapState, 'itemKey' | 'itemSource' | 'nodePlace'>>,
  indexes: SearchIndexes,
  filters: { sourceIds?: ReadonlySet<string> | null; nodeIds?: ReadonlySet<string> | null } = {},
): readonly PublicPlacement[] {
  if (link.view) return [];
  if (link.selectedPlacementId) {
    const placement = indexes.placementsById.get(link.selectedPlacementId);
    return placement ? [placement] : [];
  }
  const key = link.itemKey ?? link.entityKey;
  const spots = key ? indexes.placementsByEntryKey.get(key) ?? [] : [];
  if ((link.itemSource && !filters.sourceIds) || (link.nodePlace && !filters.nodeIds)) return [];
  const ids = link.itemSource ? filters.sourceIds : link.nodePlace ? filters.nodeIds : null;
  return ids ? spots.filter((placement) => ids.has(placement.placementId)) : spots;
}

type MapViewLink = { selectedPlacementId: string | null; entityKey: string | null; view: MapView | null };

export function entityResults(
  placements: PublicPlacement[],
  entityKey: string | null,
  indexes: SearchIndexes,
): PublicPlacement[] {
  if (!entityKey) return placements;
  const ids = new Set((indexes.placementsByEntryKey.get(entityKey) ?? []).map((placement) => placement.placementId));
  return placements.filter((placement) => ids.has(placement.placementId));
}

export function framePlacements(
  data: PublicationData,
  placements: readonly PublicPlacement[],
  offsets: WorldOffsetOverrides,
  width: number,
  height: number,
): MapView | null {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  const mapSpaceIds = new Set<string>();
  for (const placement of placements) {
    mapSpaceIds.add(placement.mapSpaceId);
    const delta = effectiveMapDelta(data, placement.mapSpaceId, offsets);
    const x = placement.position[0] + delta.worldX, y = placement.position[1] + delta.worldY;
    minX = Math.min(minX, x); maxX = Math.max(maxX, x);
    minY = Math.min(minY, y); maxY = Math.max(maxY, y);
  }
  if (minX === Infinity) return null;
  const padding = 25;
  const scale = Math.min(Math.max(width, 1) / Math.max(maxX - minX + padding * 2, 1), Math.max(height, 1) / Math.max(maxY - minY + padding * 2, 1));
  const detailedZoomBySpace = new Map<string, number>();
  for (const layer of data.tileLayers) {
    if (!mapSpaceIds.has(layer.mapSpaceId)) continue;
    detailedZoomBySpace.set(layer.mapSpaceId, Math.max(detailedZoomBySpace.get(layer.mapSpaceId) ?? -Infinity, layer.maxZoom));
  }
  let imageryZoom = Infinity;
  for (const mapSpaceId of mapSpaceIds) imageryZoom = Math.min(imageryZoom, detailedZoomBySpace.get(mapSpaceId) ?? Infinity);
  return { target: [(minX + maxX) / 2, (minY + maxY) / 2, 0], zoom: Math.min(Math.log2(scale * 0.9), imageryZoom) };
}

/** The map of the overworld. Every other map is a cave, a dungeon or a building. */
export const SURFACE_MAP = 'world-surface';
// How close the map moves to a spot on its own. A reader sees the surroundings and can zoom in from there.
const ARRIVAL_ZOOM = -1;

export function boundsView(bounds: PublicationData['world']['bounds'], width: number, height: number): { target: [number, number, number]; zoom: number } {
  const x = (bounds.min.x + bounds.max.x) / 2;
  const y = (bounds.min.y + bounds.max.y) / 2;
  const scale = Math.min(width / Math.max(bounds.max.x - bounds.min.x, 1), height / Math.max(bounds.max.y - bounds.min.y, 1));
  return { target: [x, y, 0], zoom: Math.log2(scale * 0.9) };
}

/** A whole map in view. */
export function mapView(data: PublicationData, mapSpaceId: string, offsets: WorldOffsetOverrides, width: number, height: number): ReturnType<typeof boundsView> | null {
  const map = data.maps.find((candidate) => candidate.mapSpaceId === mapSpaceId);
  if (!map) return null;
  const delta = effectiveMapDelta(data, mapSpaceId, offsets);
  return boundsView({
    min: { x: map.bounds.min.x + delta.worldX, y: map.bounds.min.y + delta.worldY },
    max: { x: map.bounds.max.x + delta.worldX, y: map.bounds.max.y + delta.worldY },
  }, width, height);
}

/** A small map as a whole, when that is closer than the arrival zoom. At the arrival zoom it would be a tile in an empty view. */
export function smallMapView(data: PublicationData, mapSpaceId: string, offsets: WorldOffsetOverrides, width: number, height: number): MapView | null {
  const whole = mapSpaceId === SURFACE_MAP ? null : mapView(data, mapSpaceId, offsets, width, height);
  return whole && whole.zoom > ARRIVAL_ZOOM ? whole : null;
}

/** A place on its own map shows that map. A place in the overworld shows its spots, or its outline when it has none. */
export function placeView(data: PublicationData, space: PlaceSpace, spots: readonly PublicPlacement[], offsets: WorldOffsetOverrides, width: number, height: number): MapView | null {
  const whole = () => mapView(data, space.mapSpaceId, offsets, width, height);
  const far = (view: MapView | null) => view && { ...view, zoom: Math.min(view.zoom, ARRIVAL_ZOOM) };
  if (space.mapSpaceId !== SURFACE_MAP) return smallMapView(data, space.mapSpaceId, offsets, width, height) ?? far(whole());
  if (spots.length) return arrivalView(data, spots, offsets, width, height);
  const outline = data.regions.filter((region) => space.regionIds.includes(region.id)).flatMap((region) => region.polygon);
  if (!outline.length) return far(whole());
  const delta = effectiveMapDelta(data, space.mapSpaceId, offsets);
  const xs = outline.map(([x]) => x + delta.worldX), ys = outline.map(([, y]) => y + delta.worldY);
  return far(boundsView({ min: { x: Math.min(...xs), y: Math.min(...ys) }, max: { x: Math.max(...xs), y: Math.max(...ys) } }, width, height));
}

export function arrivalView(
  data: PublicationData,
  placements: readonly PublicPlacement[],
  offsets: WorldOffsetOverrides,
  width: number,
  height: number,
): MapView | null {
  const fitted = framePlacements(data, placements, offsets, width, height);
  if (!fitted) return null;
  const [mapSpaceId, ...others] = new Set(placements.map((placement) => placement.mapSpaceId));
  return (others.length ? null : smallMapView(data, mapSpaceId!, offsets, width, height)) ?? { ...fitted, zoom: Math.min(fitted.zoom, ARRIVAL_ZOOM) };
}
