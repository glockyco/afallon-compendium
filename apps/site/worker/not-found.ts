// Cloudflare runs this Worker only when no static file matches the request. Static files never reach it.
// `_headers` gives hashed folders a year-long immutable cache and would apply it to a static 404 as well, so a
// browser could keep a 404 for a file that a later deployment adds. This answer is never stored.

export interface Env {
  ASSETS: { fetch(input: Request | string | URL): Promise<Response> };
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const page = await env.ASSETS.fetch(new Request(new URL("/404", request.url), { method: "GET" }));
    if (!page.ok) return new Response("Not Found", { status: 404, headers: { "Cache-Control": "no-store", "Content-Type": "text/plain; charset=utf-8" } });
    const headers = new Headers(page.headers);
    headers.set("Cache-Control", "no-store");
    headers.delete("ETag");
    return new Response(request.method === "HEAD" ? null : page.body, { status: 404, headers });
  },
};
