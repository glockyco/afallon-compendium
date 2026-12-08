import { expect, test } from "bun:test";
import worker from "./not-found";

const page = "<title>Page Not Found | Afallon Wiki</title>";
const assets = (status = 200) => ({
  fetch: async (input: Request | string | URL) => {
    const url = new URL(input instanceof Request ? input.url : input);
    return url.pathname === "/404" && status === 200
      ? new Response(page, { headers: { "Cache-Control": "public, max-age=31536000, immutable", ETag: "\"x\"", "X-Content-Type-Options": "nosniff" } })
      : new Response("missing", { status: 404 });
  },
});

test("a missing hashed file gets the 404 page without a cacheable policy", async () => {
  const response = await worker.fetch(new Request("https://example.test/_app/immutable/chunks/missing.js"), { ASSETS: assets() });
  expect(response.status).toBe(404);
  expect(response.headers.get("cache-control")).toBe("no-store");
  expect(response.headers.get("etag")).toBeNull();
  expect(response.headers.get("x-content-type-options")).toBe("nosniff");
  expect(await response.text()).toBe(page);
});

test("a HEAD request gets the headers without a body", async () => {
  const response = await worker.fetch(new Request("https://example.test/missing", { method: "HEAD" }), { ASSETS: assets() });
  expect(response.status).toBe(404);
  expect(await response.text()).toBe("");
});

test("a missing 404 page still answers 404 without caching", async () => {
  const response = await worker.fetch(new Request("https://example.test/missing"), { ASSETS: assets(500) });
  expect(response.status).toBe(404);
  expect(response.headers.get("cache-control")).toBe("no-store");
});
