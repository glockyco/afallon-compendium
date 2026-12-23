<script lang="ts">
  import { base } from '$app/paths';
  import { entityPlaceOnMap, spotOnMap } from '../../map-links';
  import type { Walkthrough } from '$lib/server/walkthrough';
  export let overview: NonNullable<Walkthrough['overview']>;
  export let places: Walkthrough['place'][];
  export let landmark: Walkthrough['landmark'] = undefined;
  export let target: string;
  export let pin: { id: string; label: string } | undefined = undefined;
  $: primaryBelow = landmark && overview.markers[0]!.y > overview.markers[1]!.y;
</script>

<div class="overview">
  <svg viewBox={`0 0 ${overview.width} ${overview.height}`} aria-hidden="true">
    {#each overview.tiles as tile}
      <image href={base + tile.path} x={tile.x} y={tile.y} width={tile.size + 1} height={tile.size + 1} />
    {/each}
  </svg>
  {#each overview.markers as marker}
    {#if landmark && marker.index === 1}
      <span class="marker landmark" class:below={!primaryBelow} style:left={marker.x + '%'} style:top={marker.y + '%'}>{landmark.label}</span>
    {:else}
      {@const place = places[marker.index]!}
      <a class="marker" class:below={primaryBelow} style:left={marker.x + '%'} style:top={marker.y + '%'}
        href={pin ? spotOnMap(pin.id) : entityPlaceOnMap(target, place)}>{pin?.label ?? place.label}</a>
    {/if}
  {/each}
</div>

<style>
  .overview { position: relative; }
  svg { display: block; width: 100%; border-radius: .45rem; }
  .marker { position: absolute; max-width: 50%; transform: translate(-50%, calc(-100% - 13px)); padding: .34rem .5rem; border-radius: .3rem; background: #231910; color: #ffe4a0; text-align: center; font-weight: 700; font-size: clamp(.8rem, 3.5cqi, 1rem); line-height: 1.15; box-shadow: 0 1px 4px #0006; }
  .marker::after { content: ''; position: absolute; left: 50%; top: calc(100% + 13px); transform: translate(-50%, -50%); width: 16px; height: 16px; background: #451414; border: 3px solid #ffdc72; border-radius: 50%; box-shadow: 0 0 0 2px #24160c; }
  a.marker:hover, a.marker:focus-visible { text-decoration: underline; }
  .below { transform: translate(-50%, 13px); }
  .below::after { top: -13px; }
  .landmark { background: #27302e; color: white; }
  .landmark::after { border-color: white; background: #344842; }
</style>
