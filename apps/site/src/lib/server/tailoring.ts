import type { PublicSkill } from '@afallon/contracts/public';
import type { LoadedMapData, MapDataLoader } from '../map-data';
import { cumulativeExperience } from '../detail/level-curve';
import { npcStatAmount } from '../detail/npc-stats';
import { listText, nameOf } from '../format';

// Show the road between both towns. World north is positive Y, while SVG rows run down the screen.
export function stationView(map: LoadedMapData, ids: Array<string | undefined>, layout: 'overview' | 'paired' = 'overview') {
  const layer = map.imagery?.layers.find((row) => row.kind === 'game-map');
  if (!layer) return;
  const scale = 2 ** layer.maxZoom;
  const points = ids.flatMap((id, index) => {
    const spot = map.placements.find((row) => row.placementId === id);
    return spot ? [{ index, x: spot.position[0] * scale, y: -spot.position[1] * scale }] : [];
  });
  if (!points.length) return;
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const minWidth = Math.max(960, Math.max(...xs) - Math.min(...xs) + 540);
  const minHeight = Math.max(500, Math.max(...ys) - Math.min(...ys) + 320);
  // Expand in map space before choosing tiles. SVG imagery and HTML markers share one coordinate system.
  const unit = Math.ceil(Math.max(minWidth / 16, minHeight / 9));
  const width = layout === 'paired' ? unit * 16 : minWidth;
  const height = layout === 'paired' ? unit * 9 : minHeight;
  const left = Math.round((Math.min(...xs) + Math.max(...xs) - width) / 2);
  const top = Math.round((Math.min(...ys) + Math.max(...ys) - height) / 2);
  const size = layer.tileSize;
  const tiles = layer.tiles.flatMap((tile) => {
    if (tile.z !== layer.maxZoom || tile.state === 'empty') return [];
    const x = tile.x * size - left;
    const y = -(tile.y + 1) * size - top;
    if (x >= width || x + size <= 0 || y >= height || y + size <= 0) return [];
    return [{ x, y, size, path: new URL(tile.url).pathname }];
  });
  if (!tiles.length) return;
  const markers = points.map(({ index, x, y }) => ({
    index, x: 100 * (x - left) / width, y: 100 * (y - top) / height,
  }));
  return { tiles, markers, width, height };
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
  const stats = hem.document.facts.enchanting?.tiers[0]?.stats;
  if (!first?.learnedByDefault || !next?.learnedByDefault || !cloth || !bolts || !xp || !level || !stats ||
      !skill.curve || cloth.counterpart.key === null || bolts.counterpart.key !== bolt.document.ref.key ||
      first.ranks[0]?.requiredLevel !== 1 || first.product?.count !== 1 || first.materials.length !== 1 ||
      next.materials.length !== 1 || cloth.counterpart.slug !== 'linen-cloth') return;
  const total = cumulativeExperience(skill.curve)[level];
  const full = first.ranks[0].bands.find((band) => band.band === 'full');
  const crafts = total && full && (full.to === undefined || full.to >= level - 1) ? Math.ceil(total / xp) : undefined;
  const world = await loader.loadMap('world-surface');
  const places = station.document.places.map(({ label, mapSpaceId }) => ({ label, mapSpaceId }));
  const overview = stationView(world, station.document.places.map((place) =>
    place.mapSpaceId === world.mapSpaceId ? place.placementIds[0] : undefined));
  return {
    station: station.document.ref, places, overview, cloth, bolt: bolt.document.ref, hem: hem.document.ref,
    xp, level, cost: bolts.count, crafts,
    bonus: listText(stats.map(({ stat, amount, isPercent }) => npcStatAmount(amount, isPercent) + ' ' + nameOf(stat))),
  };
}

export type TailoringGuide = Awaited<ReturnType<typeof loadTailoring>>;
