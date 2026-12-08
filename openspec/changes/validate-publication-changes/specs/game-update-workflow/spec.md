# Spec Delta

## ADDED Requirements

### Requirement: Staging reports reader-facing publication differences

Staging SHALL write a machine-readable report and a short Markdown summary comparing the candidate with the accepted publication. Both SHALL identify the publications, page counts by kind, list and home-section counts, newly missing applicable artwork and levels, duplicate visible names by kind, and page additions and removals by kind. The JSON SHALL identify the affected pages and entries. The reports SHALL remain available when this gate rejects a candidate.

#### Scenario: An expanded place catalog overwhelms the home grid
- **WHEN** a candidate expands the home grid from 17 cards to 72, introduces unillustrated cards, and presents duplicate zone names
- **THEN** the report shows the changed home and catalog counts and names the new missing art and duplicate groups
- **AND** staging refuses the unexplained differences before replacing its stage

### Requirement: Acceptance retains reviewed explanations for deployment

Staging and acceptance SHALL reject each unexplained report difference. A reviewed explanation file SHALL bind its nonempty reasons to the compared releases and exact differences. It SHALL NOT waive integrity, parity, or rendered checks. Acceptance SHALL retain the file as immutable evidence and deployment SHALL use the accepted bytes rather than operator overrides.

#### Scenario: A reviewed release intentionally increases a list
- **WHEN** staging and acceptance receive a file that explains the exact page, list, and other report differences
- **THEN** the difference gate passes without weakening other gates
- **AND** deployment uses the same accepted evidence when repeating the check

#### Scenario: The candidate differs from the reviewed pair
- **WHEN** the current candidate, baseline, or unreviewed difference does not match the reviewed file
- **THEN** staging and acceptance reject the mismatch
