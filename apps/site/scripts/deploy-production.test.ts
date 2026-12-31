import { createHash } from "node:crypto";
import { mkdir, mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "bun:test";
import { ArtifactStore } from "@afallon/artifacts";
import type { AcceptedBuildDescriptorV2 } from "@afallon/contracts";
import { releasableCommit, resolveDeploymentArgs } from "./deploy-production";
import { appendPlaceRedirects, stagePublication } from "./stage-publication";

test("deploy uses the recorded rollback selection and rejects an unaccepted selection", async () => {
  const repositoryRoot = await mkdtemp(join(await realpath(tmpdir()), "afallon-deploy-"));
  try {
    const store = new ArtifactStore(join(repositoryRoot, "artifacts"));
    const publicationRoot = join(repositoryRoot, "local", "accepted");
    const priorDirectory = join(publicationRoot, "publications", "prior");
    await mkdir(priorDirectory, { recursive: true });
    const priorRootBytes = Buffer.from('{"buildId":"prior"}');
    const priorId = createHash("sha256").update(priorRootBytes).digest("hex");
    await writeFile(join(priorDirectory, "publication.json"), priorRootBytes);
    const { sha256, bytes } = await store.putBytes(Buffer.from(JSON.stringify({
      root: { path: `resources/${priorId}.json`, sha256: priorId, bytes: priorRootBytes.length, schemaId: "compendium.static-root.v5" },
      directory: "publications/prior",
    })));
    const selection = { sha256, bytes };
    const storedReview = await store.putBytes(Buffer.from('{"changes":[]}'));
    const publicationId = "a".repeat(64), catalogId = "b".repeat(64);
    const descriptor: AcceptedBuildDescriptorV2 = {
      schemaVersion: "compendium.accepted-build.v2", acceptedAt: "2026-01-01T00:00:00.000Z", releaseVersion: "0.16.2", buildId: "current", publicationRoot: "local/accepted",
      report: selection,
      catalog: { catalogId, manifest: selection, object: selection },
      publication: { manifest: selection, root: { sha256: publicationId, path: `resources/${publicationId}.json`, bytes: 42, schemaId: "compendium.static-root.v9" } },
      stage: { schemaVersion: "afallon.deployment.v2", publicationId, buildId: "current", catalogId, mode: "release", coverageComplete: true, selectionSha256: "c".repeat(64), publicationSha256: publicationId },
      expectedChanges: { sha256: storedReview.sha256, bytes: storedReview.bytes },
      rollback: { buildId: "prior", publicationId: priorId, selection },
    };
    const descriptorPath = join(store.root, "accepted-build.json");
    await writeFile(descriptorPath, JSON.stringify(descriptor));
    const args = await resolveDeploymentArgs(repositoryRoot);
    expect(args).toEqual({ publicationRoot, baselineRoot: priorDirectory, parity: "verified-update", expected: descriptor.stage, expectedChangesPath: store.objectPath(storedReview.sha256) });
    await writeFile(join(publicationRoot, "selected.json"), '{"directory":"publications/prior"}');
    expect(() => stagePublication(args.publicationRoot, repositoryRoot, args.baselineRoot, args.parity, args.expected)).toThrow("Selected publication does not match the accepted-build descriptor.");

    const acceptedDirectory = join(publicationRoot, "publications", publicationId);
    await mkdir(acceptedDirectory);
    const { expectedChanges: _review, ...priorDescriptor } = descriptor;
    await writeFile(descriptorPath, JSON.stringify({ ...priorDescriptor, rollback: null }));
    expect(await resolveDeploymentArgs(repositoryRoot)).toEqual({ publicationRoot, baselineRoot: acceptedDirectory, parity: "strict", expected: descriptor.stage });
  } finally { await rm(repositoryRoot, { recursive: true, force: true }); }
});

test("deploy needs a clean checkout of a pushed commit and the pinned Bun version", async () => {
  const root = await mkdtemp(join(await realpath(tmpdir()), "afallon-commit-"));
  const git = (...args: string[]) => {
    const result = Bun.spawnSync(["git", "-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", ...args], { cwd: root });
    if (!result.success) throw new Error(result.stderr.toString());
    return result.stdout.toString().trim();
  };
  try {
    git("init", "-q");
    await writeFile(join(root, "package.json"), JSON.stringify({ packageManager: `bun@${Bun.version}` }));
    expect(() => releasableCommit(root)).toThrow("clean checkout");
    git("add", "."); git("commit", "-qm", "one");
    expect(() => releasableCommit(root)).toThrow("Push it first");
    git("update-ref", "refs/remotes/origin/main", "HEAD");
    expect(releasableCommit(root)).toBe(git("rev-parse", "HEAD"));
    await writeFile(join(root, "package.json"), JSON.stringify({ packageManager: "bun@0.0.1" }));
    git("add", "."); git("commit", "-qm", "two"); git("update-ref", "refs/remotes/origin/main", "HEAD");
    expect(() => releasableCommit(root)).toThrow("needs bun@0.0.1");
  } finally { await rm(root, { recursive: true, force: true }); }
});

test("reviewed canonical place redirects preserve tracked rules and reject overlapping sources", () => {
  const merges = [{ previousRegionSlug: "coalway-woods-overworld-zone", canonicalSlug: "coalway-woods" }];
  const tracked = "/effects/old/ /effects/new/ 301";
  expect(appendPlaceRedirects(tracked, merges)).toBe(`${tracked}\n/places/coalway-woods-overworld-zone/ /places/coalway-woods/ 301\n`);
  expect(() => appendPlaceRedirects("/places/coalway-woods-overworld-zone/ /map/ 302\n", merges)).toThrow("conflicts with tracked source /places/coalway-woods-overworld-zone/");
});
