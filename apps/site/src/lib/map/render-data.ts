import type { PublicPlacement, PublicRegion, PublicationData } from "@afallon/contracts/public";
import { markerFor, resolveMarker, type MarkerId } from "./marker-registry";
import { effectiveMapDelta, type WorldOffsetOverrides } from "./world-layout";
import type { MovementGeometry, MovementPath, MovementRadius } from "./layers/movement";
import type { RegionRecord } from "./layers/regions";

export type Point = [number, number];

export type MarkerRecord = {
  placementId: string;
  mapSpaceId: string;
  position: [number, number, number];
  label: string;
  categories: PublicPlacement["categories"];
  markerId: MarkerId;
  enabled: boolean;
  isTravel: boolean;
};

export type AreaRecord = {
  areaId: string;
  placementId: string;
  mapSpaceId: string;
  polygon: Point[];
  markerId: MarkerId;
};

export type WorldMapBounds = {
  mapSpaceId: string;
  polygon: Point[];
};

function point(value: readonly number[] | null | undefined): Point | null {
  if (!value || typeof value[0] !== "number" || typeof value[1] !== "number" || !Number.isFinite(value[0]) || !Number.isFinite(value[1])) return null;
  return [value[0], value[1]];
}

function compareMarkerDrawOrder(left: MarkerRecord, right: MarkerRecord): number {
  return markerFor(left.markerId).renderOrder - markerFor(right.markerId).renderOrder || left.placementId.localeCompare(right.placementId);
}

export function orderFocusedMarkers(markers: readonly MarkerRecord[], selectedId: string | null, hoveredIds: readonly string[]): readonly MarkerRecord[] {
  if (!selectedId && hoveredIds.length === 0) return markers;
  const ordinary: MarkerRecord[] = [], hovered: MarkerRecord[] = [], selected: MarkerRecord[] = [];
  const hoveredSet = new Set(hoveredIds);
  for (const marker of markers) {
    if (selectedId && marker.placementId === selectedId) selected.push(marker);
    else if (hoveredSet.has(marker.placementId)) hovered.push(marker);
    else ordinary.push(marker);
  }
  return [...ordinary, ...hovered, ...selected];
}

function worldPointKey(x: number, y: number): string {
  return `${x}:${y}`;
}

export function coincidentPlacements(
  placements: readonly PublicPlacement[],
  selected: PublicPlacement,
  data: PublicationData,
  overrides: WorldOffsetOverrides,
): PublicPlacement[] {
  const origin = effectiveMapDelta(data, selected.mapSpaceId, overrides);
  const selectedKey = worldPointKey(selected.position[0] + origin.worldX, selected.position[1] + origin.worldY);
  const members: PublicPlacement[] = [];
  for (const placement of placements) {
    const delta = effectiveMapDelta(data, placement.mapSpaceId, overrides);
    if (worldPointKey(placement.position[0] + delta.worldX, placement.position[1] + delta.worldY) === selectedKey) members.push(placement);
  }
  return members.length > 1 ? members : [];
}

export function buildMarkers(placements: readonly PublicPlacement[], data: PublicationData | null = null, overrides: WorldOffsetOverrides = {}, activeCategories: ReadonlySet<MarkerId> | null = null, focusedIds?: ReadonlySet<string>): MarkerRecord[] {
  const byId = new Map<string, MarkerRecord>();
  for (const placement of placements) {
    if (!placement.placementId || byId.has(placement.placementId)) continue;
    const position = point(placement.position);
    if (!position) continue;
    const categories = activeCategories && !focusedIds?.has(placement.placementId) ? placement.categories.filter((category) => activeCategories.has(category)) : placement.categories;
    const markerId = resolveMarker({categories});
    if (!markerId) continue;
    const delta = data ? effectiveMapDelta(data, placement.mapSpaceId, overrides) : { worldX: 0, worldY: 0 };
    byId.set(placement.placementId, {
      placementId: placement.placementId,
      mapSpaceId: placement.mapSpaceId,
      position: [position[0] + delta.worldX, position[1] + delta.worldY, 0],
      label: placement.label,
      categories: [...categories],
      markerId,
      enabled: placement.travelEnabled ?? true,
      isTravel: placement.travelEnabled !== undefined,
    });
  }
  return [...byId.values()].sort(compareMarkerDrawOrder);
}

function clipPolygonEdge(polygon: readonly Point[], axis: 0 | 1, boundary: number, keepGreater: boolean): Point[] {
  if (polygon.length === 0) return [];
  const result: Point[] = [];
  let previous = polygon.at(-1)!;
  let previousInside = keepGreater ? previous[axis] >= boundary : previous[axis] <= boundary;
  for (const current of polygon) {
    const currentInside = keepGreater ? current[axis] >= boundary : current[axis] <= boundary;
    if (currentInside !== previousInside) {
      const ratio = (boundary - previous[axis]) / (current[axis] - previous[axis]);
      const intersection: Point = [previous[0] + (current[0] - previous[0]) * ratio, previous[1] + (current[1] - previous[1]) * ratio];
      intersection[axis] = boundary;
      result.push(intersection);
    }
    if (currentInside) result.push(current);
    previous = current;
    previousInside = currentInside;
  }
  return result;
}

function clipPolygonToBounds(polygon: readonly Point[], bounds: PublicationData["maps"][number]["bounds"]): Point[] {
  let clipped = clipPolygonEdge(polygon, 0, bounds.min.x, true);
  clipped = clipPolygonEdge(clipped, 0, bounds.max.x, false);
  clipped = clipPolygonEdge(clipped, 1, bounds.min.y, true);
  clipped = clipPolygonEdge(clipped, 1, bounds.max.y, false);
  const normalized = clipped.filter((value, index) => index === 0 || value[0] !== clipped[index - 1]![0] || value[1] !== clipped[index - 1]![1]);
  if (normalized.length > 1 && normalized[0]![0] === normalized.at(-1)![0] && normalized[0]![1] === normalized.at(-1)![1]) normalized.pop();
  if (normalized.length < 3) return [];
  const doubledArea = normalized.reduce((sum, [x, y], index) => {
    const [nextX, nextY] = normalized[(index + 1) % normalized.length]!;
    return sum + x * nextY - nextX * y;
  }, 0);
  return Math.abs(doubledArea) > 1e-8 ? normalized : [];
}

export function buildRegions(regions: readonly PublicRegion[], data: PublicationData, overrides: WorldOffsetOverrides): RegionRecord[] {
  const maps = new Map(data.maps.map((map) => [map.mapSpaceId, map]));
  return regions.flatMap((region) => {
    const delta = effectiveMapDelta(data, region.mapSpaceId, overrides);
    const polygon = region.polygon.map(([x, y]) => [x + delta.worldX, y + delta.worldY] as Point);
    const map = maps.get(region.mapSpaceId);
    const clipped = map ? clipPolygonToBounds(polygon, {
      min: { x: map.bounds.min.x + delta.worldX, y: map.bounds.min.y + delta.worldY },
      max: { x: map.bounds.max.x + delta.worldX, y: map.bounds.max.y + delta.worldY },
    }) : polygon;
    return clipped.length < 3 ? [] : [{ id: region.id, mapSpaceId: region.mapSpaceId, name: region.name, shape: region.shape, polygon: clipped }];
  });
}

export function buildAreas(placements: readonly PublicPlacement[], data: PublicationData | null = null, overrides: WorldOffsetOverrides = {}, activeCategories: ReadonlySet<MarkerId> | null = null, focusedIds?: ReadonlySet<string>): AreaRecord[] {
  const areas: AreaRecord[] = [];
  for (const placement of placements) {
    for (let index = 0; index < placement.areas.length; index++) {
      const source = placement.areas[index];
      if (!source) continue;
      const delta = data ? effectiveMapDelta(data, placement.mapSpaceId, overrides) : { worldX: 0, worldY: 0 };
      const polygon = source
        .map(value => point(value))
        .filter((value): value is Point => value !== null)
        .map(([x, y]) => [x + delta.worldX, y + delta.worldY] as Point);
      if (polygon.length < 3) continue;
      const categories = activeCategories && !focusedIds?.has(placement.placementId) ? placement.categories.filter((category) => activeCategories.has(category)) : placement.categories;
      const markerId = resolveMarker({categories});
      if (!markerId) continue;
      areas.push({
        areaId: `${placement.placementId}:${index}`,
        placementId: placement.placementId,
        mapSpaceId: placement.mapSpaceId,
        polygon,
        markerId,
      });
    }
  }
  return areas;
}

export function buildMovementGeometry(placements: readonly PublicPlacement[], data: PublicationData, overrides: WorldOffsetOverrides): MovementGeometry {
  const paths: MovementPath[] = [];
  const radii: MovementRadius[] = [];
  const seen = new Set<string>();
  for (const placement of placements) {
    const delta = effectiveMapDelta(data, placement.mapSpaceId, overrides);
    const placementCenter = point(placement.position);
    for (let movementIndex = 0; movementIndex < placement.movement.length; movementIndex++) {
      const movement = placement.movement[movementIndex]!;
      if (movement.kind === "roaming") {
        if (movement.usePois && movement.poiPath?.status === "resolved" && movement.poiPath.points) {
          const poiPoints = movement.poiPath.points.map(point).filter((value): value is Point => value !== null).map(([x, y]) => [x + delta.worldX, y + delta.worldY] as Point);
          const pathKey = `poi:${poiPoints.map((value) => value.join(",")).join(";")}`;
          if (poiPoints.length > 1 && !seen.has(`${placement.placementId}:${pathKey}`)) {
            seen.add(`${placement.placementId}:${pathKey}`);
            paths.push({ movementId: `${placement.placementId}:${movementIndex}:poi`, placementId: placement.placementId, kind: "poi", points: poiPoints });
          }
          if (typeof movement.poiRoamRadius === "number" && movement.poiRoamRadius > 0) {
            for (let pointIndex = 0; pointIndex < poiPoints.length; pointIndex++) {
              const center = poiPoints[pointIndex]!;
              const radiusKey = `poi:${center.join(",")}:${movement.poiRoamRadius}`;
              if (seen.has(`${placement.placementId}:${radiusKey}`)) continue;
              seen.add(`${placement.placementId}:${radiusKey}`);
              radii.push({ movementId: `${placement.placementId}:${movementIndex}:poi:${pointIndex}`, placementId: placement.placementId, kind: "poi", center, radius: movement.poiRoamRadius });
            }
          }
        } else if (!movement.usePois && placementCenter && movement.distance > 0) {
          const center: Point = [placementCenter[0] + delta.worldX, placementCenter[1] + delta.worldY];
          const radiusKey = `roaming:${center.join(",")}:${movement.distance}`;
          if (seen.has(`${placement.placementId}:${radiusKey}`)) continue;
          seen.add(`${placement.placementId}:${radiusKey}`);
          radii.push({ movementId: `${placement.placementId}:${movementIndex}:roaming`, placementId: placement.placementId, kind: "roaming", center, radius: movement.distance });
        }
        continue;
      }
      for (let pathIndex = 0; pathIndex < movement.paths.length; pathIndex++) {
        const path = movement.paths[pathIndex]!;
        if (path.status !== "resolved" || !path.points) continue;
        const pathPoints = path.points.map(point).filter((value): value is Point => value !== null).map(([x, y]) => [x + delta.worldX, y + delta.worldY] as Point);
        if (pathPoints.length < 2) continue;
        if (path.looping && (pathPoints[0]![0] !== pathPoints.at(-1)![0] || pathPoints[0]![1] !== pathPoints.at(-1)![1])) pathPoints.push(pathPoints[0]!);
        const pathKey = `patrol:${pathPoints.map((value) => value.join(",")).join(";")}`;
        if (seen.has(`${placement.placementId}:${pathKey}`)) continue;
        seen.add(`${placement.placementId}:${pathKey}`);
        paths.push({ movementId: `${placement.placementId}:${movementIndex}:patrol:${pathIndex}`, placementId: placement.placementId, kind: "patrol", points: pathPoints });
      }
    }
  }
  return { paths, radii };
}

export type MarkerLeader = { from: MarkerRecord['position']; to: MarkerRecord['position'] };

// Work in icon diameters. Anchor the first pin, then look for the closest
// free space around it. The grid is world-relative so panning never moves pins.
// Only the drawing and picking layers see these offsets, never links or routes.
export function spreadMarkers(source: readonly MarkerRecord[], zoom: number, pixels: number) {
  const diameter = pixels / 2 ** zoom;
  const leaders: MarkerLeader[] = [];
  const cells = new Map<string, Point[]>();
  function clearance(x: number, y: number) {
    let distance = 1;
    for (let i = Math.floor(x) - 1; i <= Math.floor(x) + 1; i++) {
      for (let j = Math.floor(y) - 1; j <= Math.floor(y) + 1; j++) {
        const points = cells.get(worldPointKey(i, j));
        if (!points) continue;
        for (const [px, py] of points) distance = Math.min(distance, (px - x) ** 2 + (py - y) ** 2);
      }
    }
    return distance;
  }
  const markers = source.map(marker => {
    if (!diameter) return marker;
    const x = marker.position[0] / diameter;
    const y = marker.position[1] / diameter;
    let best = clearance(x, y);
    let at: Point = [x, y];
    // Bound displacement in dense towns. If all slots are occupied, favor
    // partial overlap over implying that an NPC is in a different town.
    for (let ring = 1; (ring <= 2 || best < 0.01) && best < 0.9; ring++) {
      for (let i = 0; i < ring * 6 && best < 0.9; i++) {
        const angle = i * Math.PI / (3 * ring);
        const candidate: Point = [x + ring * Math.cos(angle), y + ring * Math.sin(angle)];
        const score = clearance(...candidate);
        if (score > best) {
          best = score;
          at = candidate;
        }
      }
    }
    const key = worldPointKey(Math.floor(at[0]), Math.floor(at[1]));
    const points = cells.get(key) ?? [];
    points.push(at);
    cells.set(key, points);
    if (at[0] === x && at[1] === y) return marker;
    const position: MarkerRecord['position'] = [at[0] * diameter, at[1] * diameter, 0];
    leaders.push({ from: marker.position, to: position });
    return { ...marker, position };
  });
  return { markers, leaders, byId: new Map(markers.map(marker => [marker.placementId, marker])) };
}
