<script lang="ts">
  import { dev } from '$app/environment';
  import { MARKER_SIZE_RANGE, type MarkerDefinition, type MarkerId } from './marker-registry';
  import CategoryRow from './CategoryRow.svelte';
  import MapSidebarSection from './MapSidebarSection.svelte';
  import MapLayerControls, { type LayerOption } from './MapLayerControls.svelte';
  import type { PublicRelease } from '@afallon/contracts/public';
  import { formatCalendarDate } from '../format';
  import type { WorldOffsetOverrides } from './world-layout';

  export let collapsed: boolean;
  export let logoBase: string;
  /** The release of the selected publication, named at the end of the panel with its patch notes. */
  export let release: PublicRelease | undefined = undefined;
  export let searchInput: HTMLInputElement;
  export let query: string;
  export let searchLoading = false;
  export let sections: { id: string; label: string; markers: MarkerDefinition[] }[];
  export let categories: MarkerId[];
  export let categoryCounts: Record<MarkerId, number>;
  export let countsPending = false;
  /** Null while map data loads. */
  export let placementCount: number | null;
  export let isDefaultCategories: boolean;
  export let layerOptions: LayerOption[];
  export let tileLayerOptions: LayerOption[];
  export let gameMapOptions: LayerOption[];
  export let visibleTileLayerIds: string[];
  export let visibleGameMapIds: string[];
  export let capturedChecked: boolean;
  export let capturedPartial: boolean;
  export let gameMapsChecked: boolean;
  export let gameMapsPartial: boolean;
  export let showConnections: boolean;
  export let showMovement: boolean;
  export let showZones: boolean;
  export let markerSize: number;
  export let authoring: boolean;
  export let worldOffsetOverrides: WorldOffsetOverrides;
  export let onToggle: () => void;
  export let onQuery: (query: string) => void;
  export let onSearchFocus: () => void;
  export let onSubmitSearch: () => void;
  export let onResetCategories: () => void;
  export let onShowAllCategories: () => void;
  export let onToggleCategory: (category: MarkerId) => void;
  export let onToggleAllCategories: (categories: readonly MarkerId[]) => void;
  export let onToggleCaptured: () => void;
  export let onToggleMapLayer: (id: string) => void;
  export let onToggleGameMaps: () => void;
  export let onToggleGameMap: (id: string) => void;
  export let onToggleConnections: () => void;
  export let onToggleMovement: () => void;
  export let onToggleZones: () => void;
  export let onMarkerSizeChange: (size: number) => void;
  export let onResetMarkerSize: () => void;
  export let onToggleAuthoring: () => void;
  export let onExportWorldOffsets: () => void;
  export let onDiscardWorldOffsets: () => void;
</script>

<aside class:collapsed class="control-panel" aria-label="Map Controls">
  <div class="panel-header">
    {#if !collapsed}<a class="home-link" href="{logoBase}/" aria-label="Afallon Compendium Home"><img src="{logoBase}/logo.webp" alt="" /><span class="brand-copy"><strong>Afallon</strong><span>Compendium</span></span></a>{/if}
    <button class="panel-toggle" type="button" on:click={onToggle} aria-label={collapsed ? 'Expand Map Controls' : 'Collapse Map Controls'} title="⌘/Ctrl+B" aria-expanded={!collapsed}>{#if collapsed}<span class="desktop-toggle">»</span><span class="mobile-toggle">Filters</span>{:else}«{/if}</button>
  </div>
  {#if collapsed}
    <nav class="panel-rail" aria-label="Quick Category Toggles">{#each sections as section}<div class="rail-group" aria-label={section.label}>{#each section.markers as marker (marker.id)}<CategoryRow marker={marker} checked={categories.includes(marker.id)} count={categoryCounts[marker.id] ?? 0} pending={countsPending} compact onToggle={() => onToggleCategory(marker.id)} />{/each}</div>{/each}</nav>
  {:else}
    <div class="panel-body">
      <div class="control-section search-section"><div class="search-field"><span class="search-glyph" aria-hidden="true"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg></span><input id="map-search" bind:this={searchInput} value={query} on:focus={onSearchFocus} on:input={(event) => onQuery(event.currentTarget.value)} on:keydown={(event) => { if (event.key === 'Enter') { event.preventDefault(); onSubmitSearch(); } if (event.key === 'Escape' && query) { event.preventDefault(); onQuery(''); } }} placeholder="Search map spots…" aria-label="Search places, creatures, and items" autocomplete="off" />{#if searchLoading}<span class="search-spinner" role="status" aria-label="Loading search…"></span>{/if}<kbd class="search-key" aria-hidden="true">⌘K</kbd></div></div>
      <div class="categories-block"><div class="section-heading"><h2>Categories</h2><span class="heading-actions">{#if !isDefaultCategories}<button type="button" class="text-button" on:click={onResetCategories}>Reset</button>{/if}{#if categories.length > 0}<button type="button" class="text-button" on:click={onShowAllCategories}>Show All</button>{/if}</span><span class="count">{placementCount}</span></div>{#each sections as section (section.id)}<MapSidebarSection title={section.label} categories={section.markers} activeCategories={categories} counts={categoryCounts} {countsPending} storageKey={`afallon-map-section-${section.id}`} onToggleCategory={onToggleCategory} onToggleAll={onToggleAllCategories} />{/each}</div>
      <MapLayerControls {layerOptions} {tileLayerOptions} {gameMapOptions} {visibleTileLayerIds} {visibleGameMapIds} {capturedChecked} {capturedPartial} {gameMapsChecked} {gameMapsPartial} toggleCaptured={onToggleCaptured} toggleMapLayer={onToggleMapLayer} toggleGameMaps={onToggleGameMaps} toggleGameMap={onToggleGameMap} />
      <div class="control-section world-tools"><h2>Map Options</h2>
        <div class="marker-size-option">
          <div class="marker-size-heading"><label for="marker-size">Marker size</label><output for="marker-size">{markerSize}%</output></div>
          <input id="marker-size" type="range" min={MARKER_SIZE_RANGE.min} max={MARKER_SIZE_RANGE.max} step="1" value={markerSize} on:input={(event) => onMarkerSizeChange(event.currentTarget.valueAsNumber)} />
          <button type="button" class="text-button" disabled={markerSize === MARKER_SIZE_RANGE.default} on:click={onResetMarkerSize}>Reset Marker Size</button>
        </div>
        <label class="tool-option"><input type="checkbox" checked={showConnections} on:change={onToggleConnections} /><span>Travel connections</span></label><label class="tool-option"><input type="checkbox" checked={showMovement} on:change={onToggleMovement} /><span>NPC movement</span></label><label class="tool-option"><input type="checkbox" checked={showZones} on:change={onToggleZones} /><span>Zone areas and names</span></label>{#if dev}<label class="tool-option"><input type="checkbox" checked={authoring} on:change={onToggleAuthoring} /><span>Authoring mode</span></label>{#if authoring}<button type="button" class="quiet-button" on:click={onExportWorldOffsets}>Export World Offsets</button>{#if Object.keys(worldOffsetOverrides).length > 0}<button type="button" class="quiet-button" on:click={onDiscardWorldOffsets}>Discard {Object.keys(worldOffsetOverrides).length} Dragged Offsets</button>{/if}<p class="hint">Drag a map anywhere inside its rectangle to review its placement. Dragged offsets show only while authoring and stay in this browser until exported or discarded.</p>{/if}{/if}</div>
      <div class="map-links"><a class="c-link" href={logoBase + '/start/#stops'}>My Stops</a><a class="c-link" href="https://ko-fi.com/wowmuch">Support on Ko-fi</a></div>
      {#if release}<p class="release-note muted">Afallon {release.version} · Patched {formatCalendarDate(release.patchNotes.date)} · Data from {formatCalendarDate(release.dataDate)} · <a href={release.patchNotes.url} rel="external">Patch Notes</a></p>{/if}
    </div>
  {/if}
</aside>
