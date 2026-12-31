import type { Canonical, MapGeometry } from "@afallon/contracts";
import { regionEntityKey, type ArtifactReference, type NormalizedPlacement, type NormalizedPlacementZone, type ProvenanceReference } from "@afallon/contracts/catalog";
import { jsonHash, pointer, type SceneContext } from "./context";

type Point = NormalizedPlacement["worldPosition"];
type Collider = MapGeometry["regions"][number]["colliders"][number];
type TemplateRow = Extract<Canonical, { schemaVersion: "compendium.canonical.v8" }>["regions"][number];
type Volume = { measure: number; contains: (point: Point) => boolean };
type Candidate = { key: string; name: string | null; order: number; type: number; parent: string | null | undefined; regionId: string; volume: Volume; provenance: ProvenanceReference[] };
type Gap = { type: number | undefined; parent: string | null | undefined; provenance: ProvenanceReference[] };
type Observation = { candidates: Candidate[]; gaps: Gap[]; provenance: ProvenanceReference[] };

const subtract = (a: Point, b: Point): Point => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const cross = (a: Point, b: Point): Point => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
const dot = (a: Point, b: Point): number => a.x * b.x + a.y * b.y + a.z * b.z;
const squared = (n: number): number => Math.fround(n * n);

export function nativeRegionVolume(shape: NonNullable<Collider["shape"]>): Volume | null {
  if (shape.kind === "sphere") {
    const { worldCenter, worldRadius } = shape;
    return {
      measure: worldRadius * (4 * Math.PI / 3) * worldRadius * worldRadius,
      contains: (point) => {
        const x = squared(Math.fround(point.x - worldCenter.x)), y = squared(Math.fround(point.y - worldCenter.y)), z = squared(Math.fround(point.z - worldCenter.z));
        return Math.fround(Math.fround(x + y) + z) <= squared(worldRadius);
      },
    };
  }
  // The collector orders corners by x, y and z sign bits, so these edges include the full affine transform.
  const origin = shape.worldCorners[0]!;
  const x = subtract(shape.worldCorners[1]!, origin), y = subtract(shape.worldCorners[2]!, origin), z = subtract(shape.worldCorners[4]!, origin);
  const yz = cross(y, z), zx = cross(z, x), xy = cross(x, y), determinant = dot(x, yz);
  if (determinant === 0) return null;
  return {
    measure: Math.abs(determinant),
    contains: (point) => {
      const offset = subtract(point, origin);
      const u = Math.fround(dot(offset, yz) / determinant - 0.5);
      const v = Math.fround(dot(offset, zx) / determinant - 0.5);
      const w = Math.fround(dot(offset, xy) / determinant - 0.5);
      return Math.abs(u) <= 0.5 && Math.abs(v) <= 0.5 && Math.abs(w) <= 0.5;
    },
  };
}

const compareName = (a: string | null, b: string | null) => a === b ? 0 : a === null || (b !== null && a < b) ? -1 : 1;
// The order in RegionManager.Outranks. The outlines drawn on the map ignore height, region type and active state, so the
// smallest outline around a point can differ from the zone that the game picks.
const ranks = (a: Candidate, b: Candidate) => a.volume.measure - b.volume.measure || compareName(a.name, b.name) || a.order - b.order;
const parentMatches = (parent: Candidate["parent"], key: string | null) => parent === null || parent === key;

export function selectOverworldRegion(point: Point, candidates: readonly Candidate[], gaps: readonly Gap[], fallback: { key: string; provenance: ProvenanceReference[] } | null): Omit<NormalizedPlacementZone, "provenance"> & { inputs: ProvenanceReference[] } {
  let major: Candidate | undefined, minor: Candidate | undefined;
  const majorGap = gaps.find(gap => gap.type !== 0);
  if (majorGap) return { majorKey: null, majorRegionId: null, minorKey: null, minorRegionId: null, method: "unknown", inputs: majorGap.provenance };
  for (const candidate of candidates) if (candidate.type === 1 && candidate.volume.contains(point) && (!major || ranks(candidate, major) < 0)) major = candidate;
  const majorKey = major?.key ?? fallback?.key ?? null;
  const minorGap = gaps.find(gap => gap.type === 0 && (gap.parent === undefined || parentMatches(gap.parent, majorKey)));
  if (!minorGap) for (const candidate of candidates) {
    if (candidate.type === 0 && parentMatches(candidate.parent, majorKey) && candidate.volume.contains(point) && (!minor || ranks(candidate, minor) < 0)) minor = candidate;
  }
  return {
    majorKey: majorKey === null ? null : regionEntityKey(majorKey), majorRegionId: major?.regionId ?? null,
    minorKey: minor === undefined ? null : regionEntityKey(minor.key), minorRegionId: minor?.regionId ?? null,
    method: major ? "containment" : fallback ? "authored-fallback" : "unknown",
    inputs: [...(major?.provenance ?? fallback?.provenance ?? []), ...(minor?.provenance ?? minorGap?.provenance ?? [])],
  };
}

function observe(context: SceneContext, buildId: string, templates: ReadonlyMap<string, { row: TemplateRow; provenance: ProvenanceReference }>): Observation {
  const candidates: Candidate[] = [], gaps: Gap[] = [];
  const geometry = new Map(context.mapGeometry.regions.map((row, index) => [row.source.componentInstanceId, { row, index }]));
  for (const [index, row] of context.world.regions.entries()) {
    const order = row.source.componentInstanceId;
    const join = order === null ? undefined : geometry.get(order);
    if (order !== null) geometry.delete(order);
    if (!row.source.activeInHierarchy || !row.source.enabled || row.regionTemplate === null) continue;
    const key = "regionTemplateKey" in row && typeof row.regionTemplateKey === "string" ? row.regionTemplateKey : null;
    const template = key === null ? undefined : templates.get(key);
    const type = template?.row.gameplay.regionType.value;
    const authoredParent = template?.row.gameplay.parentMajorRegion;
    const parent = authoredParent === null ? null : authoredParent && "sourceKey" in authoredParent && templates.get(authoredParent.sourceKey)?.row.gameplay.regionType.value === 1 ? authoredParent.sourceKey : undefined;
    const provenance = [pointer(context.worldReference, `/regions/${index}`)];
    if (join) provenance.push(pointer(context.mapGeometryReference, `/regions/${join.index}`));
    const colliders = join?.row.colliders;
    // Native RegionCollider uses one Collider. The reviewed primitive observations have exactly one.
    const collider = colliders?.length === 1 ? colliders[0] : undefined;
    if (join?.row.source.activeInHierarchy && (colliders?.length === 0 || collider?.enabled === false)) continue;
    const volume = collider?.shape ? nativeRegionVolume(collider.shape) : null;
    const identity = order === null ? undefined : context.sourceByComponent.get(order);
    if (order === null || key === null || !template || !row.regionTemplate.name || (type !== 0 && type !== 1) || (type === 0 && parent === undefined) || !join?.row.source.activeInHierarchy || !volume || !identity) {
      gaps.push({ type, parent, provenance });
      continue;
    }
    candidates.push({ key, name: row.regionTemplate.internalName, order, type, parent, regionId: jsonHash(["region", buildId, identity.sourceId]), volume, provenance: [...provenance, template.provenance] });
  }
  for (const { row, index } of geometry.values()) if (row.source.activeInHierarchy && row.colliders.some(collider => collider.enabled)) {
    gaps.push({ type: undefined, parent: undefined, provenance: [pointer(context.mapGeometryReference, `/regions/${index}`)] });
  }
  return { candidates, gaps, provenance: [pointer(context.worldReference, "/regions"), pointer(context.mapGeometryReference, "/regions")] };
}

/** The zone of each overworld placement. A scene number can change between builds, so the caller names the overworld. */
export function assignOverworldZones(placements: readonly NormalizedPlacement[], contexts: readonly SceneContext[], buildId: string, overworld: number, canonical: Canonical, reference: ArtifactReference): void {
  if (canonical.schemaVersion !== "compendium.canonical.v8") return;
  const templates = new Map(canonical.regions.map((row, index) => [row.sourceKey, { row, provenance: pointer(reference, `/regions/${index}`) }]));
  // Outside every major region, the game uses the default region of the scene. It names the asset, which ends in "_REGION".
  const defaultName = canonical.scenes.find((scene) => scene.nativeId === overworld)?.gameplay?.defaultRegionName;
  const defaultTemplate = typeof defaultName === "string" ? [...templates].find(([key]) => `${key}_REGION` === defaultName) : undefined;
  if (typeof defaultName === "string" && !defaultTemplate) throw new Error(`The overworld's default region ${defaultName} matches no region of the scan.`);
  const fallback = defaultTemplate?.[1].row.gameplay.regionType.value === 1 ? { key: defaultTemplate[0], provenance: [defaultTemplate[1].provenance] } : null;
  const bySource = new Map<string, Observation[]>();
  for (const context of contexts) {
    if (context.sceneNativeId !== overworld || context.world.schemaVersion !== "compendium.world-sources.v12") continue;
    const observation = observe(context, buildId, templates);
    for (const source of context.sourceById.keys()) {
      let observations = bySource.get(source);
      if (!observations) bySource.set(source, observations = []);
      observations.push(observation);
    }
  }
  let placed = 0, zoned = 0;
  for (const placement of placements) {
    if (placement.sceneNativeId !== overworld || placement.mapPosition === null) continue;
    const observations = new Set(placement.sourceIds.flatMap(source => bySource.get(source) ?? []));
    let zone: NormalizedPlacementZone | undefined;
    for (const observation of observations) {
      const { inputs, ...selection } = selectOverworldRegion(placement.worldPosition, observation.candidates, observation.gaps, fallback);
      const provenance = [...inputs, ...observation.provenance, ...placement.provenance];
      if (zone === undefined) zone = { ...selection, provenance };
      else if (zone.majorKey !== selection.majorKey || zone.minorKey !== selection.minorKey || zone.majorRegionId !== selection.majorRegionId || zone.minorRegionId !== selection.minorRegionId) {
        zone = { majorKey: null, majorRegionId: null, minorKey: null, minorRegionId: null, method: "unknown", provenance: [...zone.provenance, ...provenance] };
        break;
      }
    }
    placed++;
    if (zone && zone.majorKey !== null) zoned++;
    placement.zone = zone ?? { majorKey: null, majorRegionId: null, minorKey: null, minorRegionId: null, method: "unknown", provenance: placement.provenance };
  }
  // Without zones, every zone page would lose its creatures and quests.
  if (placed > 0 && zoned === 0) throw new Error(`None of the ${placed} overworld placements lies in a zone. Check scene ${overworld} and its regions.`);
}
