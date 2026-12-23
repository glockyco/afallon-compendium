# Afallon Compendium roadmap

**Goal** — A player can start with a question, find a reachable place or source, perform the action and understand the result. Finish the existing routes before adding new tools.

## How to track work

Keep this file as the ordered queue. Pick one player outcome at a time. When starting it, mark it **Active**, add the owner and link its branch or issue. Use [OpenSpec](openspec/changes/) for changes to behavior, data contracts and detailed tasks. Keep evidence with the relevant feature. Link to it here instead of copying task lists. GitHub issues can collect reports and reproductions.

Move an entry to **Verified locally** with a commit and checks. Mark it **Released** only after a production smoke check, then move the evidence to the release history. Keep blocked entries visible with the specific evidence or decision needed. Revisit priorities after each game update or release, or when a report shows a player is stuck. Favor wrong directions and blocked actions over cosmetic work and raw gap counts.

## Release queue

- **Verified locally · Character planner removal** — `1a89bedc`. Keep the crafting planner, save reader, progression references and existing browser data. Publishing awaits approval. After deployment verify that the old URL returns 404, the navigation and sitemap omit it, and an Iron Bar plan and the progress sample still open.
- **Verified locally · Place page fragments** — `6b668ceb`. On [Afallon](https://afallon.compendiums.org/places/afallon/), inactive region tabs produced duplicate targets for Objects with Loot and Properties. Links, tab changes, Back, Forward and reload passed at 390 and 1440 px. The rebuilt site had no duplicate IDs or missing internal paths or fragments across 3,168 index pages. Recheck both sections after publication.

## Now — Find and gather the first resource

**1. Mining first, then Herbalism and Fishing.** A preview selects a central placement from a group. It can be far from the pictured scene. The gathering guides also skip the interaction itself. This is the highest priority because the reader can follow every instruction and still fail.

- [ ] Walk from a named Oakenvale landmark to a verified starter vein with a new character. Record build, placement ID, scene, conditions, tool cost, interaction prompt, result and a fallback. Check whether a closer placement is usable before recommending Coalway Woods.
- [ ] Bind the drawn map, primary link and approach image to the same placement. Keep an explicit second link for the complete group. Distinguish an identifying close-up from an approach photo. Explain random alternatives. Never promise a specific spawn.
- [ ] Replace the generic XP ending with the verified action and success cue. Repeat for Embercap and a first cast. Show the shoreline and an active hole. Fix the Fishing town label that currently opens a merchant.
- [ ] Verify at phone and desktop sizes that the intended marker and panel open, the landmark remains visible, and Back returns to the guide. Have a reader follow the instructions without coordinates or developer tools.

**Shared implementation** — [Guide selection](apps/site/src/lib/server/walkthrough.ts), [map bounds](apps/site/src/lib/server/tailoring.ts), [map preview](apps/site/src/lib/detail/sections/GuideMap.svelte) and [capture evidence](apps/site/planning-evidence.md). Keep a verified placement separate from a region-wide query. A changed or missing placement should fail validation or fall back to explicitly labeled regional guidance. Do not silently substitute another point.

## Next — Make the same route work across the site

| Order | Player problem | Completion check |
| --- | --- | --- |
| 2 | Map controls and overlays can obscure the selected spot | Reproduce search, Enter, Next, Back and exact-source opening on phone and desktop. Keep the marker visible, the action stable and the requested item and quantity intact. Resolve the [existing interaction proposal](openspec/changes/rethink-map-selection-interaction/) against those tests before choosing a redesign. |
| 3 | Small screens separate headings from the values they explain | On all gathering tables, keep Node, Level and XP aligned or label every value. Test sorting and expansion at 320 and 390 px, zoom and keyboard focus. Give vendor map links distinct names. Use appropriate resource icons. |
| 4 | Seven photo and map pairs disagree in height | Expand the shorter map dimension in world coordinates to 16∶9. Recompute tiles and pins together. Verify shared edges within one CSS pixel when paired, including Fishing and the 1023/1024 px breakpoint. Preserve labels, natural phone stacking and Tailoring’s separate overview. |
| 5 | Four crafting guides ask for ingredients before naming the product | Lead with product, quantity, XP and a verified source. Pair the instructions with the panel on desktop. Show the filter tip. Reconcile Simple Chest Key with Chest Key. Reframe the furnace. Connect Tailoring’s 45 bolts to a plan for 90 cloth. Play through each first craft. |
| 6 | Acquisition routes end at uncertain records | Verify learning events for Slippers of Speed and Demonic Bulwark Looted, including the latter’s output. Separate unresolved entries from confirmed recipes. Check the two quartermasters with 24 offers each, then other unplaced vendors and the seven loot-list items with no confirmed provider. Record activation conditions and exact source evidence. |
| 7 | A quest record may still leave a beginner unsure where to go | Pilot A Bite in the Brew from acceptance through turn-in. Confirm each state, referenced item source, destination and recovery route. Reuse the guide and map components. Expand only after a successful walkthrough. |

## Engineering and evidence

- **Check meaning as well as availability.** Extend the [journey audit](apps/site/scripts/audit-journeys.ts) and [browser checks](apps/site/scripts/) alongside each change. Test the selected entity, visible section, map framing and history. Run generated-page checks with the accepted publication. Keep deterministic selection and layout logic testable without game assets in CI.
- **Measure large pages before changing rendering.** Gold generated 2,402,814 bytes of HTML, Afallon 918,171 and Coalway Woods 904,812 in the local build. Compare cold load, long tasks and time to first useful interaction on a throttled phone against a typical page. These are uncompressed sizes, not timings. Preserve search, direct links and keyboard access if deferring content.
- **Triage by consequence.** [Coverage](https://afallon.compendiums.org/coverage/) is the live inventory. Build 27015156 flagged 91 items without a source, 65 NPCs without placement and 17 places without mapped geometry. Counts overlap. Of 233 pages with unlinked labels, 210 had only condition labels. Review the other 23 first. Keep triggers, summoned NPCs and adventurer-only items distinct from missing player routes.
- **Protect the save reader.** Reconcile the [original tasks](openspec/changes/show-save-progress/tasks.md) with the [four controlled character observations](openspec/changes/show-save-progress/observations-27015156.md). Preserve local-only processing. Verify real transitions and replacement, clear and reload behavior on new builds. Controlled serialization does not establish normal gameplay access.

## Deferred or superseded

Character, gear and party planning and save-to-plan handoff are out of scope. Retain the proposals as background. The [public map selection panel](openspec/changes/public-map-selection-panel/tasks.md) has all tasks checked. Confirm its requirements against the current site and reconcile the archive separately from the interaction proposal. Do not count open folders as an active queue.
