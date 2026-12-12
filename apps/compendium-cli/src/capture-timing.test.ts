import { expect, test } from "bun:test";
import { mkdir, mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { CapturePlan } from "@afallon/contracts";

async function runCli(cwd: string, ...args: string[]) {
  const child = Bun.spawn([process.execPath, join(import.meta.dir, "cli.ts"), ...args], { cwd, stdout: "ignore", stderr: "pipe" });
  const [exitCode, stderr] = await Promise.all([child.exited, new Response(child.stderr).text()]);
  return { exitCode, stderr };
}

async function withRejectedCapture(run: (root: string, args: string[]) => Promise<void>): Promise<void> {
  const root = await mkdtemp(join(tmpdir(), "capture-cli-"));
  try {
    const game = join(root, "steamapps/common/Afallon");
    const metadata = join(game, "Afallon_Data/il2cpp_data/Metadata");
    await mkdir(metadata, { recursive: true });
    const plan: CapturePlan = {
      schemaVersion: "compendium.capture-plan.v9", sceneNativeId: 47, scenePath: "Assets/World.unity",
      mapSpaceId: "world-surface", width: 256, height: 256, cullingMask: -1,
      lighting: { ambient: { r: 1, g: 1, b: 1 }, directionalIntensity: 1, directionalEuler: { x: 0, y: 0, z: 0 } },
      readiness: { timeoutMs: 1000, stableFrames: 2, settleFrames: 0, boundaryOverlap: 0 },
      tiles: [{ id: "cell", frame: { center: { x: 0, z: 0 }, worldSize: { x: 10, z: 10 }, cameraY: 20, nearClip: 1, farClip: 30 } }],
    };
    await Promise.all([
      Bun.write(join(game, "Afallon.exe"), "not used"),
      Bun.write(join(game, "GameAssembly.dll"), "not used"),
      Bun.write(join(metadata, "global-metadata.dat"), "not used"),
      Bun.write(join(root, "steamapps/appmanifest_2597810.acf"), '"appid" "2597810"'),
      Bun.write(join(root, "plan.json"), JSON.stringify(plan)),
      Bun.write(join(root, "config.json"), JSON.stringify({
        gamePath: game, outputRoot: "artifacts", runtimeOutputRoot: "Z:/artifacts", hotreplUrl: "ws://127.0.0.1:1",
        character: "Research", finalSceneNativeId: 47, finalScenePath: "Assets/World.unity",
      })),
    ]);
    // Build verification stops the command before any game connection.
    await run(root, ["capture", "--config", "config.json", "--plan", "plan.json", "--candidate"]);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}

test("capture does not open a trace without the timing flag", async () => {
  await withRejectedCapture(async (root, args) => {
    const untimed = await runCli(root, ...args);
    expect(untimed.exitCode).toBe(1);
    expect(untimed.stderr).toContain("Steam manifest does not identify one Afallon build");
    expect((await readdir(root)).sort()).toEqual(["artifacts", "config.json", "plan.json", "steamapps"]);
  });
});

test("capture preserves the requested trace when build verification fails", async () => {
  await withRejectedCapture(async (root, args) => {
    const timed = await runCli(root, ...args, "--timing-trace", "run.jsonl");
    expect(timed.exitCode).toBe(1);
    expect(timed.stderr).toContain("Steam manifest does not identify one Afallon build");
    const lines = (await Bun.file(join(root, "run.jsonl")).text()).trimEnd().split("\n").map(line => JSON.parse(line));
    expect(lines.map(line => line.event)).toEqual(["build.verify.start", "capture.command.end"]);
    expect(lines[1].details).toEqual({ status: "failed" });
    expect(await readdir(join(root, "artifacts"))).toEqual([]);
  });
});

test("scan rejects the capture timing flag before reading its inputs", async () => {
  const result = await runCli(import.meta.dir, "scan", "--plan", "unused.json", "--timing-trace", "unused.jsonl");
  expect(result.exitCode).not.toBe(0);
  expect(result.stderr).toContain("scan does not accept --timing-trace");
});
