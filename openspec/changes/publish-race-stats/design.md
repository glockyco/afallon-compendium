# Design

## Context

The accepted race pages show class offers and starting scenes. The class page's Stats table uses `classStatValues` in `packages/publication/src/documents/classes.ts`, also used on stat pages. `RPGRace` declares legacy `stats` rows with `amount` and `isPercent` but no growth field. `CustomStats` carries `addedValue`, `valuePerLevel`, mode and other authored operands. The template flag and template asset are separate evidence. The build 27015156 capture records all three inputs without selecting a player stat provider.

## Goals / Non-Goals

**Goals:** Present supported authored contributions beside the race overview using the class page's table and arithmetic. Retain the source of each contribution and distinguish absence from zero.

**Non-Goals:** Change class or stat pages, predict a character's total, or treat authored start and growth columns as verified level-one or runtime state values.

## Decisions

- Use the catalog's resolved stat identity. Review the current provider evidence and the focused capture before choosing between inline custom data and a template. Retain legacy rows, flags and both custom sources as evidence, but do not assume all lists are additive or substitute a template by name.
- Generalize the existing class stat calculation in `packages/publication`. Let the race projection apply it to verified contributions for one stat and mode at a time. Leave the class projection and its stat-page values unchanged. Do not mix flat and percentage contributions or infer growth for a legacy row. A zero sum never creates a row.
- Put resolved stat links and display values on the versioned race document. Reuse the class table's component and formatting, and place the table after Playing this race before Adventurers. Use existing detail navigation and do not fetch stat documents to render the table.
- Keep an explicit unavailable state for historical scans or unresolved source selection. A captured empty list is different from an unavailable list. Show supported rows even when other inputs cannot be shown.

## Risks / Trade-offs

Dwarf Health is a positive control for distinct percentage and flat contributions. A stat definition or row mode must not relabel an unrelated flat value. Review mixed modes, custom bound overrides and chance fields before deciding what can be shown as an unconditional contribution. Do not infer the effective character value from the table.

## Migration Plan

Review a focused race capture and the normalized inputs against the accepted catalog. Advance the race document schema, keep the publication root unchanged, and stage the site and data together. Keep the accepted publication available for rollback and do not deploy as part of staging.
