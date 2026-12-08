## 1. Verify comparison evidence

- [x] 1.1 Verify the retained 0.16.7 and 0.16.3 catalog and publication inputs identified in the design. Query positive examples in each catalog before declaring a kind or fact unsupported. Record which fact shapes can be compared and which need a coverage gap. Treat raw canonical overlap as a control, not a reader-facing result.
  - Evidence: The selected descriptor's rollback chain binds `835d1b20` and `71ccdd12` to the catalog objects in the design. Their root search indexes both have 1,195 items, 429 NPCs, and 177 quests. Their exclusion resources are v2 and v1 respectively. Both catalogs have Peasant Chest's Haste and Armor stats and positive progression rows, including Assassin's Quick Strike reference. The typed item facts have no weight column.
- [x] 1.2 Inspect `item_sources`, the typed authored relations, and reader source rows. Use a known merchant offer in both catalogs to separate authored participants and values from scan identity. Verify representative relations before defining their comparable fields. Mark any unproved field not comparable.
  - Evidence: Novice Plate Boots' `soldBy` has Rickard at 60 Gold Coin in both releases. `merchant_bindings` and `merchant_stock` supply the authored NPC, item, currency and cost. `item_sources` records the same offer as `11:0:1` with different provenance paths. Both catalogs and quest pages name 100 Gold Coin and one Adventurer's Supply Pack for The Bonebind Ritual. Both recipe tables name two Luminous Shrooms and one Potion of Speed for its recipe. Compare these named facts, not binding slots, placement IDs, or source conditions without a verified common meaning.
- [x] 1.3 Verify the registered 0.16.7 news item against the report, publish plan, and root release. Confirm how the candidate will prove exact version and app identity from that object. Do not add a separate Steam search.
  - Evidence: Both reports name registration `227d1124-6897-4b48-9049-087e607df978`. Its `input` is `098b7ca5`, the 27,700 byte object in the follow-up publish plan. Its title is `Afallon 0.16.7`, app is `2597810`, and GID is `1850460852998840`. Both 0.16.7 roots use the derived store article rather than the item's feed URL. Check exact title and app on the object before deriving that article.

## 2. Catalog comparison

- [x] 2.1 Project typed reader facts from shared catalog selectors on both sides. Compare ability rank mechanics and applied outcomes, separate effect damage type from category, and compare class growth per stat. Compare authored ability prose once and disclose that generated tooltip text and unsupported behavior are not compared. Test known empty values separately from unavailable capture.
  - Evidence: `update-comparison.test.ts` checks exact cast time, an added linked application, damage type, damage category, and unchanged generated wording. The backfill includes linked Health growth, the authored Resurrect prose, and the generated-text coverage gap.
- [x] 2.2 Match grouped members and participants by stable authored keys, including equal-name replacements and ambiguous repeated entries. Preserve splits and merges, ignore cosmetic version regrouping, and resolve participant and page links only from the serving publication.
  - Evidence: Projector tests verify the NPC split, two merchants with the same name, a renamed participant, duplicate offers in a different order, and a removed reward with no serving page. The backfill does not report Summon Skeleton's cosmetic regroup.
- [x] 2.3 Compare authored source entries and typed prices without scan identities. Test coordinate-only rescan and a price edit for the same merchant and currency. Keep item Sell price separate from offers.
  - Evidence: The merchant test ignores a coordinate and source ID edit, then pairs the old and new prices under the same merchant and currency. The backfill keeps Rickard's offer unchanged and reports Bottle of Rum's Sell price separately.
- [x] 2.4 Apply compared and serving exclusions before matching and computing coverage. Verify that withheld sources, nested requirements, currencies, effect outcomes and identifying prose do not disclose the withheld record or cause false changes, including in retained comparisons.
  - Evidence: The projector covers compared-side and serving-only exclusions, a withheld currency, an offer whose requirement names a withheld quest, an effect outcome whose rank refers to a withheld stat, and authored prose that names a serving-only withheld record. The retained publication test removes a previously visible record and keeps the remaining typed change.

## 3. Publication contracts and workflow

- [x] 3.1 Replace the unpublished update fact contract with typed scalar and keyed entry deltas, stable fields and coverage gaps. Preserve the root index and verified comparison bindings without a legacy decoder.
  - Evidence: The typed resource validates against `compendium.static-update.v1` and uses the same indexed release identities. The backfill's resource is 17,707 bytes.
- [x] 3.2 Use the existing registered release-notes object and root release metadata. Require the exact complete version title and app `2597810` for a comparison. Verify that a similar title, a different app, or a missing item cannot supply the comparison's link.
  - Evidence: `release.test.ts` checks that the exact item works and that a longer version, wrong app, or absent item fails. Acceptance binds the registered object to the publish plan and root release.
- [x] 3.3 Regenerate retained accepted comparisons with typed values, serving identity and visibility. Verify that same-build republication retains the prior distinct-build comparison and unaccepted candidates do not enter the index.
  - Evidence: `application.test.ts` retains the typed description edit after each republication, checks the serving identity and exclusions, and excludes the unaccepted comparison.
- [x] 3.4 Verify all update resources, build and catalog bindings, byte budgets, coherent transitions and nested serving links in the publication graph. Reject dangling references and duplicate change identities.
  - Evidence: The graph test rejects a missing update, wrong catalog, oversized resource, duplicate entry ID, incoherent entry transition, bogus anchor, and dangling price currency. The private root and its 3,155 reachable JSON resources passed semantic verification.
- [x] 3.5 Bind the comparison resource and its two input releases to the operator report and acceptance. Keep declaration evidence and installation identities separate from comparison inputs, and preserve retention of the verified inputs and readability of retained v2 reports. Verify failure leaves the selected catalog, publication, and stage unchanged.
  - Evidence: The acceptance tests verify that missing and misbound comparisons leave the descriptor, selection, and stage untouched. A valid v3 report selects the matching publication and retains both inputs. The existing v2 report and rollback tests pass.

## 4. Reader page

- [x] 4.1 Render typed named changes and only affected list entries with shared detail page links, price, effect, scaling and formatting components. Preserve readable unlinked names and the no-change state.
  - Evidence: The current preview shows only the new Exposing Mark application and linked Health stat, the changed scaling terms, and both prices through the shared renderers. The retained fixtures show an unlinked removal and the no-change message.
- [x] 4.2 Link What changed from the hub or footer without changing grouped navigation. Verify in the browser that the current comparison uses the same Steam article as the existing Patch Notes links.
  - Evidence: The hub links `/updates/27015156/`. The hub, footer and current comparison all linked Steam article `1850460852998840` for app `2597810`.
- [x] 4.3 Review current and retained pages at 1440 px and 390 px, checking long values, horizontal overflow, links and static-only requests. Save screenshots of the current comparison.
  - Evidence: Both viewports fit the current comparison and retained fixtures. The long value wraps, the effect link navigates, and neither Steam nor SQLite is loaded. Screenshots are `local/research-0-16-7/update-changes/typed-1440.png` and `typed-390.png`. The isolated preview server was stopped.

## 5. Candidate and acceptance

- [x] 5.1 Rebuild the private comparison using the retained release inputs without rescanning or rebuilding an unchanged catalog. Audit all 22 earlier entries against the approved reader results and verify unchanged, unsupported and withheld controls.
  - Evidence: `local/research-0-16-7/update-changes/typed-audit.md` records all 22 expected results as met. The resource lists 17 changed pages and compares 2,998 pages across 15 kinds. The unchanged offer, unsupported weight, and withholding controls passed.
- [ ] 5.2 Publish with the selected 0.16.7 catalog and stage against the selected publication. Run graph and parity checks and review the affected routes at 1440 px and 390 px. Verify the 0.16.3 comparison is still distinct from the same-build update report's installation identities.
- [ ] 5.3 Record the comparison and browser check in the update report and use the [existing acceptance workflow](../../../.agent/skills/game-update/SKILL.md#7-accept-and-deploy). Verify the accepted descriptor selects the new publication with its catalog and retains the replaced publication for rollback. Do not deploy.
