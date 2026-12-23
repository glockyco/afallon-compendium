# Disposable character observations for build 27015156

On 23 December 2026 a fresh, isolated CrossOver Windows 10 bottle ran the installed Afallon build in Unity batch mode. The game used an empty LocalLow profile, guarded by a marker in that bottle. No player saves or Steam account directory were copied. The game created each character through its menu. An owned runtime probe called the game’s handlers, saved with RPGBuilderJsonSaver and read the resulting JSON. These are controlled serialization checks. They do not prove that a new character can perform these actions in the starting scene.

## Reproduced results

Four independent new characters covered class/race pairs 0/6, 1/1, 5/7 and 7/6. Each started at level 1. Each had SaveFormatVersion 1 and 132 Recipes rows. The game’s menu takes a class slot index. The resulting ClassID is the join key.

| Action | Observed evidence |
| --- | --- |
| Accept quest 55, abandon, accept again | Quests entry with questID 55 had state 0, 2, then 0. Abandonment cleared objectives. |
| Receive three units of item 356 | Objective 57 reached 3 of 3, quest state 1. |
| Turn in that quest | State 4 and level 2. State 1 still required turn-in. |
| Trigger the player kill event twice for NPC 17 | A single KilledNPCs row with npcID 17 changed killedAmount from 1 to 2. |
| Use item 338 through InventoryManager | Recipes entry ID 35 changed from known false and rank 0 to known true and rank 1. LearnedRecipes gained recipeID 35. |
| Trigger region entry for Oakenvale | DiscoveredRegions gained the exact regionName. A repeated event on three characters did not duplicate the entry. Two published shapes share that name, so neither polygon can be individually marked from this observation. |
| Return to menu and reload the second character | SaveFormatVersion, class, race, level, quests, recipes, learned recipe IDs, discoveries and kills survived the round trip. LastSavedUtc changed. |

Each successful observation series closed with a clean ownership receipt. An exploratory recipe rank-up without its talent tree threw an exception. Its result was excluded. The repeatable path above uses an actual recipe item. Application quit disconnected the final control socket before a shutdown receipt arrived. The process exited and the independent listener closed.

## Interpretation limits

- Reacceptance after abandonment is verified. Completion of a repeatable quest followed by a new cycle is unverified. The current published quest set has no repeatable flag set to true.
- SaveFormatVersion identifies the tested format. It does not identify a game patch. The reader does not infer a version from a timestamp or a talent version.
- Treat missing rows, conflicting learning fields, unsupported states, ambiguous regions and unknown IDs conservatively. Never infer undiscovered regions from omission.
- The observed paired snapshots were below 400 KiB. Earlier recorded evidence includes a registry around 102 MiB. The worker limits input to 128 MiB, nesting to 96 and each progress collection to 16,384 entries. These are resource limits, not game maxima.
- The reader uses a projection scoped to the progress page and bound to the staged build and catalog. It does not change the root manifest. Migrating the projection into a future manifest and implementing planner hand-off remain separate work.
- No talent allocation, equipment instance, currency balance, party membership, playthrough history or raw save belongs in the committed fixtures.
