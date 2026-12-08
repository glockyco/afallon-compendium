# Proposal

## Why

Race pages show where a character starts and which classes it can choose, but not the race's authored stat contributions. Readers should be able to compare them without mistaking missing scan data for zero or a race contribution for the character's total.

The class and stat pages add legacy and custom rows even though the game uses only custom rows. Druid Health and Intellect are overstated.

## What Changes

- Add a Stats table to race pages with linked stats, starting values and gains per level, using the class page's layout and formatting.
- Use the same custom-row calculation on class pages, race pages, stat pages and in update comparisons. Use the template's custom list when the provider uses a template.
- Publish the table from reviewed race evidence. Omit the table when nothing can be shown and distinguish missing evidence from captured zero contributions.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `detail-pages`: Race pages show starting stat contributions and gains per level. Class and stat pages report only the class contributions the player provider uses.

## Impact

Catalog race progression facts, the race document, its publication projection, and the race detail page change. Class and stat documents and the update comparison use the corrected calculation. This change does not add a player stat evaluator.
