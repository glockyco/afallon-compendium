import { Database } from "bun:sqlite";
import { expect, test } from "bun:test";
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type ArtifactStore, readArtifactLeases, readLatestSuccess } from "@afallon/artifacts";
import { canonicalJson, type AcceptedBuildDescriptorV2, type ContentIdentity } from "@afallon/contracts";
import type { PublicationPlan, PublicationPresentation, StaticUpdate } from "@afallon/contracts/public";
import { pendingPublicationSelections, publishFromPlan, type PublicationApplicationResult } from "./application";
import { publicationFixture } from "./publication-fixture.test";

async function withPresentation(store: ArtifactStore, plan: PublicationPlan, change: (presentation: PublicationPresentation) => void): Promise<PublicationPlan> {
  const presentation: PublicationPresentation = JSON.parse(await readFile(store.objectPath(plan.presentation.sha256), "utf8"));
  change(presentation);
  const object = await store.putBytes(new TextEncoder().encode(JSON.stringify(presentation)));
  return { ...plan, presentation: { sha256: object.sha256, bytes: object.bytes } };
}

const shiftedPlan = (store: ArtifactStore, plan: PublicationPlan) => withPresentation(store, plan, (presentation) => { presentation.worldOffsets[0]!.worldX = 100; });

test("a candidate leaves out each excluded record, lists it, and passes the graph check", async () => {
  const root = await realpath(await mkdtemp(join(tmpdir(), "afallon-publish-exclusions-")));
  try {
    const { store, plan, options } = await publicationFixture(root, "build", false, true);
    const values = async (candidate: Awaited<ReturnType<typeof publishFromPlan>>, schemaId: string) => await Promise.all(candidate.resources
      .filter((resource) => resource.reference.schemaId === schemaId).map(async (resource) => JSON.parse(await readFile(store.objectPath(resource.identity.sha256), "utf8"))));
    const searchKeys = async (candidate: Awaited<ReturnType<typeof publishFromPlan>>) => (await values(candidate, "compendium.static-search.v6"))
      .flatMap((part: { entries: Array<{ ref: { key: string } }> }) => part.entries.map((entry) => entry.ref.key)).sort();
    expect(await searchKeys(await publishFromPlan(store, plan, { ...options, select: false }))).toEqual(["items:1", "items:417"]);

    const devRing = { key: "items:417", reason: "test-record" as const, evidence: "The name DEV RING marks a developer record." };
    // The publisher verifies the graph of the candidate before it returns, so a returned candidate passed the check.
    const excluding = await publishFromPlan(store, await withPresentation(store, plan, (presentation) => { presentation.exclusions = [devRing]; }), { ...options, select: false });
    expect(await searchKeys(excluding)).toEqual(["items:1"]);
    expect((await values(excluding, "compendium.static-exclusions.v2")).map((resource: { exclusions: unknown }) => resource.exclusions)).toEqual([[{ key: "items:417", reason: "test-record" }]]);
    await expect(publishFromPlan(store, await withPresentation(store, plan, (presentation) => { presentation.exclusions = [{ ...devRing, key: "items:999" }]; }), { ...options, select: false }))
      .rejects.toThrow("Exclusion items:999 (test-record) names a record that the catalog lacks.");
    await expect(publishFromPlan(store, await withPresentation(store, plan, (presentation) => { presentation.buildId = "older-build"; }), { ...options, select: false }))
      .rejects.toThrow("The presentation belongs to build older-build, not build.");
  } finally { await rm(root, { recursive: true, force: true }); }
}, 60_000);

test("a candidate withholds an unreleased group and lists its seed with the group", async () => {
  const root = await realpath(await mkdtemp(join(tmpdir(), "afallon-publish-unreleased-")));
  try {
    const { store, plan, options } = await publicationFixture(root, "build", false, true);
    const values = async (candidate: Awaited<ReturnType<typeof publishFromPlan>>, schemaId: string) => await Promise.all(candidate.resources
      .filter((resource) => resource.reference.schemaId === schemaId).map(async (resource) => JSON.parse(await readFile(store.objectPath(resource.identity.sha256), "utf8"))));
    const group = { id: "sylvan-thickets", label: "Sylvan Thickets", evidence: "The 0.16.7 patch notes say the region did not ship.", seeds: ["items:417"] };
    const candidate = await publishFromPlan(store, await withPresentation(store, plan, (presentation) => { presentation.unreleasedContent = [group]; }), { ...options, select: false });
    expect((await values(candidate, "compendium.static-search.v6")).flatMap((part: { entries: Array<{ ref: { key: string } }> }) => part.entries.map((entry) => entry.ref.key))).toEqual(["items:1"]);
    expect((await values(candidate, "compendium.static-exclusions.v2")).map((resource: { exclusions: unknown }) => resource.exclusions))
      .toEqual([[{ key: "items:417", reason: "unreleased-content", group: "sylvan-thickets", role: "seed" }]]);
    await expect(publishFromPlan(store, await withPresentation(store, plan, (presentation) => { presentation.unreleasedContent = [{ ...group, seeds: ["items:999"] }]; }), { ...options, select: false }))
      .rejects.toThrow("Unreleased content group sylvan-thickets names a seed that the catalog lacks: items:999.");
  } finally { await rm(root, { recursive: true, force: true }); }
}, 60_000);

test("hands off unselected candidates, counts the map startup requests, and releases publication leases", async () => {
  const root = await realpath(await mkdtemp(join(tmpdir(), "afallon-publish-handoff-")));
  try {
    const { store, plan, options } = await publicationFixture(root);
    const candidate = await publishFromPlan(store, plan, { ...options, select: false });
    expect(candidate.selection).toBeNull();
    expect(await readLatestSuccess(store, plan.buildId, "publish")).toBeNull();
    expect(await readArtifactLeases(store)).toEqual([]);
    const selected = await publishFromPlan(store, plan, options);
    expect((await readLatestSuccess(store, plan.buildId, "publish"))?.manifest.runId).toBe(selected.runManifest.runId);
    expect(JSON.parse(await readFile(join(options.publicationRoot, "selected.json"), "utf8"))).toEqual(selected.selection);
    expect(selected.measurements.essentialBytes).toBe(selected.root.identity.bytes + selected.manifest.maps.reduce((sum, map) => sum + map.imagery.bytes + map.parts.reduce((total, part) => total + part.bytes, 0), 0));
    expect(selected.measurements.essentialRequests).toBe(1 + selected.manifest.maps.reduce((sum, map) => sum + 1 + map.parts.length, 0));
    expect(selected.manifest.maps.find((map) => map.mapSpaceId === "empty")?.bounds).toEqual({ min: { x: 110, y: 220 }, max: { x: 130, y: 240 } });
    expect(await readArtifactLeases(store)).toEqual([]);
    await expect(publishFromPlan(store, { ...plan, mode: "release" }, options)).rejects.toThrow();
    expect((await readLatestSuccess(store, plan.buildId, "publish"))?.manifest.runId).toBe(selected.runManifest.runId);
    expect(await readArtifactLeases(store)).toEqual([]);
  } finally { await rm(root, { recursive: true, force: true }); }
}, 60_000);

test("rolls back both selectors without rewriting success and retains both leases until selection ends", async () => {
  const root = await realpath(await mkdtemp(join(tmpdir(), "afallon-publish-rollback-")));
  try {
    const { store, plan, options, referencePath } = await publicationFixture(root);
    const first = await publishFromPlan(store, plan, options);
    const beforeReference = await readFile(referencePath);
    const beforeSelection = await readFile(join(options.publicationRoot, "selected.json"));
    const verify = store.verify.bind(store);
    let sealedPath: string | undefined;
    let sealedBytes: Buffer | undefined;
    store.verify = async (identity: ContentIdentity) => {
      const pointer = JSON.parse(await readFile(referencePath, "utf8"));
      if (pointer.runId !== first.runManifest.runId) {
        store.verify = verify;
        sealedPath = join(store.root, pointer.manifest.path);
        sealedBytes = await readFile(sealedPath);
        const leases = await readArtifactLeases(store);
        expect(leases.map((lease) => lease.runId).sort()).toEqual([pointer.runId, `publication-${pointer.runId}`].sort());
        expect(leases.every((lease) => lease.objects.some((object) => object.sha256 === identity.sha256))).toBe(true);
        throw new Error("Injected selection failure");
      }
      return await verify(identity);
    };
    await expect(publishFromPlan(store, await shiftedPlan(store, plan), options)).rejects.toThrow();
    expect(sealedPath).toBeDefined();
    expect((await readFile(sealedPath!)).equals(sealedBytes!)).toBe(true);
    expect(JSON.parse(sealedBytes!.toString("utf8")).status).toBe("succeeded");
    expect(await readFile(referencePath)).toEqual(beforeReference);
    expect(await readFile(join(options.publicationRoot, "selected.json"))).toEqual(beforeSelection);
    expect(await readArtifactLeases(store)).toEqual([]);
  } finally { await rm(root, { recursive: true, force: true }); }
}, 60_000);

test("does not steal a live publication-root lock across stores and builds", async () => {
  const root = await realpath(await mkdtemp(join(tmpdir(), "afallon-publish-live-owner-")));
  try {
    const first = await publicationFixture(root);
    await publishFromPlan(first.store, first.plan, first.options);
    const otherRoot = await realpath(await mkdtemp(join(root, "other-")));
    const second = await publicationFixture(otherRoot, "other-build");
    const options = { ...second.options, publicationRoot: first.options.publicationRoot };
    const selectedPath = join(options.publicationRoot, "selected.json");
    const before = await readFile(selectedPath);
    const lock = new Database(join(options.publicationRoot, ".publication-selection.sqlite"), { create: true });
    lock.exec("BEGIN EXCLUSIVE");
    try {
      await expect(publishFromPlan(second.store, second.plan, options)).rejects.toThrow();
      expect(await readFile(selectedPath)).toEqual(before);
      expect(await readLatestSuccess(second.store, second.plan.buildId, "publish")).toBeNull();
      expect(await readArtifactLeases(second.store)).toEqual([]);
    } finally { lock.close(); }
    const selected = await publishFromPlan(second.store, second.plan, options);
    expect(JSON.parse(await readFile(selectedPath, "utf8"))).toEqual(selected.selection);
    expect(await readArtifactLeases(second.store)).toEqual([]);
  } finally { await rm(root, { recursive: true, force: true }); }
}, 60_000);

for (const state of ["preparing", "settled"] as const) test(`does not restore stale snapshots from a ${state} selection journal`, async () => {
  const root = await realpath(await mkdtemp(join(tmpdir(), "afallon-publish-journal-phase-")));
  try {
    const { store, plan, options, referencePath } = await publicationFixture(root);
    await publishFromPlan(store, plan, options);
    const publicationPath = join(options.publicationRoot, "selected.json");
    const previousReference = (await readFile(referencePath)).toString("base64");
    const previousPublication = (await readFile(publicationPath)).toString("base64");
    await publishFromPlan(store, await shiftedPlan(store, plan), options);
    const currentReference = await readFile(referencePath);
    const currentPublication = await readFile(publicationPath);
    const journalPath = join(store.root, "refs", plan.buildId, "publish", ".publication-selection-interrupted.json");
    const pendingPath = join(options.publicationRoot, ".publication-selection.pending.json");
    await writeFile(journalPath, JSON.stringify({ state, referencePath, publicationPath, previousReference, previousPublication }));
    await writeFile(pendingPath, JSON.stringify({ journalPath }));
    await writeFile(join(store.root, "refs", plan.buildId, "publish", ".publication-selection.pending.json"), JSON.stringify({ journalPath }));
    expect(await pendingPublicationSelections(store)).toEqual([]);
    const verify = store.verify.bind(store);
    let observedRecovery = false;
    store.verify = async (identity: ContentIdentity) => {
      if (JSON.parse(await readFile(pendingPath, "utf8")).journalPath !== journalPath) {
        observedRecovery = true;
        store.verify = verify;
        throw new Error("Injected failure after journal cleanup");
      }
      return await verify(identity);
    };
    await expect(publishFromPlan(store, plan, options)).rejects.toThrow();
    expect(observedRecovery).toBe(true);
    expect(await readFile(referencePath)).toEqual(currentReference);
    expect(await readFile(publicationPath)).toEqual(currentPublication);
    expect(await readArtifactLeases(store)).toEqual([]);
  } finally { await rm(root, { recursive: true, force: true }); }
}, 60_000);

test("recovers an interrupted selector pair under its original locks before selecting another root", async () => {
  const root = await realpath(await mkdtemp(join(tmpdir(), "afallon-publish-interrupted-")));
  try {
    const { store, plan, options, referencePath } = await publicationFixture(root);
    const first = await publishFromPlan(store, plan, options);
    const beforeReference = await readFile(referencePath);
    const beforeSelection = await readFile(join(options.publicationRoot, "selected.json"));
    const crashPath = join(root, "interrupted.json");
    const child = Bun.spawn([process.execPath, "--eval", `
      import { readFile, writeFile } from "node:fs/promises";
      import { ArtifactStore } from ${JSON.stringify(import.meta.resolve("@afallon/artifacts"))};
      import { publishFromPlan } from ${JSON.stringify(import.meta.resolve("./application"))};
      const fixture = JSON.parse(process.env.PUBLICATION_FIXTURE);
      const store = new ArtifactStore(fixture.storeRoot);
      const verify = store.verify.bind(store);
      store.verify = async (identity) => {
        const pointer = JSON.parse(await readFile(fixture.referencePath, "utf8"));
        if (pointer.runId !== fixture.previousRunId) {
          await writeFile(fixture.crashPath, JSON.stringify(pointer));
          process.kill(process.pid, "SIGKILL");
          await Promise.withResolvers().promise;
        }
        return await verify(identity);
      };
      await publishFromPlan(store, fixture.plan, fixture.options);
      throw new Error("Publisher did not reach the interruption point.");
    `], { env: { ...process.env, PUBLICATION_FIXTURE: JSON.stringify({ storeRoot: store.root, plan: await shiftedPlan(store, plan), options, referencePath, previousRunId: first.runManifest.runId, crashPath }) }, stdin: "ignore", stdout: "ignore", stderr: "ignore" });
    expect(await child.exited).not.toBe(0);
    const interrupted = JSON.parse(await readFile(crashPath, "utf8"));
    expect(interrupted.runId).not.toBe(first.runManifest.runId);
    expect(JSON.parse(await readFile(referencePath, "utf8")).runId).toBe(interrupted.runId);
    expect(await readFile(join(options.publicationRoot, "selected.json"))).toEqual(beforeSelection);
    const sealedPath = join(store.root, interrupted.manifest.path);
    const sealedBytes = await readFile(sealedPath);
    const abandonedLeases = (await readArtifactLeases(store)).map((lease) => lease.runId).sort();
    const previousPointer = JSON.parse(beforeReference.toString("utf8"));
    expect(await pendingPublicationSelections(store)).toEqual([{ buildId: plan.buildId, previousManifest: { sha256: previousPointer.manifest.sha256, bytes: previousPointer.manifest.bytes } }]);

    const originalLock = new Database(join(options.publicationRoot, ".publication-selection.sqlite"), { create: true });
    originalLock.exec("BEGIN EXCLUSIVE");
    const nextOptions = { ...options, publicationRoot: join(root, "next-publication") };
    try {
      await expect(publishFromPlan(store, plan, nextOptions)).rejects.toThrow();
      expect(JSON.parse(await readFile(referencePath, "utf8")).runId).toBe(interrupted.runId);
    } finally { originalLock.close(); }

    const verify = store.verify.bind(store);
    let observedRecovery = false;
    store.verify = async (identity: ContentIdentity) => {
      if ((await readFile(referencePath)).equals(beforeReference)) {
        observedRecovery = true;
        store.verify = verify;
        throw new Error("Injected failure after recovery");
      }
      return await verify(identity);
    };
    await expect(publishFromPlan(store, plan, nextOptions)).rejects.toThrow();
    expect(observedRecovery).toBe(true);
    expect(await readFile(referencePath)).toEqual(beforeReference);
    expect(await pendingPublicationSelections(store)).toEqual([]);
    expect(await readFile(join(options.publicationRoot, "selected.json"))).toEqual(beforeSelection);
    expect(await readFile(sealedPath)).toEqual(sealedBytes);
    expect((await readArtifactLeases(store)).map((lease) => lease.runId).sort()).toEqual(abandonedLeases);
    const selected = await publishFromPlan(store, plan, nextOptions);
    expect((await readLatestSuccess(store, plan.buildId, "publish"))?.manifest.runId).toBe(selected.runManifest.runId);
  } finally { await rm(root, { recursive: true, force: true }); }
}, 60_000);

test("publishes only accepted updates and recomputes retained visibility without a same-build diff", async () => {
  const root = await realpath(await mkdtemp(join(tmpdir(), "afallon-publish-update-")));
  try {
    const old = await publicationFixture(root, "10");
    const description = "A token you can trade for supplies.";
    const other = async (build: string) => {
      const directory = join(root, build);
      await mkdir(directory);
      return publicationFixture(directory, build, false, true, old.store, description);
    };
    const middle = await other("20");
    const next = await other("30");
    const input = (plan: PublicationPlan, output: PublicationApplicationResult) => ({ buildId: plan.buildId,
      catalog: plan.catalog, publication: { manifest: output.manifestObject, root: output.root.reference } });
    const remember = async (plan: PublicationPlan, output: PublicationApplicationResult) => {
      const { manifest, root } = output;
      const descriptor: AcceptedBuildDescriptorV2 = { schemaVersion: "compendium.accepted-build.v2",
        acceptedAt: "2026-09-29T00:00:00Z", releaseVersion: manifest.release.version, ...input(plan, output),
        report: output.manifestObject, rollback: null, publicationRoot: "publication",
        stage: { schemaVersion: "afallon.deployment.v2", publicationId: root.identity.sha256, buildId: manifest.buildId,
          catalogId: manifest.catalogId, mode: manifest.mode, coverageComplete: manifest.complete,
          selectionSha256: root.identity.sha256, publicationSha256: root.identity.sha256 } };
      await writeFile(join(old.store.root, "accepted-build.json"), canonicalJson(descriptor));
    };
    const first = await publishFromPlan(old.store, old.plan, { ...old.options, select: false });
    await remember(old.plan, first);
    const previous = input(old.plan, first);
    const changedCatalog = { ...previous, catalog: { ...previous.catalog, catalogId: "d".repeat(64) } };
    await expect(publishFromPlan(old.store, { ...middle.plan, comparison: { previous: changedCatalog } }, middle.options)).rejects.toThrow("not the previous accepted game build");
    const compared = { ...middle.plan, comparison: { previous } };
    const second = await publishFromPlan(old.store, compared, { ...middle.options, select: false });
    const updates = async (output: PublicationApplicationResult): Promise<StaticUpdate[]> => {
      return Promise.all((output.manifest.updates ?? []).map(({ resource }) => Bun.file(old.store.objectPath(resource.sha256)).json()));
    };
    const editedItem = { status: "changed", name: "Item", link: { key: "items:1", slug: "item" },
      facts: [{ field: "description", kind: "scalar", before: null, after: { kind: "text", text: description } }] };
    expect(await updates(second)).toMatchObject([{ buildId: "20", current: { buildId: "20" }, previous: { buildId: "10" },
      changes: [{ status: "added", name: "Dev Ring" }, editedItem] }]);
    const beforeAcceptance = await publishFromPlan(old.store, { ...next.plan, comparison: { previous } }, { ...next.options, select: false });
    expect((await updates(beforeAcceptance)).map(({ current }) => current.buildId)).toEqual(["30"]);
    await remember(middle.plan, second);
    await expect(publishFromPlan(old.store, compared, middle.options)).rejects.toThrow("Duplicate update build");
    const withheld = { key: "items:417", reason: "test-record" as const, evidence: "DEV RING is a test record." };
    const sameBuildPlan = await withPresentation(old.store, middle.plan, (presentation) => { presentation.exclusions = [withheld]; });
    const republished = await publishFromPlan(old.store, sameBuildPlan, { ...middle.options, select: false });
    expect(await updates(republished)).toMatchObject([{ buildId: "20", current: { buildId: "20" }, previous: { buildId: "10" },
      changes: [editedItem], coverage: { compared: [{ kind: "items", count: 1 }] } }]);
    // A carried-over comparison keeps its facts and needs neither the accepted release nor the old catalogs.
    const { sha256, bytes } = second.manifest.updates![0]!.resource;
    const carried = await publishFromPlan(old.store, { ...middle.plan, publishedUpdates: [{ sha256, bytes }] }, { ...middle.options, select: false });
    expect(await updates(carried)).toEqual((await updates(second)).map((update) => ({ ...update, buildId: carried.buildId, catalogId: carried.catalogId })));
    const nextPlan = await withPresentation(old.store, next.plan, (presentation) => { presentation.exclusions = [withheld]; });
    const later = await publishFromPlan(old.store, { ...nextPlan, comparison: { previous: input(middle.plan, second) } }, { ...next.options, select: false });
    expect(await updates(later)).toMatchObject([
      { buildId: "30", catalogId: later.catalogId, current: { buildId: "20" }, previous: { buildId: "10" }, changes: [editedItem] },
      { buildId: "30", catalogId: later.catalogId, current: { buildId: "30" }, previous: { buildId: "20" }, changes: [] },
    ]);
  } finally { await rm(root, { recursive: true, force: true }); }
}, 15_000);
