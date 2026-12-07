## Context

See `proposal.md` for the motivation.

The reviewed exclusion list lives in the presentation input (`compendium.publication-presentation.v2`, `packages/contracts/src/public/resources.ts:355-370`). Each entry names one catalog key, a reason, and evidence. `buildStaticPublication` turns the list into one `excluded` set (`packages/publication/src/build.ts:79-82`). That set leaves NPC page grouping before the map shards are built, and `generateIndexResources` uses it for relation filtering, references, documents, lists, search, and tooltip audits (`packages/publication/src/index-resources.ts:278-356`). `assertExclusionEvidence` re-checks each entry with one check per kind, and quests, tasks, and loot tables have none (`packages/publication/src/exclusions.ts:55-205`). A reference to an excluded record resolves to plain text (`references.ts:382-436`). The static exclusions resource lists keys and reasons for staging parity (`build.ts:118-125`, `apps/site/scripts/publication-parity.ts:199`).

The archived change `correct-published-records` set two rules that this design keeps. Exclusion is an editorial decision of the presentation input, not a catalog or site filter. A missing source is never evidence, because source capture is incomplete. The 116 items without a known source stay published, and the Items list hides them by default.

In the 0.16.7 candidate catalog `3cb7d335`, the Sylvan Thickets records reach the rest of the catalog in three ways:

- Released records that seed NPCs also provide. Seed merchants sell 17 released items, such as Major health Potion and Pumpkin pie. Seed quests reward Gold and the Adventurer's Supply Pack.
- A table with no source. The loot table World loot lvl 31-40 has no world loot binding, no owner, and no effect that rolls it. Seed quests also reward its 11 items.
- Quest items with no source. Quest items such as Grey Sap have no source except the objectives of seed quests.

No condition of a released record names a new record.

## Goals / Non-Goals

**Goals:**
- One reviewed decision per unreleased group, which a later catalog re-checks and which removing restores in full.
- Derive the dependents from the catalog, so no list of quests, tasks, items, or tables is maintained by hand.
- Never withdraw released content without a reviewed key, and never treat a missing source as evidence.

**Non-Goals:**
- No cascade from other exclusion reasons. A test record does not withhold what it alone provides.
- No reader-facing notice about withheld content.
- No change to the scan, the catalog, coverage accounting, or map placements.
- No redirects.

## Decisions

### Groups of seeds in the presentation input

Presentation v3 adds `unreleasedContent: [{ id, label, evidence, seeds: string[] }]` beside `exclusions`. The group is the editorial unit: one evidence text states why the content has not shipped, for example the patch notes and the `CoalwayOutdoorsMigration.SylvanMerged = false` constant. The seeds are the records where the group enters the catalog: NPCs that are not placed or spawned, scene records, and tables that nothing rolls. Contract validation rejects an empty group, a repeated group id, a key that is a seed twice, and a key that is both a seed and a reviewed exclusion.

Alternatives:
- One exclusion entry per record with a new reason. That would need 367 hand-kept entries, per-kind checks for quests, tasks, and loot tables, and a record-by-record undo when the region ships.
- A region field on records. The catalog has no such link: only 10 of the 367 records name the Sylvan Thickets scene.

### Withhold what only withheld records provide

The publication builds a provider graph. An edge `A → B` means that A makes B available to a player: a giver provides its quest, a quest its tasks, rewards, and the items its objectives ask for, a merchant its stock, a drop owner its table and items, an ability the effects it applies, an item its use abilities and effects, a class its trees and starting gear. Placements and spawn candidates are world providers that are never withheld.

Let `W` be the seeds plus the reviewed exclusions. The dependents are the greatest set `D` within the records that seeds reach, excluding `W` and records with a world provider, such that every provider of each member is in `W ∪ D`. The computation starts from everything the seeds reach and repeatedly drops any record with a provider outside `W ∪ D`. A cycle that only seeds reach is withheld. A record with no provider is never reached from a seed, so it stays, which keeps the missing-source rule. In 0.16.7, the seeds would be the 106 NPCs, the Sylvan Thickets scene, and the unbound World loot lvl 31-40 table. A partial walk over drops, stock, quests, and loot bindings already reached 328 of the 367 new records. The rest come through objectives, abilities, and effects, which the full graph covers.

This is the same subtraction that the Ancient Kingdoms compendium uses (`ancient-kingdoms-mods/build-pipeline/src/compendium/redactions/closure.py`). Its roots are released zones. Afallon's seeds are unplaced, so the walk starts at the seeds instead.

Alternative: withhold every record that no released root reaches. That would withhold the 116 items without a known source, against the missing-source rule, and it needs a complete list of root kinds.

### Classify every reference family

The graph is built from `CatalogRelations` and `CatalogFacts`. A table declares each reference family by its normalized path, for example `relations.vendors: npc → item` or `facts.items[].actionAbilities[].ability`. Each family is either a provider edge with its owner field or a non-provider reference: requirements, conditions, costs, materials, turn-in NPCs, and objective targets that are not items.

Before building the graph, the publication walks both structures and collects the path of every value that equals a catalog key. It fails on a path that the table does not declare, so a new contract field cannot silently add or drop an edge. Ancient Kingdoms declares the direction of each foreign key in `redactions/references.py` the same way.

Alternative: hand-pick the relations that matter. A missed provider family could withhold a released record without any signal.

### Compute the withheld set once, before page grouping

`buildStaticPublication` queries the facts, relations, and spawn candidates once, before `pagesOfRecords`. It computes the dependents, checks each seed, and passes the existing code one combined set of withheld keys. Grouping, map shards, references, documents, lists, search, and the tooltip audit then work as for reviewed exclusions today. The graph check still rejects a placement that names a withheld key.

A seed check fails with the group and the seed when the seed is missing from the catalog, has a placement or a map space, is a spawn candidate, or has a provider outside the withheld set.

### Fail when a published page names a withheld unreleased record

The reference resolver records each request for a record that a group withholds. Document projection attributes the requests to the record it is projecting. The publication fails and lists the published record and the withheld record of each pair. Plain text, as for other exclusions, would still show unreleased names, so it is not enough. Relation rows are filtered before projection, so a shared merchant item does not trigger the check.

### Exclusions resource v2 and the root

`compendium.static-exclusions.v2` lists each withheld key with its reason. Unreleased entries carry `reason: "unreleased-content"`, the group id, and `role: "seed" | "dependent"`. The root references v2, so the root version increases, together with `selection.ts`, `accept-update.ts`, `publication-graph.ts`, and `application.ts`. Parity reads a baseline v1 resource by field shape, and its entries count as reviewed.

Parity excuses a missing baseline key only for a reviewed exclusion or a seed. A dependent never excuses one, so a misclassified edge or an uncaptured source cannot withdraw released content without review.

### Seed candidates for review

`tools/update/list-unreleased-candidates.ts CANDIDATE_CATALOG ACCEPTED_CATALOG` lists the records that are new since the accepted catalog and have no world provider: NPCs that are not placed or spawned, scenes without a placement or map space, and tables that nothing rolls. It then runs the publication's own dependent computation for the chosen seeds and prints the withheld set and every new record outside it. The operator reviews both lists and writes the group. The tool reuses the publication module, so its preview equals what publish withholds.

## Risks / Trade-offs

- A provider family can be misclassified, so a released record loses its only provider edge. Each provider family has a fixture test, and parity rejects the removal of any baseline record that only the cascade withholds.
- A record new in the same build can have an uncaptured released source and a seed provider. The candidate tool lists every new record that the group withholds and every new record outside it, and the update review compares both with the patch notes.
- The reference walk can be slow on the full catalog. It reads the facts and relations once, and a timing of the 0.16.7 publish before and after shows the cost.
- The `build-character-planner` branch also raises the root version. Whichever change lands second rebases and takes the next version.

## Migration Plan

1. Land the contracts, the provider graph, the checks, parity, the tool, and the skill update on `main`.
2. Author the 0.16.7 presentation v3 from `local/update-0-16-7/presentation-27015156-1.json`. Sylvan Thickets becomes a group whose seeds come from the reviewed candidate list. Stonefield Basin becomes a group with its scene record as the seed. Both leave the reviewed exclusions.
3. Republish the 0.16.7 candidate, stage it against the accepted publication, and continue `update-game-0-16-7` from its browser check.

Rollback: the accepted 0.16.3 publication stays selected until the 0.16.7 acceptance, and a later rollback reselects a publication with the older root schema.
