## MODIFIED Requirements

### Requirement: Same-name places use place facts

Distinct same-name places SHALL use type, parent, closed level range, or entrance area with an ordinal. A matching name alone SHALL NOT establish place identity.

#### Scenario: Same-name places use place facts
- **WHEN** two distinct same-name places are distinguished by different parents
- **THEN** their qualifiers use their parents

## ADDED Requirements

### Requirement: Verified place consolidation retains public addresses

The publication SHALL consolidate a scene and a region only through an explicit reviewed pair that verifies they represent the same reader destination. It SHALL retain both source identities in the catalog and publish the canonical region reference at the established short scene URL. The redundant region URL SHALL redirect permanently to the canonical page. Incoming entity and map spot links SHALL remain usable.

#### Scenario: Reader opens either address of a reviewed pair
- **WHEN** a reader opens the previous scene URL or the previous qualified region URL
- **THEN** the short scene URL serves the canonical region and the previous qualified region URL redirects to it

#### Scenario: Unreviewed same-name area and scene
- **WHEN** a separate area and scene have the same authored name and no verified identity pair
- **THEN** their pages and search references remain separate
