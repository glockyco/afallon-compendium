import type { CatalogProgressionFact, ProgressionCustomStat, RaceStatCapture } from "@afallon/contracts/catalog";
import type { EntityRef, StatContributionRow } from "@afallon/contracts/public";

export function selectedRaceStats(capture: RaceStatCapture | undefined): RaceStatCapture["inline"] | undefined {
  return capture?.useStatListTemplate ? capture.template?.stats : capture?.inline;
}

// The player provider applies the selected custom list. Its legacy stat list does not contribute.
export function* statContributionValues(rows: readonly ProgressionCustomStat[], onlyStat?: string) {
  const totals = new Map<string, { statKey: string; starting: number; growth: number; percentModifier: boolean }>();
  for (const { stat, addedValue, valuePerLevel, isPercent } of rows) {
    const statKey = stat.entityKey;
    if (!statKey || (onlyStat !== undefined && onlyStat !== statKey) || (addedValue === 0 && valuePerLevel === 0)) continue;
    const key = `${statKey}:${isPercent}`, total = totals.get(key);
    if (total) {
      total.starting += addedValue;
      total.growth += valuePerLevel;
    } else totals.set(key, { statKey, starting: addedValue, growth: valuePerLevel, percentModifier: isPercent });
  }
  for (const total of totals.values()) if (total.starting !== 0 || total.growth !== 0) yield total;
}

export function statContributionRows(
  customStats: readonly ProgressionCustomStat[], refs: ReadonlyMap<string, EntityRef>, facts: ReadonlyMap<string, CatalogProgressionFact>,
): StatContributionRow[] {
  const rows: StatContributionRow[] = [];
  for (const { statKey, starting, growth, percentModifier } of statContributionValues(customStats)) {
    const stat = refs.get(statKey);
    if (stat?.kind !== "stats" || !stat.slug) continue;
    const definition = facts.get(statKey);
    rows.push({ stat, starting, growth, isPercent: percentModifier || (definition?.kind === "stats" && definition.details.isPercentStat) });
  }
  return rows.sort((a, b) => a.stat.name.localeCompare(b.stat.name));
}
