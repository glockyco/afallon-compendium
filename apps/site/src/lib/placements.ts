import type { PlacementRef } from '@afallon/contracts/public';

/**
 * Several placements can share one area label. A location list shows each label once and keeps one map link
 * for each placement, in first-seen order.
 */
export function groupPlacementsByLabel(placements: readonly PlacementRef[]): [string, PlacementRef[]][] {
  const groups = new Map<string, { label: string; spots: Map<string, PlacementRef> }>();
  for (const placement of placements) {
    const key = JSON.stringify([placement.mapSpaceId, placement.label, placement.zone?.tab.key, placement.area?.key, placement.zone === null]);
    let group = groups.get(key);
    if (!group) groups.set(key, group = { label: placement.label, spots: new Map() });
    group.spots.set(placement.placementId, placement);
  }
  return [...groups.values()].map(({ label, spots }) => [label, [...spots.values()]]);
}
