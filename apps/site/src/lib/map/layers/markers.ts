import { COORDINATE_SYSTEM, type Layer } from "@deck.gl/core";
import { IconLayer, ScatterplotLayer } from "@deck.gl/layers";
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
): IconLayer<MarkerRecord> {
  const scale = markerSizeScale(markerSize);
  return new IconLayer<MarkerRecord>({
    id: MARKER_LAYER_ID, data: markers, iconAtlas: iconSheet.canvas as unknown as string, iconMapping: iconSheet.mapping,
    coordinateSystem: COORDINATE_SYSTEM.CARTESIAN, pickable: true, billboard: false,
    getPosition: marker => marker.position, getIcon: marker => marker.markerId,
    getSize: MARKER_ICON_SIZE * scale,
    getColor: marker => markerColor(marker.markerId, marker.placementId === selectedId, marker.placementId === hoveredId, marker.enabled),
    sizeUnits: "pixels", sizeMinPixels: 14 * scale, sizeMaxPixels: 44 * scale,
    updateTriggers: { getColor: [selectedId, hoveredId], getSize: [markerSize] },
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
