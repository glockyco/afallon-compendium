# Tasks

## 1. Staged map loading

- [x] 1.1 Split `MapController.#loadMap` into a parts stage that publishes the publication and a readiness stage that adds imagery and geometry, starting all requests together. Verify with controller tests in `map-data.test.ts`: results-ready publication while geometry is gated, no markers implied by map status, geometry failure after parts keeps the publication and retries without refetching parts.
- [x] 1.2 In `MapExplorer.svelte`, start the renderer on map-data readiness, derive results pending from the publication, hide the canvas loading indicator on a map-data error and offer "Retry map data" in the inline error. Verify with `bun run check` and a browser check of a delayed geometry response.

## 2. Integration

- [x] 2.1 Measure a cold `/map/` load against a local production build at 5 Mbps and at 50 Mbps with a four-times CPU slowdown, and verify that results appear before map readiness without layout shift.
