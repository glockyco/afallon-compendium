import sharp from "sharp";
import { ArtifactStore, type ObjectWriteProtection } from "@afallon/artifacts";
import type { CatalogArtworkBinding, CatalogEntityRow } from "@afallon/contracts/catalog";
import type { Art, ArtRef, PublishedArtwork } from "@afallon/contracts/public";
import type { PublicationCandidateAsset } from "./selection";

export interface GeneratedArtworkResources {
  artByEntity: ReadonlyMap<string, Art>;
  assetsByPath: ReadonlyMap<string, PublicationCandidateAsset>;
}

const WIDTHS_BY_ROLE: Readonly<Record<CatalogArtworkBinding["role"], Partial<Record<keyof Art, number>>>> = {
  icon: { icon: 128 },
  // A name shows the small portrait beside it. The page of the creature shows the large one.
  portrait: { portrait: 512, portraitSmall: 128 },
  // A list shows the smallest scene picture beside a name, a tile the middle one, and the page of the place the large one.
  artwork: { artwork: 1600, artworkTile: 480, artworkSmall: 128 },
};

/** The sized artwork of every entity, and of every non-entity record that carries artwork, such as a talent bonus. */
export async function generateArtworkResources(
  store: ArtifactStore,
  entities: ReadonlyArray<Pick<CatalogEntityRow, "entityKey" | "artwork">>,
  protection?: ObjectWriteProtection,
  published?: PublishedArtwork,
): Promise<GeneratedArtworkResources> {
  const variants = new Map<string, ArtRef>();
  const carried = published && new Map<string, ArtRef>(published.pictures.map(({ source, width, picture }) => [`${source}:${width}`, picture]));
  const assetsByPath = new Map<string, PublicationCandidateAsset>();
  const artByEntity = new Map<string, Art>();
  for (const entity of entities) {
    const art: Art = {};
    for (const binding of entity.artwork) {
      if (art[binding.role]) continue;
      for (const [field, width] of Object.entries(WIDTHS_BY_ROLE[binding.role]) as Array<[keyof Art, number]>) {
        const variantKey = `${binding.sha256}:${width}`;
        let ref = variants.get(variantKey);
        if (!ref && carried) {
          ref = carried.get(variantKey);
          // The accepted publication shows no such picture, and its original is gone.
          if (!ref) continue;
          await store.verify({ sha256: ref.sha256, bytes: ref.bytes });
          variants.set(variantKey, ref);
          assetsByPath.set(ref.url, { path: ref.url, identity: { sha256: ref.sha256, bytes: ref.bytes } });
        }
        if (!ref) {
          await store.verify({ sha256: binding.sha256, bytes: binding.bytes });
          // Entity art is decorative and displayed below its encoded size, so q86 avoids a large
          // lossless penalty without a visible change. Map tiles remain lossless because they are
          // calibrated source imagery whose pixels must stay exact.
          const output = await sharp(store.objectPath(binding.sha256))
            .resize({ width })
            .webp({ quality: 86, effort: 5 })
            .toBuffer({ resolveWithObject: true });
          if (!output.info.width || !output.info.height) throw new Error(`Artwork variant has no dimensions: ${binding.assetId}.`);
          const stored = await store.putBytes(output.data, protection);
          ref = { url: `art/${stored.sha256}.webp`, sha256: stored.sha256, bytes: stored.bytes, width: output.info.width, height: output.info.height };
          variants.set(variantKey, ref);
          assetsByPath.set(ref.url, { path: ref.url, identity: { sha256: ref.sha256, bytes: ref.bytes } });
        }
        art[field] = ref;
      }
    }
    if (Object.keys(art).length > 0) artByEntity.set(entity.entityKey, art);
  }
  return { artByEntity, assetsByPath };
}
