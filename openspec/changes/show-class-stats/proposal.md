# Proposal

## Why

Class pages explain talents and gear, but readers have to visit individual stat pages to see what a class starts with and how its stats grow.

## What Changes

- Add a Stats table after At a Glance on class pages. Link each stat and show its starting value and gain per level.
- Use the same values on class pages and in the Class Stats table on stat pages.
- Require a stat row array in the versioned class document. The publication root schema does not change.

## Non-goals

- Race stats. The scan does not collect them.
- Auto-attack scaling.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `detail-pages`: Class pages show starting stats and per-level gains.

## Impact

The class document contract, class and stat projections, and the site class page change. Republish and stage the class documents to see the new section.
