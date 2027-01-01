/** Stable published place identity, including distinct areas sharing one map space. */
export function nodePlaceKey(place: { mapSpaceId: string; label: string }): string {
  return JSON.stringify([place.mapSpaceId, place.label]);
}

/** One quest objective by its index, in all of its places or in one of them: `0` or `0:["cave","Abandoned Mine"]`. */
export function objectivePlaceKey(index: number, place?: { mapSpaceId: string; label: string }): string {
  return place ? `${index}:${nodePlaceKey(place)}` : String(index);
}
