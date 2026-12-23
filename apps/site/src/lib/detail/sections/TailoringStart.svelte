<script lang="ts">
  import { base } from '$app/paths';
  import oakenvale from './tailoring/oakenvale.webp';
  import oakreach from './tailoring/oakreach.webp';
  import linen from './tailoring/bolt-of-linen.webp';
  import type { PublicKindEntry } from '@afallon/contracts/public';
  import type { TailoringGuide } from '$lib/server/tailoring';
  import EntityLink from '../../EntityLink.svelte';
  import { entityPlaceOnMap } from '../../map-links';

  export let guide: NonNullable<TailoringGuide>;
  export let registry: PublicKindEntry[];

  const photos: Record<string, { file: string; caption: string }> = {
    Oakenvale: { file: oakenvale, caption: 'Look under the window beside the barrel.' },
    'Oakreach Trading Post': { file: oakreach, caption: 'Look between the two tables near the large keg.' },
  };
  $: overview = guide.overview;
</script>

<ol>
  <li>
    <h3>Collect Linen Cloth</h3>
    <p>Loot {guide.cloth.count} pieces of <EntityLink ref={guide.cloth.counterpart} {registry} /> from humanoids or undead. Try the <a class="c-link" href={`${base}/npcs/skeleton-warrior/`}>Skeleton Warriors</a> in the cemetery near Oakenvale. Level 1–7 enemies of either type have the best drop rates.</p>
  </li>
  <li>
    <h3>Find a Tailoring station</h3>
    <p>Look for a hand crank and blue cloth on rollers. Choose either location to open the interactive map.</p>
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
          <h4>{place.label}</h4>
          {#if photo}
            <figure>
              <a href={photo.file} aria-label={`Enlarge the ${place.label} station screenshot`}>
                <img src={photo.file} width="1920" height="1080" alt={`The blue cloth rollers at ${place.label}`} />
              </a>
              <figcaption>{photo.caption}</figcaption>
            </figure>
          {/if}
          <a aria-label={`Show the ${place.label} station on the map`} class="c-link" href={entityPlaceOnMap(guide.station.key, place)}>
            Show on Map
          </a>
        </div>
      {/each}
    </div>
  </li>
  <li>
    <h3>Make your first bolt</h3>
    <div class="recipe">
      <div>
        <p>Interact with the station to open <strong>Tailoring</strong>. Type <strong>linen</strong> in the search box. Leave <strong>Have Materials</strong> unchecked so you can see the recipe even if you’re short on cloth.</p>
        <p>Under <strong>Material</strong>, select <EntityLink ref={guide.bolt} {registry} />. Set the quantity to 1 and click <strong>Create</strong>. Leave room in your bag for the bolt.</p>
        {#if guide.crafts}
          <p>Each bolt gives {guide.xp} base Tailoring XP. To reach level {guide.level} from level 1 without bonuses, make <strong>{guide.crafts} bolts</strong> from <strong>{guide.crafts * guide.cloth.count} Linen Cloth</strong> in total. Keep {guide.cost} bolts for the hem.</p>
        {/if}
      </div>
      <a href={linen} aria-label="Enlarge the Tailoring recipe screenshot">
        <img src={linen} width="614" height="818" alt="Tailoring panel filtered to linen, with Bolt of Linen selected, two cloth required and Create at bottom left." />
      </a>
    </div>
  </li>
  <li>
    <h3>Make a hem at level {guide.level}</h3>
    <p>At the same station, turn {guide.cost} bolts into a <EntityLink ref={guide.hem} {registry} />. Open the Enchanting window and apply the hem to armor for +15 Magic Armor and +2 Intellect. This replaces any existing enchantment on that piece.</p>
    <a class="c-link" href="#recipes">See what you can craft next</a>
  </li>
</ol>

<style>
  ol { display: grid; gap: 1.25rem; padding-left: 1.6rem; }
  li { min-width: 0; padding-left: .35rem; }
  li::marker, h3 { font: 700 1.15rem/1.35 var(--c-serif); color: var(--c-text-strong); }
  p { line-height: 1.55; margin: .4rem 0; }
  .maps { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 14rem), 1fr)); gap: .85rem; margin-top: .75rem; }
  .location { display: flex; flex-direction: column; gap: .5rem; }
  h4 { color: var(--c-text-strong); }
  figure { margin: 0; }
  figcaption { margin-top: .35rem; font-size: var(--c-text-small); color: var(--c-text-dim); }
  img { display: block; width: 100%; height: auto; border-radius: .4rem; cursor: zoom-in; }
  .recipe { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 16rem), 1fr)); gap: 1rem; margin-top: .6rem; }
  .recipe a { align-self: start; max-width: 24rem; }
  .recipe p:first-child { margin-top: 0; }
  .maps .c-link { margin-top: auto; display: grid; gap: .35rem; text-align: center; }
  .overview { position: relative; margin: .85rem 0 1rem; }
  svg { display: block; width: 100%; border-radius: .45rem; }
  .marker { position: absolute; transform: translate(-50%, calc(-100% - 13px)); padding: .25rem .5rem; border-radius: .3rem; background: #231910; color: #ffe4a0; text-align: center; font-weight: 700; font-size: clamp(.8rem, 2vw, 1rem); line-height: 1.15; box-shadow: 0 1px 4px #0006; }
  .marker::after { content: ''; position: absolute; left: 50%; top: calc(100% + 13px); transform: translate(-50%, -50%); width: 16px; height: 16px; background: #451414; border: 3px solid #ffdc72; border-radius: 50%; box-shadow: 0 0 0 2px #24160c; }
  .marker:hover, .marker:focus-visible { text-decoration: underline; }
</style>
