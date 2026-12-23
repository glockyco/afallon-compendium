import type { MapDataLoader } from '../map-data';
import type { StationAreas } from '../station-places';

const builds = new WeakMap<MapDataLoader, Promise<StationAreas>>();

export function stationAreas(loader: MapDataLoader): Promise<StationAreas> {
  const existing = builds.get(loader);
  if (existing) return existing;
  const build = readAreas(loader);
  builds.set(loader, build);
  return build;
}

async function readAreas(loader: MapDataLoader): Promise<StationAreas> {
  const { entries } = await loader.loadIndexes();
  const ids = new Set<string>();
  for (const { ref } of entries) {
    if (ref.kind !== 'craftingStations' || !ref.slug) continue;
    const page = await loader.loadPageForRef(ref);
    if (page.kind === 'craftingStations') for (const group of page.document.places) {
      for (const id of group.placementIds) ids.add(id);
    }
  }
  const owners = new Map<string, string | null>();
  for (const { ref } of entries) {
    if (ref.kind !== 'places' || !ref.slug || !ref.key.startsWith('regions:')) continue;
    const page = await loader.loadPageForRef(ref);
    if (page.kind !== 'places' || !page.document.parent) continue;
    for (const id of page.document.space?.placementIds ?? []) {
      if (!ids.has(id)) continue;
      // Conflicting area assignments need a field check. Never guess from a name.
      const owner = owners.get(id);
      owners.set(id, owner === undefined || owner === ref.name ? ref.name : null);
    }
  }
  const areas: StationAreas = {};
  for (const [id, name] of owners) if (name) areas[id] = name;
  return areas;
}
