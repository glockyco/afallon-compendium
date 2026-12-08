import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { canonicalJson } from "@afallon/contracts";
import { shownRowCount } from "../src/lib/detail/relation-table";
import { placeDestination } from "../src/lib/place-destinations";
import { placeListName } from "../src/lib/place-list-name";
import { GUIDE_TOPICS } from "../src/lib/site-navigation";
import { readPublicationBaseline, type PublicationBaseline } from "./publication-graph";

interface Ref { key: string; kind: string; name: string; slug?: string; icon?: unknown; artwork?: unknown; portrait?: unknown }
interface Path { path: string }
interface Entry { ref: Ref; level?: number | { min: number; max: number }; document?: Path; hasPlacements?: boolean }
interface Row { ref: Ref; values: Record<string, unknown>; facets: Record<string, string[]>; artwork?: unknown }
interface Document {
  ref: Ref;
  art?: { artwork?: unknown; icon?: unknown; portrait?: unknown };
  facts?: { placeType?: string; levelRange?: { min: number; max: number } };
}
interface Root {
  kinds: { kind: string; route: string; list: boolean; pages: boolean; facets?: { id: string; defaultHiddenValues?: string[] }[] }[];
  world: { label: string };
  search: Path[];
  lists: Record<string, Path | Path[]>;
  placeMerges?: { canonicalSlug: string; previousRegionSlug: string }[];
}
interface Page { key: string; title: string; route: string }
interface Duplicate { title: string; pages: Page[] }
interface Card { key: string; title: string; art: boolean }
interface ListCount {
  route: string;
  view: "table" | "gallery" | "progression";
  entries: number;
  visible: number;
  initial: number;
  hasWorld?: boolean;
}
interface Missing { key: string; title: string }
interface Count { entries: number; initial: number; withoutArtwork: number }
export interface PublicationCounts {
  publicationId: string;
  pages: Record<string, number>;
  lists: Record<string, ListCount>;
  home: Record<string, Count>;
  searchEntries: number;
}
export interface PublicationReaderSummary {
  counts: PublicationCounts;
  mappedPlaceSearchRoutes: string[];
}
interface Snapshot {
  counts: PublicationCounts;
  pages: Map<string, Page[]>;
  artwork: Map<string, Map<string, Missing>>;
  levels: Map<string, Map<string, Missing>>;
  duplicates: Map<string, Map<string, Duplicate>>;
  counterparts: Map<string, Map<string, Duplicate>>;
  home: Map<string, Card[]>;
  placeSearchRoutes: string[];
  mappedPlaceSearchRoutes: string[];
}
interface Difference {
  id: string;
  sha256: string;
  summary: string;
  details: unknown;
  reason?: string;
}
export interface PublicationDiff {
  homeProjection: "destinations" | "legacy-ranged" | "deployed-baseline";
  schemaVersion: "afallon.publication-diff.v1";
  baseline: PublicationCounts;
  candidate: PublicationCounts;
  candidateReader: PublicationReaderSummary;
  differences: Difference[];
  duplicateTitles: Record<string, Duplicate[]>;
  qualifiedPlaceNames: Duplicate[];
  reviewErrors: string[];
}

const ITEM_GROUPS = ["WEAPON", "ARMOR", "Trinket", "GEM", "ENCHANTMENT", "CONSUMABLE", "MATERIAL", "MOUNT"];
const LEVEL_KINDS: Readonly<Record<string, true>> = { items: true, npcs: true, quests: true, places: true };
const HOME_SECTIONS = ["world", "items", "dungeons", "places", "classes", "crafting", "gathering", "guides", "browse"];
const GALLERIES: Readonly<Record<string, true>> = { classes: true, skills: true, races: true, factions: true, properties: true, mechanics: true };
const INITIAL_TABLE_ROWS = 60;
const GATHERING = ["oreVein", "herb", "mushroom", "fishingSpot"];
const sortText = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;
export const titleKey = (name: string) => name.normalize("NFC").trim().replace(/\s+/gu, " ").toLowerCase();
const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");
const sortKeys = <T>(entries: ReadonlyMap<string, T>) => [...entries].sort(([a], [b]) => sortText(a, b));
const hasArt = (ref?: Ref) => Boolean(ref?.icon || ref?.portrait || ref?.artwork);

function groupTitles(pages: Page[], title: (page: Page) => string): Map<string, Duplicate> {
  const groups = new Map<string, Duplicate>();
  for (const page of pages) {
    const name = title(page), key = titleKey(name);
    const group = groups.get(key);
    if (group) group.pages.push(page);
    else groups.set(key, { title: name, pages: [page] });
  }
  for (const [key, group] of groups) if (group.pages.length < 2) groups.delete(key);
  return groups;
}

function resource<T>(graph: Pick<PublicationBaseline, "resources">, ref: Path): T {
  if (!graph.resources.has(ref.path)) throw new Error(`Missing publication review resource ${ref.path}.`);
  return graph.resources.get(ref.path) as T;
}

function snapshot(graph: Pick<PublicationBaseline, "publication" | "resources">, publicationId: string, legacyHome: boolean): Snapshot {
  // The graph or baseline reader has already verified the resource references and bytes. Use stable fields so a
  // retained publication need not conform to today's schema versions.
  const root = graph.publication as Root;
  const counts: PublicationCounts = { publicationId, pages: {}, lists: {}, home: {}, searchEntries: 0 };
  const pages = new Map<string, Page[]>(), rows = new Map<string, Row[]>();
  const artwork = new Map<string, Map<string, Missing>>(), levels = new Map<string, Map<string, Missing>>();
  const duplicates = new Map<string, Map<string, Duplicate>>(), counterparts = new Map<string, Map<string, Duplicate>>();
  const home = new Map(HOME_SECTIONS.map((section) => [section, [] as Card[]]));
  const search = new Map<string, Entry>(), documents = new Map<string, Document>();
  for (const part of root.search) {
    for (const entry of resource<{ entries: Entry[] }>(graph, part).entries) search.set(entry.ref.key, entry);
  }
  counts.searchEntries = search.size;
  for (const kind of root.kinds) {
    if (kind.pages) pages.set(kind.kind, []);
    if (kind.list) {
      const parts = root.lists[kind.kind];
      if (!parts) throw new Error(`Missing publication review list ${kind.kind}.`);
      const list = (Array.isArray(parts) ? parts : [parts]).flatMap((part) => resource<{ rows: Row[] }>(graph, part).rows);
      rows.set(kind.kind, list);
      const view = kind.kind === "places" ? "progression" : GALLERIES[kind.kind] ? "gallery" : "table";
      const hidden = view === "table" ? kind.facets?.filter((facet) => facet.defaultHiddenValues?.length) : undefined;
      const visible = hidden?.length ? list.filter((row) => !hidden.some((facet) =>
        facet.defaultHiddenValues?.some((value) => row.facets[facet.id]?.includes(value)))).length : list.length;
      counts.lists[kind.kind] = { route: kind.route, view, entries: list.length, visible, initial: view === "table" ? Math.min(INITIAL_TABLE_ROWS, visible) : visible };
    }
  }
  const routes = new Map(root.kinds.map((kind) => [kind.kind, kind.route]));
  for (const entry of search.values()) {
    if (!entry.document || !entry.ref.slug) continue;
    const { document } = resource<{ document: Document }>(graph, entry.document);
    documents.set(entry.ref.key, document);
    const { key, kind, name, slug } = document.ref;
    if (slug) pages.get(kind)?.push({ key, title: name, route: `/${routes.get(kind)}/${slug}/` });
  }
  for (const [kind, entries] of pages) {
    entries.sort((a, b) => sortText(a.route, b.route));
    counts.pages[kind] = entries.length;
    duplicates.set(kind, groupTitles(entries, (page) => page.title));
    if (kind === "places") {
      const zoneName = (page: Page) => page.title.replace(/ \(Overworld Zone\)$/, "");
      const pairs = groupTitles(entries, zoneName);
      for (const [key, pair] of pairs) if (!pair.pages.some((page) => zoneName(page) !== page.title)) pairs.delete(key);
      counterparts.set(kind, pairs);
    }
  }

  const listEntries = new Map<string, Row>();
  for (const list of rows.values()) for (const row of list) listEntries.set(row.ref.key, row);
  function record(ref: Ref, entry?: Entry, row?: Row): void {
    const document = documents.get(ref.key);
    const add = (target: Map<string, Map<string, Missing>>) => {
      let group = target.get(ref.kind);
      if (!group) target.set(ref.kind, group = new Map());
      group.set(ref.key, { key: ref.key, title: ref.name });
    };
    if (!hasArt(ref) && !hasArt(row?.ref) && !row?.artwork && !hasArt(document?.ref) && !document?.art?.artwork && !document?.art?.icon && !document?.art?.portrait) add(artwork);
    if (LEVEL_KINDS[ref.kind] && entry?.level === undefined && !document?.facts?.levelRange) add(levels);
  }
  for (const entry of search.values()) record(entry.ref, entry, listEntries.get(entry.ref.key));
  for (const [key, row] of listEntries) if (!search.has(key)) record(row.ref, undefined, row);

  const addCard = (section: string, key: string, title: string, art = true) => home.get(section)!.push({ key, title, art });
  let destinations = 0, hasWorld = false;
  for (const { ref } of rows.get("places") ?? []) {
    const place = documents.get(ref.key);
    if (!place) continue;
    const placeType = place.facts?.placeType ?? "";
    const classification = legacyHome
      ? ref.name === root.world.label ? "world" : placeType === "dungeon" ? "dungeon" : "destination"
      : placeDestination(ref.key, placeType);
    const range = place.facts?.levelRange;
    if (classification === "world") {
      hasWorld = true;
      addCard("world", ref.key, ref.name, Boolean(place.art?.artwork));
    } else if (classification !== "area") {
      destinations++;
      if (range) addCard(classification === "dungeon" ? "dungeons" : "places", ref.key,
        placeListName(ref.name, `${range.min}–${range.max}`), Boolean(place.art?.artwork));
    }
  }
  const placeList = counts.lists.places;
  if (placeList) {
    placeList.visible = placeList.initial = legacyHome ? placeList.entries : destinations;
    placeList.hasWorld = hasWorld;
  }
  for (const type of ITEM_GROUPS) {
    const items = (rows.get("items") ?? []).filter((row) => row.facets.itemType?.includes(type));
    if (!items.length) continue;
    const slots = new Map<string, number>();
    for (const item of items) for (const slot of item.facets.slot ?? []) slots.set(slot, (slots.get(slot) ?? 0) + 1);
    const commonSlot = [...slots].sort(([a, x], [b, y]) => y - x || a.localeCompare(b))[0]?.[0];
    addCard("items", type, type, items.some((row) => row.ref.icon && (!commonSlot || row.facets.slot?.includes(commonSlot))));
  }
  for (const { ref } of rows.get("classes") ?? []) addCard("classes", ref.key, ref.name, Boolean(ref.icon));
  for (const { ref, values } of rows.get("skills") ?? []) if (typeof values.recipes === "number") addCard("crafting", ref.key, ref.name, Boolean(ref.icon));
  for (const id of GATHERING) addCard("gathering", id, id);
  for (const { slug, label, featured } of GUIDE_TOPICS) if (featured && pages.get("mechanics")?.some((page) => page.route === `/${routes.get("mechanics")}/${slug}/`)) addCard("guides", slug, label);
  for (const { kind, list } of root.kinds) if (list && kind !== "mechanics") addCard("browse", kind, kind);
  for (const [section, cards] of home) {
    counts.home[section] = {
      entries: cards.length, initial: section === "places" ? shownRowCount(cards.length, false) : cards.length,
      withoutArtwork: cards.filter((card) => !card.art).length,
    };
  }
  const placeSearchRoutes: string[] = [], mappedPlaceSearchRoutes: string[] = [];
  for (const { ref, hasPlacements } of search.values()) {
    if (ref.kind !== "places" || !ref.slug) continue;
    const route = `/${routes.get(ref.kind)}/${ref.slug}/`;
    placeSearchRoutes.push(route);
    if (legacyHome || hasPlacements) mappedPlaceSearchRoutes.push(route);
  }
  return { counts, pages, artwork, levels, duplicates, counterparts, home,
    placeSearchRoutes: placeSearchRoutes.sort(sortText), mappedPlaceSearchRoutes: mappedPlaceSearchRoutes.sort(sortText) };
}

export function comparePublications(
  baselineGraph: Pick<PublicationBaseline, "publication" | "resources">, baselineId: string,
  candidateGraph: Pick<PublicationBaseline, "publication" | "resources">, candidateId: string,
  { legacyHome = false, deployedBaseline, allow }: { legacyHome?: boolean; deployedBaseline?: PublicationReaderSummary; allow?: unknown } = {},
): PublicationDiff {
  if (deployedBaseline && deployedBaseline.counts.publicationId !== baselineId) throw new Error("The deployed reader summary does not match the baseline publication.");
  const before = snapshot(baselineGraph, baselineId, legacyHome);
  const after = candidateGraph === baselineGraph && baselineId === candidateId ? before : snapshot(candidateGraph, candidateId, legacyHome);
  const baselineCounts = deployedBaseline?.counts ?? before.counts;
  const differences: Difference[] = [];
  function difference(id: string, summary: string, details: unknown) {
    differences.push({ id, sha256: sha256(canonicalJson(details)), summary, details });
  }
  const counts = (subject: string, a: Record<string, number>, b: Record<string, number>) => {
    for (const key of [...new Set([...Object.keys(a), ...Object.keys(b)])].sort(sortText)) {
      if (a[key] !== b[key]) difference(`${subject}:${key}`, `${key}: ${a[key] ?? 0} to ${b[key] ?? 0} ${subject}`, { before: a[key] ?? null, after: b[key] ?? null });
    }
  };
  counts("pages", baselineCounts.pages, after.counts.pages);
  const listCounts = (value: PublicationCounts) => Object.fromEntries(Object.entries(value.lists).map(([kind, list]) => [kind, list.entries]));
  counts("list entries", listCounts(baselineCounts), listCounts(after.counts));
  counts("list visible entries", Object.fromEntries(Object.entries(baselineCounts.lists).map(([kind, list]) => [kind, list.visible])),
    Object.fromEntries(Object.entries(after.counts.lists).map(([kind, list]) => [kind, list.visible])));
  const homeCounts = (value: PublicationCounts) => Object.fromEntries(Object.entries(value.home).map(([section, count]) => [section, count.entries]));
  counts("home entries", homeCounts(baselineCounts), homeCounts(after.counts));
  if (deployedBaseline) counts("home entries without artwork",
    Object.fromEntries(Object.entries(baselineCounts.home).map(([section, count]) => [section, count.withoutArtwork])),
    Object.fromEntries(Object.entries(after.counts.home).map(([section, count]) => [section, count.withoutArtwork])));
  if (baselineCounts.searchEntries !== after.counts.searchEntries) difference("search entries", `Search: ${baselineCounts.searchEntries} to ${after.counts.searchEntries} entries`, { before: baselineCounts.searchEntries, after: after.counts.searchEntries });
  const priorMapped = new Set(deployedBaseline?.mappedPlaceSearchRoutes ?? before.mappedPlaceSearchRoutes);
  const nextMapped = new Set(after.mappedPlaceSearchRoutes);
  const retainedRoutes = new Set(before.placeSearchRoutes);
  const mapLinks = after.placeSearchRoutes.filter((route) => retainedRoutes.has(route) && priorMapped.has(route) !== nextMapped.has(route))
    .map((route) => ({ route, before: priorMapped.has(route), after: nextMapped.has(route) }));
  if (mapLinks.length) difference("search map links:places", `${mapLinks.length} retained place search results changed map links`, mapLinks);
  const redirects = (publication: unknown) => ((publication as Root).placeMerges ?? [])
    .map(({ previousRegionSlug, canonicalSlug }) => ({ from: `/places/${previousRegionSlug}/`, to: `/places/${canonicalSlug}/` }))
    .sort((a, b) => sortText(a.from, b.from));
  const priorRedirects = redirects(baselineGraph.publication), nextRedirects = redirects(candidateGraph.publication);
  if (canonicalJson(priorRedirects) !== canonicalJson(nextRedirects))
    difference("redirects:places", `Places redirects: ${priorRedirects.length} to ${nextRedirects.length}`, { before: priorRedirects, after: nextRedirects });
  const kinds = [...new Set([...before.pages.keys(), ...after.pages.keys()])].sort(sortText);
  for (const kind of kinds) {
    const a = before.pages.get(kind) ?? [], b = after.pages.get(kind) ?? [];
    const aRoutes = new Set(a.map((page) => page.route)), bRoutes = new Set(b.map((page) => page.route));
    const added = b.filter((page) => !aRoutes.has(page.route)), removed = a.filter((page) => !bRoutes.has(page.route));
    if (added.length || removed.length) difference(`page changes:${kind}`, `${kind}: ${added.length} page(s) added, ${removed.length} removed`, { added, removed });
  }
  for (const [label, a, b] of [["artwork", before.artwork, after.artwork], ["level", before.levels, after.levels]] as const) {
    for (const [kind, all] of sortKeys(b)) {
      const prior = a.get(kind), entries = sortKeys(all).filter(([key]) => !prior?.has(key)).map(([, entry]) => entry);
      if (entries.length) difference(`newly missing ${label}:${kind}`, `${kind}: ${entries.length} entries newly without ${label}`, entries);
    }
  }
  for (const [section, cards] of sortKeys(after.home)) {
    const prior = new Set(before.home.get(section)?.filter((card) => !card.art).map((card) => card.key));
    const newlyMissing = cards.filter((card) => !card.art && !prior.has(card.key)).sort((a, b) => sortText(a.key, b.key));
    if (newlyMissing.length) difference(`home artwork:${section}`, `${section}: ${before.counts.home[section]!.withoutArtwork} to ${after.counts.home[section]!.withoutArtwork} without artwork (${newlyMissing.length} newly without)`, newlyMissing);
  }
  for (const [label, a, b] of [["duplicate titles", before.duplicates, after.duplicates], ["qualified zone names", before.counterparts, after.counterparts]] as const) {
    for (const [kind, groups] of sortKeys(b)) {
      const prior = a.get(kind);
      const added = sortKeys(groups).filter(([title, group]) => {
        const existing = new Set(prior?.get(title)?.pages.map((page) => page.route));
        return group.pages.some((page) => !existing.has(page.route));
      }).map(([, group]) => group);
      if (added.length) difference(`${label}:${kind}`, `${kind}: ${added.length} new or expanded ${label} (${added.map((group) => group.title).join(", ")})`, added);
    }
  }
  const duplicateTitles = Object.fromEntries(sortKeys(after.duplicates).filter(([, groups]) => groups.size).map(([kind, groups]) => [kind, sortKeys(groups).map(([, group]) => group)]));
  const report: PublicationDiff = { schemaVersion: "afallon.publication-diff.v1", homeProjection: deployedBaseline ? "deployed-baseline" : legacyHome ? "legacy-ranged" : "destinations",
    baseline: baselineCounts, candidate: after.counts, differences, duplicateTitles,
    candidateReader: { counts: after.counts, mappedPlaceSearchRoutes: after.mappedPlaceSearchRoutes },
    qualifiedPlaceNames: sortKeys(after.counterparts.get("places") ?? new Map<string, Duplicate>()).map(([, group]) => group), reviewErrors: [] };
  if (allow !== undefined) applyReview(report, allow);
  return report;
}

const object = (value: unknown): Record<string, unknown> | null => value !== null && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;

function applyReview(report: PublicationDiff, input: unknown): void {
  const review = object(input);
  const { reviewErrors } = report;
  if (!review || Object.keys(review).length !== 3 || !Array.isArray(review.changes) || review.baseline !== report.baseline.publicationId || review.candidate !== report.candidate.publicationId) {
    reviewErrors.push("Expected changes must name this baseline, this candidate, and a changes array.");
    return;
  }
  const changes = new Map(report.differences.map((entry) => [entry.id, entry]));
  const seen = new Set<string>();
  for (const item of review.changes as unknown[]) {
    const entry = object(item);
    if (!entry || Object.keys(entry).length !== 3 || typeof entry.id !== "string" || typeof entry.sha256 !== "string" || typeof entry.reason !== "string" || !entry.reason.trim()) {
      reviewErrors.push("Each expected change must have an id, sha256, and nonempty reason.");
      continue;
    }
    const actual = changes.get(entry.id);
    if (!actual || actual.sha256 !== entry.sha256 || seen.has(entry.id)) reviewErrors.push(`Expected change does not match exactly once: ${entry.id}.`);
    else actual.reason = entry.reason.trim();
    seen.add(entry.id);
  }
}

function markdown(report: PublicationDiff): string {
  const { baseline: a, candidate: b, differences, reviewErrors } = report;
  const table = (key: string, left: Record<string, number>, right: Record<string, number>) => [
    `| ${key} | Accepted | Candidate |`, "| --- | ---: | ---: |",
    ...[...new Set([...Object.keys(left), ...Object.keys(right)])].sort(sortText).map((kind) => `| ${kind} | ${left[kind] ?? "-"} | ${right[kind] ?? "-"} |`),
  ];
  const list = (value: PublicationCounts) => Object.fromEntries(Object.entries(value.lists).map(([kind, count]) => [kind, count.entries]));
  const home = (value: PublicationCounts) => Object.fromEntries(Object.entries(value.home).map(([id, count]) => [id, count.entries]));
  const unexplained = differences.filter((change) => !change.reason).length;
  const line = (value: string) => value.replace(/\s+/gu, " ");
  return ["# Publication review", "", `Accepted: \`${a.publicationId}\``, `Candidate: \`${b.publicationId}\``, "",
    unexplained || reviewErrors.length ? `Rejected: ${unexplained} unexplained differences and ${reviewErrors.length} allowance errors.` : "All differences explained.", "",
    ...table("Published pages", a.pages, b.pages), "", ...table("List entries", list(a), list(b)), "", ...table("Home entries", home(a), home(b)), "",
    `Search entries: ${a.searchEntries} to ${b.searchEntries}.`, "",
    `Home projection: ${report.homeProjection}.`, "",
    `Duplicate title groups: ${Object.entries(report.duplicateTitles).map(([kind, groups]) => `${kind} ${groups.length}`).join(", ") || "none"}.`, "",
    ...reviewErrors.map((error) => `- ${line(error)}`),
    ...differences.map((change) => `- ${line(change.summary)}. ${change.reason ? `Reviewed: ${line(change.reason)}` : "Unexplained."}`),
    "", "See `publication-diff.json` for affected entry identities and exact allowance IDs and hashes.", ""].join("\n");
}

export function assertReviewedPublication(report: PublicationDiff, directory: string): void {
  mkdirSync(directory, { recursive: true });
  writeFileSync(join(directory, "publication-diff.json"), `${JSON.stringify(report, null, 2)}\n`);
  writeFileSync(join(directory, "publication-diff.md"), markdown(report));
  const unexplained = report.differences.filter((change) => !change.reason).length;
  if (unexplained || report.reviewErrors.length) throw new Error(`Publication review found ${unexplained} unexplained differences and ${report.reviewErrors.length} allowance errors. See ${join(directory, "publication-diff.md")}.`);
}

export function readExpectedChanges(report: PublicationDiff, path: string | undefined): void {
  if (path === undefined) return;
  try { applyReview(report, JSON.parse(readFileSync(path, "utf8"))); }
  catch { report.reviewErrors.push(`Cannot read or parse expected changes from ${path}.`); }
}

if (import.meta.main) {
  const [baseline, candidate, directory, option, ...extra] = Bun.argv.slice(2);
  if (!baseline || !candidate || !directory || option !== "--legacy-home" || extra.length) throw new Error("usage: publication-diff <accepted directory> <historical candidate directory> <report directory> --legacy-home");
  const before = readPublicationBaseline(baseline), after = readPublicationBaseline(candidate);
  const report = comparePublications(before, before.sha256, after, after.sha256, { legacyHome: true });
  assertReviewedPublication(report, directory);
}
