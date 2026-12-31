<script lang="ts">
  import { base } from '$app/paths';
  import { dev } from '$app/environment';
  import { tick } from 'svelte';
  import type { PublicKindEntry, PublicPlace, PublicPlacement, StaticDocument } from '@afallon/contracts/public';
  import type { SearchIndexes } from '../map-search';
  import type { PublicationData } from '@afallon/contracts/public';
  import { formatNumber } from '../format';
  import { readerLevels } from '../reader-levels';
  import LevelControl from '../detail/LevelControl.svelte';
  import EntityLink from '../EntityLink.svelte';
  import MapDevelopmentDetails from './MapDevelopmentDetails.svelte';
  import { deriveSelectionFacts, type FactRow } from './selection-facts';
  import { derivePlaceFacts } from './place-facts';
  import { spotMemberLabel, type SelectionContext } from './selection-context';
  import { markerColorCss } from './marker-registry';
  import { markerGlyphSvg } from './icon-sheet';

  export let detailsPanel: HTMLElement;
  export let context: SelectionContext | null;
  /** The place whose spots the map shows. It stays while the reader goes through those spots. */
  export let place: PublicPlace | null;
  export let placeSpotCount: number;
  export let onShowPlace: () => void;
  export let onFold: () => void;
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
  export let onFocusMarker: () => void;

  // These rows stand above the answer, because they describe the selection and not what the reader finds there.
  const STAT_LABELS = new Set(['Health', 'Respawn', 'Boss Of', 'Dungeon', 'Part of', 'Entrance', 'Start', 'Cost', 'Services']);
  type SheetState = 'peek' | 'half' | 'full';
  let sheet: SheetState = 'half';
  let content: HTMLDivElement;
  // Beside the map the panel folds to a strip. On phones the sheet handle does that.
  let folded = false;
  let touchStartY: number | null = null;
  let touchStartX: number | null = null;
  let lastSelection: string | null = null;
  let announced = '';
  $: selected = context?.selected ?? null;
  $: selection = selected?.placementId ?? place?.ref.key ?? null;
  $: if (selection !== lastSelection) {
    lastSelection = selection;
    folded = false;
    announced = selected?.label ?? place?.ref.name ?? '';
    if (selection) void tick().then(() => content?.scrollTo({ top: 0 }));
    if (!selection) sheet = 'half';
  }
  $: facts = selected ? deriveSelectionFacts({
    selected, page: page?.kind === 'items' ? null : page, itemPage, itemSource,
    data, indexes, documents, coLocated: context?.members ?? [], readerLevels: $readerLevels,
  }) : place ? derivePlaceFacts(place, placeSpotCount) : null;
  $: targetPage = itemKey ? itemPage : page;
  $: kind = targetPage ? registry.find((entry) => entry.kind === targetPage?.kind) : undefined;
  $: pageHref = targetPage && kind?.pages && targetPage.document.ref.slug ? `${base}/${kind.route}/${targetPage.document.ref.slug}/` : null;
  $: pageAction = targetPage ? `View ${targetPage.document.ref.name}` : '';
  $: stepSpots = itemKey && !itemSource ? indexes.placementsByEntryKey.get(itemKey) ?? []
    : facts && data ? facts.stepperPlacementIds.flatMap((id) => indexes.placementsById.get(id) ?? []) : context?.spots ?? [];
  $: spotIndex = selected ? stepSpots.findIndex((spot) => spot.placementId === selected.placementId) : -1;
  $: previous = spotIndex >= 0 && stepSpots.length > 1 ? stepSpots[(spotIndex - 1 + stepSpots.length) % stepSpots.length] : null;
  $: next = spotIndex >= 0 && stepSpots.length > 1 ? stepSpots[(spotIndex + 1) % stepSpots.length] : null;
  $: stats = facts?.answerRows.filter(row => STAT_LABELS.has(row.label)) ?? [];
  $: answers = facts?.answerRows.filter(row => !stats.includes(row)) ?? [];
  $: answerRows = answers.slice(0, 4);
  $: moreRows = [...answers.slice(4), ...(facts?.disclosureRows ?? [])];
  $: moreLabel = facts?.kind === 'creature' || facts?.kind === 'boss' ? 'See all drops'
    : facts?.kind === 'container' ? 'See all contents'
    : facts?.kind === 'merchant' ? 'See all goods'
    : facts?.kind === 'gatheringNode' ? 'See all possible spawns'
    : facts?.kind === 'place' ? 'See all bosses'
    : 'More details';
  const proseLabels: Readonly<Record<string, true>> = {
    Starts: true, 'Turn In': true, To: true, From: true, Chance: true, Resource: true,
    Dungeon: true, 'Part of': true, Entrance: true, Start: true, Cost: true, Services: true,
    Contents: true, Purpose: true, Action: true, Destination: true, Location: true, Banker: true, Property: true,
  };

  function displayRow(row: FactRow): { label: string; detail: string; value: string; nameIsRef: boolean } {
    const itemFact = /^(Boss|Drop|More Drops|May Contain|More Contents|For Sale|More Goods|May Gather|More Materials|Possible Spawns|This Spot|Also Inside|Can Make|More Recipes)$/.test(row.label);
    if (!itemFact || !row.ref?.name || !row.value.startsWith(row.ref.name)) return { label: row.label, detail: '', value: row.value, nameIsRef: false };
    const remainder = row.value.slice(row.ref.name.length).trim().replace(/^·\s*/, '');
    const [detail, ...odds] = remainder.split(' · ');
    const value = odds.length ? odds.join(' · ') : detail ?? '';
    return { label: row.ref.name, detail: detail === '× 1' ? '' : odds.length ? detail ?? '' : '',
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
      <strong>{#if row.placementId}<button type="button" class="text-button" on:click={(event) => onSelectPlacement(row.placementId!, event.currentTarget, event.detail === 0, false, true)}>{row.value}</button>{:else if !display.nameIsRef && row.ref && display.value.startsWith(row.ref.name)}<EntityLink ref={factLinkRef(row)} {registry} plain />{display.value.slice(row.ref.name.length)}{:else}{display.value}{/if}</strong>
    {/if}
  </div>
{/snippet}

<aside class="details-panel selection-panel" class:open={hasSelection} class:folded class:item-only={Boolean(itemKey && !context)} data-sheet={sheet} bind:this={detailsPanel} aria-label={itemKey && !context ? 'Item Sources' : place && !context ? 'Selected Place' : 'Selected Map Spot'} on:touchstart={onTouchStart} on:touchend={onTouchEnd}>
  {#if hasSelection}
    <div class="sheet-grip">
      <button type="button" class="sheet-handle" aria-label={sheet === 'full' ? 'Show Half Sheet' : 'Expand Sheet'} on:click={() => changeSheet(sheet === 'full' ? 'half' : sheet === 'half' ? 'full' : 'half')}><span aria-hidden="true"></span></button>
    </div>
    <div class="selection-summary">
      <div class="details-header">
        <div><span class="eyebrow">{facts?.kindLabel ?? (itemKey ? 'Item Sources' : 'Selected Spot')}</span></div>
        {#if selected}
          <button type="button" class="focus-marker" on:click={onFocusMarker} aria-label="Focus on map" title="Focus on map">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 1v4m0 14v4M1 12h4m14 0h4"/></svg>
          </button>
        {/if}
        <button type="button" class="panel-toggle details-toggle" aria-expanded={!folded} aria-label={folded ? 'Expand Details' : 'Collapse Details'} on:click={() => { folded = !folded; onFold(); }}>{folded ? '«' : '»'}</button>
        <button type="button" class="close-button" aria-label="Close Selection" on:click={onClose}>×</button>
      </div>
    </div>
    <div class="selection-content" bind:this={content} aria-busy={loading}>
      {#if place && context}<button type="button" class="text-button selection-back" on:click={onShowPlace}>‹ {place.ref.name}</button>{/if}
      <div class="selection-heading">
        {#if facts?.art}<img src={`${base}/data/${facts.art.url}`} alt="" class="selection-art" />{/if}
        <div><h2 tabindex="-1" class:long-name={(facts?.title ?? page?.document.ref.name ?? '').length > 22}>{facts?.title ?? page?.document.ref.name ?? (itemKey ? 'Item Sources' : 'Selection')}</h2>
          {#if facts?.summary}<p class="selection-description">{facts.summary}</p>
          {:else if itemKey && !context}<p class="selection-description">Choose a spot to see how to get this item.</p>{/if}
        </div>
      </div>
      {#if facts?.chips.length}<div class="selection-chips">{#each facts.chips as chip}<span>{chip}</span>{/each}</div>{/if}
      {#if itemKey && !context}<p class="selection-source-count">{#if countsPending}Finding spots…{:else}{formatNumber(sourceCount)} {sourceCount === 1 ? 'spot' : 'spots'}{/if}</p>{/if}
      {#if staleSelection}<div class="stale-warning" role="alert"><p>{staleSelection}</p></div>{/if}
      {#if error}<div class="stale-warning" role="alert"><p>{error}</p><button type="button" class="inline-link" on:click={onRetry}>Retry Details</button></div>{/if}
      {#if loading && !page && !facts?.answerRows.length}<p class="muted" role="status">Loading details…</p>{/if}
      {#if facts}
        {#if facts.kind !== 'flightMaster' && (facts.placeName || facts.mapName)}
          <p class="selection-place">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16" aria-hidden="true"><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></svg>
            <span>{facts.placeName ?? facts.mapName}{#if facts.placeName && facts.mapName && facts.placeName !== facts.mapName}{' · '}{facts.mapName}{/if}</span>
          </p>
        {/if}
        {#if stepSpots.length > 1 && spotIndex >= 0}
          <section class="selection-navigation" aria-label="Other spots">
              <button type="button" aria-label="Previous spot" on:click={(event) => previous && step(previous, event)}>‹</button>
              <span>Spot {formatNumber(spotIndex + 1)} of {formatNumber(stepSpots.length)}</span>
              <button type="button" aria-label="Next spot" on:click={(event) => next && step(next, event)}>›</button>
          </section>
        {/if}
        {#if stats.length}
          <div class="selection-rows selection-stats">{#each stats as row}{@render factRow(row)}{/each}</div>
        {/if}
        {#if answerRows.length || moreRows.length || facts.travelTarget || facts.kind === 'travelPoint' || facts.skillControl}
          <section class="selection-section selection-answer">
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
        {/if}
        {#if context && context.members.length > 1}
          <section class="selection-section selection-at-spot" aria-label="At this spot"><h3>At this spot</h3>
              <div class="selection-members">{#each context.members as member, index (member.placementId)}
                <button type="button" aria-current={member.placementId === context.selected.placementId ? 'true' : undefined} aria-label={spotMemberLabel(member, context.members)} on:click={(event) => onSelectPlacement(member.placementId, event.currentTarget, event.detail === 0)}>{spotMemberLabel(member, context.members)}</button>
              {/each}</div>
          </section>
        {/if}
        {#if context?.marker?.guide}<a class="c-link selection-guide" href={`${base}${context.marker.guide.href}`}>{context.marker.guide.label}</a>{/if}
      {/if}
      {#if dev}<MapDevelopmentDetails {page} selectedPlacement={context?.selected ?? null} {registry} {mapSpaceLabels} />{/if}
    </div>
    {#if pageHref}<div class="selection-actions"><a class="selection-page" href={pageHref}>{pageAction} <span aria-hidden="true">→</span></a></div>{/if}
    <span class="sr-only" aria-live="polite">{announced}</span>
  {:else}
    <div class="details-empty"><span class="eyebrow">Map Spots</span><h2>Explore the map</h2><p>Select a marker or result to see what is here, where else to find it, and what you can get.</p></div>
  {/if}
</aside>
