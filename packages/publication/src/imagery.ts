import type { Database } from "bun:sqlite";
import { readFile } from "node:fs/promises";
import { canonicalJson } from "@afallon/contracts";
import { CatalogImagerySchema } from "@afallon/contracts/catalog";
import { Assert } from "typebox/value";
import { ArtifactStore, type ObjectWriteProtection } from "@afallon/artifacts";
import { queryCatalogImagery } from "@afallon/catalog";
import { PublicTileLayerSchema, StaticImagerySchema, type PublicTileLayer, type StaticImagery } from "@afallon/contracts/public";
import { writeStaticJson, type GeneratedStaticResource } from "./resources";

export interface GeneratedImageryResource {
  mapSpaceId: string;
  resource: GeneratedStaticResource<StaticImagery>;
}

function contentAddressedLayer(layer: PublicTileLayer): StaticImagery["layers"][number] {
  return {
    ...layer,
    tiles: layer.tiles.map((tile) => ({ ...tile, url: `assets/${tile.sha256}.webp`, schemaId: "image/webp" })),
  };
}

/** @param published map imagery of the accepted publication, whose captured layers complete the catalog's own */
export async function generateImageryResources(db: Database, store: ArtifactStore, published: readonly StaticImagery[] = [], protection?: ObjectWriteProtection): Promise<GeneratedImageryResource[]> {
  const imagery = queryCatalogImagery(db);
  const mapIds = [...new Set(imagery.records.map((record) => record.mapSpaceId))].sort();
  const unknown = published.filter((entry) => !mapIds.includes(entry.mapSpaceId));
  if (unknown.length) throw new Error(`The catalog has no imagery for ${unknown.map((entry) => entry.mapSpaceId).join(", ")}, so its published layers cannot be carried over.`);
  const result: GeneratedImageryResource[] = [];
  for (const mapSpaceId of mapIds) {
    const rows = imagery.records.filter((record) => record.mapSpaceId === mapSpaceId);
    const layers: StaticImagery["layers"] = [];
    const shown = published.filter((entry) => entry.mapSpaceId === mapSpaceId).flatMap((entry) => entry.layers);
    for (const row of rows) {
      Assert(PublicTileLayerSchema, row.metadata);
      const own = contentAddressedLayer(row.metadata), same = shown.find((layer) => layer.kind === "game-map" && canonicalJson(layer) === canonicalJson(own));
      if (same) {
        for (const tile of same.tiles) await store.verify({ sha256: tile.sha256, bytes: tile.bytes });
        layers.push(same);
        continue;
      }
      await store.verify({ sha256: row.sha256, bytes: row.bytes });
      const registration: unknown = JSON.parse(await readFile(store.objectPath(row.sha256), "utf8"));
      Assert(CatalogImagerySchema, registration);
      if (registration.buildId !== imagery.buildId || canonicalJson(registration.layer) !== canonicalJson(row.metadata)) throw new Error(`Imagery object differs from sealed catalog metadata: ${row.assetId}.`);
      for (const input of registration.inputs) await store.verify(input);
      if (row.metadata.mapSpaceId !== mapSpaceId || row.metadata.kind !== row.kind) throw new Error(`Imagery registration mismatch: ${row.assetId}.`);
      for (const tile of row.metadata.tiles) await store.verify({ sha256: tile.sha256, bytes: tile.bytes });
      layers.push(own);
    }
    const carried = shown.filter((layer) => layer.kind === "captured");
    if (carried.length && layers.some((layer) => layer.kind === "captured")) throw new Error(`The catalog already has captured imagery for ${mapSpaceId}.`);
    for (const layer of carried) {
      for (const tile of layer.tiles) await store.verify({ sha256: tile.sha256, bytes: tile.bytes });
      layers.push(layer);
    }
    layers.sort((left, right) => left.kind.localeCompare(right.kind) || left.id.localeCompare(right.id));
    const gameLayer = layers.find((layer) => layer.kind === "game-map");
    if (!gameLayer) throw new Error(`Published map has no default game imagery: ${mapSpaceId}.`);
    const value: StaticImagery = {
      schemaVersion: "compendium.static-imagery.v2",
      buildId: imagery.buildId,
      catalogId: imagery.catalogId,
      mapSpaceId,
      defaultLayerId: gameLayer.id,
      layers,
    };
    Assert(StaticImagerySchema, value);
    result.push({ mapSpaceId, resource: await writeStaticJson(store, value.schemaVersion, value, protection) });
  }
  return result;
}
