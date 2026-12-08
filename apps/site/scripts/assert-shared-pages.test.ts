import { expect, test } from "bun:test";
import { sharedPageIssues } from "./assert-shared-pages";
import type { PublicationCounts } from "./publication-diff";

const homeCount = (n: number) => ({ entries: n, initial: n, withoutArtwork: 0 });
const counts: PublicationCounts = {
  publicationId: "a".repeat(64), pages: { classes: 1, places: 10, items: 62 }, searchEntries: 73,
  lists: {
    classes: { route: "classes", view: "gallery", entries: 1, visible: 1, initial: 1 },
    places: { route: "places", view: "progression", entries: 10, visible: 2, initial: 2, hasWorld: true },
    items: { route: "items", view: "table", entries: 62, visible: 61, initial: 60 },
  },
  home: { world: homeCount(0), items: homeCount(0), dungeons: homeCount(0), places: { entries: 12, initial: 8, withoutArtwork: 4 },
    classes: homeCount(0), crafting: homeCount(0), gathering: homeCount(0), guides: homeCount(0), browse: homeCount(0) },
};
const placeholder = '<span class="fallback"><svg><path d="M0 0h1"/></svg></span>';
const homeTitles = ["Abandoned Quarry (Level 1–5)", "Snowpeak", "Aradia's Camp", "Mistvale", "Blackmire Citadel", "Coalway Woods", "Abandoned Quarry (Level 1–20)", "Frostridge"];
const sections = {
  "index.html": `<input role="combobox" type="search"><section aria-labelledby="hub-places"><ul>${homeTitles.map((name, i) =>
    `<li class="place"><div class="place-art">${i % 2 ? placeholder : `<img src="/data/art/place-${i}.webp">`}</div><h3><a class="place-link">${name}</a></h3></li>`).join("")}</ul><button class="show-more">Show 4 More</button></section>`,
  "map/index.html": '<div class="map-shell"><main class="initial-loading" role="status">Loading map</main></div><h1 id="map-heading">Map</h1>',
  "classes/index.html": `<h1>Classes</h1><div class="tile">${placeholder}<span class="name">Mage</span></div><div class="result-bar"><p aria-live="polite">1 class</p></div>`,
  "places/index.html": `<h1>Places</h1><div class="place-world"><a href="/places/afallon/">Afallon</a></div>${[homeTitles[0], homeTitles[6]].map((name) => `<div class="place-name">${placeholder}<span class="name">${name}</span></div>`).join("")}`,
  "items/index.html": `<h1>Items</h1><div class="result-bar"><p aria-live="polite"><strong>61</strong> of 62 items</p></div><div class="list"><table><tbody>${'<tr><td>Item</td></tr>'.repeat(60)}</tbody></table></div><div class="sample" inert><table><tbody><tr><td>Measurement</td></tr></tbody></table></div>`,
};

test("validates initial card and row counts, full counts, and the search and map shells", () => {
  const load = (path: string) => sections[path as keyof typeof sections];
  expect(sharedPageIssues(load, counts, 73)).toEqual([]);
  const issues = sharedPageIssues((path) => {
    const page = load(path);
    if (path === "index.html") return page.replace(/Abandoned Quarry \(Level [^)]+\)/g, "Abandoned Quarry")
      .replace('<img src="/data/art/place-2.webp">', '<span class="fallback"></span>')
      .replace('<img src="/data/art/place-4.webp">', '<span class="levels">Levels 1–5</span>').replace("Show 4 More", "Show 3 More");
    if (path === "places/index.html") return page.replace(/Abandoned Quarry \(Level [^)]+\)/g, "Abandoned Quarry");
    if (path === "items/index.html") return page.replace(" of 62", " of 63").replace("<tr><td>Item</td></tr>", "");
    if (path === "map/index.html") return '<h1 id="map-heading">Map</h1>';
    return page;
  }, counts, 72);
  expect(issues).toContain('Home places: duplicate card title "Abandoned Quarry"');
  expect(issues).toContain('places/index.html: duplicate card title "Abandoned Quarry"');
  expect(issues).toContain('Home places: "Aradia\'s Camp" has neither image nor placeholder');
  expect(issues).toContain('Home places: "Blackmire Citadel" has neither image nor placeholder');
  expect(issues).toContain("Home place reveal count does not match the report");
  expect(issues).toContain("items/index.html initial rows: expected 60, found 59");
  expect(issues).toContain("items/index.html total count: expected 62, found 63");
  expect(issues).toContain("Search index entries: expected 73, found 72");
  expect(issues).toContain("Map shell: expected 1, found 0");
});
