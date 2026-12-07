## 1. Installation and declarations

- [x] 1.1 Install build 27015156 through Steam and record the receipt. Verify `StateFlags` 4 and the input hashes.
  - Evidence: update run `b450f8c6`. Orphaned CrossOver processes of the bottle from 2026-12-04 were ended first.
- [x] 1.2 Recover the 0.16.7 declarations with the pinned Cpp2IL and compare them with 25653798. Register the receipt, the reviewed comparison, and the release notes.
  - Evidence: snapshot `steam-27015156-70060dca1d2d` (receipt run `243ceeb9`), comparison `local/update-0-16-7/build-comparison-27015156.json` (run `67b5021b`: 303 added, 0 removed, 138 modified types, no database record type changed), release notes run `227d1124`.

## 2. Candidate evidence

- [x] 2.1 Scan scene 44 as the artwork target, the four scene shards, scene 41, and the streamed sources. Verify every target succeeds and the arrivals.
  - Evidence: `local/update-0-16-7/scan-runs.txt`: b32cb2af (scene 44), 3b4e1dc0, 216abf8e, ce9106ac, 7a3ab753, 011f0894 (scene 41), 1c9c7a71 (streams). `check-scan-arrivals`: 28 visits, no findings. 0.16.7 moved the Coalway streamed scenery under Coalway woods, so stream target 684bc823 became 302ff645 ("Grid_1_3 (swamp)", same position). The first stream plan failed validation (run cc6c8cbd).
- [x] 2.2 Add scan targets for scenes that 0.16.7 adds, if any.
  - Evidence: the 42 database scenes are unchanged. The build adds the scene file of Stonefield Basin (scene 48), a battleground behind `PvPFeatures.BattlegroundsShipped = false`. No target was added.
- [x] 2.3 Author and register the map-space profile, sweep the map zones, and generate the game maps.
  - Evidence: profile `local/reviewed-map-spaces-27015156.json` (run 9c0b4850, 29 bindings, 21 spaces), sweep `artifacts/mapzones-27015156/sweep.json`, 21 game-map runs in `local/update-0-16-7/game-map-runs.txt`. Challenge stone Lumberjack now has a map zone. The overworld texture is unchanged (sha256 070ab5cd).
- [x] 2.4 Capture the reviewed terrain plans and generate the tile pyramid.
  - Evidence: twelve captures (`local/update-0-16-7/capture-runs.txt`, plan manifests in `capture-manifests.json`), pyramid run 893b76fa with 769 tiles as before. Each capture took 3 to 15 minutes instead of about one, and the batch outlived its one-hour job limit during plan 12, which a second run (d1c888a7) completed. The game process exited on its own after the captures.

## 3. Mechanics rules

- [x] 3.1 Decompile the functions of every 25653798 rules evidence object on 27015156 and compare them. Re-observe the live probes. Register a rules record for 27015156 with restated or open rules.
  - Evidence: `local/mechanics-rules-27015156-2.json` (sha256 2c1998ac, run 6c4edf44): 183 rules, 179 verified and 4 unknown as before. Restated: `adventurer-finder-levels`, `combat-critical-damage` (Shadow Ambush), `adventurer-gear-score`. Reviews `local/update-0-16-7/rules-review-27015156{,-2}.md`. Chest use, death and respawn, and credited kills were not replayed on the research save. Their rules rest on same-build native evidence.

## 4. Catalog and publication

- [x] 4.1 Assemble the bootstrap catalog, author and register the coverage review, and assemble the final catalog. Compare it with the accepted catalog and explain every removal.
  - Evidence: bootstrap catalog cdbd36d4 (run 678434e6), coverage review 9205258c (run 58154e4a, 2,208 subjects), final catalog 3cb7d335 (run a70154d5, plan `local/update-0-16-7/catalog/catalog-27015156-1.json`). No record removed, 367 added. Removals and changed fields: `local/update-0-16-7/catalog-comparison-20261207.md`.
- [x] 4.2 Register the presentation, publish the candidate, and stage it against the accepted publication.
  - Evidence: presentation `local/update-0-16-7/presentation-27015156-2.json` (v3, run 72cac8be), publication 835d1b20 (run 84130ff2, root `local/compendium-v3-0-16-7-3`), staged with verified-update parity in the main checkout. The group Sylvan Thickets (104 NPCs, the quest South of the Greenwood, and the table World loot lvl 31-40 as seeds) withholds 366 records, and the group Stonefield Basin withholds its scene. The only new record still published is Shadow Ambush. Preview: `local/update-0-16-7/unreleased-preview-2.json`. The first candidates were 1389b9ad (run f6823800), which published the Sylvan records, and a run that failed because ability and effect pages listed withheld NPCs as users.

## 5. Verification

- [x] 5.1 Check the staged site at 1440 and 390 px: map, search, each entity kind, relations, artwork, coverage, and every risk area of the notes.
  - Evidence: the release, patch and data dates show on the home page. Every risk page and two pages of every kind render without horizontal overflow at both widths, except the Combat guide at 390 px, whose On-Hit Stats list overflows by 206 px as in production. Shadow Ambush has no effect page because no ability applies it. The Combat guide states it. On candidate 835d1b20, search finds no Sylvan quest, NPC, or item, their pages return 404, the hub counts 1,195 items, and Major health Potion, Gold, and the Adventurer's Supply Pack keep their released sources without Sylvan rows.
- [x] 5.2 Run `bun run check` and `openspec validate update-game-0-16-7 --strict`. The update changes no tracked code.

## 6. Acceptance

- [x] 6.1 Author the update report with the 0.16.7 risk areas and accept catalog and publication together after approval. Verify the accepted build and its rollback.
  - The Sylvan Thickets records stay out of the publication until the region ships (decision of 2026-12-07), through `exclude-unreleased-content`. Report `local/update-0-16-7/update-report-27015156-3.json` (author script `local/update-0-16-7/author-update-report-27015156.ts`), accepted into `local/compendium-v3-0-16-3-release-cd7e703f` with descriptor sha256 aa07abc2 and rollback to build 25653798.
