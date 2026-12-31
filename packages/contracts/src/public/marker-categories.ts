export const PUBLIC_MARKER_CATEGORY_VALUES = [
  "boss",
  "enemy",
  "neutral",
  "merchant",
  "auctioneer",
  "banker",
  "questGiver",
  "townsfolk",
  "corruptionAltar",
  "heroicConsole",
  "challengeStone",
  "craftingStation",
  "alchemyStation",
  "cookingStation",
  "smithingStation",
  "furnace",
  "tailoringStation",
  "container",
  "oreVein",
  "herb",
  "mushroom",
  "fishingSpot",
  "interactiveObject",
  "town",
  "fort",
  "camp",
  "property",
  "dungeonEntrance",
  "graveyard",
  "flightPoint",
  "travelPoint",
] as const;
export type PublicMarkerCategory = typeof PUBLIC_MARKER_CATEGORY_VALUES[number];
// A category name reads in title case wherever it appears, as on the map.
export const PUBLIC_MARKER_CATEGORY_LABELS: Readonly<Record<PublicMarkerCategory, string>> = {
  boss: "Boss", enemy: "Enemy", neutral: "Neutral", merchant: "Merchant", auctioneer: "Auctioneer", banker: "Banker", questGiver: "Quest Giver",
  townsfolk: "Townsfolk", craftingStation: "Crafting Station", alchemyStation: "Alchemy Station", cookingStation: "Cooking Station", smithingStation: "Smithing Station", furnace: "Furnace", tailoringStation: "Tailoring Station", container: "Container", oreVein: "Ore Vein",
  herb: "Herb", mushroom: "Mushroom", fishingSpot: "Fishing Spot", interactiveObject: "Interactive Object",
  town: "Town", fort: "Fort", camp: "Camp", property: "Property", dungeonEntrance: "Dungeon Entrance",
  // Only flight master characters carry the flight point category, so the label names the character, as the map does.
  corruptionAltar: "Altar of Corruption", heroicConsole: "Heroic Console", challengeStone: "Challenge Stone", graveyard: "Graveyard", flightPoint: "Flight Master", travelPoint: "Travel Point",
};

// A player cannot fight an NPC whose every role is a friendly service, so its combat values are only defaults.
const FRIENDLY_ROLES: Readonly<Partial<Record<PublicMarkerCategory, true>>> = {
  questGiver: true, merchant: true, townsfolk: true, banker: true, auctioneer: true, flightPoint: true,
};
export function onlyFriendlyRoles(roles: readonly PublicMarkerCategory[]): boolean {
  return roles.length > 0 && roles.every((role) => FRIENDLY_ROLES[role]);
}
