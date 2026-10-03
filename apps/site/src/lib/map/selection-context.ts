import type { PlaceSpots, PublicPlacement, PublicationData, StaticDocument } from '@afallon/contracts/public';
import type { SearchIndexes } from '../map-search';
import { alternativeText, npcLevelText } from '../format';
import { markerFor, resolveMarker, type MarkerDefinition } from './marker-registry';
import { coincidentPlacements } from './render-data';
import type { WorldOffsetOverrides } from './world-layout';

export interface SelectionContext {
  selected: PublicPlacement;
  marker: MarkerDefinition | null;
  meta: string;
  placeName: string | null;
  mapName: string;
  spots: readonly PublicPlacement[];
  spotIndex: number;
  previous: PublicPlacement | null;
  next: PublicPlacement | null;
  members: readonly PublicPlacement[];
}

/** Flight-point labels name stops; the linked NPC provides the character's identity. */
export function spotTitle(placement: PublicPlacement, indexes: SearchIndexes): string {
  if (!placement.categories.includes('flightPoint')) return placement.label;
  for (const key of placement.entityKeys) {
    const entry = indexes.entriesByKey.get(key);
    if (entry?.ref.kind === 'npcs') return entry.ref.name;
  }
  return placement.label;
}

export function spotPlace(placement: PublicPlacement): string | null {
  const suffix = ' Flight Point';
  return placement.categories.includes('flightPoint') && placement.label.endsWith(suffix)
    ? placement.label.slice(0, -suffix.length) : null;
}

const MAP_MINOR_WORD = /^(a|an|and|at|by|for|from|in|of|on|or|the|to|with)$/;
const MAP_TITLE_WORDS = /\b[a-z]+/g;

/** Some published basemap labels are sentence case; keep short joining words lower in map titles. */
export function mapLabel(label: string): string {
  return label.replace(MAP_TITLE_WORDS, (word, offset: number) =>
    offset > 0 && MAP_MINOR_WORD.test(word) ? word : `${word[0]!.toUpperCase()}${word.slice(1)}`);
}

export function placementPreviewMeta(placement: PublicPlacement): string {
  return [
    ...placement.categories.map((category) => markerFor(category).label).filter((label) => label !== placement.label),
    placement.level ? `Level ${npcLevelText(placement.level)}` : '',
    placement.alternative ? alternativeText(placement.alternative.chance, placement.alternative.options) : '',
    placement.movement.some((movement) => movement.kind === 'patrol') ? 'Patrolling' : '',
    placement.movement.some((movement) => movement.kind === 'roaming') ? 'Roaming' : '',
  ].filter(Boolean).join(' · ');
}
/** Name a co-located map marker by its distinguishing fact, or by the kind of marker when its facts match. */
export function spotMemberLabel(member: PublicPlacement, members: readonly PublicPlacement[]): string {
  const sameName = members.filter((spot) => spot.label === member.label);
  if (sameName.length < 2) return member.label;
  const description = placementPreviewMeta(member);
  if (description && sameName.some((spot) => placementPreviewMeta(spot) !== description)) return `${member.label} · ${description}`;
  if (member.itemKeys.length && sameName.some((spot) => spot.itemKeys.length !== member.itemKeys.length)) return `${member.label} · ${member.itemKeys.length} possible items`;
  const kind = member.categories.includes('enemy') || member.categories.includes('boss') || member.categories.includes('neutral') ? 'Spawn Point' : 'Marker';
  return `${member.label} ${kind} ${sameName.indexOf(member) + 1} of ${sameName.length}`;
}


function placeAmongRows(rows: readonly { places: readonly PlaceSpots[] }[], placementId: string): string | null {
  for (const row of rows) {
    for (const place of row.places) if (place.placementIds.includes(placementId)) return place.label;
  }
  return null;
}

function publishedPlace(page: StaticDocument | null, placementId: string): string | null {
  if (!page) return null;
  if (page.kind === 'npcs' || page.kind === 'gatheringNodes' || page.kind === 'craftingStations') {
    return page.document.places.find((place) => place.placementIds.includes(placementId))?.label ?? null;
  }
  if (page.kind === 'items') {
    return placeAmongRows(page.document.gatheredFrom, placementId)
      ?? placeAmongRows(page.document.inContainers, placementId)
      ?? placeAmongRows(page.document.collectedFrom, placementId);
  }
  return null;
}

export function selectionContext(selected: PublicPlacement | null, data: PublicationData | null, indexes: SearchIndexes, offsets: WorldOffsetOverrides, page: StaticDocument | null = null): SelectionContext | null {
  if (!selected || !data) return null;
  const entityKey = selected.entityKeys.find((key) => indexes.placementsByEntryKey.get(key)?.some((placement) => placement.placementId === selected.placementId)) ?? null;
  const spots = entityKey ? indexes.placementsByEntryKey.get(entityKey) ?? [] : [selected];
  const index = spots.findIndex((spot) => spot.placementId === selected.placementId);
  const markerId = resolveMarker(selected);
  return {
    selected,
    marker: markerId ? markerFor(markerId) : null,
    meta: placementPreviewMeta(selected),
    mapName: data.maps.find((map) => map.mapSpaceId === selected.mapSpaceId)?.label ?? selected.mapSpaceId,
    placeName: publishedPlace(page, selected.placementId),
    spots,
    spotIndex: index,
    previous: index >= 0 && spots.length > 1 ? spots[(index - 1 + spots.length) % spots.length]! : null,
    next: index >= 0 && spots.length > 1 ? spots[(index + 1) % spots.length]! : null,
    members: coincidentPlacements(data.placements, selected, data, offsets),
  };
}
