import type { EntityRef, PublicPlacement, PublicRegion, PublicationData } from '@afallon/contracts/public';
import type { SearchIndexes } from '../map-search';
import { mapLabel } from './selection-context';

export interface TravelDestinationContext {
  mapSpaceId: string;
  mapName: string;
  position: readonly [number, number];
  placeName: string | null;
  placeRef: EntityRef | null;
  placementId: string | null;
}

function contains(region: PublicRegion, [x, y]: readonly [number, number]): boolean {
  const polygon = region.polygon;
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, yi] = polygon[i]!;
    const [xj, yj] = polygon[j]!;
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function area(region: PublicRegion): number {
  let doubled = 0;
  for (let i = 0, j = region.polygon.length - 1; i < region.polygon.length; j = i++) {
    const from = region.polygon[j]!, to = region.polygon[i]!;
    doubled += from[0] * to[1] - to[0] * from[1];
  }
  return Math.abs(doubled);
}

/** A destination position is already in published world coordinates, as are map placements and regions. */
export function resolveTravelDestination(selected: PublicPlacement, data: PublicationData, indexes: SearchIndexes): TravelDestinationContext | null {
  const destination = selected.travel?.destination;
  if (destination?.status !== 'resolved' || !destination.mapSpaceId || !destination.position) return null;
  const mapSpaceId = destination.mapSpaceId;
  const position = destination.position;
  const map = data.maps.find((candidate) => candidate.mapSpaceId === mapSpaceId);
  const mapName = mapLabel(map?.label ?? mapSpaceId.replace(/[-_]+/g, ' '));

  let place: PublicRegion | null = null;
  let placeArea = Infinity;
  for (const region of data.regions) {
    if (region.mapSpaceId !== mapSpaceId || !contains(region, position)) continue;
    const size = area(region);
    if (size < placeArea) { place = region; placeArea = size; }
  }
  // A map without an outline of its own can still have a page with the same name.
  const name = place?.name ?? mapName;
  const named = [...indexes.entriesByKey.values()].filter((entry) => entry.ref.kind === 'places' && entry.ref.name === name);
  const placeRef: EntityRef | null = named.length === 1 ? named[0]!.ref : null;

  const explicit = destination.placementId ? indexes.placementsById.get(destination.placementId) : null;
  let nearest = explicit?.mapSpaceId === mapSpaceId ? explicit : null;
  if (!nearest && place) {
    let bestDistance = Infinity;
    for (const placement of data.placements) {
      if (placement.mapSpaceId !== mapSpaceId || placement.placementId === selected.placementId || !contains(place, placement.position)
        || !placement.categories.some((category) => category === 'travelPoint' || category === 'dungeonEntrance')) continue;
      const distance = (placement.position[0] - position[0]) ** 2 + (placement.position[1] - position[1]) ** 2;
      if (distance < bestDistance) { nearest = placement; bestDistance = distance; }
    }
  }
  return { mapSpaceId, mapName, position, placeName: place?.name ?? placeRef?.name ?? null, placeRef, placementId: nearest?.placementId ?? null };
}
