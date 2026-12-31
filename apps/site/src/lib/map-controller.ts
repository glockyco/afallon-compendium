import { collectPlacementRefs } from '@afallon/contracts/public/helpers';
import type { PublicKindEntry, PublicationData, StaticDocument, StaticGeometry, StaticRootManifest } from '@afallon/contracts/public';
import { MapDataLoader, mapPublicationData, type MapIndexes, type LoadedMapData, type MapRequestState } from './map-data';
import { DEFAULT_MAP_STATE, transitionMapState, type MapAction, type MapQueryField, type MapState, type MapView } from './map-state';
import { buildSearchIndexes, emptySearchIndexes, type SearchIndexes } from './map-search';
import { resolveLayerIds } from './map/layer-policy';
import { resolveTravelDestination } from './map/travel-destination';

export interface MapSnapshot {
  state: MapState;
  publication: PublicationData | null;
  indexes: SearchIndexes;
  registry: PublicKindEntry[];
  map: MapRequestState;
  search: MapRequestState;
  detail: MapRequestState;
  /** The loaded page documents of the selection, keyed by the entity key of each page. */
  documents: ReadonlyMap<string, StaticDocument>;
  staleSelection: string;
}

export interface MapControllerOptions {
  onChange: (snapshot: MapSnapshot) => void;
  onNavigate: (state: MapState, mode: 'push' | 'replace') => void;
  onRestoreView: (view: MapView | null) => void;
}

const failed = (error: unknown): MapRequestState => ({ status: 'error', message: error instanceof Error ? error.message : String(error) });

export class MapController {
  readonly #loader: MapDataLoader;
  readonly #options: MapControllerOptions;
  #root: StaticRootManifest | null = null;
  #maps: LoadedMapData[] | null = null;
  #search: MapIndexes | undefined;
  #base: PublicationData | null = null;
  #geometry = new Map<string, StaticGeometry[]>();
  #selectionGeneration = 0;
  #nodeDocumentsLoaded = false;
  #nodeDocumentsFailure: MapRequestState | null = null;
  #selectionKey = '';
  #disposed = false;
  #viewTimer: ReturnType<typeof setTimeout> | undefined;
  #queryTimer: ReturnType<typeof setTimeout> | undefined;
  #imageryBounds: readonly [number, number, number, number] | null = null;
  readonly #pendingImagery = new Set<string>();
  #snapshot: MapSnapshot = {
    state: DEFAULT_MAP_STATE,
    publication: null,
    indexes: emptySearchIndexes(),
    registry: [],
    map: { status: 'idle' },
    search: { status: 'idle' },
    detail: { status: 'idle' },
    documents: new Map(),
    staleSelection: '',
  };

  constructor(loader: MapDataLoader, options: MapControllerOptions) { this.#loader = loader; this.#options = options; }
  get snapshot(): MapSnapshot { return this.#snapshot; }

  start(state: MapState): void {
    this.navigate(state);
    void this.#loadMap();
  }

  /** Search data is independent of map readiness and is fetched only when needed. */
  ensureSearch(): void { void this.#loadSearch(); }

  navigate(state: MapState): void {
    if (this.#disposed) return;
    this.#cancelPersistence();
    this.dispatch({ type: 'replace', state });
    this.#options.onRestoreView(this.#snapshot.state.view);
  }

  dispatch(action: MapAction, mode?: 'push' | 'replace'): void {
    if (this.#disposed) return;
    if (action.type === 'set-view') {
      clearTimeout(this.#viewTimer);
      this.#viewTimer = undefined;
    }
    let state = transitionMapState(this.#snapshot.state, action);
    if (this.#base && (action.type === 'select-layers' || action.type === 'replace')) {
      state = transitionMapState(state, { type: 'select-layers', layerIds: resolveLayerIds(state.layerIds, this.#base.tileLayers) });
    }
    this.#snapshot = { ...this.#snapshot, state };
    if (state.query || state.itemSourceQuery || state.detailQuery || state.selectedPlacementId || state.entityKey || state.itemKey || state.placeKey) this.ensureSearch();
    this.#selectionEffects();
    this.#emit();
    if (mode) this.#options.onNavigate(this.#snapshot.state, mode);
  }

  setQuery(field: MapQueryField, query: string): void {
    if (this.#disposed) return;
    this.dispatch({ type: 'search', field, query });
    clearTimeout(this.#queryTimer);
    this.#queryTimer = setTimeout(() => {
      this.#queryTimer = undefined;
      this.dispatch({ type: 'search', field, query: this.#snapshot.state[field] }, 'replace');
    }, 280);
  }

  scheduleView(view: MapView): void {
    if (this.#disposed) return;
    clearTimeout(this.#viewTimer);
    this.#viewTimer = setTimeout(() => {
      this.#viewTimer = undefined;
      this.dispatch({ type: 'set-view', view }, 'replace');
    }, 220);
  }

  /** Fetch a map's imagery manifest only when its published bounds enter the live camera. */
  ensureImagery(bounds: readonly [number, number, number, number]): void {
    this.#imageryBounds = bounds;
    if (this.#disposed || !this.#root || !this.#maps) return;
    for (const map of this.#root.maps) {
      const { min, max } = map.bounds;
      if (min.x > bounds[2] || max.x < bounds[0] || min.y > bounds[3] || max.y < bounds[1]) continue;
      if (this.#maps.find((loaded) => loaded.mapSpaceId === map.mapSpaceId)?.imagery || this.#pendingImagery.has(map.mapSpaceId)) continue;
      this.#pendingImagery.add(map.mapSpaceId);
      void this.#loader.loadImagery(map.mapSpaceId).then((imagery) => {
        if (this.#disposed || !this.#maps || !this.#root) return;
        this.#maps = this.#maps.map((loaded) => loaded.mapSpaceId === map.mapSpaceId ? { ...loaded, imagery } : loaded);
        this.#base = mapPublicationData(this.#root, this.#maps);
        this.#compose();
        this.#emit();
      }, (error: unknown) => {
        if (!this.#disposed) {
          this.#snapshot = { ...this.#snapshot, map: failed(error) };
          this.#emit();
        }
      }).finally(() => this.#pendingImagery.delete(map.mapSpaceId));
    }
  }

  #cancelPersistence(): void {
    clearTimeout(this.#viewTimer);
    clearTimeout(this.#queryTimer);
    this.#viewTimer = undefined;
    this.#queryTimer = undefined;
  }

  retry(feature: 'map' | 'search' | 'detail'): void {
    this.#loader.retryFailed();
    if (feature === 'map') void this.#loadMap();
    if (feature === 'search') void this.#loadSearch();
    if (feature === 'detail') { this.#nodeDocumentsLoaded = false; this.#nodeDocumentsFailure = null; this.#selectionKey = ''; this.#selectionEffects(); }
  }

  dispose(): void { this.#disposed = true; this.#selectionGeneration++; this.#cancelPersistence(); }

  async #loadMap(): Promise<void> {
    if (this.#snapshot.map.status === 'loading' || this.#snapshot.map.status === 'loaded') return;
    this.#snapshot = { ...this.#snapshot, map: { status: 'loading' } };
    this.#emit();
    try {
      const root = await this.#loader.loadRoot();
      const state = this.#snapshot.state;
      // A link that names single layers loads all imagery. Layer IDs are checked against the loaded imagery, so a layer
      // outside the view would otherwise count as unknown and be dropped.
      const customLayers = state.layerIds.some((id) => !['game-maps', 'captured', 'none'].includes(id));
      const zoom = state.view?.zoom;
      const scale = zoom === undefined ? 1 : 2 ** zoom;
      const bounds: readonly [number, number, number, number] | null = this.#imageryBounds ?? (state.view && !customLayers
        ? [state.view.target[0] - 720 / scale, state.view.target[1] - 450 / scale, state.view.target[0] + 720 / scale, state.view.target[1] + 450 / scale]
        : null);
      const visibleSpaces = bounds ? new Set(root.maps.filter(({ bounds: map }) => map.min.x <= bounds[2] && map.max.x >= bounds[0] && map.min.y <= bounds[3] && map.max.y >= bounds[1]).map(({ mapSpaceId }) => mapSpaceId)) : undefined;
      // Results need only the validated map parts. They load first, so they do not share bandwidth with the larger
      // imagery and geometry, and map data stays loading until those are validated too.
      const spaces = root.maps.map(({ mapSpaceId }) => mapSpaceId);
      const placementMaps = await this.#loader.loadMaps(new Set());
      if (this.#disposed) return;
      this.#root = root;
      this.#maps = placementMaps;
      this.#base = mapPublicationData(root, placementMaps);
      this.#geometry = new Map();
      this.#compose();
      this.#selectionKey = '';
      this.#selectionEffects();
      this.#emit();
      const [imagery, geometry] = await Promise.all([
        Promise.all(spaces.filter((id) => !visibleSpaces || visibleSpaces.has(id)).map(async (id) => [id, await this.#loader.loadImagery(id)] as const)),
        Promise.all(spaces.map(async (id) => [id, await this.#loader.loadGeometry(id)] as const)),
      ]);
      if (this.#disposed) return;
      for (const [mapSpaceId, geometryParts] of geometry) {
        const known = new Set(placementMaps.find((map) => map.mapSpaceId === mapSpaceId)?.placements.map((placement) => placement.placementId) ?? []);
        for (const part of geometryParts) for (const placement of part.placements) {
          if (!known.delete(placement.placementId)) throw new Error(`Geometry has an unknown or duplicate placement ${placement.placementId}.`);
        }
      }
      const imageryBySpace = new Map(imagery);
      const maps = placementMaps.map((map) => ({ ...map, imagery: imageryBySpace.get(map.mapSpaceId) ?? null }));
      this.#maps = maps;
      this.#geometry = new Map(geometry);
      this.#base = mapPublicationData(root, maps);
      this.#snapshot = {
        ...this.#snapshot,
        map: { status: 'loaded' },
        state: transitionMapState(this.#snapshot.state, { type: 'select-layers', layerIds: this.#snapshot.state.layerIds.length === 0 && this.#base.tileLayers.length === 0 && maps.some((map) => !map.imagery)
          ? ['game-maps'] : resolveLayerIds(this.#snapshot.state.layerIds, this.#base.tileLayers) }),
      };
      this.#compose();
      this.#selectionEffects();
      if (this.#imageryBounds) this.ensureImagery(this.#imageryBounds);
    } catch (error) {
      if (!this.#disposed) this.#snapshot = { ...this.#snapshot, map: failed(error) };
    }
    this.#emit();
  }

  async #loadSearch(): Promise<void> {
    if (this.#snapshot.search.status === 'loading' || this.#snapshot.search.status === 'loaded') return;
    this.#snapshot = { ...this.#snapshot, search: { status: 'loading' } };
    this.#emit();
    try {
      const [search, registry] = await Promise.all([this.#loader.loadIndexes(), this.#loader.loadRegistry()]);
      this.#search = search;
      if (this.#disposed) return;
      this.#snapshot = { ...this.#snapshot, registry, search: { status: 'loaded' } };
      this.#compose();
      this.#selectionKey = '';
      this.#selectionEffects();
    } catch (error) {
      if (!this.#disposed) this.#snapshot = { ...this.#snapshot, search: failed(error) };
    }
    this.#emit();
  }

  #compose(): void {
    if (!this.#base) return;
    const geometry = new Map<string, StaticGeometry['placements'][number]>();
    for (const parts of this.#geometry.values()) for (const part of parts) for (const placement of part.placements) {
      if (geometry.has(placement.placementId)) throw new Error(`Duplicate geometry for ${placement.placementId}.`);
      geometry.set(placement.placementId, placement);
    }
    const publication = geometry.size === 0 ? this.#base : {
      ...this.#base,
      placements: this.#base.placements.map((placement) => {
        const extra = geometry.get(placement.placementId);
        return extra ? { ...placement, ...extra } : placement;
      }),
    };
    const nodeSpots = new Map([...this.#snapshot.documents.values()].flatMap((page) => page.kind === 'gatheringNodes'
      ? [[page.document.ref.key, page.document.places.flatMap((place) => place.placementIds)] as const]
      : page.kind === 'quests' ? [[page.document.ref.key, collectPlacementRefs(page.document.objectives).map((spot) => spot.placementId)] as const] : []));
    this.#snapshot = { ...this.#snapshot, publication, indexes: buildSearchIndexes(publication, this.#search?.entries ?? [], nodeSpots) };
  }

  #selectionEffects(): void {
    let { state } = this.#snapshot;
    const { indexes, publication } = this.#snapshot;
    if (state.entityKey && state.itemKey && this.#search?.entriesByKey.has(state.entityKey)) {
      state = { ...state, itemKey: null };
      this.#snapshot = { ...this.#snapshot, state };
    }
    const placement = state.selectedPlacementId ? indexes.placementsById.get(state.selectedPlacementId) : undefined;
    // The entrance of a dungeon says what waits inside. Its destination is known once the geometry has loaded.
    const dungeonKey = placement?.categories.includes('dungeonEntrance') && publication
      ? resolveTravelDestination(placement, publication, indexes)?.placeRef?.key ?? null : null;
    const key = JSON.stringify([state.selectedPlacementId, state.entityKey, state.itemKey, state.placeKey, dungeonKey]);
    if (key === this.#selectionKey) return;
    this.#selectionKey = key;
    const generation = ++this.#selectionGeneration;
    let staleSelection = '';
    if (state.selectedPlacementId && this.#base && !placement) staleSelection = 'This map spot is no longer available.';
    if (this.#search && state.entityKey && !this.#search.entriesByKey.has(state.entityKey)) staleSelection = 'This map entry is no longer available.';
    if (this.#search && state.itemKey && !this.#search.entriesByKey.has(state.itemKey)) staleSelection = 'This item cannot be found on the map.';
    if (this.#search && state.placeKey && this.#search.entriesByKey.get(state.placeKey)?.ref.kind !== 'places') staleSelection = 'This place cannot be found on the map.';

    const entryKeys = new Set(placement?.entityKeys ?? []);
    // Container placements have no page of their own. Their item set is the exact
    // reverse lookup needed to show this chest's contents and per-open chances.
    if (placement?.categories.includes('container')) for (const itemKey of placement.itemKeys) entryKeys.add(itemKey);
    if (placement?.categories.includes('corruptionAltar')) entryKeys.add('mechanics:corruption');
    if (placement?.categories.includes('heroicConsole')) entryKeys.add('mechanics:heroic-tier');
    if (state.entityKey) entryKeys.add(state.entityKey);
    if (state.itemKey) entryKeys.add(state.itemKey);
    if (state.placeKey) entryKeys.add(state.placeKey);
    if (dungeonKey) entryKeys.add(dungeonKey);
    const genericResource = placement?.categories.some((category) => category === 'oreVein' || category === 'herb' || category === 'mushroom' || category === 'fishingSpot')
      && !placement.entityKeys.some((entryKey) => entryKey.startsWith('gatheringNodes:'));
    // Search entries have no marker category. Document place IDs, not names, identify
    // which nodes can appear at a generic resource marker.
    const nodeEntries = genericResource && !this.#nodeDocumentsLoaded
      ? this.#search?.entries.filter((entry) => entry.ref.kind === 'gatheringNodes' && entry.document && entry.ref.slug) ?? [] : [];
    const entries = [...new Map([...entryKeys].map((entryKey) => this.#search?.entriesByKey.get(entryKey))
      .concat(nodeEntries).filter((entry) => entry?.document && entry.ref.slug).map((entry) => [entry!.ref.key, entry!] as const)).values()];
    this.#snapshot = { ...this.#snapshot, staleSelection, detail: { status: entries.length ? 'loading' : 'idle' } };
    if (staleSelection || entries.length === 0) {
      this.#snapshot = { ...this.#snapshot, detail: !staleSelection && genericResource && this.#nodeDocumentsFailure
        ? this.#nodeDocumentsFailure : { status: 'idle' } };
      return;
    }
    this.#emit();
    void (async () => {
      const results = await Promise.allSettled(entries.map((entry) => this.#loader.loadPageForRef(entry.ref)));
      if (this.#disposed) return;
      const pages = results.flatMap((result) => result.status === 'fulfilled' ? [result.value] : []);
      if (nodeEntries.length) this.#nodeDocumentsLoaded = true;
      const firstFailure = results.find((result) => result.status === 'rejected');
      if (nodeEntries.length) this.#nodeDocumentsFailure = firstFailure?.status === 'rejected' ? failed(firstFailure.reason) : null;
      this.#snapshot = {
        ...this.#snapshot,
        documents: new Map([...this.#snapshot.documents, ...pages.map((page) => [page.document.ref.key, page] as const)]),
        ...(generation === this.#selectionGeneration ? { detail: firstFailure?.status === 'rejected' ? failed(firstFailure.reason) : genericResource && this.#nodeDocumentsFailure
          ? this.#nodeDocumentsFailure : { status: 'loaded' as const } } : {}),
      };
      this.#compose();
      this.#emit();
    })();
  }

  #emit(): void { if (!this.#disposed) this.#options.onChange(this.#snapshot); }
}
