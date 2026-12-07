## ADDED Requirements

### Requirement: Unreleased content groups withhold their seeds

The reviewed presentation SHALL be able to name unreleased content groups. Each group SHALL have an identifier, a label, one evidence text, and at least one seed record key. The publication SHALL withhold every seed. A key SHALL NOT be both a seed and a reviewed exclusion, and SHALL NOT be a seed of two groups.

#### Scenario: Sylvan Thickets NPCs are seeds
- **WHEN** the presentation names the group Sylvan Thickets with the unplaced NPC Captain Sabine Crowe, the Briar Queen as a seed
- **THEN** no page, list row, search entry, or count includes that NPC
- **AND** the catalog still retains the record

#### Scenario: A seed repeats a reviewed exclusion
- **WHEN** a key is both a seed and an entry of the reviewed exclusion list
- **THEN** the presentation is rejected and names the key

### Requirement: Records that only withheld records provide are withheld

The publication SHALL withhold a record that a seed provides, directly or through other records, when every provider of the record is a seed, a record withheld this way, or a record that the reviewed exclusion list names. A placed or spawning world source SHALL count as a provider that is never withheld. A record with no known provider SHALL NOT be withheld for that reason.

#### Scenario: Quest given only by an unreleased NPC
- **WHEN** the seed NPC Tide-Mother Ssarith is the only giver of the quest The Tide-Mother, and that quest is the only provider of its reward item
- **THEN** the quest and the reward item are withheld

#### Scenario: Released item also sold by an unreleased merchant
- **WHEN** a seed NPC sells Major health Potion and a placed released merchant also sells it
- **THEN** Major health Potion stays published
- **AND** its page shows no row for the seed NPC

#### Scenario: Item with no known source
- **WHEN** an item has no provider in the catalog and no group seed names it
- **THEN** the item stays published

#### Scenario: Unbound loot table as a seed
- **WHEN** the group names the loot table World loot lvl 31-40, which no binding, effect, or game action rolls, and its items are otherwise rewarded only by withheld quests
- **THEN** the table and those items are withheld

### Requirement: Unreleased seeds are checked against each catalog

The publication SHALL fail and name the group and the seed when a seed has a placement, is a spawn candidate, or has a provider that is not withheld. It SHALL fail when the catalog lacks a seed key.

#### Scenario: The region ships
- **WHEN** a later catalog places the seed NPC Briarmaw in Coalway outdoors
- **THEN** the publication fails and names the Sylvan Thickets group and Briarmaw

#### Scenario: A published record starts to provide a seed
- **WHEN** a published quest starts to reward a seed item
- **THEN** the publication fails and names the group and the item

### Requirement: Published pages do not name withheld unreleased records

A published document SHALL NOT name a record that an unreleased content group withholds, with or without a link. The publication SHALL fail and name the published record and the withheld record instead.

#### Scenario: A released quest requires an unreleased item
- **WHEN** a published quest's requirement names an item that the Sylvan Thickets group withholds
- **THEN** the publication fails and names the quest and the item

### Requirement: Every catalog reference has a declared provider direction

The publication SHALL classify each reference between catalog records by whether it makes the referenced record available to players. The publication SHALL fail and name the reference family when the catalog holds a reference that has no classification.

#### Scenario: A requirement does not provide its subject
- **WHEN** a seed quest requires the published item Pumpkin
- **THEN** the requirement does not make Pumpkin a record that only withheld records provide

#### Scenario: A new reference family appears
- **WHEN** a catalog adds a reference field that the classification does not name
- **THEN** the publication fails and names the field
