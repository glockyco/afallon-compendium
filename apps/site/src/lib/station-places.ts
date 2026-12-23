import type { PublicCraftingStation, StaticDocument } from '@afallon/contracts/public';

type Places = PublicCraftingStation['places'];
export type StationAreas = Record<string, string>;

// Area membership comes from the place page's world volumes. Legacy spot
// groups used the smallest 2D outline, which can belong to a different area.
export function groupStationPlaces(places: Places, areas: StationAreas): Places {
  const groups = new Map<string, Places[number]>();
  for (const place of places) {
    for (const id of place.placementIds) {
      const label = areas[id] ?? place.label;
      const key = JSON.stringify([place.mapSpaceId, label]);
      let group = groups.get(key);
      if (!group) {
        group = { mapSpaceId: place.mapSpaceId, label, placementIds: [], spotCount: 0 };
        groups.set(key, group);
      }
      if (!group.placementIds.includes(id)) {
        group.placementIds.push(id);
        group.spotCount = group.placementIds.length;
      };
    }
  }
  return [...groups.values()].sort((a, b) => b.spotCount - a.spotCount || a.label.localeCompare(b.label) || a.mapSpaceId.localeCompare(b.mapSpaceId));
}

export function stationPage(page: StaticDocument, areas: StationAreas): StaticDocument {
  if (page.kind !== 'craftingStations') return page;
  return { ...page, document: { ...page.document, places: groupStationPlaces(page.document.places, areas) } };
}
