## Why

The public selection panel from `public-map-selection-panel` answers the right questions, but using it feels off. At 1440 px the filter rail (about 260 px), the map with its results (about 790 px) and the selection panel (about 390 px) compete for attention, and the eye travels from the selected marker across the map to a column of stacked cards that outweighs the marker itself. On a phone, search and Enter select a spot while the 320 px controls rail stays open over the map and the sheet, a full-height sheet hides where Next took the reader, and an exact chest source can arrive as a small tile surrounded by empty canvas. Stepping through spots also moves the stepper whenever the content above it changes height. The research behind this change is in `local/mood-board/map-interaction/` (notes, reference matrix, and three mocked-up models built on real Afallon data).

## What Changes

- Choose how a map selection is presented, from three candidate models, with the owner's review of the mood board and mockups as the first task. The choice is part of this change's work and is not pre-decided here:
  - **A. Marker-anchored answer** (the research recommendation): a compact card beside the selected marker holding identity, one kind-specific answer and the page action, with deeper lists behind a single expansion; the map keeps its full width. Phones use a short card that keeps the marker visible.
  - **B. Low map dock**: a full-width map with a horizontal information dock along the bottom on desktop and a short tray on phones.
  - **C. On-demand inspector**: a richer panel floating over the right side of the map instead of taking width, with the filter rail collapsing to icons while inspecting; phones use a shorter sheet.
- Keep the owner's requests that apply whatever the model:
  - the selection presentation can be collapsed or dismissed without losing the selected spot;
  - the spot stepper sits in one fixed position, so its buttons never move while stepping, and Previous and Next wrap between the ends;
  - arrivals from Show on Map stop at zoom -1 or a wider fit for several spots.
- Fix interaction defects found in the study that every model must avoid: the phone controls rail staying open after search selects a spot, a search with no results leaving the previous answer beside "0 results", a place selection with an empty body (for example Barrowdeep), and a phone arrival that shows a small map instance as a tiny tile.
- Consider the facts the Ancient Kingdoms map shows on selection (portrait, health, damage, respawn, drops, linked sources) and add the ones Afallon already publishes, without inventing travel or portal facts that lack matched evidence.
- Prototype the chosen model in the real map with real data for owner review before it replaces the current panel.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `interactive-map`: adds model-independent selection requirements (stepper position, collapse without losing the selection, place answers, phone search hand-off, empty search results, phone arrival scale). The layout requirement for the chosen model is added to this change's delta once the owner has picked one (task 1.3).

## Impact

- Depends on `public-map-selection-panel` (branch `map-panel`, unmerged), which supplies the kind-specific answers, item-source scoping, travel destinations, entity tooltips, wraparound stepping and zoom -1 arrivals reused here. That change is applied and archived before this one.
- Site code: `apps/site/src/lib/map/` selection components, map shell layout, phone sheet, map controls rail, map search, and camera framing in `map-navigation.ts` and `map-decisions.ts`. No publication or data contract change is expected; any new in-map fact must come from fields already published.
- Owner standing decisions remain: no grouping of nearby markers, markers at one position stay individually selectable, free zoom, the results list does not pop in and out, all markers stay the same size.
