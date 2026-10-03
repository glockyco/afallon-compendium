## Why
A selected map spot currently has no persistent player-facing context in production. The development-only inspector cannot serve readers, and its raw placement data must remain private to development. The map explorer also combines URL camera intent, filtering and selection presentation in one component, making the new panel difficult to change safely.

## What Changes
- Extract pure link/camera intent, result filtering and counting, and selection context into tested modules without changing existing map navigation behavior.
- Show a public selection panel with the selected spot's existing preview facts, place, other published spots for the same entity, exact-overlap members, and an Open Page link when published.
- Retain raw documents, coordinates and authoring inspection only in development builds. Keep map dimensions stable as selection opens or closes on desktop and phone; support keyboard focus and Escape return.
- Frame inbound item source, place, and node links around their published spots when no explicit view is provided. Make dense item-source highlight rings readable without obscuring nearby markers.
- Keep results independent of camera movements and provide a way to reveal additional spots beyond the initial list without rendering every spot at once.

## Capabilities
### Modified Capabilities
- `interactive-map`: Selection opens a public, accessible panel without camera movement or resizing.
- `static-publication`: The public selection panel uses published player-facing information while authoring details remain development-only.

## Impact
MapExplorer, its small map components and pure helpers, styling, unit tests and the two specification deltas. No publication schema or dynamic service changes.
