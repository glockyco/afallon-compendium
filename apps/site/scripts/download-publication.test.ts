import { afterEach, beforeEach, expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { downloadPublication } from "./download-publication";
import { packArchives } from "./release-data";

const sha256 = (text: string) => createHash("sha256").update(text).digest("hex");
let root: string, source: string;
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "afallon-download-")); source = join(root, "source");
  for (const folder of ["source/assets", "source/resources", "packed"]) mkdirSync(join(root, folder), { recursive: true });
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

function addPages(text: string): string {
  writeFileSync(join(source, "publication.json"), text);
  return sha256(text);
}

test("uploads the map pictures again only when they change", () => {
  const picture = join(source, "assets", `${sha256("one")}.webp`);
  writeFileSync(picture, "one");
  const first = packArchives(source, addPages("{}"), "data-1", join(root, "packed"));
  expect(first.packed.length).toBe(2);

  const second = packArchives(source, addPages('{"new":1}'), "data-2", join(root, "packed"), first.data);
  expect(second.data.archives.map(({ release }) => release)).toEqual(["data-1", "data-2"]);
  expect(second.packed).toEqual([join(root, "packed", "pages.tar.gz")]);

  writeFileSync(join(source, "assets", `${sha256("two")}.webp`), "two");
  const third = packArchives(source, sha256('{"new":1}'), "data-3", join(root, "packed"), second.data);
  expect(third.data.archives.map(({ release }) => release)).toEqual(["data-3", "data-2"]);
});

test("repeats a failed download and selects nothing when the archive is not the recorded one", async () => {
  writeFileSync(join(source, "assets", `${sha256("one")}.webp`), "one");
  const { data } = packArchives(source, addPages("{}"), "data-1", join(root, "packed"));
  const requests: string[] = [];
  const server = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch(request) {
    const { pathname } = new URL(request.url);
    requests.push(pathname);
    if (requests.length === 1) return new Response("busy", { status: 503 });
    return new Response(pathname.endsWith("/pages.tar.gz") ? "damaged" : readFileSync(join(root, "packed", pathname.split("/").at(-1)!)));
  } });
  const target = join(root, "target");
  try {
    await expect(downloadPublication(target, data, server.url.origin, 1)).rejects.toThrow("pages.tar.gz in 4 attempts");
    expect(requests.slice(0, 3)).toEqual(["/data-1/map-pictures.tar.gz", "/data-1/map-pictures.tar.gz", "/data-1/pages.tar.gz"]);
    expect(existsSync(join(target, "selected.json"))).toBe(false);
  } finally { server.stop(true); }
});
