import { expect, test } from "bun:test";
import { assertRedirectLimit, formatRedirects, pageAddresses, parseRedirects, REDIRECT_LIMIT, updateRedirects } from "./page-redirects";

const pages = (addresses: Record<string, string | string[]>) => new Map(Object.entries(addresses).map(([address, keys]) => [address, [keys].flat()]));
const update = (before: ReturnType<typeof pages>, after: ReturnType<typeof pages>, recorded: Record<string, string> = {}) => {
  const redirects = updateRedirects(before, after, new Map(Object.entries(recorded)));
  // A deployment stages the accepted update again, after its redirects are in the record.
  expect(updateRedirects(before, after, redirects)).toEqual(redirects);
  return Object.fromEntries(redirects);
};

test("a renamed page redirects its old address", () => {
  expect(update(pages({ "/items/a/": "items:1", "/items/x/": "items:2" }), pages({ "/items/b/": "items:1", "/items/x/": "items:2" })))
    .toEqual({ "/items/a/": "/items/b/" });
});

test("a page renamed twice redirects both old addresses straight to the current one", () => {
  expect(update(pages({ "/items/b/": "items:1" }), pages({ "/items/c/": "items:1" }), { "/items/a/": "/items/b/" }))
    .toEqual({ "/items/a/": "/items/c/", "/items/b/": "/items/c/" });
});

test("a page renamed back loses the redirect that would hide it", () => {
  expect(update(pages({ "/items/c/": "items:1" }), pages({ "/items/a/": "items:1" }), { "/items/a/": "/items/c/", "/items/b/": "/items/c/" }))
    .toEqual({ "/items/b/": "/items/a/", "/items/c/": "/items/a/" });
});

test("another page cannot take the old address of a page, also not from an earlier update", () => {
  expect(() => update(pages({ "/items/a/": "items:1" }), pages({ "/items/b/": "items:1", "/items/a/": "items:2" })))
    .toThrow("/items/a/ moved to /items/b/, but items:2 now uses the old address");
  expect(() => update(pages({ "/items/b/": "items:1" }), pages({ "/items/b/": "items:1", "/items/a/": "items:2" }), { "/items/a/": "/items/b/" }))
    .toThrow("/items/a/ moved to /items/b/, but items:2 now uses the old address");
});

test("a removed page gets no redirect, and the redirects to it go away", () => {
  expect(update(pages({ "/items/b/": "items:1", "/items/x/": "items:2" }), pages({ "/items/x/": "items:2" }), { "/items/a/": "/items/b/" })).toEqual({});
  expect(() => update(pages({ "/items/x/": "items:2" }), pages({ "/items/x/": "items:2" }), { "/items/a/": "/items/typo/" })).toThrow("/items/typo/, which is not a page");
});

test("a reviewed redirect of a removed page stays and follows its destination", () => {
  expect(update(pages({ "/effects/old/": "effects:1", "/effects/b/": "effects:2" }), pages({ "/effects/c/": "effects:2" }), { "/effects/old/": "/effects/b/" }))
    .toEqual({ "/effects/old/": "/effects/c/", "/effects/b/": "/effects/c/" });
});

test("a page that joins another page redirects there, and a split page keeps its address", () => {
  expect(update(pages({ "/npcs/a/": "npcs:1", "/npcs/b/": "npcs:2" }), pages({ "/npcs/a/": ["npcs:1", "npcs:2"] }))).toEqual({ "/npcs/b/": "/npcs/a/" });
  expect(update(pages({ "/npcs/a/": ["npcs:1", "npcs:2"] }), pages({ "/npcs/a/": "npcs:1", "/npcs/b/": "npcs:2" }))).toEqual({});
});

test("addresses use the route of a kind and name the keys of every variant and version", () => {
  expect(pageAddresses({
    publication: { kinds: [{ kind: "gatheringNodes", route: "gathering-nodes" }, { kind: "npcs", route: "npcs" }] },
    resources: new Map<string, unknown>([
      ["node", { document: { ref: { key: "node:1", kind: "gatheringNodes", slug: "iron" } } }],
      ["npc", { document: { ref: { key: "npcs:1", kind: "npcs", slug: "wolf" }, variants: [{ key: "npcs:2" }], versions: [{ keys: ["npcs:3"] }] } }],
      ["search", { entries: [] }],
    ]),
  })).toEqual(pages({ "/gathering-nodes/iron/": "node:1", "/npcs/wolf/": ["npcs:1", "npcs:2", "npcs:3"] }));
});

test("the redirect file is sorted, reads back and stays within the limit of Cloudflare", () => {
  const redirects = new Map([["/items/b/", "/items/c/"], ["/items/a/", "/items/c/"]]);
  expect(formatRedirects(redirects)).toBe("/items/a/ /items/c/ 301\n/items/b/ /items/c/ 301\n");
  expect(parseRedirects(formatRedirects(redirects))).toEqual(redirects);
  expect(() => parseRedirects("# Old pages\n")).toThrow("Write this line");
  const rules = (count: number) => formatRedirects(new Map(Array.from({ length: count }, (_, index) => [`/items/${index}/`, "/items/c/"])));
  assertRedirectLimit(rules(REDIRECT_LIMIT));
  expect(() => assertRedirectLimit(rules(REDIRECT_LIMIT + 1))).toThrow("2001 redirects");
});
