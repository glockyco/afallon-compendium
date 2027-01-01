import { createHash } from "node:crypto";
import { join } from "node:path";

/** One archive of the published data. `contents` identifies the files in it, so an unchanged archive is not uploaded again. */
export interface PublishedArchive { name: string; release: string; bytes: number; sha256: string; contents: string }

/** The tracked record of the data that a commit is built from. The archives are files of public GitHub releases. */
export interface PublishedData { publicationId: string; archives: PublishedArchive[] }

export const publishedDataPath = (siteDir: string) => join(siteDir, "published-data.json");

// The map pictures are most of the data and rarely change, so they have their own archive.
export const ARCHIVES = [
  { name: "map-pictures.tar.gz", holds: (path: string) => path.startsWith("assets/") },
  { name: "pages.tar.gz", holds: (path: string) => !path.startsWith("assets/") },
] as const;

/** A file name holds the hash of its content, except for publication.json, which the publication ID names. */
export function contentsId(publicationId: string, files: readonly string[]): string {
  const names = files.map((path) => path === "publication.json" ? `${path} ${publicationId}` : path).sort();
  return createHash("sha256").update(names.join("\n")).digest("hex");
}
