# Afallon Compendium roadmap

**Goal** — A player can start with a question, find a reachable place or source, perform the action and understand the result. Finish the existing routes before adding new tools.

## How to track work

Keep this file as the ordered queue. Pick one player outcome at a time. When starting it, mark it **Active**, add the owner and link its branch or issue. Use [OpenSpec](openspec/changes/) for changes to behavior, data contracts and detailed tasks. Keep evidence with the relevant feature. Link to it here instead of copying task lists. GitHub issues can collect reports and reproductions.

Move an entry to **Verified locally** with a commit and checks. Mark it **Released** only after a production smoke check, then move the evidence to the release history. Keep blocked entries visible with the specific evidence or decision needed. Revisit priorities after each game update or release, or when a report shows a player is stuck. Favor wrong directions and blocked actions over cosmetic work and raw gap counts.

## Release history

- **Released · Map and personalization cleanup** (`440f46f7`, `1b433385`). [Map](https://afallon.compendiums.org/map/) markers keep their chosen size and overlap at their recorded positions. Direct taps preserve the mobile camera. Use "Focus on map" to recenter. Saved stops, checklists, save import, inventory deductions, remembered levels and personalized home ordering are gone. Existing browser data stays untouched. The recipe calculator, page-local comparisons and shareable links remain available.
  - Cloudflare version `bc719983-d9c1-4e53-835b-5b0f9d5a9b72` passed production smoke checks. The [map checks](apps/site/scripts/verify-map-interactions.mjs) verified the Oakenvale Smithing and Furnace overlap on touch and desktop, plus drawer behavior and history at 320, 390, 768 and 844 px in Chromium. The live audit matched 105 files, including 15 guide images. The removed progress and character planner routes returned 404.
- **Released · Character planner removal** (`1a89bedc`). The independent crafting calculator remains available.
- **Released · Place page fragments** — `6b668ceb`. On [Afallon](https://afallon.compendiums.org/places/afallon/), inactive region tabs produced duplicate targets for Objects with Loot and Properties. Links, tab changes, Back, Forward and reload passed at 390 and 1440 px. The rebuilt site had no duplicate IDs or missing internal paths or fragments across 3,168 index pages.

- **Released · Eight profession guides** — `ac74cbcb`. Mining, Herbalism and Fishing use photographed placements and separate area searches. All five starter products were crafted in a fresh test profile. The [game evidence](apps/site/planning-evidence.md) distinguishes supplied materials, observed results and untested travel. The [profession](apps/site/scripts/verify-professions.mjs) and [Tailoring](apps/site/scripts/verify-tailoring.mjs) browser checks cover direct destinations, photo sizes, focus, numeric columns and the 45-bolt plan.

## Verified locally on feature/reader-journeys

Codex · `825eea0d` · [Field notes and test steps](apps/site/planning-evidence.md) · build 27015156. Local production build passed. 788 Bun tests and 2 Python tests passed. The internal audit checked 3,167 pages with no missing destinations, missing fragments or duplicate IDs. Release and production verification are separate.

- [x] Follow the tutorial skip branch to a first Iron Bar. Two completed camp quests paid for the pickaxe. Six game images show the camp, quest contacts, merchant, vein and furnace. The portal screenshot was retired when the beginner guide was revised. Keep Oakenvale and the level 15–30 farm trip separate from first steps.
- [x] Lead Getting Started with Darian's four quarry quests and the hand-in at camp. Separate the camp errands, character progression and optional professions. Use shared entity previews throughout the prose. The [onboarding checks](apps/site/scripts/verify-onboarding.mjs) exercise real navigation and previews. Tutorial objectives are verified against the game data only.
- [x] Show prerequisites before objectives, exact shop costs and locations when unambiguous. Add directions for both camp quests and four Thorne quests. The Thorne directions have data checks only.
- [x] Correct conflicting station labels from region membership and check the camp furnace on the map. Retain old station links. Prefer reliable purchases on item pages and flag unlocated sellers. Class pages show weapon compatibility and links to gear, talent rules and dungeon parties.
- [x] Review all 23 pages with unresolved names beyond routine conditions. Add the Coverage filter and record the spawner and recipe findings. No inferred map pins or learning events.
- [x] Check 19 pages at 320, 390, 768 and 1440 px with default and enlarged type. Fix narrow experience controls. Check the guide to map round trip, keyboard table controls and no-script access. Add isolated Chromium checks for photos and level controls to CI.
- [x] Reduce hidden link markup, add four HTML budgets and a repeatable cold browser comparison. Record the [current map behavior](openspec/changes/rethink-map-selection-interaction/design.md) separately from earlier proposals.

## Ordered queue

| Priority | Outcome | Completion check |
| --- | --- | --- |
| 1 | Finish the first hour | Follow the full tutorial without skipping. Check the return without the rune and find a safe, repeatable way to Oakenvale. Record danger, level and recovery landmarks. Test with the guide on a physical phone. |
| 2 | Finish profession field checks | Walk from the square to General Goods, a mineable vein and the furnace. Try another spawn, the eastern Embercap and Lake Thaldrin. Check directions without coordinates, including fishing with keyboard and controller. |
| 3 | Verify the brewing chain in play | Earn the 80 and 240 gold needed for the two purchases. Follow all four Thorne quests through turn-in. Confirm spawns, cask prompts, rewards and failure recovery. Then cover combat and dungeon objectives. |
| 4 | Resolve acquisition gaps | Trace activation events for Rowan and Varric (24 offers each), the Slippers of Speed teaching event and providers for seven loot-list items. Check pending boss and challenge effects before linking them. |
| 5 | Verify map and mobile accessibility | Check Next, small interiors, exact loot sources, comparisons and no-result search in Chromium and Firefox. Verify on a phone. Keep inspection separate from intentional recentering. |
| 6 | Reduce delays on large pages | Measure first successful sort and expansion on slow hardware. Profile hydration and the largest remaining tables before further rendering changes. Keep static links and keyboard controls. |
| 7 | Confirm class advice in play | Verify starting equipment, first spendable point, party role and first dungeon gates for each class before recommending builds. |
| 8 | Correct geometry at publication time | Trace the overlapping cabin outline through extraction. Check the 17 places lacking geometry and separate real destinations from triggers. Retire fallback grouping only when the publication and saved URLs agree. |

## Engineering and evidence

- **Check meaning as well as availability.** Extend the [journey audit](apps/site/scripts/audit-journeys.ts) and [browser checks](apps/site/scripts/) alongside each change. Test the selected entity, visible section, map framing and history. Run generated-page checks with the accepted publication. Keep deterministic selection and layout logic testable without game assets in CI.
- **Measure large pages before changing rendering.** Uncompressed HTML went from 2,402,671 to 1,750,919 bytes on Gold, 904,882 to 694,798 on Coalway Woods and 918,293 to 912,838 on Afallon. Pickaxe went from 57,322 to 57,233. See [measurements](apps/site/scripts/measure-reference.mjs) and [budgets](apps/site/scripts/audit-journeys.ts).
- **Triage by consequence.** [Coverage](https://afallon.compendiums.org/coverage/) is the live inventory. Build 27015156 flagged 91 items without a source, 65 NPCs without placement and 17 places without mapped geometry. Counts overlap. Of 233 pages with unlinked labels, 210 had only condition labels. The other 23 are categorized in the field notes. Keep triggers, summoned NPCs and adventurer-only items distinct from missing player routes.

## Deferred or superseded

Personalization is deferred, including save import, checklists, saved map routes, character and party planning, inventory and persistent character settings. Retain the proposals as background. The [public map selection panel](openspec/changes/public-map-selection-panel/tasks.md) has all tasks checked. Confirm its requirements against the current site and reconcile the archive separately from the interaction proposal. Do not count open folders as an active queue.
