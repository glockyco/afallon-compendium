## Context

`MapController.#loadMap` awaits the root, every map part with the imagery of the initial visible spaces, and all declared geometry in one step, then publishes the composed publication and marks map data loaded. `MapExplorer` treats the publication as the signal for both results and renderer startup. See proposal.md for why results should not wait.

## Goals / Non-Goals

**Goals:** results and counts from validated map parts alone. Unchanged canvas readiness. No additional requests.

**Non-Goals:** changing the publication format, request priorities, or which imagery loads at startup.

## Decisions

- **Parts first, then imagery and geometry.** The controller loads and validates the map parts, publishes a publication without imagery or geometry and leaves map data `loading`. It then loads imagery and geometry, composes the full publication, resolves the default layers and marks map data `loaded`. Starting all requests together was measured first: the parts then share bandwidth with the larger imagery and geometry and finish near the end, so results gained nothing.
- **Renderer starts on map-data readiness, not on the publication.** The publication now exists before imagery and geometry, so `MapExplorer` starts the renderer when map data is `loaded`. Results pending depends on the publication instead of map-data status.
- **Map-data errors with a publication show in the map area.** The canvas hides its loading indicator when map data failed, and the inline error offers "Retry map data". Retry reruns the load, and the loader reuses its validated part requests.

Alternative considered: a separate `results` request state in the snapshot. The publication's presence already says that parts are validated, so a second state would duplicate it.

## Risks / Trade-offs

- [Results switch from every matching spot to the spots in view once the camera exists] → With the default whole-world view both lists are equal. With a saved view the list narrows once, at the same moment the map appears.
- [The imagery and geometry requests start one round trip later, so the canvas becomes ready later] → Measured cold loads with a four-times CPU slowdown: results 1.2 s sooner and map ready 0.5 s later at 5 Mbps, results 0.3 s sooner and map ready 0.2 s later at 50 Mbps. Results and the largest paint matter more than the canvas, which still shows its loading state.
