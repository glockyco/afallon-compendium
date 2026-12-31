import { Assert } from "typebox/value";
import { SceneCatalogSchema, type SceneCatalog } from "./map"
import type { WorldInventory } from "../raw/world-inventory"

type BuildScene = WorldInventory["buildScenes"][number];
type DatabaseScene = WorldInventory["databaseScenes"][number];
type BuildMatch = { buildIndex: number; path: string };

function pathBasename(path: string): string {
  const separator = Math.max(path.lastIndexOf("/"), path.lastIndexOf("\\"));
  const basename = separator < 0 ? path : path.slice(separator + 1);
  return basename.endsWith(".unity") ? basename.slice(0, -".unity".length) : basename;
}

export function collectSceneCatalog(buildId: string, inventory: WorldInventory): SceneCatalog {
  const buildMatchesByEntryName = new Map<string, BuildMatch[]>();
  const buildScenes = inventory.buildScenes.map((scene: BuildScene) => {
    const nativeIds: number[] = [];
    if (scene.path !== null) {
      const entryName = pathBasename(scene.path);
      const matches = buildMatchesByEntryName.get(entryName);
      if (matches === undefined) buildMatchesByEntryName.set(entryName, [{ buildIndex: scene.buildIndex, path: scene.path }]);
      else matches.push({ buildIndex: scene.buildIndex, path: scene.path });
    }
    return {
      buildIndex: scene.buildIndex,
      path: scene.path,
      pathError: scene.pathError,
      nativeIds,
    };
  });

  const scenes: SceneCatalog["scenes"] = [];
  const databaseRecordsByEntryName = new Map<string, number[]>();
  for (const row of inventory.databaseScenes as readonly DatabaseScene[]) {
    if (row.nativeId === null) {
      scenes.push({
        sourceKey: row.sourceKey,
        nativeId: null,
        entryName: null,
        displayName: null,
        sourceFieldPath: row.sourceFieldPath,
        state: "unavailable",
        buildMatches: [],
      });
      continue;
    }

    const entryName = row.fields.entryName;
    const displayName = row.fields.entryDisplayName;
    const matches = entryName === null ? [] : (buildMatchesByEntryName.get(entryName) ?? []);
    if (entryName !== null) {
      const nativeIds = databaseRecordsByEntryName.get(entryName);
      if (nativeIds === undefined) databaseRecordsByEntryName.set(entryName, [row.nativeId]);
      else nativeIds.push(row.nativeId);
    }
    scenes.push({
      sourceKey: row.sourceKey,
      nativeId: row.nativeId,
      entryName,
      displayName,
      sourceFieldPath: row.sourceFieldPath,
      state: matches.length === 0 ? "unmatched" : matches.length === 1 ? "matched" : "ambiguous",
      buildMatches: matches.map(match => ({ buildIndex: match.buildIndex, path: match.path })),
    });
  }

  for (const buildScene of buildScenes) {
    if (buildScene.path === null) continue;
    const entryName = pathBasename(buildScene.path);
    const nativeIds = databaseRecordsByEntryName.get(entryName);
    if (nativeIds === undefined) continue;
    for (const nativeId of nativeIds) {
      if (!buildScene.nativeIds.includes(nativeId)) buildScene.nativeIds.push(nativeId);
    }
  }

  let matchedScenes = 0;
  let unmatchedScenes = 0;
  let ambiguousScenes = 0;
  let unavailableScenes = 0;
  for (const scene of scenes) {
    if (scene.state === "matched") matchedScenes++;
    else if (scene.state === "unmatched") unmatchedScenes++;
    else if (scene.state === "ambiguous") ambiguousScenes++;
    else unavailableScenes++;
  }
  let unclaimedBuildScenes = 0;
  let sharedBuildScenes = 0;
  for (const scene of buildScenes) {
    if (scene.nativeIds.length === 0) unclaimedBuildScenes++;
    else if (scene.nativeIds.length > 1) sharedBuildScenes++;
  }
  const catalog: SceneCatalog = {
    schemaVersion: "compendium.scene-catalog.v1",
    buildId,
    scenes,
    buildScenes,
    summary: {
      databaseScenes: scenes.length,
      matchedScenes,
      unmatchedScenes,
      ambiguousScenes,
      unavailableScenes,
      buildScenes: buildScenes.length,
      unclaimedBuildScenes,
      sharedBuildScenes,
    },
  };
  Assert(SceneCatalogSchema, catalog);
  return catalog;
}
