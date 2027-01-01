import type { MechanicsTopic } from "@afallon/contracts/catalog";
import type { GuideSection, MechanicsRule } from "@afallon/contracts/public";

/** The reader text of one guide section. The rules of the section come from the rules record. */
export interface GuideSectionText {
  id: string; title: string; lead: string; how?: string;
  /** Paragraphs after the rules, for behavior that the patch notes state and the game data doesn't hold. */
  facts?: string[];
}

/** The reader text of one guide: its overview and its sections in reading order. */
export interface GuideText { overview: string; sections: GuideSectionText[] }

// Every topic declared by the catalog must have reader text here. A section covers one mechanic or one context of its
// topic. Its id is the `section` of its rules in the rules record, and the Corruption rules of `mechanics.ts`.
// A lead says where the mechanic applies and does not repeat its rules.
export const GUIDES: Record<MechanicsTopic, GuideText> = {
  "character-progression": {
    overview: "You earn character levels with experience, mostly from kills and quests. Each skill also has its own level, which rises as you use it.",
    sections: [
      { id: "level-curve", title: "Level Curve", lead: "Pick a level to see how much experience it takes and how far you are from the level cap." },
      { id: "kill-experience", title: "Kill Experience", lead: "Creatures give experience when you kill them, based on their level and yours." },
      { id: "quest-experience", title: "Quest Experience", lead: "Quests give experience as a reward, and some quest steps give experience along the way." },
      { id: "all-experience", title: "Experience Bonuses", lead: "These bonuses apply to all character experience, from kills and quests alike." },
      { id: "skill-experience", title: "Skill Experience", lead: "Each skill has its own level, and it rises when you use the skill." },
      { id: "talent-points", title: "Talent Points", lead: "You gain talent points as your character levels up, and spend them in the talent trees of your class.", facts: [
        "Right-click a talent to unlearn it. You get its points back.",
      ] },
    ],
  },
  "heroic-tier": {
    overview: "The Heroic tier makes the open world harder for a character who turns it on.",
    sections: [
      { id: "entering", title: "Turning it on and off", lead: "", how: "How the Heroic Tier turns on and off" },
      { id: "empowered-creatures", title: "Heroic creatures", lead: "Heroic creatures are much tougher than usual, and they keep pace with your gear." },
      { id: "affixes", title: "Affixes", lead: "A Heroic creature can carry affixes, extra powers that make it more dangerous and its loot more plentiful.", how: "How Heroic affixes work" },
      { id: "kill-experience", title: "Kill experience", lead: "A Heroic kill gives more experience. Quest experience does not change." },
      { id: "essence", title: "Heroic Essence", lead: "Earn Heroic Essence from Heroic kills. Creature rank, affixes, and the creature's health compared with yours affect the amount." },
      { id: "currency", title: "Currency", lead: "Bosses and World Quests pay more currency." },
      { id: "heroic-gear", title: "Heroic Gear", lead: "Heroic gear carries a bonus to its fixed stats and weapon damage." },
    ],
  },
  "crafting-and-gathering": {
    overview: "Crafting turns materials into new items, and gathering collects items from nodes in the world. Both train skills.",
    sections: [
      { id: "crafting", title: "Recipes", lead: "A recipe can have several ranks, each with its own materials and products." },
      { id: "enchanting", title: "Enchanting", lead: "Apply an enchanting item to matching gear to add its stats." },
      { id: "crafting-experience", title: "Crafting Experience", lead: "Crafting is how you level up a crafting skill." },
      { id: "node-selection", title: "Node Selection", lead: "At most spots, a different kind of node can appear each time. The tables show the most common spots for each gathering skill." },
      { id: "node-availability", title: "Node Availability", lead: "Nodes come back some time after you gather them." },
      { id: "node-rewards", title: "Node Rewards", lead: "Gathering a node gives items, skill experience, and character experience." },
      { id: "attunement", title: "Attunement", lead: "Attunements make certain nodes appear more often while they are active." },
      { id: "skill-experience", title: "Skill Experience", lead: "Different activities train different skills." },
    ],
  },
  corruption: {
    overview: "Corruption makes timed dungeons harder and their gear stronger. Use a Corruption Token at a dungeon's altar to raise its corruption level and add affixes.",
    sections: [
      { id: "altars", title: "Corruption Altars", lead: "Each timed dungeon has an Altar of Corruption that raises the dungeon's corruption level. An altar works only once." },
      { id: "tokens", title: "Corruption Tokens", lead: "Every timed dungeon run ends with a reward bag that holds a Corruption Token. A token's tooltip shows how much corruption it adds, the stat bonuses that enemies get, and its affixes, which are never repeated." },
      { id: "enemies", title: "Corrupted Enemies", lead: "Corruption makes the enemies of a timed dungeon stronger." },
      { id: "timed-dungeons", title: "Timed Dungeons", lead: "Defeat every boss before the timer runs out. The reward token starts at the corruption level that the dungeon started with." },
      { id: "gear", title: "Corrupted Gear", lead: "Gear from a corrupted reward bag carries the dungeon's corruption level, shown as Corruption +N on its tooltip." },
    ],
  },
  loot: {
    overview: "Loot comes from creatures, quests, vendors, crafting, containers, and other objects in the world. See an item's page for its rewards and sources.",
    sections: [
      { id: "creature-drops", title: "Creature Drops", lead: "Creatures have drops of their own, and many also give World Loot and cloth." },
      { id: "need-and-greed", title: "Need and Greed", lead: "Your party rolls for some items. Choose Need in the loot window if you want to win the item, or Greed if you only want it when nobody else needs it.", facts: [
        "The highest Need roll wins the item. If you choose Greed, you get the item when nobody in your party chose Need.",
        "Each time you lose a Need roll, you get 5 more on your next one. After two lost rolls in a row that makes 10. The bonus is gone once you win.",
        "Your party members choose Need for gear that suits their class, such as cloth with Intellect for a mage. Some of them also choose Need for gear above their level.",
      ] },
      { id: "chests", title: "Items that open a chest", lead: "Use a bag to open its chest of possible loot. The item's page shows what can be inside." },
      { id: "supply-packs", title: "Supply Packs", lead: "Open a supply pack to get items from the table for your class and level. The pack's page shows what you can get and how to obtain the pack." },
      { id: "cloth", title: "Cloth from Kills", lead: "Some creatures drop cloth on top of their other loot." },
      { id: "world-objects", title: "World Objects", lead: "Some objects in the world hold loot, such as graves and sacrificial altars." },
      { id: "quest-items", title: "Quest Items", lead: "Some items only drop or appear while a quest needs them." },
      { id: "dungeon-finder", title: "Dungeon Finder", lead: "The Dungeon Finder sends you to a dungeon that you choose, or to a random one when you queue for a Random run." },
    ],
  },
  adventurers: {
    overview: "Adventurers are characters who level up on their own and can join your party.",
    sections: [
      // The first two sections stay together, because both are ways to fill a party.
      // Verify a hire price, a job failure or a reward for the player before you describe one. An adventurer's own payout
      // does not show what the player receives.
      { id: "meeting-and-inviting", title: "Meeting and inviting", lead: "" },
      { id: "reviving", title: "Reviving your party", lead: "Druids and Shieldmasters can revive you and other party members once the fight is over.", facts: [
        "Every adventurer of these classes knows how to do it. If you play a Druid yourself, learn Resurrect in the Verdant Restoration talent tree. Shieldmasters learn it in the Templar tree. It costs no talent points.",
        "If your party has neither class, travel to another area, and your dead party members come back. They also come back when you die and respawn at a graveyard.",
      ] },
      { id: "dungeon-finder-parties", title: "Dungeon Finder parties", lead: "The Dungeon Finder looks for adventurers who can complete your party." },
      { id: "roster", title: "Roster", lead: "Every adventurer of the world, with their class, party role, and when they join." },
      { id: "jobs-and-progress", title: "Jobs and Progress", lead: "Adventurers work on their own progress while they are away." },
      { id: "gear-upgrades", title: "Gear Upgrades", lead: "Adventurers improve their own equipment from a shared list of reward gear, and some also from a gear kit of their own." },
    ],
  },
  factions: {
    overview: "Your standing with a faction decides whether its NPCs are allies, neutral or enemies. No creature, quest or item in this version is known to change it.",
    sections: [
      { id: "standing-and-stances", title: "Standing and stances", lead: "" },
      { id: "new-character-standing", title: "Standing of a new character", lead: "The table shows the stance and points that a new character starts with toward each faction." },
      { id: "combat-relations", title: "Factions in combat", lead: "Your stance with a faction decides whether its NPCs count as allies, neutral, or enemies in combat." },
      { id: "changing-standing", title: "Changing standing", lead: "" },
      { id: "reputation-display", title: "Reputation panel", lead: "" },
    ],
  },
  "world-quests": {
    overview: "World Quests appear in zones across the map for a limited time. You get one by being in its zone.",
    sections: [
      { id: "availability", title: "Where and when they appear", lead: "Quest pages show each World Quest's zone and duration." },
      { id: "participation", title: "Joining and completing", lead: "" },
      { id: "rewards", title: "Rewards and Heroic Cache", lead: "" },
    ],
  },
  travel: {
    overview: "Flight masters fly you across the map. All flights are free, and you know every stop from the start.",
    sections: [
      { id: "finding-flights", title: "Finding flights", lead: "Each stop has a flight master. Talk to one and choose where to fly." },
      { id: "taking-flight", title: "Taking a flight", lead: "" },
      { id: "network", title: "Flight Network", lead: "" },
    ],
  },
  combat: {
    overview: "Strength raises your physical damage, and Intellect raises your magical damage and healing. Stamina gives you Health, and Critical Hit Chance gives you more critical hits.",
    sections: [
      { id: "building-stats", title: "Building your stats", lead: "Your race, class, level, gear, gems, talents and gear sets all add to your stats." },
      { id: "recovery", title: "Health and Resource Recovery", lead: "Health, Mana, Energy, and Endurance each have their own recovery amounts and intervals, in or out of combat." },
      { id: "damage-and-defense", title: "Damage and Defense", lead: "Armor and matching resistance reduce damage. Armor penetration and matching resistance penetration weaken those defenses.", how: "How damage and healing scale" },
      { id: "critical-hits", title: "Critical Hits", lead: "Critical Hit Chance is a rating, not a percentage." },
      { id: "on-hit-effects", title: "On-Hit Effects", lead: "Some stats give your hits a chance to trigger an effect." },
      { id: "effects", title: "Effects", lead: "Effects can change stats or deal damage and healing over time." },
    ],
  },
};

/** Whether the guide of a topic has a section with this id. */
export function guideHasSection(topic: MechanicsTopic, section: string): boolean {
  return GUIDES[topic].sections.some((entry) => entry.id === section);
}

/**
 * The sections of a guide with their rules, in guide order. Each rule names its section, and keeps the order of `rules`.
 * A rule of an undefined section is an error, because no section would show it. A section that its lead explains in
 * full has no rules.
 */
export function guideSections(topic: MechanicsTopic, rules: readonly { section: string; rule: MechanicsRule }[]): GuideSection[] {
  for (const { section, rule } of rules) {
    if (!guideHasSection(topic, section)) throw new Error(`Rule ${rule.id} names section ${section}, which guide ${topic} does not define.`);
  }
  return GUIDES[topic].sections.filter(({ id }) => id !== "creature-drops" || rules.some((entry) => entry.section === id)).map(({ id, title, lead, facts = [] }) => ({
    id, title, lead,
    rules: [...rules.filter((entry) => entry.section === id).map((entry) => entry.rule),
      ...facts.map((phrase, index): MechanicsRule => ({ id: `${id}-fact-${index + 1}`, status: "verified", phrase, operands: {}, links: [] }))],
  }));
}
