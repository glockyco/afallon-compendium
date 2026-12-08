import { Database } from "bun:sqlite";
import { expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { authorScanArrivals } from "./author-scan-arrivals";

const origin = { x: 0, y: 0, z: 0 };
const doorway = { x: 1150, y: 0, z: -651 };

test("authors a usable doorway ahead of a lower-ID origin and clears an origin-only arrival", async () => {
  const root = await mkdtemp(resolve(tmpdir(), "scan-arrivals-"));
  try {
    const catalog = resolve(root, "catalog.sqlite");
    const plan = resolve(root, "plan.json");
    const database = new Database(catalog);
    try {
      database.exec("CREATE TABLE transitions (transition_id TEXT PRIMARY KEY, source_scene_native_id INTEGER, payload_json TEXT)");
      const insert = database.query("INSERT INTO transitions VALUES (?, ?, ?)");
      for (const [id, source, scene, position, type] of [
        ["a-origin", 47, 14, origin, "GameScene"],
        ["b-in-scene", 14, 14, doorway, "GameScene"],
        ["c-local-position", 47, 14, doorway, "position"],
        ["d-doorway", 47, 14, doorway, "gameScene"],
        ["e-other-doorway", 47, 14, { x: 1090, y: 33, z: -647 }, "gameScene"],
        ["f-only-origin", 47, 15, origin, "GameScene"],
      ] as const) {
        insert.run(id, source, JSON.stringify({
          destinationSceneNativeId: scene,
          destinationPosition: position,
          payload: { destination: { type: { name: type } } },
        }));
      }
    } finally {
      database.close();
    }
    const planScene = (sceneNativeId: number) => ({ kind: "build-scene", sceneNativeId, streamedSources: "all" });
    await Bun.write(plan, JSON.stringify({ targets: [planScene(14), {
      ...planScene(15), arrival: { transitionId: "f-only-origin", position: origin },
    }] }));
    await authorScanArrivals(catalog, [plan]);
    expect(await Bun.file(plan).json()).toEqual({ targets: [{
      ...planScene(14), arrival: { transitionId: "d-doorway", position: doorway },
    }, planScene(15)] });
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
