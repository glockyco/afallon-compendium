## Why

The Afallon place page groups the overworld as one place, so readers cannot compare its zones or follow area links to the right content. The scan counts region templates but does not publish them. Their string dictionary keys do not fit the canonical integer identity contract.

## What Changes

- Capture every region template with its string dictionary key, region type, parent major region, level range, lore, and guide artwork when available. Give each eligible region a stable public identity that does not use its runtime ID.
- Identify major regions from captured region types and verify how the game selects one before assigning overworld placements. Preserve the more specific area within the verified zone.
- Give the Afallon place page one URL-backed tab per published major zone through the existing shared tab set. Each tab shows the zone's level range, lore, areas, and published content.
- Link NPC and quest area labels to the selected zone tab when a verified zone exists. Keep the specific area and map spot.
- Keep eligible unmapped scene pages in Places and search. Disclose missing maps and distinguish a scene with published area content from one with no published content. Continue to withhold records covered by the reviewed publication policy.
- Keep the existing page structure for other place kinds. This change does not redesign their pages.

## Capabilities

### New Capabilities

- `overworld-zones`: Define zone selection, region coverage, tab content, and links from overworld locations.

### Modified Capabilities

- `entity-identity`: Give string-keyed region templates stable distinct identities and references.
- `detail-pages`: Present Afallon by major zone and label scene pages with no published map or content.

## Impact

- Scan: region templates in `packages/scan/src/probes/collectors/canonical.csx`, scene region observations in `world-sources.csx`, and region artwork in `artwork.csx`.
- Contracts and catalog: region identity, typed region facts, parent links, spatial region joins, placement zone selection, and queries in `packages/contracts/src` and `packages/catalog/src`.
- Publication and site: place documents, location references, area links, coverage, and the Afallon place page in `packages/publication/src` and `apps/site/src`.
- Evidence: build-matched region research, an owned scan for the changed region inputs, and a reviewed catalog and publication candidate through the existing acceptance workflow.
