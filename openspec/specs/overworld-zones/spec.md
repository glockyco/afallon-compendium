# overworld-zones Specification

## Purpose

Show the game's overworld zones as distinct places so readers can compare their authored facts and find content in the correct part of Afallon.

## Requirements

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

### Requirement: Overworld zone attribution requires verified game selection

The publication SHALL assign a mapped overworld placement to a major zone only when the verified game rule establishes the selection. It SHALL use the verified eligibility, containment, overlap ordering, and fallback behavior. A verified minor subregion SHALL provide a more specific area label without replacing the major zone. When the rule cannot establish a zone, the placement SHALL keep its map spot and have an explicit unknown-zone label. The publication SHALL NOT guess by name or proximity.

#### Scenario: Two active major regions overlap
- **WHEN** the verified game rule selects one of the containing regions at a placement
- **THEN** the placement and its content appear under that zone only

#### Scenario: A minor subregion applies inside a major zone
- **WHEN** the verified game rule selects both a major zone and a minor subregion at a placement
- **THEN** the major region owns the placement's zone content
- **AND** the minor subregion remains available as its specific area

#### Scenario: No major zone can be verified
- **WHEN** a mapped overworld placement has no verified major zone
- **THEN** the placement remains available on the map with an unknown-zone label
- **AND** it does not appear under an unrelated zone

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

### Requirement: Overworld Heroic Consoles follow verified zone selection

A Heroic Console with verified zone attribution SHALL appear on the corresponding standalone zone page and Afallon zone tab. Its Heroic Tier guide link SHALL retain the separate map spot.

#### Scenario: Mapped Heroic Console with verified major zone
- **WHEN** the verified placement selects a major zone
- **THEN** the zone page and tab show the console at its published map spot
- **AND** the Heroic Tier page links to the same spot
