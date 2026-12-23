<script lang="ts">
  import { base } from '$app/paths';
  import type { PublicKindEntry } from '@afallon/contracts/public';
  import type { Walkthrough } from '$lib/server/walkthrough';
  import GuideImage from './GuideImage.svelte';
  const images = import.meta.glob<string>('./professions/*.webp', { eager: true, import: 'default' });
  const scene: Record<string,string> = {
    smithing: 'Anvil on a stump beside the blacksmith’s stall.',
    metallurgy: 'The clay furnace beside the smithing stall.',
    cooking: 'The cooking fire and spit at the foot of the statue.',
    alchemy: 'A green potion bubbling in the rune-covered cauldron.',
    fishing: 'The shore of Lake Thaldrin near the stone bridge and snow line.',
    mining: 'A Small Iron Vein glints against the rock in Coalway Woods.',
    herbalism: 'The red cap and pale sparks of an Embercap near Oakenvale.',
  };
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
        <div class="visuals">
          <GuideImage src={images['./professions/' + guide.slug + '.webp']!} title={guide.destination.key !== null ? guide.destination.name : guide.destination.label} alt={scene[guide.slug]!} width={1440} height={810} />
          {#if guide.overview}<GuideMap landmark={guide.landmark} overview={guide.overview} target={guide.target} places={[guide.place]} />{/if}
        </div>
        <a class="c-link" href={entityPlaceOnMap(guide.target, guide.place)}>Open {guide.place.label} on the map</a>
      {:else if i === 2 && guide.product}
        <div class="panel">
          <GuideImage src={images['./professions/' + guide.slug + '-panel.webp']!} title={step.title} alt={step.title + ' in the crafting panel. The required ingredients appear above Create.'} width={614} height={818} />
        </div>
        <a class="c-link" href={base + '/plan/?item=' + guide.product}>Plan a batch</a>
      {/if}
    </li>
  {/each}
</ol>
<style>
  .visuals { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 17rem), 1fr)); gap: var(--c-space-block); }
  .panel { max-width: 22rem; }
  .line { display: flex; flex-wrap: wrap; align-items: center; gap: var(--c-space-caption) var(--c-space-block); }
  .vendor { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: var(--c-space-caption) var(--c-space-block); border-top: 1px solid var(--c-line); padding-top: var(--c-space-block); }
  .vendor a { grid-column: 2; grid-row: 1 / span 2; font-size: var(--c-text-small); }
  .vendor span { grid-column: 1; font-size: var(--c-text-small); }
  span { color: var(--c-text-soft); }
</style>
