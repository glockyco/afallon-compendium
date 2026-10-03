<script lang="ts">
  import { base } from '$app/paths';
  import KofiGlyph from '../KofiGlyph.svelte';
  import { markerColorCss, markerFor, type MarkerDefinition } from './marker-registry';
  import { markerGlyphSvg } from './icon-sheet';
  import type { PublicPlacement } from '@afallon/contracts/public';
  import { formatNumber } from '../format';
  import { placementPreviewMeta, spotMemberLabel } from './selection-context';

  export let canvas: HTMLCanvasElement;
  export let mapReady: boolean;
  export let mapUnavailable: boolean;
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
    {#if !mapReady}<div class="map-loading" role="status"><div class="loading-indicator"><div class="spinner" aria-hidden="true"></div><span>Loading map…</span></div></div>{/if}
    <div class="map-top-overlay">
      <div class="map-controls"><button class="icon-button" type="button" aria-label="Zoom In" on:click={onZoomIn}>+</button><button class="icon-button" type="button" aria-label="Zoom Out" on:click={onZoomOut}>−</button><button type="button" disabled={!mapReady} on:click={onFit}>Fit Map</button><a class="kofi-button" href="https://ko-fi.com/wowmuch" aria-label="Support on Ko-fi" title="Support on Ko-fi"><KofiGlyph /><span>Support</span></a></div>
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
