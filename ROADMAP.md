# Afallon Compendium roadmap

**Goal** — A player can start with a question, find a reachable place or source, perform the action and understand the result. Finish the existing routes before adding new tools.

## How to track work

Keep this file as the ordered queue. Pick one player outcome at a time. When starting it, mark it **Active**, add the owner and link its branch or issue. Give larger work a proposal and a task list in [`openspec/changes`](openspec/changes/). Keep evidence with the relevant feature. Link to it here instead of copying task lists. GitHub issues can collect reports and reproductions.

Move an entry to **Verified locally** with a commit and checks. Mark it **Released** only after a production smoke check, then move the evidence to the release history. Keep blocked entries visible with the specific evidence or decision needed. Revisit priorities after each game update or release, or when a report shows a player is stuck. Favor wrong directions and blocked actions over cosmetic work and raw gap counts.

## Release history

- **Released · Map and personalization cleanup** (`440f46f7`, `1b433385`). [Map](https://afallon.compendiums.org/map/) markers keep their chosen size and overlap at their recorded positions. Direct taps preserve the mobile camera. Use "Focus on map" to recenter. Saved stops, checklists, save import, inventory deductions, remembered levels and personalized home ordering are gone. Existing browser data stays untouched. The recipe calculator, page-local comparisons and shareable links remain available.
  - Cloudflare version `bc719983-d9c1-4e53-835b-5b0f9d5a9b72` passed production smoke checks. The [map checks](apps/site/scripts/verify-map-interactions.mjs) verified the Oakenvale Smithing and Furnace overlap on touch and desktop, plus drawer behavior and history at 320, 390, 768 and 844 px in Chromium. The live audit matched 105 files, including 15 guide images. The removed progress and character planner routes returned 404.
- **Released · Character planner removal** (`1a89bedc`). The independent crafting calculator remains available.
- **Released · Place page fragments** — `6b668ceb`. On [Afallon](https://afallon.compendiums.org/places/afallon/), inactive region tabs produced duplicate targets for Objects with Loot and Properties. Links, tab changes, Back, Forward and reload passed at 390 and 1440 px. The rebuilt site had no duplicate IDs or missing internal paths or fragments across 3,168 index pages.

- **Released · Eight profession guides** — `ac74cbcb`. Mining, Herbalism and Fishing use photographed placements and separate area searches. All five starter products were crafted in a fresh test profile. The [game evidence](apps/site/planning-evidence.md) distinguishes supplied materials, observed results and untested travel. The [profession](apps/site/scripts/verify-professions.mjs) and [Tailoring](apps/site/scripts/verify-tailoring.mjs) browser checks cover direct destinations, photo sizes, focus, numeric columns and the 45-bolt plan.

### Released · Getting started, guide photography and reader navigation

Merged as `bae80e9a` with game build 27015156. [Field notes and test steps](apps/site/planning-evidence.md). Cloudflare version `e6618903-e66c-49f3-96f8-14a3f70dece3` passed production smoke checks. [CI passed](https://github.com/glockyco/afallon-compendium/actions/runs/51429940565) after pinning the Playwright job to Ubuntu 24.04 in `b72bd8ec`.

788 Bun tests and 2 Python tests passed. The internal audit checked 3,167 pages with no missing destinations, missing fragments or duplicate IDs. On production, 142 files matched the build, including 34 images. Four initial asset requests returned 404 during rollout. All four returned 200 on recheck. The live tutorial passed at 320, 390, 768 and 1440 px, and the two Skywarden links opened the correct markers at 390 and 1440 px. The browser checks recorded Cloudflare refusals of speculative prefetches separately from page loads.

- [x] Follow the tutorial skip branch to a first Iron Bar. Two completed camp quests paid for the pickaxe. Six game images show the camp, quest contacts, merchant, vein and furnace. The portal screenshot was retired when the beginner guide was revised. Keep Oakenvale and the level 15–30 farm trip separate from first steps.
- [x] Lead Getting Started with Darian's four quarry quests and the hand-in at camp. Separate the camp errands, character progression and optional professions. Use shared entity previews throughout the prose. The [onboarding checks](apps/site/scripts/verify-onboarding.mjs) exercise real navigation and previews. The [full playthrough](apps/site/planning-evidence.md#tutorial-evidence) on a fresh Hunter verified all four quests, both fires, the bomb, the weapon selection and 110 gold. Ten quarry and camp views plus the reward panel are shared across the guide and quest pages (`43894d9e`).
- [x] Walk to Lily and back without the rune. Confirm the turn at the merchant tent, six completed quests, level 5, 180 gold and 13 unspent talent points. Verify recovery after a death near the graveyard. Fly free between camp and Oakenvale in both directions. Walk from the landing across the bridge to the furnace and from the square to General Goods. Record the sleeping merchant and alternative seller (`0a9aa5c1`, `40597f7a`).
- [x] Verify Next and Previous, cellar selection, a Large Iron Vein source, Heroic item comparison and empty search at 320, 390 and 1440 px in Chromium and Firefox (`3a05a773`). Fix stale table sort announcements and check ascending and descending state with the keyboard (`9cb2439f`).
- [x] Show prerequisites before objectives, exact shop costs and locations when unambiguous. Add directions for both camp quests and four Thorne quests. The Thorne directions have data checks only.
- [x] Correct conflicting station labels from region membership and check the camp furnace on the map. Retain old station links. Prefer reliable purchases on item pages and flag unlocated sellers. Class pages show weapon compatibility and links to gear, talent rules and dungeon parties.
- [x] Review all 23 pages with unresolved names beyond routine conditions. Add the Coverage filter and record the spawner and recipe findings. No inferred map pins or learning events.
- [x] Check 19 pages at 320, 390, 768 and 1440 px with default and enlarged type. Fix narrow experience controls. Check the guide to map round trip, keyboard table controls and no-script access. Add isolated Chromium checks for photos and level controls to CI.
- [x] Reduce hidden link markup, add four HTML budgets and a repeatable cold browser comparison. Record the [current map behavior](openspec/changes/rethink-map-selection-interaction/design.md) separately from earlier proposals.

## Ordered queue

| Priority | Outcome | Completion check |
| --- | --- | --- |
| 1 | Finish the first hour | On a physical phone, follow the quarry photos through the two fires, the barrel, the flight and both camp directions. Confirm zoom, focus and return from map links. The free flight is verified. The graveyard walk was lethal at level 5. |
| 2 | Finish profession field checks | Use the free flight. Walk from the square to a mineable vein and back to the furnace. Try another spawn, the eastern Embercap and Lake Thaldrin. Check directions without coordinates, including fishing with keyboard and controller. |
| 3 | Verify the brewing chain in play | The tutorial and camp errands cover 80 gold for hops. Earn the remaining 140 for the 240 gold purchase before other spending. Follow all four Thorne quests through turn-in. Confirm spawns, cask prompts, rewards and failure recovery. Then cover combat and dungeon objectives. |
| 4 | Resolve acquisition gaps | Trace activation events for Rowan and Varric (24 offers each), the Slippers of Speed teaching event and providers for seven loot-list items. Check pending boss and challenge effects before linking them. |
| 5 | Verify map and mobile accessibility | Repeat the two-browser journeys on a physical phone. Test with a screen reader and enlarged text. Keep inspection separate from intentional recentering. |
| 6 | Reduce delays on large pages | Profile startup on Gold first. Isolate hydration, script and layout cost. Repeat on slow hardware. Keep static links and keyboard controls. |
| 7 | Confirm class advice in play | Hunter balances checked at levels 4 and 5. Verify starting equipment, first point spending, party role and first dungeon gates for each class before recommending builds. |
| 8 | Correct geometry at publication time | Trace the overlapping cabin outline through extraction. Check the 17 places lacking geometry and separate real destinations from triggers. Retire fallback grouping only when the publication and saved URLs agree. |

## Browser measurements

`ea8f1745` adds first sort and first expansion to the cold-page measurements. Local Chromium, 390 by 844 CSS pixels, 4x CPU slowdown, median of three fresh contexts. Times run from click delivery through a changed DOM and a rendering opportunity. Expansion measures the first new rows. The check also waits for every row. These timings describe this Mac under load.

| Page | Longest loading task | Sort | Expand | Rows after expansion |
| --- | ---: | ---: | ---: | ---: |
| Gold, Buys | 505 ms | 48 ms | 118 ms | 341 |
| Coalway Woods, Quests | 341 ms | 45 ms | 82 ms | 101 |
| Afallon, NPCs | 281 ms | 63 ms | 63 ms | 17 |
| Pickaxe, control | 256 ms | n/a | n/a | n/a |

## Engineering and evidence

- **Check meaning as well as availability.** Extend the [journey audit](apps/site/scripts/audit-journeys.ts) and [browser checks](apps/site/scripts/) alongside each change. Test the selected entity, visible section, map framing and history. Run generated-page checks with the accepted publication. Keep deterministic selection and layout logic testable without game assets in CI.
- **Measure large pages before changing rendering.** Uncompressed HTML went from 2,402,671 to 1,750,919 bytes on Gold, 904,882 to 694,798 on Coalway Woods and 918,293 to 912,838 on Afallon. Pickaxe went from 57,322 to 57,233. See [measurements](apps/site/scripts/measure-reference.mjs) and [budgets](apps/site/scripts/audit-journeys.ts).
- **Triage by consequence.** [Coverage](https://afallon.compendiums.org/coverage/) is the live inventory. Build 27015156 flagged 91 items without a source, 65 NPCs without placement and 17 places without mapped geometry. Counts overlap. Of 233 pages with unlinked labels, 210 had only condition labels. The other 23 are categorized in the field notes. Keep triggers, summoned NPCs and adventurer-only items distinct from missing player routes.

## Suspected errors on the site

A review of the code on 23 December 2026 found these. Reproduce each one on the page before fixing it, and add a test with the fix.

- The versions table of an NPC can show a respawn time for a world adventurer, although adventurers return through their scene's spawn pool.
- Effect chances read "per hit". The game rolls once for each attempt to apply the effect to a target, and one cast can make several attempts.
- A scaling table shows only one of two contributions when both use the same stat.
- The Skill column of a recipe or station list disappears when every row shares one skill that differs from the station name.
- Filtering quests by start type and area accepts a quest whose NPC start is in another area.
- The Corruption page shows zero where a loot limit, affix count or maximum level is unknown, and drops the boss table result when dungeons differ.
- A creature with drops but no known location doesn't say that the location is missing.
- Places that start with a challenge stone don't name the stone or say that it uses up the Hearts.
- World Loot odds for gear near your level don't say that they assume an earlier gear drop.
- For a creature without a maximum level, changing the loot level leaves the experience at the default level.
- The opening example of the kill calculator can pick a named elite over an ordinary creature.
- Two files set the highest gear score to 1,250 instead of reading it from the current build.
- The enchanting guide lists only one way to obtain an item that also drops or is sold.
- A type of crafting station without any spot on the map still appears as a filter.
- Next and Previous on the map can disappear for a spot without its own source rows, and an empty search can leave the last answer visible.

## Deferred or superseded

Personalization is deferred, including save import, checklists, saved map routes, character and party planning, inventory and persistent character settings. Retain the proposals as background. Do not count open folders as an active queue.
