## MODIFIED Requirements

### Requirement: Missing baseline keys require reviewed exclusions

The parity gate SHALL accept a missing baseline key only when the reviewed exclusion list of the candidate or a seed of one of its unreleased content groups names that key. A key that the candidate withholds only because withheld records provide it SHALL NOT excuse the missing key.

#### Scenario: Missing baseline keys require reviewed exclusions
- **WHEN** A baseline key is missing and the candidate's reviewed exclusion list does not name it.
- **THEN** The parity gate does not accept the missing key.

#### Scenario: A seed leaves the publication
- **WHEN** a baseline NPC key is missing and the candidate names it as a seed of an unreleased content group
- **THEN** the parity gate accepts the removal

#### Scenario: The cascade would withdraw released content
- **WHEN** a baseline item key is missing and the candidate withholds it only because a seed is its only remaining provider
- **THEN** the parity gate does not accept the missing key and names the item and the group
