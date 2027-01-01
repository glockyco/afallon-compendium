import { Database } from "bun:sqlite";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { Assert } from "typebox/value";
import { ArtifactStore, assertArtifactRunManifest } from "@afallon/artifacts";
import { assembleCatalogFromPlan, type CatalogResult } from "@afallon/catalog";
import { AcceptedBuildDescriptorSchema, CatalogPlanSchema, decodeContract, type ContentIdentity } from "@afallon/contracts";
import { PublicationPlanSchema, assertPublicationPresentation } from "@afallon/contracts/public";
import { queryCatalogSnapshot, unreleasedSeedWarnings } from "@afallon/publication";
import { toolRevision } from "./build";

export async function runCatalogCommand(planPath: string, artifactRoot: string, select = false): Promise<CatalogResult & { warnings: string[] }> {
  const plan = decodeContract(CatalogPlanSchema, JSON.parse(await readFile(planPath, "utf8")), { objectId: planPath, target: "catalog plan" });
  const store = new ArtifactStore(artifactRoot);
  const result = await assembleCatalogFromPlan(store, plan, { diagnosticRevision: await toolRevision(), select });
  return { ...result, warnings: await catalogUnreleasedWarnings(store, result.object) };
}

export async function catalogUnreleasedWarnings(store: ArtifactStore, catalog: ContentIdentity): Promise<string[]> {
  try {
    const descriptorFile = Bun.file(join(store.root, "accepted-build.json"));
    if (!await descriptorFile.exists()) return [];
    const descriptor: unknown = await descriptorFile.json();
    Assert(AcceptedBuildDescriptorSchema, descriptor);
    const manifest = descriptor.publication.manifest;
    await store.verify(manifest);
    // The warning needs the presentation and its lineage, not the accepted catalog's scan or imagery closure.
    const run: unknown = await Bun.file(store.objectPath(manifest.sha256)).json();
    assertArtifactRunManifest(run);
    if (run.status !== "succeeded" || run.input.operation !== "publish" || run.input.buildId !== descriptor.buildId) throw new Error("The accepted publication manifest does not describe a successful publish of the accepted build.");
    const plan: unknown = run.input.settings.plan;
    Assert(PublicationPlanSchema, plan);
    await store.verify(plan.presentation);
    const presentation: unknown = await Bun.file(store.objectPath(plan.presentation.sha256)).json();
    assertPublicationPresentation(presentation);
    if (presentation.buildId !== descriptor.buildId) throw new Error(`The accepted presentation belongs to build ${presentation.buildId}, not ${descriptor.buildId}.`);
    if (presentation.unreleasedContent.length === 0) return [];
    const db = new Database(store.objectPath(catalog.sha256), { readonly: true, strict: true });
    try {
      const { entities, facts, relations, spawnCandidates } = queryCatalogSnapshot(db);
      return unreleasedSeedWarnings({
        entities: entities.records, facts: facts.records, relations: relations.records, spawnCandidates: new Set(spawnCandidates.records),
        groups: presentation.unreleasedContent, exclusions: presentation.exclusions,
      }).map(warning => `Unreleased content group ${warning}.`);
    } finally { db.close(); }
  } catch (error) {
    return [`Could not check accepted unreleased content: ${error instanceof Error ? error.message : String(error)}`];
  }
}
