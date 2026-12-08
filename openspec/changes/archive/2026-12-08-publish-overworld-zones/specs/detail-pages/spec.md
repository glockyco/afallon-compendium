## ADDED Requirements

### Requirement: Afallon tabs show published major zones

The Afallon page SHALL present one tab for each published major zone. Each tab SHALL show the available level range, lore, owned areas, and content assigned to that zone. The Afallon page SHALL retain its Places to Enter section. Other place pages SHALL keep their existing structure.

#### Scenario: An Afallon zone has published content
- **WHEN** a reader opens a major zone tab with a published level range, lore, and assigned content
- **THEN** the tab shows the zone's level range, lore, owned areas, and content
- **AND** other major zones stay in separate tabs

#### Scenario: A placement lies in several regions
- **WHEN** a placement in overlapping regions is assigned to one major zone
- **THEN** the placement appears only in its selected zone

### Requirement: Afallon tabs use shared page navigation

Afallon zone selection SHALL use the `tab` query parameter and the shared page navigation behavior.

#### Scenario: Direct link to a zone
- **WHEN** a reader opens or reloads a valid zone link on Afallon's place page
- **THEN** the linked tab is selected
- **AND** the section navigation reflects the visible sections according to the existing detail-page rule

### Requirement: Eligible unmapped scenes remain discoverable

A scene eligible for publication SHALL remain in Places and search when its map or scene-owned placements are missing. Its captured level range and lore SHALL remain visible when available. A reviewed exclusion or unreleased-content group SHALL still withhold the scene.

#### Scenario: An unmapped scene has published area content
- **WHEN** a published scene without a map has lore and content from matching published Afallon area records
- **THEN** the scene remains in Places and search and the page still shows its lore and content

#### Scenario: A reviewed policy withholds an unmapped scene
- **WHEN** the current presentation withholds an unmapped scene
- **THEN** it does not appear in Places, search, or an Afallon zone tab

### Requirement: Places distinguish missing maps from missing content

Places and place pages SHALL distinguish a missing map from missing published content. A scene without a map SHALL have no map action. A scene with published content SHALL NOT be labeled as having no content even if it has no map or scene-owned placements.

#### Scenario: A scene lacks both map and content
- **WHEN** a published scene has neither a map nor published content
- **THEN** Places and its page show both gaps and no map action

#### Scenario: A scene lacks only a map
- **WHEN** a published scene has content but no published map
- **THEN** Places and its page report only the map gap and offer no map action

