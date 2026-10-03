<script lang="ts">
  import { base } from '$app/paths';
  import { dev } from '$app/environment';
  import type { PublicKindEntry, StaticDocument } from '@afallon/contracts/public';
  import { markerColorCss } from './marker-registry';
  import { markerGlyphSvg } from './icon-sheet';
  import { formatNumber } from '../format';
  import MapDevelopmentDetails from './MapDevelopmentDetails.svelte';
  import type { SelectionContext } from './selection-context';

  export let detailsPanel: HTMLElement;
  export let context: SelectionContext | null;
  export let page: StaticDocument | null;
  export let itemKey: string | null;
  export let sourceCount: number;
  export let countsPending: boolean;
  export let registry: PublicKindEntry[];
  export let mapSpaceLabels: Readonly<Record<string, string>>;
  export let loading: boolean;
  export let error: string;
  export let staleSelection: string;
  export let hasSelection: boolean;
  export let onRetry: () => void;
  export let onClose: () => void;
  export let onSelectPlacement: (placementId: string, origin: HTMLElement, keyboard?: boolean) => void;

  $: kind = page ? registry.find((entry) => entry.kind === page?.kind) : undefined;
  $: pageHref = page && kind?.pages && page.document.ref.slug ? `${base}/${kind.route}/${page.document.ref.slug}/` : null;
  $: itemName = itemKey && page?.kind === 'items' ? page.document.ref.name : null;
</script>

<aside class="details-panel selection-panel" class:open={hasSelection} class:item-only={Boolean(itemKey && !context)} bind:this={detailsPanel} aria-label={itemKey && !context ? 'Item Sources' : 'Selected Map Spot'}>
  {#if hasSelection}
    <div class="selection-summary">
      <div class="details-header">
        <div><span class="eyebrow">{itemKey && !context ? 'Sources Of' : 'Selected Spot'}</span><h2 tabindex="-1">{context?.selected.label ?? page?.document.ref.name ?? (itemKey ? 'Item Sources' : 'Selection')}</h2></div>
        <button type="button" class="close-button" on:click={onClose}>Close</button>
      </div>
      {#if context}
        <div class="selection-identity">
          {#if context.marker}<span class="marker-badge" style:background={markerColorCss(context.marker)} aria-hidden="true">{@html markerGlyphSvg(context.marker)}</span>{/if}
          <div>
            {#if context.meta}<p class="selection-meta">{context.meta}</p>{/if}
            {#if context.placeName}<p class="selection-place"><span>Place</span><strong>{context.placeName}</strong></p>{/if}
            <p class="selection-place"><span>Map</span><strong>{context.mapName}</strong></p>
          </div>
        </div>
        {#if itemName}<p class="selection-source-context">Source For <strong>{itemName}</strong></p>{/if}
      {:else if itemKey}
        <div class="selection-source-row">
          <p class="selection-source-count">{#if countsPending}Finding Spots…{:else}{formatNumber(sourceCount)} {sourceCount === 1 ? 'Spot' : 'Spots'}{/if}</p>
          {#if pageHref}<a class="selection-page" href={pageHref}>Open Page</a>{/if}
        </div>
      {/if}
    </div>
    <div class="selection-content">
      {#if staleSelection}<div class="stale-warning" role="alert"><p>{staleSelection}</p></div>{/if}
      {#if error}<div class="stale-warning" role="alert"><p>{error}</p><button type="button" class="inline-link" on:click={onRetry}>Retry Details</button></div>{/if}
      {#if loading && !page}<p class="muted" role="status">Loading Details…</p>{/if}
      {#if context}
        {#if context.marker?.description}<p class="selection-description">{context.marker.description}</p>{/if}
        {#if context.marker?.guide}<a class="c-link" href={`${base}${context.marker.guide.href}`}>{context.marker.guide.label}</a>{/if}
        {#if context.spots.length > 1}
          <section class="selection-section" aria-label="Other Spots">
            <h3>Other Spots</h3>
            <p>Spot {formatNumber(context.spotIndex + 1)} of {formatNumber(context.spots.length)}</p>
            <div class="selection-navigation">
              <button type="button" disabled={!context.previous} on:click={(event) => context?.previous && onSelectPlacement(context.previous.placementId, event.currentTarget, event.detail === 0)}>Previous</button>
              <button type="button" disabled={!context.next} on:click={(event) => context?.next && onSelectPlacement(context.next.placementId, event.currentTarget, event.detail === 0)}>Next</button>
            </div>
          </section>
        {/if}
        {#if context.members.length > 1}
          <section class="selection-section" aria-label="Spots At This Location">
            <h3>{formatNumber(context.members.length)} Spots Here</h3>
            <div class="selection-members">
              {#each context.members as member, index (member.placementId)}
                <button type="button" aria-current={member.placementId === context.selected.placementId ? 'true' : undefined} aria-label={`${member.label}, Spot ${index + 1} of ${context.members.length}`} on:click={(event) => onSelectPlacement(member.placementId, event.currentTarget, event.detail === 0)}>{member.label}{#if context.members.some((other) => other !== member && other.label === member.label)} {' · '}{index + 1}{/if}</button>
              {/each}
            </div>
          </section>
        {/if}
      {/if}
      {#if pageHref && (context || !itemKey)}<a class="selection-page" href={pageHref}>Open Page</a>{/if}
      {#if dev}<MapDevelopmentDetails {page} selectedPlacement={context?.selected ?? null} {registry} {mapSpaceLabels} />{/if}
    </div>
  {:else}
    <div class="details-empty"><span class="eyebrow">Map Spots</span><p>Select a marker or a result to see its place, other spots, and page.</p></div>
  {/if}
</aside>
