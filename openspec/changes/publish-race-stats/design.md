# Design

## Context

The accepted race pages show class offers and starting scenes. The class and stat pages add legacy and custom stat rows. [Session 1, B07 and D05](../../../local/research-0-16-7/session-1/results.md#druid-fixture) shows that the player provider instead applies `addedValue + level * valuePerLevel` from custom rows for each class and race. The naked Dwarf Druid's Health gained 31.5 at level 2, matching (20 class + 10 race) x 1.05. Intellect gained 2. Neither gain includes the legacy rows.

## Goals / Non-Goals

**Goals:** Present the stat contributions that the player provider uses. Keep source evidence and distinguish missing race data from zero.

**Non-Goals:** Predict a character's total or present Starting as the level-one value.

## Decisions

- Use the catalog's resolved stat identity. Keep legacy rows, flags and both custom sources as evidence. Select the template list when the flag is set. Do not substitute inline rows if the selected race template is missing.
- Share the calculation across class, race, stat and update projections. Sum custom starting and growth operands by resolved stat and authored mode. Skip groups that sum to zero. Keep a stat's own percent unit for its base contributions and do not fold percentage modifiers into them.
- Put resolved stat links and display values on the versioned race document. Reuse the class table's component and formatting, and place the table after Playing this race before Adventurers. Use existing detail navigation and do not fetch stat documents to render the table.
- Keep an explicit unavailable state for historical scans or unresolved source selection. A captured empty list is different from an unavailable list. Show supported rows even when other inputs cannot be shown.

## Risks / Trade-offs

Dwarf Health is a positive control for distinct percentage and flat contributions. The table shows only starting and growth operands. Bounds, vitality start percentages and other fields do not become rows.

## Migration Plan

Review the focused race capture and the normalized inputs against the accepted catalog. Advance the race and stat document schemas and keep the publication root unchanged. Verify the pages in an isolated site preview. Keep the accepted publication and the existing developer server unchanged.
