import type { PublicPlace } from "./documents";

export function placeCoverageNotes(place: PublicPlace): string[] {
  const notes: string[] = [];
  if (!place.space) notes.push(place.ref.key.startsWith("regions:") ? "This place is not marked on the map." : "Map unavailable.");
  if (!place.bosses.length && !place.creatures.length && !place.npcs.length && !place.services.length && !place.heroicConsoles?.length
    && !place.resources.length && !place.containers.length && !place.lootObjects.length && !place.quests.length
    && !place.questObjectives.length && !place.questTurnIns?.length && !place.properties.length && !place.entrances.length
    && !place.placesToEnter.length && !place.regions.length && !place.startingRaces.length && !place.zones?.length) {
    notes.push("We don't know of anything to find here.");
  }
  return notes;
}
