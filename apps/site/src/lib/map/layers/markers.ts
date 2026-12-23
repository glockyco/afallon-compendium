import { COORDINATE_SYSTEM, type Layer } from "@deck.gl/core";
import { IconLayer, ScatterplotLayer, TextLayer } from "@deck.gl/layers";
import type { IconSheetResult } from "../icon-sheet";
import { MARKER_ICON_SIZE, MARKER_LAYER_ID, markerFor, markerSizeScale, type MarkerId } from "../marker-registry";
import type { MarkerRecord } from "../render-data";

export function markerColor(markerId: MarkerId, selected: boolean, hovered: boolean, enabled = true): [number, number, number, number] {
  if (selected) return [255, 196, 0, 255];
  if (hovered) return [255, 255, 255, 255];
  if (!enabled) return [112, 112, 112, 220];
  const color = markerFor(markerId).color;
  return [color[0], color[1], color[2], 235];
}

export function createPlacementIconLayer(
  markers: readonly MarkerRecord[],
  iconSheet: IconSheetResult,
  markerSize: number,
  selectedId: string | null = null,
  hoveredId: string | null = null,
  onSelect?: (placementId: string) => void,
  onHover?: (placementId: string | null) => void,
): IconLayer<MarkerRecord> {
  const scale = markerSizeScale(markerSize);
  const pickedId = (object: MarkerRecord | null | undefined): string | null => object?.placementId ?? null;
  return new IconLayer<MarkerRecord>({
    id: MARKER_LAYER_ID, data: markers, iconAtlas: iconSheet.canvas as unknown as string, iconMapping: iconSheet.mapping,
    coordinateSystem: COORDINATE_SYSTEM.CARTESIAN, pickable: true, billboard: false,
    getPosition: marker => marker.position, getIcon: marker => marker.markerId,
    getSize: MARKER_ICON_SIZE * scale,
    getColor: marker => markerColor(marker.markerId, marker.members.includes(selectedId || ""), marker.members.includes(hoveredId || ""), marker.enabled),
    sizeUnits: "pixels", sizeMinPixels: 14 * scale, sizeMaxPixels: 44 * scale,
    updateTriggers: { getColor: [selectedId, hoveredId], getSize: [markerSize] },
    onClick: onSelect ? info => { const placementId = pickedId(info.object); if (placementId) onSelect(placementId); } : undefined,
    onHover: onHover ? info => onHover(pickedId(info.object)) : undefined,
  });
}

export function createHighlightLayers(
  id: string,
  data: readonly MarkerRecord[],
  color: [number, number, number, number],
  fill: [number, number, number, number],
  radiusOffset: number,
  markerSize: number,
  outlineOnly = false,
): Layer[] {
  if (data.length === 0) return [];
  const scale = markerSizeScale(markerSize);
  const radius = (MARKER_ICON_SIZE / 2 + radiusOffset) * scale;
  if (outlineOnly) return [
    new ScatterplotLayer<MarkerRecord>({
      id, data, coordinateSystem: COORDINATE_SYSTEM.CARTESIAN, pickable: false,
      stroked: true, filled: false, radiusUnits: "pixels",
      getPosition: marker => marker.position, getRadius: radius,
      getLineColor: [color[0], color[1], color[2], 190],
      getLineWidth: 2, lineWidthUnits: "pixels",
      updateTriggers: { getRadius: [markerSize] },
    }),
  ];
  return [
    new ScatterplotLayer<MarkerRecord>({
      id: `${id}-outline`,
      data,
      coordinateSystem: COORDINATE_SYSTEM.CARTESIAN,
      pickable: false,
      stroked: true,
      filled: false,
      radiusUnits: "pixels",
      getPosition: marker => marker.position,
      getRadius: radius,
      getLineColor: [0, 0, 0, 255],
      updateTriggers: { getRadius: [markerSize] },
      getLineWidth: 6,
      lineWidthUnits: "pixels",
    }),
    new ScatterplotLayer<MarkerRecord>({
      id,
      data,
      coordinateSystem: COORDINATE_SYSTEM.CARTESIAN,
      pickable: false,
      stroked: true,
      filled: true,
      radiusUnits: "pixels",
      getPosition: marker => marker.position,
      getRadius: radius,
      getFillColor: fill,
      getLineColor: color,
      updateTriggers: { getRadius: [markerSize] },
      getLineWidth: 3,
      lineWidthUnits: "pixels",
    }),
  ];
}

export function createStackCountLayer(stacks: readonly MarkerRecord[], markerSize: number): TextLayer<MarkerRecord> | null {
  if (stacks.length === 0) return null;
  const stackOffset = 9 * markerSizeScale(markerSize);
  return new TextLayer<MarkerRecord>({
    id: "map-placement-stack-counts",
    data: stacks,
    coordinateSystem: COORDINATE_SYSTEM.CARTESIAN,
    pickable: false,
    getPosition: (marker) => marker.position,
    getPixelOffset: [stackOffset, -stackOffset],
    getText: (marker) => String(marker.members.length),
    getSize: 12,
    sizeUnits: "pixels",
    getColor: [255, 255, 255, 255],
    characterSet: "auto",
    // An outline needs a signed-distance-field font; without this the renderer warns
    // and draws the count with no outline, which is illegible over pale terrain.
    fontSettings: { sdf: true },
    outlineColor: [20, 20, 20, 255],
    outlineWidth: 2,
    fontFamily: "sans-serif",
  });
}

type Cluster = { position: [number, number, number]; count: number };

export function clusterLayers(clusters: Cluster[], expand: (position: Cluster['position']) => void): Layer[] {
  if (!clusters.length) return [];
  return [
    new ScatterplotLayer<Cluster>({
      id: 'spot-groups', data: clusters, coordinateSystem: COORDINATE_SYSTEM.CARTESIAN,
      pickable: true, stroked: true, radiusUnits: 'pixels', lineWidthUnits: 'pixels',
      getPosition: d => d.position, getRadius: d => d.count >= 100 ? 19 : 16, getLineWidth: 2,
      getFillColor: [39, 31, 24, 246], getLineColor: [244, 211, 135, 255],
      onClick: ({ object }) => { if (object) expand(object.position); return true; },
    }),
    new TextLayer<Cluster>({
      id: 'spot-counts', data: clusters, coordinateSystem: COORDINATE_SYSTEM.CARTESIAN,
      pickable: false, getPosition: d => d.position, getText: d => String(d.count),
      getSize: 13, fontWeight: 700, getColor: [255, 242, 210, 255],
    }),
  ];
}
