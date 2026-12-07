# Artifact lifecycle delta

## ADDED Requirements

### Requirement: Accepted build descriptors locate the publication root

Acceptance SHALL write a `compendium.accepted-build.v2` descriptor with the publication root relative to the repository. It SHALL read v1 as a prior or rollback descriptor and require an explicit root only if the prior descriptor does not record one.

#### Scenario: An existing descriptor has no root
- **WHEN** an operator accepts a new release with a v1 prior descriptor
- **THEN** acceptance requires the publication root and records its relative path in a v2 descriptor
- **AND** clean can still read the retained v1 rollback descriptor

#### Scenario: The prior descriptor has a root
- **WHEN** an operator accepts a new release without a publication root argument and the prior descriptor is v2
- **THEN** acceptance uses the root from the prior descriptor
