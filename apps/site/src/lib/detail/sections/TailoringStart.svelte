<script lang="ts">
  import { base } from '$app/paths';
  import oakenvale from './tailoring/oakenvale.webp';
  import oakreach from './tailoring/oakreach.webp';
  import linen from './tailoring/bolt-of-linen.webp';
  import type { PublicKindEntry } from '@afallon/contracts/public';
  import type { TailoringGuide } from '$lib/server/tailoring';
  import GuideImage from './GuideImage.svelte';
  import EntityLink from '../../EntityLink.svelte';
  import { entityPlaceOnMap } from '../../map-links';

  export let guide: NonNullable<TailoringGuide>;
  export let registry: PublicKindEntry[];

  const photos: Record<string, { file: string; caption: string }> = {
    Oakenvale: { file: oakenvale, caption: 'Under the window, beside the barrel.' },
    'Oakreach Trading Post': { file: oakreach, caption: 'Between the tables near the large keg.' },
  };
  $: overview = guide.overview;
</script>

<ol class="c-groups" role="list">
  <li class="c-stack">
    <h3>Collect Linen Cloth</h3>
    <p>You need <strong>{guide.cloth.count} pieces</strong> of <EntityLink ref={guide.cloth.counterpart} {registry} /> for one bolt. Try the <a class="c-link" href={`${base}/npcs/skeleton-warrior/`}>Skeleton Warriors</a> in the cemetery near Oakenvale. Humanoids and undead at levels 1–7 drop linen most often.</p>
  </li>
  <li class="c-stack">
    <h3>Find a Tailoring station</h3>
    <p>Both stations have blue cloth on rollers and a hand crank. Select a location to open the interactive map.</p>
    {#if overview}
      <div class="overview">
        <svg viewBox={`0 0 ${overview.width} ${overview.height}`} aria-hidden="true">
          {#each overview.tiles as tile}
            <image href={base + tile.path} x={tile.x} y={tile.y} width={tile.size + 1} height={tile.size + 1} />
          {/each}
        </svg>
        {#each overview.markers as marker}
          {@const place = guide.places[marker.index]!}
          <a class="marker" style:left={`${marker.x}%`} style:top={`${marker.y}%`}
            href={entityPlaceOnMap(guide.station.key, place)}>{place.label}</a>
        {/each}
      </div>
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
        <p>Interact with the station and type <strong>linen</strong> in the search box. Leave <strong>Have Materials</strong> unchecked to see recipes even when you’re short on cloth.</p>
        <p>Under <strong>Material</strong>, select <EntityLink ref={guide.bolt} {registry} />. Leave space in your bag, set the quantity to <strong>1</strong> and click <strong>Create</strong>.</p>
        {#if guide.crafts}
          <div class="progression">
            <h4>Reaching Tailoring level {guide.level}</h4>
            <p>At {guide.xp} XP per bolt, you need <strong>{guide.crafts} bolts</strong> ({guide.crafts * guide.cloth.count} Linen Cloth) in total from level 1. XP bonuses reduce the amount you need.</p>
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
    <p>The hem <strong>replaces any existing enchantment</strong>. Check your armor before applying it in the <a class="c-link" href={`${base}/mechanics/crafting-and-gathering/#enchanting`}>Enchanting</a> window for +15 Magic Armor and +2 Intellect.</p>
  </li>
</ol>

<style>
  ol { margin: 0; padding: 0 0 var(--c-space-section); border-bottom: 1px solid var(--c-line-strong); list-style: none; counter-reset: step; container-type: inline-size; }
  li { counter-increment: step; }
  h3 { display: flex; align-items: center; gap: var(--c-space-block); font: 700 1.1rem/1.3 var(--c-serif); color: var(--c-text-strong); text-wrap: pretty; }
  h3::before { content: counter(step); flex: none; width: 1.8rem; height: 1.8rem; display: grid; place-items: center; font: 700 .95rem/1 system-ui, sans-serif; color: var(--c-accent-strong); border-radius: 50%; background: var(--c-accent-surface); border: 1px solid var(--c-frame); }
  p { line-height: 1.5; margin: 0; max-width: 70ch; text-wrap: pretty; }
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
  .overview { position: relative; }
  svg { display: block; width: 100%; border-radius: .45rem; }
  .marker { position: absolute; max-width: 50%; transform: translate(-50%, calc(-100% - 13px)); padding: .25rem .5rem; border-radius: .3rem; background: #231910; color: #ffe4a0; text-align: center; font-weight: 700; font-size: clamp(.8rem, 3.5cqi, 1rem); line-height: 1.15; box-shadow: 0 1px 4px #0006; }
  .marker::after { content: ''; position: absolute; left: 50%; top: calc(100% + 13px); transform: translate(-50%, -50%); width: 16px; height: 16px; background: #451414; border: 3px solid #ffdc72; border-radius: 50%; box-shadow: 0 0 0 2px #24160c; }
  .marker:hover, .marker:focus-visible { text-decoration: underline; }
</style>
