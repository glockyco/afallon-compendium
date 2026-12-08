# Proposal

## Why

Race pages show where a character starts and which classes it can choose, but not the race's authored stat contributions. Readers should be able to compare them without mistaking missing scan data for zero or a race contribution for the character's total.

## What Changes

- Add a Stats table to race pages with linked stats, starting values and gains per level, using the class page's layout and formatting.
- Reuse the class stat calculation for supported authored contributions. Do not present an unverified template choice, mixed-unit total, or combined race and class baseline as a game rule.
- Publish the table from reviewed race evidence. Omit the table when nothing can be shown and distinguish missing evidence from captured zero contributions.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `detail-pages`: Race pages show evidence-backed starting stat contributions and gains per level.

## Impact

Catalog race progression facts, the versioned race document, its publication projection, and the race detail page change. Review the existing capture before staging the public page. This change does not add a player stat evaluator or change class or stat pages.
