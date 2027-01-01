import type { PlacementRef } from '@afallon/contracts/public';
import { nodePlaceKey } from '../node-place-key';

/** One place of a quest's start, target or turn-in. */
export interface QuestPlace {
  label: string;
  href?: string;
  mapHref: string;
  spots: number;
  /** The quest starts in this place too, so a reader who just took it has the shortest way. */
  start: boolean;
}

interface PlaceOptions {
  href: (spot: PlacementRef) => string | undefined;
  mapHref: (place: { mapSpaceId: string; label: string }, spots: readonly PlacementRef[]) => string;
  starts?: ReadonlySet<string>;
}

/** The places of some spots, each once: the place where the quest starts first, then those with the most spots. */
export function questPlaces(placements: readonly PlacementRef[], { href: pageHref, mapHref, starts }: PlaceOptions): QuestPlace[] {
  const groups = new Map<string, Map<string, PlacementRef>>();
  for (const placement of placements) {
    const key = nodePlaceKey(placement);
    const spots = groups.get(key) ?? new Map<string, PlacementRef>();
    groups.set(key, spots.set(placement.placementId, placement));
  }
  return [...groups.values()].map((group) => {
    const spots = [...group.values()], first = spots[0]!;
    const href = pageHref(first);
    return { label: first.label, ...(href ? { href } : {}), mapHref: mapHref(first, spots), spots: spots.length, start: starts?.has(first.label) ?? false };
  }).sort((left, right) => Number(right.start) - Number(left.start) || right.spots - left.spots || left.label.localeCompare(right.label));
}
