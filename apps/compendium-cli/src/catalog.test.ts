import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "bun:test";
import { ArtifactStore, beginArtifactRun } from "@afallon/artifacts";
import type { AcceptedBuildDescriptor } from "@afallon/contracts";
import type { PublicationPlan, PublicationPresentation } from "@afallon/contracts/public";
import { openNormalizedDatabase } from "../../../packages/catalog/src/database";
import { catalogUnreleasedWarnings } from "./catalog";

test("catalog warnings name the accepted unreleased group and seed that gains a placement", async () => {
  const root = await mkdtemp(join(tmpdir(), "afallon-catalog-warning-"));
  try {
    const store = new ArtifactStore(join(root, "artifacts"));
    const catalogPath = join(root, "catalog.sqlite"), buildId = "new-build", catalogId = "a".repeat(64);
    const db = openNormalizedDatabase(catalogPath);
    try {
      db.query("INSERT INTO normalized_builds VALUES (?, ?, ?)").run(buildId, "compendium.catalog.v2", "{}");
      db.query("INSERT INTO catalog_metadata VALUES (?, ?, ?, ?, ?)").run(catalogId, buildId, "compendium.catalog.v2", "{}", "b".repeat(64));
      db.query("INSERT INTO identity_scenes VALUES (?, ?, ?)").run(buildId, 47, "woods");
      db.query("INSERT INTO map_spaces VALUES (?, ?, ?)").run(buildId, "world", "World");
      db.query("INSERT INTO canonical_entities VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)").run(buildId, "scenes", 47, "scenes:47", "Hidden Woods", null, null, 1, "{}", "[]");
      const unplaced = await store.putFile(catalogPath);

      const presentation: PublicationPresentation = {
        schemaVersion: "compendium.publication-presentation.v3", buildId: "accepted-build", catalogId,
        worldOffsets: [{ mapSpaceId: "world", worldX: 0, worldY: 0, source: "native", status: "placed" }],
        spatialBounds: [{ mapSpaceId: "world", minX: 0, minY: 0, maxX: 10, maxY: 10 }],
        capturedMapSpaceIds: [], exclusions: [],
        unreleasedContent: [{ id: "hidden-woods", label: "Hidden Woods", evidence: "Not released", seeds: ["scenes:47"] }],
      };
      const { sha256, bytes } = await store.putBytes(Buffer.from(JSON.stringify(presentation)));
      const content = { sha256, bytes };
      const plan: PublicationPlan = {
        schemaVersion: "compendium.publish-plan.v3", buildId: presentation.buildId, mode: "preview",
        catalog: { catalogId, manifest: content, object: content }, presentation: content,
        release: { version: "0.16.1", dataDate: "2026-01-01", releaseNotes: content },
      };
      const run = await beginArtifactRun(store, { buildId: presentation.buildId, operation: "publish", settings: { plan }, schemas: [], implementationFingerprint: "a".repeat(64), cacheKey: "b".repeat(64), probeHashes: {}, diagnosticRevision: "test", inputs: { presentation: content } });
      try { await run.succeed(); } finally { await run.release(); }
      const descriptor: AcceptedBuildDescriptor = {
        schemaVersion: "compendium.accepted-build.v1", acceptedAt: "2026-01-02T00:00:00Z", releaseVersion: plan.release.version, buildId: presentation.buildId,
        report: content, catalog: plan.catalog,
        publication: { manifest: run.manifestIdentity!, root: { ...content, path: `resources/${sha256}.json`, schemaId: "compendium.static-root.v10" } },
        stage: { schemaVersion: "afallon.deployment.v2", publicationId: sha256, buildId: presentation.buildId, catalogId, mode: "preview", coverageComplete: false, selectionSha256: sha256, publicationSha256: sha256 },
        rollback: null,
      };
      await writeFile(join(store.root, "accepted-build.json"), JSON.stringify(descriptor));
      expect(await catalogUnreleasedWarnings(store, unplaced)).toEqual([]);

      db.query("INSERT INTO placements (placement_id, build_id, scene_native_id, scene_path, map_space_id, world_x, world_y, world_z, map_x, map_y, label, shape_json, provenance_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
        .run("placement", buildId, 47, "woods", "world", 0, 0, 0, 5, 5, null, "null", "[]");
      const placed = await store.putFile(catalogPath);
      expect(await catalogUnreleasedWarnings(store, placed)).toEqual(["Unreleased content group hidden-woods seed scenes:47: the scene has a placement."]);
    } finally { db.close(); }
  } finally { await rm(root, { recursive: true, force: true }); }
});
