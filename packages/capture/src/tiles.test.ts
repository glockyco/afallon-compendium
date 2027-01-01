import { expect, test } from "bun:test";
import { createHash } from "node:crypto";
import sharp from "sharp";
import type { LoadedTileInputs, SourceTile } from "./tile-input";
import { drawnPixels } from "./tile-pixels-fixture.test";
import { renderPyramid } from "./tiles";

/** Renders square captures of one pixel per world unit. Each lies with its south west corner at a point. */
async function render(edge: number, corners: readonly { x: number; z: number }[]) {
  const imageBytes = await sharp({ create: { width: edge, height: edge, channels: 4, background: { r: 20, g: 80, b: 40, alpha: 1 } } }).png().toBuffer();
  const scene = { sceneNativeId: 1, scenePath: "Assets/World.unity" };
  const tiles = corners.map(({ x, z }, index) => ({
    ...scene, id: `capture-${index}`, imageIdentity: "image", imageBytes, empty: false, sourceOrdinal: 0, standingPoint: null, width: edge, height: edge,
    rasterValue: { worldFromPixelEdge: { origin: { x, z: z + edge }, xAxis: { x: 1, z: 0 }, yAxis: { x: 0, z: -1 } } },
  } as unknown as SourceTile));
  const inputs = {
    plan: { mapSpaceId: "world-surface" },
    profile: { bindings: [{ ...scene, id: "world", mapSpaceId: "world-surface", frame: { origin: { x: 0, z: 0 }, xAxis: { x: 1, z: 0 }, yAxis: { x: 0, z: 1 } } }] },
    sources: [{ tiles }],
  } as unknown as LoadedTileInputs;
  const images = new Map<string, Uint8Array>();
  const pyramid = await renderPyramid(inputs, async (path, webp) => {
    images.set(path, webp);
    return { path, sha256: createHash("sha256").update(webp).digest("hex"), bytes: webp.byteLength };
  });
  const drawn = await Promise.all(pyramid.levels.flatMap(level => level.tiles).map(async ({ z, x, y, path }) => ({ z, x, y, ...await drawnPixels(images.get(path)!) })));
  return { pyramid, drawn };
}

test("a captured map smaller than one tile becomes one padded tile", async () => {
  const { pyramid, drawn } = await render(256, [{ x: 256, z: 256 }]);
  expect(pyramid).toMatchObject({ minZoom: 0, maxZoom: 0, extent: [0, 0, 512, 512], partialPositions: [{ z: 0, x: 0, y: 0 }] });
  expect(drawn).toEqual([{ z: 0, x: 0, y: 0, width: 512, height: 512, count: 256 * 256, left: 256, top: 0, right: 512, bottom: 256 }]);
});

test("every captured level covers the whole map", async () => {
  const { pyramid, drawn } = await render(512, [{ x: 0, z: 0 }, { x: 512, z: 0 }]);
  expect(pyramid).toMatchObject({ minZoom: -1, maxZoom: 0, extent: [0, 0, 1024, 512] });
  expect(drawn.map(({ z, x, y, count }) => ({ z, x, y, count }))).toEqual([
    { z: -1, x: 0, y: 0, count: 512 * 256 }, { z: 0, x: 0, y: 0, count: 512 * 512 }, { z: 0, x: 1, y: 0, count: 512 * 512 },
  ]);
});
