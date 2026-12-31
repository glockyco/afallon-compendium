# Afallon Compendium roadmap

A player should be able to start with a question, find a place or source they can reach, do what the page says and understand the result. Finish the existing pages before adding new tools.

This list holds only open work, in order. Start at the top. Change the order when a game update comes out or a report shows that a player is stuck. Wrong directions and wrong facts come before looks. Remove an entry when its work is live. Git keeps the history.

## Next

1. **Fix what the map says about bosses and places.**
   - The map shows too little Health for bosses. Gravemaw the Risen has 125,150 on the map and 131,100 on his page. The map leaves out the starting value and the gain per level. Use `projectNpcStat` in both places.
   - Show Health for ordinary creatures too, at the level of the selected spot.
   - "Show on map" for a place, such as [Barrowdeep](https://afallon.compendiums.org/map/?place=scenes%3A46), opens a panel with only the name. Show the level range, the area around it, its bosses and its services. The results below should list that place's spots, not every spot on the map.
   - A small dungeon arrives as a tile about 155 px wide in an empty map, on desktop and phone. Fit such a map to the screen. Keep the current zoom for the overworld.
   - Let readers fold the panel away on desktop without losing the selected spot. Phones can already do that.
2. **Finish the first hour.** On a real phone, follow the quarry photos through the two fires, the barrel, the flight and both camp directions. Check zoom, focus and the way back from map links. The free flight is confirmed. The walk past the graveyard killed a level 5 character.
3. **Finish the profession checks in the game.** Take the free flight, walk from the square to a vein that can be mined and back to the furnace. Try another vein, the eastern Embercap and Lake Thaldrin. Follow the directions without coordinates, and fish with keyboard and controller.
4. **Play the brewing quests.** The tutorial and the camp errands cover 80 gold for hops. Earn the other 140 for the 240 gold purchase before spending anything else. Follow all four Thorne quests to the hand-in. Confirm where things appear, the cask prompts, the rewards and what happens after a failure. Then check combat and dungeon objectives.
5. **Find the missing sources.** Find out what makes Rowan and Varric appear, who sell 24 items each. Find out who teaches Slippers of Speed and who gives the seven items that appear only in loot lists. Check the open boss and challenge effects before linking them. The [Coverage page](https://afallon.compendiums.org/coverage/) lists all gaps, and the [field notes](apps/site/planning-evidence.md#station-and-source-checks) say what was already tried.
6. **Check the map with a phone and a screen reader.** Repeat the browser checks on a real phone, with a screen reader and with enlarged text. `verify-map-interactions.mjs` runs only in Chromium, so check the same steps in Firefox.
7. **Make large pages faster.** Start with Gold, where one task blocks the page for about half a second. Find out how much comes from scripts and how much from layout, then repeat on slow hardware. Links must work without JavaScript and tables with the keyboard. The [earlier measurements](apps/site/planning-evidence.md#reproducing-reader-checks) are the baseline.
8. **Confirm the class advice in the game.** Talent points were checked for the Hunter at levels 4 and 5. For each class, check the starting gear, the first talent point, the party role and the first dungeon before recommending a build.
9. **Correct place outlines.** Find out why two outlines overlap at Aradia's Camp. Check the 17 places without an outline and separate real destinations from triggers. Remove the fallback grouping only when the data and saved links agree.

## Before the next game update

The evidence store, the accepted catalog, the scan plans and the game configuration were deleted from the main checkout on 11 December 2026 to free space. The published data of build 27015156 is still there. The [update procedure](.agents/skills/game-update/SKILL.md) compares a new build with that catalog and copies those plans.

Write a new configuration and new scan plans, and scan the current build again before a patch replaces it. If the patch comes first, decide how to accept a build without a catalog to compare it with. Entries 5 and 9 need this too when they change published data.

## Later

The site stores nothing about a reader. Saved map stops, checklists, the character planner and the save file reader were removed on 23 December 2026. Take up the following only after a decision to bring such tools back. Each step needs the one before it, except that the save file checks can run at any time.

The branch `wip/build-character-planner` holds an unfinished character planner from 8 December 2026, more than 100 commits behind `main`. It can store characters, share them as links, export them and plan talents. Its party and gear views are only mockups, and its browser checks are open. The removed planner is in Git before `1a89bedc`, and the removed save file reader before `440f46f7`.

1. **Character and talents.** Finish the branch: check storage in two tabs and with storage blocked, import, links in all browsers, and the character menu on the other pages. Opening a link must not change a saved character. Talents from older game data must not be moved to whatever now has their position.
2. **Party.** Pick up to four members from the 115 adventurers, and check roles and levels for a dungeon. First find out in the game which class may queue for which role, how the Dungeon Finder picks members, how it checks a tank's gear and which companions take a place. Don't show one "ready" result, because the site can't see who is available.
3. **Gear.** Equip items with their random stats, gems, enchantment, Heroic and corruption, and compare two items. First find out which ring and trinket places exist, which gem fits which socket, which items can be Heroic or corrupted, the full base stats, the order in which stats build on each other, and what counts toward the gear score. Mark a total as incomplete when a part is unknown.
4. **Save file.** Show open quests, killed bosses, missing recipes and undiscovered areas, and start a plan from a character. The file must stay in the browser tab. The [save file checks](apps/site/planning-evidence.md#save-file-checks) cover quests, kills, recipes and regions. Talents, gear and party need saves from before and after each change, with their owners' consent.
