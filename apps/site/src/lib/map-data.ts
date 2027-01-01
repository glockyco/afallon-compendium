import { PUBLICATION_SCHEMA_VERSION, assertStaticResourceIdentity, assertUpdateResourceIdentity, expandEssentialPlacement } from "@afallon/contracts/public/helpers";
import type {
  PublicKindEntry, PublicListKind, PublicPageKind, PublicPlacement, PublicSearchEntry, PublicationData, StaticCoverage, StaticDocument, StaticGeometry,
  StaticImagery, StaticKindList, StaticMapShard, StaticResourceReference, StaticRootManifest, StaticSearchIndex, StaticUpdate,
} from "@afallon/contracts/public";

export type MapFetch = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;
export type MapRequestState =
  | { status: "idle" | "loading" | "loaded" }
  | { status: "error"; message: string };

/**
 * Checks a file against its schema and throws when it doesn't match. The pages are built with this check. The browser
 * leaves it out, because it reads the same files, compares their hashes and would need every schema for it.
 */
export type ValidateResource = (value: unknown, path: string, schemaId?: string) => void;

export interface LoadedMapData {
  mapSpaceId: string;
  placements: PublicPlacement[];
  regions: PublicationData["regions"];
  imagery: StaticImagery | null;
}

export interface MapIndexes {
  entries: PublicSearchEntry[];
  entriesByKey: ReadonlyMap<string, PublicSearchEntry>;
}

export function mapPublicationData(root: StaticRootManifest, maps: readonly LoadedMapData[]): PublicationData {
  const loadedIds = new Set(maps.map((map) => map.mapSpaceId));
  if (maps.length !== root.maps.length || root.maps.some((map) => !loadedIds.has(map.mapSpaceId))) {
    throw new Error("Map parts do not cover every published map.");
  }
  return {
    schemaVersion: PUBLICATION_SCHEMA_VERSION,
    buildId: root.buildId,
    mode: root.mode,
    world: root.world,
    maps: root.maps.map(({ mapSpaceId, label, bounds }) => ({ mapSpaceId, label, bounds })),
    placements: maps.flatMap((map) => map.placements),
    regions: maps.flatMap((map) => map.regions),
    tileLayers: maps.flatMap(({ imagery }) => imagery?.layers ?? []),
  };
}

export class MapDataLoader {
  readonly #requests = new Map<string, Promise<unknown>>();
  readonly #references = new Map<string, string>();
  readonly #fetch: MapFetch;
  readonly #base: URL;
  readonly #validate: ValidateResource | undefined;
  #indexes: Promise<MapIndexes> | null = null;

  constructor(fetchImplementation: MapFetch, baseUrl: string | URL, validate?: ValidateResource) {
    this.#validate = validate;
    this.#fetch = fetchImplementation;
    this.#base = new URL(baseUrl, "http://map.invalid/");
  }

  loadRoot(): Promise<StaticRootManifest> { return this.#loadPath("publication.json"); }

  async loadUpdate(buildId: string): Promise<StaticUpdate | null> {
    const root = await this.loadRoot();
    const entry = root.updates?.find((candidate) => candidate.current.buildId === buildId);
    if (!entry) return null;
    const value = await this.#loadReference<StaticUpdate>(entry.resource, "update", root);
    assertUpdateResourceIdentity(root, entry, value);
    return value;
  }

  async loadRegistry(): Promise<PublicKindEntry[]> {
    const root = await this.loadRoot();
    return root.kinds;
  }

  async loadList(kind: PublicListKind): Promise<StaticKindList> {
    const root = await this.loadRoot();
    const references = root.lists[kind];
    if (!references?.length) throw new Error(`Publication has no list for ${kind}.`);
    const parts = await Promise.all(references.map((reference) => this.#loadReference<StaticKindList>(reference, "kind-list", root)));
    if (parts.some((part, index) => part.kind !== kind || part.part !== index)) throw new Error(`Kind-list identity mismatch for ${kind}.`);
    return { schemaVersion: 'compendium.static-kind-list.v8', buildId: root.buildId, catalogId: root.catalogId, kind, part: 0, rows: parts.flatMap((part) => part.rows) };
  }

  async loadDocument(kind: PublicPageKind, slug: string): Promise<StaticDocument> {
    const [root, indexes] = await Promise.all([this.loadRoot(), this.loadIndexes()]);
    const entry = indexes.entries.find((candidate) => candidate.ref.kind === kind && candidate.ref.slug === slug);
    if (!entry?.document) throw new Error(`Publication has no ${kind} document ${slug}.`);
    const document = await this.#loadReference<StaticDocument>(entry.document, "", root);
    if (document.kind !== kind || document.document.ref.slug !== slug || document.document.ref.key !== entry.ref.key) {
      throw new Error(`Document identity mismatch for ${kind}/${slug}.`);
    }
    return document;
  }

  /** The page document of a reference, with its kind, so a caller can select the view of that kind without a cast. */
  async loadPageForRef(ref: PublicSearchEntry["ref"]): Promise<StaticDocument> {
    if (!ref.slug) throw new Error(`Reference has no published page: ${ref.key}.`);
    return this.loadDocument(ref.kind as PublicPageKind, ref.slug);
  }

  async loadMap(mapSpaceId: string, withImagery = true): Promise<LoadedMapData> {
    const root = await this.loadRoot();
    const summary = root.maps.find((map) => map.mapSpaceId === mapSpaceId);
    if (!summary) throw new Error(`Publication has no map ${mapSpaceId}.`);
    const [parts, imagery] = await Promise.all([
      Promise.all(summary.parts.map((reference) => this.#loadReference<StaticMapShard>(reference, "map", root))),
      withImagery ? this.loadImagery(mapSpaceId) : Promise.resolve(null),
    ]);
    if (imagery && imagery.mapSpaceId !== mapSpaceId) throw new Error(`Imagery identity mismatch for ${mapSpaceId}.`);
    const ids = new Set<string>();
    const placements = parts.flatMap((part, index) => {
      if (part.mapSpaceId !== mapSpaceId || part.part !== index) throw new Error(`Map part identity mismatch for ${mapSpaceId}:${index}.`);
      return part.placements.map((tuple) => {
        const placement = expandEssentialPlacement(tuple, mapSpaceId, part.itemSets);
        if (ids.has(placement.placementId)) throw new Error(`Duplicate placement ${placement.placementId}.`);
        ids.add(placement.placementId);
        return placement;
      });
    });
    return {
      mapSpaceId,
      placements,
      regions: parts.flatMap((part) => part.regions),
      imagery,
    };
  }

  async loadMaps(imagerySpaces?: ReadonlySet<string>): Promise<LoadedMapData[]> {
    const root = await this.loadRoot();
    const maps = await Promise.all(root.maps.map((map) => this.loadMap(map.mapSpaceId, !imagerySpaces || imagerySpaces.has(map.mapSpaceId))));
    const ids = new Set<string>();
    for (const map of maps) for (const placement of map.placements) {
      if (ids.has(placement.placementId)) throw new Error(`Duplicate placement ${placement.placementId} across maps.`);
      ids.add(placement.placementId);
    }
    return maps;
  }

  async loadImagery(mapSpaceId: string): Promise<StaticImagery> {
    const root = await this.loadRoot();
    const summary = root.maps.find((map) => map.mapSpaceId === mapSpaceId);
    if (!summary) throw new Error(`Publication has no map ${mapSpaceId}.`);
    const imagery = await this.#loadReference<StaticImagery>(summary.imagery, "imagery", root);
    if (imagery.mapSpaceId !== mapSpaceId) throw new Error(`Imagery identity mismatch for ${mapSpaceId}.`);
    return {
      ...imagery,
      layers: imagery.layers.map((layer) => ({
        ...layer,
        tiles: layer.tiles.map((tile) => ({ ...tile, url: new URL(tile.url, this.#base).href })),
      })),
    };
  }

  async loadGeometry(mapSpaceId: string): Promise<StaticGeometry[]> {
    const root = await this.loadRoot();
    const map = root.maps.find((summary) => summary.mapSpaceId === mapSpaceId);
    if (!map) throw new Error(`Publication has no map ${mapSpaceId}.`);
    const parts = await Promise.all(map.optionalGeometry.map((reference) => this.#loadReference<StaticGeometry>(reference, "geometry", root)));
    for (const [index, part] of parts.entries()) {
      if (part.mapSpaceId !== mapSpaceId || part.part !== index) throw new Error(`Geometry part identity mismatch for ${mapSpaceId}:${index}.`);
    }
    return parts;
  }

  loadIndexes(): Promise<MapIndexes> {
    this.#indexes ??= this.#readIndexes().catch((error: unknown) => {
      this.#indexes = null;
      throw error;
    });
    return this.#indexes;
  }

  async #readIndexes(): Promise<MapIndexes> {
    const root = await this.loadRoot();
    const parts = await Promise.all(root.search.map((reference) => this.#loadReference<StaticSearchIndex>(reference, "search", root)));
    for (const [index, part] of parts.entries()) {
      if (part.part !== index) throw new Error(`Search part identity mismatch at ${index}.`);
    }
    const entries = parts.flatMap((part) => part.entries);
    const entriesByKey = new Map(entries.map((entry) => [entry.ref.key, entry]));
    if (entries.length !== entriesByKey.size) throw new Error("Search parts contain duplicate identities.");
    return { entries, entriesByKey };
  }

  async loadCoverage(): Promise<StaticCoverage> {
    const root = await this.loadRoot();
    return this.#loadReference<StaticCoverage>(root.coverage, "coverage", root);
  }

  /** `type` starts the name of the schema. Documents have one schema per kind, so their callers compare the kind. */
  async #loadReference<T extends { buildId: string; catalogId: string }>(reference: StaticResourceReference, type: string, expected: StaticRootManifest): Promise<T> {
    if (!reference.schemaId.startsWith(`compendium.static-${type}`)) throw new Error(`Unexpected resource schema: ${reference.path}.`);
    const value = await this.#loadPath<T>(reference.path, reference);
    assertStaticResourceIdentity(expected, value);
    return value;
  }

  #loadPath<T>(path: string, expected?: StaticResourceReference): Promise<T> {
    if (!/^(?:publication\.json|resources\/[a-f0-9]{64}\.json)$/.test(path)) return Promise.reject(new Error(`Unsafe map resource path: ${path}.`));
    const identity = expected ? `${expected.schemaId}:${expected.sha256}:${expected.bytes}` : "root";
    const previous = this.#references.get(path);
    if (previous && previous !== identity) return Promise.reject(new Error(`Conflicting resource identity: ${path}.`));
    this.#references.set(path, identity);
    const existing = this.#requests.get(path);
    if (existing) return existing as Promise<T>;
    // The next use of a failed file requests it again, for example after the connection returns.
    const request = this.#request<T>(path, expected).catch((error: unknown) => {
      this.#requests.delete(path);
      throw error;
    });
    this.#requests.set(path, request);
    return request;
  }

  async #request<T>(path: string, expected?: StaticResourceReference): Promise<T> {
    const url = new URL(path, this.#base);
    const response = await this.#fetch(url).catch((cause: unknown) => { throw new Error("The data could not be loaded. Check your connection and try again.", { cause }); });
    // Each version of the data has its own file names, so an open page asks for files that a newer version replaced.
    if (response.status === 404 && expected) throw new Error("The Compendium has newer data. Reload the page to see it.", { cause: url.href });
    if (!response.ok) throw new Error(`The data could not be loaded (error ${response.status}). Try again in a moment.`, { cause: url.href });
    const bytes = new Uint8Array(await response.arrayBuffer());
    if (expected && bytes.byteLength !== expected.bytes) throw new Error(`Map resource size mismatch: ${path}.`);
    if (expected) {
      const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
      const sha256 = [...digest].map((part) => part.toString(16).padStart(2, "0")).join("");
      if (sha256 !== expected.sha256) throw new Error(`Map resource hash mismatch: ${path}.`);
    }
    const value: unknown = JSON.parse(new TextDecoder().decode(bytes));
    this.#validate?.(value, path, expected?.schemaId);
    return value as T;
  }
}
