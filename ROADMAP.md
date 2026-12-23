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

## Now — Verify the journey on foot

**1. First resource.** The purchase, resource interactions and crafting transactions have been checked. The character moved directly to each interaction. Validate the remaining travel and discoverability questions independently.

- [ ] Walk from the Oakenvale square to the shop and then to the photographed vein with a new player. Check approaches and any obstacles. Repeat with a different spawn and the alternative spots link.
- [ ] Follow the eastern Embercap and Lake Thaldrin directions without coordinates. Check that the landmarks and interaction prompts are enough to identify an active resource. Verify the fishing route with a keyboard and a controller.
- [ ] Repeat on a physical phone using the site as a companion. Verify the selected marker stays visible and Back preserves reading position.

## Next — Make the same route work across the site

| Order | Player problem | Completion check |
| --- | --- | --- |
| 2 | Map controls and overlays can obscure the selected spot | Reproduce search, Enter, Next, Back and exact-source opening on phone and desktop. Keep the marker visible, the action stable and the requested item and quantity intact. Resolve the [existing interaction proposal](openspec/changes/rethink-map-selection-interaction/) against those tests before choosing a redesign. |
| 3 | Verify mobile reference tables beyond professions | Use the aligned gathering tables as a baseline. Check drop rates, quantities and requirements at 320 and 390 px, including zoom, sorting, expansion and keyboard focus. |
| 4 | Acquisition routes end at uncertain records | Verify learning events for Slippers of Speed and Demonic Bulwark Looted, and confirm what Demonic Bulwark Looted produces. Separate unresolved entries from confirmed recipes. Check the two quartermasters with 24 offers each, then other unplaced vendors and the seven loot-list items with no confirmed provider. Record activation conditions and exact source evidence. |
| 5 | A quest record may still leave a beginner unsure where to go | Pilot A Bite in the Brew from acceptance through turn-in. Confirm each state, referenced item source, destination and recovery route. Reuse the guide and map components. Expand only after a successful walkthrough. |

## Engineering and evidence

- **Check meaning as well as availability.** Extend the [journey audit](apps/site/scripts/audit-journeys.ts) and [browser checks](apps/site/scripts/) alongside each change. Test the selected entity, visible section, map framing and history. Run generated-page checks with the accepted publication. Keep deterministic selection and layout logic testable without game assets in CI.
- **Measure large pages before changing rendering.** Gold generated 2,402,814 bytes of HTML, Afallon 918,171 and Coalway Woods 904,812 in the local build. Compare cold load, long tasks and time to first useful interaction on a throttled phone against a typical page. These are uncompressed sizes, not timings. Preserve search, direct links and keyboard access if deferring content.
- **Triage by consequence.** [Coverage](https://afallon.compendiums.org/coverage/) is the live inventory. Build 27015156 flagged 91 items without a source, 65 NPCs without placement and 17 places without mapped geometry. Counts overlap. Of 233 pages with unlinked labels, 210 had only condition labels. Review the other 23 first. Keep triggers, summoned NPCs and adventurer-only items distinct from missing player routes.

## Deferred or superseded

Personalization is deferred, including save import, checklists, saved map routes, character and party planning, inventory and persistent character settings. Retain the proposals as background. The [public map selection panel](openspec/changes/public-map-selection-panel/tasks.md) has all tasks checked. Confirm its requirements against the current site and reconcile the archive separately from the interaction proposal. Do not count open folders as an active queue.
