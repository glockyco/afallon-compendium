<script lang="ts">
  import { afterNavigate, pushState, replaceState } from '$app/navigation';
  import { dev } from '$app/environment';
  import { base } from '$app/paths';
  import './compendium.css';
  import './MapExplorer.css';
  import { onMount, tick } from 'svelte';
  import type { MapAdapter, MapRendererController, MapViewState } from './map-renderer';
  import { clientMapLoader } from './client-publication';
  import { MapController, type MapSnapshot } from './map-controller';
  import { emptySearchIndexes, getCategoryCounts, rankResults, selectionHighlightIds, summarizePlacements } from './map-search';
  import { DEFAULT_MAP_STATE, itemSourcePlacementIds, nodePlacePlacementIds, writeMapUrl } from './map-state';
  import type { MapState } from './map-state';
  import MapSelectionPanel from './map/MapSelectionPanel.svelte';
  import MapCanvasShell from './map/MapCanvasShell.svelte';
  import MapSearchResults from './map/MapSearchResults.svelte';
  import { restoredLink, boundsView, inboundCameraView, deriveMapResults } from './map/map-decisions';
  import { selectionContext, spotPlace, spotTitle } from './map/selection-context';
  import MapSidebar from './map/MapSidebar.svelte';
  import type { ResultSummary } from './map-search-types';
  import type { LayerOption } from './map/MapLayerControls.svelte';

  import {
    MARKER_IDS,
    DEFAULT_MARKER_IDS,
    MARKER_SECTION_LABELS,
    MARKER_SECTION_ORDER,
    markerFor,
    resolveMarker,
    type MarkerId,
  } from './map/marker-registry';
  import { MAX_VIEW_ZOOM, MIN_VIEW_ZOOM } from './map/interaction';
  import { canonicalLayerIds, NO_IMAGERY_LAYER_ID } from './map/layer-policy';
  import { arrivalView } from './map/map-navigation';
  import { clearWorldOffsetOverrides, downloadWorldOffsets, effectiveMapDelta, effectivePlacementPosition, loadWorldOffsetOverrides, saveWorldOffsetOverrides, NO_WORLD_OVERRIDES, type WorldOffsetOverrides } from './map/world-layout';
  import type { PublicPlacement, PublicRelease, PublicationData, StaticDocument } from '@afallon/contracts/public';

  /** The release of the selected publication. The map sidebar names it with its patch notes. */
  import { stationPage, type StationAreas } from './station-places';
  export let stationAreas: StationAreas = {};
  export let release: PublicRelease | undefined = undefined;

  const RESULT_LIMIT = 200;
  let resultLimit = RESULT_LIMIT;
  let previousResultState: MapState = DEFAULT_MAP_STATE;
  const WEBGL_STARTUP_FAILURE = /webgl map unavailable|failed to create webgl context|webgl creation failed|webgl is not supported|exhausted gl driver options/i;

  let canvas: HTMLCanvasElement;
  let resultList: HTMLElement;
  let detailsPanel: HTMLElement;
  let searchInput: HTMLInputElement;
  let snapshot: MapSnapshot | null = null;
  let controller: MapController | null = null;
  let rendererStarting = false;
  let disposed = false;
  let adapter: MapAdapter | null = null;
  let renderer: MapRendererController | null = null;
  let mapReady = false;
  // The workspace renders on mount rather than in the prerendered page, because the viewport width decides its layout.
  let mounted = false;
  let rendererModule: Promise<typeof import('./map-renderer')> | null = null;
  let mapUnavailable = false;
  let rendererError = '';
  let canvasHoverId: string | null = null;
  let resultHoverId: string | null = null;
  $: hoveredId = resultHoverId ?? canvasHoverId;
  let view: MapViewState = { target: [0, 0, 0], zoom: -1 };
  let adapterReady = false;
  let detailOrigin: HTMLElement | null = null;
  let pendingFocusObserver: MutationObserver | null = null;
  let authoring = false;
  let panelCollapsed = false;
  let resultsCollapsed = false;
  let worldOffsetOverrides: WorldOffsetOverrides = {};
  let inboundLink: MapState | null = null;
  let fittedInboundLink = false;
  let initialMarkerAdjusted: string | null = null;
  let pendingSearchSelection: string | null = null;
  const initialIndexes = emptySearchIndexes();
  const initialDocuments: ReadonlyMap<string, StaticDocument> = new Map();
  const idleRequest = { status: 'idle' } as const;

  let publication: PublicationData | null = null;
  let searchIndexes = initialIndexes;
  let searchState: MapSnapshot['search'] = idleRequest;
  let documents = initialDocuments;
  let layerIds = DEFAULT_MAP_STATE.layerIds;
  let categoryIds = DEFAULT_MAP_STATE.categories;

  $: state = snapshot?.state ?? DEFAULT_MAP_STATE;
  $: if (snapshot && publication !== snapshot.publication) publication = snapshot.publication;
  $: if (snapshot && searchIndexes !== snapshot.indexes) searchIndexes = snapshot.indexes;
  $: if (snapshot && documents !== snapshot.documents) documents = snapshot.documents;
  $: mapState = snapshot?.map ?? idleRequest;
  $: if (snapshot && searchState !== snapshot.search) searchState = snapshot.search;
  $: detailLoading = snapshot?.detail.status === 'loading';
  $: detailError = snapshot?.detail.status === 'error' ? snapshot.detail.message : '';
  $: staleSelection = snapshot?.staleSelection ?? '';
  $: loadError = mapState.status === 'error' ? mapState.message : rendererError;
  $: if (layerIds !== state.layerIds) layerIds = state.layerIds;
  $: if (categoryIds !== state.categories) categoryIds = state.categories;
  $: categories = categoryIds.filter((id): id is MarkerId => MARKER_IDS.includes(id as MarkerId));
  $: selectedId = state.selectedPlacementId;
  $: itemKey = state.itemKey;
  $: itemSource = state.itemSource;
  $: selectedEntityKey = state.entityKey;
  $: nodePlace = state.nodePlace;
  $: placeKey = state.placeKey;
  $: query = state.query;
  $: showZones = state.showZones;
  $: showConnections = state.showConnections;
  $: showMovement = state.showMovement;
  $: markerSize = state.markerSize;
  $: if (state.query !== previousResultState.query || state.categories !== previousResultState.categories
    || state.itemKey !== previousResultState.itemKey || state.itemSource !== previousResultState.itemSource
    || state.entityKey !== previousResultState.entityKey || state.nodePlace !== previousResultState.nodePlace
    || state.placeKey !== previousResultState.placeKey) {
    previousResultState = state;
    resultLimit = RESULT_LIMIT;
  }

  $: layerOptions = (publication?.tileLayers ?? []).map((layer): LayerOption => ({ id: layer.id, label: mapSpaceLabels[layer.mapSpaceId] ?? layer.mapSpaceId, kind: layer.kind })).sort((left, right) => left.label.localeCompare(right.label));
  $: tileLayerOptions = layerOptions.filter((option) => option.kind === 'captured');
  $: gameMapOptions = layerOptions.filter((option) => option.kind === 'game-map');
  $: visibleTileLayerIds = layerIds.includes('captured') ? tileLayerOptions.map((option) => option.id) : tileLayerOptions.filter((option) => layerIds.includes(option.id)).map((option) => option.id);
  $: capturedChecked = visibleTileLayerIds.length > 0;
  $: capturedPartial = visibleTileLayerIds.length > 0 && visibleTileLayerIds.length < tileLayerOptions.length;
  $: visibleGameMapIds = layerIds.includes('game-maps') ? gameMapOptions.map((option) => option.id) : gameMapOptions.filter((option) => layerIds.includes(option.id)).map((option) => option.id);
  $: gameMapsChecked = visibleGameMapIds.length > 0;
  $: gameMapsPartial = visibleGameMapIds.length > 0 && visibleGameMapIds.length < gameMapOptions.length;
  $: allMapPlacements = publication?.placements ?? [];
  $: registry = snapshot?.registry ?? [];
  $: mapSpaceLabels = Object.fromEntries((publication?.maps ?? []).map((map) => [map.mapSpaceId, map.label]));
  $: entriesByKey = searchIndexes.entriesByKey;
  $: itemPlacementIds = new Set((itemKey ? searchIndexes.placementsByEntryKey.get(itemKey) ?? [] : []).map((placement) => placement.placementId));
  $: selectedNode = selectedEntityKey && entriesByKey.get(selectedEntityKey)?.ref.kind === 'gatheringNodes';
  $: nodePlacementIds = new Set((selectedNode ? searchIndexes.placementsByEntryKey.get(selectedEntityKey!) ?? [] : []).map((placement) => placement.placementId));
  $: nodePlaceIds = nodePlace && (selectedPage?.kind === 'gatheringNodes' || selectedPage?.kind === 'craftingStations') ? nodePlacePlacementIds(
    selectedPage.document, nodePlace, publishedPage?.kind === 'craftingStations' ? publishedPage.document : undefined,
  ) : null;
  $: variantPlacementIds = selectedPlace?.space?.placementIds ? new Set(selectedPlace.space.placementIds) : null;
  $: searchNeedle = query.trim().toLocaleLowerCase();
  $: derivedResults = deriveMapResults({
    placements: allMapPlacements, indexes: searchIndexes, categories, entityKey: selectedEntityKey,
    itemKey, itemPlacementIds, itemSource, sourcePlacementIds, nodeSelected: Boolean(selectedNode),
    nodePlacementIds, nodePlace, nodePlaceIds, variantPlacementIds, searchLoaded: searchState.status === 'loaded',
    searchNeedle,
  });
  $: matchingPlacements = derivedResults.matching;
  $: categoryCounts = derivedResults.categoryCounts;
  $: publishedCounts = getCategoryCounts(allMapPlacements);
  $: isDefaultCategories = categories.length === DEFAULT_MARKER_IDS.length && DEFAULT_MARKER_IDS.every((id) => categories.includes(id));
  $: markerSections = MARKER_SECTION_ORDER.map((section) => ({
    id: section,
    label: MARKER_SECTION_LABELS[section],
    // Before map data arrives every category is listed with a pending count, so the list keeps its rows when the data loads.
    markers: MARKER_IDS.filter((category) => !publication || publishedCounts[category] > 0 || categories.includes(category)).map((category) => markerFor(category)).filter((marker) => marker.section === section),
  })).filter((section) => section.markers.length > 0);
  $: effectiveOffsets = authoring ? worldOffsetOverrides : NO_WORLD_OVERRIDES;
  $: selectedPlacement = searchIndexes.placementsById.get(selectedId ?? '') ?? null;
  $: hoveredPlacement = searchIndexes.placementsById.get(hoveredId ?? '') ?? null;
  // Selection has persistent context in the panel; the preview follows only unselected hover.
  $: previewPlacement = hoveredPlacement && hoveredPlacement.placementId !== selectedId ? hoveredPlacement : null;
  $: previewMarkerId = previewPlacement ? resolveMarker(previewPlacement) : null;
  $: previewMarker = previewMarkerId ? markerFor(previewMarkerId) : null;
  $: selectedDocumentKey = itemKey ?? selectedEntityKey ?? placeKey ?? selectedPlacement?.entityKeys.find((key) => documents.has(key)) ?? null;
  $: publishedPage = selectedDocumentKey ? documents.get(selectedDocumentKey) ?? null : null;
  $: selectedPage = publishedPage && stationPage(publishedPage, stationAreas);
  $: selectedEntityPage = selectedPlacement?.entityKeys.map((key) => documents.get(key)).find((document) => document && document.kind !== 'items') ?? null;
  $: sourcePlacementIds = itemSource && selectedPage?.kind === 'items' ? itemSourcePlacementIds(selectedPage.document, itemSource) : null;
  $: selectedPlace = selectedPage?.kind === 'places' ? selectedPage.document : null;
  $: selectedRegionIds = selectedPlace?.space?.regionIds ?? [];
  $: resultPlacements = derivedResults.results;
  $: rankedResults = rankResults(searchNeedle, resultPlacements);
  $: selectedContext = selectionContext(selectedPlacement, publication, searchIndexes, effectiveOffsets, itemKey ? null : selectedPage);
  $: displayedResults = rankedResults.slice(0, resultLimit);
  $: highlightedPlacementIds = itemSource ? [...(sourcePlacementIds ?? [])] : nodePlace ? [...(nodePlaceIds ?? [])] : selectionHighlightIds(selectedPlacement, selectedEntityKey, itemKey, searchIndexes);
  $: matchingPlacementIds = new Set(matchingPlacements.map((placement) => placement.placementId));
  $: extraSelection = selectedPlacement && !staleSelection && !matchingPlacementIds.has(selectedPlacement.placementId) ? selectedPlacement : null;
  $: extraRelatedPlacements = highlightedPlacementIds.filter((id) => !matchingPlacementIds.has(id) && id !== extraSelection?.placementId)
    .flatMap((id) => searchIndexes.placementsById.get(id) ?? []);
  $: adapterPlacements = extraSelection || extraRelatedPlacements.length
    ? [...matchingPlacements, ...(extraSelection ? [extraSelection] : []), ...extraRelatedPlacements] : matchingPlacements;
  $: hoveredPlacementIds = hoveredId ? [hoveredId] : [];
  $: resultsPending = !publication || Boolean((selectedEntityKey || searchNeedle) && searchState.status !== 'loaded') || Boolean(itemSource && selectedPage?.kind !== 'items') || Boolean(selectedNode && selectedPage?.kind !== 'gatheringNodes');
  $: resultsError = searchState.status === 'error' ? searchState.message : '';
  $: if ((mapReady || mapUnavailable) && searchState.status === 'loaded' && selectedEntityKey && !selectedId
    && !itemKey && !placeKey && !searchNeedle && resultPlacements.length) {
    const first = resultPlacements[0]!;
    const explicitView = inboundLink?.entityKey === selectedEntityKey && Boolean(inboundLink.view);
    fittedInboundLink = true;
    controller?.dispatch({ type: 'replace', state: { ...state, selectedPlacementId: first.placementId } }, 'replace');
    if (!explicitView) {
      frameSelected(first);
      void tick().then(() => keepSelectionVisible(first));
    }
  }
  $: if ((mapReady || mapUnavailable) && selectedPage?.kind === 'items' && itemKey && !selectedId
    && !searchNeedle && (!itemSource || sourcePlacementIds) && resultPlacements.length) {
    const first = resultPlacements[0]!;
    const explicitView = inboundLink?.itemKey === itemKey && Boolean(inboundLink.view);
    fittedInboundLink = true;
    controller?.dispatch({ type: 'replace', state: { ...state, selectedPlacementId: first.placementId } }, 'replace');
    if (!explicitView) {
      frameSelected(first);
      void tick().then(() => keepSelectionVisible(first));
    }
  }
  $: if (pendingSearchSelection && searchNeedle === pendingSearchSelection && searchState.status === 'loaded'
    && mapState.status === 'loaded' && (mapReady || mapUnavailable)) {
    pendingSearchSelection = null;
    const first = rankedResults[0];
    if (first) selectPlacement(first.placementId, searchInput, true, false, true);
  }
  $: if (pendingSearchSelection && searchState.status === 'error') pendingSearchSelection = null;

  function handleMapError(message: string): void {
    if (WEBGL_STARTUP_FAILURE.test(message)) {
      mapUnavailable = true;
      rendererError = '';
      return;
    }
    rendererError = message;
  }

  function readAndRepairMapUrl(url: URL) {
    const link = restoredLink(url);
    if (link.repaired) replaceState(link.url, {});
    return link.state;
  }

  afterNavigate(({ to }) => {
    if (controller && to) controller.navigate(readAndRepairMapUrl(to.url));
  });

  onMount(() => {
    if (dev) worldOffsetOverrides = loadWorldOffsetOverrides();
    panelCollapsed = window.matchMedia('(max-width: 1000px)').matches;
    const params = new URL(location.href).searchParams;
    resultsCollapsed = params.has('selected') || !params.toString();
    mounted = true;
    rendererModule = import('./map-renderer');
    // startRenderer awaits the same import and reports its failure. This handler only keeps the early download from
    // reporting an unhandled rejection before the map data arrives.
    rendererModule.catch(() => undefined);
    const onPopState = () => controller?.navigate(readAndRepairMapUrl(new URL(window.location.href)));
    const onKeydown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLocaleLowerCase() === 'k') {
        event.preventDefault();
        if (panelCollapsed) togglePanel();
        void tick().then(() => {
          searchInput?.focus({ preventScroll: true });
          searchInput?.select();
        });
        return;
      }
      if ((event.metaKey || event.ctrlKey) && event.key.toLocaleLowerCase() === 'b') {
        event.preventDefault();
        togglePanel();
        return;
      }
      if (event.key === 'Escape' && !event.defaultPrevented && !panelCollapsed && window.matchMedia('(max-width: 1000px)').matches) {
        event.preventDefault();
        togglePanel();
        return;
      }
      if (event.key === 'Escape' && !event.defaultPrevented && (selectedPlacement || selectedEntityKey || itemKey || placeKey || staleSelection)) {
        event.preventDefault();
        void closeDetails();
      }
    };
    // Handle canvas zoom before Deck can apply a second (or modified) step.
    const onCanvasZoom = (event: KeyboardEvent) => {
      if (event.target !== canvas || !['+', '=', '-'].includes(event.key)) return;
      event.stopPropagation();
      if (event.metaKey || event.ctrlKey || event.altKey || event.defaultPrevented) return;
      event.preventDefault();
      zoomBy(event.key === '-' ? -0.5 : 0.5);
    };
    window.addEventListener('keydown', onCanvasZoom, true);
    window.addEventListener('popstate', onPopState);
    window.addEventListener('keydown', onKeydown);
    const loader = clientMapLoader();
    if (!loader) return;
    controller = new MapController(loader, {
      onChange: acceptSnapshot,
      onNavigate(next, mode) {
        const url = writeMapUrl(new URL(window.location.href), next);
        if (mode === 'push') pushState(url, {});
        else replaceState(url, {});
      },
      onRestoreView(next) {
        if (!next && !publication) return;
        const restored = next ? { target: [...next.target] as [number, number, number], zoom: next.zoom } : centerView(publication!);
        view = restored;
        adapter?.setView(restored);
      },
    });
    const initialLink = restoredLink(new URL(window.location.href));
    if (initialLink.repaired) window.history.replaceState(window.history.state, '', initialLink.url);
    inboundLink = initialLink.state;
    controller.start(inboundLink);
    return () => {
      pendingFocusObserver?.disconnect();
      disposed = true;
      window.removeEventListener('popstate', onPopState);
      window.removeEventListener('keydown', onKeydown);
      window.removeEventListener('keydown', onCanvasZoom, true);
      controller?.dispose();
      renderer?.destroy();
      adapter = null;
    };
  });

  $: if (adapterReady && adapter && publication) {
    adapter.update({ data: publication, mapSpaceId: publication.world.mapSpaceId, layerIds: layerIds.filter((id) => id !== NO_IMAGERY_LAYER_ID), categories: searchNeedle ? [] : categories, placements: adapterPlacements, selectedId, highlightedPlacementIds, hoveredPlacementIds, resultHoverId, worldOffsets: effectiveOffsets, authoring, showConnections, showMovement, showZones, markerSize, selectedRegionIds });
  }
  $: if (adapterReady && mapReady && publication && inboundLink && !inboundLink.view && !fittedInboundLink
    && state.selectedPlacementId === inboundLink.selectedPlacementId && state.entityKey === inboundLink.entityKey
    && state.itemKey === inboundLink.itemKey && state.placeKey === inboundLink.placeKey
    && (!inboundLink.entityKey && !inboundLink.itemKey || searchState.status === 'loaded')
    && (!inboundLink.itemSource || sourcePlacementIds) && (!inboundLink.nodePlace || nodePlaceIds)
    && (!inboundLink.placeKey || selectedPlace)) {
    const framed = inboundCameraView(inboundLink, searchIndexes, publication, effectiveOffsets, canvas.clientWidth || 640, canvas.clientHeight || 480, {
      sourceIds: sourcePlacementIds, placeIds: variantPlacementIds, nodeIds: nodePlaceIds,
    });
    if (framed) {
      fittedInboundLink = true;
      setMapView({ target: [...framed.target] as [number, number, number], zoom: framed.zoom });
    } else if (inboundLink.placeKey && selectedPlace?.space) {
      fittedInboundLink = true;
      fitMapSpace(selectedPlace.space.mapSpaceId);
    }
  }

  $: if (mapReady && selectedPlacement && selectedId === inboundLink?.selectedPlacementId
    && fittedInboundLink && !inboundLink.view && initialMarkerAdjusted !== selectedPlacement.placementId) {
    initialMarkerAdjusted = selectedPlacement.placementId;
    void tick().then(() => { if (selectedPlacement) keepSelectionVisible(selectedPlacement); });
  }

  function acceptSnapshot(next: MapSnapshot): void {
    snapshot = next;
  }

  // Results appear with the map parts, but the canvas waits for imagery and geometry so it never draws a partial map.
  $: if (publication && mapState.status === 'loaded' && !rendererStarting && !renderer && !mapUnavailable) void startRenderer().catch((error: unknown) => {
    if (disposed) return;
    mapUnavailable = true;
    rendererError = error instanceof Error ? error.message : String(error);
  });

  async function startRenderer(): Promise<void> {
    rendererStarting = true;
    try {
      await tick();
      if (disposed || !publication) return;
      const requestedView = controller?.snapshot.state.view;
      view = requestedView ? { target: [...requestedView.target] as [number, number, number], zoom: requestedView.zoom } : centerView(publication);
      const module = await (rendererModule ??= import('./map-renderer'));
      if (disposed) return;
      renderer = new module.MapRendererController(handleMapError);
      adapter = await renderer.replace(canvas, view, {
        onViewChange(nextView, bounds) { canvasHoverId = null; view = nextView; controller?.scheduleView(nextView); controller?.ensureImagery(bounds); },
        onSelect(placementId) { selectPlacement(placementId, canvas); },
        onHover(placementId) { canvasHoverId = placementId; },
        onWorldOffsetChange(changedMapSpaceId, offset) { worldOffsetOverrides = { ...worldOffsetOverrides, [changedMapSpaceId]: offset }; saveWorldOffsetOverrides(worldOffsetOverrides); },
        onReady() { mapReady = true; },
        onError(message) { handleMapError(message); },
      });
      adapterReady = adapter !== null;
    } finally {
      rendererStarting = false;
    }
  }

  function centerView(data: PublicationData): MapViewState {
    const surface = data.maps.find((map) => map.mapSpaceId === 'world-surface');
    if (!surface || authoring) return centerBounds(data.world.bounds);
    return spaceView(data, surface);
  }

  function spaceView(data: PublicationData, map: PublicationData['maps'][number]): MapViewState {
    const delta = effectiveMapDelta(data, map.mapSpaceId, effectiveOffsets);
    return centerBounds({
      min: { x: map.bounds.min.x + delta.worldX, y: map.bounds.min.y + delta.worldY },
      max: { x: map.bounds.max.x + delta.worldX, y: map.bounds.max.y + delta.worldY },
    });
  }

  function centerBounds(bounds: PublicationData['world']['bounds']): MapViewState {
    return boundsView(bounds, canvas?.clientWidth || 640, canvas?.clientHeight || 480);
  }


  function fitMapSpace(mapSpaceId: string): void {
    if (!publication || !adapter || !mapReady) return;
    const map = publication.maps.find((candidate) => candidate.mapSpaceId === mapSpaceId);
    if (!map) return;
    const framed = spaceView(publication, map);
    setMapView({ ...framed, zoom: Math.min(framed.zoom, -1) });
  }


  function setResultHover(placement: PublicPlacement): void {
    resultHoverId = placement.placementId;
  }

  function clearResultHover(): void {
    resultHoverId = null;
    canvasHoverId = null;
  }

  function resultSummary(placement: PublicPlacement): ResultSummary {
    return searchIndexes.placementSummaries.get(placement.placementId) ?? summarizePlacements([placement], 'interactiveObject');
  }

  function displaySpotName(placement: PublicPlacement): string {
    return spotTitle(placement, searchIndexes);
  }

  function setMapView(next: MapViewState): void {
    view = next;
    adapter?.setView(next);
    controller?.dispatch({ type: 'set-view', view: next }, 'replace');
  }

  function zoomBy(delta: number): void {
    if (mapReady) setMapView({ ...view, zoom: Math.min(MAX_VIEW_ZOOM, Math.max(MIN_VIEW_ZOOM, view.zoom + delta)) });
  }

  function fitMap(): void {
    if (!publication || !adapter || !mapReady) return;
    setMapView(centerView(publication));
  }

  function frameSelected(placement: PublicPlacement): void {
    if (!publication || !adapter || !mapReady) return;
    const framed = arrivalView(publication, [placement], effectiveOffsets, canvas.clientWidth || 640, canvas.clientHeight || 480);
    if (framed) setMapView({ target: [...framed.target] as [number, number, number], zoom: framed.zoom });
  }

  function frameTravelDestination(mapSpaceId: string, position: readonly [number, number]): void {
    if (!publication || !adapter || !mapReady) return;
    const delta = effectiveMapDelta(publication, mapSpaceId, effectiveOffsets);
    setMapView({ target: [position[0] + delta.worldX, position[1] + delta.worldY, 0], zoom: -1 });
  }

  function selectPlacement(placementId: string, origin: HTMLElement | HTMLCanvasElement | null = null, keyboard = false, step = false, frame = false): void {
    const placement = searchIndexes.placementsById.get(placementId);
    if (!placement) return;
    if (origin === canvas && selectedId === placementId) {
      void closeDetails();
      return;
    }
    if (!origin || !detailsPanel?.contains(origin)) detailOrigin = origin;
    pendingFocusObserver?.disconnect();
    pendingFocusObserver = null;
    resultHoverId = null;
    canvasHoverId = null;
    pendingSearchSelection = null;
    controller?.dispatch({ type: 'select-placement', placementId }, 'push');
    if (keyboard && !step) void focusDetails(placementId);
    if (frame || (origin && resultList?.contains(origin))) frameSelected(placement);
    // A direct press inspects the current view. Only navigation moves it.
    if (origin !== canvas) void tick().then(() => keepSelectionVisible(placement, step));
  }

  function keepSelectionVisible(placement: PublicPlacement, step = false): void {
    if (!publication || !adapter || !mapReady || !canvas || !detailsPanel) return;
    // The grid has already resized when Svelte flushes. Deck updates the
    // canvas in ResizeObserver, one frame later. Measuring the old canvas
    // here mistakes a desktop side panel for a full-width bottom sheet.
    const canvasRect = (canvas.closest('.map-frame') ?? canvas).getBoundingClientRect();
    const panelRect = detailsPanel.getBoundingClientRect();
    const width = canvasRect.width;
    const height = canvasRect.height;
    if (!width || !height) return;
    const scale = 2 ** view.zoom;
    const [x, y] = effectivePlacementPosition(publication, placement, effectiveOffsets);
    const panelOverlapsCanvas = panelRect.left < canvasRect.right && panelRect.right > canvasRect.left;
    const sidePanel = panelOverlapsCanvas && panelRect.left > canvasRect.left;
    const visibleRight = sidePanel ? panelRect.left : canvasRect.right;
    const visibleBottom = panelOverlapsCanvas && !sidePanel ? Math.min(canvasRect.bottom, panelRect.top) : canvasRect.bottom;
    const visibleHeight = Math.max(0, visibleBottom - canvasRect.top);
    const screenX = canvasRect.left + width / 2 + (x - view.target[0]) * scale;
    const screenY = canvasRect.top + height / 2 - (y - view.target[1]) * scale;
    const hidden = screenX < canvasRect.left + 28 || screenX > visibleRight - 28
      || screenY < canvasRect.top + 76 || screenY > visibleBottom - 28;
    if (!step && !hidden) return;
    const narrowStrip = panelOverlapsCanvas && visibleHeight <= 120;
    const desiredY = panelOverlapsCanvas && visibleHeight > 40
      ? Math.min(visibleHeight - 28, (visibleHeight + 48) / 2) : height / 2;
    const desiredX = narrowStrip ? Math.min(width * .3, width - 90) : (visibleRight - canvasRect.left) / 2;
    setMapView({ target: [x + (width / 2 - desiredX) / scale, y - (height / 2 - desiredY) / scale, view.target[2]], zoom: view.zoom });
  }

  async function focusDetails(placementId: string): Promise<void> {
    await tick();
    const panel = detailsPanel;
    if (!panel) return;
    const attempt = (): boolean => {
      if (controller?.snapshot.state.selectedPlacementId !== placementId) return true;
      const heading = panel.querySelector<HTMLElement>('.selection-heading h2');
      if (!heading) return false;
      heading.focus({ preventScroll: true });
      pendingFocusObserver?.disconnect();
      pendingFocusObserver = null;
      return true;
    };
    if (attempt()) return;
    pendingFocusObserver = new MutationObserver(() => { attempt(); });
    pendingFocusObserver.observe(panel, { childList: true, subtree: true });
  }


  // 'captured' stands for every tile layer, so unchecking one map expands it to the explicit rest.
  function setLayers(next: string[]): void {
    const tileIds = tileLayerOptions.map((option) => option.id);
    const chosenTiles = next.filter((id) => tileIds.includes(id));
    const withTiles = next.includes('captured') || (tileIds.length > 0 && chosenTiles.length === tileIds.length)
      ? [...next.filter((id) => !tileIds.includes(id) && id !== 'captured'), 'captured']
      : next.filter((id) => id !== 'captured');
    const gameIds = gameMapOptions.map((option) => option.id);
    const chosenGame = withTiles.filter((id) => gameIds.includes(id));
    const normalised = withTiles.includes('game-maps') || (gameIds.length > 0 && chosenGame.length === gameIds.length)
      ? [...withTiles.filter((id) => !gameIds.includes(id) && id !== 'game-maps'), 'game-maps']
      : withTiles.filter((id) => id !== 'game-maps');
    controller?.dispatch({ type: 'select-layers', layerIds: canonicalLayerIds(normalised) }, 'push');
  }

  function toggleCaptured(): void {
    setLayers(capturedChecked
      ? layerIds.filter((id) => id !== 'captured' && !tileLayerOptions.some((option) => option.id === id))
      : [...layerIds, 'captured']);
  }

  function toggleMapLayer(id: string): void {
    const expanded = visibleTileLayerIds.includes(id) ? visibleTileLayerIds.filter((current) => current !== id) : [...visibleTileLayerIds, id];
    setLayers([...layerIds.filter((current) => !tileLayerOptions.some((option) => option.id === current) && current !== 'captured'), ...expanded]);
  }

  function toggleGameMaps(): void {
    setLayers(gameMapsChecked
      ? layerIds.filter((id) => id !== 'game-maps' && !gameMapOptions.some((option) => option.id === id))
      : [...layerIds, 'game-maps']);
  }

  function toggleGameMap(id: string): void {
    const expanded = visibleGameMapIds.includes(id) ? visibleGameMapIds.filter((current) => current !== id) : [...visibleGameMapIds, id];
    setLayers([...layerIds.filter((current) => !gameMapOptions.some((option) => option.id === current) && current !== 'game-maps'), ...expanded]);
  }


  function toggleAuthoring(): void {
    authoring = !authoring;
  }

  function toggleConnections(): void {
    controller?.dispatch({ type: 'set-overlay', field: 'showConnections', visible: !showConnections }, 'push');
  }

  function toggleMovement(): void {
    controller?.dispatch({ type: 'set-overlay', field: 'showMovement', visible: !showMovement }, 'push');
  }

  function toggleZones(): void {
    controller?.dispatch({ type: 'set-overlay', field: 'showZones', visible: !showZones }, 'push');
  }

  function setMarkerSize(size: number): void {
    controller?.dispatch({ type: 'set-marker-size', markerSize: size }, 'replace');
  }

  function togglePanel(): void {
    panelCollapsed = !panelCollapsed;
    if (window.matchMedia('(max-width: 1000px)').matches) {
      void tick().then(() => {
        const button = document.querySelector<HTMLElement>(panelCollapsed ? '.map-filters' : '.panel-toggle');
        button?.focus({ preventScroll: true });
      });
    }
  }

  function setResultsCollapsed(collapsed: boolean): void {
    resultsCollapsed = collapsed;
  }

  function toggleResults(): void {
    setResultsCollapsed(!resultsCollapsed);
  }

  function toggleAllCategories(ids: readonly MarkerId[]): void {
    const allSelected = ids.length > 0 && ids.every((id) => categories.includes(id));
    const next = allSelected
      ? categories.filter((category) => !ids.includes(category))
      : [...new Set([...categories, ...ids])];
    controller?.dispatch({ type: 'select-categories', categories: next }, 'push');
  }

  function exportWorldOffsets(): void {
    if (publication) downloadWorldOffsets(worldOffsetOverrides, publication);
  }

  function discardWorldOffsets(): void {
    worldOffsetOverrides = {};
    clearWorldOffsetOverrides();
  }

  function toggleCategory(category: MarkerId): void {
    const next = categories.includes(category) ? categories.filter((value) => value !== category) : [...categories, category];
    controller?.dispatch({ type: 'select-categories', categories: next }, 'push');
  }

  function submitSearch(): void {
    pendingSearchSelection = query.trim().toLocaleLowerCase() || null;
    controller?.dispatch({ type: 'search', field: 'query', query }, 'push');
    resultsCollapsed = false;
    if (!panelCollapsed && window.matchMedia('(max-width: 1000px)').matches) panelCollapsed = true;
  }

  async function closeDetails(): Promise<void> {
    const origin = detailOrigin;
    detailOrigin = null;
    pendingFocusObserver?.disconnect();
    pendingFocusObserver = null;
    controller?.dispatch({ type: 'close-details' }, 'push');
    await tick();
    const focusTarget = origin?.isConnected ? origin : resultList?.querySelector<HTMLElement>('.results-actions button') ?? (searchInput?.isConnected ? searchInput : null);
    focusTarget?.focus({ preventScroll: true });
  }

</script>


<div class="map-shell">
  {#if !mounted}
    <main class="initial-loading" role="status"><div class="loading-indicator"><div class="spinner" aria-hidden="true"></div><span>Loading map…</span></div></main>
  {:else if loadError && !publication}
    <main class="state-card error" role="alert"><h1>Map unavailable</h1><p>{loadError}</p><p class="muted">Check your connection and try again.</p><button type="button" on:click={() => controller?.retry('map')}>Retry map data</button></main>
  {:else}
    <main class="workspace" class:sidebar-collapsed={panelCollapsed}>
      <MapSidebar
        collapsed={panelCollapsed} logoBase={base} {release} bind:searchInput {query} searchLoading={searchState.status === 'loading'} sections={markerSections} {categories} {categoryCounts} countsPending={resultsPending}
        {isDefaultCategories} {layerOptions} {tileLayerOptions} {gameMapOptions}
        {visibleTileLayerIds} {visibleGameMapIds} {capturedChecked} {capturedPartial} {gameMapsChecked} {gameMapsPartial}
        {showConnections} {showMovement} {showZones} {markerSize} {authoring} {worldOffsetOverrides} onToggle={togglePanel}
        onQuery={(next) => { controller?.ensureSearch(); controller?.setQuery('query', next); }} onSearchFocus={() => controller?.ensureSearch()} onSubmitSearch={submitSearch}
        onResetCategories={() => controller?.dispatch({ type: 'select-categories', categories: DEFAULT_MARKER_IDS }, 'push')}
        onShowAllCategories={() => controller?.dispatch({ type: 'select-categories', categories: MARKER_IDS }, 'push')} onToggleCategory={toggleCategory}
        onToggleAllCategories={toggleAllCategories} onToggleCaptured={toggleCaptured} onToggleMapLayer={toggleMapLayer}
        onToggleGameMaps={toggleGameMaps} onToggleGameMap={toggleGameMap} onToggleConnections={toggleConnections}
        onToggleMovement={toggleMovement} onToggleZones={toggleZones} onMarkerSizeChange={setMarkerSize}
        onResetMarkerSize={() => setMarkerSize(DEFAULT_MAP_STATE.markerSize)} onToggleAuthoring={toggleAuthoring}
        onExportWorldOffsets={exportWorldOffsets} onDiscardWorldOffsets={discardWorldOffsets}
      />
      {#if !panelCollapsed}<button class="panel-backdrop" type="button" aria-label="Close Map Controls" on:click={togglePanel}></button>{/if}

      <section class:results-collapsed={resultsCollapsed} class="map-column" aria-label="Interactive Map">
        <MapCanvasShell bind:canvas {mapReady} {mapUnavailable} dataFailed={mapState.status === 'error'} {previewPlacement} {previewMarker}
          displayName={displaySpotName} displayPlace={spotPlace}
          onFilters={togglePanel} {panelCollapsed}
          onZoomIn={() => zoomBy(0.5)}
          onZoomOut={() => zoomBy(-0.5)} onFit={fitMap}
        />
        <!-- A renderer error, such as one tile that fails to decode, leaves the rest of the map usable, so a reader can
             dismiss it. A map-data error, such as failed geometry, leaves the results usable and can be retried. -->
        {#if loadError && publication && !mapUnavailable}<div class="inline-error" role="alert">{loadError}{#if loadError === rendererError} <button type="button" on:click={() => (rendererError = '')}>Dismiss</button>{:else} <button type="button" on:click={() => controller?.retry('map')}>Retry map data</button>{/if}</div>{/if}
        <!-- Without a production details panel a stale or failed selection would be silent, and the
             map spec requires a stale link to explain itself rather than select something else. -->
        {#if staleSelection}<p class="inline-error" role="alert">{staleSelection} <button type="button" on:click={closeDetails}>Clear selection</button></p>{/if}
        {#if detailError}<p class="inline-error" role="alert">{detailError} <button type="button" on:click={() => controller?.retry('detail')}>Retry selection</button></p>{/if}
        <MapSearchResults bind:resultList collapsed={resultsCollapsed} {displayedResults} totalResults={rankedResults.length}
          pending={resultsPending} error={resultsError} onRetry={() => controller?.retry('search')}
          resultLimit={resultLimit} placementCount={resultPlacements.length} searching={Boolean(searchNeedle)}
          displayName={displaySpotName} displayPlace={spotPlace}
          selectedPlacementId={selectedId} summaryFor={resultSummary} onToggle={toggleResults}
          onSelectPlacement={selectPlacement} onHover={setResultHover} onClearHover={clearResultHover} onShowMore={() => (resultLimit += RESULT_LIMIT)}
        />
      </section>

      <MapSelectionPanel bind:detailsPanel context={selectedContext} page={itemKey ? selectedEntityPage : selectedPage} itemPage={itemKey ? selectedPage : null} {itemKey} {itemSource}
        data={publication} indexes={searchIndexes} {documents} sourceCount={resultPlacements.length} countsPending={resultsPending} {registry} {mapSpaceLabels}
        hasSelection={Boolean(selectedPlacement || selectedEntityKey || itemKey || placeKey || staleSelection)}
        loading={detailLoading} error={detailError} {staleSelection} onClose={closeDetails}
        onRetry={() => controller?.retry('detail')} onSelectPlacement={selectPlacement} onFrameDestination={frameTravelDestination}
        onFocusMarker={() => { if (selectedPlacement) keepSelectionVisible(selectedPlacement, true); }} />
    </main>
  {/if}
</div>
