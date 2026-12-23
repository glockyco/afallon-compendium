<script lang="ts">
  import { base } from '$app/paths';
  import type { PublicKindEntry } from '@afallon/contracts/public';
  import type { TailoringGuide } from '$lib/server/tailoring';
  import EntityLink from '../../EntityLink.svelte';
  import { entityPlaceOnMap } from '../../map-links';

  export let guide: NonNullable<TailoringGuide>;
  export let registry: PublicKindEntry[];

  const photos: Record<string, { file: string; caption: string }> = {
    Oakenvale: { file: 'oakenvale', caption: 'Look under the window beside the barrel.' },
    'Oakreach Trading Post': { file: 'oakreach', caption: 'Look between the two tables near the large keg.' },
  };
  const images = `${base}/guides/tailoring`;
</script>

<ol>
  <li>
    <h3>Collect Linen Cloth</h3>
    <p>Loot {guide.cloth.count} pieces of <EntityLink ref={guide.cloth.counterpart} {registry} /> from humanoids or undead. Try the <a class="c-link" href={`${base}/npcs/skeleton-warrior/`}>Skeleton Warriors</a> in the cemetery near Oakenvale. Level 1–7 enemies of either type have the best drop rates.</p>
  </li>
  <li>
    <h3>Find a Tailoring station</h3>
    <p>Look for a hand crank and blue cloth on rollers. Select a map to open it at the station.{#if guide.places.some((place) => place.tiles.length)}{' '}The gold ring marks the station.{/if}</p>
    <div class="maps">
      {#each guide.places as place}
        {@const photo = photos[place.label]}
        <div class="location">
          <h4>{place.label}</h4>
          {#if photo}
            <figure>
              <a href={`${images}/${photo.file}.webp`} aria-label={`Enlarge the ${place.label} station screenshot`}>
                <img src={`${images}/${photo.file}.webp`} width="1920" height="1080" alt={`The blue cloth rollers at ${place.label}`} />
              </a>
              <figcaption>{photo.caption}</figcaption>
            </figure>
          {/if}
          <a aria-label={`Show the ${place.label} station on the map`} class="c-link" href={entityPlaceOnMap(guide.station.key, place)}>
            {#if place.tiles.length}
              <svg viewBox="-192 -108 384 216" aria-hidden="true">
                {#each place.tiles as tile}
                  <image href={base + tile.path} x={tile.x} y={tile.y} width={tile.size + 0.6} height={tile.size + 0.6} />
                {/each}
                <circle r="13" stroke="#181109" stroke-width="5" fill="none" />
                <circle r="13" stroke="#ffdc72" stroke-width="2.5" fill="none" />
                <circle r="2.5" fill="#ffdc72" stroke="#181109" />
              </svg>
            {/if}
            Show on map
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
      <a href={`${images}/bolt-of-linen.webp`} aria-label="Enlarge the Tailoring recipe screenshot">
        <img src={`${images}/bolt-of-linen.webp`} width="614" height="818" alt="Tailoring panel filtered to linen, with Bolt of Linen selected, two cloth required and Create at bottom left." />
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
  svg { width: 100%; border: 1px solid var(--c-line-soft); border-radius: .45rem; }
</style>
