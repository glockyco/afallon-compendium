# Proposal

## Why

The NPC and effect pages show the authored pet duration as a time limit for roster invitations. A runtime trial and the game's recruitment behavior show that these invitations have no timer.

## What Changes

- Say that inviting a roster adventurer adds them to your party with no time limit. Keep the link to the invitation effect.
- Omit Pet Duration from roster invitation effects. Keep it for other Pet effects and retain the authored catalog values.
- Move the invitation correction out of `plan-party` so it does not depend on the party planner.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `detail-pages`: Describe the effective invitation lifetime on NPC and effect pages.

## Impact

NPC and effect document projection and rendering change. The Adventurers guide rule is registered separately with the other new rules. This change does not accept or deploy a publication.
