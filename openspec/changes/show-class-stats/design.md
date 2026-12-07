# Design

## Context

Stat pages already total class stat contributions. Both the class's normal stat list and its custom list are available in the catalog.

## Goals / Non-Goals

Publish the same numbers in both directions without introducing a second interpretation of class progression. The scope exclusions are in [proposal.md](proposal.md).

## Decisions

- Use one shared projection function for a resolved stat key. Add the sum of `stats[].amount` to the sum of `customStats[].addedValue` for Starting. For Per Level, add the sum of `stats[].bonusPerLevel` to the sum of `customStats[].valuePerLevel`. Skip all-zero totals. Do not include stats that have no page because the class table links each row.
- Carry the stat link, values, and percentage flag on the class document instead of fetching the individual stat documents at render time. Format as a percentage when the stat definition or a contributing row says it is a percentage.
- Advance the class document schema ID for the new required rows. Keep the root schema unchanged. Use a compact table in the existing side card frame to keep the three headings visible on narrow screens.

## Risks / Trade-offs

Druid has entries in both lists, including Health and Intellect in both. Summing these lists is the existing assumption in the stat projection. It has not been verified against game behavior. Reuse the convention rather than presenting a different value on either page.

## Migration Plan

Republish with the new class schema and stage the candidate against the accepted publication. Keep the accepted publication unchanged. Roll back the site and data together if needed, since the older class documents do not have the new rows.
