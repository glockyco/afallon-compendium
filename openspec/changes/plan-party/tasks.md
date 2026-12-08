# Tasks

## 1. Foundation Integration Gate

- [ ] 1.1 Confirm `build-character-planner` / `character-planner` is implemented before Party UI work: several reader-named characters, one header-selected active character, isolated previews, Undo, captured character ID/revision edits and the complete party-field link/export validator. Verify with foundation contract tests and a browser switch between two characters without mutation; do not implement a second party store or codec.
- [ ] 1.2 Add party integration fixtures to the foundation's existing test conventions for per-character role/member/level fields, Duplicate, explicit preview save/replace with Undo, all-character export/import and invalid party fields. Verify round trips preserve all four members and entered levels, duplicate/over-capacity/unknown-field input is rejected, and opening a link performs no write.

## 2. Invitation Lifetime Research and Publication Correction

- 2.1 Invitation lifetime research moved to `correct-invitation-lifetime`. See `local/research-0-16-7/invite-lifetime/findings.md`.
- 2.2 The NPC and effect page correction moved to `correct-invitation-lifetime`. The Adventurers guide rule is registered separately with the other new rules.
- 2.3 The release audit, acceptance and deployment moved to the release workflow for `correct-invitation-lifetime`.

## 3. Finder Permission and Candidate Research Gates

- [ ] 3.1 Record the playable class/role permission matrix and verify UI parity (gate: inventory D07, read-only runtime observation, and E02, operator play).
- [ ] 3.2 Record unresolved candidate and reservation precedence, distinguishing ordinary Finder selection from manual invitations (gate: inventory B11, native analysis, and E02, operator play).
- [ ] 3.3 Verify tank gear admission and boundary fixtures before projecting a numeric check (gate: inventory B11, native analysis, and D08, read-only runtime observation). Do not substitute post-admission sync for admission.
- [ ] 3.4 Register the rules established by 3.1–3.3 and add captured/public operands with tests in `packages/contracts/src/raw/adventurer-evidence.test.ts` and `packages/publication/src/mechanics.test.ts`. Verify fixtures cover complete/duplicate/excess Finder roles, predicate boundaries and missing operands; record any still-unverified predicate explicitly in the research reports so no dependent check treats unknown as success.
- [ ] 3.5 Document verified rules and limitations in the Adventurers guide. Verify it separates the ordinary recruitment floor, gear and level sync, delayed fallback, and player queue rules. Record the provenance, checks, risks and rollback in `local/research-0-16-7/planner-finder-audit.json` before acceptance, and verify development and preview remain synchronized.

## 4. Companion Research Gate

- [ ] 4.1 Use the six Companion and four Quest Companion candidate identities in inventory A13. Verify actual selectable variants and record evidence before projection (gate: inventory E03, operator play). Cover at least one actor of each category and do not infer other variants from shared names.
- [ ] 4.2 Project only companions whose actual native variant, capacity cost and role are verified; retain unknown records as reference information without unsupported party selection. Add contract/publication tests for mixed grouped variants, shared four-place limits and excluded generic pets. Verify each selectable identity traces to evidence and no unknown role becomes Damage or quest-companion capacity is assumed from category alone.
- [ ] 4.3 Describe verified companion recruitment, gear access and controls on existing reference pages and the Adventurers guide. Record unresolved cases and write `local/research-0-16-7/planner-companions-audit.json` before official data acceptance. Verify only supported routes and controls are described and rollback preserves browser party selections.

## 5. Published Party Lookup

- [ ] 5.1 Add a typed, versioned party resource and root descriptor in `packages/contracts` with roster, reference links, starting levels, join times, lazy detail descriptors and verified Finder ranges, capacity, role targets and floor. In `packages/contracts/src/public/static.test.ts` and `schema-registry.test.ts`, verify rejection of unknown fields, invalid identities and levels, and mismatched build/catalog metadata.
- [ ] 5.2 Reuse the existing adventurer projection and accepted rules to project the lookup in `packages/publication`. Test 115 distinct roster identities, all five Finder destinations and floor operands, preferred-tree anchors and exclusion of category-only NPCs in `packages/publication/src/index-resources.test.ts`, `documents.test.ts` and `mechanics.test.ts`.
- [ ] 5.3 Expose lookup/detail descriptors through prerendered layout/page data and add descriptor-based access to the existing validated client publication loader, without search-index resolution. Extend `apps/site/src/lib/map-data.test.ts`; verify byte/hash/schema/build checks, cached resource reuse, corrupt/missing lookup failure and existing retry behavior keep reference content usable.
- [ ] 5.4 Document the new resource, its provenance and reproducible projection in the existing publication reference and operator workflow; update this change's `design.md` with actual lookup size. Verify a fresh publication produces the same lookup artifacts and the measurement includes descriptor-based lazy details rather than claiming the sizing experiment is a shipped resource.

## 6. Party Workspace and Member Details

- [ ] 6.1 Add the Party view to the foundation workspace with a separate player role card, four member places, places-used count and Undo-backed role/add/remove/replace/entered-level edits. Verify browser edits target only the captured active character, switching changes no build, and verified companions share the same capacity checks as roster members.
- [ ] 6.2 Implement slot-local picking with role, class, race, preferred tree, starting level and join-time filters, explicit commits and duplicate-identity prevention. Add party picker tests following `apps/site/src/lib` conventions; verify every filter and their combination, browsing without mutation, duplicate page-action parity, full-party replacement choice and keyboard/touch operation at desktop and phone widths.
- [ ] 6.3 Add lazy member details to the shared inspector, preserving page links/tree anchors and all published favoured-stat, armor/weapon, priority-ability and kit preferences. Verify detail fixtures for empty kits/priority lists do not imply no gear/abilities, labels separate starting/current level and hours of game play, and reference tooltips remain usable without losing the plan.
- [ ] 6.4 Add tests for per-character isolation, capacity, reversible edits and unresolved catalog identities; document party selection, companion limits, explicit level sources and local-only persistence in the planner's reader help. Verify each scenario in the corresponding party spec sections in a real browser, including contained cards, icon proportions and phone editing without overflow or focus loss.

## 7. Role Coverage and Evidence-Bounded Dungeon Checks

- [ ] 7.1 Implement player-inclusive raw role counts against Tank 1, Healer 1 and Damage 3 with visible deficits/excesses and unknown roles. Add evaluator tests for a complete composition, two tanks, two healers, four damage and missing roles. Verify the player counts once, excess is not clamped and no score or recommended replacement is produced.
- [ ] 7.2 Implement per-member ordinary recruitment floor checks (inventory A12). Test all five accepted destinations, equality and one below the floor, the clamp at 1, missing member or dungeon facts and a level above both the sync maximum and the old helper's +4 cap. Verify labelled starting-level fallback, no upper recruitment cutoff and separate sync and 20-second fallback explanations. Do not apply the floor to player queue eligibility.
- [ ] 7.3 Render role permission, presence, joining, reservations and undergeared-tank checks separately; consume researched rules only after group 3 and verified companion facts only after group 4. Add tests for known rule/unknown current input, authored-kit substitution rejection and partial check results. Verify unsupported checks remain Not Verified and missing numerical comparisons are Incomplete, never zero or an aggregate “Finder eligible” result.
- [ ] 7.4 Document the role counts, ordinary floor and their limits in Party and dungeon help, linking the published Adventurers rules. Verify each member, level source and floor is readable in a browser and passing checks make no outcome claim.

## 8. Reference-Page Actions and Complete Character Round Trips

- [ ] 8.1 Add post-mount “Add to (name)'s Party” on eligible adventurer pages, using existing page data and loading the party lookup only on invocation; preserve member context through setup if no character is active. Add handoff tests for full/duplicate parties and delayed requests. Verify no automatic replacement and no edit redirected to a newly active character while loading.
- [ ] 8.2 Add post-mount “Check (name)'s Party” on published Finder dungeon pages, passing the page's range/identity and checking the captured character without edits. Add action tests for no character, no members, lookup failure and active-character changes. Verify original character/party input remains unchanged and results continue to name their actual captured target.
- [ ] 8.3 Extend foundation link/export/import integration tests with complete party fixtures and previews; exercise save-transferred party data only after `show-save-progress` / `save-progress` supplies its verified handoff. Verify `/planner/#build=v1.<payload>` preserves all fields, loading writes no storage, failed/unsupported decoding is explained by the foundation, and missing-catalog members remain visible rather than remapped by name.
- [ ] 8.4 Document the two page actions, explicit preview-save choices and absence of recommendations in reader help; add the planner entry and concise workflow to README's existing “What it offers” section. Verify links return to the correct character/party and the documented steps work in a real browser without depending on full-search loading.
- [ ] 8.5 Run cold-browser network and navigation checks for ordinary reference visits, action invocation, Party view, lazy details and character switch during loading. Verify pages remain prerendered, context starts after mount, ordinary visits fetch no party data for context, actions fetch no full search index, lookup errors preserve page usability and round trips preserve focus; record actual exercised evidence in this change's implementation report.
