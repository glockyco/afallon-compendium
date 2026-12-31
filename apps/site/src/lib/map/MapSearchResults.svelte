<script lang="ts">
  import type { PublicPlacement } from '@afallon/contracts/public';
  import type { ResultSummary } from '../map-search-types';
  import { markerColorCss } from './marker-registry';
  import { markerGlyphSvg } from './icon-sheet';
  import { formatNumber } from '../format';
  export let pending = false;
  export let error = '';
  export let onRetry: () => void;
  export let resultList: HTMLElement;
  export let collapsed: boolean;
  export let displayedResults: PublicPlacement[];
  export let totalResults: number;
  export let resultLimit: number;
  export let placementCount: number;
  export let searching: boolean;
  /** The place that the results are limited to. */
  export let place: { name: string; empty: boolean } | null = null;
  export let selectedPlacementId: string | null;
  export let summaryFor: (placement: PublicPlacement) => ResultSummary;
  export let displayName: (placement: PublicPlacement) => string;
  export let displayPlace: (placement: PublicPlacement) => string | null;
  export let onToggle: () => void;
  export let onShowMore: () => void;
  export let onSelectPlacement: (placementId: string, origin: HTMLElement, keyboard?: boolean) => void;
  export let onHover: (placement: PublicPlacement) => void;
  export let onClearHover: () => void;
</script>

<section class:collapsed class="results" aria-labelledby="results-heading" bind:this={resultList}>
  <div class="results-header">
    <div>
      <h2 id="results-heading">{place ? `Results in ${place.name}` : 'Results'} <span aria-live="polite">{pending ? '…' : formatNumber(placementCount)}</span></h2>
      {#if error}<p role="alert">{error} <button type="button" on:click={onRetry}>Retry Search</button></p>{/if}
      {#if !pending && totalResults > resultLimit}<p class="result-limit">Showing {formatNumber(displayedResults.length)} of {formatNumber(totalResults)} spots</p>{/if}
    </div>
    <div class="results-actions"><button type="button" class="quiet-button" aria-expanded={!collapsed} aria-controls="results-content" on:click={onToggle}>{collapsed ? 'Show Results' : 'Hide Results'}</button></div>
  </div>
  <div id="results-content" hidden={collapsed}>
    {#if !pending && !error && placementCount === 0}<p class="empty">{place?.empty ? `No spots are known in ${place.name}.` : searching ? 'No spots found. Try a shorter item or place name.' : 'No spots match these filters. Open Filters and choose Show All.'}</p>{:else}
      <ol class="result-list">{#each displayedResults as placement (placement.placementId)}
        {@const summary = summaryFor(placement)}
        {@const title = displayName(placement)}
        {@const stop = displayPlace(placement)}
        <li><button data-result type="button" class:selected-result={placement.placementId === selectedPlacementId} on:click={(event) => onSelectPlacement(placement.placementId, event.currentTarget, event.detail === 0)} on:mouseenter={() => onHover(placement)} on:mouseleave={onClearHover} on:focus={() => onHover(placement)} on:blur={onClearHover}><span class="marker-badge" style:background={markerColorCss(summary.marker)} aria-hidden="true">{@html markerGlyphSvg(summary.marker)}</span><span class="result-copy"><strong>{title}</strong>{#if stop || summary.categories !== title}<small>{stop ? `${stop} · ${summary.categories}` : summary.categories}</small>{/if}</span></button></li>
      {/each}</ol>
      {#if !pending && !error && totalResults > displayedResults.length}<button type="button" class="quiet-button more-results" on:click={onShowMore}>Show More Spots</button>{/if}
    {/if}
  </div>
</section>
