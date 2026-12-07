## 1. Contracts

- [ ] 1.1 Add `compendium.publication-presentation.v3` with `unreleasedContent` groups (id, label, evidence, seeds) and remove v2 from the publish path. Validation rejects an empty group, a repeated group id, a key that is a seed twice, and a key that is both a seed and a reviewed exclusion. Verify with contract tests for each rejection.
- [ ] 1.2 Add `compendium.static-exclusions.v2` (reason `unreleased-content`, group id, `seed` or `dependent` role) and raise the static root version to reference it. Update `staticResourceEdges`, the graph check in `graph.ts`, `selection.ts`, `publication-graph.ts`, `accept-update.ts`, and `application.ts`. Verify with `bun run check` and the existing contract, graph, selection, and accept-update tests updated to the new versions.

## 2. Provider graph

- [ ] 2.1 Add a publication module that declares every reference family of `CatalogRelations` and `CatalogFacts` as a provider edge with its owner field or as a non-provider reference, and that fails and names the path of any catalog key outside a declared family. Verify with one fixture test per provider family and a test that an undeclared path fails.
- [ ] 2.2 Compute the dependents of the seeds as the greatest set that only withheld records provide, with placements and spawn candidates as world providers. Verify with tests for a quest only a seed NPC gives and its reward, a released item a placed merchant also sells, an item with no provider, a cycle only seeds reach, a seeded unbound loot table, and a record whose other provider is a reviewed exclusion.
- [ ] 2.3 Check each seed: present in the catalog, no placement, no map space for a scene, not a spawn candidate, and no provider outside the withheld set. Each failure names the group and the seed. Verify with one test per failure.

## 3. Publication

- [ ] 3.1 In `buildStaticPublication`, compute the withheld set before NPC page grouping, and pass one set of withheld keys to grouping, map shards, references, documents, lists, search, and the tooltip audit. Write the v2 exclusions resource with roles and groups. Verify with a publication test in which a seed NPC, its quest, and its reward item have no page, list row, search entry, or count, and a shared item keeps its other source.
- [ ] 3.2 Record reference requests for records that a group withholds during projection and fail with each pair of published record and withheld record. Verify with a test in which a published quest's requirement names a withheld item.
- [ ] 3.3 Update the entity identity and exclusion comments in `exclusions.ts`, `build.ts`, and `resources.ts` to describe groups and dependents. Verify by reading the changed comments against the specs.

## 4. Staging parity

- [ ] 4.1 Read v1 and v2 exclusions resources by field shape. Excuse a missing baseline key only for a reviewed exclusion or a seed, and report a key that only a dependent covers with its group. Verify with parity tests for a seed removal, a dependent-only removal, and a v1 baseline.

## 5. Operator workflow

- [ ] 5.1 Add `tools/update/list-unreleased-candidates.ts` that lists new records with no world provider since the accepted catalog and, for given seeds, prints the withheld set and every new record outside it, using the publication module. Verify by running it on the 0.16.7 candidate catalog `3cb7d335` against the accepted catalog `d5b0b4b3`.
- [ ] 5.2 Update step 6 of `.agent/skills/game-update/SKILL.md` to say when a group is needed, how to author it with the tool, and that a shipped region fails the publication until its group is removed. Verify that the documented command runs as written.

## 6. Integration

- [ ] 6.1 Run `bun run check`, `bun run check:dependencies`, `bun test ./packages ./apps`, and `openspec validate exclude-unreleased-content --strict`.
- [ ] 6.2 Author the 0.16.7 presentation v3 with the groups Sylvan Thickets and Stonefield Basin from the reviewed candidate list, register it, republish the 0.16.7 candidate, and stage it against the accepted publication. Verify that every new 0.16.7 record except Shadow Ambush is withheld or explained, that the 19 released items that seed records sell or reward keep their other sources, and that parity passes.
- [ ] 6.3 Check the staged site at 1440 and 390 px: no Sylvan quest, NPC, or item in search, lists, or the hub counts, and Major health Potion, Gold, and the Adventurer's Supply Pack without rows for Sylvan records. Record the run IDs in `update-game-0-16-7`.

## Workflow follow-up

- Continue `update-game-0-16-7` from its update report and acceptance after this change lands.
- Archive this change after its review.
