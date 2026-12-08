import { readFileSync } from "node:fs";
import { join } from "node:path";
import { DomUtils, parseDocument } from "htmlparser2";
import { titleKey, type PublicationCounts } from "./publication-diff";

type Node = ReturnType<typeof parseDocument>["children"][number];
type Element = ReturnType<typeof DomUtils.findAll>[number];

const hasClass = (node: Element, name: string) => node.attribs.class?.split(/\s+/).includes(name) ?? false;

function elements(root: Node | undefined, matches: (node: Element) => boolean): Element[] {
  return root && "children" in root ? DomUtils.findAll(matches, root.children) : [];
}

function byClass(root: Node | undefined, name: string): Element[] {
  return elements(root, (node) => hasClass(node, name));
}

export function sharedPageIssues(loadHtml: (path: string) => string, counts: PublicationCounts, searchEntries: number): string[] {
  const issues: string[] = [];
  function read(path: string) {
    try { return parseDocument(loadHtml(path)); }
    catch (error) { issues.push(`${path}: ${String(error)}`); return undefined; }
  }
  function count(subject: string, actual: number, expected: number): void {
    if (actual !== expected) issues.push(`${subject}: expected ${expected}, found ${actual}`);
  }
  function cards(subject: string, entries: Element[], expected: number, titleClass: string, artwork?: (card: Element) => Element | undefined): void {
    count(`${subject} entries`, entries.length, expected);
    const titles = new Set<string>();
    for (const card of entries) {
      const titleNode = byClass(card, titleClass)[0];
      const title = titleNode ? DomUtils.textContent(titleNode).trim() : "";
      if (!title) issues.push(`${subject}: card has no title`);
      else {
        const key = titleKey(title);
        if (titles.has(key)) issues.push(`${subject}: duplicate card title ${JSON.stringify(title)}`);
        titles.add(key);
      }
      if (!artwork) continue;
      const frame = artwork(card);
      const image = frame && (frame.name === "img" && Boolean(frame.attribs.src?.trim())
        || elements(frame, (node) => node.name === "img" && Boolean(node.attribs.src?.trim())).length > 0);
      const placeholder = (node: Element) => ["fallback", "kind-icon", "kind-glyph", "glyph"].some((name) => hasClass(node, name))
        && (elements(node, (child) => child.name === "svg").length > 0 || Boolean(DomUtils.textContent(node).trim()));
      if (!image && !(frame && (placeholder(frame) || elements(frame, placeholder).length))) issues.push(`${subject}: ${JSON.stringify(title)} has neither image nor placeholder`);
    }
  }

  count("Search index entries", searchEntries, counts.searchEntries);
  const home = read("index.html");
  if (home) {
    const section = (id: string) => elements(home, (node) => node.name === "section" && node.attribs["aria-labelledby"] === `hub-${id}`)[0];
    const tiles = (id: string) => byClass(section(id), "tile");
    count("Home search controls", elements(home, (node) => node.name === "input" && node.attribs.type === "search" && node.attribs.role === "combobox").length, 1);
    count("Home world link", byClass(home, "hero-caption").length, counts.home.world!.initial);
    cards("Home item groups", byClass(section("items"), "item-group"), counts.home.items!.initial, "tile-name", (card) => card);
    cards("Home dungeons", byClass(section("dungeons"), "dungeon"), counts.home.dungeons!.initial, "dungeon-link", (card) => byClass(card, "dungeon-art")[0]);
    cards("Home places", byClass(section("places"), "place"), counts.home.places!.initial, "place-link", (card) => byClass(card, "place-art")[0]);
    const more = byClass(section("places"), "show-more");
    const remaining = counts.home.places!.entries - counts.home.places!.initial;
    count("Home place reveal controls", more.length, Number(remaining > 0));
    if (remaining > 0 && more[0] && DomUtils.textContent(more[0]).trim() !== `Show ${remaining} More`) issues.push("Home place reveal count does not match the report");
    cards("Home classes", tiles("classes"), counts.home.classes!.initial, "name", (card) => card);
    cards("Home crafting", tiles("crafting"), counts.home.crafting!.initial, "name", (card) => card);
    const gathering = byClass(section("crafting"), "gathering")[0];
    count("Home gathering links", elements(gathering, (node) => node.name === "a" && Boolean(node.attribs.href)).length, counts.home.gathering!.initial);
    cards("Home guides", byClass(section("guides"), "guide-tile"), counts.home.guides!.initial, "tile-name");
    cards("Home browse", elements(byClass(section("browse"), "browse")[0], (node) => node.name === "a"), counts.home.browse!.initial, "browse-label", (card) => card);
  }
  for (const [kind, list] of Object.entries(counts.lists)) {
    const path = `${list.route}/index.html`, document = read(path);
    if (!document) continue;
    count(`${path} heading`, elements(document, (node) => node.name === "h1").length, 1);
    if (list.view === "gallery") {
      // Editorial guides are deliberately text-only. Illustrated tiles must not render an empty artwork frame.
      cards(path, byClass(document, "tile"), list.initial, "name", kind === "mechanics" ? undefined : (card) => card);
    } else if (list.view === "progression") {
      cards(path, byClass(document, "place-name"), list.initial, "name", (card) => card);
      count(`${path} world link`, elements(byClass(document, "place-world")[0], (node) => node.name === "a" && Boolean(node.attribs.href)).length, Number(list.hasWorld));
    } else {
      const table = byClass(document, "list")[0];
      const rows = elements(table, (node) => node.name === "tr" && node.parent !== null && "name" in node.parent && node.parent.name === "tbody");
      count(`${path} initial rows`, rows.length, list.initial);
    }
    if (list.view !== "progression") {
      const result = elements(byClass(document, "result-bar")[0], (node) => node.name === "p" && node.attribs["aria-live"] === "polite")[0];
      const label = result && DomUtils.textContent(result).trim().match(/^([\d,]+)(?: of ([\d,]+))?\b/u);
      count(`${path} visible count`, Number(label?.[1]?.replaceAll(",", "")), list.visible);
      count(`${path} total count`, Number((label?.[2] ?? label?.[1])?.replaceAll(",", "")), list.entries);
    }
  }
  const map = read("map/index.html");
  if (map) {
    const shell = byClass(map, "map-shell");
    count("Map shell", shell.length, 1);
    count("Map initial state", elements(shell[0], (node) => node.attribs.role === "status" && hasClass(node, "initial-loading")).length, 1);
    count("Map heading", elements(map, (node) => node.name === "h1" && node.attribs.id === "map-heading").length, 1);
  }
  return issues;
}

export function assertSharedPages(directory: string, counts: PublicationCounts, searchEntries: number): void {
  const issues = sharedPageIssues((path) => readFileSync(join(directory, path), "utf8"), counts, searchEntries);
  if (issues.length) throw new Error(`Shared page audit found ${issues.length} issue(s):\n${issues.slice(0, 20).join("\n")}`);
}
