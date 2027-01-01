<script lang="ts">
  import { base } from '$app/paths';
  import type { PublicKindEntry } from '@afallon/contracts/public';
  import type { Walkthrough } from '$lib/server/walkthrough';
  import GuideImage from './GuideImage.svelte';
  const images = import.meta.glob<string>('./professions/*.webp', { eager: true, import: 'default' });
  const scene: Record<string,string> = {
    smithing: 'Anvil on a stump under the green awning.',
    metallurgy: 'The clay furnace beside the smithing stall.',
    cooking: 'The cooking fire and spit at the foot of the statue.',
    alchemy: 'A green potion bubbling in the rune-covered cauldron.',
    fishing: 'The shore of Lake Thaldrin near the stone bridge and snow line.',
    mining: 'Silver crystals on a dark ore vein at the base of a boulder near Oakenvale.',
    herbalism: 'The red cap and pale sparks of an Embercap near Oakenvale.',
  };
  import GuideMap from './GuideMap.svelte';
  import EntityLink from '../../EntityLink.svelte';
  import LinkedText from '../../LinkedText.svelte';
  import { entityPlaceOnMap, entityOnMap, spotOnMap } from '../../map-links';
  export let guide: Walkthrough;
  export let registry: PublicKindEntry[];
</script>

<ol class="c-groups c-steps" role="list">
  {#each guide.steps as step}
    {@const shop = step.stage === 'prepare' && guide.slug === 'mining'}
    {@const recipe = step.stage === 'use' && guide.product !== undefined}
    <li class="c-stack">
      <h3>{step.title}</h3>
      <div class:paired={shop || recipe} class:recipe={recipe}>
        <div class="c-stack">
          <p><LinkedText text={step.text} {registry} /></p>
          {#if step.stage === 'use' && guide.recipeName}
            <p>You already know this recipe. Select <strong>{guide.recipeName}</strong>, set the quantity to <strong>1</strong> and choose <strong>Create</strong>.</p>
          {/if}
          {#each step.links as link}
            <div class="line" class:vendor={link.map}>
              {#if step.stage === 'use' && !guide.product}<strong>Next unlock</strong>{/if}
              <EntityLink ref={link.ref} {registry} hideFallbackIcon />
              {#if link.note}<span>{link.note}</span>{/if}
              {#if link.map && link.ref.key}
                <a class="c-link" href={entityOnMap(link.ref.key)} aria-label={'Map for ' + link.ref.name}>Map</a>
              {/if}
            </div>
          {/each}
          {#if shop}
            <a class="c-link" href={base + '/start/#craft'}>Buy a pickaxe at Aradia's Camp instead</a>
          {/if}
          {#if step.stage === 'prepare' && guide.source}
            <a class="c-link" href={base + guide.source.href}>{guide.source.label}</a>
          {:else if recipe}
            <a class="c-link" href={base + '/plan/?item=' + guide.product}>Plan a batch</a>
          {:else if step.stage === 'use' && guide.slug === 'mining'}
            <a class="c-link" href={base + '/skills/metallurgy/#getting-started'}>Smelt your first Iron Bar</a>
          {/if}
        </div>
        {#if shop}
          <GuideImage src={images['./professions/general-goods.webp']!} title="General Goods in Oakenvale" alt="The merchant beside a stove and a case of goods inside the shop." width={1440} height={810} />
        {:else if recipe}
          <GuideImage src={images['./professions/' + guide.slug + '-panel.webp']!} title={step.title} alt={guide.recipeName + ' selected in the crafting panel. The ingredients appear above Create.'} width={614} height={818} />
        {/if}
      </div>
      {#if step.stage === 'locate'}
        <div class="visuals">
          <GuideImage src={images['./professions/' + guide.slug + '.webp']!} title={guide.destination.key !== null ? guide.destination.name : guide.destination.label} alt={scene[guide.slug]!} width={1440} height={810} />
          {#if guide.overview}<GuideMap landmark={guide.landmark} overview={guide.overview} target={guide.target} places={[guide.place]} pin={{ id: guide.spot, label: guide.marker }} />{/if}
        </div>
        {#if guide.alternatives}
          <p>If the spot is empty or a different resource appears, try another marker nearby.</p>
        {/if}
        <div class="actions">
          <a class="c-link" href={spotOnMap(guide.spot)}>{guide.alternatives ? 'Show the pictured spot on the map' : 'Show this station on the map'}</a>
          {#if guide.alternatives}
            <a class="c-link" href={entityPlaceOnMap(guide.target, guide.place)}>All {guide.alternatives} possible spots in {guide.place.label}</a>
          {/if}
        </div>
      {/if}
    </li>
  {/each}
</ol>
<style>
  .visuals, .paired { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--c-space-block); align-items: start; }
  .paired { gap: var(--c-space-group); }
  .paired.recipe { grid-template-columns: minmax(0, 1fr) min(44%, 16rem); }
  .actions, .line { display: flex; flex-wrap: wrap; align-items: center; gap: var(--c-space-caption) var(--c-space-block); }
  .actions > a, .vendor a { display: inline-flex; align-items: center; min-height: 2rem; }
  .vendor { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: var(--c-space-caption) var(--c-space-block); border-top: 1px solid var(--c-line); padding-top: var(--c-space-block); }
  .vendor a { grid-column: 2; grid-row: 1 / span 2; font-size: var(--c-text-small); }
  .vendor span { grid-column: 1; font-size: var(--c-text-small); }
  span { color: var(--c-text-soft); }
  strong { color: var(--c-text-strong); }
  @container (max-width: 36rem) {
    .paired, .paired.recipe, .visuals { grid-template-columns: minmax(0, 1fr); gap: var(--c-space-block); }
    .recipe :global(.preview) { justify-self: center; max-width: 23rem; }
  }
</style>
