<script lang="ts">
  import { base } from '$app/paths';
  import type { PublicKindEntry } from '@afallon/contracts/public';
  import type { Walkthrough } from '$lib/server/walkthrough';
  import GuideMap from './GuideMap.svelte';
  import EntityLink from '../../EntityLink.svelte';
  import { entityPlaceOnMap, entityOnMap } from '../../map-links';
  export let guide: Walkthrough;
  export let registry: PublicKindEntry[];
</script>

<ol class="c-groups c-steps" role="list">
  {#each guide.steps as step, i}
    <li class="c-stack">
      <h3>{step.title}</h3>
      <p>{step.text}</p>
      {#each step.links as link}
        <div class="line" class:vendor={link.map}>
          <EntityLink ref={link.ref} {registry} />
          {#if link.note}<span>{link.note}</span>{/if}
          {#if link.map && link.ref.key}<a class="c-link" href={entityOnMap(link.ref.key)}>Show on Map</a>{/if}
        </div>
      {/each}
      {#if i === 1}
        {#if guide.overview}<GuideMap landmark={guide.landmark} overview={guide.overview} target={guide.target} places={[guide.place]} />{/if}
        <a class="c-link" href={entityPlaceOnMap(guide.target, guide.place)}>Open {guide.place.label} on the map</a>
      {:else if i === 2 && guide.product}
        <a class="c-link" href={base + '/plan/?item=' + guide.product}>Plan a batch</a>
      {/if}
    </li>
  {/each}
</ol>
<style>
  .line { display: flex; flex-wrap: wrap; align-items: center; gap: var(--c-space-caption) var(--c-space-block); }
  .vendor { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: var(--c-space-caption) var(--c-space-block); border-top: 1px solid var(--c-line); padding-top: var(--c-space-block); }
  .vendor a { grid-column: 2; grid-row: 1 / span 2; font-size: var(--c-text-small); }
  .vendor span { grid-column: 1; font-size: var(--c-text-small); }
  span { color: var(--c-text-soft); }
</style>
