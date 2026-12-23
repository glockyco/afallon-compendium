<script lang="ts">
  import { base } from '$app/paths';
  import KofiGlyph from '../KofiGlyph.svelte';
  import { markerColorCss, markerFor, type MarkerDefinition } from './marker-registry';
  import { markerGlyphSvg } from './icon-sheet';
  import type { PublicPlacement, PublicationData } from '@afallon/contracts/public';
  import { formatNumber } from '../format';
  import { placementPreviewMeta, spotMemberLabel } from './selection-context';

  export let canvas: HTMLCanvasElement;
  export let mapReady: boolean;
  export let mapUnavailable: boolean;
  /** Map data failed after results appeared. The map area shows the error instead of a loading state. */
  export let dataFailed = false;
  export let previewPlacement: PublicPlacement | null;
  export let previewMarker: MarkerDefinition | null;
  export let previewGroup: PublicPlacement[];
  export let displayName: (placement: PublicPlacement) => string;
  export let displayPlace: (placement: PublicPlacement) => string | null;
  export let previewSelected = false;
  export let countsPending = false;
  export let resultCount: number;
  export let onZoomIn: () => void;
  export let onZoomOut: () => void;
  export let spaces: PublicationData['maps'];
  export let onSpace: (id: string) => void;
  export let onFit: () => void;
  export let onSelectPlacement: (placementId: string, origin: HTMLElement, keyboard?: boolean) => void;

  $: previewPlace = previewPlacement ? displayPlace(previewPlacement) : null;
  $: previewMeta = previewPlacement ? `${previewPlace ? `${previewPlace} · ` : ''}${placementPreviewMeta(previewPlacement)}` : '';
</script>

<div class="map-frame">
  <canvas class:ready={mapReady} bind:this={canvas} aria-label="Afallon map. Use the results list for keyboard navigation."></canvas>
  {#if mapUnavailable}
    <div class="map-unavailable" role="alert"><div><h2>Interactive Map Unavailable</h2><p>This browser could not start the map.</p><a href="https://get.webgl.org/webgl2/" target="_blank" rel="noreferrer">Check WebGL2 Support</a></div></div>
  {:else}
    {#if !mapReady && !dataFailed}<div class="map-loading" role="status"><div class="loading-indicator"><div class="spinner" aria-hidden="true"></div><span>Loading map…</span></div></div>{/if}
    <div class="map-top-overlay">
      <div class="map-controls"><button class="icon-button" type="button" aria-label="Zoom in" disabled={!mapReady} on:click={onZoomIn}>+</button><button class="icon-button" type="button" aria-label="Zoom out" disabled={!mapReady} on:click={onZoomOut}>−</button><button type="button" disabled={!mapReady} on:click={onFit}>Fit map</button>
        <select aria-label="Go to map" disabled={!mapReady} on:change={(event) => {
          onSpace(event.currentTarget.value);
          event.currentTarget.selectedIndex = 0;
        }}>
          <option value="" disabled selected>Go to…</option>
          {#each spaces as space}<option value={space.mapSpaceId}>{space.label}</option>{/each}
        </select><a class="kofi-button" href="https://ko-fi.com/wowmuch" aria-label="Support on Ko-fi" title="Support on Ko-fi"><KofiGlyph /><span>Support</span></a></div>
      {#if previewPlacement}
        <div class="hover-preview" class:has-guide={(previewSelected && Boolean(previewMarker?.guide)) || previewGroup.length > 1}>
          <div class="preview-title">
            {#if previewMarker}<span class="marker-badge" style:background={markerColorCss(previewMarker)} aria-hidden="true">{@html markerGlyphSvg(previewMarker)}</span>{/if}
            <strong>{displayName(previewPlacement)}</strong>
          </div>
          {#if previewMeta}<span class="preview-meta">{previewMeta}</span>{/if}
          {#if previewGroup.length > 1}
            <div class="preview-group" aria-label="Spots at This Location">
              <span>{previewGroup.length} Markers Here</span>
              {#each previewGroup as placement (placement.placementId)}
                <button type="button" aria-label={spotMemberLabel(placement, previewGroup)} on:click={(event) => onSelectPlacement(placement.placementId, event.currentTarget, event.detail === 0)}>{spotMemberLabel(placement, previewGroup)}</button>
              {/each}
            </div>
          {/if}
          {#if previewSelected && previewMarker?.description}<p class="preview-description">{previewMarker.description}</p>{/if}
          {#if previewSelected && previewMarker?.guide}<a class="c-link preview-guide" href={`${base}${previewMarker.guide.href}`}>{previewMarker.guide.label}</a>{/if}
        </div>
      {/if}
    </div>
    <div class="map-status" aria-live="polite">{#if countsPending}Finding spots…{:else}{formatNumber(resultCount)} {resultCount === 1 ? 'spot' : 'spots'} found{/if}</div>
  {/if}
</div>

<style>
  select { min-width: 0; width: 5.5rem; min-height: 36px; border: 1px solid var(--c-line); border-radius: var(--c-radius-sm); color: var(--c-text-strong); background: var(--c-surface-1); }
</style>
