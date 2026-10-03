## ADDED Requirements

### Requirement: Inbound item links frame their published spots

A map link naming an item without an explicit camera view SHALL frame the item's published source spots, or the linked source row's spots when supplied, no closer than the map imagery's available detail. A valid item link SHALL list and show its published sources even if their marker categories are otherwise hidden. A link to a place or a specific gathering node place SHALL frame its published spots when available. An explicit camera view SHALL remain authoritative. Changing selections after arrival SHALL NOT reposition the live camera.

#### Scenario: A reader follows an item source link
- **WHEN** an item page opens the map with its item key and no explicit camera coordinates
- **THEN** the camera frames the item's published source spots rather than the whole world
- **AND** a linked source row narrows the frame to that row's spots when specified
- **AND** the linked sources remain in the results when their ordinary marker categories are hidden

#### Scenario: A reader follows a place link
- **WHEN** a place or gathering node place link names published spots without explicit camera coordinates
- **THEN** the map frames those spots without zooming beyond the imagery detail

### Requirement: Dense highlights preserve individual markers

Highlights for several nearby sources SHALL remain distinguishable without accumulating an opaque patch over the map or hiding marker icons. The same readable emphasis SHALL work at the default and close zoom levels.

#### Scenario: An item has many nearby sources
- **WHEN** an item link highlights several sources close together
- **THEN** their individual markers remain visible and the combined highlight does not form an opaque white area

### Requirement: Map results stay available while panning

Camera gestures SHALL NOT add or remove entries from the keyboard-accessible results list. For a list larger than its initial rendered portion, the reader SHALL be able to reveal more spots without a category or camera change until every matching spot is reachable.

#### Scenario: A reader pans with search results open
- **WHEN** a reader pans or zooms with the results list open
- **THEN** the listed spots remain in place instead of appearing or disappearing with the viewport

#### Scenario: More spots match than are initially rendered
- **WHEN** a result list exceeds its initial rendered portion
- **THEN** the reader can reveal the remaining matching spots and select them by keyboard

#### Scenario: Search starts on input focus
- **WHEN** the reader focuses search while its published index is loading
- **THEN** feedback appears beside or inside the search input without changing the input's height or adding a shifting results paragraph

## MODIFIED Requirements

### Requirement: Production selections keep the map full width

Production SHALL offer a public selection panel with the selected spot's player-facing facts, map name, published page link when available, other published spots of the same entity, and independently selectable members at precisely the same position. The panel SHALL NOT expose raw document data, coordinates, development detail, or authoring controls. On desktop a permanently reserved right-hand column SHALL prevent selection from resizing or shifting the map; on phones the panel SHALL open as a bottom sheet without covering the selected marker or changing the map viewport. Closing the panel SHALL leave the camera untouched. Selection, filtering, hover, search, and URL state SHALL continue; a stale or failed selection SHALL explain the problem and offer clear or retry. Keyboard selection SHALL focus the panel and Escape SHALL close it and return focus to the selection origin.

#### Scenario: A production reader selects a marker
- **WHEN** a marker is selected in production
- **THEN** the map retains its selection, highlight, and URL state
- **AND** the public panel shows the selected spot without changing the map viewport or camera

#### Scenario: A stale link is opened in production
- **WHEN** the selected placement is absent from the publication
- **THEN** the map explains the missing selection and offers to clear it
- **AND** it does not select an unrelated placement

#### Scenario: A reader navigates an entity's spots
- **WHEN** an entity has several published spots and the reader chooses Previous or Next in the panel
- **THEN** the selected spot changes in a deterministic published order while the camera remains under the reader's control

#### Scenario: A phone reader steps between spots
- **WHEN** a reader uses Previous or Next in the phone sheet
- **THEN** the selected spot's facts remain visible with its title while the spot navigation stays usable

#### Scenario: An item link has no selected spot
- **WHEN** a reader opens an item source link before choosing a map spot
- **THEN** the panel identifies the item whose sources are displayed and counts the matching published spots
- **AND** selecting one source shows that spot's facts while retaining the item's source context

#### Scenario: A reader selects an overlapping spot
- **WHEN** several published spots share exactly one position
- **THEN** each member is separately selectable from the panel and by keyboard

#### Scenario: A phone reader closes a selected spot
- **WHEN** the public sheet is open and the reader presses Escape
- **THEN** the sheet closes and focus returns to the originating control when it remains available
- **AND** the selected marker was never hidden by the sheet
