import { expect, test } from "bun:test";
import type { Canonical } from "@afallon/contracts";
import { type NormalizedPlacement, regionEntityKey } from "@afallon/contracts/catalog";
import type { SceneContext } from "./context";
import { assignOverworldZones, nativeRegionVolume, selectOverworldRegion } from "./overworld-zones";

function box(x: number, y: number, z: number) {
  const size = { x, y, z }, center = { x: 0, y: 0, z: 0 };
  const worldCorners = Array.from({ length: 8 }, (_, i) => ({ x: (i & 1 ? 1 : -1) * x / 2, y: (i & 2 ? 1 : -1) * y / 2, z: (i & 4 ? 1 : -1) * z / 2 }));
  return nativeRegionVolume({ kind: "box", size, center, worldCorners })!;
}

const origin = { x: 0, y: 0, z: 0 };
const fallback = { key: "Fallback", provenance: [] };
const volume = box(8, 2, 8);
const candidate = (key: string, type: number, parent: string | null, measure = volume, name = key, order = 0) => ({ key, type, parent, volume: measure, name, order, regionId: `${key}-instance`, provenance: [] });

test("Afallon zones use 3D measure and keep only a minor eligible under the selected major", () => {
  const candidates = [candidate("Tall", 1, null, box(4, 100, 4)), candidate("Wide", 1, null),
    candidate("Wrong parent", 0, "Tall", box(1, 1, 1)), candidate("Owned minor", 0, "Wide", box(2, 2, 2)),
    candidate("Unparented minor", 0, null, box(3, 3, 3))];
  expect(selectOverworldRegion({ x: 0, y: 1, z: 0 }, candidates, [], fallback)).toMatchObject({ majorKey: regionEntityKey("Wide"), minorKey: regionEntityKey("Owned minor"), method: "containment" });
  expect(selectOverworldRegion({ x: 0, y: 1.01, z: 0 }, candidates, [], fallback)).toMatchObject({ majorKey: regionEntityKey("Tall"), minorKey: regionEntityKey("Unparented minor") });
  expect(selectOverworldRegion({ x: 0, y: 51, z: 0 }, candidates, [], fallback)).toMatchObject({ majorKey: regionEntityKey("Fallback"), majorRegionId: null, minorKey: null, method: "authored-fallback" });
});

test("equal eligible measures use entry name before signed Unity object order", () => {
  const sameSize = [candidate("First by order alone", 1, null, volume, "B", -22),
    candidate("Second by order", 1, null, volume, "A", 3), candidate("Winner", 1, null, volume, "A", -3)];
  expect(selectOverworldRegion(origin, sameSize, [], fallback)).toMatchObject({ majorKey: regionEntityKey("Winner"), majorRegionId: "Winner-instance" });
});

test("sphere containment is inclusive in 3D and unverified majors cannot borrow the fallback", () => {
  const sphere = nativeRegionVolume({ kind: "sphere", center: origin, radius: 2, worldCenter: origin, worldRadius: 2 })!;
  const candidates = [candidate("Sphere", 1, null, sphere), candidate("Minor", 0, "Sphere", box(4, 4, 4))];
  expect(selectOverworldRegion({ x: 0, y: 2, z: 0 }, candidates, [], null).majorKey).toBe(regionEntityKey("Sphere"));
  expect(selectOverworldRegion({ x: 0, y: 2.01, z: 0 }, candidates, [], null)).toMatchObject({ majorKey: null, minorKey: null, method: "unknown" });
  expect(selectOverworldRegion(origin, candidates, [{ type: 1, parent: null, provenance: [] }], fallback)).toMatchObject({ majorKey: null, minorKey: null, method: "unknown" });
  expect(selectOverworldRegion(origin, candidates, [{ type: 0, parent: "Sphere", provenance: [] }], fallback)).toMatchObject({ majorKey: regionEntityKey("Sphere"), minorKey: null });
});

test("any build and scene number gets zones from the scene's default region, and a build without zones fails", () => {
  const reference = { path: "objects/a", sha256: "a".repeat(64), bytes: 1 };
  const canonical = (defaultRegionName: string | null) => ({
    schemaVersion: "compendium.canonical.v8",
    scenes: [{ nativeId: 52, gameplay: { defaultRegionName } }],
    regions: [{ sourceKey: "New woods", gameplay: { regionType: { value: 1, name: "MajorRegion" }, parentMajorRegion: null } }],
  }) as unknown as Canonical;
  const contexts = [{ sceneNativeId: 52, world: { schemaVersion: "compendium.world-sources.v12", regions: [] }, mapGeometry: { regions: [] },
    worldReference: reference, mapGeometryReference: reference, sourceByComponent: new Map(), sourceById: new Map([["source", {}]]) }] as unknown as SceneContext[];
  const placement = () => ({ sceneNativeId: 52, mapPosition: { x: 0, y: 0 }, worldPosition: origin, sourceIds: ["source"], provenance: [] }) as unknown as NormalizedPlacement;
  const placed = placement();
  assignOverworldZones([placed], contexts, "28000000", 52, canonical("New woods_REGION"), reference);
  expect(placed.zone).toMatchObject({ majorKey: regionEntityKey("New woods"), method: "authored-fallback" });
  expect(() => assignOverworldZones([placement()], contexts, "28000000", 52, canonical("Renamed_REGION"), reference)).toThrow("matches no region");
  expect(() => assignOverworldZones([placement()], contexts, "28000000", 52, canonical(null), reference)).toThrow("lies in a zone");
});
