## Status after the map release

This proposal started before the current production interaction. The context and alternatives below describe the earlier design. Treat them as historical exploration. The shipped behavior in `440f46f7` and `1b433385` takes precedence for regression checks.

- Keep every enabled marker at its chosen size. Draw priority decides overlap. A reader can zoom to separate nearby markers.
- Inspecting a visible pin, opening and closing details or restoring history preserves the camera and canvas bounds. Explicit "Focus on map" moves the camera and keeps zoom. Arriving from a guide is a separate action with an exact destination.
- Keep the map controls consistent and return keyboard focus to the search field when opening filters. Leave saved stops and "Go to" out of the panel.
- [Browser checks](../../../apps/site/scripts/verify-map-interactions.mjs) cover overlap, touch hit areas, keyboard zoom, filters, sheet changes, history and focus. [Reader checks](../../../apps/site/scripts/verify-reference.mjs) cover guide arrival and returning to the guide.

No approval of an old mockup is implied. Remaining review includes repeated Next steps, small interiors, exact loot-source arrivals, search recovery and Firefox. Preserve the existing interaction while evaluating these individually.

## Context

See proposal.md for the motivation. The current implementation comes from `public-map-selection-panel`: a reserved right-hand column on desktop from 1100 px, a peek/half/full sheet on phones, framed cards for the answer, Other spots and At this spot, and a pinned page action. Its kind-specific answers (drops per kill, exact item-source chance per open, spawner odds at a skill level, flight routes, travel destinations), item-source scoping, entity tooltips, wraparound stepping and zoom -1 arrivals are sound and are reused unchanged by every model below. What is in question is where and how they are presented.

Evidence: `local/mood-board/map-interaction/notes.md` (observed Afallon flows, Ancient Kingdoms comparison, reference matrix with evidence levels), `index.html` (board) and `mockups/index.html` (24 Firefox captures: three models × Bandit, Novice Plate Chest source, Ore Vein, Skywarden × 1440 and 390). MapGenie and wiki.gg selection behaviour could not be observed (403 and a failed data load); the notes mark those cells unknown.

## Goals / Non-Goals

**Goals:**
- Pick one presentation model with the owner, record why, and build it so the selected marker and its answer read as one thing.
- Keep the map as the primary surface on desktop and phone.
- Meet the model-independent requirements in the spec delta.

**Non-Goals:**
- New published data. Any added in-map fact comes from fields already published.
- Changing marker grouping, marker size, zoom freedom or results-list stability (owner standing decisions).
- Marking spots as found or completion tracking.

## Decisions

### 1. The presentation model is chosen by the owner (open)

Not decided. Task 1.1 records the owner's choice and reasons here, replacing this paragraph. The candidates, with what the study found:

**A. Marker-anchored answer (research recommendation).** A compact card beside the selected marker: kind label, name, one short location line, a few chips (level, spawn chance, respawn), the kind's top answer (for example three drops with chance per kill), "More" for the rest, the stepper and the page action. The map takes the whole former third column.
- For: shortest eye path from marker to answer; map stays whole; closest to how game maps and the Ancient Kingdoms map behave; the card's weight is proportional to the marker.
- Against: needs side flipping near screen edges and collision handling with nearby markers; deep lists (a 41-item merchant, all flight routes) need a second state; the card moves with the marker, so the fixed-stepper requirement must hold inside the card (it does if the stepper sits at a fixed offset in the card and the camera does not move on step, or if stepping pans the camera so the marker stays put).
- Phone: a short bottom card (about 285 px in the mockups) with the marker kept above it.

**B. Low map dock.** A full-width horizontal dock along the bottom of the map: identity on the left, the answer in the middle, stepper and page action on the right.
- For: no left/right competition; wide rows suit side-by-side chances and routes; the dock is fixed, so the stepper never moves.
- Against: covers the lower map; long lists must expand deliberately; in the mockup the identity column wastes space.
- Phone: a short tray (about 300 px).

**C. On-demand inspector.** The current panel floats over the right side of the map instead of reserving width, and the filter rail collapses to icons while inspecting.
- For: least migration from the current code; room for Skywarden's routes and long lists.
- Against: keeps the perceptual separation between marker and facts that prompted this change; large empty areas in the mockup.
- Phone: a shorter sheet (up to about 41 % of the viewport).

A hybrid is allowed: for example A for the first answer, expanding into B or C for deep lists. The study suggests that hybrid if A is chosen.

### 2. Owner requests apply to every model

- Collapse or dismiss without losing the selection, with a small cue to restore it (spec: Selection presentation can be set aside).
- Fixed-position stepper with wraparound (spec: Spot navigation stays in place while stepping). In A the stepper is part of the card at a fixed offset; in B it is fixed in the dock; in C it sits directly under the title.
- Zoom -1 arrivals, already implemented by `public-map-selection-panel`.

### 3. Facts borrowed from Ancient Kingdoms

The Ancient Kingdoms map shows portrait, level, health, damage, respawn and drops on a creature selection, chest contents with key and respawn, and gathering tool and outputs. Afallon already publishes portrait, level, respawn, drops, and verified Health, Strength, Armor and Magic Armor at an encounter level. Health is a candidate for the creature answer; the encounter level shown must be the selected spot's level, not a page-wide range. Portal requirements and fares are not copied to travel points without matched published evidence.

### 4. Prototype before replacement

The chosen model is first built behind the current panel in the real map with real data, reviewed by the owner in Firefox and Chromium at 1440, 1100 and 390, and only then replaces the current panel.

## Risks / Trade-offs

- [Model A cards cover neighbouring markers] → flip sides and offset away from dense clusters; the card never covers the selected marker; nearby markers stay clickable around it.
- [Deep lists do not fit a compact presentation] → "More" expands in place to a bounded height with its own scroll, or opens the deep state of a hybrid; the page action is always present.
- [Stepping in a marker-anchored card moves the card] → step by panning so the selected marker keeps its screen position, or keep the card at a fixed screen spot; verified by the stepper-position requirement's measurement.
- [Zoom -1 shows small separate map instances as tiny tiles on phones] → open question below; decide with the owner before implementation.
- [Search and category filters disagree] → the study saw search return enemy spots while the Enemies category was unchecked. Label or reconcile this in the chosen model's search behaviour.

## Migration Plan

`public-map-selection-panel` is merged and archived first. The chosen model then replaces the current panel in one change: no setting or flag keeps both. Rollback is a revert of this change's commits.

## Open Questions

- Arrival scale for small separate map instances: on a phone, zoom -1 shows Abandoned Quarry as a tile about 155 px wide in empty canvas, while desktop arrives at about zoom 3.5. Should automatic arrivals fit a small instance map, or keep zoom -1 everywhere? Answer together with the model choice (task 1.1); it changes the arrival requirement.
