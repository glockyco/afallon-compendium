import { afterEach, expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { downloadPublication } from "./download-publication";
import { readPublicationBaseline } from "./publication-graph";

const sha256 = (text: string) => createHash("sha256").update(text).digest("hex");
const root = mkdtempSync(join(tmpdir(), "afallon-download-"));
afterEach(() => rmSync(root, { recursive: true, force: true }));

/** Serves a publication with one resource. `answer` can replace the response to a request. */
function serve(path: (hash: string) => string, answer: (pathname: string) => Response | undefined) {
  const resource = JSON.stringify({ schemaVersion: "test.resource", rows: [] });
  const publication = JSON.stringify({ schemaVersion: "test.root", list: { path: path(sha256(resource)), schemaId: "test.resource", sha256: sha256(resource), bytes: resource.length } });
  const files: Record<string, string> = {
    "/_deployment.json": JSON.stringify({ publicationSha256: sha256(publication) }),
    "/data/publication.json": publication,
    [`/data/resources/${sha256(resource)}.json`]: resource,
  };
  const server = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch(request) {
    const { pathname } = new URL(request.url);
    return answer(pathname) ?? new Response(files[pathname] ?? "missing", { status: pathname in files ? 200 : 404 });
  } });
  return { server, origin: server.url.origin, publicationId: sha256(publication) };
}

test("repeats failed and damaged downloads and selects the complete publication", async () => {
  let requests = 0;
  const { server, origin, publicationId } = serve((hash) => `resources/${hash}.json`, (pathname) => {
    if (!pathname.startsWith("/data/resources/")) return undefined;
    requests++;
    return requests === 1 ? new Response("busy", { status: 503 }) : requests === 2 ? new Response("damaged") : undefined;
  });
  try {
    await downloadPublication(root, origin, 1);
    const selection = JSON.parse(readFileSync(join(root, "selected.json"), "utf8"));
    expect(selection.root.sha256).toBe(publicationId);
    expect(readPublicationBaseline(join(root, selection.directory)).resources.size).toBe(1);
    expect((await downloadPublication(root, origin, 1)).downloadedFiles).toBe(0);
  } finally { server.stop(true); }
});

test("selects nothing when a file stays damaged or its path leaves the folder", async () => {
  for (const [path, error] of [[(hash: string) => `resources/${hash}.json`, "Could not download"], [() => "../outside.json", "Unsafe"]] as const) {
    const { server, origin } = serve(path, (pathname) => pathname.startsWith("/data/resources/") ? new Response("damaged") : undefined);
    try {
      await expect(downloadPublication(root, origin, 1)).rejects.toThrow(error);
      expect(existsSync(join(root, "selected.json"))).toBe(false);
    } finally { server.stop(true); }
  }
});
