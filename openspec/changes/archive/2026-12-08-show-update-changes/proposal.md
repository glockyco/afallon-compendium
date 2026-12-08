## Why

Readers cannot see which published facts changed between Afallon builds. The update report serves operators, but the site needs a reader-facing comparison and a link to the matching Steam patch notes.

## What Changes

- Add a "What changed" page at `/updates/<build-id>` for each accepted build with a retained comparison. Show added, removed, and changed published pages and reader-facing facts. Keep a small archive of retained accepted-build pages.
- Compare reader-facing facts across verified catalogs and the records each build can publish. Exclude scan-only changes and anything the publication withholds. Separate unavailable historical data from actual game additions.
- Link to the verified Steam patch notes already bound to the accepted release. Do not treat the news text as game data.
- Include the comparison in the static candidate. Extend the existing update report and acceptance checks to verify the reader comparison without replacing operator reconciliation. Add the comparison link without changing the existing Patch Notes link or grouped navigation.
- Automatic deployment is out of scope.

## Capabilities

### New Capabilities

- `update-changes`: Published build comparisons, historical update pages, and matching patch-notes links.

### Modified Capabilities

- `game-update-workflow`: A new-build candidate includes and verifies its reader-facing comparison before selection. The comparison remains distinct from the operator's reconciliation report.

## Impact

- Publication contracts, publication generation, graph verification, and the site update route and links.
- Update report, acceptance, and artifact retention. The first comparison uses the retained 0.16.7 and 0.16.3 release evidence identified in the design. It does not need new runtime evidence.
