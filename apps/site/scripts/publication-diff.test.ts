import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "bun:test";
import { assertReviewedPublication, comparePublications } from "./publication-diff";

interface Place { name: string; slug: string; key: string; placeType: string; art: boolean; ranged: boolean }
const art = { url: "art/place.webp" };
const baselineId = "a".repeat(64), candidateId = "b".repeat(64);

function places(places: Place[]) {
  const resources = new Map<string, unknown>();
  const entries = places.map(({ key, name, slug, art: illustrated, placeType, ranged }) => {
    const ref = { key, kind: "places", name, slug };
    const level = ranged ? { min: 1, max: 30 } : undefined;
    const path = `documents/${slug}`;
    resources.set(path, { document: { ref, art: illustrated ? { artwork: art } : {}, facts: { placeType, levelRange: level } } });
    return { ref, level, document: { path } };
  });
  resources.set("search", { entries });
  resources.set("places", { rows: entries.map(({ ref }) => ({ ref, values: {}, facets: {} })) });
  return { resources, publication: { world: { label: "Afallon" }, kinds: [{ kind: "places", route: "places", list: true, pages: true }], search: [{ path: "search" }], lists: { places: [{ path: "places" }] } } };
}

const zones = ["Coalway Woods", "Coalway Swamp", "Chillwind Heights"];
const oldPlaces: Place[] = Array.from({ length: 17 }, (_, i) => ({
  name: zones[i] ?? `Place ${i}`, slug: `place-${i}`, key: `scenes:${i}`, placeType: "zone", art: true, ranged: true,
}));
const baselinePlaces: Place[] = [...oldPlaces,
  ...Array.from({ length: 5 }, (_, i) => ({ name: `Dungeon ${i}`, slug: `dungeon-${i}`, key: `scenes:${i + 17}`, placeType: "dungeon", art: true, ranged: true })),
  { name: "Afallon", slug: "afallon", key: "scenes:47", placeType: "zone", art: true, ranged: true },
  ...Array.from({ length: 9 }, (_, i) => ({ name: `Interior ${i}`, slug: `interior-${i}`, key: `scenes:${i + 22}`, placeType: "zone", art: true, ranged: false })),
];
const releasedPlaces = [...baselinePlaces, ...Array.from({ length: 83 }, (_, i) => ({
  name: i < zones.length ? `${zones[i]} (Overworld Zone)` : `Area ${i}`, slug: `area-${i}`, key: `regions:${i}`,
  placeType: i < zones.length ? "zone" : "region", art: false, ranged: i < 55,
}))];

test("the release growth fails review without an exact explanation for every change", () => {
  const baseline = places(baselinePlaces), candidate = places(releasedPlaces);
  const options = { legacyHome: true };
  const report = comparePublications(baseline, baselineId, candidate, candidateId, options);
  expect(report.baseline.home.places).toEqual({ entries: 17, initial: 8, withoutArtwork: 0 });
  expect(report.candidate.home.places).toEqual({ entries: 72, initial: 8, withoutArtwork: 55 });
  expect([report.baseline.pages.places, report.candidate.pages.places]).toEqual([32, 115]);
  expect(report.qualifiedPlaceNames.map((duplicate) => duplicate.title)).toEqual([...zones].sort());
  const folder = mkdtempSync(join(tmpdir(), "afallon-publication-diff-"));
  try {
    expect(() => assertReviewedPublication(report, folder)).toThrow("unexplained differences");
    expect(JSON.parse(readFileSync(join(folder, "publication-diff.json"), "utf8"))).toEqual(report);
    expect(readFileSync(join(folder, "publication-diff.md"), "utf8")).toContain("places: 0 to 55 without artwork");
    const changes = report.differences.map(({ id, sha256 }) => ({ id, sha256, reason: "Fixture: this release explicitly introduces the named places." }));
    const allow = { baseline: baselineId, candidate: candidateId, changes };
    assertReviewedPublication(comparePublications(baseline, baselineId, candidate, candidateId, { ...options, allow }), folder);
    expect(() => assertReviewedPublication(comparePublications(baseline, baselineId, candidate, candidateId, {
      ...options, allow: { ...allow, changes: changes.filter((change) => change.id !== "qualified zone names:places") },
    }), folder)).toThrow("1 unexplained differences");
    for (const invalid of [{ ...allow, candidate: baselineId }, { ...allow, changes: [...changes, changes[0]] },
      { ...allow, changes: [{ ...changes[0], sha256: "c".repeat(64) }, ...changes.slice(1)] },
      { ...allow, changes: [{ ...changes[0], reason: " " }, ...changes.slice(1)] }]) {
      expect(() => assertReviewedPublication(comparePublications(baseline, baselineId, candidate, candidateId, { ...options, allow: invalid }), folder)).toThrow("1 allowance errors");
    }
  } finally { rmSync(folder, { recursive: true, force: true }); }
});

test("review compares deployed reader output even when publication data did not change", () => {
  const graph = places(releasedPlaces);
  const deployed = comparePublications(graph, baselineId, graph, baselineId, { legacyHome: true }).candidateReader;
  const report = comparePublications(graph, baselineId, graph, baselineId, { deployedBaseline: deployed });
  const differences = new Map(report.differences.map(({ id, details }) => [id, details]));
  expect(differences.get("home entries:places")).toEqual({ before: 72, after: 20 });
  expect(differences.get("list visible entries:places")).toEqual({ before: 115, after: 34 });
  expect(differences.get("home entries without artwork:places")).toEqual({ before: 55, after: 3 });
  expect(differences.get("search map links:places")).toContainEqual({ route: "/places/area-3/", before: true, after: false });
  expect(() => comparePublications(graph, candidateId, graph, candidateId, { deployedBaseline: deployed })).toThrow("does not match the baseline publication");
});

test("review records both the previous and current redirect destinations", () => {
  const graph = places(oldPlaces.slice(0, 3));
  const before = { ...graph, publication: { ...graph.publication, placeMerges: [{ previousRegionSlug: "old-place", canonicalSlug: "place-0" }] } };
  const after = { ...graph, publication: { ...graph.publication, placeMerges: [{ previousRegionSlug: "old-place", canonicalSlug: "place-1" }] } };
  const report = comparePublications(before, baselineId, after, candidateId);
  expect(report.differences.find(({ id }) => id === "redirects:places")?.details).toEqual({
    before: [{ from: "/places/old-place/", to: "/places/place-0/" }],
    after: [{ from: "/places/old-place/", to: "/places/place-1/" }],
  });
});

test("a route swap, level loss, and duplicate visible title are not hidden by unchanged totals", () => {
  const before = places(oldPlaces.slice(0, 3));
  const current = [oldPlaces[0]!, { ...oldPlaces[1]!, ranged: false, art: false }, { ...oldPlaces[2]!, slug: "new-path", name: zones[0]! }];
  const report = comparePublications(before, baselineId, places(current), candidateId);
  const differences = new Map(report.differences.map((entry) => [entry.id, entry.details]));
  expect(report.candidate.pages).toEqual(report.baseline.pages);
  expect(differences.get("page changes:places")).toEqual({
    added: [{ key: "scenes:2", route: "/places/new-path/", title: zones[0]! }],
    removed: [{ key: "scenes:2", route: "/places/place-2/", title: zones[2]! }],
  });
  expect(differences.get("newly missing level:places")).toEqual([{ key: "scenes:1", title: zones[1]! }]);
  expect(differences.get("newly missing artwork:places")).toEqual([{ key: "scenes:1", title: zones[1]! }]);
  expect(report.duplicateTitles.places?.[0]?.pages.map(({ key }) => key)).toEqual(["scenes:2", "scenes:0"]);
});
