## MODIFIED Requirements

### Requirement: Detail and authoring controls remain development-only

The map SHALL render a public selection panel containing kind-specific player-facing facts and links derived from the selected placement and verified relations in the static publication in production and development builds. An item-source selection SHALL resolve the selected item's exact published source row and placement IDs before showing that row's chance, quantity, restrictions, and event denominator; missing associations SHALL remain absent rather than be inferred from category, labels, or co-location. Page-less objects SHALL still show any verified placement and reverse-lookup facts without inventing a document or page link. Its development selection-inspection content, raw published document and placement JSON, coordinates, and authoring controls SHALL be visible only in development builds. Production SHALL retain map selection and links to prerendered entity detail pages without exposing the development inspector or authoring controls.

#### Scenario: A production reader selects a marker
- **WHEN** a marker is selected in a production build
- **THEN** the map retains its selection and offers a public selection panel with a link to the entity's published page when one exists
- **AND** the development inspection content and authoring controls are unavailable

#### Scenario: A developer selects a marker
- **WHEN** a marker is selected in a development build
- **THEN** the public selection panel also offers development inspection of the published placement and document
- **AND** the development authoring control remains available

#### Scenario: A published source row names a container spot
- **WHEN** a reader follows an item's container source row to a published placement
- **THEN** the public panel shows that item's source-row chance and quantity per open using only the row's exact placement IDs
- **AND** other items from the same container remain secondary and no unrelated coincident container inherits the row

#### Scenario: A selected marker has no standalone page
- **WHEN** a container or travel point has a published placement but no entity document or verified destination relation
- **THEN** the public panel shows its supported placement and matched source facts, without a fabricated page or travel destination
