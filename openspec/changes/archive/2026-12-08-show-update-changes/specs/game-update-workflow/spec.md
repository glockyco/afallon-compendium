## ADDED Requirements

### Requirement: New-build acceptance includes a reader comparison

A new-build update SHALL compare the candidate's published facts with the previous accepted build's retained facts before publishing.

#### Scenario: New-build candidate passes review
- **WHEN** the operator accepts a verified new-build candidate
- **THEN** its selected publication has the matching What changed page
- **AND** the accepted report identifies the comparison inputs and output

#### Scenario: Baseline is unavailable
- **WHEN** the previous accepted build's catalog or publication cannot be verified
- **THEN** the candidate cannot claim a complete comparison or replace the selected publication

#### Scenario: Publication lacks the comparison
- **WHEN** the candidate catalog passes its gate but the publication omits its update page
- **THEN** acceptance fails and the previous accepted selection remains in place

### Requirement: Reader comparison stays distinct from reconciliation

The published comparison SHALL stay distinct from operator reconciliation and the declaration comparison.

#### Scenario: An operator report identifies declaration changes
- **WHEN** the declaration comparison identifies a changed tool-facing field without a reader-facing change
- **THEN** the report can retain that evidence but the public comparison does not list the field

### Requirement: Staging requires comparison and matched news

The publication candidate SHALL contain the reader comparison and use the registered Steam item that the update report binds to the published release.

#### Scenario: News names another version
- **WHEN** the registered Steam item does not identify the release being compared
- **THEN** the candidate fails verification

### Requirement: Update report identifies comparison inputs and artifact

The update report SHALL identify both comparison inputs and the resulting resource separately from the report's installation identities.

#### Scenario: A same-build republication adds its comparison page
- **WHEN** an accepted build first publishes a comparison with an earlier game build
- **THEN** the report identifies the two game builds and their comparison inputs and output
- **AND** it preserves the same-build installation identities

