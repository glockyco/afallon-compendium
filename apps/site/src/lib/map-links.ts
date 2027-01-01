import { base } from '$app/paths';
import type { PlacementRef } from '@afallon/contracts/public';
import { nodePlaceKey, objectivePlaceKey } from './node-place-key';

// Pages open the map with one selection. The map reads these parameters in `readMapUrl`.
function mapHref(parameters: Record<string, string>): string {
  return `${base}/map/?${new URLSearchParams(parameters).toString()}`;
}

/** Every spot of an NPC or a property. */
export const entityOnMap = (key: string) => mapHref({ entity: key });

/** Every published spot of a gathering node, including categories hidden by default. */
export const nodeOnMap = (key: string) => mapHref({ entity: key, categories: 'all' });
/** Every spot of a gathering node or a crafting station in one published place, including distinct areas on the same map. */
export const entityPlaceOnMap = (key: string, place: { mapSpaceId: string; label: string }) =>
  mapHref({ entity: key, 'node-place': nodePlaceKey(place), categories: 'all' });

/** Every spot where a quest objective can be done, in all of its places or in one of them. */
export const questObjectiveOnMap = (questKey: string, index: number, place?: { mapSpaceId: string; label: string }) =>
  mapHref({ entity: questKey, 'node-place': objectivePlaceKey(index, place) });

/**
 * Every resource, container, and object that gives an item. The item filters the map to its sources, and most sources
 * are in categories that the map hides by default, so the link shows all categories.
 */
export const itemOnMap = (key: string) => mapHref({ item: key, categories: 'all' });

/** All published spots of one item source, distinguished even when source labels repeat. Several rows can hold one source. */
export const itemSourceOnMap = (key: string, relation: 'gatheredFrom' | 'inContainers' | 'collectedFrom', ...indices: number[]) =>
  mapHref({ item: key, 'item-source': `${relation}:${indices.join('.')}`, categories: 'all' });

/** The area of a place, optionally with only one category of markers. */
export const placeOnMap = (key: string, category?: string) => mapHref(category ? { place: key, categories: category } : { place: key });

/** One spot. */
export const spotOnMap = (placementId: string) => mapHref({ selected: placementId });

/** The page of a place. */
export const placePage = (slug: string) => `${base}/places/${slug}/`;

/** The page that a spot is named after: its zone tab, or the page of its place. `pages` holds the slugs by name. */
export function spotPlacePage(spot: PlacementRef, pages: Readonly<Record<string, string>>): string | undefined {
  const slug = pages[spot.label], zone = zoneTabHref(spot.zone);
  return slug && spot.zone?.tab.name !== spot.label ? placePage(slug) : zone;
}

/** The major zone tab, separate from the spot on the map. */
export function zoneTabHref(zone: PlacementRef['zone']): string | undefined {
  if (!zone?.host.slug || !zone.tab.slug) return undefined;
  return `${base}/places/${zone.host.slug}/?tab=${encodeURIComponent(zone.tab.slug)}`;
}
