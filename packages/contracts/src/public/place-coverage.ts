import type { PublicPlace } from "./documents";

export function placeCoverageNotes(place: PublicPlace): string[] {
  const notes: string[] = [];
  if (!place.space) notes.push(place.ref.key.startsWith("regions:") ? "This place is not marked on the map." : "Map unavailable.");
  // The cave or dungeon that an area covers lists what is there.
  if (place.ref.key.startsWith("regions:") && place.parent?.key?.startsWith("scenes:")) return notes;
  if (!place.bosses.length && !place.creatures.length && !place.npcs.length && !place.services.length && !place.heroicConsoles?.length
    && !place.resources.length && !place.containers.length && !place.lootObjects.length && !place.quests.length
    && !place.questObjectives.length && !place.questTurnIns?.length && !place.properties.length && !place.entrances.length
    && !place.placesToEnter.length && !place.regions.length && !place.startingRaces.length && !place.zones?.length) {
    notes.push("We don't know of anything to find here.");
  }
  return notes;
}
