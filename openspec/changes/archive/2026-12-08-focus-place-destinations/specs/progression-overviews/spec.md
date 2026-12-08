## MODIFIED Requirements

### Requirement: Places By Level

The Places overview SHALL default to the level progression view. It SHALL share home destination eligibility and include dungeons in their own group. Independent destinations without a recorded range SHALL remain in the unknown-range group. Afallon SHALL remain a separate world link and minor areas SHALL not appear as level destinations.

#### Scenario: Reader chooses a level
- **WHEN** a reader sets Your Level to a positive level
- **THEN** the level marker and matching known ranges update while other destinations remain visible

#### Scenario: Reader chooses a level that no place covers
- **WHEN** a reader chooses a level beyond the highest destination range
- **THEN** the marker moves to that level, no range is marked, and the reported maximum uses displayed destinations

#### Scenario: Place type groups
- **WHEN** the level view has ranged zones and dungeons and unranged independent destinations
- **THEN** zones and dungeons appear under plural headings with counts, and unranged destinations appear under Level Range Unknown
- **AND** Afallon is linked separately

#### Scenario: Compact phone range rows
- **WHEN** a reader views Places on a narrow screen
- **THEN** a range bar, its numeric label, and a compact map link share one line, while boss facts remain available below it

#### Scenario: Place without a map space
- **WHEN** a destination has no published map space
- **THEN** its page link remains visible without an invented map destination

#### Scenario: Published place artwork
- **WHEN** a destination has published artwork
- **THEN** its row uses that artwork as its only identity image
- **AND** a place without artwork shows one kind glyph instead of an empty image

#### Scenario: Places By Level
- **WHEN** a reader opens Places without choosing a view
- **THEN** the level progression view is shown

### Requirement: Complete Table Alternative

The Places overview SHALL retain its searchable, facet-filterable, sortable full table as a URL-addressable alternate view. It SHALL link to the complete table and to the table filtered to areas. Areas SHALL retain their published ranges and verified parent context, and all published place pages SHALL remain searchable.

#### Scenario: Reader opens the Areas link
- **WHEN** a reader chooses Areas from Places By Level
- **THEN** the table opens with the Type facet set to Region, with the filter clearable
- **AND** ranged and unranged areas are present even without map locations or activities

#### Scenario: Reader opens the table
- **WHEN** a reader opens Full Table, including via its direct URL
- **THEN** all existing filtering and sorting controls remain available and a visible link returns to By Level
