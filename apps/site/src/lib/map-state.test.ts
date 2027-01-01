import { expect, test } from "bun:test";
import type { PublicQuest } from "@afallon/contracts/public";
import { DEFAULT_MAP_STATE, itemSourcePlacementIds, nodePlacePlacementIds, objectivePlacementIds, readMapUrl, repairMapUrl, transitionMapState, writeMapUrl, type MapState } from "./map-state";
import { nodePlaceKey } from "./node-place-key";

const complete: MapState = {
  layerIds: ["game-coalway"], selectedPlacementId: "placement",
  query: "merchant", itemSourceQuery: "vendor", detailQuery: "stock", categories: ["merchant", "questGiver"],
  showZones: true, showConnections: true, showMovement: true, markerSize: 125,
  itemKey: "items:1", itemSource: "collectedFrom:0", entityKey: "npcs:2", nodePlace: null, placeKey: "places:3",
  view: { target: [12.5, -3, 0], zoom: 4 },
};

test("round-trips every canonical shareable map field", () => {
  const url = writeMapUrl(new URL("https://map.test/?layer=removed&roles=enemy&level-min=1"), complete);
  expect(readMapUrl(url.search)).toEqual(transitionMapState(DEFAULT_MAP_STATE, { type: "replace", state: complete }));
  expect([...url.searchParams.keys()]).not.toContain("layer");
  expect([...url.searchParams.keys()]).not.toContain("roles");
  expect([...url.searchParams.keys()]).not.toContain("level-min");
});

test("reads and writes marker size boundary percentages", () => {
  expect(readMapUrl("?marker-size=50").markerSize).toBe(50);
  expect(readMapUrl("?marker-size=200").markerSize).toBe(200);
  expect(writeMapUrl(new URL("https://map.test/"), { ...DEFAULT_MAP_STATE, markerSize: 50 }).search).toBe("?marker-size=50");
  expect(writeMapUrl(new URL("https://map.test/"), { ...DEFAULT_MAP_STATE, markerSize: 200 }).search).toBe("?marker-size=200");
});

test("uses the default marker size for malformed, decimal, and out-of-range URL values", () => {
  for (const value of ["large", "100.5", "1e2", "0x64", "49", "201", "300"]) {
    expect(readMapUrl(`?marker-size=${value}`).markerSize).toBe(100);
  }
});

test("omits the default marker size and transitions marker size independently", () => {
  const resized = transitionMapState(complete, { type: "set-marker-size", markerSize: 150 });
  expect(resized).toEqual({ ...complete, markerSize: 150 });
  expect(complete.markerSize).toBe(125);
  expect(writeMapUrl(new URL("https://map.test/?marker-size=150"), DEFAULT_MAP_STATE).searchParams.has("marker-size")).toBe(false);
});

test("repairs Steam-escaped query separators", () => {
  const escaped = new URL("https://map.test/?layers=game-maps&amp;categories=flightPoint%2Cbanker%2Cauctioneer&amp;marker-size=150");
  const parsed = readMapUrl(escaped.search);
  expect(parsed.layerIds).toEqual(["game-maps"]);
  expect(parsed.categories).toEqual(["flightPoint", "banker", "auctioneer"]);
  expect(parsed.markerSize).toBe(150);
  expect(repairMapUrl(escaped).search).toBe("?layers=game-maps&categories=flightPoint%2Cbanker%2Cauctioneer&marker-size=150");
});

test("ignores removed aliases and never mutates prior state", () => {
  const parsed = readMapUrl("?map=old&layer=old&roles=enemy&level-min=1&level-max=2");
  expect(parsed.layerIds).toEqual([]);
  expect(parsed.categories).toEqual(DEFAULT_MAP_STATE.categories);
  const next = transitionMapState(parsed, { type: "select-layers", layerIds: ["game-maps"] });
  expect(next).toMatchObject({ layerIds: ["game-maps"], selectedPlacementId: null });
  expect(Object.isFrozen(next)).toBe(true);
  const written = writeMapUrl(new URL("https://map.test/?map=old&layer=old"), next);
  expect(written.searchParams.has("map")).toBe(false);
  expect(written.searchParams.has("layer")).toBe(false);
});

test("item selection clears other detail searches and source selection preserves item context", () => {
  const item = transitionMapState(complete, { type: "select-item", itemKey: "items:3" });
  expect(item).toEqual({ ...complete, itemKey: "items:3", itemSource: null, entityKey: null, placeKey: null, selectedPlacementId: null,
    query: "", itemSourceQuery: "", detailQuery: "" });
  const searched = transitionMapState(item, { type: "search", field: "itemSourceQuery", query: "merchant" });
  const source = transitionMapState(searched, { type: "select-placement", placementId: "source:3" });
  expect(source).toEqual({ ...searched, selectedPlacementId: "source:3" });
  expect(readMapUrl(writeMapUrl(new URL("https://map.test/"), source).search)).toEqual(source);
  expect(transitionMapState(source, { type: "exit-item-context" })).toEqual({ ...source, itemKey: null, itemSource: null, itemSourceQuery: "" });
});

test("entity selection and detail close clear related fields without changing filters, query, or camera", () => {
  const entity = transitionMapState(complete, { type: "select-entity", entityKey: "npcs:4" });
  expect(entity).toEqual({ ...complete, entityKey: "npcs:4", itemKey: null, itemSource: null, placeKey: null, selectedPlacementId: null,
    itemSourceQuery: "", detailQuery: "" });
  const searched = transitionMapState(entity, { type: "search", field: "detailQuery", query: "reward" });
  const location = transitionMapState(searched, { type: "select-placement", placementId: "place:4" });
  expect(location).toEqual({ ...searched, entityKey: null, selectedPlacementId: "place:4" });
  const closed = transitionMapState(location, { type: "close-details" });
  expect(closed).toEqual({ ...location, selectedPlacementId: null, itemSource: null, detailQuery: "" });
  expect(transitionMapState(closed, { type: "search", field: "detailQuery", query: "obsolete" })).toEqual(closed);
});

test("place selection is canonical and exclusive", () => {
  const place = transitionMapState(complete, { type: "select-place", placeKey: "places:9" });
  expect(place).toEqual({ ...complete, placeKey: "places:9", itemKey: null, itemSource: null, entityKey: null, selectedPlacementId: null,
    query: "", itemSourceQuery: "", detailQuery: "", view: null });
  expect(readMapUrl(writeMapUrl(new URL("https://map.test/"), place).search)).toEqual(place);
  const within = transitionMapState(place, { type: "select-placement", placementId: "boss", keep: true });
  expect(within).toEqual({ ...place, selectedPlacementId: "boss" });
  expect(readMapUrl(writeMapUrl(new URL("https://map.test/"), within).search)).toEqual(within);
  expect(transitionMapState(within, { type: "select-placement", placementId: "elsewhere" }).placeKey).toBeNull();
});

test("focused filter and query actions preserve unrelated navigation fields", () => {
  const filtered = transitionMapState(complete, { type: "select-categories", categories: ["enemy"] });
  expect(filtered).toEqual({ ...complete, categories: ["enemy"] });
  const overlay = transitionMapState(filtered, { type: "set-overlay", field: "showMovement", visible: false });
  expect(overlay).toEqual({ ...filtered, showMovement: false });
  expect(transitionMapState(overlay, { type: "search", field: "query", query: "boss" })).toEqual({ ...overlay, query: "boss" });
});

test("item source addresses resolve distinct published rows, including repeated labels", () => {
  const places = (ids: string[]) => [{ label: "Hills", mapSpaceId: "world", spotCount: ids.length, placementIds: ids }];
  const item = { gatheredFrom: [], inContainers: [
    { label: "Chest", places: places(["first", "shared"]) },
    { label: "Chest", places: places(["second"]) },
  ], collectedFrom: [{ label: "Chest", places: places(["third"]) }] };
  expect([...itemSourcePlacementIds(item, "inContainers:0")]).toEqual(["first", "shared"]);
  expect([...itemSourcePlacementIds(item, "inContainers:1")]).toEqual(["second"]);
  expect([...itemSourcePlacementIds(item, "collectedFrom:0")]).toEqual(["third"]);
  expect(itemSourcePlacementIds(item, "inContainers:100").size).toBe(0);
  expect(readMapUrl("?item=items%3A1&item-source=collectedFrom%3A0").itemSource).toBe("collectedFrom:0");
  expect(readMapUrl("?item-source=inContainers%3A0").itemSource).toBeNull();
});

test("node-place addresses keep areas on one map separate and select only that node's spots", () => {
  const woods = { label: "Coalway Woods", mapSpaceId: "world-surface", placementIds: ["wood-1", "wood-2"] };
  const swamp = { label: "Coalway Swamp", mapSpaceId: "world-surface", placementIds: ["swamp-1"] };
  const cave = { label: "Cave", mapSpaceId: "coalway-cave", placementIds: ["cave-1"] };
  const node = { places: [woods, swamp, cave] };
  const state = readMapUrl(`?entity=gatheringNodes%3Asmall-iron-vein&node-place=${encodeURIComponent(nodePlaceKey(woods))}&categories=all`);
  expect([...nodePlacePlacementIds(node, state.nodePlace!)]).toEqual(["wood-1", "wood-2"]);
  expect([...nodePlacePlacementIds(node, nodePlaceKey(swamp))]).toEqual(["swamp-1"]);
  expect([...nodePlacePlacementIds(node, nodePlaceKey(cave))]).toEqual(["cave-1"]);
  expect(readMapUrl(writeMapUrl(new URL("https://map.test/"), state).search)).toEqual(state);
  expect(readMapUrl(`?node-place=${encodeURIComponent(nodePlaceKey(woods))}`).nodePlace).toBeNull();
  expect(transitionMapState(state, { type: "select-entity", entityKey: "npcs:1" }).nodePlace).toBeNull();
});

test("going through the spots of a quest objective keeps the objective, and only its own spots belong to it", () => {
  const spots = (ids: string[]) => ids.map((placementId) => ({ placementId, mapSpaceId: "world-surface", label: "Coalway Woods" }));
  const quest = { objectives: [
    { index: 0, locations: spots(["skeleton-1", "skeleton-2"]), completions: [] },
    { index: 1, completions: [{ placements: spots(["grave"]) }] },
  ] } as unknown as PublicQuest;
  expect([...objectivePlacementIds(quest, "0")]).toEqual(["skeleton-1", "skeleton-2"]);
  expect([...objectivePlacementIds(quest, "1")]).toEqual(["grave"]);
  const both = { objectives: [{ index: 0, locations: [...spots(["skeleton-1"]), { placementId: "skeleton-3", mapSpaceId: "mine", label: "Abandoned Mine" }], completions: [] }] } as unknown as PublicQuest;
  expect([...objectivePlacementIds(both, '0:["mine","Abandoned Mine"]')]).toEqual(["skeleton-3"]);
  const objective = readMapUrl("?entity=quests%3A81&node-place=0");
  const second = transitionMapState(objective, { type: "select-placement", placementId: "skeleton-2", keep: true });
  expect(second).toMatchObject({ entityKey: "quests:81", nodePlace: "0", selectedPlacementId: "skeleton-2" });
  expect(transitionMapState(second, { type: "select-placement", placementId: "elsewhere" })).toMatchObject({ entityKey: null, nodePlace: null });
});

test("all categories and an empty filter have distinct share links", () => {
  const all = readMapUrl("?categories=all");
  const none = readMapUrl("?categories=none");
  expect(all.categories.length).toBeGreaterThan(DEFAULT_MAP_STATE.categories.length);
  expect(none.categories).toEqual([]);
  for (const state of [all, none]) {
    expect(readMapUrl(writeMapUrl(new URL("https://map.test/"), state).search)).toEqual(state);
  }
});
