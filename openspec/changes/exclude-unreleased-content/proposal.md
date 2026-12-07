## Why

Afallon 0.16.7 ships the database records of the Sylvan Thickets region, which the patch notes say did not ship: 106 NPCs, 50 quests, 74 tasks, 105 items, 19 loot tables, and the effects, stats, and abilities they use. No player can reach any of them. The reviewed exclusion list can only withhold records one at a time, with a per-kind check that quests, tasks, and loot tables lack. It has no way to withhold everything that only unreleased content provides. Publishing the region now would show quests, vendors, and gear that the game does not offer.

## What Changes

- The reviewed presentation can name unreleased content groups. A group names its seed records and one evidence text for the whole group, such as Sylvan Thickets with its 106 NPCs and its unbound level 31-40 world loot table.
- Publication withholds each seed and every record that only withheld records provide, such as a quest that only an unreleased NPC gives and an item that only that quest rewards. A record that any published record or placed world source also provides stays published, without its rows for withheld records. A record with no known provider at all stays published, as before.
- Each seed is checked again on every publication. A seed that gains a placement, a spawn, or a provider outside the withheld records fails the publication and names its group, so a shipped region cannot stay hidden.
- Publication fails when a published page would name a withheld unreleased record, even as plain text.
- Publication fails when the catalog holds a reference whose provider direction is not declared, so a new kind of reference cannot quietly change what is withheld.
- Staging parity accepts a missing baseline record only when a reviewed exclusion or a seed names it. A record that only the cascade withholds cannot remove published content without review.
- **BREAKING**: the presentation input moves to `compendium.publication-presentation.v3`, the exclusions resource to `compendium.static-exclusions.v2`, and the publication root to the next root version. A v2 presentation is not accepted.
- The 0.16.7 candidate is republished with a Sylvan Thickets group.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `entity-identity`: withholds unreleased content groups and the records that only they provide, re-checks seeds, and forbids naming withheld unreleased records on published pages.
- `game-update-workflow`: staging parity tells reviewed removals from records that only the cascade withholds.

## Impact

- Contracts: `packages/contracts/src/public/resources.ts` (presentation, exclusions resource, root), the graph check in `packages/contracts/src/public/graph.ts`, and their tests.
- Publication: `packages/publication/src/exclusions.ts`, a new provider graph module, `build.ts`, `index-resources.ts`, `application.ts`, and the reference resolution in `references.ts`.
- Staging: `apps/site/scripts/publication-parity.ts`, `stage-publication.ts`, and the site's root schema version checks.
- Operator workflow: the game-update skill step that registers the presentation, and a tool that lists seed candidates for review.
- The `build-character-planner` work branch also raises the root version and must rebase onto this change.
- The 0.16.7 update (`update-game-0-16-7`) waits for this change before acceptance.
