import { expect, test } from "bun:test";
import type { PublicationData, PublicRegion } from "@afallon/contracts/public";
import { buildRegions, type MarkerRecord } from "../render-data";
import { createConnectionLayers, type TravelConnection } from "./connections";
import { orderImageryLayers } from "./imagery";
import { createHighlightLayers, createPlacementIconLayer, markerColor } from "./markers";
import { markerRegistry, type MarkerId } from "../marker-registry";
import { createMovementLayers, type MovementGeometry } from "./movement";
import { createRegionLayers, polygonCentroid, type RegionRecord } from "./regions";

function property<T>(layer: { props: unknown }, name: string): T {
  return (layer.props as Record<string, unknown>)[name] as T;
}
// A layer property is either one value for every object or a function of the object.
function drawnValue(value: number | ((marker: MarkerRecord) => number), marker: MarkerRecord): number {
  return typeof value === "function" ? value(marker) : value;
}

test("region layers preserve coordinates and label centroids", () => {
  const region: RegionRecord = { id: "region", mapSpaceId: "map", name: "Town", shape: "box", polygon: [[0, 0], [4, 0], [4, 2], [0, 2]] };
  const layers = createRegionLayers([region]);
  expect(polygonCentroid(region.polygon)).toEqual([2, 1]);
  expect(property<(value: RegionRecord) => unknown>(layers[0]!, "getPolygon")(region)).toEqual(region.polygon);
});

test("region rendering clips polygons to their map crop", () => {
  const data = {
    world: { offsets: [{ mapSpaceId: "map", worldX: 0, worldY: 0 }] },
    maps: [{ mapSpaceId: "map", bounds: { min: { x: 0, y: 0 }, max: { x: 10, y: 10 } } }],
  } as PublicationData;
  const regions = [
    { id: "cropped", mapSpaceId: "map", name: "Cropped", shape: "box", polygon: [[-5, -5], [15, -5], [15, 15], [-5, 15]] },
    { id: "outside", mapSpaceId: "map", name: "Outside", shape: "box", polygon: [[20, 20], [30, 20], [30, 30], [20, 30]] },
  ] as PublicRegion[];
  const rendered = buildRegions(regions, data, {});
  expect(rendered).toHaveLength(1);
  expect(rendered[0]!.polygon).toEqual([[0, 10], [0, 0], [10, 0], [10, 10]]);
  expect(buildRegions(regions, data, { map: { worldX: 100, worldY: 200 } })[0]!.polygon).toEqual([[100, 210], [100, 200], [110, 200], [110, 210]]);
});

test("connection layers draw from the source to the target and mark the selection", () => {
  const connection: TravelConnection = { placementId: "door", source: [1, 2], target: [3, 4], enabled: true };
  const [line] = createConnectionLayers([connection], "door", new Set());
  const [unselected] = createConnectionLayers([connection], null, new Set());
  expect(property<(value: TravelConnection) => unknown>(line!, "getSourcePosition")(connection)).toEqual([1, 2]);
  expect(property<(value: TravelConnection) => unknown>(line!, "getTargetPosition")(connection)).toEqual([3, 4]);
  const color = (layer: typeof line) => property<(value: TravelConnection) => unknown>(layer!, "getColor")(connection);
  expect(color(line)).not.toEqual(color(unselected));
});

test("movement layer visibility and styles follow supplied state", () => {
  const geometry: MovementGeometry = { paths: [{ movementId: "move", placementId: "npc", kind: "patrol", points: [[1, 2], [3, 4]] }], radii: [] };
  expect(createMovementLayers("movement", { paths: [], radii: [] }, new Set(), new Set())).toEqual([]);
  const [path] = createMovementLayers("movement", geometry, new Set(["npc"]), new Set());
  expect(property<(value: MovementGeometry["paths"][number]) => unknown>(path!, "getPath")(geometry.paths[0]!)).toEqual([[1, 2], [3, 4]]);
  const [selectedAndHovered] = createMovementLayers("movement", geometry, new Set(["npc"]), new Set(["npc"]));
  const [hovered] = createMovementLayers("movement", geometry, new Set(), new Set(["npc"]));
  const color = (layer: typeof path) => property<(value: MovementGeometry["paths"][number]) => unknown>(layer!, "getColor")(geometry.paths[0]!);
  expect(color(selectedAndHovered)).toEqual(color(path));
  expect(color(hovered)).not.toEqual(color(path));
  expect(path!.props.pickable).toBe(false);
  const [radius] = createMovementLayers("movement", { paths: [], radii: [{ movementId: "range", placementId: "npc", kind: "roaming", center: [1, 2], radius: 30 }] }, new Set(), new Set());
  expect(radius!.props.pickable).toBe(false);
});

test("imagery ordering keeps game maps below captures", () => {
  const layer = (id: string, kind: "game-map" | "captured") => ({ tileLayer: { id, kind } as never, offset: { worldX: 0, worldY: 0 } });
  expect(orderImageryLayers([layer("capture", "captured"), layer("game", "game-map")]).map(value => value.tileLayer.id)).toEqual(["game", "capture"]);
});

test("marker size scales icons and highlights at the rebased endpoints", () => {
  const marker: MarkerRecord = {
    placementId: "travel",
    mapSpaceId: "map",
    position: [1, 2, 0],
    label: "Travel",
    categories: ["travelPoint"],
    markerId: "travelPoint",
    enabled: true,
    isTravel: true,
  };
  const iconSheet = { canvas: {} as HTMLCanvasElement, mapping: {} };
  const iconSizes = (markerSize: number) => {
    const layer = createPlacementIconLayer([marker], iconSheet, markerSize);
    return {
      base: drawnValue(property<number | ((value: MarkerRecord) => number)>(layer, "getSize"), marker),
      minimum: property<number>(layer, "sizeMinPixels"),
      maximum: property<number>(layer, "sizeMaxPixels"),
    };
  };
  for (const [percent, expectedScale] of [[50, 0.7], [100, 1.4], [200, 2.8]] as const) {
    const sizes = iconSizes(percent);
    expect(sizes.base).toBeCloseTo(22 * expectedScale);
    expect(sizes.minimum).toBeCloseTo(14 * expectedScale);
    expect(sizes.maximum).toBeCloseTo(44 * expectedScale);
  }

  const radius = (markerSize: number) => drawnValue(property<number | ((value: MarkerRecord) => number)>(
    createHighlightLayers("highlight", [marker], [255, 255, 255, 255], [255, 255, 255, 40], 2, markerSize)[0]!,
    "getRadius",
  ), marker);
  for (const [percent, scale] of [[50, 0.7], [100, 1.4], [200, 2.8]] as const) {
    expect(radius(percent)).toBeCloseTo(13 * scale);
  }
});

test("every marker category draws at the same size and with the same highlight", () => {
  const iconSheet = { canvas: {} as HTMLCanvasElement, mapping: {} };
  const record = (markerId: MarkerId): MarkerRecord => ({ placementId: markerId, mapSpaceId: "map", position: [0, 0, 0], label: markerId,
    categories: [markerId], markerId, enabled: true, isTravel: false });
  const records = (Object.keys(markerRegistry) as MarkerId[]).map(record);
  const icons = createPlacementIconLayer(records, iconSheet, 100);
  const highlight = createHighlightLayers("highlight", records, [255, 255, 255, 255], [255, 255, 255, 40], 2, 100)[0]!;
  const sizes = new Set(records.map((value) => drawnValue(property<number | ((marker: MarkerRecord) => number)>(icons, "getSize"), value)));
  const radii = new Set(records.map((value) => drawnValue(property<number | ((marker: MarkerRecord) => number)>(highlight, "getRadius"), value)));
  expect(records.length).toBeGreaterThan(20);
  expect([...sizes]).toHaveLength(1);
  expect([...radii]).toHaveLength(1);
});

test("selected, hovered, disabled and ordinary markers have different colors", () => {
  const colors = [markerColor("travelPoint", true, false), markerColor("travelPoint", false, true), markerColor("travelPoint", false, false, false), markerColor("travelPoint", false, false)];
  expect(new Set(colors.map((color) => JSON.stringify(color))).size).toBe(colors.length);
});
