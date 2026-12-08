# Tasks

## 1. Review and normalize the captured contributions

- [x] 1.1 Admit the focused support evidence and reconcile the three offered race records with the Dwarf Health positive control. Verify absent, unavailable, empty, legacy, inline custom and template inputs, and record which authored operands are supported by the current provider evidence.
- [x] 1.2 Normalize race stat identity, mode, amount, growth and source provenance. Verify the catalog distinguishes unavailable and empty data, preserves unknown template choice, and does not invent growth for legacy rows.

## 2. Publish and display race stats

- [x] 2.1 Calculate class and race contributions from the selected custom list only. Use the result for class, race and stat pages and the update comparison. Advance the race and stat document schemas. Test legacy exclusion, template selection, mixed units, zero sums, unresolved links, absent and partial race evidence.
- [x] 2.2 Show the Stats table after Playing this race using the class table's conventions. Verify no-section, incomplete and populated cases, all stat links, keyboard navigation and a 390 px viewport without horizontal overflow.
- [x] 2.3 Run focused catalog, contract, publication and site checks and `openspec validate publish-race-stats --strict`. Review the affected pages from the pilot inputs and the retained accepted build in an isolated site preview. Do not stage into the running developer server or deploy.

## Evidence

- [Session 1 B07, C01 and D05](../../../local/research-0-16-7/session-1/results.md) establish the custom-only rule and the 6, 8 and 4 captured rows for Dwarf, Human and Orc.
- [Normalized pilot race facts](../../../local/research-0-16-7/stat-sources/pilot-race-progression.json) join the pilot support rows to the candidate's race and stat identities. [Provider graph check](../../../local/research-0-16-7/stat-sources/pilot-publication-gate.log) verifies those facts in the candidate's publication inputs.
- [Accepted class values before and after](../../../local/research-0-16-7/stat-sources/class-stats-old-vs-new.json) show that only Druid changes. [Focused checks](../../../local/research-0-16-7/stat-sources/checks.log) and [site check](../../../local/research-0-16-7/stat-sources/site-check.log) passed.
- [Browser review](../../../local/research-0-16-7/stat-sources/browser-review.log) exercised the affected resources on port 5287 against a private copy of the accepted publication. The race documents used the admitted pilot support data. The review also tested the accepted catalog without race capture and the partial and empty cases. The temporary server was stopped. Neither the accepted publication nor the developer staging directory was changed.
