<script lang="ts">
  import { base } from '$app/paths';
  import oakenvale from './tailoring/oakenvale.webp';
  import oakreach from './tailoring/oakreach.webp';
  import linen from './tailoring/bolt-of-linen.webp';
  import type { PublicKindEntry } from '@afallon/contracts/public';
  import type { TailoringGuide } from '$lib/server/tailoring';
  import GuideMap from './GuideMap.svelte';
  import GuideImage from './GuideImage.svelte';
  import EntityLink from '../../EntityLink.svelte';
  import LinkedText from '../../LinkedText.svelte';
  import { entityPlaceOnMap } from '../../map-links';

  export let guide: NonNullable<TailoringGuide>;
  export let registry: PublicKindEntry[];

  const photos: Record<string, { file: string; caption: string }> = {
    Oakenvale: { file: oakenvale, caption: 'Under the window, beside the barrel.' },
    'Oakreach Trading Post': { file: oakreach, caption: 'Between the tables near the large keg.' },
  };
  $: overview = guide.overview;
</script>

<ol class="c-groups c-steps" role="list">
  <li class="c-stack">
    <h3>Collect Linen Cloth</h3>
    <p>You need <strong>{guide.cloth.count} pieces</strong> of <EntityLink ref={guide.cloth.counterpart} {registry} /> for one bolt. Try the <a class="c-link" href={`${base}/npcs/skeleton-warrior/`}>Skeleton Warriors</a> in the cemetery near Oakenvale. Humanoids and undead at levels 1–7 drop linen most often.</p>
  </li>
  <li class="c-stack">
    <h3>Find a Tailoring station</h3>
    <p>Both stations have blue cloth on rollers and a hand crank. Select a location to open the interactive map.</p>
    {#if overview}
      <GuideMap {overview} places={guide.places} target={guide.station.key} />
    {/if}
    <div class="maps">
      {#each guide.places as place}
        {@const photo = photos[place.label]}
        <div class="location">
          <h4>
            <a class="c-link" href={entityPlaceOnMap(guide.station.key, place)} aria-label={`Show ${place.label} on the map`}>{place.label}</a>
          </h4>
          {#if photo}
            <figure>
              <GuideImage src={photo.file} title={`Tailoring in ${place.label}`} alt={`Blue cloth rollers at ${place.label}. ${photo.caption}`} width={1920} height={1080} />
              <figcaption>{photo.caption}</figcaption>
            </figure>
          {/if}
        </div>
      {/each}
    </div>
  </li>
  <li class="c-stack">
    <h3>Make your first bolt</h3>
    <div class="recipe">
      <div class="c-stack">
        <p>Search for <strong>linen</strong> at the station. If the recipe is missing, uncheck <strong>Have Materials</strong>.</p>
        <p>Under <strong>Material</strong>, select <EntityLink ref={guide.bolt} {registry} />. Leave space in your bag, set the quantity to <strong>1</strong> and click <strong>Create</strong>.</p>
        {#if guide.crafts}
          <div class="progression">
            <h4>Reaching Tailoring level {guide.level}</h4>
            <p>At {guide.xp} XP per bolt, you need <strong>{guide.crafts} bolts</strong> ({guide.crafts * guide.cloth.count} Linen Cloth) from level 1. With XP bonuses, you can reach level {guide.level} sooner.</p>
            <a class="c-link" href={base + '/plan/?item=bolt-of-linen&quantity=' + guide.crafts}>Plan {guide.crafts} bolts</a>
            <p>Keep {guide.cost} bolts for your first hem.</p>
          </div>
        {/if}
      </div>
      <GuideImage src={linen} title="Bolt of Linen" alt="Tailoring panel with Bolt of Linen selected under Material. The Create button is at the bottom left." width={614} height={818} />
    </div>
  </li>
  <li class="c-stack">
    <h3>Make a hem at level {guide.level}</h3>
    <p>Search for <strong>linen</strong> again and select <EntityLink ref={guide.hem} {registry} /> under <strong>Enchantment</strong>. Click <strong>Create</strong> to turn {guide.cost} bolts into one hem.</p>
    <p>The hem <strong>replaces any existing enchantment</strong>. Check your armor before applying it in the <a class="c-link" href={`${base}/mechanics/crafting-and-gathering/#enchanting`}>Enchanting</a> window for <LinkedText text="+15 Magic Armor and +2 Intellect." {registry} /></p>
  </li>
</ol>

<style>
  strong, h4 { color: var(--c-text-strong); }
  .maps, .recipe { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--c-space-block) var(--c-space-group); }
  .location, figure { display: grid; align-content: start; gap: var(--c-space-caption); margin: 0; }
  figcaption { font-size: var(--c-text-small); color: var(--c-text-soft); }
  .recipe { grid-template-columns: minmax(0, 1fr) min(44%, 16rem); align-items: start; }
  .progression { display: grid; gap: var(--c-space-caption); border-inline-start: .2rem solid var(--c-accent-muted); padding-inline-start: var(--c-space-block); }
  .progression h4 { color: var(--c-accent-strong); }
  @container (max-width: 36rem) {
    .recipe, .maps { grid-template-columns: minmax(0, 1fr); }
    .maps { row-gap: var(--c-space-group); }
    .recipe :global(.preview) { justify-self: center; max-width: 23rem; }
  }
</style>
