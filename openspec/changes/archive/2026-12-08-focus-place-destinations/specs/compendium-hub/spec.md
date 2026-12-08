## MODIFIED Requirements

### Requirement: Level entry uses published place facts

The hub SHALL show ranges only for displayed destinations with a recorded range. The remembered level SHALL mark matches in both the places and dungeon sections without recommending one as best. The hub SHALL check both sections for matches and for the highest recorded level.

#### Scenario: Place has a published level range
- **WHEN** a displayed destination has a published range
- **THEN** the hub shows its recorded range beside its page link without saying the place is best

#### Scenario: Place has no level range
- **WHEN** a place has no published range
- **THEN** its page remains reachable through Places and the hub invents no range

#### Scenario: Reader enters a character level
- **WHEN** a reader enters a level on the hub
- **THEN** the matching tiles in each section come first and carry a mark

#### Scenario: Reader enters a level that no place covers
- **WHEN** a reader steps the level beyond the highest displayed range
- **THEN** the control accepts it up to the character cap and reports the uncovered level

#### Scenario: Level entry uses published place facts
- **WHEN** a published place has no recorded level range
- **THEN** the hub shows no level range for it

#### Scenario: Only a dungeon covers the reader's level
- **WHEN** the remembered level is covered by a displayed dungeon and no other displayed destination
- **THEN** the dungeon is marked and no uncovered-level explanation appears

#### Scenario: No displayed destination covers the level
- **WHEN** the reader enters a level not covered by either section
- **THEN** no tile is marked and the hub reports the highest level across both sections

### Requirement: Ranged places appear as informative tiles

The hub SHALL share destination eligibility with Places By Level. It SHALL show each ranged major overworld zone and ranged independent non-dungeon place as a tile, with its published range, page link, and available creature and quest counts. When no artwork is available the tile SHALL omit the empty art frame. Dungeons SHALL have a separate section. Afallon SHALL remain accessible as the world overview, not as a destination tile.

#### Scenario: Ranged places appear as informative tiles
- **WHEN** a non-dungeon destination has a published range
- **THEN** its tile shows the recorded range, page link, and available counts and artwork

#### Scenario: Ranged camp in a major zone
- **WHEN** both a major zone and its camp have published ranges
- **THEN** the zone gets a tile and the camp remains reachable in the Places table, search, and its zone rather than getting a tile

#### Scenario: Destination lacks artwork or activities
- **WHEN** an independent place has a published range but has no artwork or recorded activities
- **THEN** its tile still shows the recorded range and page link without a blank image well
