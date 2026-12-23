import type { DeckProps } from "@deck.gl/core";

// deck.gl delays a single click until its double-click window expires. Keep double-click
// zoom, but report the first click immediately so selection can update without that wait.
export const MIN_VIEW_ZOOM = -6;
export const MAX_VIEW_ZOOM = 4;

export const MAP_EVENT_RECOGNIZER_OPTIONS = {
  // Let Deck distinguish pans and multi-touch gestures. It measures press
  // duration on the main thread, which can stall during GPU readback.
  // Check duration using the actual browser input timestamps below.
  click: {interval: 1, time: Infinity},
} satisfies NonNullable<DeckProps["eventRecognizerOptions"]>;

export function isMapTap(start: number | null, end: number): boolean {
  return start !== null && end >= start && end - start < 250;
}
