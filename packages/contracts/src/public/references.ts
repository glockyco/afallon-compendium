import type { EntityRef, PlacementRef, Ref } from "./documents";

export function isEntityRef(ref: Ref): ref is EntityRef { return ref.key !== null; }

// Every `EntityRef` inside a document, wherever it sits. Documents are plain JSON: any object with
// a string `key`, a `kind`, and a `name` is a reference.
export function collectRefs(value: unknown, into: EntityRef[] = []): EntityRef[] {
  if (Array.isArray(value)) { for (const item of value) collectRefs(item, into); return into; }
  if (value === null || typeof value !== "object") return into;
  const record = value as Record<string, unknown>;
  if (typeof record.key === "string" && typeof record.kind === "string" && typeof record.name === "string") into.push(record as EntityRef);
  for (const child of Object.values(record)) collectRefs(child, into);
  return into;
}

// Full placement references and compact per-place IDs both select published map spots.
// The publication graph validates each ID against its published placement set.
export function collectPlacementRefs(value: unknown, into: PlacementRef[] = []): PlacementRef[] {
  if (Array.isArray(value)) { for (const item of value) collectPlacementRefs(item, into); return into; }
  if (value === null || typeof value !== "object") return into;
  const record = value as Record<string, unknown>;
  if (typeof record.placementId === "string" && typeof record.mapSpaceId === "string" && typeof record.label === "string") into.push(record as PlacementRef);
  if (typeof record.mapSpaceId === "string" && typeof record.label === "string" && Array.isArray(record.placementIds))
    for (const placementId of record.placementIds) if (typeof placementId === "string")
      into.push({ placementId, mapSpaceId: record.mapSpaceId, label: record.label });
  for (const child of Object.values(record)) collectPlacementRefs(child, into);
  return into;
}
