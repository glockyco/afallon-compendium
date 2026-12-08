# Design

## Context

The accepted catalog keeps scene and region source identities apart. Public references currently give the major templates qualified URLs on collision, and document ownership is already based on verified region selection.

## Goals / Non-Goals

Keep reviewed identity separate from name matching. Keep source records intact and reuse the accepted catalog without rerunning extraction.

## Decisions

- Record the pairs, stable URLs, and evidence in the build's reviewed publication presentation. Emit the public keys and URLs in the root so staging can generate permanent redirects and the site can resolve old tab addresses. Resolve scene endpoints to their region page without withholding either record. Use scene artwork and lore only where the region lacks those facts.
- Keep region placements authoritative. Index typed console spots by the verified region rather than a formatted hierarchy name. Preserve accepted tab addresses through a scoped mapping to the same zone documents.
- Share a pure place classifier across the home and Places loaders. Use list facts to select documents before opening them. Keep the table as the full reference, with a direct link to its existing Type facet.
- Parity can allow a reviewed source identity to leave the search graph only when the expected redirect and canonical replacement retain the relevant published facts.

## Risks / Trade-offs

- Named-area fallback on a legacy scene can contain rows outside the verified region. Check the differing baseline rows against their actual placement rather than copying all old matches into the zone.
- The qualified URL and the Afallon tab query were both public. Verify both independently, including direct map spots and the Heroic Tier links.
