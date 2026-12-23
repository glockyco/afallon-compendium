## 1. Decide the model

- [ ] 1.1 Owner reviews `local/mood-board/map-interaction/index.html` and `mockups/index.html` and picks model A, B, C or a hybrid, and answers the small-instance arrival question; verify by the decision and its reasons being recorded in design.md Decision 1 and Open Questions.
- [ ] 1.2 Write the chosen model's interaction contract in design.md (open, close, collapse, step, deep lists, desktop and phone geometry, keyboard and focus); verify by owner sign-off on the written contract.
- [ ] 1.3 Add the chosen model's layout requirement to `specs/interactive-map/spec.md` as a MODIFIED copy of "Production selections keep the map full width" (from the archived `public-map-selection-panel` version, all scenarios carried, layout scenarios rewritten) and the arrival-scale decision; verify with `openspec validate rethink-map-selection-interaction --strict`.

## 2. Prototype

- [ ] 2.1 Build the chosen model in the real map with real publication data for Bandit, Novice Plate Chest's exact source, Ore Vein, Skywarden, Barrowdeep and a Cave travel point; verify by Firefox and Chromium captures at 1440, 1100 and 390.
- [ ] 2.2 Owner reviews the prototype in the browser; verify by recorded approval or a list of changes, applied and re-reviewed.

## 3. Model-independent requirements

- [ ] 3.1 Fixed-position stepper with wraparound and no stepper for a single spot; verify by measuring button positions across ten Bandit steps (0 px change) in both browsers and a unit test for wrap and single-spot cases.
- [ ] 3.2 Collapse and restore without losing the selection, with a small cue for the selected spot; verify in both browsers that selection, highlight, URL and camera are unchanged across collapse and restore.
- [ ] 3.3 Place selections show level range, containing area, bosses and services from published place facts; verify Barrowdeep and Coalway Woods arrivals show no empty section.
- [ ] 3.4 Phone search selection closes the controls; verify the Skywarden search and Enter flow at 390 shows the marker and answer without another tap.
- [ ] 3.5 A search with no results shows that nothing matched and no stale answer; verify the Bandit then no-match flow in both browsers.
- [ ] 3.6 Arrival scale per the decision in 1.1; verify Novice Plate Chest's exact source at 390 and 1440.
- [ ] 3.7 Add creature Health at the selected spot's encounter level to the creature answer when published, if kept by the decision in 1.2; verify Bandit and Fangchill against their pages.

## 4. Replace and verify

- [ ] 4.1 Replace the current panel with the chosen model and remove the superseded panel code, styles and tests; verify no references remain and `bun run build:production` passes.
- [ ] 4.2 Keep the owner's standing map decisions; verify markers at one position stay individually selectable, no grouping appears, marker size is uniform, and the results list does not change while panning.
- [ ] 4.3 Run `bun run assert:deployment`, the staged repository verifier and `openspec validate rethink-map-selection-interaction --strict`; verify all pass.
- [ ] 4.4 Final review in Firefox and Chromium at 1440, 1100 and 390 on full-resolution crops, with keyboard, Escape and focus checks; verify no overflow, no orphaned words and no stale answers.
