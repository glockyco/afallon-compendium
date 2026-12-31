import { Assert } from "typebox/value";
import type { ArtifactStore, ObjectWriteProtection } from "@afallon/artifacts";
import type { ComparisonSource, ContentIdentity } from "@afallon/contracts";
import { StaticUpdateSchema, assertStaticResourceIdentity, type PublicRelease, type StaticRootManifest, type StaticUpdate } from "@afallon/contracts/public";
import type { CatalogSnapshot, GeneratedIndexResources } from "./index-resources";
import { comparisonPatchNotes } from "./release";
import { writeStaticJson, type GeneratedStaticResource } from "./resources";
import { comparePublishedCatalogs, comparisonPage } from "./update-comparison";
import { loadComparisonCatalog, loadComparisonCohort, type RetainedComparisonCohort } from "./update-inputs";

export async function generateUpdateResources(store: ArtifactStore, sources: readonly ComparisonSource[], catalog: CatalogSnapshot, indexes: GeneratedIndexResources,
  excluded: ReadonlySet<string>, servingRelease: PublicRelease, published: readonly StaticUpdate[] = [], protection?: ObjectWriteProtection) {
  const resources: GeneratedStaticResource<StaticUpdate>[] = [];
  const index: NonNullable<StaticRootManifest["updates"]> = [];
  const retained = new Map<string, ContentIdentity>();
  const keep = ({ sha256, bytes }: ContentIdentity) => { retained.set(sha256, { sha256, bytes }); };
  const identity = { buildId: catalog.entities.buildId, catalogId: catalog.entities.catalogId };
  const write = async (value: StaticUpdate) => {
    if (index.some((entry) => entry.current.buildId === value.current.buildId)) throw new Error(`Duplicate update build: ${value.current.buildId}.`);
    const resource = await writeStaticJson(store, value.schemaVersion, value, protection);
    resources.push(resource);
    index.push({ current: value.current, previous: value.previous, resource: resource.reference });
  };
  for (const update of published) await write({ ...update, ...identity });
  if (!sources.length) return { resources, index, retained };
  const serving = { excluded, entities: catalog.entities.records, pages: indexes.search.flatMap(({ value }) => value.entries.flatMap((entry) => {
    if (!entry.document) return [];
    const document = indexes.documents.get(entry.ref.key);
    if (!document) throw new Error(`Comparison search entry has no document: ${entry.ref.key}.`);
    return [comparisonPage(entry, document.value)];
  })) };
  const cohorts = new Map<string, RetainedComparisonCohort>();
  const catalogs = new Map<string, CatalogSnapshot>();
  for (const source of sources) {
    const sides = await Promise.all([source.previous, source.current].map(async (input) => {
      if (!input.publication) {
        assertStaticResourceIdentity(identity, { buildId: input.buildId, catalogId: input.catalog.catalogId });
        return { cohort: serving, catalog, release: servingRelease };
      }
      const root = input.publication.root.sha256, db = input.catalog.object.sha256;
      const view = cohorts.get(root) ?? await loadComparisonCohort(store, { ...input, publication: input.publication }, keep);
      cohorts.set(root, view);
      const data = catalogs.get(db) ?? await loadComparisonCatalog(store, input, keep);
      catalogs.set(db, data);
      assertStaticResourceIdentity(data.entities, { buildId: input.buildId, catalogId: input.catalog.catalogId });
      return { ...view, catalog: data };
    }));
    const previous = sides[0]!, current = sides[1]!;
    const notes = JSON.parse((await store.readVerified(source.releaseNotes)).toString());
    const patchNotes = comparisonPatchNotes(current.release.version, notes);
    if (patchNotes.url !== current.release.patchNotes.url || patchNotes.date !== current.release.patchNotes.date || patchNotes.title !== current.release.patchNotes.title) {
      throw new Error("Comparison release notes do not match the current source publication.");
    }
    keep(source.releaseNotes);
    const result = comparePublishedCatalogs(previous, current, serving);
    const value: StaticUpdate = {
      schemaVersion: "compendium.static-update.v1", ...identity,
      current: { buildId: current.catalog.entities.buildId, catalogId: current.catalog.entities.catalogId, version: current.release.version },
      previous: { buildId: previous.catalog.entities.buildId, catalogId: previous.catalog.entities.catalogId, version: previous.release.version },
      releaseNotes: source.releaseNotes, patchNotes, ...result,
    };
    Assert(StaticUpdateSchema, value);
    await write(value);
  }
  return { resources, index, retained };
}
