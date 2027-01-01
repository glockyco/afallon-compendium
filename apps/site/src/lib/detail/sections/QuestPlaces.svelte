<script lang="ts">
  import { formatNumber } from '../../format';
  import type { QuestPlace } from '../quest-places';
  import StaticMore from '../StaticMore.svelte';

  export let places: QuestPlace[];
  // A quest can have its targets in many caves, and a reader needs only the nearest few.
  const LIMIT = 6, FIRST = 4;
  let expanded = false;
  $: shown = expanded || places.length <= LIMIT ? places.length : FIRST;
</script>

{#snippet rows(list: QuestPlace[])}
  <ul class="quest-places" class:several={places.length > 1}>
    {#each list as place}
      <li>
        <span class="place">{#if place.href}<a class="c-link" href={place.href}>{place.label}</a>{:else}{place.label}{/if}{#if place.start && places.length > 1}{' '}<small>Quest starts here</small>{/if}</span>
        <a class="c-link spots" href={place.mapHref} aria-label={`Show ${place.spots === 1 ? 'the spot' : `${formatNumber(place.spots)} spots`} in ${place.label} on the map`}>{places.length > 1 ? `${formatNumber(place.spots)} ${place.spots === 1 ? 'spot' : 'spots'}` : place.spots === 1 ? 'Show on Map' : `Show ${formatNumber(place.spots)} spots on map`}</a>
      </li>
    {/each}
  </ul>
{/snippet}

{#if places.length}
  {@render rows(places.slice(0, shown))}
  {#if shown < places.length}
    <StaticMore count={places.length - shown}>
      <svelte:fragment slot="control"><button class="c-action" type="button" on:click={() => (expanded = true)}>Show {places.length - shown} More</button></svelte:fragment>
      {@render rows(places.slice(shown))}
    </StaticMore>
  {/if}
{/if}

<style>
  .quest-places { margin: .25rem 0 0; padding: 0; list-style: none; font-size: .875rem; }
  li { display: flex; flex-wrap: wrap; align-items: baseline; gap: .1rem .9rem; min-width: 0; line-height: 1.5; }
  /* One column on a phone and two beside each other on a wide card, so a name never stands far from its map link. */
  .several { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 18rem), 1fr)); gap: 0 2rem; margin-top: .45rem; }
  .several li { flex-wrap: nowrap; justify-content: space-between; padding: .4rem 0; border-top: 1px solid var(--c-line-soft); }
  .place { min-width: 0; overflow-wrap: break-word; }
  .spots { flex: none; font-variant-numeric: tabular-nums; }
  small { display: inline-block; color: var(--c-text-dim); font-size: inherit; }
  button { margin-top: .35rem; }
</style>
