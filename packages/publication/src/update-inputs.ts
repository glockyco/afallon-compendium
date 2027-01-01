import { Database } from "bun:sqlite";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { Type } from "typebox";
import { Assert } from "typebox/value";
import { assertArtifactRunManifest, type ArtifactStore } from "@afallon/artifacts";
import { queryCatalogMaps } from "@afallon/catalog";
import { AcceptedBuildDescriptorSchema, ComparisonSourcesSchema, canonicalJson, type AcceptedBuildDescriptor, type ArtifactRunManifest, type ComparisonCatalog, type ComparisonInput, type ComparisonSource, type ContentIdentity } from "@afallon/contracts";
import { EntityRefSchema, PublicReleaseSchema, PublishedArtworkSchema, type PublishedArtwork, STATIC_DOCUMENT_SCHEMA_IDS, StaticExclusionsSchema, StaticImagerySchema, type StaticImagery, StaticResourceReferenceSchema, StaticRootManifestSchema, StaticSearchIndexSchema, StaticUpdateSchema, type StaticUpdate, assertStaticResourceIdentity, assertStaticResourceReference, assertUpdateResourceIdentity, isPublicPageKind, resourceReference, type PublicationPlan, type PublicRelease, type StaticResourceReference } from "@afallon/contracts/public";
import { queryCatalogSnapshot } from "./index-resources";
import { comparisonPage, type ComparisonCohort } from "./update-comparison";

export const COMPARISON_INPUTS_ARTIFACT = "update-inputs.json";

const legacyRootSchema = Type.Object({
  schemaVersion: Type.Literal("compendium.static-root.v8"),
  buildId: Type.String(), catalogId: Type.String(), release: PublicReleaseSchema,
  search: StaticRootManifestSchema.properties.search,
  exclusions: resourceReference("compendium.static-exclusions.v1"),
});
const legacyExclusionsSchema = Type.Object({
  schemaVersion: Type.Literal("compendium.static-exclusions.v1"), buildId: Type.String(), catalogId: Type.String(),
  exclusions: Type.Array(Type.Object({ key: Type.String() })),
});
// The versions of document payloads can change without changing search or grouped membership.
const searchCohortSchema = Type.Object({
  ...StaticSearchIndexSchema.properties,
  entries: Type.Array(Type.Object({ ref: EntityRefSchema, document: Type.Optional(StaticResourceReferenceSchema), sourceKinds: Type.Array(Type.String()) })),
});
const key = Type.String({ minLength: 1 });
const documentIdentity = { buildId: key, catalogId: key, schemaVersion: key };
const embeddedDocumentSchema = Type.Union([
  Type.Object({ ...documentIdentity, kind: Type.Literal("npcs"), document: Type.Object({ ref: EntityRefSchema, variants: Type.Array(Type.Object({ key, anchor: Type.Optional(key) })) }) }),
  Type.Object({ ...documentIdentity, kind: Type.Literal("abilities"), document: Type.Object({ ref: EntityRefSchema, versions: Type.Array(Type.Object({ keys: Type.Array(key), anchor: Type.Optional(key) })) }) }),
  Type.Object({ ...documentIdentity, kind: Type.Literal("items"), document: Type.Object({ ref: EntityRefSchema, crafting: Type.Optional(Type.Object({ recipe: Type.Object({ key: Type.Union([key, Type.Null()]) }) })) }) }),
  Type.Object({ ...documentIdentity, kind: Type.Literal("skills"), document: Type.Object({ ref: EntityRefSchema, recipes: Type.Array(Type.Object({ recipe: Type.Object({ key: Type.Union([key, Type.Null()]) }) })) }) }),
]);

export async function readAcceptedComparisonDescriptor(store: ArtifactStore): Promise<AcceptedBuildDescriptor | null> {
  let value: unknown;
  try { value = JSON.parse(await readFile(join(store.root, "accepted-build.json"), "utf8")); }
  catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "ENOENT") return null;
    throw error;
  }
  Assert(AcceptedBuildDescriptorSchema, value);
  return value;
}

function fromDescriptor(descriptor: AcceptedBuildDescriptor): ComparisonInput {
  return { buildId: descriptor.buildId, catalog: descriptor.catalog, publication: descriptor.publication };
}

const same = (left: unknown, right: unknown) => canonicalJson(left) === canonicalJson(right);

async function retainedOutput(store: ArtifactStore, manifest: ContentIdentity, buildId: string, operation: "publish" | "catalog"): Promise<ArtifactRunManifest> {
  const value: unknown = JSON.parse((await store.readVerified(manifest)).toString());
  assertArtifactRunManifest(value);
  if (value.status !== "succeeded" || value.input.operation !== operation || value.input.buildId !== buildId) {
    throw new Error(`Comparison input has no successful ${operation} run for build ${buildId}.`);
  }
  return value;
}

async function retainedPublication(store: ArtifactStore, input: ComparisonInput, keep: (identity: ContentIdentity) => void = () => {}) {
  const run = await retainedOutput(store, input.publication.manifest, input.buildId, "publish");
  const reference = input.publication.root;
  assertStaticResourceReference(reference);
  const output = run.outputs.find((row) => row.name === "publication.json" && row.schemaId === reference.schemaId && row.content.sha256 === reference.sha256 && row.content.bytes === reference.bytes);
  if (!output) throw new Error(`Comparison publication identity does not match the sealed output for build ${input.buildId}.`);
  const value: unknown = JSON.parse((await store.readVerified(reference)).toString());
  if (reference.schemaId === "compendium.static-root.v8") Assert(legacyRootSchema, value);
  else if (reference.schemaId === "compendium.static-root.v9") Assert(StaticRootManifestSchema, value);
  else throw new Error(`Unsupported comparison root schema: ${reference.schemaId}.`);
  if (value.schemaVersion !== reference.schemaId) throw new Error("Comparison root schema does not match its reference.");
  assertStaticResourceIdentity({ buildId: input.buildId, catalogId: input.catalog.catalogId }, value);
  keep(input.publication.manifest);
  keep(reference);
  const objects = new Map(output.references.filter((reference) => reference.kind === "object").map(({ content }) => [content.sha256, content.bytes]));
  const attest = (ref: StaticResourceReference) => {
    assertStaticResourceReference(ref);
    if (objects.get(ref.sha256) !== ref.bytes) throw new Error(`Comparison resource is not a sealed publication output: ${ref.path}.`);
  };
  return {
    root: value,
    run,
    attest,
    async read(ref: StaticResourceReference): Promise<unknown> {
      attest(ref);
      const bytes = await store.readVerified(ref);
      keep(ref);
      return JSON.parse(bytes.toString());
    },
  };
}

export async function comparisonSourcesForPlan(store: ArtifactStore, plan: PublicationPlan, selected: AcceptedBuildDescriptor | null): Promise<ComparisonSource[]> {
  const sources: ComparisonSource[] = [];
  const acceptedInput = plan.publishedUpdates ? null : selected && fromDescriptor(selected);
  if (acceptedInput?.publication.root.schemaId === "compendium.static-root.v9") {
    const { run, root, read } = await retainedPublication(store, acceptedInput);
    const archive = root.schemaVersion === "compendium.static-root.v9" ? root.updates ?? [] : [];
    if (archive.length) {
      const output = run.outputs.find((row) => row.name === COMPARISON_INPUTS_ARTIFACT);
      if (!output) throw new Error("Accepted update archive has no sealed comparison inputs.");
      const value: unknown = JSON.parse((await store.readVerified(output.content)).toString());
      Assert(ComparisonSourcesSchema, value);
      if (value.length !== archive.length) throw new Error("Accepted update archive does not match its comparison inputs.");
      const ids = new Set<string>();
      for (const entry of archive) {
        if (ids.has(entry.current.buildId)) throw new Error(`Duplicate update build: ${entry.current.buildId}.`);
        ids.add(entry.current.buildId);
        const source = value.find((row) => row.current.buildId === entry.current.buildId);
        const comparison = await read(entry.resource);
        Assert(StaticUpdateSchema, comparison);
        if (root.schemaVersion !== "compendium.static-root.v9") throw new Error("Unsupported update archive.");
        assertUpdateResourceIdentity(root, entry, comparison);
        if (!source || !same(source.releaseNotes, comparison.releaseNotes) || source.current.catalog.catalogId !== comparison.current.catalogId ||
          source.previous.buildId !== comparison.previous.buildId || source.previous.catalog.catalogId !== comparison.previous.catalogId) {
          throw new Error("Accepted update comparison does not match its sealed inputs.");
        }
        if ("publication" in source.current) sources.push(source);
        else {
          if (source.current.buildId !== acceptedInput.buildId || !same(source.current.catalog, acceptedInput.catalog)) throw new Error("Accepted update comparison does not identify its source publication.");
          sources.push({ ...source, current: acceptedInput });
        }
      }
    }
  }
  const supplied = plan.comparison;
  if (!supplied) {
    if (selected && selected.buildId !== plan.buildId) throw new Error("A new build requires a comparison with the previous accepted build.");
    return sources;
  }
  if (sources.some((source) => source.current.buildId === plan.buildId)) throw new Error(`Duplicate update build: ${plan.buildId}.`);
  let baseline = selected;
  let verifiedCurrent: ComparisonInput | undefined;
  if (baseline?.buildId === plan.buildId) {
    const seen = new Set<string>();
    while (baseline?.buildId === plan.buildId) {
      const input = fromDescriptor(baseline);
      if (supplied.current && same(input, supplied.current)) verifiedCurrent = input;
      const rollback = baseline.rollback;
      if (!rollback?.acceptedDescriptor) { baseline = null; break; }
      const pointer = rollback.acceptedDescriptor;
      if (seen.has(pointer.sha256)) throw new Error("Comparison rollback chain repeats an accepted descriptor.");
      seen.add(pointer.sha256);
      const value: unknown = JSON.parse((await store.readVerified(pointer)).toString());
      Assert(AcceptedBuildDescriptorSchema, value);
      if (value.buildId !== rollback.buildId || value.publication.root.sha256 !== rollback.publicationId) throw new Error("Comparison rollback descriptor does not match its recorded release.");
      baseline = value;
    }
    if (!verifiedCurrent) throw new Error("A same-build comparison requires a verified accepted current source.");
  } else if (supplied.current) throw new Error("A new-build comparison must use the candidate as its current source.");
  if (!baseline || !same(fromDescriptor(baseline), supplied.previous)) throw new Error("Comparison baseline is not the previous accepted game build.");
  sources.push({ current: verifiedCurrent ?? { buildId: plan.buildId, catalog: plan.catalog }, previous: supplied.previous, releaseNotes: plan.release.releaseNotes });
  return sources;
}

/** The comparisons that the plan carries over from the accepted publication. */
export async function publishedUpdates(store: ArtifactStore, plan: PublicationPlan): Promise<StaticUpdate[]> {
  return Promise.all((plan.publishedUpdates ?? []).map(async (identity) => {
    const value: unknown = JSON.parse((await store.readVerified(identity)).toString());
    Assert(StaticUpdateSchema, value);
    return value;
  }));
}

/** The map imagery whose captured layers the plan carries over from the accepted publication of the same build. */
export async function publishedImagery(store: ArtifactStore, plan: PublicationPlan): Promise<StaticImagery[]> {
  return Promise.all((plan.publishedImagery ?? []).map(async (identity) => {
    const value: unknown = JSON.parse((await store.readVerified(identity)).toString());
    Assert(StaticImagerySchema, value);
    if (value.buildId !== plan.buildId) throw new Error(`The published imagery of ${value.mapSpaceId} shows build ${value.buildId}, not ${plan.buildId}.`);
    return value;
  }));
}

/** The finished pictures that the plan carries over from the accepted publication of the same catalog. */
export async function publishedArtwork(store: ArtifactStore, plan: PublicationPlan): Promise<PublishedArtwork | undefined> {
  if (!plan.publishedArtwork) return undefined;
  const value: unknown = JSON.parse((await store.readVerified(plan.publishedArtwork)).toString());
  Assert(PublishedArtworkSchema, value);
  if (value.catalogId !== plan.catalog.catalogId) throw new Error("The published pictures belong to another catalog.");
  return value;
}

async function openComparisonCatalog(store: ArtifactStore, input: ComparisonCatalog): Promise<Database> {
  const run = await retainedOutput(store, input.catalog.manifest, input.buildId, "catalog");
  const content = input.catalog.object;
  const output = run.outputs.find((row) => row.name === "catalog.sqlite" && row.schemaId === "compendium.catalog.v2" && row.mediaType === "application/vnd.sqlite3" && same(row.content, content));
  if (!output) throw new Error(`Comparison catalog for build ${input.buildId} is not its sealed database output.`);
  await store.confirmUnchanged(content);
  const db = new Database(store.objectPath(content.sha256), { readonly: true, strict: true });
  try {
    assertStaticResourceIdentity({ buildId: input.buildId, catalogId: input.catalog.catalogId }, queryCatalogMaps(db));
    return db;
  } catch (error) { db.close(); throw error; }
}

export async function verifyComparisonInput(store: ArtifactStore, input: ComparisonInput): Promise<void> {
  const db = await openComparisonCatalog(store, input);
  db.close();
  await retainedPublication(store, input);
}

export async function loadComparisonCatalog(store: ArtifactStore, input: ComparisonCatalog, keep: (identity: ContentIdentity) => void) {
  const db = await openComparisonCatalog(store, input);
  try {
    keep(input.catalog.manifest);
    keep(input.catalog.object);
    return queryCatalogSnapshot(db);
  } finally { db.close(); }
}

export interface RetainedComparisonCohort { cohort: ComparisonCohort; release: PublicRelease }

export async function loadComparisonCohort(store: ArtifactStore, input: ComparisonInput, keep: (identity: ContentIdentity) => void): Promise<RetainedComparisonCohort> {
  const { root, read, attest } = await retainedPublication(store, input, keep);
  const exclusionValue = await read(root.exclusions);
  if (root.exclusions.schemaId === "compendium.static-exclusions.v1") Assert(legacyExclusionsSchema, exclusionValue);
  else Assert(StaticExclusionsSchema, exclusionValue);
  assertStaticResourceIdentity(root, exclusionValue);
  const cohort: ComparisonCohort = { pages: [], excluded: new Set(exclusionValue.exclusions.map(({ key }) => key)) };
  const seen = new Set<string>();
  for (const [part, ref] of root.search.entries()) {
    const value = await read(ref);
    Assert(searchCohortSchema, value);
    assertStaticResourceIdentity(root, value);
    if (value.part !== part) throw new Error("Comparison search part has the wrong identity.");
    for (const entry of value.entries) if (entry.document) {
      const { kind, slug, key, name } = entry.ref;
      if (!slug || !isPublicPageKind(kind) || entry.document.schemaId.replace(/\.v\d+$/u, "") !== STATIC_DOCUMENT_SCHEMA_IDS[kind].replace(/\.v\d+$/u, "")) {
        throw new Error(`Comparison search entry does not name a page: ${key}.`);
      }
      attest(entry.document);
      if (seen.has(entry.ref.key)) throw new Error(`Comparison search repeats a page: ${entry.ref.key}.`);
      seen.add(entry.ref.key);
      // Only documents with embedded records are needed to prove page membership and recipe coverage.
      if (["npcs", "abilities", "skills"].includes(kind) || (kind === "items" && entry.sourceKinds.includes("recipe"))) {
        const document = await read(entry.document);
        Assert(embeddedDocumentSchema, document);
        if (document.schemaVersion !== entry.document.schemaId) throw new Error(`Comparison document schema does not match its reference: ${key}.`);
        assertStaticResourceIdentity(root, document);
        cohort.pages.push(comparisonPage(entry, document));
      } else {
        cohort.pages.push({ link: { key, kind, slug }, name, members: [key], recipes: [] });
      }
    }
  }
  return { cohort, release: root.release };
}
