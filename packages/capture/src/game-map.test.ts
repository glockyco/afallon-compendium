import { describe, expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import { ArtifactStore } from "@afallon/artifacts";
import type { IllustrationPlan } from "@afallon/contracts";
import type { CatalogImagery } from "@afallon/contracts/catalog";
import { generateGameMap, validateGameMapCalibration, validateGameMapDeliveryExtent } from "./game-map";
import { drawnPixels } from "./tile-pixels-fixture.test";

const plan: IllustrationPlan = {
  schemaVersion: "compendium.illustration-plan.v3",
  buildId: "build",
  layerId: "world-artwork",
  mapSpaceId: "world",
  label: "World game map",
  role: "illustration",
  image: { path: "map.png", sha256: "a".repeat(64) },
  mapSpaceProfile: { path: "profile.json", sha256: "b".repeat(64) },
  deliveryExtent: [10, 0, 30, 20],
  registration: {
    kind: "calibrated",
    mapFromPixelEdge: { origin: { x: 10, y: 20 }, xAxis: { x: 2, y: 0 }, yAxis: { x: 0, y: -2 } },
    landmarks: [
      { id: "north-west", pixel: { x: 0, y: 0 }, map: { x: 10, y: 20 }, reviewed: true },
      { id: "north-east", pixel: { x: 10, y: 0 }, map: { x: 30, y: 20 }, reviewed: true },
      { id: "south-west", pixel: { x: 0, y: 10 }, map: { x: 10, y: 0 }, reviewed: true },
      { id: "south-east", pixel: { x: 10, y: 10 }, map: { x: 30, y: 0 }, reviewed: true },
    ],
    maximumResidualPixels: 0.05,
    reviewEvidence: [{ path: "review.json", sha256: "c".repeat(64), pointer: "/calibration" }],
  },
};

describe("game-map calibration", () => {
  test("accepts controls reproduced by the affine registration", () => {
    expect(() => validateGameMapCalibration(plan)).not.toThrow();
  });

  test("rejects a reviewed control outside the residual limit", () => {
    const changed: IllustrationPlan = structuredClone(plan);
    changed.registration.landmarks[3]!.map.x += 0.2;
    expect(() => validateGameMapCalibration(changed)).toThrow(/south-east residual/);
  });

  test("rejects a singular registration", () => {
    const changed: IllustrationPlan = structuredClone(plan);
    changed.registration.mapFromPixelEdge.yAxis = { x: 4, y: 0 };
    expect(() => validateGameMapCalibration(changed)).toThrow(/singular/);
  });

  test("accepts edge rounding within the reviewed residual", () => {
    const changed: IllustrationPlan = structuredClone(plan);
    changed.deliveryExtent = [9.91, -0.09, 30.09, 20.09];
    expect(() => validateGameMapDeliveryExtent(changed, 10, 10)).not.toThrow();
  });

  test("rejects an extent beyond the reviewed residual", () => {
    const changed: IllustrationPlan = structuredClone(plan);
    changed.deliveryExtent = [9.89, 0, 30, 20];
    expect(() => validateGameMapDeliveryExtent(changed, 10, 10)).toThrow(/outside the calibrated image/);
  });
});

/** Generates the map of a PNG whose top left corner lies at an origin. */
async function generate(image: Buffer, origin: { x: number; y: number }, unitsPerPixel: number, width: number, height: number) {
  const root = await mkdtemp(join(tmpdir(), "afallon-game-map-"));
  try {
    const review = Buffer.from('{"calibration":{}}\n');
    const digest = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");
    const profile = Buffer.from(`${JSON.stringify({ schemaVersion: "compendium.map-space-profile.v2", buildId: "build", mapSpaces: [{ id: "world", label: "World" }], bindings: [{ id: "world", mapSpaceId: "world", sceneNativeId: 1, scenePath: "Assets/World.unity", frame: { origin: { x: 0, z: 0 }, xAxis: { x: 1, z: 0 }, yAxis: { x: 0, z: 1 } }, domain: { kind: "scene" }, evidence: [{ path: "review.json", sha256: digest(review), pointer: "/calibration" }] }] })}\n`);
    const input: IllustrationPlan = structuredClone(plan);
    input.image.sha256 = digest(image);
    input.mapSpaceProfile.sha256 = digest(profile);
    input.registration.reviewEvidence[0]!.sha256 = digest(review);
    input.registration.mapFromPixelEdge = { origin, xAxis: { x: unitsPerPixel, y: 0 }, yAxis: { x: 0, y: -unitsPerPixel } };
    for (const landmark of input.registration.landmarks) landmark.map = { x: origin.x + landmark.pixel.x * unitsPerPixel, y: origin.y - landmark.pixel.y * unitsPerPixel };
    input.deliveryExtent = [origin.x, origin.y - height * unitsPerPixel, origin.x + width * unitsPerPixel, origin.y];
    await Promise.all([writeFile(join(root, "map.png"), image), writeFile(join(root, "review.json"), review), writeFile(join(root, "profile.json"), profile), writeFile(join(root, "plan.json"), JSON.stringify(input))]);
    const store = new ArtifactStore(join(root, "store"));
    const result = await generateGameMap(store, join(root, "plan.json"), { diagnosticRevision: "test", select: false });
    const { layer } = await Bun.file(store.objectPath(result.imagery.sha256)).json() as CatalogImagery;
    return { layer, tiles: await Promise.all(layer.tiles.map(async tile => ({ ...tile, drawn: await drawnPixels(store.objectPath(tile.sha256)) }))) };
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}

test("a map smaller than one tile becomes one padded tile with the bounds of its visible pixels", async () => {
  const pixels = Buffer.alloc(10 * 10 * 4);
  for (let y = 2; y < 8; y++) for (let x = 2; x < 8; x++) pixels.set([20, 80, 40, 255], (y * 10 + x) * 4);
  const image = await sharp(pixels, { raw: { width: 10, height: 10, channels: 4 } }).png().toBuffer();
  const { layer, tiles } = await generate(image, { x: 10, y: 20 }, 2, 10, 10);
  expect(layer).toMatchObject({ tileSize: 512, minZoom: -1, maxZoom: -1, extent: [14, 4, 26, 16] });
  expect(tiles).toHaveLength(1);
  expect(tiles[0]).toMatchObject({ z: -1, x: 0, y: 0, width: 512, height: 512, state: "partial", drawn: { width: 512, height: 512, count: 36, left: 7, top: 504, right: 13, bottom: 510 } });
});

test("every level covers the whole map, down to one where it fills at most four quarters of a tile", async () => {
  const image = await sharp({ create: { width: 1100, height: 600, channels: 4, background: { r: 20, g: 80, b: 40, alpha: 1 } } }).png().toBuffer();
  const { layer, tiles } = await generate(image, { x: 100, y: 1000 }, 1, 1100, 600);
  expect(layer).toMatchObject({ tileSize: 512, minZoom: -2, maxZoom: 0, extent: [100, 400, 1200, 1000] });
  const level = (z: number) => tiles.filter(tile => tile.z === z);
  expect([0, -1, -2].map(z => level(z).length)).toEqual([6, 2, 1]);
  expect([0, -1, -2].map(z => level(z).reduce((total, tile) => total + tile.drawn.count, 0))).toEqual([1100 * 600, 550 * 300, 275 * 150]);
});
