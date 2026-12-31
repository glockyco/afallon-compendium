<script lang="ts">
  import KofiGlyph from '../KofiGlyph.svelte';
  import { markerColorCss, type MarkerDefinition } from './marker-registry';
  import { markerGlyphSvg } from './icon-sheet';
  import type { PublicPlacement } from '@afallon/contracts/public';
  import { placementPreviewMeta } from './selection-context';

  export let canvas: HTMLCanvasElement;
  export let mapReady: boolean;
  export let mapUnavailable: boolean;
  /** Why the map could not start, when the browser is not the reason. */
  export let unavailableReason = '';
  /** Map data failed after results appeared. The map area shows the error instead of a loading state. */
  export let dataFailed = false;
  export let previewPlacement: PublicPlacement | null;
  export let previewMarker: MarkerDefinition | null;
  export let displayName: (placement: PublicPlacement) => string;
  export let displayPlace: (placement: PublicPlacement) => string | null;
  export let panelCollapsed: boolean;
  export let onFilters: () => void;
  export let onZoomIn: () => void;
  export let onZoomOut: () => void;
  export let onFit: () => void;

  $: previewPlace = previewPlacement ? displayPlace(previewPlacement) : null;
  $: previewMeta = previewPlacement ? `${previewPlace ? `${previewPlace} · ` : ''}${placementPreviewMeta(previewPlacement)}` : '';
</script>

<div class="map-frame">
  <canvas tabindex="0" class:ready={mapReady} bind:this={canvas} aria-label="Afallon map. Use the results list for keyboard navigation."></canvas>
  {#if mapUnavailable}
    <div class="map-unavailable" role="alert"><div><h2>Interactive Map Unavailable</h2>{#if unavailableReason}<p>{unavailableReason}</p>{:else}<p>This browser could not start the map.</p><a href="https://get.webgl.org/webgl2/" target="_blank" rel="noreferrer">Check WebGL2 Support</a>{/if}</div></div>
  {:else}
    {#if !mapReady && !dataFailed}<div class="map-loading" role="status"><div class="loading-indicator"><div class="spinner" aria-hidden="true"></div><span>Loading map…</span></div></div>{/if}
  {/if}
  <div class="map-top-overlay">
    <div class="map-controls">
      <button type="button" class="map-filters" aria-expanded={!panelCollapsed} on:click={onFilters}>Filters</button>
      {#if !mapUnavailable}
        <button class="icon-button" type="button" aria-label="Zoom in" disabled={!mapReady} on:click={onZoomIn}>+</button>
        <button class="icon-button" type="button" aria-label="Zoom out" disabled={!mapReady} on:click={onZoomOut}>−</button>
        <button type="button" disabled={!mapReady} on:click={onFit}>Fit map</button>
        <a class="kofi-button" href="https://ko-fi.com/wowmuch" aria-label="Support on Ko-fi" title="Support on Ko-fi"><KofiGlyph /><span>Support</span></a>
      {/if}
    </div>
    {#if previewPlacement}
      <div class="hover-preview">
        <div class="preview-title">
          {#if previewMarker}<span class="marker-badge" style:background={markerColorCss(previewMarker)} aria-hidden="true">{@html markerGlyphSvg(previewMarker)}</span>{/if}
          <strong>{displayName(previewPlacement)}</strong>
        </div>
        {#if previewMeta}<span class="preview-meta">{previewMeta}</span>{/if}
      </div>
    {/if}
  </div>
</div>
