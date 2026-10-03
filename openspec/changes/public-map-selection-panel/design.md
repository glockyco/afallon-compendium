## Context

`MapExplorer.svelte` owns URL restoration, camera framing, result filtering, and selection. `MapCanvasShell` renders the selected spot's hover preview, while `MapDevelopmentDetails` contains a separate inspector limited to development. The renderer maintains its own live camera, so changes to canvas dimensions after initial layout can move markers under the pointer even when map state has not changed.

## Goals / Non-Goals

**Goals:** Keep camera and selection behavior unchanged while extracting testable decisions. Show only player-facing published facts in the public panel. Keep selected spots visible and controls keyboard-accessible on desktop and phone.

**Non-Goals:** Do not cluster nearby markers, change free zoom, fetch additional game evidence, or expand the detail page's facts into the map panel.

## Decisions

- Extract initial link framing and URL repair, filter/count derivation, and selection context into pure modules. Keep imperative browser navigation, focus and the renderer lifecycle in `MapExplorer`.
- On desktop at widths from 1100 px, reserve a right-hand column from initial layout, even without a selection. The column shows a concise prompt when empty. The canvas never changes dimensions when the panel opens or closes. Below that breakpoint, overlay a short bottom sheet entirely over the results area, not the canvas. Keep the selected title and facts fixed above a separately scrolling body so navigation cannot scroll facts behind the title.
- Resolve other entity spots via the published search placement index, falling back to the selected placement's published entity keys. Use publication order as the stable previous/next order, and use the published exact-world-position group for group choices. No invented count or coordinate is displayed.
- Keep preview facts as one shared player-facing derivation for preview and panel. Hide the selected preview while the panel displays it, retaining hover preview for other markers. The panel's accessible heading receives focus after keyboard activation. Escape closes and restores the origin, falling back to the results toggle or search if the origin is detached.
- Frame inbound item spots from search indexes and narrow by published source-row placement IDs after the selected item document loads. An item-only link names the item and the count of its matching published sources in a compact sheet that leaves the first result accessible. Once a source is selected, show its spot facts alongside the retained item context. Place and node links likewise use their published placement IDs; retain a map-space fallback for a place with no individual spots and preserve explicit URL camera precedence.
- Render dense highlight outlines without accumulating translucent fill over terrain or marker icons.
- Keep result membership tied to filters and search, not the continuously changing viewport. Render only the first 200 matches initially and let readers reveal successive batches; reset this limit on filter changes so navigation stays responsive without removing keyboard access to later matches.
- Show lazy search feedback beside the fixed-height search input. The results header keeps its normal height instead of adding a separate loading paragraph while search parts arrive.
- Render one shared public panel for production and development. Keep the existing development inspector content as an expandable development-only section within the same panel; never ship raw JSON or coordinates to the reader surface.

## Risks / Trade-offs

The reserved desktop column reduces available map width, but avoids remounting the WebGL canvas and guarantees no camera jump. On phones a selected-spot sheet covers part of the results band, while the shorter item-only sheet leaves a result accessible for choosing the first source. The reader retains the full canvas above either sheet.
