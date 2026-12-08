// Give build-scene targets the usable cross-scene doorway with the lowest transition ID.
// A scene without one is entered at its authored start.
// usage: bun tools/update/author-scan-arrivals.ts CATALOG_SQLITE SCAN_PLAN...
import { Database } from "bun:sqlite";
import { doorwaysSql, type Doorway } from "./scan-arrival-doorways";

export async function authorScanArrivals(catalogPath: string, planPaths: readonly string[]): Promise<void> {
  const db = new Database(catalogPath, { readonly: true, strict: true });
  try {
    const doorway = db.query<Doorway, [number]>(`${doorwaysSql} AND scene = ?1 ORDER BY transition_id LIMIT 1`);
    for (const path of planPaths) {
      const plan = await Bun.file(path).json() as { targets: Array<{ kind: string; sceneNativeId: number; arrival?: unknown }> };
      for (const target of plan.targets) {
        if (target.kind !== "build-scene") continue;
        const row = doorway.get(target.sceneNativeId);
        delete target.arrival;
        if (row) target.arrival = { transitionId: row.transition_id, position: { x: row.x, y: row.y, z: row.z } };
        console.log(`${path}: scene ${target.sceneNativeId} ${row ? `doorway ${row.transition_id.slice(0, 12)}` : "start position"}`);
      }
      await Bun.write(path, `${JSON.stringify(plan, null, 2)}\n`);
    }
  } finally {
    db.close();
  }
}

if (import.meta.main) {
  const [catalogPath, ...planPaths] = Bun.argv.slice(2);
  if (!catalogPath || planPaths.length === 0) throw new Error("usage: author-scan-arrivals CATALOG_SQLITE SCAN_PLAN...");
  await authorScanArrivals(catalogPath, planPaths);
}
