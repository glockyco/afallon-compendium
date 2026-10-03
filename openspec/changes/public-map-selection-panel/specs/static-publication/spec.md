## MODIFIED Requirements

### Requirement: Detail and authoring controls remain development-only

The map SHALL render a public selection panel containing player-facing facts and links from the static publication in production and development builds. Its development selection-inspection content, raw published document and placement JSON, coordinates, and authoring controls SHALL be visible only in development builds. Production SHALL retain map selection and links to prerendered entity detail pages without exposing the development inspector or authoring controls.

#### Scenario: A production reader selects a marker
- **WHEN** a marker is selected in a production build
- **THEN** the map retains its selection and offers a public selection panel with a link to the entity's published page when one exists
- **AND** the development inspection content and authoring controls are unavailable

#### Scenario: A developer selects a marker
- **WHEN** a marker is selected in a development build
- **THEN** the public selection panel also offers development inspection of the published placement and document
- **AND** the development authoring control remains available
