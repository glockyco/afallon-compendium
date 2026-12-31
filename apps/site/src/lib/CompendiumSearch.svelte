<script lang="ts">
  import { onMount, tick } from 'svelte';
  import { afterNavigate, goto } from '$app/navigation';
  import type { PublicKindEntry, PublicSearchEntry } from '@afallon/contracts/public';
  import { clientMapLoader } from './client-publication';
  import { base } from '$app/paths';
  import { destinations, search, searchIndex, type Destination } from './discovery';
  import EntityLink from './EntityLink.svelte';
  import { levelText, searchPlaceholder } from './format';
  import { entityOnMap, itemOnMap, nodeOnMap, placeOnMap } from './map-links';
  import { Search } from 'lucide';
  import { iconNodeToSvg } from './icon-svg';

  const searchGlyph = iconNodeToSvg(Search, 'currentColor');

  export let registry: PublicKindEntry[] = [];
  export let limit = 8;
  /**
   * The header shows the compact field, and the hub shows the large field. The component owns both sizes, so no page
   * style competes with them. The label is for screen readers in both.
   */
  export let size: 'compact' | 'large' = 'compact';

  let query = '';
  // Results show only while the reader is using the search. Focus leaving the search, Escape, or a followed result
  // closes them. Clicking the field, typing, or an arrow key reopens the same query.
  let open = false;
  let active = -1;
  let root: HTMLDivElement;
  let entries: PublicSearchEntry[] = [];
  let loading = false;
  let error = '';

  let sections: Destination[] = [];
  $: indexData = searchIndex(entries, destinations(registry, sections));
  $: results = query.trim() && !loading && !error ? search(query, indexData).slice(0, limit) : [];
  $: if (active >= results.length) active = results.length - 1;
  $: listId = `compendium-search-results-${size}`;
  // The hub's large field names what it finds. The header's field is narrow, so it says only what it searches.
  $: placeholder = size === 'large' ? searchPlaceholder(registry.filter((entry) => entry.searchable).map((entry) => entry.plural)) : 'Search the Compendium';

  // A result names its kind first. The level and the place follow when the search corpus publishes them.
  function entryDetail(entry: PublicSearchEntry): string {
    const kind = registry.find((candidate) => candidate.kind === entry.ref.kind)?.label;
    return [kind, entry.level === undefined ? null : `Level ${levelText(entry.level)}`, entry.place].filter((part): part is string => Boolean(part)).join(' · ');
  }

  // The search corpus is large, and parsing it holds the main thread. It loads when a reader first focuses or types in
  // the field, not with every page or on a passing pointer. The spinner shows in the field until it is ready.
  let requested = false;
  async function loadSearch(): Promise<void> {
    if (requested) return;
    const retry = Boolean(error);
    error = '';
    requested = true;
    loading = true;
    try {
      const headingsRequest = fetch(base + '/discover.json').then((r) => r.ok ? r.json() : []).catch(() => []);
      const loader = await clientMapLoader();
      if (retry) loader.retryFailed();
      const [indexes, loadedRegistry, headings] = await Promise.all([loader.loadIndexes(), registry.length ? registry : loader.loadRegistry(), headingsRequest]);
      sections = Array.isArray(headings) ? headings.filter((heading) => typeof heading?.title === 'string' &&
        typeof heading.detail === 'string' && typeof heading.href === 'string' && heading.href.startsWith('/mechanics/')) : [];
      entries = indexes.entries;
      registry = loadedRegistry;
    } catch (cause) {
      requested = false;
      error = cause instanceof Error ? cause.message : String(cause);
    } finally {
      loading = false;
    }
  }
  // A reader may type before hydration ends. The field then already has focus or text, so the corpus loads at once.
  onMount(() => { if (query || document.activeElement?.id === 'compendium-search') void loadSearch(); });
  // A followed result or any other navigation ends the search, so the next page opens without stale results.
  afterNavigate((navigated) => { if (navigated.type === 'enter') return; open = false; active = -1; query = ''; });

  function close(): void { open = false; active = -1; }
  function focusOut(event: FocusEvent): void {
    if (!root.contains(event.relatedTarget as Node | null)) close();
  }
  // Escape closes the results from the field or from a focused result, and returns focus to the field.
  function escape(event: KeyboardEvent): void {
    if (event.key !== 'Escape' || !open) return;
    close();
    root.querySelector<HTMLInputElement>('input')?.focus();
    event.preventDefault();
  }
  function keydown(event: KeyboardEvent): void {
    if (!results.length || event.isComposing) return;
    if (event.key === 'ArrowDown') { open = true; active = (active + 1) % results.length; event.preventDefault(); }
    else if (event.key === 'ArrowUp') { open = true; active = active <= 0 ? results.length - 1 : active - 1; event.preventDefault(); }
    else if (open && event.key === 'Enter' && !loading) {
      const entry = results[Math.max(active, 0)];
      const link = root.querySelector<HTMLAnchorElement>(`#${listId}-${Math.max(active, 0)} a`);
      if (entry && link) { event.preventDefault(); void goto(link.href); }
    }
    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      void tick().then(() => document.getElementById(listId + '-' + active)?.scrollIntoView({ block: 'nearest' }));
    }
  }
</script>

<div class="compendium-search" class:large={size === 'large'} bind:this={root} on:focusout={focusOut}>
  <label for="compendium-search" class="visually-hidden">Search the Compendium</label>
  <div class="input-wrap">
    <span class="glyph" aria-hidden="true">{@html searchGlyph}</span>
    <input id="compendium-search" type="search" bind:value={query} {placeholder} autocomplete="off" aria-busy={loading} aria-describedby={error ? 'compendium-search-error' : undefined} class:has-error={Boolean(error)} role="combobox" aria-expanded={open && results.length > 0} aria-controls={listId} aria-autocomplete="list"
      aria-activedescendant={open && active >= 0 ? `${listId}-${active}` : undefined}
      on:focus={loadSearch} on:click={() => { loadSearch(); if (query) open = true; }} on:input={() => { loadSearch(); open = true; active = -1; }} on:keydown={(event) => { escape(event); keydown(event); }} />
    {#if loading}<span class="spinner" aria-hidden="true"></span>{:else if error}<span id="compendium-search-error" class="error" role="alert" title={error}>Click to retry.</span>{/if}
  </div>
  <span class="visually-hidden" role="status">{loading ? 'Loading search…' : open && results.length ? results.length + ' suggestions' : ''}</span>
  {#if open && results.length > 0}
    <ul id={listId} role="listbox" aria-label="Search results" on:keydown={escape}>
      {#each results as row, index (row.key)}
        <li id={`${listId}-${index}`} role="option" aria-selected={index === active} class:active={index === active}>
          {#if 'link' in row}
            <a class="c-link" href={base + row.link.href}>{row.title}</a>
            <small>{row.link.detail}</small>
          {:else}
          {@const entry = row.entry}
          <EntityLink ref={entry.ref} {registry} tooltip={false} />
          {#if entryDetail(entry)}<small>{entryDetail(entry)}</small>{/if}
          {#if entry.hasPlacements}
            {@const href = entry.ref.kind === 'places' ? placeOnMap(entry.ref.key) : entry.ref.kind === 'items' ? itemOnMap(entry.ref.key) : entry.ref.kind === 'gatheringNodes' ? nodeOnMap(entry.ref.key) : entityOnMap(entry.ref.key)}
            <a class="map-link" {href}>Show on Map</a>
          {/if}
          {/if}
        </li>
      {/each}
    </ul>
  {:else if open && query.trim() && !loading && !error}
    <p class="empty" role="status">No matches. Try a shorter name or <a class="c-link" href={base + '/start/'}>browse beginner guides</a>.</p>
  {/if}
</div>

<style>
  .compendium-search { position: relative; max-width: 36rem; }
  .input-wrap { position: relative; }
  input { width: 100%; min-height: 2.3rem; padding: .4rem .65rem .4rem 2.1rem; border: 1px solid var(--c-line); border-radius: var(--c-radius-sm); background: var(--c-surface-0); color: var(--c-text-strong); }
  input:hover { border-color: var(--c-line-strong); }
  .glyph { position: absolute; top: 50%; left: .7rem; display: flex; color: var(--c-text-mute); transform: translateY(-50%); pointer-events: none; }
  .glyph :global(svg) { width: 1rem; height: 1rem; }
  .large .glyph { left: 1rem; }
  .large .glyph :global(svg) { width: 1.2rem; height: 1.2rem; }
  /* The large field sits on the artwork of the hub. It sets only its left padding, so the error state keeps its room. */
  .large { max-width: none; }
  .large input { min-height: 3.2rem; padding-left: 2.8rem; border-color: var(--c-frame-strong); border-radius: 6px; background: color-mix(in srgb, var(--c-surface-deep) 88%, transparent); font-size: var(--c-text-prose); box-shadow: 0 10px 30px var(--c-shadow); }
  input:where(.has-error) { padding-right: 10rem; }
  .spinner { position: absolute; top: 50%; right: .85rem; width: 1rem; height: 1rem; margin-top: -.5rem; border: 2px solid var(--c-text-mute); border-top-color: var(--c-accent); border-radius: 50%; pointer-events: none; animation: spin .7s linear infinite; }
  .error { position: absolute; top: 50%; right: .65rem; transform: translateY(-50%); color: var(--c-danger); font-size: var(--c-text-small); pointer-events: none; }
  .visually-hidden { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0; }
  @keyframes spin { to { transform: rotate(360deg); } }
  @media (prefers-reduced-motion: reduce) { .spinner { animation: none; } }
  input:focus-visible, a:focus-visible { outline: 2px solid var(--c-accent); outline-offset: 2px; }
  /* The results open under the field's right edge and are never narrower than a result line, even beside a short field. */
  ul, .empty { position: absolute; z-index: 12; right: 0; width: max(100%, min(24rem, calc(100vw - 2rem))); margin: .25rem 0 0; border: 1px solid var(--c-line-strong); background: var(--c-surface-1); box-shadow: 0 8px 22px var(--c-shadow); }
  ul { max-height: min(52dvh, 30rem); overflow-y: auto; overscroll-behavior: contain; display: grid; gap: 0; padding: .3rem; list-style: none; }
  .empty { padding: .75rem; color: var(--c-text-dim); font-size: var(--c-text-small); }
  li { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: .15rem .7rem; align-items: center; padding: .45rem; }
  li + li { border-top: 1px solid var(--c-line); }
  li:hover, li:focus-within, li.active { background: var(--c-surface-3); box-shadow: inset 2px 0 0 var(--c-accent); } small { grid-column: 1; color: var(--c-text-dim); }
  .map-link { grid-column: 2; grid-row: 1 / span 2; color: var(--c-accent); font-size: var(--c-text-small); }
</style>
