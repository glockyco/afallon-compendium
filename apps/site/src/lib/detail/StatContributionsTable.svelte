<script lang="ts">
  import type { PublicKindEntry, StatContributionRow } from '@afallon/contracts/public';
  import EntityLink from '../EntityLink.svelte';
  import { formatNumber, signedAmount } from '../format';

  export let rows: StatContributionRow[];
  export let registry: PublicKindEntry[];
  export let label: string;
  export let signedStarting = false;
</script>

<table aria-label={label}>
  <thead><tr><th scope="col">Stat</th><th scope="col">Starting</th><th scope="col">Per Level</th></tr></thead>
  <tbody>
    {#each rows as row}
      <tr>
        <th scope="row"><EntityLink ref={row.stat} {registry} /></th>
        <td>{signedStarting && row.starting ? signedAmount(row.starting, row.isPercent) : `${formatNumber(row.starting)}${row.isPercent ? '%' : ''}`}</td>
        <td>{row.growth ? signedAmount(row.growth, row.isPercent) : (row.isPercent ? '0%' : '0')}</td>
      </tr>
    {/each}
  </tbody>
</table>

<style>
  table { width: 100%; border-collapse: collapse; }
  :is(th, td) { padding: .35rem .25rem; text-align: right; }
  th:first-child { padding-left: 0; text-align: left; }
  :is(th, td):last-child { padding-right: 0; }
  thead { color: var(--c-text-mute); font-size: var(--c-text-label); }
  tbody tr { border-top: 1px solid var(--c-line-soft); }
  tbody th { overflow-wrap: anywhere; font-weight: 400; }
  td { font-variant-numeric: tabular-nums; white-space: nowrap; }
</style>
