/** Stable published place identity, including distinct areas sharing one map space. */
export function nodePlaceKey(place: { mapSpaceId: string; label: string }): string {
  return JSON.stringify([place.mapSpaceId, place.label]);
}
