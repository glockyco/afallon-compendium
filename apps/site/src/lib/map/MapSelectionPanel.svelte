<script lang="ts">
  import { base } from '$app/paths';
  import { dev } from '$app/environment';
  import { journal, storageWarning, toggleStop } from '../itinerary';
  import { tick } from 'svelte';
  import type { PublicKindEntry, PublicPlacement, StaticDocument } from '@afallon/contracts/public';
  import type { SearchIndexes } from '../map-search';
  import type { PublicationData } from '@afallon/contracts/public';
  import { formatNumber } from '../format';
  import { readerLevels } from '../reader-levels';
  import LevelControl from '../detail/LevelControl.svelte';
  import EntityLink from '../EntityLink.svelte';
  import MapDevelopmentDetails from './MapDevelopmentDetails.svelte';
  import { deriveSelectionFacts, type FactRow } from './selection-facts';
  import { spotMemberLabel, type SelectionContext } from './selection-context';
  import { markerColorCss } from './marker-registry';
  import { markerGlyphSvg } from './icon-sheet';

  export let detailsPanel: HTMLElement;
  export let context: SelectionContext | null;
  export let page: StaticDocument | null;
  export let itemPage: StaticDocument | null;
  export let itemKey: string | null;
  export let itemSource: string | null;
  export let sourceCount: number;
  export let countsPending: boolean;
  export let registry: PublicKindEntry[];
  export let mapSpaceLabels: Readonly<Record<string, string>>;
  export let data: PublicationData | null;
  export let indexes: SearchIndexes;
  export let documents: ReadonlyMap<string, StaticDocument>;
  export let loading: boolean;
  export let error: string;
  export let staleSelection: string;
  export let hasSelection: boolean;
  export let onRetry: () => void;
  export let onClose: () => void;
  export let onSelectPlacement: (placementId: string, origin: HTMLElement, keyboard?: boolean, step?: boolean, frame?: boolean) => void;
  export let onFrameDestination: (mapSpaceId: string, position: readonly [number, number]) => void;
  export let onSheetChange: () => void;

  type SheetState = 'peek' | 'half' | 'full';
  let sheet: SheetState = 'half';
  let content: HTMLDivElement;
  let touchStartY: number | null = null;
  let touchStartX: number | null = null;
  let lastSelection: string | null = null;
  let announced = '';
  $: selected = context?.selected ?? null;
  $: if (selected?.placementId !== lastSelection) {
    lastSelection = selected?.placementId ?? null;
    if (selected) announced = `${selected.label}, spot ${stepSpots.findIndex((spot) => spot.placementId === selected.placementId) + 1} of ${stepSpots.length}`;
    if (!selected) sheet = 'half';
  }
  $: facts = selected ? deriveSelectionFacts({
    selected, page: page?.kind === 'items' ? null : page, itemPage, itemSource,
    data, indexes, documents, coLocated: context?.members ?? [], readerLevels: $readerLevels,
  }) : null;
  $: targetPage = itemKey ? itemPage : page;
  $: kind = targetPage ? registry.find((entry) => entry.kind === targetPage?.kind) : undefined;
  $: pageHref = targetPage && kind?.pages && targetPage.document.ref.slug ? `${base}/${kind.route}/${targetPage.document.ref.slug}/` : null;
  $: pageAction = targetPage ? `Open ${targetPage.document.ref.name} Page` : '';
  $: stepSpots = itemKey && !itemSource ? indexes.placementsByEntryKey.get(itemKey) ?? []
    : facts && data ? facts.stepperPlacementIds.flatMap((id) => indexes.placementsById.get(id) ?? []) : context?.spots ?? [];
  $: spotIndex = selected ? stepSpots.findIndex((spot) => spot.placementId === selected.placementId) : -1;
  $: previous = spotIndex >= 0 && stepSpots.length > 1 ? stepSpots[(spotIndex - 1 + stepSpots.length) % stepSpots.length] : null;
  $: next = spotIndex >= 0 && stepSpots.length > 1 ? stepSpots[(spotIndex + 1) % stepSpots.length] : null;
  $: answerRows = facts?.answerRows.slice(0, 4) ?? [];
  $: moreRows = [...(facts?.answerRows.slice(4) ?? []), ...(facts?.disclosureRows ?? [])];
  $: moreLabel = facts?.kind === 'creature' || facts?.kind === 'boss' ? 'See all drops'
    : facts?.kind === 'container' ? 'See all contents'
    : facts?.kind === 'merchant' ? 'See all goods'
    : facts?.kind === 'gatheringNode' ? 'See all possible spawns'
    : 'More details';
  const proseLabels: Readonly<Record<string, true>> = {
    Starts: true, 'Turn In': true, To: true, From: true, Chance: true, Resource: true,
    Contents: true, Purpose: true, Action: true, Destination: true, Location: true, Banker: true, Property: true,
  };

  function displayRow(row: FactRow): { label: string; detail: string; value: string; nameIsRef: boolean } {
    const itemFact = /^(Drop|More Drops|May Contain|More Contents|For Sale|More Goods|May Gather|More Materials|Possible Spawns|This Spot|Also Inside|Can Make|More Recipes)$/.test(row.label);
    if (!itemFact || !row.ref?.name || !row.value.startsWith(row.ref.name)) return { label: row.label, detail: '', value: row.value, nameIsRef: false };
    const remainder = row.value.slice(row.ref.name.length).trim().replace(/^·\s*/, '');
    const [detail, ...odds] = remainder.split(' · ');
    const value = odds.length ? odds.join(' · ') : detail ?? '';
    return { label: row.ref.name, detail: facts?.kind === 'container' && detail === '× 1' ? '' : odds.length ? detail ?? '' : '',
      value: facts?.kind === 'gatheringNode' && row.label === 'Possible Spawns' ? value.replace(/% base chance at .+ level [\d,]+$/, '%') : value,
      nameIsRef: true };
  }
  function factLinkRef(row: FactRow): NonNullable<FactRow['ref']> {
    const ref = row.ref!;
    return row.art && !ref.icon && !ref.portrait ? { ...ref, icon: row.art } : ref;
  }
  async function step(spot: PublicPlacement, event: MouseEvent): Promise<void> {
    const origin = event.currentTarget as HTMLButtonElement;
    onSelectPlacement(spot.placementId, origin, event.detail === 0, true);
    announced = `${spot.label}, spot ${stepSpots.findIndex((candidate) => candidate.placementId === spot.placementId) + 1} of ${stepSpots.length}`;
    await tick();
    origin.focus({ preventScroll: true });
  }
  function onTouchStart(event: TouchEvent): void {
    if (!(event.target as HTMLElement).closest('.sheet-grip')) return;
    touchStartY = event.touches[0]?.clientY ?? null;
    touchStartX = event.touches[0]?.clientX ?? null;
  }
  function onTouchEnd(event: TouchEvent): void {
    const end = event.changedTouches[0];
    if (touchStartY === null || touchStartX === null || !end) return;
    const delta = end.clientY - touchStartY;
    if (Math.abs(delta) > 45 && Math.abs(delta) > Math.abs(end.clientX - touchStartX)) {
      const states: SheetState[] = ['peek', 'half', 'full'];
      const index = states.indexOf(sheet) + (delta < 0 ? 1 : -1);
      if (index < 0) onClose();
      else changeSheet(states[Math.min(index, 2)]!);
    }
    touchStartY = null;
    touchStartX = null;
  }
  function changeSheet(nextState: SheetState): void {
    sheet = nextState;
    content?.scrollTo({ top: 0 });
    requestAnimationFrame(onSheetChange);
  }
</script>

{#snippet factRow(row: FactRow)}
  {@const display = displayRow(row)}
  <div class="selection-row" class:prose={Boolean(proseLabels[row.label])} class:destination={facts?.kind === 'flightMaster' && (row.label === 'Flight' || row.label === 'More Flights')}>
    {#if facts?.kind === 'flightMaster' && (row.label === 'Flight' || row.label === 'More Flights')}
      <span>{row.value}</span>
    {:else}
      {#if !display.nameIsRef}
        {#if row.art}<img src={`${base}/data/${row.art.url}`} alt="" loading="lazy" />
        {:else if row.label === 'Possible Spawns' && context?.marker}<span class="selection-resource-icon" style:background={markerColorCss(context.marker)} aria-hidden="true">{@html markerGlyphSvg(context.marker)}</span>{/if}
      {/if}
      <span class="selection-row-label">{#if display.nameIsRef && row.ref}<EntityLink ref={factLinkRef(row)} {registry} />{:else}{display.label}{/if}{#if display.detail}<small>{display.detail}</small>{/if}</span>
      <strong>{#if !display.nameIsRef && row.ref && display.value.startsWith(row.ref.name)}<EntityLink ref={factLinkRef(row)} {registry} plain />{display.value.slice(row.ref.name.length)}{:else}{display.value}{/if}</strong>
    {/if}
  </div>
{/snippet}

<aside class="details-panel selection-panel" class:open={hasSelection} class:item-only={Boolean(itemKey && !context)} data-sheet={sheet} bind:this={detailsPanel} aria-label={itemKey && !context ? 'Item Sources' : 'Selected Map Spot'} on:touchstart={onTouchStart} on:touchend={onTouchEnd} on:transitionend={(event) => { if (event.target === detailsPanel && event.propertyName === 'height') onSheetChange(); }}>
  {#if hasSelection}
    <div class="sheet-grip">
      <button type="button" class="sheet-handle" aria-label={sheet === 'full' ? 'Show Half Sheet' : 'Expand Sheet'} on:click={() => changeSheet(sheet === 'full' ? 'half' : sheet === 'half' ? 'full' : 'half')}><span aria-hidden="true"></span></button>
      <div class="sheet-options" aria-label="Sheet Height"><button type="button" aria-pressed={sheet === 'peek'} on:click={() => changeSheet('peek')}>Peek</button><button type="button" aria-pressed={sheet === 'half'} on:click={() => changeSheet('half')}>Half</button><button type="button" aria-pressed={sheet === 'full'} on:click={() => changeSheet('full')}>Full</button></div>
    </div>
    <div class="selection-summary">
      <div class="details-header">
        <div><span class="eyebrow">{facts?.kindLabel ?? (itemKey ? 'Item Sources' : 'Selected Spot')}</span></div>
        <button type="button" class="close-button" aria-label="Close Selection" on:click={onClose}>×</button>
      </div>
      <div class="selection-heading">
        {#if facts?.art}<img src={`${base}/data/${facts.art.url}`} alt="" class="selection-art" />{/if}
        <div><h2 tabindex="-1" class:long-name={(facts?.title ?? page?.document.ref.name ?? '').length > 22}>{facts?.title ?? page?.document.ref.name ?? (itemKey ? 'Item Sources' : 'Selection')}</h2>
          {#if facts?.summary}<p class="selection-description">{facts.summary}</p>
          {:else if itemKey && !context}<p class="selection-description">Choose a spot to see how to get this item.</p>{/if}
        </div>
      </div>
      {#if facts?.chips.length}<div class="selection-chips">{#each facts.chips as chip}<span>{chip}</span>{/each}</div>{/if}
      {#if itemKey && !context}<p class="selection-source-count">{#if countsPending}Finding spots…{:else}{formatNumber(sourceCount)} {sourceCount === 1 ? 'spot' : 'spots'}{/if}</p>{/if}
    </div>
    <div class="selection-content" bind:this={content} aria-busy={loading}>
        {#if selected}
          {@const saved = $journal.stops.some((s) => s.id === selected?.placementId)}
          <div class="save-stop">
            <button type="button" class="c-action" aria-pressed={saved} on:click={() => selected && toggleStop({ id: selected.placementId, label: facts?.title || selected.label })}>{saved ? 'Remove Stop' : 'Save Stop'}</button>
            <a class="c-link" href={base + '/start/#stops'}>My stops ({$journal.stops.length})</a>
          </div>
          {#if $storageWarning}<p role="status">{$storageWarning}</p>{/if}
        {/if}
      {#if staleSelection}<div class="stale-warning" role="alert"><p>{staleSelection}</p></div>{/if}
      {#if error}<div class="stale-warning" role="alert"><p>{error}</p><button type="button" class="inline-link" on:click={onRetry}>Retry Details</button></div>{/if}
      {#if loading && !page && !facts?.answerRows.length}<p class="muted" role="status">Loading details…</p>{/if}
      {#if facts}
        {#if facts.kind !== 'flightMaster' && (facts.placeName || facts.mapName)}<p class="selection-place"><span>Place</span><strong>{facts.placeName ?? facts.mapName}</strong>{#if facts.placeName && facts.placeName !== facts.mapName}<small>{facts.mapName}</small>{/if}</p>{/if}
        <section class="selection-section c-card selection-answer">
          <div class="selection-answer-heading"><h3>{facts.answerHeading}</h3>{#if facts.kind === 'gatheringNode' && facts.answerHeading === 'Possible spawns'}<span>Chance per spawn</span>{/if}</div>
          {#if facts.skillControl}<div class="selection-skill-control"><LevelControl id="map-spawner-skill-level" readerId={facts.skillControl.readerId} label={`${facts.skillControl.label} level`} min={1} max={facts.skillControl.max} fallback={facts.skillControl.level} compact slider={false} /></div>{/if}
          {#if answerRows.length}
            <div class="selection-rows">{#each answerRows as row}{@render factRow(row)}{/each}</div>
          {:else}<p class="selection-no-answer">{facts.kind === 'travelPoint' ? 'Destination not available' : 'No further details available'}</p>{/if}
          {#if moreRows.length}<details class="selection-more"><summary>{moreLabel}</summary><div class="selection-rows">{#each moreRows as row}{@render factRow(row)}{/each}</div></details>{/if}
          {#if facts.travelTarget}<button type="button" class="c-action selection-travel-action" on:click={(event) => {
            const target = facts?.travelTarget;
            if (!target) return;
            if (target.placementId) onSelectPlacement(target.placementId, event.currentTarget, event.detail === 0, false, true);
            else onFrameDestination(target.mapSpaceId, target.position);
          }}>{facts.travelTarget.placementId ? 'Show Destination on Map' : 'View Destination Area'}</button>{/if}
        </section>
        {#if stepSpots.length > 1 && spotIndex >= 0}
          <section class="selection-section c-card" aria-label="Other spots"><h3>Other spots</h3>
            <div class="selection-navigation">
              <button type="button" aria-label="Previous spot" on:click={(event) => previous && step(previous, event)}>‹</button>
              <span>Spot {formatNumber(spotIndex + 1)} of {formatNumber(stepSpots.length)}</span>
              <button type="button" aria-label="Next spot" on:click={(event) => next && step(next, event)}>›</button>
            </div>
          </section>
        {/if}
        {#if context}
          <section class="selection-section c-card selection-at-spot" class:reserve-height={stepSpots.length > 1} aria-label="At this spot"><h3>At this spot</h3>
            {#if context.members.length > 1}
              <div class="selection-members">{#each context.members as member, index (member.placementId)}
                <button type="button" aria-current={member.placementId === context.selected.placementId ? 'true' : undefined} aria-label={spotMemberLabel(member, context.members)} on:click={(event) => onSelectPlacement(member.placementId, event.currentTarget, event.detail === 0)}>{spotMemberLabel(member, context.members)}</button>
              {/each}</div>
            {:else}<p class="selection-alone">No other markers at this spot.</p>{/if}
          </section>
        {/if}
        {#if context?.marker?.guide}<a class="c-link selection-guide" href={`${base}${context.marker.guide.href}`}>{context.marker.guide.label}</a>{/if}
      {/if}
      {#if dev}<MapDevelopmentDetails {page} selectedPlacement={context?.selected ?? null} {registry} {mapSpaceLabels} />{/if}
    </div>
    {#if pageHref}<div class="selection-actions"><a class="selection-page" href={pageHref}>{pageAction} ↗</a></div>{/if}
    <span class="sr-only" aria-live="polite">{announced}</span>
  {:else}
    <div class="details-empty"><span class="eyebrow">Map Spots</span><h2>Explore the map</h2><p>Select a marker or result to see what is here, where else to find it, and what you can get.</p></div>
  {/if}
</aside>

<style>
  .save-stop { margin-bottom: var(--c-space-block); display: flex; flex-wrap: wrap; align-items: center; gap: var(--c-space-block); }
</style>
