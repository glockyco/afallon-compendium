# Planner Facts and Rules

## Evidence Boundary

The supported catalog baseline is Afallon 0.16.7, Steam build 27015156, accepted catalog `3cb7d335ffd5d9c5b685353b33d86ddda333552acb5b6e041b31a1a20d3b11d7`. The catalog object is `6ca77c8b8c51ac7916cba6a593b8697d3403a549f69d22351c128cbfc1596de3`. Read the catalog read-only. A publication candidate is not an accepted data update.

The accepted catalog registers the narrow purchase group, typed next-rank spend, default first rank and base grant rules. The investigations under `local/update-0-16-3/research/planner-*-confirmed-20261003.md` document detailed behavior on Steam build 25653798.

- Purchase checks the node's authored/template groups, not requirements attached to an ability or effect rank. Every mandatory predicate and every group must pass. Optional predicates require one match unless `checkCount` selects `requiredCount`.
- Ability/Bonus knowledge predicates can test membership and, when `boolBalue1` is set, compare rank with `amount1` using the authored `value` comparator. Unknown or externally acquired knowledge needs evidence, not an assumed zero.
- Each purchase spends the next authored rank's `unlockCost` from the tree's own point type. A learned-by-default ability starts at rank one without spending its first authored cost. Zero-cost nondefault ranks are purchases, not defaults.
- On the verified build, base Talent Points are `min(180, 1 + 3 * (level - 1))`. This is a base grant, not a full game-earned total. Heroic Essence's authored maximum of zero means there is no positive base cap. It is not a known zero available balance.
- Refund paths can apply modifiers. Planner reversal edits the plan and must not claim to simulate game refunds.

Missing operands or conditions, external learning and active point modifiers remain unverified. The [approved design](../../openspec/changes/build-character-planner/design.md) retains Talent Point order and final Heroic ranks separately.

## Accepted-Catalog Reconciliation

The accepted catalog defines 28 playable class/tree links and 733 nodes with 3,494 authored rank costs. The reconciliation in [task 1.4](../../openspec/changes/build-character-planner/tasks.md) covers the node index, target, position, rank count, every cost, default rank and condition links.

Human, Dwarf and Orc each offer Shieldmaster, Wizard, Necromancer, Assassin, Druid and Hunter in that authored order. Staged race documents match all 18 offers. Captured Berserker is not offered and is excluded from planner classes and linked trees. Every offered class has level bounds 1 to 60.

| Class | Trees | Nodes | Free Starting Ranks |
| --- | ---: | ---: | ---: |
| Shieldmaster | 5 | 124 | 3 |
| Wizard | 5 | 123 | 3 |
| Necromancer | 5 | 106 | 4 |
| Assassin | 5 | 134 | 4 |
| Druid | 4 | 115 | 2 |
| Hunter | 4 | 131 | 3 |

The playable scope has 693 node condition records with 705 predicates and 53 rank condition records with 37 predicates. Purchase predicates use Ability and Bonus. Rank predicates include Item, Effect, CombatState and Stat and remain use/effect conditions. Nineteen ranks are free defaults. Nine nondefault ranks have authored cost zero. Ordinary costs are 0 or 1. Heroic ranks include intermediate costs through 215. Staged class documents contain all 733 node rows and matching tree cost totals, but no `unlockCost` fields. They are not evaluator inputs.

Stellar Balance has a one-point Nature's Grasp at index 3, gated by Solar Wrath knowledge. Rooted Grasp at index 8 requires both Stellar Focus rank 4 or higher and Nature's Grasp. Templar and Verdant Restoration each have a zero-cost, nondefault Resurrect at index 1. Its rank's CombatState requirement is not a node purchase condition.

The catalog records Talent Points (start 1, authored maximum 180, level-up gain 3), Demonic bulwark looted (start 0, maximum 1, no authored gain rules) and Heroic Essence (start 0, maximum 0, no authored gain rules).

Reproduce the inventory independently with these joins, preserving authored `link_index` and `node_index`:

```sql
SELECT entity_key, kind, name, details_json FROM progression_facts ORDER BY entity_key;
SELECT DISTINCT json_extract(c.value, '$.entityKey') AS class_key
FROM progression_facts r, json_each(r.details_json, '$.offeredClasses') c
WHERE r.kind = 'races' ORDER BY class_key;
SELECT owner_key, link_index, target_key FROM progression_links
WHERE link_kind = 'talentTree' ORDER BY owner_key, link_index;
SELECT * FROM talent_nodes ORDER BY tree_key, node_index;
SELECT condition_id, semantics, source_field_path, payload_json
FROM conditions ORDER BY condition_id;
```

## Route-Scoped Payload

`compendium.static-root.v10` registers `planner`, a content-addressed reference to `compendium.static-planner.v1`. Planner facts are a route-scoped resource, not an entity kind: no browse list, search entry, fake entity page or `PAGE_DOCUMENTS` kind is added. The static resource registry and graph validate its identity, bytes, hash, schema and artwork edges. Publication measurement records it as the separate `planner` group, outside essential map bytes.

The schema is [public/planner.ts](src/public/planner.ts); projection is [publication/planner.ts](../publication/src/planner.ts). The payload contains:

- Offered races, authored class offers, offered classes and individual class level bounds. Identities that resolve to a public entity carry the existing `EntityRef` as `ref` (native key, kind, name, published slug/variant and artwork); bonus/tree/point identities without reference pages do not invent routes. The planner uses those refs for reference navigation without downloading class pages or the search index.
- Each offered class's published talent web, when available. It uses the same tree and talent anchors, positions and edges as the class page.
- Every linked tree, point key, tier/slot dimensions and every node's catalog index, authored tier/row position, kind, target name and available icon.
- One-based public ranks, every authored cost and array limit, and explicit default rank (zero, one or unknown). `rawData.rank` retains the catalog's zero-based index. `rawData` retains intermediate stat, pet and effect data; `text` retains available ability tooltip lines, including authored blank lines, and bonus tooltip text.
- `purchaseCondition` and separately labelled `useEffectCondition` on each rank. Condition IDs, source paths, selected inline/template semantics and raw groups preserve all authored predicate fields, optional thresholds and future operands. Their presence does **not** verify their behavior.
- All captured point types, starting amounts, authored maxima and raw gain rules. `baseLevelGrant` is present only when the registered rule matches the authored level grant. Full earned totals remain unverified for every type.
  `verifiedTalentRules` lists the registered rules the planner can apply to purchase conditions, costs and free defaults. Omitted rules do not verify those checks.
- Named `gaps` rather than invented costs, defaults, levels, point keys, empty known balances or supported predicate rules.

`MapDataLoader.loadPlanner(expectedIdentity?)` requests only the validated root and its planner resource, using the existing cache and hash/size/schema/build/catalog checks. Supplying the mounted page's publication identity rejects stale page context. Registry/public-page loading does not request the planner resource; planner loading does not request search, class documents or map parts.

## Public-Page Context

The root site layout projects class names and weapon types from published class documents at prerender time. Only that small summary enters public-page hydration; the header reads the browser collection after mount and never resolves saved builds through the planner payload, evaluator, search, roster or item directory. Reference context uses the same active level as comparison controls. Item context appears only for a published weapon type or a positive level requirement; currencies and materials without those facts render none. Weapon cues match published class weapon types; armor is not class-restricted, and ability cues describe published learning relations without claiming that a character has learned an ability. Heroic context reports Gear Score Not Available; the guide’s manually entered example score is separate.

Class-page “Plan a (Class)” links carry the published class key in `/planner/?class=classes%3A6` (Druid here). They open setup without selecting or replacing a character. The header’s New Character action uses `/planner/?new=1`; character creation remains an explicit setup submission. Reader-facing context links point to [Planner Help](https://afallon.compendiums.org/planner/#help), where character operations and browser-only lifetime are explained.

## Candidate Verification

The normal candidate publish command uses the accepted catalog without staging or changing its selection:

```sh
bun run compendium publish --store artifacts \
  --output local/planner-foundation-publication-27015156 \
  --plan local/update-0-16-7/publish-27015156-2.json --candidate
```

To check the candidate, compare the planner object's ranks, raw conditions and positions against the accepted catalog. Verify that `MapDataLoader.loadPlanner` requests only `publication.json` and the planner object, with no search or class documents. Unit tests cover registry-only loading, caching, hash/size/schema validation, stale page identity and mixed catalog rejection.

## Remaining Gates

- Treat a build's source catalog as part of its node identity. An index alone cannot establish that an allocation refers to the same talent in another catalog.
- An absent condition ID is `groups: null` with `condition-not-recorded`, not fabricated empty requirements. Catalog normalization can erase empty groups and unavailable templates into the same null link; consumers must establish a known-empty case from its evidence before claiming verified purchase legality. A missing referenced record instead names `condition-record-missing`.
- Missing rank facts keep `rankLimit` and `defaultRank` null; a missing point key stays null. Unknown predicates/optional thresholds keep raw operands and named gaps. Fixtures exercise these distinctions.
- Outside learning/spellbook schedules, active modifiers, full activity-earned balances and future predicate/node kinds remain unverified. Rank use/effect conditions are not purchase gates. Layout tier/row is not a level gate.
- No capture change is required to publish these catalog facts. Task 2.3 remains conditional and unchecked. Candidate staging, browser verification and official acceptance of the planner resource remain separate gates. Official acceptance needs the JSON provenance, verification, risks and rollback audit.
- Schema/projection/loader tests do not establish complete browser acceptance. The workspace's Chromium tests cover setup, reversible web/list editing at 1440/1100/390 pixels, preview isolation/adoption and export/import confirmation. Browser denial, concurrency, direct static-host transport, measured resource boundaries and official acceptance remain tracked separately in the change's tasks.
