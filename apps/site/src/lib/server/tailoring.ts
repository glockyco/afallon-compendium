import type { PublicSkill } from '@afallon/contracts/public';
import type { LoadedMapData, MapDataLoader } from '../map-data';
import { cumulativeExperience } from '../detail/level-curve';

// Keep only the captured tiles visible in a 384 × 216 view centred on the station.
// World north is positive Y, while SVG rows run down the screen.
export function stationView(map: LoadedMapData, id: string | undefined) {
  const spot = map.placements.find((row) => row.placementId === id);
  const layer = map.imagery?.layers.find((row) => row.kind === 'captured');
  if (!spot || !layer) return [];
  const scale = 2 ** layer.maxZoom;
  const size = layer.tileSize;
  return layer.tiles.flatMap((tile) => {
    if (tile.z !== layer.maxZoom || tile.state === 'empty') return [];
    const x = tile.x * size - spot.position[0] * scale;
    const y = spot.position[1] * scale - (tile.y + 1) * size;
    if (x >= 192 || x + size <= -192 || y >= 108 || y + size <= -108) return [];
    return [{ x, y, size, path: new URL(tile.url).pathname }];
  });
}

export async function loadTailoring(skill: PublicSkill, loader: Pick<MapDataLoader, 'loadDocument' | 'loadMap'>) {
  const [station, bolt, hem] = await Promise.all([
    loader.loadDocument('craftingStations', 'tailoring'),
    loader.loadDocument('items', 'bolt-of-linen'),
    loader.loadDocument('items', 'linen-warding-hem'),
  ]);
  if (station.kind !== 'craftingStations' || bolt.kind !== 'items' || hem.kind !== 'items') return;
  const first = bolt.document.crafting;
  const next = hem.document.crafting;
  const cloth = first?.materials[0];
  const bolts = next?.materials[0];
  const xp = first?.ranks[0]?.baseExperience;
  const level = next?.ranks[0]?.requiredLevel;
  if (!first?.learnedByDefault || !next?.learnedByDefault || !cloth || !bolts || !xp || !level ||
      !skill.curve || cloth.counterpart.key === null || bolts.counterpart.key !== bolt.document.ref.key ||
      first.ranks[0]?.requiredLevel !== 1 || first.product?.count !== 1 || first.materials.length !== 1 ||
      next.materials.length !== 1 || cloth.counterpart.slug !== 'linen-cloth') return;
  const total = cumulativeExperience(skill.curve)[level];
  const full = first.ranks[0].bands.find((band) => band.band === 'full');
  const crafts = total && full && (full.to === undefined || full.to >= level - 1) ? Math.ceil(total / xp) : undefined;
  const world = await loader.loadMap('world-surface');
  const places = station.document.places.map(({ label, mapSpaceId, placementIds }) => ({
    label, mapSpaceId, tiles: mapSpaceId === world.mapSpaceId ? stationView(world, placementIds[0]) : [],
  }));
  return {
    station: station.document.ref, places, cloth, bolt: bolt.document.ref, hem: hem.document.ref,
    xp, level, cost: bolts.count, crafts,
  };
}

export type TailoringGuide = Awaited<ReturnType<typeof loadTailoring>>;
