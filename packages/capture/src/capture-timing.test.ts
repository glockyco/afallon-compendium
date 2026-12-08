import { expect, test } from "bun:test";
import { mkdir, mkdtemp, rm, symlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openCaptureTiming } from "./capture-timing";

test("timing lines are readable before close and a later run cannot replace them", async () => {
  const root = await mkdtemp(join(tmpdir(), "capture-timing-"));
  const store = join(root, "artifacts");
  const path = join(root, "run.jsonl");
  await mkdir(store);
  const trace = openCaptureTiming(path, store);
  try {
    trace.record("capture.settle.start", { settleFrames: 300 });
    trace.record("capture.settle.end", { frame: 400 });
    const text = await Bun.file(path).text();
    expect(text.endsWith("\n")).toBe(true);
    const [start, end] = text.trimEnd().split("\n").map(line => JSON.parse(line));
    expect(start).toMatchObject({ schemaVersion: "compendium.capture-timing.v1", event: "capture.settle.start", details: { settleFrames: 300 } });
    expect(end).toMatchObject({ schemaVersion: "compendium.capture-timing.v1", event: "capture.settle.end", details: { frame: 400 } });
    expect(start.hostMs).toBeGreaterThanOrEqual(0);
    expect(end.hostMs).toBeGreaterThanOrEqual(start.hostMs);
    expect(() => openCaptureTiming(path, store)).toThrow("EEXIST");
    expect(await Bun.file(path).text()).toBe(text);
  } finally {
    trace.close();
    await rm(root, { recursive: true, force: true });
  }
});

test("a symlink cannot put the timing file inside the artifact store", async () => {
  const root = await mkdtemp(join(tmpdir(), "capture-timing-"));
  try {
    const store = join(root, "artifacts");
    const alias = join(root, "linked");
    await mkdir(store);
    await symlink(store, alias, "dir");
    expect(() => openCaptureTiming(join(alias, "trace.jsonl"), store)).toThrow("outside the artifact store");
    expect(await Bun.file(join(store, "trace.jsonl")).exists()).toBe(false);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
