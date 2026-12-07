# Proposal

## Why

Acceptance and deployment currently depend on manually copied files and separately supplied paths that can point at the wrong release. Catalog assembly also leaves a newly available unreleased seed undetected until publication.

## What Changes

- Record the accepted publication root relative to the repository in a v2 descriptor and keep reading v1 descriptors.
- Materialize the candidate from its publish run. Use the existing selection as the acceptance baseline.
- Breaking: remove the acceptance baseline argument and the deployment root argument. Deploy the accepted selection using the recorded rollback release for parity.
- Report newly available unreleased seeds as catalog warnings without blocking catalog assembly.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `game-update-workflow`: Flag newly available unreleased seeds during catalog assembly. Resolve acceptance and deployment from verified release records.
- `artifact-lifecycle`: Track the accepted publication root while retaining compatibility with older descriptors.

## Impact

Changes the compendium CLI, production staging, accepted-build contract, and update operator instructions. The current v1 descriptor needs an explicit publication root on its next acceptance.
