import captureGeometrySource from "./probes/capture-geometry.csx" with { type: "text" };
import captureVisualsSource from "./probes/capture-visuals.csx" with { type: "text" };
import { createStreamVisitBundle } from "@afallon/scan/visits";
import { mkdir, readFile } from "node:fs/promises";
import { resolve } from "node:path";
import type { Static } from "typebox";
import { assertSchema, assertFiniteScalars, readinessNumbersMatch } from "./capture-validation";
import { CaptureGeometrySchema,
CapturePlanSchema,
CaptureReadinessSchema,
type CaptureGeometry,
type CapturePlan,
type CaptureReadiness, } from "@afallon/contracts"
import type { CompendiumConfig } from "@afallon/contracts";
import { toRuntimePath, type Runtime } from "@afallon/runtime";
import { ObservationContextSchema } from "@afallon/contracts"
import { StreamCleanupSchema,
StreamVisitSchema,
type StreamCleanup,
type StreamVisit, } from "@afallon/contracts"
import { objectReferences, type CaptureWorkspace } from "./content-run";
import type { CaptureArtifact } from "@afallon/contracts";

type CaptureTile = CapturePlan["tiles"][number];
type SourceMembership = {
  required: CaptureGeometry["sources"];
  excluded: CaptureGeometry["sources"];
  requiredById: Map<number, CaptureGeometry["sources"][number]>;
  candidateIds: Set<number>;
};

function assertObservationContext(
  value: unknown,
  config: CompendiumConfig,
  plan: CapturePlan,
  expectedSceneHandle: number | undefined,
  observedFrame: number | undefined,
  label: string,
): void {
  assertSchema(ObservationContextSchema, value, `${label} observation context`);
  const context = value as Static<typeof ObservationContextSchema>;
  if (context.started.researchCharacter !== config.character || context.completed.researchCharacter !== config.character
    || context.started.gameSceneNativeId !== plan.sceneNativeId || context.completed.gameSceneNativeId !== plan.sceneNativeId
    || context.started.scene.path !== plan.scenePath || context.completed.scene.path !== plan.scenePath
    || (expectedSceneHandle !== undefined && (context.started.scene.handle !== expectedSceneHandle || context.completed.scene.handle !== expectedSceneHandle))
    || context.completed.frame < context.started.frame
    || (observedFrame !== undefined && (observedFrame < context.started.frame || observedFrame > context.completed.frame))) {
    throw new Error(`${label} crossed a scene or character observation boundary.`);
  }
}

function assertClose(actual: number, expected: number, label: string): void {
  if (!readinessNumbersMatch(actual, expected)) throw new Error(`${label} is ${actual}, expected ${expected}.`);
}

type CaptureFrame = CapturePlan["tiles"][number]["frame"];

function geometryDirectory(tile: CaptureTile, run: CaptureWorkspace): { relative: string; absolute: string } {
  const relative = `tiles/${tile.id}.geometry`;
  return { relative, absolute: resolve(run.directory, relative) };
}

function expectedFrustum(frame: CaptureFrame, boundaryOverlap: number): CaptureGeometry["frustum"] {
  const depth = frame.farClip - frame.nearClip;
  return {
    center: {
      x: frame.center.x,
      y: frame.cameraY - (frame.nearClip + frame.farClip) / 2,
      z: frame.center.z,
    },
    size: {
      x: frame.worldSize.x + 2 * boundaryOverlap,
      y: depth,
      z: frame.worldSize.z + 2 * boundaryOverlap,
    },
  };
}

function expectedPreloadEnvelope(frustum: CaptureGeometry["frustum"]): CaptureGeometry["preloadEnvelope"] {
  const { x, y, z } = frustum.size;
  return {
    center: { ...frustum.center },
    radius: Math.sqrt(x * x + y * y + z * z) / 2,
  };
}

function assertGeometryShape(geometry: CaptureGeometry, frame: CaptureFrame, plan: CapturePlan): void {
  const expected = expectedFrustum(frame, plan.readiness.boundaryOverlap);
  assertClose(geometry.frustum.center.x, expected.center.x, "Geometry frustum center.x");
  assertClose(geometry.frustum.center.y, expected.center.y, "Geometry frustum center.y");
  assertClose(geometry.frustum.center.z, expected.center.z, "Geometry frustum center.z");
  assertClose(geometry.frustum.size.x, expected.size.x, "Geometry frustum size.x");
  assertClose(geometry.frustum.size.y, expected.size.y, "Geometry frustum size.y");
  assertClose(geometry.frustum.size.z, expected.size.z, "Geometry frustum size.z");
  const expectedEnvelope = expectedPreloadEnvelope(expected);
  assertClose(geometry.preloadEnvelope.center.x, expectedEnvelope.center.x, "Geometry preload envelope center.x");
  assertClose(geometry.preloadEnvelope.center.y, expectedEnvelope.center.y, "Geometry preload envelope center.y");
  assertClose(geometry.preloadEnvelope.center.z, expectedEnvelope.center.z, "Geometry preload envelope center.z");
  assertClose(geometry.preloadEnvelope.radius, expectedEnvelope.radius, "Geometry preload envelope radius");
}

function assertQueryCounts(geometry: CaptureGeometry): void {
  for (const [name, query] of Object.entries(geometry.queries)) {
    if (query.all !== query.scene + query.foreign) {
      throw new Error(`Geometry ${name} query counts do not reconcile.`);
    }
  }
  if (geometry.queries.loaders.scene !== geometry.sources.length) {
    throw new Error(`Geometry loader count ${geometry.queries.loaders.scene} does not match ${geometry.sources.length} source rows.`);
  }
}

// A terrain renders in the frame when the game has it active and enabled on a visible layer and
// its bounds meet the frustum. The inventory records every terrain; this is the judgement.
function renderedTerrains(geometry: CaptureGeometry): CaptureGeometry["terrains"] {
  return geometry.terrains.filter(terrain => terrain.active && terrain.enabled && terrain.visible && terrain.intersectsFrustum);
}

function sourceMembership(geometry: CaptureGeometry): SourceMembership {
  const sourceIds = new Set<number>();
  for (const source of geometry.sources) {
    if (sourceIds.has(source.instanceId)) throw new Error(`Geometry inventory contains duplicate source ${source.instanceId}.`);
    sourceIds.add(source.instanceId);
    const hasRoot = source.rootId !== null;
    if (source.loaded !== hasRoot || (!source.loading && source.hasHandle !== hasRoot)) {
      throw new Error(`Source ${source.instanceId} has inconsistent root, loaded, or handle state.`);
    }
    if (source.rootActive === null ? hasRoot : !hasRoot) {
      throw new Error(`Source ${source.instanceId} has inconsistent root activity state.`);
    }
  }

  const boundSourceIds = new Set<number>();
  for (const bindings of [geometry.meshes, renderedTerrains(geometry), geometry.otherRenderers]) {
    for (const binding of bindings) {
      if (binding.sourceLoaderId !== null) boundSourceIds.add(binding.sourceLoaderId);
    }
  }
  const candidates = geometry.sources.filter(source => source.coversFrustum || source.intersectsFrustum || boundSourceIds.has(source.instanceId));
  const candidateIds = new Set<number>();
  for (const source of candidates) {
    if (source.assetGuid === null) throw new Error(`Required or excluded source ${source.instanceId} has no asset GUID.`);
    candidateIds.add(source.instanceId);
  }
  const required = candidates.filter(source => source.activeInHierarchy && source.enabled);
  const excluded = candidates.filter(source => !source.activeInHierarchy || !source.enabled);
  const requiredById = new Map(required.map(source => [source.instanceId, source]));
  return { required, excluded, requiredById, candidateIds };
}

function assertVisibleBindings(geometry: CaptureGeometry): void {
  const sources = new Map(geometry.sources.map(source => [source.instanceId, source]));
  const bindings: Array<{ sourceLoaderId: number | null; label: string }> = [];
  for (const mesh of geometry.meshes) bindings.push({ sourceLoaderId: mesh.sourceLoaderId, label: `mesh ${mesh.rendererId}` });
  for (const terrain of renderedTerrains(geometry)) bindings.push({ sourceLoaderId: terrain.sourceLoaderId, label: `terrain ${terrain.instanceId}` });
  for (const renderer of geometry.otherRenderers) bindings.push({ sourceLoaderId: renderer.sourceLoaderId, label: `renderer ${renderer.instanceId}` });
  for (const binding of bindings) {
    if (binding.sourceLoaderId === null) continue;
    const source = sources.get(binding.sourceLoaderId);
    if (source === undefined) throw new Error(`Visible ${binding.label} references unknown source ${binding.sourceLoaderId}.`);
    if (!source.activeInHierarchy || !source.enabled) {
      throw new Error(`Visible ${binding.label} is attached to inactive or disabled source ${binding.sourceLoaderId}.`);
    }
    if (source.assetGuid === null) throw new Error(`Visible ${binding.label} is attached to source ${binding.sourceLoaderId} without an asset GUID.`);
  }
}

function assertScene(geometry: CaptureGeometry, plan: CapturePlan, sceneHandle: number | undefined): number {
  if (geometry.scene.nativeId !== plan.sceneNativeId || geometry.scene.path !== plan.scenePath) {
    throw new Error("Capture geometry observed a different scene.");
  }
  if (sceneHandle !== undefined && geometry.scene.handle !== sceneHandle) {
    throw new Error("Capture geometry observed a different scene instance.");
  }
  return geometry.scene.handle;
}

function sameRequiredMembership(left: Map<number, CaptureGeometry["sources"][number]>, right: Map<number, CaptureGeometry["sources"][number]>): boolean {
  if (left.size !== right.size) return false;
  for (const [id, source] of left) {
    const other = right.get(id);
    if (other === undefined || other.assetGuid !== source.assetGuid) return false;
  }
  return true;
}

function assertMembership(geometry: CaptureGeometry, baseline: SourceMembership | undefined): SourceMembership {
  const current = sourceMembership(geometry);
  if (baseline !== undefined && !sameRequiredMembership(current.requiredById, baseline.requiredById)) {
    throw new Error("Capture geometry changed its required source membership.");
  }
  return current;
}

// An issue blocks readiness only when it means the inventory itself cannot be trusted:
// a loader in an inconsistent state, bounds that could not be read. A missing material or
// terrain data is a defect of the authored scene, which the game renders exactly as it is;
// it is recorded as evidence about the content and must never keep a tile waiting, since
// no number of frames will ever author the material in.
const INVENTORY_INTEGRITY_ISSUE_KINDS: ReadonlySet<string> = new Set(["source-integrity"]);

export function blockingIssues(geometry: CaptureGeometry): CaptureGeometry["issues"] {
  return geometry.issues.filter(issue => INVENTORY_INTEGRITY_ISSUE_KINDS.has(issue.kind));
}

function structuralFingerprint(geometry: CaptureGeometry, membership: SourceMembership): string {
  const sources = geometry.sources.filter(source => membership.candidateIds.has(source.instanceId))
    .sort((left, right) => left.instanceId - right.instanceId)
    .map(source => ({
      instanceId: source.instanceId,
      assetGuid: source.assetGuid,
      hierarchyPath: source.hierarchyPath,
      category: source.category,
      activeSelf: source.activeSelf,
      activeInHierarchy: source.activeInHierarchy,
      enabled: source.enabled,
      loadedOrLoading: source.loadedOrLoading,
      loaded: source.loaded,
      loading: source.loading,
      hasHandle: source.hasHandle,
      automaticLoadPending: source.automaticLoadPending,
      rootId: source.rootId,
      rootActive: source.rootActive,
      loadDistance: source.loadDistance,
    }));
  const meshes = [...geometry.meshes]
    .sort((left, right) => left.rendererId - right.rendererId)
    .map(mesh => ({
      rendererId: mesh.rendererId,
      kind: mesh.kind,
      meshId: mesh.meshId,
      meshName: mesh.meshName,
      vertices: mesh.vertices,
      sourceLoaderId: mesh.sourceLoaderId,
      materialIds: mesh.materialIds,
    }));
  const terrains = [...geometry.terrains]
    .sort((left, right) => left.instanceId - right.instanceId)
    .map(terrain => ({
      instanceId: terrain.instanceId,
      active: terrain.active,
      enabled: terrain.enabled,
      visible: terrain.visible,
      intersectsFrustum: terrain.intersectsFrustum,
      dataId: terrain.dataId,
      dataName: terrain.dataName,
      heightmapResolution: terrain.heightmapResolution,
      sourceLoaderId: terrain.sourceLoaderId,
    }));
  const otherRenderers = [...geometry.otherRenderers]
    .sort((left, right) => left.instanceId - right.instanceId)
    .map(renderer => ({ instanceId: renderer.instanceId, type: renderer.type, sourceLoaderId: renderer.sourceLoaderId }));
  const issues = [...geometry.issues]
    .sort((left, right) => `${left.kind}\u0000${left.sourceId}\u0000${left.detail}`.localeCompare(`${right.kind}\u0000${right.sourceId}\u0000${right.detail}`));
  return JSON.stringify({
    scene: geometry.scene,
    sources,
    meshes,
    terrains,
    otherRenderers,
    issues,
    empty: meshes.length === 0 && renderedTerrains(geometry).length === 0 && otherRenderers.length === 0,
  });
}

function isSourceReady(source: CaptureGeometry["sources"][number]): boolean {
  return source.activeInHierarchy && source.enabled && source.loaded && !source.loading && !source.automaticLoadPending
    && source.loadedOrLoading && source.hasHandle && source.rootId !== null && source.rootActive === true;
}

function streamRowsById(rowsValue: StreamVisit["rows"]): Map<number, StreamVisit["rows"][number]> {
  const rows = new Map<number, StreamVisit["rows"][number]>();
  for (const row of rowsValue) {
    if (rows.has(row.loaderInstanceId)) throw new Error(`Stream visit returned duplicate source ${row.loaderInstanceId}.`);
    rows.set(row.loaderInstanceId, row);
  }
  return rows;
}

function assertStreamRows(
  stream: StreamVisit,
  streamKey: string | undefined,
  sceneHandle: number,
  baseline: SourceMembership,
  initialRows?: Map<number, StreamVisit["rows"][number]>,
): Map<number, StreamVisit["rows"][number]> {
  assertSchema(StreamVisitSchema, stream, "Stream visit response");
  if (streamKey !== undefined && stream.key !== streamKey) throw new Error("Stream visit returned another key.");
  if (stream.sceneHandle !== sceneHandle) throw new Error("Stream visit returned another scene handle.");
  const rows = streamRowsById(stream.rows);
  if (rows.size !== baseline.required.length) throw new Error("Stream visit returned an unexpected source count.");
  for (const source of baseline.required) {
    const row = rows.get(source.instanceId);
    if (row === undefined) throw new Error(`Stream visit omitted required source ${source.instanceId}.`);
    // A required source starts active. Later the game can deactivate it for a moment (ChunkHider shows a held
    // chunk again, build 25653798), and the visit loads it again, so a poll waits for it rather than failing.
    if (row.assetGuid !== source.assetGuid || row.skippedReason !== null || (initialRows === undefined && !row.activeInHierarchy) || !row.enabled) {
      throw new Error(`Stream visit returned inconsistent metadata for source ${source.instanceId}.`);
    }
    if (initialRows !== undefined) {
      const initial = initialRows.get(source.instanceId);
      if (initial === undefined || row.initiallyLoaded !== initial.initiallyLoaded || row.originalHoldUntil !== initial.originalHoldUntil) {
        throw new Error(`Stream visit changed initial state for source ${source.instanceId}.`);
      }
    }
  }
  return rows;
}

function geometryAgreesWithStream(geometry: CaptureGeometry, rows: Map<number, StreamVisit["rows"][number]>, required: CaptureGeometry["sources"]): boolean {
  const sources = new Map(geometry.sources.map(source => [source.instanceId, source]));
  for (const requiredSource of required) {
    const source = sources.get(requiredSource.instanceId);
    const row = rows.get(requiredSource.instanceId);
    if (source === undefined || row === undefined) throw new Error(`Geometry and stream observations lost source ${requiredSource.instanceId}.`);
    if (source.assetGuid !== row.assetGuid || source.rootId !== row.rootInstanceId || source.loaded !== row.loaded || source.loading !== row.loading || source.hasHandle !== row.hasHandle) {
      return false;
    }
  }
  return true;
}

// Rows of a restoration reply: the same sources, by identity. Whether they are active is the
// scene's business, not the visit's.
function restoreRows(stream: StreamVisit, streamKey: string, sceneHandle: number, required: CaptureGeometry["sources"]): Map<number, StreamVisit["rows"][number]> {
  assertSchema(StreamVisitSchema, stream, "Stream restore response");
  if (stream.key !== streamKey) throw new Error("Stream restore returned another key.");
  if (stream.sceneHandle !== sceneHandle) throw new Error("Stream restore returned another scene handle.");
  const rows = streamRowsById(stream.rows);
  if (rows.size !== required.length) throw new Error("Stream restore returned an unexpected source count.");
  for (const source of required) {
    const row = rows.get(source.instanceId);
    if (row === undefined) throw new Error(`Stream restore omitted source ${source.instanceId}.`);
    if (row.assetGuid !== source.assetGuid) throw new Error(`Stream restore returned another asset for source ${source.instanceId}.`);
  }
  return rows;
}

// Restoration is verified against the visit's own footprint: every hold is back to its original
// value, and every source the visit loaded is released. A source that was loaded before the visit
// belongs to the game, which may switch it off or reload it at will; the visit never touched it.
function assertRestoredRows(
  rows: Map<number, StreamVisit["rows"][number]>,
  initialRows: Map<number, StreamVisit["rows"][number]>,
  required: CaptureGeometry["sources"],
): void {
  if (rows.size !== initialRows.size || rows.size !== required.length) throw new Error("Restored stream visit returned an unexpected source count.");
  for (const source of required) {
    const initial = initialRows.get(source.instanceId);
    const restored = rows.get(source.instanceId);
    if (initial === undefined || restored === undefined) throw new Error(`Restored stream visit omitted source ${source.instanceId}.`);
    if (restored.assetGuid !== initial.assetGuid || restored.initiallyLoaded !== initial.initiallyLoaded || restored.originalHoldUntil !== initial.originalHoldUntil) {
      throw new Error(`Restored stream visit changed source metadata for ${source.instanceId}.`);
    }
    if (restored.holdUntil !== restored.originalHoldUntil) throw new Error(`Restored stream visit did not restore the hold for source ${source.instanceId}.`);
    if (!initial.initiallyLoaded && (restored.loaded || restored.loading || restored.hasHandle || restored.rootInstanceId !== null)) {
      throw new Error(`Restored stream visit retained a newly owned root or handle for source ${source.instanceId}.`);
    }
  }
}

function assertCleanupReceipt(receipt: StreamCleanup, streamKey: string, sceneHandle: number, finalRows: Map<number, StreamVisit["rows"][number]>): void {
  assertSchema(StreamCleanupSchema, receipt, "Stream cleanup receipt");
  if (receipt.key !== streamKey || receipt.ownerToken.length === 0 || receipt.sceneHandle !== sceneHandle) {
    throw new Error("Stream cleanup receipt has mismatched ownership or scene metadata.");
  }
  if (receipt.remainingOwnedRoots !== 0 || receipt.errors.length !== 0) throw new Error("Stream cleanup receipt does not confirm cleanup.");
  const rows = streamRowsById(receipt.rows);
  if (rows.size !== finalRows.size) throw new Error("Stream cleanup receipt has an unexpected source count.");
  for (const [id, finalRow] of finalRows) {
    const row = rows.get(id);
    if (row === undefined) throw new Error(`Stream cleanup receipt omitted source ${id}.`);
    if (row.assetGuid !== finalRow.assetGuid || row.initiallyLoaded !== finalRow.initiallyLoaded || row.rootInstanceId !== finalRow.rootInstanceId
      || row.loaded !== finalRow.loaded || row.loading !== finalRow.loading || row.hasHandle !== finalRow.hasHandle
      || row.holdUntil !== finalRow.holdUntil || row.originalHoldUntil !== finalRow.originalHoldUntil) {
      throw new Error(`Stream cleanup receipt disagrees with restored source ${id}.`);
    }
  }
}

function timeoutError(tile: CaptureTile, timeoutMs: number): Error {
  const error = new Error(`Capture tile "${tile.id}" exceeded its ${timeoutMs} ms deadline.`);
  error.name = "CaptureTileDeadlineError";
  return error;
}

// The subject of one readiness: the extent that covers every pending tile of the map.
export type ReadinessSubject = { tile: CaptureTile; frame: CaptureFrame };

export async function withCaptureGeometry<T>(
  runtime: Runtime,
  config: CompendiumConfig,
  run: CaptureWorkspace,
  plan: CapturePlan,
  subject: ReadinessSubject,
  capture: (readiness: CaptureReadiness) => Promise<T>,
): Promise<{ value: T; readiness: CaptureReadiness; artifact: CaptureArtifact }> {
  let timer: NodeJS.Timeout | undefined;
  const tile = subject.tile;
  const timing = runtime.timing;
  const planRunId = run.run.runId;
  try {
    assertSchema(CapturePlanSchema, plan, "Capture plan");
    assertFiniteScalars(plan, "Capture plan");

    const geometry = geometryDirectory(tile, run);
    const streamVisitBundle = await createStreamVisitBundle();
    const cleanupRelative = `${geometry.relative}/stream-cleanup.json`;
    const cleanupPath = resolve(run.directory, cleanupRelative);
    const probeSource = captureGeometrySource;
    const deadlineAt = Date.now() + plan.readiness.timeoutMs;
    const captureFrame = subject.frame;

    const operation = async (): Promise<{ value: T; readiness: CaptureReadiness; artifact: CaptureArtifact }> => {
      await mkdir(geometry.absolute, { recursive: true });
      const cleanupRuntimePath = await toRuntimePath(config, cleanupPath);
      const observedFrames: number[] = [];
      let observationIndex = 0;
      let lastGeometryFrame = -1;
      let sceneHandle: number | undefined;
      let baselineMembership: SourceMembership | undefined;
      // Until the baseline has held for the stable-frame count, a membership change replaces it.
      let settled = false;
      let latestGeometry: CaptureGeometry | undefined;
      let latestInventory: CaptureArtifact | undefined;
      let latestContext: CaptureArtifact | undefined;

      let restoring = false;
      let restorationDeadline = 0;
      const checkDeadline = (): void => {
        runtime.signal.throwIfAborted();
        if (Date.now() >= (restoring ? restorationDeadline : deadlineAt)) {
          const error = timeoutError(tile, plan.readiness.timeoutMs);
          runtime.cancel(error);
          throw runtime.signal.aborted ? runtime.signal.reason : error;
        }
      };

      const registerProbeArtifact = async (relativePath: string, reference: { sha256: string }, context: unknown): Promise<void> => {
        if (!/^[a-f0-9]{64}$/.test(reference.sha256)) throw new Error(`Probe returned an invalid artifact hash for ${relativePath}.`);
        const registering = timing && performance.now();
        const record = await run.registerFile(relativePath);
        if (record.content.sha256 !== reference.sha256) throw new Error(`Artifact changed before registration: ${relativePath}.`);
        if (record.name !== relativePath) throw new Error(`Artifact path changed before registration: ${relativePath}.`);
        const contextPath = `${relativePath.slice(0, -5)}.context.json`;
        const contextWriting = timing && performance.now();
        await Bun.write(resolve(run.directory, contextPath), `${JSON.stringify(context, null, 2)}\n`);
        const contextRegistering = timing && performance.now();
        const contextRecord = await run.registerFile(contextPath);
        timing?.("capture.evidence.register", { planRunId, path: relativePath, bytes: record.content.bytes,
          contextBytes: contextRecord.content.bytes, artifactStoreMs: contextWriting! - registering!,
          contextWriteMs: contextRegistering! - contextWriting!, contextStoreMs: performance.now() - contextRegistering! });
      };

      const trackedRendererIds = new Set<number>();
      const observeGeometry = async (): Promise<CaptureGeometry> => {
        checkDeadline();
        observationIndex += 1;
        const relativePath = `${geometry.relative}/inventory-${String(observationIndex).padStart(4, "0")}.json`;
        const absolutePath = resolve(run.directory, relativePath);
        const probing = timing && performance.now();
        const reply = await runtime.probe(probeSource, absolutePath, {
          prelude: captureVisualsSource,
          parameters: {
            researchCharacter: config.character,
            sceneNativeId: plan.sceneNativeId,
            scenePath: plan.scenePath,
            frame: captureFrame,
            boundaryOverlap: plan.readiness.boundaryOverlap,
            cullingMask: plan.cullingMask,
            trackedRendererIds: [...trackedRendererIds],
          },
          captureContext: true,
        });
        const validating = timing && performance.now();
        assertSchema(CaptureGeometrySchema, reply.value, `Capture geometry observation ${observationIndex}`);
        const value = reply.value as CaptureGeometry;
        assertFiniteScalars(value, `Capture geometry observation ${observationIndex}`);
        assertObservationContext(reply.observationContext, config, plan, value.scene.handle, value.frame, `Capture geometry observation ${observationIndex}`);
        const registration = timing && performance.now();
        await registerProbeArtifact(relativePath, reply.reference, reply.observationContext);
        const shapeValidation = timing && performance.now();
        assertGeometryShape(value, captureFrame, plan);
        assertQueryCounts(value);
        assertVisibleBindings(value);
        sceneHandle = assertScene(value, plan, sceneHandle);
        const membership = assertMembership(value, settled ? baselineMembership : undefined);
        baselineMembership ??= membership;
        for (const mesh of value.meshes) trackedRendererIds.add(mesh.rendererId);
        for (const renderer of value.otherRenderers) trackedRendererIds.add(renderer.instanceId);
        if (value.frame < lastGeometryFrame) throw new Error("Capture geometry frame moved backwards.");
        if (value.frame > lastGeometryFrame) {
          observedFrames.push(value.frame);
          lastGeometryFrame = value.frame;
        }
        latestGeometry = value;
        latestInventory = run.artifacts.get(relativePath)!;
        latestContext = run.artifacts.get(`${relativePath.slice(0, -5)}.context.json`)!;
        timing?.("capture.geometry.observation", { planRunId, observationIndex, frame: value.frame,
          probeMs: validating! - probing!, validationMs: registration! - validating! + performance.now() - shapeValidation!,
          bytes: reply.reference.byteSize, required: membership.required.length, excluded: membership.excluded.length });
        return value;
      };

      const sleepForFrame = async (): Promise<void> => {
        checkDeadline();
        await Bun.sleep(250);
        checkDeadline();
      };

      // The game settles a scene after the player arrives: terrains far from the player switch
      // off over the following frames. The baseline is the first observation whose membership
      // has held for the plan's settle window, so the contract observes a settled scene.
      const settling = timing && performance.now();
      timing?.("capture.settle.start", { planRunId, settleFrames: plan.readiness.settleFrames });
      let firstGeometry = await observeGeometry();
      let baselineFrame = firstGeometry.frame;
      while (firstGeometry.frame - baselineFrame < plan.readiness.settleFrames) {
        await sleepForFrame();
        const next = await observeGeometry();
        const membership = sourceMembership(next);
        if (!sameRequiredMembership(membership.requiredById, baselineMembership!.requiredById)) {
          baselineMembership = membership;
          baselineFrame = next.frame;
          observedFrames.length = 0;
          observedFrames.push(next.frame);
          timing?.("capture.settle.membership-reset", { planRunId, frame: next.frame,
            required: baselineMembership.required.length, excluded: baselineMembership.excluded.length });
        }
        firstGeometry = next;
      }
      settled = true;
      timing?.("capture.settle.end", { planRunId, frame: firstGeometry.frame, baselineFrame,
        elapsedMs: performance.now() - settling! });
      const initialRequired = baselineMembership!.required;
      let streamKey: string | undefined;
      let streamAcquisitionAttempted = false;
      let operationFailure: unknown;
      let streamStartRows: Map<number, StreamVisit["rows"][number]> | undefined;
      let streamRows: Map<number, StreamVisit["rows"][number]> | undefined;
      let streamPollIndex = 0;
      let streamRestoreIndex = 0;

      const registerStream = async (relativePath: string, absolutePath: string, action: "start" | "poll" | "restore", key?: string): Promise<StreamVisit> => {
        checkDeadline();
        if (action === "start") streamAcquisitionAttempted = true;
        const probing = timing && performance.now();
        const reply = await runtime.runProbe(streamVisitBundle, absolutePath, {
          parameters: action === "start"
            ? {
                action,
                researchCharacter: config.character,
                sceneHandle: sceneHandle!,
                loaderInstanceIds: initialRequired.map(source => source.instanceId),
                holdSeconds: Math.ceil(plan.readiness.timeoutMs / 1000) + 5,
                cleanupPath: cleanupRuntimePath,
              }
            : { action, researchCharacter: config.character, sceneHandle: sceneHandle!, key },
          captureContext: true,
        });
        const validating = timing && performance.now();
        // Restoration needs the key even when a later check of this reply fails.
        if (action === "start") streamKey = reply.value.key;
        const value = reply.value;
        assertObservationContext(reply.observationContext, config, plan, sceneHandle, value.frame, `Stream visit ${action} response`);
        const registering = timing && performance.now();
        await registerProbeArtifact(relativePath, reply.reference, reply.observationContext);
        const registered = timing && performance.now();
        if (timing) {
          let loaded = 0, loading = 0, queued = 0;
          let lastIncompleteGuid: string | null = null;
          for (const row of value.rows) {
            if (row.skippedReason !== null) continue;
            if (row.loaded) loaded += 1;
            if (row.loading) loading += 1;
            if (action !== "restore" && !row.initiallyLoaded && !row.loaded && !row.loading && !row.hasHandle) queued += 1;
            if (!row.activeInHierarchy || !row.loaded || row.loading || !row.hasHandle || row.rootInstanceId === null) lastIncompleteGuid = row.assetGuid;
          }
          timing("capture.stream.reply", { planRunId, action, frame: value.frame, phase: value.phase,
            bytes: reply.reference.byteSize, loaded, loading, queued, lastIncompleteGuid,
            probeMs: validating! - probing!, validationMs: registering! - validating!,
            registrationMs: registered! - registering! });
        }
        return value;
      };

      const restoreStream = async (): Promise<void> => {
        if (streamKey === undefined) {
          if (streamAcquisitionAttempted) await runtime.close();
          return;
        }
        restoring = true;
        restorationDeadline = Date.now() + plan.readiness.timeoutMs;
        if (runtime.signal.aborted) {
          await runtime.close();
          return;
        }
        while (true) {
          checkDeadline();
          streamRestoreIndex += 1;
          const restoreRelative = `${geometry.relative}/stream-restore-${String(streamRestoreIndex).padStart(4, "0")}.json`;
          const restored = await registerStream(restoreRelative, resolve(run.directory, restoreRelative), "restore", streamKey);
          streamRows = restoreRows(restored, streamKey, sceneHandle!, baselineMembership!.required);
          if (restored.phase === "restored") break;
          await sleepForFrame();
        }
        if (streamStartRows === undefined) throw new Error("Stream acquisition did not retain its initial state; cleanup cannot authorize reuse.");
        assertRestoredRows(streamRows!, streamStartRows, baselineMembership!.required);
        let cleanupValue: unknown;
        while (true) {
          checkDeadline();
          try {
            cleanupValue = JSON.parse(await readFile(cleanupPath, "utf8"));
            break;
          } catch (error) {
            if (error !== null && typeof error === "object" && "code" in error && error.code === "ENOENT") {
              await Bun.sleep(25);
              continue;
            }
            throw error;
          }
        }
        assertSchema(StreamCleanupSchema, cleanupValue, "Stream cleanup receipt");
        if ((cleanupValue as StreamCleanup).ownerToken !== runtime.ownerToken) throw new Error("Stream cleanup receipt belongs to another runtime owner.");
        assertCleanupReceipt(cleanupValue as StreamCleanup, streamKey, sceneHandle!, streamRows!);
        await run.registerFile(cleanupRelative);
      };

      try {
      // The stream visit loads and holds every required source for as long as this readiness
      // lives, which spans the whole batch the caller renders under it.
      if (initialRequired.length > 0) {
        const gating = timing && performance.now();
        timing?.("capture.pre-stream.start", { planRunId, frame: firstGeometry.frame, required: initialRequired.length });
        let preStreamGeometry = firstGeometry;
        while (true) {
          const membership = baselineMembership!;
          let blockedSourceId: number | undefined;
          let reason = "scene";
          const readyToStart = preStreamGeometry.scene.ready && membership.required.every(source => {
            const current = preStreamGeometry.sources.find(candidate => candidate.instanceId === source.instanceId);
            const ready = current !== undefined && !current.loading && !current.automaticLoadPending && current.loaded === (current.rootId !== null) && current.hasHandle === (current.rootId !== null);
            if (timing && !ready) {
              blockedSourceId = source.instanceId;
              reason = !current ? "source-missing" : current.loading ? "source-loading"
                : current.automaticLoadPending ? "automatic-load-pending" : "source-root-handle-mismatch";
            }
            return ready;
          });
          if (readyToStart) break;
          timing?.("capture.pre-stream.pending", { planRunId, frame: preStreamGeometry.frame, reason, blockedSourceId });
          await sleepForFrame();
          preStreamGeometry = await observeGeometry();
        }
        timing?.("capture.pre-stream.end", { planRunId, frame: preStreamGeometry.frame, elapsedMs: performance.now() - gating! });
        const startRelative = `${geometry.relative}/stream-start.json`;
        const start = await registerStream(startRelative, resolve(run.directory, startRelative), "start");
        if (start.phase === "restored") throw new Error("Stream visit restored itself before capture readiness.");
        streamKey = start.key;
        const validatingStart = timing && performance.now();
        streamStartRows = assertStreamRows(start, streamKey, sceneHandle!, baselineMembership!);
        for (const source of baselineMembership!.required) {
          const row = streamStartRows.get(source.instanceId)!;
          const current = preStreamGeometry.sources.find(candidate => candidate.instanceId === source.instanceId)!;
          if (row.initiallyLoaded !== current.loaded || (row.initiallyLoaded && row.rootInstanceId !== current.rootId)) {
            throw new Error(`Stream visit start changed source ${source.instanceId} before it could be owned.`);
          }
        }
        timing?.("capture.stream.validate", { planRunId, action: "start", frame: start.frame, elapsedMs: performance.now() - validatingStart! });
      }

      const stabilizing = timing && performance.now();
      timing?.("capture.stable.start", { planRunId, stableFrames: plan.readiness.stableFrames });
      let stableFingerprint: string | undefined;
      let stableCount = 0;
      let stableGeometry: CaptureGeometry | undefined;
      if (streamKey === undefined) {
        stableFingerprint = structuralFingerprint(firstGeometry, baselineMembership!);
        stableCount = 1;
        stableGeometry = firstGeometry;
      }

      while (true) {
        checkDeadline();
        if (streamKey !== undefined) {
          streamPollIndex += 1;
          const pollRelative = `${geometry.relative}/stream-poll-${String(streamPollIndex).padStart(4, "0")}.json`;
          const poll = await registerStream(pollRelative, resolve(run.directory, pollRelative), "poll", streamKey);
          const validatingPoll = timing && performance.now();
          streamRows = assertStreamRows(poll, streamKey, sceneHandle!, baselineMembership!, streamStartRows);
          timing?.("capture.stream.validate", { planRunId, action: "poll", frame: poll.frame, elapsedMs: performance.now() - validatingPoll! });
          if (poll.phase === "restored") throw new Error("Stream visit restored before capture readiness completed.");
        }
        const current = await observeGeometry();
        const streamAgrees = streamRows === undefined || geometryAgreesWithStream(current, streamRows, baselineMembership!.required);
        let stableReset = false;
        if (current.frame > (stableGeometry?.frame ?? -1)) {
          const fingerprint = structuralFingerprint(current, baselineMembership!);
          if (fingerprint === stableFingerprint) stableCount += 1;
          else {
            stableReset = timing !== undefined && stableFingerprint !== undefined;
            stableFingerprint = fingerprint;
            stableCount = 1;
          }
          stableGeometry = current;
        }
        const sourceReady = baselineMembership!.required.every(source => {
          const currentSource = current.sources.find(candidate => candidate.instanceId === source.instanceId);
          return currentSource !== undefined && isSourceReady(currentSource);
        });
        const streamReady = streamKey === undefined || (streamRows !== undefined && [...streamRows.values()].every(row => row.activeInHierarchy && row.loaded && !row.loading && row.hasHandle && row.rootInstanceId !== null));
        const stableScene = stableCount >= plan.readiness.stableFrames && current.scene.ready;
        const inventoryTrustworthy = stableScene && blockingIssues(current).length === 0;
        const ready = inventoryTrustworthy && sourceReady && streamReady && streamAgrees;
        if (timing) {
          const reason = ready ? null
            : stableCount < plan.readiness.stableFrames ? "stable-count"
            : !current.scene.ready ? "scene"
            : !inventoryTrustworthy ? "inventory-integrity"
            : !sourceReady ? "source-state"
            : !streamReady ? "stream-state"
            : "stream-geometry-mismatch";
          timing("capture.stable.observation", { planRunId, frame: current.frame, stableCount, stableReset, reason, sourceReady, streamReady, streamAgrees });
        }
        if (ready) {
          timing?.("capture.stable.end", { planRunId, frame: current.frame, elapsedMs: performance.now() - stabilizing! });
          latestGeometry = current;
          break;
        }
        await sleepForFrame();
      }

      if (latestGeometry === undefined || baselineMembership === undefined || stableGeometry === undefined || stableCount < plan.readiness.stableFrames) {
        throw new Error(`Capture geometry for tile "${tile.id}" did not become ready.`);
      }
      if (!latestGeometry.scene.ready || blockingIssues(latestGeometry).length !== 0) {
        throw new Error(`Capture geometry for tile "${tile.id}" did not become ready.`);
      }
      const finalSourceReady = baselineMembership.required.every(source => {
        const current = latestGeometry!.sources.find(candidate => candidate.instanceId === source.instanceId);
        return current !== undefined && isSourceReady(current);
      });
      if (!finalSourceReady) throw new Error(`Capture geometry for tile "${tile.id}" has an unready required source.`);
      if (streamKey !== undefined && streamRows === undefined) throw new Error("Capture readiness completed without a stream response.");

      const empty = latestGeometry.meshes.length === 0 && renderedTerrains(latestGeometry).length === 0 && latestGeometry.otherRenderers.length === 0;
      const readiness: CaptureReadiness = {
        schemaVersion: "compendium.capture-readiness.v6",
        tileId: tile.id,
        ownerToken: runtime.ownerToken,
        sceneNativeId: plan.sceneNativeId,
        sceneHandle: sceneHandle!,
        inventory: latestInventory!.content,
        context: latestContext!.content,
        observedFrames: observedFrames.slice(-plan.readiness.stableFrames),
        stableFrames: plan.readiness.stableFrames,
        settleFrames: plan.readiness.settleFrames,
        requiredSources: baselineMembership.required.length,
        excludedSources: baselineMembership.excluded.length,
        empty,
        captureFrame,
        streamKey: streamKey ?? null,
      };
      assertSchema(CaptureReadinessSchema, readiness, "Capture readiness evidence");
      const readinessRelative = `${geometry.relative}/readiness.json`;
      const readinessPath = resolve(run.directory, readinessRelative);
      const readinessWriting = timing && performance.now();
      await Bun.write(readinessPath, `${JSON.stringify(readiness, null, 2)}\n`);
      await run.registerFile(readinessRelative, { references: objectReferences([readiness.inventory, readiness.context]) });
      timing?.("capture.readiness.register", { planRunId, elapsedMs: performance.now() - readinessWriting!,
        bytes: run.artifacts.get(readinessRelative)!.content.bytes });
      checkDeadline();

      const value = await capture(readiness);
      checkDeadline();
      runtime.signal.throwIfAborted();
      return { value, readiness, artifact: run.artifacts.get(readinessRelative)! };
      } catch (error) {
        operationFailure = error;
        throw error;
      } finally {
        clearTimeout(timer);
        const restoringStarted = timing && performance.now();
        timing?.("capture.stream.restore.start", { planRunId, acquired: streamKey !== undefined, attempted: streamAcquisitionAttempted });
        try {
          await restoreStream();
          timing?.("capture.stream.restore.end", { planRunId, elapsedMs: performance.now() - restoringStarted!, polls: streamRestoreIndex });
        }
        catch (cleanupError) {
          if (operationFailure !== undefined) throw new AggregateError([operationFailure, cleanupError], "Capture readiness and stream cleanup failed.");
          throw cleanupError;
        } finally {
          if (await Bun.file(cleanupPath).exists() && !run.artifacts.has(cleanupRelative)) await run.registerFile(cleanupRelative);
        }
      }
    };

    timer = setTimeout(() => runtime.cancel(timeoutError(tile, plan.readiness.timeoutMs)), plan.readiness.timeoutMs);
    const result = await operation();
    runtime.signal.throwIfAborted();
    return result;
  } catch (error) {
    const reason = runtime.signal.aborted ? runtime.signal.reason : error;
    if (!runtime.signal.aborted) runtime.cancel(reason);
    throw runtime.signal.aborted ? runtime.signal.reason : reason;
  } finally {
    clearTimeout(timer);
  }
}
