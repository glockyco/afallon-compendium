# Game update workflow delta

## ADDED Requirements

### Requirement: Acceptance restores candidates from immutable evidence

Acceptance SHALL materialize the candidate publication in the accepted publication root from the successful publish run and its referenced store objects. It SHALL use the root's current selection as the verified-update parity baseline and SHALL preserve the compare-and-swap check and rollback data.

#### Scenario: The candidate directory is absent from the accepted root
- **WHEN** acceptance receives a verified report for a candidate that exists only in the artifact store
- **THEN** it materializes the candidate root and the referenced resources and assets before staging
- **AND** it checks parity against the publication selected before acceptance

#### Scenario: There is no prior selection
- **WHEN** a publication is accepted into a root with no previous selection or descriptor
- **THEN** acceptance checks strict parity against the candidate itself and records no rollback release

### Requirement: Deployment uses accepted release records

Deployment SHALL take no publication root or parity baseline from the operator. It SHALL stage the publication selected by the accepted descriptor and verify update parity against the rollback selection's publication in the same root. If no rollback exists, it SHALL verify strict parity against the accepted publication itself.

#### Scenario: The accepted release replaced a release
- **WHEN** the operator deploys an accepted release with a rollback selection
- **THEN** deployment checks verified-update parity against the replaced publication before uploading the accepted publication

#### Scenario: Staged content differs from acceptance
- **WHEN** the current selection does not match the accepted descriptor
- **THEN** deployment refuses to upload it

### Requirement: Catalog assembly warns about newly available unreleased seeds

Catalog assembly SHALL check the unreleased content seeds in the accepted presentation against the new catalog. A seed with a placement, spawn, or published provider SHALL produce a JSON warning naming its group and key. These warnings SHALL NOT fail catalog assembly.

#### Scenario: A previously withheld seed gains a placement
- **WHEN** a new catalog gives an accepted unreleased seed a placement
- **THEN** the successful catalog command reports the seed's group and key in its JSON warnings
