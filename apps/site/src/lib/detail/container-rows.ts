import type { ContainerRow, Ref } from '@afallon/contracts/public';
import { mergeRows } from './relation-table';

/** The same kind of object with the same terms, wherever it stands. */
export interface ContainerGroup {
  row: ContainerRow;
  /** The scenes that hold the object, in published order. */
  scenes: Ref[];
  /** The labels of the areas with a known spot. */
  areas: string[];
  spotCount: number;
  /** The published positions of the merged rows, which the map link names. */
  indices: number[];
}

/** An object that stands in many scenes has one published row for each of them. A reader needs its terms only once. */
export function containerGroups(rows: readonly ContainerRow[]): ContainerGroup[] {
  const terms = ({ counterpart, places, placementCount, ...rest }: ContainerRow) => JSON.stringify(rest);
  return mergeRows(rows.map((row, index) => ({ row, index })), ({ row }) => terms(row), (group) => ({
    row: group[0]!.row,
    scenes: [...new Map(group.flatMap(({ row }) => row.counterpart ? [[row.counterpart.key ?? row.counterpart.label, row.counterpart] as const] : [])).values()],
    areas: [...new Set(group.flatMap(({ row }) => row.places.map((place) => place.label)))],
    spotCount: new Set(group.flatMap(({ row }) => row.places.flatMap((place) => place.placementIds))).size,
    indices: group.filter(({ row }) => row.placementCount > 0).map(({ index }) => index),
  }));
}
