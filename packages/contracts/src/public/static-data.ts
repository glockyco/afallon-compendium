// How a page reads the published files. The browser needs this code, so nothing here imports a schema at runtime.
import { PUBLIC_MARKER_CATEGORY_LABELS } from "./marker-categories";
import type { PublicEssentialPlacement, PublicPlacement, StaticRootManifest } from "./resources";
import type { StaticUpdate } from "./updates";

export const PUBLICATION_SCHEMA_VERSION = "compendium.publication.v15";

export function expandEssentialPlacement(value: PublicEssentialPlacement, mapSpaceId: string, itemSets: readonly (readonly string[])[]): PublicPlacement {
  const [placementId, position, height, label, categories, entityKeys, itemSet, level, travelEnabled, areaRadius, alternative] = value;
  const itemKeys = itemSet === null ? [] : itemSets[itemSet];
  if (itemKeys === undefined) throw new Error(`Placement ${placementId} names the missing item set ${itemSet}.`);
  const areas: PublicPlacement["areas"] = areaRadius === null ? [] : [Array.from({ length: 48 }, (_, index) => {
    const angle = index * Math.PI * 2 / 48;
    return [position[0] + areaRadius * Math.cos(angle), position[1] + areaRadius * Math.sin(angle)];
  })];
  return { placementId, mapSpaceId, position, height, label, categories, entityKeys, itemKeys: [...itemKeys],
    ...(level === null ? {} : { level }), ...(alternative === null ? {} : { alternative }), ...(travelEnabled === null ? {} : { travelEnabled }), searchText: [label, ...categories.map((category) => PUBLIC_MARKER_CATEGORY_LABELS[category])].join(" "), areas, movement: [] };
}

export interface StaticIdentityContract {
  buildId: string;
  catalogId: string;
}

export function assertStaticResourceIdentity(expected: StaticIdentityContract, resource: StaticIdentityContract): void {
  if (resource.buildId !== expected.buildId) throw new Error(`Static resource build mismatch: expected ${expected.buildId}, received ${resource.buildId}.`);
  if (resource.catalogId !== expected.catalogId) throw new Error(`Static resource catalog mismatch: expected ${expected.catalogId}, received ${resource.catalogId}.`);
}

export function assertUpdateResourceIdentity(root: StaticRootManifest, entry: NonNullable<StaticRootManifest["updates"]>[number], value: StaticUpdate): void {
  assertStaticResourceIdentity(root, value);
  for (const side of ["current", "previous"] as const) {
    assertStaticResourceIdentity(entry[side], value[side]);
    if (entry[side].version !== value[side].version) throw new Error(`Update resource ${side} release does not match the index.`);
  }
  if (value.current.buildId === value.previous.buildId) throw new Error("Update resource compares a build with itself.");
  if (value.patchNotes.title !== `Afallon ${value.current.version}`) throw new Error("Update resource names the wrong release notes.");
  if (value.current.buildId === root.buildId && (value.current.version !== root.release.version ||
    value.patchNotes.url !== root.release.patchNotes.url || value.patchNotes.date !== root.release.patchNotes.date || value.patchNotes.title !== root.release.patchNotes.title)) {
    throw new Error("Current update does not match the publication release.");
  }
}
