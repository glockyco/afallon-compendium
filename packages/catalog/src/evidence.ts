import { stat } from "node:fs/promises";
import type { Static, TSchema } from "typebox";
import { Assert } from "typebox/value";
import { ArtifactStore, resolveArtifactRun } from "@afallon/artifacts";
import { ArtifactRunManifestSchema, ArtworkSchema, CaptureSetSchema, canonicalJson, CanonicalSchema, CanonicalV5Schema, RelationshipsSchema, LootRulesSchema, SupportSchema, LocalizationSchema, QuestLevelsSchema, PlacementIdentityResultSchema, PlacementSnapshotSchema, NpcProducersSchema, WorldSourcesSchema, WorldSourcesV8Schema, WorldSourcesV9Schema, WorldSourcesV10Schema, MapGeometrySchema, MapSpaceProfileSchema, SceneCatalogSchema, ScanTargetEnvelopeSchema, ObservationContextSchema, WorldInventorySchema, CoverageLedgerSchema, ScanCoverageSchema, ScanPlanningEvidenceSchema, decodeContract, schemaRegistry, validateScanTargetEnvelope, type ArtifactRunManifest, type ContentIdentity, type ScanTargetEnvelope, type ScanCollectorFamily, type WorldInventory, type WorldSources, type WorldSourcesV10 } from "@afallon/contracts";
import { ArtworkV1Schema, CanonicalV6Schema, CanonicalV7Schema, SupportV4Schema, SupportV5Schema, WorldSourcesV11Schema, validateCanonicalIdentityAndCounts, type Artwork, type Canonical, type Support } from "@afallon/contracts";
import { PlacementRolesSchema, type ArtifactReference, type NormalizedDatabaseInput } from "@afallon/contracts/catalog";
import { CatalogPlanSchema, CatalogImagerySchema, CoverageReviewSchema, CoveragePolicySchema, MechanicsRulesSchema, type CatalogPlan, type CatalogImagery, type CoverageAccountingInput, type MechanicsRules, type VerifiedCoverageEvidence, type RoleEvidence } from "@afallon/contracts/catalog";
import { sourceIdentityRows } from "./placements";
import { identitySnapshotId } from "./identity-store";
import { coverageInventorySubjects, coverageTargetSubjects } from "./coverage-accounting";
import type { SceneContext, SourceRecord } from "./context";

const FAMILY_BY_SCHEMA: Readonly<Record<string, ScanCollectorFamily>> = {
  "compendium.canonical.v4": "canonical", "compendium.canonical.v5": "canonical", "compendium.canonical.v6": "canonical", "compendium.canonical.v7": "canonical", "compendium.canonical.v8": "canonical", "compendium.localization.v1": "canonical", "compendium.quest-levels.v1": "canonical", "compendium.corruption-capture.v1": "canonical", "compendium.corruption-capture.v2": "canonical", "compendium.corruption-capture.v3": "canonical", "compendium.artwork.v1": "canonical", "compendium.artwork.v2": "canonical",
  "compendium.world-inventory.v2": "inventory", "compendium.addressable-locations.v1": "inventory",
  "compendium.npc-producers.v3": "producers", "compendium.world-sources.v8": "producers", "compendium.world-sources.v9": "producers", "compendium.world-sources.v10": "producers", "compendium.world-sources.v11": "producers", "compendium.world-sources.v12": "producers",
  "compendium.placement-snapshot.v1": "placements", "compendium.placement-identities.v1": "placements", "compendium.serialized-assets.v2": "placements", "compendium.scene-source-issues.v2": "placements",
  "compendium.faction-roles.v1": "roles", "compendium.placement-roles.v1": "roles",
  "compendium.relationships.v1": "relationships", "compendium.relationships.v2": "relationships", "compendium.relationships.v3": "relationships", "compendium.loot-rules.v1": "relationships", "compendium.support.v1": "relationships", "compendium.support.v2": "relationships", "compendium.support.v3": "relationships", "compendium.support.v4": "relationships", "compendium.support.v5": "relationships", "compendium.support.v6": "relationships",
  "compendium.scene-catalog.v1": "spatial", "compendium.map-geometry.v3": "spatial", "compendium.navigation-geometry.v2": "spatial",
  "compendium.scan-coverage.v1": "coverage", "compendium.coverage.v2": "coverage",
};

export function evidenceReference(identity: ContentIdentity): ArtifactReference {
  return { path: `objects/sha256/${identity.sha256.slice(0, 2)}/${identity.sha256.slice(2)}`, sha256: identity.sha256, bytes: identity.bytes };
}

type EnvelopeArtifact = ScanTargetEnvelope["artifacts"][number];

/**
 * The registered schema of an artifact that a scan target declares. The schema must belong to the declared family and
 * match the registered identity. Relationships v1 and support v1 artifacts from older scans keep their identity names
 * with an earlier schema text, so admission accepts them under the registered schema of that name.
 */
export function admittedArtifactSchema(targetIdentity: string, artifact: Pick<EnvelopeArtifact, "family" | "name" | "schema">) {
  const key = `${artifact.family}/${artifact.name}`;
  if (FAMILY_BY_SCHEMA[artifact.schema.id] !== artifact.family) throw new Error(`Target ${targetIdentity}/${key} declares a schema from another family.`);
  const schema = schemaRegistry.require(artifact.schema.id);
  if (schema.sha256 !== artifact.schema.sha256 && artifact.schema.id !== "compendium.relationships.v1" && artifact.schema.id !== "compendium.support.v1") throw new Error(`Target ${targetIdentity}/${key} has an incompatible schema identity.`);
  return schema;
}

/** The one artifact of a family and schema that a target must supply, such as the support evidence of the canonical target. */
export function requiredTargetArtifact<A extends Pick<EnvelopeArtifact, "family" | "schema">>(envelope: { targetIdentity: string; artifacts: readonly A[] }, family: string, schemaId: string): A {
  const matches = envelope.artifacts.filter((artifact) => artifact.family === family && artifact.schema.id === schemaId);
  if (matches.length !== 1) throw new Error(`Target ${envelope.targetIdentity}/${family} requires exactly one ${schemaId}; found ${matches.length}.`);
  return matches[0]!;
}

export async function readObject<T extends TSchema>(store: ArtifactStore, identity: ContentIdentity, schema: T, target: string): Promise<Static<T>> {
  const bytes = await store.readVerified(identity);
  return decodeContract(schema, JSON.parse(bytes.toString("utf8")), { objectId: identity.sha256, target });
}

export function assertEvidencePointer(document: unknown, pointer: string, label: string): void {
  if (pointer === "") return;
  if (!pointer.startsWith("/") || /~(?![01])/.test(pointer)) throw new Error(`${label} has an invalid JSON pointer ${pointer}.`);
  let value = document;
  for (const encoded of pointer.slice(1).split("/")) {
    const key = encoded.replaceAll("~1", "/").replaceAll("~0", "~");
    if (value === null || typeof value !== "object" || !Object.hasOwn(value, key)) throw new Error(`${label} has an unresolved JSON pointer ${pointer}.`);
    value = Reflect.get(value, key);
  }
}

/** The JSON pointers that facts cite, by the SHA-256 of their file. */
export type CitedPointers = ReadonlyMap<string, ReadonlySet<string>>;

/** Each cited pointer must lead to a value. This reads one file at a time, because all files together need gigabytes. */
export async function verifyCitedPointers(store: ArtifactStore, documents: AdmittedCatalog["documents"], cited: CitedPointers): Promise<void> {
  for (const [sha256, pointers] of cited) {
    const document: unknown = JSON.parse((await store.readVerified(documents.get(sha256)!)).toString("utf8"));
    for (const pointer of pointers) assertEvidencePointer(document, pointer, `${sha256}:${pointer}`);
  }
}

// Normalization reads these source files as a whole. Every other source record drops its parsed file after validation.
const KEPT_SOURCE_KINDS: ReadonlySet<string> = new Set(["target-envelope", "compendium.coverage.v2", "compendium.scan-coverage.v1", "compendium.corruption-capture.v1", "compendium.corruption-capture.v2", "compendium.corruption-capture.v3"]);

export interface AdmittedTarget { manifest: ContentIdentity; run: ArtifactRunManifest; envelope: ScanTargetEnvelope; reference: ContentIdentity }
export interface AdmittedObject<T> { value: T; reference: ArtifactReference; content: ContentIdentity }
export interface AdmittedCatalog {
  plan: CatalogPlan;
  canonical: AdmittedObject<Canonical>;
  relationships: AdmittedObject<Static<typeof RelationshipsSchema>>;
  lootRules: AdmittedObject<Static<typeof LootRulesSchema>>;
  support: AdmittedObject<Support>;
  artwork: AdmittedObject<Artwork>;
  localization: AdmittedObject<Static<typeof LocalizationSchema>>;
  // The game's quest level ranges; scans made before the collector existed have none.
  questLevels: AdmittedObject<Static<typeof QuestLevelsSchema>> | null;
  sceneCatalog: AdmittedObject<Static<typeof SceneCatalogSchema>>;
  profile: Static<typeof MapSpaceProfileSchema>;
  contexts: SceneContext[];
  /** The scene of the canonical target, which every plan points at the overworld. */
  overworldSceneId: number;
  sources: SourceRecord[];
  /** The JSON files that facts may cite, by SHA-256. */
  documents: ReadonlyMap<string, ContentIdentity>;
  imagery: Array<{ reference: ContentIdentity; document: CatalogImagery }>;
  inventories: CoverageAccountingInput["inventories"];
  evidence: VerifiedCoverageEvidence[];
  review: CoverageAccountingInput["review"];
  policy: CoverageAccountingInput["policy"];
  mechanicsRules: { reference: ArtifactReference; document: MechanicsRules };
}

export function coverageExclusionSubjects(admitted: AdmittedCatalog, normalized: NormalizedDatabaseInput): NonNullable<CoverageAccountingInput["discoveredSubjects"]> {
  return normalized.exclusions.flatMap((exclusion) => {
    const placement = normalized.placements.find((row) => row.placementId === exclusion.key);
    if (!placement) throw new Error(`Exclusion ${exclusion.key} has no discovered placement.`);
    const inventoryReferences = admitted.inventories.filter(({ inventory }) => coverageTargetSubjects(inventory, placement.sceneNativeId, placement.scenePath, null).length > 0).map((inventory) => inventory.reference);
    if (inventoryReferences.length === 0) return [];
    const origins = admitted.contexts.flatMap((context) => context.identities.identities.flatMap((row, index) => row.placementId === placement.placementId ? [{ artifact: { sha256: context.identityReference.sha256, bytes: context.identityReference.bytes! }, runId: context.snapshotRunId, targetIdentity: context.snapshotPrefix, recordPath: `/identities/${index}` }] : []));
    return [{ subjectKey: placement.placementId, family: "spatial" as const, gameplay: normalized.roles.some((role) => role.placementId === placement.placementId), reachable: true, inventoryReferences: [...new Map(inventoryReferences.map((reference) => [reference.sha256, reference])).values()], origins }];
  });
}

export async function admitCatalogPlan(store: ArtifactStore, input: CatalogPlan): Promise<AdmittedCatalog> {
  Assert(CatalogPlanSchema, input);
  const plan: CatalogPlan = { ...input, scans: [...input.scans].sort((a, b) => a.sha256.localeCompare(b.sha256)), imagery: [...input.imagery].sort((a, b) => a.sha256.localeCompare(b.sha256)) };
  if (!plan.scans.some((value) => value.sha256 === plan.canonicalTarget.manifest.sha256 && value.bytes === plan.canonicalTarget.manifest.bytes)) throw new Error("The canonical target manifest is not an admitted scan.");
  const sources: SourceRecord[] = [];
  const evidence: VerifiedCoverageEvidence[] = [];
  const inventories: Array<{ reference: ContentIdentity; manifest: ContentIdentity; runId: string; targetIdentity: string; inventory: WorldInventory }> = [];
  const targets: AdmittedTarget[] = [];
  const sourceIndex = new Map<string, SourceRecord>();
  const documents = new Map<string, ContentIdentity>();
  const review = { reference: plan.coverageReview, document: await readObject(store, plan.coverageReview, CoverageReviewSchema, "coverage review") };
  const reviewedArtifacts = new Set([review.document.closure, ...review.document.decisions].flatMap((row) => row.evidence.map((pointer) => pointer.artifact.sha256)));
  const register = (kind: string, identity: ContentIdentity, value: unknown, runId: string, targetIdentity: string) => {
    if (value !== null) documents.set(identity.sha256, identity);
    const key = `${kind}:${identity.sha256}`;
    const previous = sourceIndex.get(key);
    if (previous) {
      if (!previous.origins.some((origin) => origin.runId === runId && origin.targetIdentity === targetIdentity)) previous.origins.push({ runId, targetIdentity });
    } else {
      const source = { key, kind, reference: evidenceReference(identity), value: KEPT_SOURCE_KINDS.has(kind) ? value : null, bytes: identity.bytes, runId, targetIdentity, origins: [{ runId, targetIdentity }] };
      sourceIndex.set(key, source); sources.push(source);
    }
  };
  for (const manifestIdentity of plan.scans) {
    const header = await readObject(store, manifestIdentity, ArtifactRunManifestSchema, "catalog scan manifest");
    if (header.input.operation !== "scan") throw new Error(`Catalog input ${manifestIdentity.sha256} is not scan evidence.`);
    const run = await resolveArtifactRun(store, manifestIdentity, { buildId: plan.buildId, operation: header.input.operation });
    register("scan-manifest", manifestIdentity, run, run.runId, "manifest");
    const planningOutputs = run.outputs.filter((output) => output.schemaId === "compendium.scan-planning-evidence.v1");
    if (run.input.operation === "scan" && planningOutputs.length !== 1) throw new Error(`Scan ${run.runId} requires exactly one planning record.`);
    const plannedTargets = new Set<string>();
    for (const output of planningOutputs) {
      const planning = await readObject(store, output.content, ScanPlanningEvidenceSchema, `${run.runId}/planning`);
      if (planning.buildId !== plan.buildId || planning.sourceRunId !== run.runId) throw new Error(`Scan ${run.runId} planning identity does not match.`);
      const context = await readObject(store, planning.observationContext, ObservationContextSchema, `${run.runId}/planning/context`);
      if (context.started.researchCharacter !== context.completed.researchCharacter || context.started.scene.handle !== context.completed.scene.handle) throw new Error(`Scan ${run.runId} planning context changed.`);
      const inventory = await readObject(store, planning.inventory, WorldInventorySchema, `${run.runId}/planning/inventory`);
      inventories.push({ reference: planning.inventory, manifest: manifestIdentity, runId: run.runId, targetIdentity: "planning", inventory });
      evidence.push({ family: "inventory", subjectKeys: coverageInventorySubjects(inventory).map((subject) => subject.subjectKey), reference: planning.inventory, manifest: manifestIdentity, runId: run.runId, targetIdentity: "planning", document: inventory });
      register("inventory", planning.inventory, inventory, run.runId, "planning");
      register("planning", output.content, planning, run.runId, "planning");
      for (const target of planning.targets) { if (plannedTargets.has(target.targetIdentity)) throw new Error(`Scan ${run.runId} repeats a planned target.`); plannedTargets.add(target.targetIdentity); }
    }
    const observedTargets = new Set<string>();
    for (const output of run.outputs) {
      if (output.schemaId !== "compendium.scan-target-envelope.v2") continue;
      const envelope = await readObject(store, output.content, ScanTargetEnvelopeSchema, `${run.runId}/${output.name}`);
      if (envelope.buildId !== plan.buildId) throw new Error(`Envelope ${output.content.sha256} belongs to build ${envelope.buildId}, not ${plan.buildId}.`);
      if (run.input.operation === "scan" && envelope.outcome !== "succeeded") throw new Error(`Target ${envelope.targetIdentity} did not succeed.`);
      validateScanTargetEnvelope(envelope, { buildId: plan.buildId });
      const sourceRunId = envelope.sourceRunId;
      if (sourceRunId !== (run.input.operation === "scan" ? run.runId : run.input.settings.originalRunId)) throw new Error(`Target ${envelope.targetIdentity} has invalid source-run lineage.`);
      const families = new Set<ScanCollectorFamily>();
      for (const disposition of envelope.collectors) {
        if (families.has(disposition.family)) throw new Error(`Target ${envelope.targetIdentity} repeats collector ${disposition.family}.`);
        families.add(disposition.family);
        if (disposition.status === "collect" && !envelope.artifacts.some((artifact) => artifact.family === disposition.family)) throw new Error(`Target ${envelope.targetIdentity} is missing family ${disposition.family}.`);
      }
      const names = new Set<string>();
      for (const artifact of envelope.artifacts) {
        const key = `${artifact.family}/${artifact.name}`;
        if (names.has(key)) throw new Error(`Target ${envelope.targetIdentity} repeats artifact ${key}.`);
        names.add(key);
        if (!families.has(artifact.family)) throw new Error(`Target ${envelope.targetIdentity} has undeclared family ${artifact.family}.`);
        const schema = admittedArtifactSchema(envelope.targetIdentity, artifact);
        const document = await readObject(store, artifact.content, schema.schema, `${envelope.targetIdentity}/${key}`);
        for (const dependency of artifact.inputs) {
          await store.verify(dependency);
          register("evidence-input", dependency, null, sourceRunId, envelope.targetIdentity);
        }
        if (artifact.observationContext) {
          const context = await readObject(store, artifact.observationContext, ObservationContextSchema, `${envelope.targetIdentity}/${key}/context`);
          if (context.started.researchCharacter !== context.completed.researchCharacter || context.started.scene.handle !== context.completed.scene.handle || context.started.gameSceneNativeId !== context.completed.gameSceneNativeId || context.started.scene.path !== context.completed.scene.path || context.completed.frame < context.started.frame) throw new Error(`Target ${envelope.targetIdentity}/${key} crosses its observation context.`);
          const started = envelope.observation.started, completed = envelope.observation.completed;
          if (started && (context.started.researchCharacter !== started.character || context.started.frame < started.frame)) throw new Error(`Target ${envelope.targetIdentity}/${key} belongs to another target observation.`);
          if (completed && context.completed.frame > completed.frame) throw new Error(`Target ${envelope.targetIdentity}/${key} follows its completed observation.`);
          if (envelope.target.kind === "current-scene" ? started !== null && (context.started.scene.handle !== started.scene.handle || context.started.scene.path !== started.scene.path || context.started.gameSceneNativeId !== started.gameSceneNativeId) : context.started.gameSceneNativeId !== envelope.target.sceneNativeId) throw new Error(`Target ${envelope.targetIdentity}/${key} observes another scene.`);
          register("observation-context", artifact.observationContext, context, sourceRunId, envelope.targetIdentity);
        }
        register(artifact.schema.id, artifact.content, document, sourceRunId, envelope.targetIdentity);
        // Coverage accounting follows only the pointers of the review and of excluded placement identities.
        evidence.push({ family: artifact.family, subjectKeys: [], reference: artifact.content, manifest: manifestIdentity, runId: sourceRunId, targetIdentity: envelope.targetIdentity, document: reviewedArtifacts.has(artifact.content.sha256) ? document : null });
        if (artifact.schema.id === "compendium.world-inventory.v2") {
          Assert(WorldInventorySchema, document);
          inventories.push({ reference: artifact.content, manifest: manifestIdentity, runId: sourceRunId, targetIdentity: envelope.targetIdentity, inventory: document });
        }
      }
      register("target-envelope", output.content, envelope, sourceRunId, envelope.targetIdentity);
      if (targets.some((target) => target.manifest.sha256 === manifestIdentity.sha256 && target.envelope.targetIdentity === envelope.targetIdentity)) throw new Error(`Duplicate target ${envelope.targetIdentity} in ${manifestIdentity.sha256}.`);
      targets.push({ manifest: manifestIdentity, run, envelope, reference: output.content });
      observedTargets.add(envelope.targetIdentity);
    }
    if (run.input.operation === "scan" && (observedTargets.size !== plannedTargets.size || [...plannedTargets].some((target) => !observedTargets.has(target)))) throw new Error(`Scan ${run.runId} does not account for its resolved target set.`);
  }
  targets.sort((a, b) => a.manifest.sha256.localeCompare(b.manifest.sha256) || a.envelope.targetIdentity.localeCompare(b.envelope.targetIdentity));
  const canonicalTarget = targets.find((target) => target.manifest.sha256 === plan.canonicalTarget.manifest.sha256 && target.envelope.targetIdentity === plan.canonicalTarget.targetIdentity);
  if (!canonicalTarget) throw new Error("The explicit canonical target is absent from its manifest.");
  const load = async <T extends TSchema>(target: AdmittedTarget, family: ScanCollectorFamily, schema: T) => {
    const artifact = requiredTargetArtifact(target.envelope, family, schemaRegistry.identify(schema).id);
    const value = await readObject(store, artifact.content, schema, `${target.envelope.targetIdentity}/${family}`);
    return { value, reference: evidenceReference(artifact.content), content: artifact.content };
  };
  const loadOptional = async <T extends TSchema>(target: AdmittedTarget, family: ScanCollectorFamily, schema: T) => {
    const registered = schemaRegistry.identify(schema);
    const matches = target.envelope.artifacts.filter((artifact) => artifact.family === family && artifact.schema.id === registered.id);
    if (matches.length > 1) throw new Error(`Target ${target.envelope.targetIdentity}/${family} has multiple ${registered.id} artifacts.`);
    if (matches.length === 0) return null;
    const artifact = matches[0]!;
    const value = await readObject(store, artifact.content, schema, `${target.envelope.targetIdentity}/${family}`);
    return { value, reference: evidenceReference(artifact.content), content: artifact.content };
  };
  const keyedCanonical = await loadOptional(canonicalTarget, "canonical", CanonicalSchema);
  const canonicalV7 = keyedCanonical ?? await loadOptional(canonicalTarget, "canonical", CanonicalV7Schema);
  const canonicalV6 = canonicalV7 === null ? await loadOptional(canonicalTarget, "canonical", CanonicalV6Schema) : null;
  const canonical: AdmittedObject<Canonical> = canonicalV7 ?? (canonicalV6 !== null
    ? { ...canonicalV6, value: { ...canonicalV6.value, schemaVersion: "compendium.canonical.v7", petEffects: [] } }
    : await load(canonicalTarget, "canonical", CanonicalV5Schema).then((legacy) => ({ ...legacy, value: { ...legacy.value, schemaVersion: "compendium.canonical.v7" as const, ownerActions: [], petEffects: [] } })));
  validateCanonicalIdentityAndCounts(canonical.value);
  // Only the scan plan's artwork target collects artwork, so the canonical target must be that target.
  const artwork = await loadOptional(canonicalTarget, "canonical", ArtworkSchema) ?? await load(canonicalTarget, "canonical", ArtworkV1Schema);
  const artworkOutputs = new Map(canonicalTarget.run.outputs.map((row) => [`${row.content.sha256}:${row.content.bytes}`, row]));
  const verifiedArtwork = new Set<string>();
  for (const record of artwork.value.records) if (record.image) {
    const key = `${record.image.sha256}:${record.image.bytes}`, output = artworkOutputs.get(key);
    if (!output || !output.name.endsWith(`/${record.image.file}`)) throw new Error(`Artwork ${record.family}:${("sourceKey" in record ? record.sourceKey : null) ?? record.nativeId}:${record.role} references image bytes not admitted by its scan run.`);
    if (verifiedArtwork.has(key)) continue;
    await store.verify(output.content);
    register("artwork-asset", output.content, null, canonicalTarget.envelope.sourceRunId, canonicalTarget.envelope.targetIdentity);
    verifiedArtwork.add(key);
  }
  const relationships = await load(canonicalTarget, "relationships", RelationshipsSchema);
  const lootRules = await load(canonicalTarget, "relationships", LootRulesSchema);
  const supportV5 = await loadOptional(canonicalTarget, "relationships", SupportSchema) ?? await loadOptional(canonicalTarget, "relationships", SupportV5Schema);
  const support: AdmittedObject<Support> = supportV5 ?? await load(canonicalTarget, "relationships", SupportV4Schema).then((legacy) => ({ ...legacy, value: { ...legacy.value, schemaVersion: "compendium.support.v5" as const, healthStatId: null } }));
  const localization = await load(canonicalTarget, "canonical", LocalizationSchema);
  const questLevels = await loadOptional(canonicalTarget, "canonical", QuestLevelsSchema);
  const sceneCatalog = await load(canonicalTarget, "spatial", SceneCatalogSchema);
  const profile = await readObject(store, plan.spatialProfile, MapSpaceProfileSchema, "reviewed spatial profile");
  if (profile.buildId !== plan.buildId) throw new Error(`Spatial profile belongs to build ${profile.buildId}, not ${plan.buildId}.`);
  register("spatial-profile", plan.spatialProfile, profile, canonicalTarget.envelope.sourceRunId, "review");
  for (const binding of profile.bindings) for (const reference of binding.evidence) {
    const metadata = await stat(store.objectPath(reference.sha256));
    const identity = { sha256: reference.sha256, bytes: metadata.size };
    const document: unknown = JSON.parse((await store.readVerified(identity)).toString("utf8"));
    assertEvidencePointer(document, reference.pointer, `spatial binding ${binding.id}`);
    register("spatial-evidence", identity, document, canonicalTarget.envelope.sourceRunId, "review");
  }
  const contexts: SceneContext[] = [];
  for (const target of targets) {
    const identities = await load(target, "placements", PlacementIdentityResultSchema);
    const roles = await load(target, "roles", PlacementRolesSchema);
    const snapshot = await load(target, "placements", PlacementSnapshotSchema);
    const npc = await load(target, "producers", NpcProducersSchema);
    const world = await loadOptional(target, "producers", WorldSourcesSchema)
      ?? await loadOptional(target, "producers", WorldSourcesV11Schema)
      ?? await loadOptional(target, "producers", WorldSourcesV10Schema)
      ?? await loadOptional(target, "producers", WorldSourcesV9Schema)
      ?? await load(target, "producers", WorldSourcesV8Schema);
    const geometry = await load(target, "spatial", MapGeometrySchema);
    const scene = snapshot.value.context;
    const snapshotArtifact = target.envelope.artifacts.find((artifact) => artifact.schema.id === "compendium.placement-snapshot.v1")!;
    if (snapshotArtifact.observationContext !== null) {
      const observation = await readObject(store, snapshotArtifact.observationContext, ObservationContextSchema, `${target.envelope.targetIdentity}/snapshot/context`);
      if (scene.character !== observation.started.researchCharacter || scene.gameSceneNativeId !== observation.started.gameSceneNativeId || scene.scene.handle !== observation.started.scene.handle || scene.scene.path !== observation.started.scene.path || snapshot.value.frame < observation.started.frame || snapshot.value.frame > observation.completed.frame) throw new Error(`Target ${target.envelope.targetIdentity} snapshot differs from its observation context.`);
    }
    if (target.envelope.target.kind !== "current-scene" && scene.gameSceneNativeId !== target.envelope.target.sceneNativeId) throw new Error(`Target ${target.envelope.targetIdentity} snapshot observes another target scene.`);
    const started = target.envelope.observation.started, completed = target.envelope.observation.completed;
    if (started && (scene.character !== started.character || snapshot.value.frame < started.frame || (target.envelope.target.kind === "current-scene" && (scene.gameSceneNativeId !== started.gameSceneNativeId || scene.scene.handle !== started.scene.handle || scene.scene.path !== started.scene.path)))) throw new Error(`Target ${target.envelope.targetIdentity} snapshot differs from its target observation.`);
    if (completed && snapshot.value.frame > completed.frame) throw new Error(`Target ${target.envelope.targetIdentity} snapshot follows its completed observation.`);
    if (identities.value.buildId !== plan.buildId || roles.value.buildId !== plan.buildId || identities.value.sceneNativeId !== scene.gameSceneNativeId || roles.value.sceneNativeId !== scene.gameSceneNativeId || identities.value.scenePath !== scene.scene.path || identities.value.snapshotFrame !== snapshot.value.frame || roles.value.snapshotFrame !== snapshot.value.frame || geometry.value.scene.nativeId !== scene.gameSceneNativeId || geometry.value.scene.path !== scene.scene.path || geometry.value.scene.handle !== scene.scene.handle) throw new Error(`Target ${target.envelope.targetIdentity} contains mismatched identity, role, snapshot, or spatial evidence.`);
    const sourceByComponent = new Map(sourceIdentityRows(identities.value).map((row) => [row.componentInstanceId, row]));
    const sourceById = new Map(sourceIdentityRows(identities.value).map((row) => [row.sourceId, row]));
    if (sourceByComponent.size !== identities.value.identities.length || sourceById.size !== identities.value.identities.length) throw new Error(`Target ${target.envelope.targetIdentity} contains duplicate source identities.`);
    const roleArtifact = (schemaId: string): ArtifactReference => {
      const artifacts = target.envelope.artifacts.filter((artifact) => artifact.schema.id === schemaId);
      if (artifacts.length !== 1) throw new Error(`Target ${target.envelope.targetIdentity} requires one role input ${schemaId}.`);
      return evidenceReference(artifacts[0]!.content);
    };
    const canonicalRoleSchemaId = ["compendium.canonical.v8", "compendium.canonical.v7", "compendium.canonical.v6", "compendium.canonical.v5"].find((schemaId) => target.envelope.artifacts.some((artifact) => artifact.schema.id === schemaId))!;
    const relationshipsRoleSchemaId = target.envelope.artifacts.some((artifact) => artifact.schema.id === "compendium.relationships.v3") ? "compendium.relationships.v3" : "compendium.relationships.v2";
    const roleEvidenceReferences: SceneContext["roleEvidenceReferences"] = { canonical: roleArtifact(canonicalRoleSchemaId), relationships: roleArtifact(relationshipsRoleSchemaId), "npc-producers": npc.reference, "world-sources": world.reference, "faction-roles": roleArtifact("compendium.faction-roles.v1") };
    const upgradedWorld: WorldSources | WorldSourcesV10 = world.value.schemaVersion === "compendium.world-sources.v12" || world.value.schemaVersion === "compendium.world-sources.v11" || world.value.schemaVersion === "compendium.world-sources.v10" ? world.value : world.value.schemaVersion === "compendium.world-sources.v9" ? {
      ...world.value, schemaVersion: "compendium.world-sources.v10",
      interactions: world.value.interactions.map((row) => "visualEffects" in row ? {
        ...row, visualEffects: row.visualEffects.map((effect) => ({
          ...effect, prefabs: effect.prefabs.map((prefab) => ({ ...prefab, childInteractables: [] })),
        })),
      } : row),
    } : {
      ...world.value, schemaVersion: "compendium.world-sources.v10",
      questFieldInteractions: [], huntTanneryDirectors: [],
      interactions: world.value.interactions.map((row) => "requirementsTemplate" in row ? { ...row, visualEffects: [] } : row),
      totals: { ...world.value.totals, source: { ...world.value.totals.source, questFieldInteractions: 0, huntTanneryDirectors: 0 }, exported: { ...world.value.totals.exported, questFieldInteractions: 0, huntTanneryDirectors: 0 } },
    };
    contexts.push({ roleEvidenceReferences, role: roles.value, identities: identities.value, npc: npc.value, world: upgradedWorld, mapGeometry: { regions: geometry.value.regions }, mapGeometryReference: geometry.reference, sceneNativeId: scene.gameSceneNativeId, scenePath: scene.scene.path, sourceByComponent, sourceById, roleReference: roles.reference, identityReference: identities.reference, npcReference: npc.reference, worldReference: world.reference, snapshotReference: snapshot.reference, snapshotRunId: target.envelope.sourceRunId, snapshotPrefix: target.envelope.targetIdentity, identityResult: identities.value, sceneHandle: scene.scene.handle, character: scene.character, snapshotId: identitySnapshotId(target.envelope.sourceRunId, target.envelope.targetIdentity) });
  }
  for (const item of evidence) {
    if (item.family === "inventory") continue;
    const target = targets.find((target) => target.manifest.sha256 === item.manifest.sha256 && target.envelope.sourceRunId === item.runId && target.envelope.targetIdentity === item.targetIdentity);
    const context = contexts.find((context) => context.snapshotRunId === item.runId && context.snapshotPrefix === item.targetIdentity);
    if (!target || !context || target.envelope.outcome !== "succeeded") continue;
    if (item.reference.sha256 === context.identityReference.sha256) item.document = context.identities;
    const sourceKey = target.envelope.target.kind === "streamed-source" ? target.envelope.target.sourceKey : null;
    item.subjectKeys = [...new Set(inventories.flatMap(({ inventory }) => coverageTargetSubjects(inventory, context.sceneNativeId, context.scenePath, sourceKey)))];
  }
  const imagery = [];
  for (const reference of plan.imagery) {
    const document = await readObject(store, reference, CatalogImagerySchema, "catalog imagery");
    if (document.buildId !== plan.buildId) throw new Error(`Imagery ${reference.sha256} belongs to build ${document.buildId}, not ${plan.buildId}.`);
    if (!profile.mapSpaces.some((space) => space.id === document.layer.mapSpaceId)) throw new Error(`Imagery ${reference.sha256} references an unknown map space.`);
    for (const dependency of [...document.inputs, ...document.layer.tiles]) {
      const identity = { sha256: dependency.sha256, bytes: dependency.bytes };
      await store.verify(identity);
      register("imagery-input", identity, null, canonicalTarget.envelope.sourceRunId, "imagery");
    }
    if (document.layer.kind === "captured" && !document.manifests?.length) throw new Error(`Captured imagery ${reference.sha256} has no successful source manifest.`);
    for (const manifest of document.manifests ?? []) {
      const header = await readObject(store, manifest, ArtifactRunManifestSchema, "imagery source manifest");
      const resolved = await resolveArtifactRun(store, manifest, { buildId: plan.buildId, operation: header.input.operation });
      register("run-manifest", manifest, resolved, resolved.runId, "imagery");
      let verifiedBindings: typeof profile.bindings = [];
      if (document.layer.kind === "captured" && resolved.input.operation === "capture") {
        const captureOutputs = resolved.outputs.filter((output) => output.schemaId === "compendium.capture-set.v4");
        const sourceProfile = resolved.input.inputs.profile;
        if (captureOutputs.length === 1 && sourceProfile?.sha256 === plan.spatialProfile.sha256 && sourceProfile.bytes === plan.spatialProfile.bytes) {
          const capture = await readObject(store, captureOutputs[0]!.content, CaptureSetSchema, `${resolved.runId}/imagery coverage`);
          if (capture.completeImagery && capture.buildId === plan.buildId && capture.mapSpaceId === document.layer.mapSpaceId) verifiedBindings = profile.bindings.filter((binding) => binding.mapSpaceId === capture.mapSpaceId && binding.sceneNativeId === capture.sceneNativeId && binding.scenePath === capture.scenePath);
        }
      } else if (document.layer.kind === "game-map" && resolved.input.operation === "game-map") {
        for (const output of resolved.outputs.filter((output) => output.schemaId === "compendium.catalog-imagery.v1" && document.inputs.some((input) => input.sha256 === output.content.sha256 && input.bytes === output.content.bytes))) {
          const source = await readObject(store, output.content, CatalogImagerySchema, `${resolved.runId}/game-map coverage`);
          if (source.buildId === plan.buildId && source.layer.kind === "game-map" && canonicalJson(source.layer) === canonicalJson(document.layer)) verifiedBindings = profile.bindings.filter((binding) => binding.mapSpaceId === document.layer.mapSpaceId);
        }
      }
      evidence.push({ family: document.layer.kind === "game-map" ? "game-map" : "capture", subjectKeys: [...new Set(verifiedBindings.flatMap((binding) => inventories.flatMap(({ inventory }) => coverageTargetSubjects(inventory, binding.sceneNativeId, binding.scenePath, null))))], reference, manifest, runId: resolved.runId, targetIdentity: "imagery", document });
    }
    register("imagery", reference, document, canonicalTarget.envelope.sourceRunId, "imagery");
    imagery.push({ reference, document });
  }
  const policy = { reference: review.document.policy, document: await readObject(store, review.document.policy, CoveragePolicySchema, "coverage policy") };
  register("coverage-review", review.reference, review.document, canonicalTarget.envelope.sourceRunId, "review");
  register("coverage-policy", policy.reference, policy.document, canonicalTarget.envelope.sourceRunId, "review");
  const rules = await readObject(store, plan.mechanicsRules, MechanicsRulesSchema, "mechanics rules");
  if (rules.buildId !== plan.buildId) throw new Error(`Mechanics rules ${plan.mechanicsRules.sha256} belong to build ${rules.buildId}, not ${plan.buildId}.`);
  const evidenceIds = new Set<string>();
  for (const item of rules.evidence) {
    if (evidenceIds.has(item.id)) throw new Error(`Mechanics rules repeat evidence ${item.id}.`);
    evidenceIds.add(item.id);
    await store.verify(item.object);
    register("mechanics-evidence", item.object, null, canonicalTarget.envelope.sourceRunId, "review");
  }
  register("mechanics-rules", plan.mechanicsRules, rules, canonicalTarget.envelope.sourceRunId, "review");
  const mechanicsRules = { reference: evidenceReference(plan.mechanicsRules), document: rules };
  const overworld = contexts.find((context) => context.snapshotRunId === canonicalTarget.envelope.sourceRunId && context.snapshotPrefix === canonicalTarget.envelope.targetIdentity);
  if (!overworld) throw new Error("The canonical target has no scene observation.");
  return { plan, canonical, relationships, lootRules, support, artwork, localization, questLevels, sceneCatalog, profile, contexts, overworldSceneId: overworld.sceneNativeId, sources, documents, imagery, inventories, evidence, review, policy, mechanicsRules };
}

