## Why

Map results, category counts and search results wait for every map part, all declared geometry and the imagery manifests of the maps in view, about 3.3 MB of JSON. Only the map parts, about a third of the compressed startup data, are needed to list and count spots. On slow connections readers wait for movement lines and imagery indexes before they can use the results.

## What Changes

- Results, category counts, the total spot count and search over spots become available once every essential map part is loaded and validated.
- Geometry and the imagery manifests of the maps in view load after the map parts, and the canvas keeps its loading state until they are validated. Map-data readiness keeps its current requirements, so the canvas never shows a partial map.
- A geometry or imagery failure after the results appear leaves the results usable, stops the canvas loading indicator, and shows a retryable map-data error in the map area.
- Before the canvas reports a camera, results list every matching spot. Once the map is ready they narrow to the spots in view.

## Capabilities

### New Capabilities

### Modified Capabilities

- `interactive-map`: Results no longer wait for map-data readiness. They need only the essential map parts, and a later map-data failure leaves them usable.

## Impact

- `apps/site/src/lib/map-controller.ts`: staged map loading and snapshot.
- `apps/site/src/lib/MapExplorer.svelte` and `apps/site/src/lib/map/MapCanvasShell.svelte`: results pending state, renderer start, map-data error and retry in the map area.
- `apps/site/src/lib/map-data.test.ts`: controller tests for the staged readiness.
