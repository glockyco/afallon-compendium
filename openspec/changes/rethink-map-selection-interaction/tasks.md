## 1. Decide the model

- [ ] 1.1 Owner reviews `local/mood-board/map-interaction/index.html` and `mockups/index.html` and picks model A, B, C or a hybrid, and answers the small-instance arrival question; verify by the decision and its reasons being recorded in design.md Decision 1 and Open Questions.
- [ ] 1.2 Write the chosen model's interaction contract in design.md (open, close, collapse, step, deep lists, desktop and phone geometry, keyboard, focus and arrival scale). Carry forward the model-independent selection behavior from `public-map-selection-panel`. Verify owner sign-off on the written contract.

## 2. Prototype

- [ ] 2.1 Build the chosen model in the real map with real publication data for Bandit, Novice Plate Chest's exact source, Ore Vein, Skywarden, Barrowdeep and a Cave travel point; verify by Firefox and Chromium captures at 1440, 1100 and 390.
- [ ] 2.2 Owner reviews the prototype in the browser; verify by recorded approval or a list of changes, applied and re-reviewed.

## 3. Model-independent requirements

- [ ] 3.1 Fixed-position stepper with wraparound and no stepper for a single spot; verify by measuring button positions across ten Bandit steps (0 px change) in both browsers and a unit test for wrap and single-spot cases.
- [ ] 3.2 Collapse and restore without losing the selection, with a small cue for the selected spot; verify in both browsers that selection, highlight, URL and camera are unchanged across collapse and restore.
- [ ] 3.3 Place selections show level range, containing area, bosses and services from published place facts. Verify Show on Map arrivals for Barrowdeep and Coalway Woods show no empty sections and link the published facts where pages exist.
- [ ] 3.4 On phones, close the controls after selecting a search result by Enter or by activating the result. Verify both paths at 390 px with Skywarden. The marker and answer should be visible without another tap.
- [ ] 3.5 Show an explicit no-match message and no stale answer. Verify in both browsers by searching for Bandit, replacing that query with one that matches nothing and pressing Enter. Do not retain or change the selection silently.
- [ ] 3.6 Arrival scale per the decision in 1.1; verify Novice Plate Chest's exact source at 390 and 1440.
- [ ] 3.7 Add creature Health at the selected spot's encounter level to the creature answer when published, if kept by the decision in 1.2; verify Bandit and Fangchill against their pages.

## 4. Replace and verify

- [ ] 4.1 Replace the current panel with the chosen model and remove the superseded panel code, styles and tests; verify no references remain and `bun run build:production` passes.
- [ ] 4.2 Keep the owner's standing map decisions; verify markers at one position stay individually selectable, no grouping appears, marker size is uniform, and the results list does not change while panning.
- [ ] 4.3 Run `bun run assert:deployment`, the staged repository verifier and `openspec validate rethink-map-selection-interaction --strict`; verify all pass.
- [ ] 4.4 Final review in Firefox and Chromium at 1440, 1100 and 390 on full-resolution crops, with keyboard, Escape and focus checks; verify no overflow, no orphaned words and no stale answers.
