<script lang="ts">
  import { spotOnMap, zoneTabHref } from './map-links';
  import type { PlacementRef } from '@afallon/contracts/public';
  import MissingValue from './MissingValue.svelte';
  import { groupPlacementsByLabel } from './placements';

  export let placements: PlacementRef[];

  $: groups = groupPlacementsByLabel(placements);
</script>

{#if placements.length}
  {#each groups as [label, members]}
    {@const first = members[0]!}
    {@const zoneLink = zoneTabHref(first.zone)}
    {#if first.zone !== undefined}
      <span class="location">
        {#if zoneLink}<a href={zoneLink}>{label}</a>{:else}<span>{label} (Zone unknown)</span>{/if}
        {#each members as placement, index}<a href={spotOnMap(placement.placementId)} aria-label={`${label}, spot ${index + 1} on map`}>{members.length === 1 ? 'Show on Map' : `Spot ${index + 1} on map`}</a>{/each}
      </span>
    {:else if members.length === 1}<a class="location" href={spotOnMap(first.placementId)}>{label}</a>
    {:else}<span class="location">{label}{#each members as placement, index}<a href={spotOnMap(placement.placementId)} aria-label={`${label}, location ${index + 1} of ${members.length}`}>{index + 1}</a>{/each}</span>{/if}
  {/each}
{:else}<MissingValue explanation="No location is known." />{/if}

<style>
  a { color: var(--c-accent); text-underline-offset: .18em; }
  .location { display: block; }
  /* The numbered links carry no spaces between them, so the label and the numbers wrap as flex items. */
  span.location { display: flex; flex-wrap: wrap; align-items: baseline; gap: .1rem .4rem; }
  .location + .location { margin-top: .2rem; }
</style>
