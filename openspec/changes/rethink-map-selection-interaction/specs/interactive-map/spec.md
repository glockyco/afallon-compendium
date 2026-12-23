## ADDED Requirements

### Requirement: Spot navigation stays in place while stepping

When a selection has several published spots, its Previous and Next controls SHALL occupy a fixed position in the selection presentation that does not depend on the height of the selected spot's facts. Stepping SHALL NOT move either control on screen. Previous on the first spot and Next on the last spot SHALL wrap to the opposite end, and neither control SHALL be disabled while two or more spots exist. A selection with exactly one spot SHALL NOT show the stepper.

#### Scenario: A reader steps through spots with different facts
- **WHEN** a reader presses Next repeatedly through ten spots whose answers differ in length
- **THEN** the Previous and Next controls stay at the same screen position after every step

#### Scenario: A reader steps past the last spot
- **WHEN** the last of several spots is selected and the reader presses Next
- **THEN** the first spot becomes selected and the stepper reports spot 1

#### Scenario: An entity has one spot
- **WHEN** the selected entity has a single published spot
- **THEN** no spot stepper is shown

### Requirement: Selection presentation can be set aside without losing the selection

The reader SHALL be able to collapse or dismiss the selection presentation while keeping the selected spot, its highlight and its URL state. A collapsed presentation SHALL leave a small visible cue of the selected spot from which the full presentation can be restored. Closing the selection SHALL remain a separate, explicit action that clears it. Collapsing, restoring and closing SHALL NOT move the camera.

#### Scenario: A reader collapses the presentation
- **WHEN** a spot is selected and the reader collapses the selection presentation
- **THEN** the marker stays selected and highlighted, the URL keeps the selection, and a small cue names the selected spot

#### Scenario: A reader restores the presentation
- **WHEN** the presentation is collapsed and the reader activates the cue
- **THEN** the same spot's answer is shown again without a camera change

### Requirement: Place selections answer what the place is

Selecting a place, including a dungeon or zone reached from a place page's Show on Map, SHALL show a kind-specific answer built from the place's published facts, such as its level range, the area it lies within, its bosses and its services. A place selection SHALL NOT show an empty body.

#### Scenario: A reader follows Show on Map from a dungeon page
- **WHEN** a reader opens Barrowdeep's Show on Map link
- **THEN** the selection names Barrowdeep and shows its published level range, containing area and bosses with links
- **AND** no part of the presentation is an empty section

### Requirement: Phone search hands off to the selected spot

On a phone, selecting a spot from map search, by Enter or by activating a result, SHALL close the map controls so the selected marker and its answer are visible without a separate dismissal.

#### Scenario: A phone reader searches and presses Enter
- **WHEN** a phone reader opens the map controls, searches for Skywarden and presses Enter
- **THEN** the controls close, the selected marker is visible, and its answer is shown

### Requirement: Search without results does not show a stale answer

When the current search matches no map spots, the map SHALL NOT present a previous selection's answer as if it belonged to the current search. Enter on a search with no results SHALL NOT keep or change a selection silently; the reader SHALL see that nothing matched.

#### Scenario: A reader replaces a matching search with one that matches nothing
- **WHEN** Bandit is selected from a search and the reader changes the query to one with no map results
- **THEN** the map states that no spots match
- **AND** the Bandit answer is not shown beside the empty result as the answer to the new query
