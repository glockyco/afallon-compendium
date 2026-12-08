import { expect, test } from "bun:test";
import type { CatalogEntityRow, CatalogQuestRow, CatalogVendorRow } from "@afallon/contracts/catalog";
import type { PublicPageKind } from "@afallon/contracts/public";
import { comparePublishedCatalogs, type ComparisonPage } from "./update-comparison";

const row = (entityKey: string, name: string, description = ""): CatalogEntityRow => ({ entityKey, kind: entityKey.split(":")[0]!, nativeId: Number(entityKey.split(":")[1]), name, description, iconAssetName: null, artwork: [] });
const quest = row("quests:1", "Village Fair");
const apple = row("items:1", "Apple");
const pear = row("items:2", "Pear");
const grove = row("npcs:1", "Grove Keeper");
const twin = row("npcs:2", "Grove Keeper");
const innkeeper = row("npcs:3", "Innkeeper");
const crown = row("currencies:1", "Crown");

function page(entity: CatalogEntityRow, ...members: CatalogEntityRow[]): ComparisonPage {
  const name = entity.name!;
  return { link: { key: entity.entityKey, kind: entity.kind as PublicPageKind, slug: name.toLowerCase().replaceAll(" ", "-") }, name, members: [entity, ...members].map(({ entityKey }) => entityKey), recipes: [] };
}

function fixture(rows: CatalogEntityRow[], options: { pages?: ComparisonPage[]; excluded?: string[]; quests?: CatalogQuestRow[]; vendors?: CatalogVendorRow[]; position?: number } = {}) {
  const identity = { buildId: "build", catalogId: "catalog" };
  const facts = { items: [], npcs: [], quests: [], places: [], properties: [], recipes: [], gearSets: [], abilities: [], progression: { facts: [], links: [], talentNodes: [], spellbookNodes: [], learners: [], unlocks: [], appliers: [], offeredClasses: [], mechanicsRules: [] } };
  const relations = { vendors: options.vendors ?? [], quests: options.quests ?? [], drops: [], placements: [{ position: [options.position ?? 0, 0, 0] }] };
  return {
    cohort: { pages: options.pages ?? rows.map((row) => page(row)), excluded: new Set(options.excluded) },
    catalog: { entities: { ...identity, records: rows }, facts: { ...identity, records: facts }, relations: { ...identity, records: relations } },
  };
}

function reward(item: CatalogEntityRow, count: number): CatalogQuestRow {
  return { associationId: "scan-reward-id", quest: { entityKey: quest.entityKey, label: quest.name }, kind: "reward", index: 0,
    counterpart: { entityKey: item.entityKey, label: item.name }, count, rewardType: "item", task: null, sourceId: null,
    label: null, placementIds: [], availability: [], completions: [], worldOffer: null };
}

function offer(merchant: CatalogEntityRow, placement = "scan-source-id"): CatalogVendorRow {
  return { npc: { entityKey: merchant.entityKey, label: merchant.name }, item: { entityKey: apple.entityKey, label: apple.name }, currency: { entityKey: crown.entityKey, label: crown.name }, cost: 5,
    merchantTableId: 77, stockIndex: 4, conditionIds: [], placementIds: [placement] };
}

test("names the old and new quest rewards instead of exposing record IDs", () => {
  const rows = [quest, apple, pear];
  const previous = fixture(rows, { quests: [reward(apple, 2)] });
  const current = fixture(rows, { quests: [reward(pear, 3)] });
  expect(comparePublishedCatalogs(previous, current, current.cohort).changes).toEqual([
    { status: "changed", kind: "quests", name: "Village Fair", link: page(quest).link, facts: [{ label: "Rewards", before: ["2 × Apple"], after: ["3 × Pear"] }] },
  ]);
});

test("reports unavailable historical facts and does not count them as additions", () => {
  const rows = [quest, apple];
  const previous = fixture(rows);
  const current = fixture(rows, { quests: [reward(apple, 2)] });
  const comparison = comparePublishedCatalogs(previous, current, current.cohort);
  expect(comparison.changes).toEqual([]);
  expect(comparison.coverage.gaps.find(({ kind }) => kind === "quests")?.facts).toContain("Rewards");
});

test("reports an NPC split in both pages, not an addition or removal", () => {
  const renamed = { ...twin, name: "Forest Warden" };
  const previous = fixture([grove, twin], { pages: [page(grove, twin)] });
  const current = fixture([grove, renamed]);
  expect(comparePublishedCatalogs(previous, current, current.cohort).changes).toMatchObject([
    { status: "changed", name: "Forest Warden", link: page(renamed).link, facts: [{ label: "Page members", before: ["Grove Keeper", "Grove Keeper"], after: ["Forest Warden"] }, { label: "Name", before: ["Grove Keeper"], after: ["Forest Warden"] }] },
    { status: "changed", name: "Grove Keeper", link: page(grove).link, facts: [{ label: "Page members", before: ["Grove Keeper", "Grove Keeper"], after: ["Grove Keeper"] }] },
  ]);
});

test("keeps removed names without links and does not report shifts in site coverage", () => {
  const hidden = row("items:3", "Unpublished Relic");
  const previous = fixture([apple, pear, hidden], { pages: [page(apple), page(pear)] });
  const current = fixture([apple, hidden], { pages: [page(hidden)] });
  expect(comparePublishedCatalogs(previous, current, current.cohort).changes).toEqual([{ status: "removed", kind: "items", name: "Pear", facts: [] }]);
});

test("ignores a coordinate-only rescan and includes a real merchant addition", () => {
  const rows = [apple, grove, innkeeper, crown];
  const previous = fixture(rows, { position: 100, vendors: [offer(grove)] });
  const rescanned = fixture(rows, { position: 900, vendors: [offer(grove, "different-scan-id")] });
  expect(comparePublishedCatalogs(previous, rescanned, rescanned.cohort).changes).toEqual([]);
  const current = fixture(rows, { position: 900, vendors: [offer(grove, "different-scan-id"), offer(innkeeper)] });
  expect(comparePublishedCatalogs(previous, current, current.cohort).changes).toMatchObject([
    { status: "changed", name: "Apple", facts: [{ label: "Merchants", before: ["Grove Keeper: 5 Crown"], after: ["Grove Keeper: 5 Crown", "Innkeeper: 5 Crown"] }] },
  ]);
});

test("withholds both sides and serving-only exclusions before comparing names, values, and counts", () => {
  const dependent = row("items:30", "Real-name Dependent");
  const rows = [apple, grove, innkeeper, crown, dependent];
  const previous = fixture(rows, { vendors: [offer(grove)] });
  const current = fixture(rows, { excluded: [innkeeper.entityKey, dependent.entityKey], vendors: [offer(grove), offer(innkeeper)] });
  const retained = fixture(rows, { vendors: [offer(grove), offer(innkeeper)] });
  const expected: { kind: PublicPageKind; count: number }[] = [{ kind: "currencies", count: 1 }, { kind: "items", count: 1 }, { kind: "npcs", count: 1 }];
  for (const [before, after] of [[previous, current], [current, previous], [previous, retained]] as const) {
    const comparison = comparePublishedCatalogs(before, after, current.cohort);
    expect(comparison.changes).toEqual([]);
    expect(comparison.coverage.compared).toEqual(expected);
  }
  const absent = fixture([apple, grove, crown], { excluded: [innkeeper.entityKey, dependent.entityKey], vendors: [offer(grove)] });
  expect(comparePublishedCatalogs(previous, absent, absent.cohort).changes).toEqual([]);
});
