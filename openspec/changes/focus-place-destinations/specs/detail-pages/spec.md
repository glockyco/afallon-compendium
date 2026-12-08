## MODIFIED Requirements

### Requirement: Place answers include artwork and descriptions

A place's artwork and description SHALL be part of its answer. Where an eligible scene and region are verified as the same destination, the canonical place SHALL retain the scene's published artwork and lore when the region lacks those facts. The region SHALL own its authored range and guide flag, areas, and mapped placement scope.

#### Scenario: Place answers include artwork and descriptions
- **WHEN** a place page has artwork and a description
- **THEN** both are part of the answer

#### Scenario: Region provides mapped scope and the matched scene provides artwork and lore
- **WHEN** the verified region has no artwork or description and its matched scene has both
- **THEN** the destination shows the scene's artwork and description alongside the region's verified creatures, quests, and areas
