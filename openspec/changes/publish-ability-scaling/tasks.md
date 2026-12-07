## 1. Evidence and Catalog Derivation

- [x] 1.1 Register same-build native damage, healing, weapon and periodic-pulse rule evidence in the mechanics rules record, distinguishing tooltip probes from observed hits; verify rule registry acceptance and linked source/build provenance with the focused rules check.
- [x] 1.2 Derive indexed, additive `ProgressionEffectRank.scaling` entries from canonical stat bonuses and explicit modifiers, respecting main damage type, HEALING bonus altered-stat target ID rather than custom healing label, GLOBAL_HEALING Health setting, flat-calculation suppression and missing references; verify targeted catalog fixtures for same-stat additive entries, flat + explicit, custom Slicing/Magical, Potion-labeled Health healing with HEALING plus GLOBAL_HEALING, and partial evidence.
- [x] 1.3 Correct skill-modifier mapping to a skill reference and migrate its existing consumers without treating it as stat scaling; verify a skill modifier resolves as a skill in the catalog round-trip and no old property caller remains.

## 2. Public Contracts and Publication

- [x] 2.1 Add strictly validated, backward-readable effect-rank scaling and weapon context in public contracts and projection, preserving authored flat damage/healing and unrelated actions; verify real rank 394/536 projection, missing reference handling and strict malformed-entry rejection with focused publication checks.
- [x] 2.2 Carry selected effect-rank scaling into ability versions through existing applied-effect relations with correct chance/target/rank, and expose reverse stat→effect→player/creature ability uses with distinct source identities; verify fixtures where one effect has several users/versions and a checked-only or excluded effect is not attributed.
- [x] 2.3 Project qualified Combat mechanics explanations with verified evidence and linked Assassin, periodic and flat-calculation examples. Verify rule-to-document links and ensure the guide makes no guaranteed-hit or snapshot assertion.
  - Evidence: Build 27015156 rules registration `f35109d5-5f0b-44aa-919d-1c725e90bb53` and catalog run `7d8fc43c-8583-424b-8bf1-75d7c350b41c` added three verified examples without changing the existing rules. The staged candidate `e26a3234fbeaae1138992ba93659fe94b93ce723242a1eb67f06062d49e36143` linked all named entities, including the periodic Fireball effect `effects:19` and flat Healing Potion effect `effects:640`.

## 3. Reader Surfaces

- [x] 3.1 Present flat amount, linked stat coefficients, custom versus main damage category, and selected weapon percentage separately on effect pages and tooltips; verify effects 394/536 remain distinct and an incomplete effect still shows known facts in the browser.
- [x] 3.2 Show version-specific applied-effect scaling and application chance separately on ability pages and compact previews, with accessible secondary details; verify Brutal Slice/Vital Rend browser navigation to the exact effect ranks and that a chance to apply is not labeled hit accuracy.
- [x] 3.3 Add stat-page reverse uses, meaningful scaling signals on relevant effect/ability list rows or previews, and cross-links to Combat without duplicating grant sources or making large pages unresponsive; verify player and creature application paths, responsive widths, and a worst-case stat page in the browser.
- [x] 3.4 Explain additive type and explicit scaling, weapon selection, flat calculation, and current-stat damage and healing pulses on Combat. Verify against published 0.16.7 data that Brutal Slice and Vital Rend show Physical damage with 100% of Strength and that the guide describes that contribution without promising a hit total. Verify the Fireball, Bleeding and Renewal distinctions without promising later pulse totals.
  - Evidence: Both ability pages showed the rank-specific damage parts. The three examples appeared in Damage and Defense at 1440 and 390 px with all 12 inline links resolving to their intended records and no horizontal overflow.

## 4. Pipeline and Candidate Verification

- [x] 4.1 Document the complete operator scan → capture → catalog → publish → accept-update flow and reproducible fresh-run artifact comparison, but for this assignment run only an owned fresh canonical scan → catalog → verification-only publish/stage candidate using accepted reviewed imagery/world scans; never recapture terrain or run accept-update. Verify candidate artifact/build identities, strict document validation, and derived stat operands/static documents against the same-build native and live tooltip evidence, leaving accepted development/preview data unchanged.
- [x] 4.2 Run focused catalog/publication and relevant site contract checks, then browser-smoke effect, ability, stat and Combat surfaces on desktop and narrow width; verify navigable links, live layout, old-snapshot fallback, partial ranks and absence of guaranteed-hit claims before marking the change complete.
