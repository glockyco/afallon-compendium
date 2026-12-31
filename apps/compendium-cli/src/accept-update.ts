import { createHash, randomUUID } from "node:crypto";
import { mkdir, open, readFile, realpath, rename, rm } from "node:fs/promises";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { Assert } from "typebox/value";
import { ArtifactStore, createArtifactLease, resolveArtifactRun, type ActiveArtifactLease, type RetentionRoot } from "@afallon/artifacts";
import { AcceptedBuildDescriptorSchema, AcceptedBuildDescriptorV2Schema, ComparisonSourcesSchema, canonicalJson, validateUpdateReport, type AcceptedBuildDescriptor, type AcceptedBuildDescriptorV2, type ArtifactRunManifest, type ComparisonInput, type ContentIdentity, type UpdateReport } from "@afallon/contracts";
import { PublicationPlanSchema, StaticResourceReferenceSchema, StaticRootManifestSchema, StaticUpdateSchema, assertUpdateResourceIdentity, staticResourceEdges, staticResourceSchema, type PublicationPlan, type StaticResource, type StaticRootManifest } from "@afallon/contracts/public";
import { COMPARISON_INPUTS_ARTIFACT, comparisonPatchNotes, comparisonSourcesForPlan, materializePublication, publishedUpdates, publicationRelease, verifyComparisonInput, type PublicationCandidateAsset, type PublicationCandidateResource } from "@afallon/publication";
export interface DeploymentMetadata {
  schemaVersion: "afallon.deployment.v2";
  publicationId: string;
  buildId: string;
  catalogId: string;
  mode: "preview" | "release";
  coverageComplete: boolean;
  selectionSha256: string;
  publicationSha256: string;
}

export interface AcceptUpdateOptions {
  storeRoot: string;
  reportPath: string;
  publicationRoot?: string;
  repositoryRoot?: string;
  siteDirectory?: string;
  expectedDescriptorSha256?: string | null;
  expectedChangesPath?: string;
  stage: (publicationRoot: string, siteDirectory: string, baselineRoot: string, parity: "strict" | "verified-update", expectedChangesPath?: string) => Promise<DeploymentMetadata>;
}

async function optionalBytes(path: string): Promise<Buffer | null> {
  try { return await readFile(path); }
  catch (error) { if (error && typeof error === "object" && "code" in error && error.code === "ENOENT") return null; throw error; }
}

function identity(bytes: Uint8Array): ContentIdentity { return { sha256: createHash("sha256").update(bytes).digest("hex"), bytes: bytes.byteLength }; }

async function describeRollback(publicationRoot: string, selectionBytes: Buffer | null, acceptedDescriptor: ContentIdentity | null, prior: AcceptedBuildDescriptor | null): Promise<{ directory: string; descriptor: NonNullable<AcceptedBuildDescriptor["rollback"]> } | null> {
  if (!selectionBytes) {
    if (prior) throw new Error("Accepted-build descriptor exists without a selected publication.");
    return null;
  }
  const parsed: unknown = JSON.parse(selectionBytes.toString("utf8"));
  if (!parsed || typeof parsed !== "object" || !("root" in parsed) || !("directory" in parsed) || typeof parsed.directory !== "string") throw new Error("Selected publication is invalid.");
  Assert(StaticResourceReferenceSchema, parsed.root);
  // The rollback target was published by an earlier release, so its root can use an older schema. Rollback needs
  // only its identity and build, so it reads the root by shape instead of by today's root schema.
  if (!/^compendium\.static-root\.v\d+$/.test(parsed.root.schemaId)) throw new Error("Selected publication has an unsupported root schema.");
  const directory = await realpath(resolve(publicationRoot, parsed.directory));
  const boundary = relative(publicationRoot, directory);
  if (boundary === "" || boundary === ".." || boundary.startsWith(`..${sep}`) || isAbsolute(boundary)) throw new Error("Selected publication directory escapes the publication root.");
  const rootBytes = await readFile(join(directory, "publication.json")), rootIdentity = identity(rootBytes);
  if (rootIdentity.sha256 !== parsed.root.sha256 || rootIdentity.bytes !== parsed.root.bytes) throw new Error("Selected publication root identity does not match its file.");
  const rootValue: unknown = JSON.parse(rootBytes.toString("utf8"));
  if (!rootValue || typeof rootValue !== "object" || !("buildId" in rootValue) || typeof rootValue.buildId !== "string") throw new Error("Selected publication root has no build.");
  const selectionIdentity = identity(selectionBytes);
  if (prior && (prior.buildId !== rootValue.buildId || prior.publication.root.sha256 !== rootIdentity.sha256 || prior.publication.root.bytes !== rootIdentity.bytes || prior.stage.selectionSha256 !== selectionIdentity.sha256 || prior.stage.publicationSha256 !== rootIdentity.sha256)) {
    throw new Error("Accepted-build descriptor does not match the selected publication.");
  }
  return { directory, descriptor: { selection: selectionIdentity, ...(acceptedDescriptor ? { acceptedDescriptor } : {}), buildId: rootValue.buildId, publicationId: rootIdentity.sha256 } };
}

async function replace(path: string, bytes: Uint8Array): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  const temporary = `${path}.${randomUUID()}.tmp`;
  try {
    const file = await open(temporary, "wx", 0o644);
    try { await file.writeFile(bytes); await file.sync(); } finally { await file.close(); }
    await rename(temporary, path);
  } finally { await rm(temporary, { force: true }); }
}

async function materializeCandidate(store: ArtifactStore, publicationRoot: string, root: StaticRootManifest, output: ArtifactRunManifest["outputs"][number]) {
  const declaredObjects = new Map<string, ContentIdentity>();
  for (const reference of output.references) if (reference.kind === "object") declaredObjects.set(reference.content.sha256, reference.content);
  const resources: PublicationCandidateResource[] = [], assets: PublicationCandidateAsset[] = [];
  const seen = new Map<string, string>();
  const pending = staticResourceEdges(root);
  for (let index = 0; index < pending.length; index++) {
    const reference = pending[index]!;
    const object = declaredObjects.get(reference.sha256);
    if (!object || object.bytes !== reference.bytes) throw new Error(`Publish run does not reference ${reference.path}.`);
    const seenSchema = seen.get(reference.path);
    if (seenSchema !== undefined) {
      if (seenSchema !== reference.schemaId) throw new Error(`Conflicting schemas for ${reference.path}.`);
      continue;
    }
    seen.set(reference.path, reference.schemaId);
    if (reference.schemaId === "image/webp") {
      assets.push({ path: reference.path, identity: object });
    } else {
      const value: unknown = JSON.parse(await readFile(store.objectPath(object.sha256), "utf8"));
      Assert(staticResourceSchema(reference.schemaId), value);
      resources.push({ reference, identity: object });
      for (const edge of staticResourceEdges(value as StaticResource)) pending.push(edge);
    }
  }
  const reference = { path: `resources/${output.content.sha256}.json`, ...output.content, schemaId: root.schemaVersion };
  return materializePublication(store, publicationRoot, { reference, identity: output.content }, resources, assets, { accepted: true, complete: root.complete });
}

/** Every store identity that an update report cites. Acceptance verifies them, and clean retains them. */
export function reportEvidence(report: UpdateReport): ContentIdentity[] {
  const pointers = [report.artifacts.updateReceipt, report.artifacts.releaseNotes, report.artifacts.schemaSnapshot, report.artifacts.buildComparison, ...report.artifacts.scans, ...report.artifacts.reviewedInputs, report.artifacts.catalog, report.artifacts.publication, ...report.checks.flatMap(check => check.evidence), ...report.risks.flatMap(risk => risk.evidence)];
  const identities = pointers.map((pointer) => pointer.content);
  if (report.schemaVersion === "compendium.update-report.v3") {
    const { current, previous, resource } = report.readerComparison;
    for (const input of [current, previous]) {
      const { sha256, bytes } = input.publication.root;
      identities.push(input.catalog.manifest, input.catalog.object, input.publication.manifest, { sha256, bytes });
    }
    identities.push(resource);
  }
  return [...new Map(identities.map((content) => [`${content.sha256}:${content.bytes}`, content])).values()];
}

export async function acceptUpdate(options: AcceptUpdateOptions): Promise<AcceptedBuildDescriptorV2> {
  const store = new ArtifactStore(resolve(options.storeRoot));
  const reportBytes = new Uint8Array(await readFile(resolve(options.reportPath)));
  const report = validateUpdateReport(JSON.parse(new TextDecoder().decode(reportBytes)));
  // The lease verifies the cited evidence and protects it until the descriptor that names it is durable.
  const lease = await createArtifactLease(store, { runId: randomUUID(), buildId: report.current.buildId, operation: "accept-update", objects: reportEvidence(report), manifests: [report.artifacts.publication.content, report.artifacts.catalog.content] });
  try { return await accept(options, store, report, reportBytes, lease); }
  finally { await lease.release(); }
}

/** Requires that the publication shows the comparisons of the publication it replaces, unchanged. */
async function verifyPublishedUpdates(store: ArtifactStore, plan: PublicationPlan, root: StaticRootManifest, priorDirectory: string | undefined): Promise<void> {
  if (!priorDirectory) throw new Error("Published comparisons need the publication that shows them.");
  const priorRoot: unknown = JSON.parse(await readFile(join(priorDirectory, "publication.json"), "utf8"));
  Assert(StaticRootManifestSchema, priorRoot);
  const shown = (priorRoot.updates ?? []).map(({ resource }) => resource.sha256).sort(), planned = plan.publishedUpdates!.map(({ sha256 }) => sha256).sort();
  if (canonicalJson(shown) !== canonicalJson(planned)) throw new Error("The plan does not carry over exactly the comparisons of the accepted publication.");
  for (const update of await publishedUpdates(store, plan)) {
    const entry = root.updates?.find((row) => row.current.buildId === update.current.buildId);
    if (!entry) throw new Error(`The publication lacks the comparison for build ${update.current.buildId}.`);
    const value: unknown = JSON.parse((await store.readVerified(entry.resource)).toString());
    Assert(StaticUpdateSchema, value);
    assertUpdateResourceIdentity(root, entry, value);
    if (canonicalJson(value) !== canonicalJson({ ...update, buildId: root.buildId, catalogId: root.catalogId })) throw new Error(`The comparison for build ${update.current.buildId} changed.`);
  }
}

async function verifyReaderComparison(store: ArtifactStore, report: UpdateReport, plan: PublicationPlan, prior: AcceptedBuildDescriptor | null,
  priorDirectory: string | undefined, baselineBuildId: string | undefined, root: StaticRootManifest, run: ArtifactRunManifest, published: ComparisonInput["publication"], notes: unknown): Promise<void> {
  const entries = root.updates ?? [];
  const currentEntry = entries.find((entry) => entry.current.buildId === root.buildId);
  const newBuild = baselineBuildId !== undefined && baselineBuildId !== root.buildId;
  if (plan.publishedUpdates) await verifyPublishedUpdates(store, plan, root, priorDirectory);
  const carried = new Set((await publishedUpdates(store, plan)).map((update) => update.current.buildId));
  if ((newBuild || (currentEntry && !carried.has(root.buildId))) && report.schemaVersion !== "compendium.update-report.v3") throw new Error("Acceptance requires a report with a reader comparison for the current build.");
  const expected = await comparisonSourcesForPlan(store, plan, prior);
  const compared = entries.filter((entry) => !carried.has(entry.current.buildId));
  if (compared.length !== expected.length) throw new Error("Accepted publication does not contain its required reader comparisons.");
  if (!expected.length && report.schemaVersion === "compendium.update-report.v2") return;
  const inputOutput = run.outputs.find((output) => output.name === COMPARISON_INPUTS_ARTIFACT);
  if (!inputOutput) throw new Error("Accepted publication has no sealed reader comparison inputs.");
  const inputs: unknown = JSON.parse((await store.readVerified(inputOutput.content)).toString());
  Assert(ComparisonSourcesSchema, inputs);
  if (canonicalJson(inputs) !== canonicalJson(expected)) throw new Error("Published comparison inputs do not match the previous accepted release.");
  for (const entry of compared) {
    const source = expected.find((row) => row.current.buildId === entry.current.buildId);
    if (!source) throw new Error("Publication contains an update from outside the accepted archive.");
    const value: unknown = JSON.parse((await store.readVerified(entry.resource)).toString());
    Assert(StaticUpdateSchema, value);
    assertUpdateResourceIdentity(root, entry, value);
    if (value.current.catalogId !== source.current.catalog.catalogId || value.previous.buildId !== source.previous.buildId ||
      value.previous.catalogId !== source.previous.catalog.catalogId || canonicalJson(value.releaseNotes) !== canonicalJson(source.releaseNotes)) {
      throw new Error("Published comparison identities do not match their sealed inputs.");
    }
  }
  if (report.schemaVersion === "compendium.update-report.v3") {
    const source = expected.find((row) => row.current.buildId === root.buildId);
    if (!source || !currentEntry) throw new Error("Accepted publication has no current reader comparison.");
    const { sha256, bytes } = currentEntry.resource;
    const current: ComparisonInput = { ...source.current, publication: source.current.publication ?? published };
    const binding = { current, previous: source.previous, resource: { sha256, bytes } };
    if (canonicalJson(binding) !== canonicalJson(report.readerComparison)) throw new Error("Update report does not match the published reader comparison and its inputs.");
    if (report.previous.buildId !== (newBuild ? source.previous.buildId : root.buildId)) throw new Error("Update report installation baseline does not match the selected game build.");
    await Promise.all([verifyComparisonInput(store, current), verifyComparisonInput(store, source.previous)]);
    const patchNotes = comparisonPatchNotes(root.release.version, notes);
    if (canonicalJson(patchNotes) !== canonicalJson(root.release.patchNotes)) throw new Error("Reader comparison notes do not match the registered release.");
  }
}

async function accept(options: AcceptUpdateOptions, store: ArtifactStore, report: UpdateReport, reportBytes: Uint8Array, lease: ActiveArtifactLease): Promise<AcceptedBuildDescriptorV2> {
  const publicationRun = await resolveArtifactRun(store, report.artifacts.publication.content, { buildId: report.current.buildId, operation: "publish" });
  const publicationOutput = publicationRun.outputs.find(output => output.name === "publication.json" && output.schemaId === "compendium.static-root.v9");
  if (!publicationOutput) throw new Error("Accepted update report does not reference a successful static publication run.");
  const rootValue: unknown = JSON.parse(await readFile(store.objectPath(publicationOutput.content.sha256), "utf8"));
  Assert(StaticRootManifestSchema, rootValue);
  if (rootValue.buildId !== report.current.buildId) throw new Error("Accepted publication build does not match the update report.");
  const plan: unknown = publicationRun.input.settings.plan;
  Assert(PublicationPlanSchema, plan);
  if (rootValue.buildId !== plan.buildId || rootValue.catalogId !== plan.catalog.catalogId) throw new Error("Accepted publication has no matching sealed catalog identity.");
  if (report.artifacts.catalog.content.sha256 !== plan.catalog.manifest.sha256 || report.artifacts.catalog.content.bytes !== plan.catalog.manifest.bytes) throw new Error("Update report catalog does not match the published catalog.");
  // The publication names the release of the update report and links the release notes that the update reviewed.
  if (rootValue.release.version !== report.releaseVersion) throw new Error(`Accepted publication release ${rootValue.release.version} does not match update report release ${report.releaseVersion}.`);
  const releaseNotesRun = await resolveArtifactRun(store, report.artifacts.releaseNotes.content, { buildId: report.current.buildId, operation: "register" });
  const releaseNotes = releaseNotesRun.outputs.find(output => output.name === "input");
  if (!releaseNotes || releaseNotes.content.sha256 !== plan.release.releaseNotes.sha256 || releaseNotes.content.bytes !== plan.release.releaseNotes.bytes) throw new Error("Accepted publication release notes do not match the update report release notes.");
  // Readers see the release of the root, so it must be the release that the plan and those release notes give.
  await store.verify(releaseNotes.content);
  const news: unknown = JSON.parse(await readFile(store.objectPath(releaseNotes.content.sha256), "utf8"));
  const expectedRelease = publicationRelease(plan.release, news);
  if (canonicalJson(rootValue.release) !== canonicalJson(expectedRelease)) throw new Error("Accepted publication release does not match its plan and release notes.");
  const acceptedAt = new Date().toISOString();
  if (rootValue.release.dataDate > acceptedAt.slice(0, 10)) throw new Error(`Accepted publication data date ${rootValue.release.dataDate} is after the acceptance date.`);

  const repositoryRoot = resolve(options.repositoryRoot ?? join(import.meta.dir, "../../.."));
  const siteDirectory = resolve(options.siteDirectory ?? join(repositoryRoot, "apps/site"));
  const descriptorPath = join(store.root, "accepted-build.json"), stageRoot = join(siteDirectory, ".stage", "production");
  const previousDescriptorBytes = await optionalBytes(descriptorPath);
  const previousDescriptorIdentity = previousDescriptorBytes ? identity(previousDescriptorBytes) : null;
  if (options.expectedDescriptorSha256 !== undefined && options.expectedDescriptorSha256 !== (previousDescriptorIdentity?.sha256 ?? null)) throw new Error("Accepted-build compare-and-swap failed.");
  const priorValue: unknown = previousDescriptorBytes ? JSON.parse(previousDescriptorBytes.toString("utf8")) : null;
  if (priorValue !== null) Assert(AcceptedBuildDescriptorSchema, priorValue);
  const recordedRoot = priorValue?.schemaVersion === "compendium.accepted-build.v2" ? resolve(repositoryRoot, priorValue.publicationRoot) : undefined;
  const suppliedRoot = options.publicationRoot === undefined ? undefined : resolve(repositoryRoot, options.publicationRoot);
  if (recordedRoot && suppliedRoot && recordedRoot !== suppliedRoot) throw new Error("--publication-root does not match the accepted-build descriptor.");
  const rootPath = recordedRoot ?? suppliedRoot;
  if (!rootPath) throw new Error("accept-update requires --publication-root when the prior descriptor does not record one.");
  const selectionPath = join(rootPath, "selected.json");
  const previousSelection = await optionalBytes(selectionPath);
  const rollback = await describeRollback(previousSelection ? await realpath(rootPath) : rootPath, previousSelection, previousDescriptorIdentity, priorValue);
  const candidateRoot = { path: `resources/${publicationOutput.content.sha256}.json`, ...publicationOutput.content, schemaId: rootValue.schemaVersion };
  await verifyReaderComparison(store, report, plan, priorValue, rollback?.directory, rollback?.descriptor.buildId, rootValue, publicationRun,
    { manifest: report.artifacts.publication.content, root: candidateRoot }, news);
  let expectedChanges: ContentIdentity | undefined;
  if (options.expectedChangesPath !== undefined) {
    const { sha256, bytes } = await store.putBytes(await readFile(options.expectedChangesPath), lease);
    expectedChanges = { sha256, bytes };
  }
  const selection = await materializeCandidate(store, rootPath, rootValue, publicationOutput);
  const selectionBytes = new TextEncoder().encode(`${canonicalJson(selection)}\n`), selectionIdentity = identity(selectionBytes);
  const stageBackup = `${stageRoot}.rollback-${randomUUID()}`;
  let backedUp = false, selectionChanged = false, stageStarted = false, descriptorChanged = false;
  try {
    try { await rename(stageRoot, stageBackup); backedUp = true; }
    catch (error) { if (!(error && typeof error === "object" && "code" in error && error.code === "ENOENT")) throw error; }
    await replace(selectionPath, selectionBytes);
    selectionChanged = true;
    stageStarted = true;
    const metadata = await options.stage(rootPath, siteDirectory, rollback?.directory ?? join(rootPath, selection.directory), rollback ? "verified-update" : "strict",
      expectedChanges === undefined ? undefined : store.objectPath(expectedChanges.sha256));
    if (metadata.buildId !== report.current.buildId || metadata.catalogId !== plan.catalog.catalogId || metadata.publicationId !== publicationOutput.content.sha256 || metadata.selectionSha256 !== selectionIdentity.sha256 || metadata.publicationSha256 !== publicationOutput.content.sha256 || metadata.coverageComplete !== rootValue.complete || metadata.mode !== rootValue.mode) {
      throw new Error("Staged production metadata does not match the accepted candidate.");
    }
    const storedReport = await store.putBytes(reportBytes, lease);
    const reportIdentity: ContentIdentity = { sha256: storedReport.sha256, bytes: storedReport.bytes };
    if (previousSelection) await store.putBytes(previousSelection, lease);
    if (previousDescriptorBytes) await store.putBytes(previousDescriptorBytes, lease);
    const descriptor: AcceptedBuildDescriptorV2 = {
      schemaVersion: "compendium.accepted-build.v2", acceptedAt, releaseVersion: report.releaseVersion, buildId: report.current.buildId,
      publicationRoot: relative(repositoryRoot, rootPath) || ".",
      report: reportIdentity,
      catalog: { catalogId: plan.catalog.catalogId, manifest: plan.catalog.manifest, object: plan.catalog.object },
      publication: { manifest: report.artifacts.publication.content, root: selection.root }, stage: metadata,
      rollback: rollback?.descriptor ?? null,
      ...(expectedChanges === undefined ? {} : { expectedChanges }),
    };
    Assert(AcceptedBuildDescriptorV2Schema, descriptor);
    await replace(descriptorPath, new TextEncoder().encode(`${canonicalJson(descriptor)}\n`));
    descriptorChanged = true;
    if (backedUp) await rm(stageBackup, { recursive: true, force: true }).catch(() => undefined);
    return descriptor;
  } catch (error) {
    if (descriptorChanged) {
      if (previousDescriptorBytes) await replace(descriptorPath, previousDescriptorBytes);
      else await rm(descriptorPath, { force: true });
    }
    if (stageStarted) await rm(stageRoot, { recursive: true, force: true });
    if (backedUp) await rename(stageBackup, stageRoot);
    if (selectionChanged) {
      if (previousSelection) await replace(selectionPath, previousSelection);
      else await rm(selectionPath, { force: true });
    }
    throw error;
  }
}

export interface AcceptedReleaseRoots {
  readonly buildId: string | null;
  readonly roots: RetentionRoot[];
  readonly warnings: string[];
}

// A release's catalog, publication, report, and every identity the report cites. An unreadable report fails the strict
// accepted release and only warns for the replaced one.
async function releaseRoots(store: ArtifactStore, descriptor: AcceptedBuildDescriptor, label: string, strict: boolean, warnings: string[]): Promise<RetentionRoot[]> {
  const named: [string, ContentIdentity][] = [
    ["report", descriptor.report],
    ["catalog-manifest", descriptor.catalog.manifest],
    ["catalog", descriptor.catalog.object],
    ["publication-manifest", descriptor.publication.manifest],
    ["publication-root", { sha256: descriptor.publication.root.sha256, bytes: descriptor.publication.root.bytes }],
  ];
  if (descriptor.schemaVersion === "compendium.accepted-build.v2" && descriptor.expectedChanges) named.push(["expected-publication-changes", descriptor.expectedChanges]);
  try {
    const report = validateUpdateReport(JSON.parse(await readFile(store.objectPath(descriptor.report.sha256), "utf8")));
    named.push(...reportEvidence(report).map((identity, index): [string, ContentIdentity] => [`report-evidence:${index}`, identity]));
  } catch (error) {
    if (strict) throw new Error(`The ${label} release's update report ${descriptor.report.sha256} is unreadable.`, { cause: error });
    warnings.push(`${label}: update report ${descriptor.report.sha256} is unreadable`);
  }
  return named.map(([name, identity]) => ({ label: `${label}:${name}`, identity: { sha256: identity.sha256, bytes: identity.bytes }, strict }));
}

/**
 * The retention roots of the accepted release and, on a best-effort basis, of the release it replaced. Clean reads them
 * under its exclusive store lock, after any acceptance in progress has written its descriptor.
 */
export async function acceptedReleaseRoots(store: ArtifactStore): Promise<AcceptedReleaseRoots> {
  const bytes = await optionalBytes(join(store.root, "accepted-build.json"));
  if (bytes === null) return { buildId: null, roots: [], warnings: [] };
  const descriptor: unknown = JSON.parse(bytes.toString("utf8"));
  Assert(AcceptedBuildDescriptorSchema, descriptor);
  const warnings: string[] = [];
  const roots = await releaseRoots(store, descriptor, "accepted", true, warnings);
  if (descriptor.rollback !== null) {
    roots.push({ label: "accepted:rollback-selection", identity: descriptor.rollback.selection, strict: true });
    const replaced = descriptor.rollback.acceptedDescriptor;
    if (replaced) {
      roots.push({ label: "accepted:rollback-descriptor", identity: replaced, strict: true });
      try {
        const prior: unknown = JSON.parse(await readFile(store.objectPath(replaced.sha256), "utf8"));
        Assert(AcceptedBuildDescriptorSchema, prior);
        roots.push(...await releaseRoots(store, prior, "replaced", false, warnings));
      } catch { warnings.push(`replaced: descriptor ${replaced.sha256} is unreadable`); }
    }
  }
  return { buildId: descriptor.buildId, roots, warnings };
}
