## 1. Verify comparison evidence

- [ ] 1.1 Verify the retained 0.16.7 and 0.16.3 catalog and publication inputs identified in the design. Query positive examples in each catalog before declaring a kind or fact unsupported. Record which fact shapes can be compared and which need a coverage gap. Treat raw canonical overlap as a control, not a reader-facing result.
- [ ] 1.2 Inspect `item_sources`, the typed authored relations, and reader source rows. Use a known merchant offer in both catalogs to separate authored participants and values from scan identity. Verify representative relations before defining their comparable fields. Mark any unproved field not comparable.
- [ ] 1.3 Verify the registered 0.16.7 news item against the report, publish plan, and root release. Confirm how the candidate will prove exact version and app identity from that object. Do not add a separate Steam search.

## 2. Catalog comparison

- [ ] 2.1 Add a reader comparison projector that validates both sealed catalog inputs and projects only comparable published facts. Use stable authored identities and the current page-grouping rules. Verify a focused test detects a changed quest reward with old and new labels and does not classify an unsupported older fact as added.
- [ ] 2.2 Compare grouped page membership and public page coverage. Resolve current page links from the candidate search index. Verify focused tests for an NPC split or merge, a removed page without a dead link, and a record with no reachable published page.
- [ ] 2.3 Exclude placement positions, placement and source identities, provenance, capture paths, timestamps, and image hashes. Verify a coordinate-only rescan yields no game change and a genuine merchant addition yields a changed item.
- [ ] 2.4 Apply the verified publication cohort and both sides' exclusions. Verify that a withheld seed and dependent are not named or counted, a previously visible record withheld by the candidate does not become a removal, and an item with both released and withheld merchants shows no withheld seller or false source change. Apply the serving publication's withholding to retained comparisons too.

## 3. Publication contracts and workflow

- [ ] 3.1 Add a typed update resource, a root index of retained build references, and a publish-plan input for verified comparison catalog and publication identities. Verify duplicate build IDs and mismatched input identities fail.
- [ ] 3.2 Use the existing registered release-notes object and root release metadata. Require the exact complete version title and app `2597810` for a comparison. Verify that a similar title, a different app, or a missing item cannot supply the comparison's link.
- [ ] 3.3 Publish the current comparison and carry forward only verified accepted comparisons. Check that the retained resources use the serving root's identity and visibility, an unaccepted candidate is excluded, and a same-build publication creates no same-build diff.
- [ ] 3.4 Extend graph verification to follow update resources, enforce resource budgets, and validate identities and all page links. Check that a missing resource, wrong catalog, or unpublished link fails validation.
- [ ] 3.5 Bind the comparison resource and its two input releases to the operator report and acceptance. Keep declaration evidence and installation identities separate from comparison inputs, and preserve retention of the verified inputs and readability of retained v2 reports. Verify failure leaves the selected catalog, publication, and stage unchanged.

## 4. Reader page

- [ ] 4.1 Add `/updates/<build-id>` and a retained-update index using staged publication resources. Show version, compared build, comparison coverage, grouped page and fact changes, and a clear no-change state. Verify in the browser that a removed page has a readable name without a broken link and that fact labels contain no record IDs.
- [ ] 4.2 Link What changed from the hub or footer without changing grouped navigation. Verify in the browser that the current comparison uses the same Steam article as the existing Patch Notes links.
- [ ] 4.3 Review the current and retained update pages at 1440 px and 390 px. Verify the page has no sideways scroll, long fact values remain readable, external notes links are safe, and prior pages load without browser SQLite or Steam requests.

## 5. Candidate and acceptance

- [ ] 5.1 Backfill against the retained release inputs from task 1.1 without rescanning or rebuilding an unchanged catalog. Check the comparison against catalog and publication evidence, including known visible changes, a no-change fact, unsupported facts, and withheld records.
- [ ] 5.2 Publish with the selected 0.16.7 catalog and stage against the selected publication. Run graph and parity checks and review the affected routes at 1440 px and 390 px. Verify the 0.16.3 comparison is still distinct from the same-build update report's installation identities.
- [ ] 5.3 Record the comparison and browser check in the update report and use the [existing acceptance workflow](../../../.agent/skills/game-update/SKILL.md#7-accept-and-deploy). Verify the accepted descriptor selects the new publication with its catalog and retains the replaced publication for rollback. Do not deploy.
