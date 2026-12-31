import { Assert } from "typebox/value";
import {
  StaticResourceReferenceSchema,
  assertDistinctPlaceMerges,
  assertStaticResourceIdentity,
  type StaticCoverage,
  type StaticResource,
  type StaticResourceReference,
  type StaticRootManifest,
} from "./resources";
import { isStaticDocument, isStaticDocumentSchemaId, type EntityRef, type PublicKindEntry } from "./documents";
import { collectPlacementRefs, collectRefs } from "./references";
import type { StaticUpdate } from "./updates";

export const PUBLICATION_ROOT_BUDGET = 65_536;
export const PUBLICATION_PART_BUDGET = 524_288;
export const PUBLICATION_ESSENTIAL_BUDGET = 3_300_000;
export const PUBLICATION_DOCUMENT_BUDGET = 1_048_576;

export interface VerifiedPublicationGraph {
  publication: StaticRootManifest;
  resources: ReadonlyMap<string, StaticResource>;
  references: ReadonlyMap<string, StaticResourceReference>;
}

export function assertStaticResourceReference(reference: StaticResourceReference): void {
  Assert(StaticResourceReferenceSchema, reference);
  // Map tiles live under `assets/`, entity artwork under `art/`; both are content-addressed WebP.
  const expectedPaths = reference.schemaId === "image/webp" ? [`assets/${reference.sha256}.webp`, `art/${reference.sha256}.webp`] : [`resources/${reference.sha256}.json`];
  if (!expectedPaths.includes(reference.path)) throw new Error(`Publication reference path mismatch: ${reference.path}.`);
  if (/^compendium\.static-(?:map|geometry|search|kind-list|coverage)\./.test(reference.schemaId) && reference.bytes > PUBLICATION_PART_BUDGET) throw new Error(`Publication part exceeds its byte budget: ${reference.path}.`);
  if ((isStaticDocumentSchemaId(reference.schemaId) || reference.schemaId === "compendium.static-update.v1") && reference.bytes > PUBLICATION_DOCUMENT_BUDGET) throw new Error(`Publication document exceeds its byte budget: ${reference.path}.`);
}

export function assertStaticPublicationBudgets(root: StaticRootManifest, rootBytes: number): void {
  if (rootBytes > PUBLICATION_ROOT_BUDGET) throw new Error("Publication root exceeds its byte budget.");
  const essentialBytes = rootBytes + root.maps.reduce((sum, map) => sum + map.imagery.bytes + map.parts.reduce((partSum, part) => partSum + part.bytes, 0), 0);
  if (essentialBytes > PUBLICATION_ESSENTIAL_BUDGET) throw new Error("Essential publication exceeds its byte budget.");
}

export function assertStaticPublicationSemantics(root: StaticRootManifest, values: ReadonlyMap<string, StaticResource>): void {
  if (root.maps.length === 0) throw new Error("Publication maps are empty.");
  for (const value of values.values()) assertStaticResourceIdentity(root, value);
  const coverage = values.get(root.coverage.path);
  if (coverage?.schemaVersion !== "compendium.static-coverage.v4") throw new Error("Publication coverage does not match its root.");
  const exclusions = values.get(root.exclusions.path);
  if (exclusions?.schemaVersion !== "compendium.static-exclusions.v2") throw new Error("Publication exclusions do not match their root.");
  const excluded = new Set<string>();
  for (const exclusion of exclusions.exclusions) {
    if (excluded.has(exclusion.key)) throw new Error(`Duplicate publication exclusion: ${exclusion.key}.`);
    excluded.add(exclusion.key);
  }
  const mapIds = new Set<string>();
  const placementIds = new Set<string>();
  for (const map of root.maps) {
    if (mapIds.has(map.mapSpaceId)) throw new Error(`Duplicate publication map: ${map.mapSpaceId}.`);
    mapIds.add(map.mapSpaceId);
    const mapPlacementStates = new Map<string, boolean | null>();
    const geometryIds = new Set<string>();
    const travelGeometryIds = new Set<string>();
    for (const [part, reference] of map.parts.entries()) {
      const value = values.get(reference.path);
      if (value?.schemaVersion !== "compendium.static-map.v4" || value.mapSpaceId !== map.mapSpaceId || value.part !== part) throw new Error(`Map part identity mismatch: ${reference.path}.`);
      for (const placement of value.placements) {
        if (placementIds.has(placement[0])) throw new Error(`Duplicate public placement: ${placement[0]}.`);
        placementIds.add(placement[0]);
        mapPlacementStates.set(placement[0], placement[8]);
        const itemKeys = placement[6] === null ? [] : value.itemSets[placement[6]];
        if (itemKeys === undefined) throw new Error(`Placement ${placement[0]} names a missing item set: ${reference.path}.`);
        for (const key of [...placement[5], ...itemKeys]) if (excluded.has(key)) throw new Error(`Placement ${placement[0]} names an excluded record: ${key}.`);
      }
      if (value.regions.some((region) => region.mapSpaceId !== map.mapSpaceId)) throw new Error(`Map region identity mismatch: ${reference.path}.`);
    }
    for (const [part, reference] of map.optionalGeometry.entries()) {
      const value = values.get(reference.path);
      if (value?.schemaVersion !== "compendium.static-geometry.v1" || value.mapSpaceId !== map.mapSpaceId || value.part !== part) throw new Error(`Geometry part identity mismatch: ${reference.path}.`);
      for (const placement of value.placements) {
        if (!mapPlacementStates.has(placement.placementId)) throw new Error(`Geometry placement is missing from its map: ${placement.placementId}.`);
        if (geometryIds.has(placement.placementId)) throw new Error(`Duplicate geometry placement: ${placement.placementId}.`);
        geometryIds.add(placement.placementId);
        if (placement.travel) {
          if (placement.travel.enabled !== mapPlacementStates.get(placement.placementId)) throw new Error(`Travel marker state differs from its geometry: ${placement.placementId}.`);
          travelGeometryIds.add(placement.placementId);
        }
      }
    }
    for (const [placementId, state] of mapPlacementStates) if (state !== null && !travelGeometryIds.has(placementId)) throw new Error(`Travel placement has no declared geometry: ${placementId}.`);
    const imagery = values.get(map.imagery.path);
    if (imagery?.schemaVersion !== "compendium.static-imagery.v2" || imagery.mapSpaceId !== map.mapSpaceId || imagery.layers.some((layer) => layer.mapSpaceId !== map.mapSpaceId)) throw new Error(`Imagery map mismatch: ${map.imagery.path}.`);
    if (!imagery.layers.some((layer) => layer.id === imagery.defaultLayerId && layer.kind === "game-map")) throw new Error(`Imagery default is not a game map: ${map.imagery.path}.`);
  }
  if (coverage.mapCount !== root.maps.length || coverage.placementCount !== placementIds.size) throw new Error("Publication coverage does not match its root.");
  assertCompendiumSemantics(root, values, placementIds, coverage, excluded);
}

export function assertUpdateResourceIdentity(root: StaticRootManifest, entry: NonNullable<StaticRootManifest["updates"]>[number], value: StaticUpdate): void {
  assertStaticResourceIdentity(root, value);
  for (const side of ["current", "previous"] as const) {
    assertStaticResourceIdentity(entry[side], value[side]);
    if (entry[side].version !== value[side].version) throw new Error(`Update resource ${side} release does not match the index.`);
  }
  if (value.current.buildId === value.previous.buildId) throw new Error("Update resource compares a build with itself.");
  if (value.patchNotes.title !== `Afallon ${value.current.version}`) throw new Error("Update resource names the wrong release notes.");
  if (value.current.buildId === root.buildId && (value.current.version !== root.release.version ||
    value.patchNotes.url !== root.release.patchNotes.url || value.patchNotes.date !== root.release.patchNotes.date || value.patchNotes.title !== root.release.patchNotes.title)) {
    throw new Error("Current update does not match the publication release.");
  }
}

function assertUniqueUpdateIds<T>(rows: readonly T[], key: (row: T) => string, label: string): void {
  if (new Set(rows.map(key)).size !== rows.length) throw new Error(`Update repeats the same ${label} identity.`);
}

function assertUpdateChanges(value: StaticUpdate): void {
  const transition = ({ before, after }: { before: unknown; after: unknown }) => before !== null || after !== null;
  assertUniqueUpdateIds(value.changes, (change) => change.id, "page");
  const changedEffects = new Map(value.changes.flatMap((change) => change.kind === "effects" && change.status === "changed" ? [[change.id, change]] : []));
  for (const change of value.changes) {
    if (change.status === "changed" ? !change.facts.length : change.facts.length > 0) throw new Error(`Update has invalid facts for a ${change.status} page.`);
    assertUniqueUpdateIds(change.facts, (fact) => fact.id, "fact");
    for (const fact of change.facts) {
      if (fact.kind === "scalar") {
        if (!transition(fact)) throw new Error("Update has an empty fact transition.");
        continue;
      }
      assertUniqueUpdateIds(fact.entries, (entry) => entry.id, "entry");
      for (const entry of fact.entries) {
        assertUniqueUpdateIds(entry.attributes, (attribute) => attribute.field, "attribute");
        if (entry.relatedChange !== undefined) {
          const target = changedEffects.get(entry.relatedChange);
          if (change.kind !== "abilities" || fact.field !== "appliedEffects" || entry.status !== "changed" || !target ||
            (target.link && target.link.key !== entry.subject.key)) throw new Error("Update links to an invalid effect change.");
        }
        if ((entry.status === "changed" && !entry.attributes.length && !entry.relatedChange) || entry.attributes.some((attribute) =>
          !transition(attribute) || (entry.status === "added" && attribute.before !== null) ||
          (entry.status === "removed" && attribute.after !== null))) throw new Error(`Update has invalid attributes for a ${entry.status} entry.`);
      }
    }
  }
}

// The compendium half of the graph: every page names a document of its kind and slug, every
// reference inside a document points at a published entity, and a paged kind's references carry
// slugs while page-less kinds' references do not.
function assertCompendiumSemantics(root: StaticRootManifest, values: ReadonlyMap<string, StaticResource>, placementIds: ReadonlySet<string>, coverage: StaticCoverage, excluded: ReadonlySet<string>): void {
  const kinds = new Map<string, PublicKindEntry>();
  for (const entry of root.kinds) {
    if (kinds.has(entry.kind)) throw new Error(`Duplicate registered kind: ${entry.kind}.`);
    kinds.set(entry.kind, entry);
  }
  for (const [kind, references] of Object.entries(root.lists)) {
    const entry = kinds.get(kind);
    if (!entry?.list) throw new Error(`List for a kind without a list: ${kind}.`);
    for (const [part, reference] of references.entries()) {
      const value = values.get(reference.path);
      if (value?.schemaVersion !== "compendium.static-kind-list.v8" || value.kind !== kind || value.part !== part) throw new Error(`Kind list part identity mismatch: ${reference.path}.`);
    }
  }
  for (const entry of kinds.values()) if (entry.list && !root.lists[entry.kind]) throw new Error(`Listed kind has no list: ${entry.kind}.`);
  // The search corpus is the page index: a paged kind must be searchable so that every page has a
  // corpus entry carrying its slug and its document.
  for (const entry of kinds.values()) if (entry.pages && !entry.searchable) throw new Error(`Paged kind is not searchable: ${entry.kind}.`);
  const published = new Map<string, { kind: string; slug: string; anchors?: ReadonlySet<string> }>();
  const slugs = new Set<string>();
  for (const [part, reference] of root.search.entries()) {
    const value = values.get(reference.path);
    if (value?.schemaVersion !== "compendium.static-search.v6" || value.part !== part) throw new Error(`Search part identity mismatch: ${reference.path}.`);
    for (const entry of value.entries) {
      if (published.has(entry.ref.key)) throw new Error(`Duplicate search entry: ${entry.ref.key}.`);
      if (excluded.has(entry.ref.key)) throw new Error(`Excluded record is published: ${entry.ref.key}.`);
      if (!kinds.get(entry.ref.kind)?.pages) { published.set(entry.ref.key, { kind: entry.ref.kind, slug: "" }); continue; }
      if (entry.ref.slug === undefined || !entry.document) throw new Error(`Page entry lacks its slug or document: ${entry.ref.key}.`);
      const slugKey = `${entry.ref.kind}/${entry.ref.slug}`;
      if (slugs.has(slugKey)) throw new Error(`Duplicate page slug: ${slugKey}.`);
      slugs.add(slugKey);
      const document = values.get(entry.document.path);
      if (!document || !isStaticDocument(document) || document.kind !== entry.ref.kind || document.document.ref.key !== entry.ref.key || document.document.ref.slug !== entry.ref.slug) throw new Error(`Page document identity mismatch: ${entry.ref.key}.`);
      const anchors = document.kind === "npcs" ? document.document.variants.map(({ anchor }) => anchor)
        : document.kind === "abilities" ? document.document.versions.map(({ anchor }) => anchor) : undefined;
      published.set(entry.ref.key, { kind: entry.ref.kind, slug: entry.ref.slug, ...(anchors && { anchors: new Set(anchors) }) });
    }
  }
  const zoneTabsByHost = new Map<string, Set<string>>();
  const placeDocuments = new Map([...values.values()].flatMap(value => isStaticDocument(value) && value.kind === "places" ? [[value.document.ref.key, value.document] as const] : []));
  assertDistinctPlaceMerges(root.placeMerges ?? []);
  for (const { sceneKey, regionKey, canonicalSlug, previousRegionSlug } of root.placeMerges ?? []) {
    if (published.has(sceneKey) || excluded.has(sceneKey) || excluded.has(regionKey) || slugs.has(`places/${previousRegionSlug}`)) {
      throw new Error(`Reviewed place merge conflicts with a published or excluded record: ${sceneKey} and ${regionKey}.`);
    }
    const zone = placeDocuments.get(regionKey);
    if (zone?.ref.slug !== canonicalSlug || zone.facts.placeType !== "zone" || !zone.space) {
      throw new Error(`Reviewed place merge has no matching canonical zone: ${regionKey}.`);
    }
  }
  for (const [key, document] of placeDocuments) if (document.zones?.length) {
    const tabs = new Set<string>();
    const spots = new Set<string>();
    for (const { place } of document.zones) {
      const zone = placeDocuments.get(place.key);
      if (!zone || zone.facts.placeType !== "zone" || !place.slug || place.key === key || tabs.has(place.key)) throw new Error(`Invalid zone tab ${place.key} on ${key}.`);
      tabs.add(place.key);
      for (const spot of zone.space?.placementIds ?? []) {
        if (spots.has(spot)) throw new Error(`Placement belongs to two zone tabs: ${spot} on ${key}.`);
        spots.add(spot);
      }
    }
    zoneTabsByHost.set(key, tabs);
  }
  for (const [path, value] of values) if (isStaticDocument(value) && !published.has(value.document.ref.key)) throw new Error(`Published document is absent from the search corpus: ${path}.`);
  const updates = new Set<string>();
  for (const entry of root.updates ?? []) {
    if (updates.has(entry.current.buildId)) throw new Error(`Duplicate update build: ${entry.current.buildId}.`);
    updates.add(entry.current.buildId);
    const value = values.get(entry.resource.path);
    if (value?.schemaVersion !== "compendium.static-update.v1") throw new Error(`Missing update resource: ${entry.resource.path}.`);
    assertUpdateResourceIdentity(root, entry, value);
    assertUpdateChanges(value);
    for (const change of value.changes) if (change.link && (change.status === "removed" || change.link.kind !== change.kind)) {
      throw new Error(`Update links to an unpublished page: ${change.link.key}.`);
    }
    for (const ref of collectRefs(value.changes)) {
      const target = published.get(ref.key);
      if (!ref.slug || excluded.has(ref.key) || !target || ref.kind !== target.kind || ref.slug !== target.slug ||
        (ref.variant !== undefined && !target.anchors?.has(ref.variant))) throw new Error(`Update links to an unpublished page: ${ref.key}.`);
    }
    for (const { facts } of value.coverage.gaps) assertUniqueUpdateIds(facts, (fact) => fact.id, "coverage fact");
  }
  const checkRef = (ref: EntityRef, owner: string) => {
    if (excluded.has(ref.key)) throw new Error(`Reference to an excluded record ${ref.key} in ${owner}.`);
    const entry = kinds.get(ref.kind);
    if (!entry) throw new Error(`Reference to an unregistered kind ${ref.kind} in ${owner}.`);
    if (entry.pages) {
      const page = published.get(ref.key);
      if (!page) throw new Error(`Reference to an unpublished entity ${ref.key} in ${owner}.`);
      if (ref.slug !== page.slug) throw new Error(`Reference slug differs from its page: ${ref.key} in ${owner}.`);
    } else if (ref.slug !== undefined) throw new Error(`Reference to a page-less kind carries a slug: ${ref.key} in ${owner}.`);
  };
  for (const [path, value] of values) {
    if (isStaticDocument(value)) {
      for (const ref of collectRefs(value.document)) checkRef(ref, path);
      for (const placement of collectPlacementRefs(value.document)) {
        if (!placementIds.has(placement.placementId)) throw new Error(`Document placement is not a published placement: ${placement.placementId} in ${path}.`);
        if (placement.zone && !zoneTabsByHost.get(placement.zone.host.key)?.has(placement.zone.tab.key)) throw new Error(`Location references an unpublished zone tab: ${placement.zone.tab.key} in ${path}.`);
      }
      if (value.kind === "places" && value.document.space?.placementIds?.some(id => !placementIds.has(id))) {
        throw new Error(`Place references an unpublished placement in ${path}.`);
      }
      if (value.kind === "items" && [...value.document.inContainers, ...value.document.collectedFrom]
        .some((row) => value.document.sourceAvailabilities[row.availabilityIndex] === undefined))
        throw new Error(`Item source has an unpublished availability group in ${path}.`);
      if (value.kind === "places" && value.document.space && !root.maps.some((map) => map.mapSpaceId === value.document.space!.mapSpaceId)) throw new Error(`Place references an unpublished map space: ${value.document.space.mapSpaceId} in ${path}.`);
    } else if (value.schemaVersion === "compendium.static-kind-list.v8") {
      for (const row of value.rows) {
        checkRef(row.ref, path);
        for (const refs of Object.values(row.relations ?? {})) for (const ref of refs) if (ref.key !== null) checkRef(ref, path);
      }
    }
  }
  // The coverage page counts the published pages of each kind and lists pages that exist.
  const documentCounts = new Map<string, number>();
  for (const value of values.values()) if (isStaticDocument(value)) documentCounts.set(value.kind, (documentCounts.get(value.kind) ?? 0) + 1);
  if (coverage.pages.length !== documentCounts.size || coverage.pages.some((page) => documentCounts.get(page.kind) !== page.count)) throw new Error("Publication coverage does not match its root.");
  for (const gap of coverage.gaps) for (const ref of gap.pages) checkRef(ref, root.coverage.path);
  for (const reference of root.search) {
    const value = values.get(reference.path);
    if (value?.schemaVersion !== "compendium.static-search.v6") throw new Error(`Search part identity mismatch: ${reference.path}.`);
    for (const entry of value.entries) {
      checkRef(entry.ref, reference.path);
      if (!kinds.get(entry.ref.kind)?.searchable) throw new Error(`Search entry for a kind that is not searchable: ${entry.ref.key}.`);
    }
  }
}
