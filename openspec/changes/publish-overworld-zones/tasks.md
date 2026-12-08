## 1. Capture and verify region evidence

- [x] 1.1 Resolve the build-matched declarations, targets, and probe inputs for template identity and game zone selection before launch. Use the 27015156 Ghidra project and native-analysis procedure. Prepare controls for overlap, vertical boundaries, active state, minor ownership, ties, and fallback.
  - Evidence: The build 27015156 `RegionTemplate`, `RegionManager` and `GameDatabase` declarations match the bounded `Mechanics27015156` outputs in `local/research-0-16-7/native/`. `region-sample-positions.json` supplies the Afallon overlap, parent, inactive, edge, height and fallback controls. The exact-size tie control is conditional on eligible live instances and is documented beside the plan.
- [x] 1.2 Extend the canonical region collector and raw contract for dictionary keys, types, declared major parents, guide facts, and provenance. Use the same key in `world-sources.csx` and `artwork.csx`, including icons. Verify counts, unique keys, and duplicate-name handling without relying on runtime ID -1.
  - Evidence: Raw contract, catalog decoder and SQLite fixtures check reconciled null and non-null entry counts, unique and escaped keys, duplicate display names, both keyed artwork roles and exact instance bindings. Task 1.3 verifies the running game's inventory and joins.
- [ ] 1.3 In the shared owned 27015156 research session, collect the template inventory, keys, types, parents, instance bindings, and active-state and position samples. Run the changed canonical artwork target and required spatial scan targets with clean cleanup receipts. Reuse valid unchanged evidence. Check instance and artwork joins against the captured templates and record unresolved or ambiguous references. Do not infer the major set from scene or area names.
- [ ] 1.4 Before implementing zone assignment, verify `RegionManager.Resolve`, `Outranks`, and the `Region` containment and active-instance paths against the build hash, bounded Ghidra output, assembly, and the sampled positions. Record major and minor eligibility, boundary and tie behavior, and fallback as verified or unresolved. Keep attribution gated wherever those results do not support it.

## 2. Catalog identities and zone assignment

- [ ] 2.1 Extend normalized region identities and database constraints for string source keys, preserving numeric identities for other kinds. Verify two templates with the same runtime ID stay distinct and duplicate or missing source keys fail visibly.
- [ ] 2.2 Decode region type, captured parent key, guide facts, artwork, and scene ownership. Bind geometry instances through captured keys. Verify unresolved references produce coverage issues instead of name-based matches.
- [ ] 2.3 Implement only verified Afallon zone selection. Store its evidence, the minor area, and the map spot separately. Use the controls from task 1.4 for nested and overlapping zones, ties, boundaries, and a placement without a verified major zone. Compare with native and runtime samples.
- [ ] 2.4 Build a catalog candidate retaining the selected follow-up's Combat rules and compare it with the 0.16.7 baseline identified in the design. Separate unrelated scan differences from region identities, guide facts, artwork, geometry and zone attribution. Count Afallon spots without a verified zone without discarding them.

## 3. Public place and location data

- [ ] 3.1 Publish each eligible region as a distinct place using the existing exclusions and unreleased-content projection. Verify that duplicate names stay distinct, repeated instances share one template page, eligible regions with no geometry stay reachable, and no withheld region is named or counted. Measure the largest document against the existing budget.
- [ ] 3.2 Project Afallon's major-zone tabs from the captured keys. Include published level range, lore, owned areas, and only the content assigned to that zone. Verify overlapping geometry does not duplicate a placement and the existing Places to Enter section stays available.
- [ ] 3.3 Add structured zone references beside specific area labels and map spots in NPC and quest location data. Cover givers, turn-ins, starts, objectives, and world quest zones. Verify a focused projection where a quest crosses two zones and each location points to its own tab. Preserve the map link for an unknown-zone location.
- [ ] 3.4 Preserve the three currently published unmapped scenes in Places and search. Check their current lore, level ranges, named-area content, and `placeWithoutMap` coverage. Verify that the remaining catalog-only controls do not bypass their reviewed exclusion or withholding.

## 4. Site presentation and browser checks

- [ ] 4.1 Render Afallon zones with the existing URL-backed `TabSet` and section navigation. Verify direct `?tab=<zone-slug>` links restore selection and readers see no raw keys or enum words.
- [ ] 4.2 Link verified NPC and quest areas to their major zone tab. Keep the separate spot link on `/map/`. Verify a minor area's label stays visible, two quest locations open different zone tabs, and a spot without a verified zone stays usable.
- [ ] 4.3 Disclose missing maps and genuinely missing published content in Places and on scene pages. Check that the three named lore scenes have no map action but retain their published creatures and quests. Keep the existing detail structure for other place kinds.

## 5. Publication and acceptance

- [ ] 5.1 Publish from the reviewed catalog and stage against the selected 0.16.7 follow-up publication. Check graph references, visibility, coverage, map and placement parity, and the reviewed catalog comparison.
- [ ] 5.2 Check the staged site at 1440 px and 390 px. Open Afallon tabs, direct tab links, a region page, NPC and quest area links, and an unmapped scene page. Verify keyboard tab selection, section navigation, and no horizontal overflow.
- [ ] 5.3 Run focused checks for the changed contract, catalog, publication, and site paths, and `openspec validate publish-overworld-zones --strict`. Record the reviewed comparison and browser checks in the update report and use the [existing acceptance workflow](../../../.agent/skills/game-update/SKILL.md#7-accept-and-deploy). Verify the accepted descriptor and rollback. Do not deploy.
