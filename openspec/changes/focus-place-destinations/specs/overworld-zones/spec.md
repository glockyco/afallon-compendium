## MODIFIED Requirements

### Requirement: Overworld zones follow captured region types

The publication SHALL use captured region types to identify major zones and publish each eligible region template as a distinct place, respecting exclusions and withholding. It SHALL show each minor area under its verified parent even without mapped geometry or activities and disclose missing geometry. Unknown owners SHALL remain unassigned. The publication SHALL NOT infer a region's type or owner from its name or size.

#### Scenario: Major zone and owned area
- **WHEN** a captured major region owns a captured minor subregion
- **THEN** both regions have distinct place references and the area appears in the owner's areas
- **AND** a verified same-destination scene does not duplicate the major region page

#### Scenario: Region lacks a mapped instance
- **WHEN** an eligible captured region template has no mapped instance
- **THEN** the region remains reachable without a map action
- **AND** its page says "This place is not marked on the map."

### Requirement: Overworld area links open the correct zone

An NPC or quest location in Afallon with a verified major zone SHALL link to the zone tab on the Afallon place page. Its specific area and map spot SHALL remain available. Links SHALL select the zone through `tab`, restore the same selection after reload, and continue to accept previously published zone tab addresses after consolidation.

#### Scenario: NPC in an owned subregion
- **WHEN** an NPC stands in a minor subregion of a selected major zone
- **THEN** its area link opens the major zone tab
- **AND** its specific area name and map location remain accessible

#### Scenario: Quest at several zones
- **WHEN** a quest has start or objective locations in two major zones
- **THEN** each location links to its own major zone tab
- **AND** the quest does not collapse the locations into one unlinked name

## ADDED Requirements

### Requirement: Overworld Heroic Consoles follow verified zone selection

A Heroic Console with verified zone attribution SHALL appear on the corresponding standalone zone page and Afallon zone tab. Its Heroic Tier guide link SHALL retain the separate map spot.

#### Scenario: Mapped Heroic Console with verified major zone
- **WHEN** the verified placement selects a major zone
- **THEN** the zone page and tab show the console at its published map spot
- **AND** the Heroic Tier page links to the same spot
