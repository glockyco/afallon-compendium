import { Type, type Static, type TSchema, type TLiteral, type TObject } from "typebox";
import { MECHANICS_TOPICS, type MechanicsTopic } from "../catalog/mechanics";
import { schemaRegistry } from "../schema-registry";
import { count, hash, number, publicMarkerCategory, resourceReference, text, PublicAlternativeSchema, PublicLevelRangeSchema, PublicLevelSchema, StaticResourceIdentityFields } from "./primitives";

const percent = Type.Number({ minimum: 0, maximum: 100 });
const optional = <T extends TSchema>(schema: T) => Type.Optional(schema);
const nullableText = Type.Union([Type.String(), Type.Null()]);
const identity = StaticResourceIdentityFields;

// Kinds with pages own a route and a document schema. Kinds without pages still have references,
// names, and icons, so an enchantment renders as text with its icon rather than as a dead link. A recipe has no page:
// its reference links the Crafting section of its product, and its kind keeps a list of crafts.
// Register each paged kind once. Schema getters are deferred because entity references use the
// kind union before the document schemas (which themselves contain entity references) are defined.
const PAGE_DOCUMENTS = {
  items: { schema: () => PublicItemSchema, schemaId: "compendium.static-item.v25" },
  npcs: { schema: () => PublicNpcSchema, schemaId: "compendium.static-npc.v15" },
  quests: { schema: () => PublicQuestSchema, schemaId: "compendium.static-quest.v7" },
  places: { schema: () => PublicPlaceSchema, schemaId: "compendium.static-place.v11" },
  properties: { schema: () => PublicPropertySchema, schemaId: "compendium.static-property.v4" },
  abilities: { schema: () => PublicAbilitySchema, schemaId: "compendium.static-ability.v8" },
  classes: { schema: () => PublicClassSchema, schemaId: "compendium.static-class.v10" },
  skills: { schema: () => PublicSkillSchema, schemaId: "compendium.static-skill.v6" },
  mechanics: { schema: () => PublicMechanicsSchema, schemaId: "compendium.static-mechanics.v19" },
  gatheringNodes: { schema: () => PublicGatheringNodeSchema, schemaId: "compendium.static-gathering-node.v6" },
  gearSets: { schema: () => PublicGearSetSchema, schemaId: "compendium.static-gear-set.v1" },
  currencies: { schema: () => PublicCurrencySchema, schemaId: "compendium.static-currency.v1" },
  craftingStations: { schema: () => PublicCraftingStationSchema, schemaId: "compendium.static-crafting-station.v1" },
  races: { schema: () => PublicRaceSchema, schemaId: "compendium.static-race.v2" },
  factions: { schema: () => PublicFactionSchema, schemaId: "compendium.static-faction.v1" },
  stats: { schema: () => PublicStatSchema, schemaId: "compendium.static-stat.v4" },
  effects: { schema: () => PublicEffectSchema, schemaId: "compendium.static-effect.v1" },
} as const;
export type PublicPageKind = keyof typeof PAGE_DOCUMENTS;
export const PUBLIC_PAGE_KIND_VALUES: PublicPageKind[] = Object.keys(PAGE_DOCUMENTS) as PublicPageKind[];
export const PUBLIC_LIST_KIND_VALUES = [...PUBLIC_PAGE_KIND_VALUES, "recipes"] as const;
export type PublicListKind = typeof PUBLIC_LIST_KIND_VALUES[number];
export const PUBLIC_REFERENCE_KIND_VALUES = [...PUBLIC_LIST_KIND_VALUES, "enchantments", "species", "lootTables"] as const;
export type PublicReferenceKind = typeof PUBLIC_REFERENCE_KIND_VALUES[number];
export const PublicPageKindSchema = Type.Union(PUBLIC_PAGE_KIND_VALUES.map((kind) => Type.Literal(kind)) as [TLiteral<PublicPageKind>, ...TLiteral<PublicPageKind>[]]);
export const PublicListKindSchema = Type.Union([...PublicPageKindSchema.anyOf, Type.Literal("recipes")] as [TLiteral<PublicListKind>, ...TLiteral<PublicListKind>[]]);
const referenceKind = Type.Union([
  ...PublicListKindSchema.anyOf,
  Type.Literal("enchantments"), Type.Literal("species"), Type.Literal("lootTables"),
] as [TLiteral<PublicReferenceKind>, ...TLiteral<PublicReferenceKind>[]]);
export const PUBLIC_SLUG_PATTERN = "^[a-z0-9]+(?:-[a-z0-9]+)*$";
const slug = Type.String({ pattern: PUBLIC_SLUG_PATTERN });
// A variant anchor names one section of a grouped page. It uses the slug alphabet, so a URL fragment needs no escaping.
const anchor = Type.String({ pattern: PUBLIC_SLUG_PATTERN });
const artUrl = Type.String({ pattern: "^art/[a-f0-9]{64}\\.webp$" });

export const ArtRefSchema = Type.Object({ url: artUrl, sha256: hash, bytes: count, width: Type.Integer({ minimum: 1 }), height: Type.Integer({ minimum: 1 }) }, { additionalProperties: false });
export type ArtRef = Static<typeof ArtRefSchema>;

// The only link shape. `slug` is present exactly when the kind has pages; the publication audit
// enforces that pairing because a schema cannot express it per kind. On a page that groups several authored records,
// `variant` names the section of the referenced record.
export const EntityRefSchema = Type.Object({
  key: text, kind: referenceKind, name: text,
  slug: optional(slug), variant: optional(anchor), icon: optional(ArtRefSchema), portrait: optional(ArtRefSchema),
}, { additionalProperties: false });
export type EntityRef = Static<typeof EntityRefSchema>;

export const UnresolvedRefSchema = Type.Object({ key: Type.Null(), label: text, icon: optional(ArtRefSchema) }, { additionalProperties: false });
export type UnresolvedRef = Static<typeof UnresolvedRefSchema>;

export const RefSchema = Type.Union([EntityRefSchema, UnresolvedRefSchema]);
export type Ref = Static<typeof RefSchema>;

const AreaZoneSchema = Type.Object({ host: EntityRefSchema, tab: EntityRefSchema }, { additionalProperties: false });
export const PlacementRefSchema = Type.Object({
  placementId: text, mapSpaceId: text, label: text,
  area: optional(EntityRefSchema), zone: optional(Type.Union([AreaZoneSchema, Type.Null()])),
}, { additionalProperties: false });
export type PlacementRef = Static<typeof PlacementRefSchema>;

const tooltipTone = Type.Union([Type.Literal("positive"), Type.Literal("info"), Type.Literal("effect"), Type.Literal("muted"), Type.Literal("damage"), Type.Literal("negative"), Type.Literal("control"), Type.Literal("description")]);
export const NativeTextSpanSchema = Type.Object({ text, tone: Type.Union([tooltipTone, Type.Null()]), italic: Type.Boolean() }, { additionalProperties: false });
export const NativeTextLineSchema = Type.Object({ spans: Type.Array(NativeTextSpanSchema) }, { additionalProperties: false });
export type NativeTextSpan = Static<typeof NativeTextSpanSchema>;
export type NativeTextLine = Static<typeof NativeTextLineSchema>;

export const RequirementNamedValueSchema = Type.Object({ value: Type.Integer(), name: text }, { additionalProperties: false });
// A requirement's display text in reading order. A ref span names the entity that the requirement
// references, so a page links it; `label` is the spans' text joined for places that show plain text.
export const RequirementSpanSchema = Type.Union([
  Type.Object({ text }, { additionalProperties: false }),
  Type.Object({ ref: RefSchema }, { additionalProperties: false }),
]);
export type RequirementSpan = Static<typeof RequirementSpanSchema>;

// The catalog words each requirement from its complete native predicate: target, state, comparison, ownership,
// item condition, subtype, and threshold. A document publishes that wording with the requirement type and rule;
// the raw predicate fields stay in the catalog.
export const RequirementRefSchema = Type.Object({
  type: RequirementNamedValueSchema, rule: RequirementNamedValueSchema, label: text, spans: Type.Array(RequirementSpanSchema, { minItems: 1 }),
}, { additionalProperties: false });
export type RequirementRef = Static<typeof RequirementRefSchema>;

export const RequirementGroupSchema = Type.Object({
  mode: Type.Union([Type.Literal("all"), Type.Literal("any")]), checkCount: Type.Boolean(),
  requiredCount: optional(count), requirements: Type.Array(RequirementRefSchema, { minItems: 1 }),
}, { additionalProperties: false });
export type RequirementGroup = Static<typeof RequirementGroupSchema>;

// When a world source exists or works. `requires`: only while the requirements hold. `excludes`: not while
// they hold. `temporary`: for `durationSeconds` after they hold.
export const AvailabilityRuleSchema = Type.Object({
  effect: Type.Union([Type.Literal("requires"), Type.Literal("excludes"), Type.Literal("temporary")]),
  requirements: Type.Array(RequirementGroupSchema, { minItems: 1 }), durationSeconds: optional(number),
}, { additionalProperties: false });
export type AvailabilityRule = Static<typeof AvailabilityRuleSchema>;

const refs = Type.Array(RefSchema);
const requirements = Type.Array(RequirementGroupSchema);
const placements = Type.Array(PlacementRefSchema);
const availability = Type.Array(AvailabilityRuleSchema);

export const StatRowSchema = Type.Object({ stat: RefSchema, amount: number, isPercent: Type.Boolean() }, { additionalProperties: false });
export type StatRow = Static<typeof StatRowSchema>;

export const SocketRowSchema = Type.Object({ socketType: optional(text), gemType: optional(text) }, { additionalProperties: false });
export type SocketRow = Static<typeof SocketRowSchema>;

// An authored range the game rolls when the item drops. `chance` is the authored roll chance.
export const RandomStatRowSchema = Type.Object({ stat: RefSchema, min: number, max: number, isPercent: Type.Boolean(), whole: Type.Boolean(), chance: optional(percent) }, { additionalProperties: false });
export type RandomStatRow = Static<typeof RandomStatRowSchema>;

// A gem item fits one socket type and grants its stats once socketed.
export const GemSchema = Type.Object({ gemType: optional(text), stats: Type.Array(StatRowSchema) }, { additionalProperties: false });
export type Gem = Static<typeof GemSchema>;

export const PriceSchema = Type.Object({ amount: count, currency: RefSchema }, { additionalProperties: false });
export type Price = Static<typeof PriceSchema>;

// Relation rows are shared by both endpoints: an NPC's `drops` and an item's `droppedBy` use the
// same `DropRow` with `counterpart` pointing across.
//
// A drop row describes one item of one of a creature's own loot lists. `chance` is the authored entry rate, rounded to
// one decimal; a boss's Adventure Guide loot tab shows it multiplied by the table's authored roll rate. `killChance` is
// the exact chance that one kill gives the item from this list, conditional on a player-rewarded kill, zero Luck,
// neutral loot multipliers, no active game modifiers, and the published eligibility, whatever the reader's quests.
// Each list rolls on its own, so an item in two lists of one creature has a row for each. `questOnly` marks an item
// that drops only while one of the reader's quests has an open task for it, and its `killChance` applies during that
// task. `tableChance` is the baseline probability that one kill rolls the table, present only below 100; a creature's
// binding truncates the random gate before comparing. `tableMinimum` and `tableLimit` bound its item count.
// `oddsUnavailable` explains a missing input when a full probability cannot be calculated.
//
// A row never carries placement ids. Each document already lists its own `locations`, and the
// counterpart's locations belong to the counterpart's document, so repeating them per row would
// square the data: one creature with 127 placements and 18 drops would carry 2,286 placement refs
// that say nothing new. Where the source of a row has no page of its own, the row carries how many
// placements produce it and the reader reaches them through the map, which already highlights
// every placement of an item key or a marker category.
const itemCount = Type.Integer({ minimum: 1 });
const dropRowFields = {
  counterpart: RefSchema, min: optional(count), max: optional(count), chance: optional(percent), killChance: optional(percent),
  oddsUnavailable: optional(text), questOnly: optional(Type.Literal(true)),
  tableChance: optional(percent), tableMinimum: optional(itemCount), tableLimit: optional(itemCount), requirements,
};
export const DropRowSchema = Type.Object(dropRowFields, { additionalProperties: false });
export type DropRow = Static<typeof DropRowSchema>;

// A chance per kill for the creature levels from `minLevel` to `maxLevel`. Without `maxLevel`, it holds for every
// higher level. Without `chance`, the chance at these levels is unknown, and its owner's `oddsUnavailable` says why.
export const LevelChanceSchema = Type.Object({ minLevel: count, maxLevel: optional(count), chance: optional(percent) }, { additionalProperties: false });
export type LevelChance = Static<typeof LevelChanceSchema>;
const levelChances = Type.Array(LevelChanceSchema, { minItems: 1 });

// What World Loot gives at each creature level. Every kill that rewards the player rolls the World Loot lists after the
// creature's own loot lists, and they give at most `maxItems` items between them. `minimumRank` is the lowest creature
// rank that rolls World Loot, present when it is not the lowest rank. `any` is the chance that a kill gives any World
// Loot. An item's `levels` are the creature levels that can give it, with its chance per kill, and an item page carries
// the same fields for its own item. `questOnly` marks an item that drops only while a quest needs it.
const worldLootChanceFields = { min: optional(count), max: optional(count), levels: levelChances, oddsUnavailable: optional(text) };
export const ItemWorldLootSchema = Type.Object({ ...worldLootChanceFields, minimumRank: optional(text) }, { additionalProperties: false });
export type ItemWorldLoot = Static<typeof ItemWorldLootSchema>;
export const WorldLootItemSchema = Type.Object({ item: RefSchema, ...worldLootChanceFields, questOnly: optional(Type.Literal(true)) }, { additionalProperties: false });
export type WorldLootItem = Static<typeof WorldLootItemSchema>;
export const WorldLootSchema = Type.Object({
  maxItems: optional(itemCount), minimumRank: optional(text), any: levelChances, items: Type.Array(WorldLootItemSchema), oddsUnavailable: optional(text),
}, { additionalProperties: false });
export type WorldLoot = Static<typeof WorldLootSchema>;
// What cloth gives at each creature level. A kill of a creature of one of `creatureTypes` gives `min` to `max` pieces of
// one cloth on `chance` percent of kills, and the creature's level decides which cloth. An item's `levels` give its
// chance per kill.
export const ClothLootSchema = Type.Object({
  creatureTypes: Type.Array(text, { minItems: 1, uniqueItems: true }), chance: percent, min: count, max: count,
  items: Type.Array(Type.Object({ item: RefSchema, levels: levelChances }, { additionalProperties: false }), { minItems: 1 }),
}, { additionalProperties: false });
export type ClothLoot = Static<typeof ClothLootSchema>;

const vendorRowFields = { counterpart: RefSchema, price: PriceSchema, requirements };
export const VendorRowSchema = Type.Object(vendorRowFields, { additionalProperties: false });
export type VendorRow = Static<typeof VendorRowSchema>;

// On a creature page, `lootGroup` distinguishes independent loot lists even when their roll rules agree. It never
// appears in reader text. `variants` names the grouped page variants to which the drop applies.
const variantAnchors = optional(Type.Array(anchor, { minItems: 1, uniqueItems: true }));
export const NpcDropRowSchema = Type.Object({ ...dropRowFields, lootGroup: optional(count), variants: variantAnchors }, { additionalProperties: false });
export type NpcDropRow = Static<typeof NpcDropRowSchema>;
export const NpcVendorRowSchema = Type.Object({ ...vendorRowFields, variants: variantAnchors }, { additionalProperties: false });
export type NpcVendorRow = Static<typeof NpcVendorRowSchema>;

// The rolls of a kill that follow the creature's own loot lists and depend only on the creature's level: World Loot
// for a creature of the World Loot rank or higher, and cloth for a creature type that drops cloth. The Loot guide holds
// what they give at each level. `variants` names the page variants that make the roll when not every variant does.
export const NpcSharedDropSchema = Type.Object({
  roll: Type.Union([Type.Literal("worldLoot"), Type.Literal("cloth")]), variants: variantAnchors,
}, { additionalProperties: false });
export type NpcSharedDrop = Static<typeof NpcSharedDropSchema>;

// A place is the published map space and its displayed area label; placement IDs select spots on that map.
export const PlaceSpotsSchema = Type.Object({ label: text, mapSpaceId: text, spotCount: count, placementIds: Type.Array(text, { uniqueItems: true }) }, { additionalProperties: false });
export type PlaceSpots = Static<typeof PlaceSpotsSchema>;

// Gathering requirements and temporary/blocking availability remain distinct when equivalent source rows merge.
export const GatherRowSchema = Type.Object({
  counterpart: optional(RefSchema), label: text, skill: optional(RefSchema), rank: optional(count),
  min: optional(count), max: optional(count), chance: optional(percent), requirements: Type.Array(RequirementGroupSchema), availability: Type.Array(AvailabilityRuleSchema), placementCount: count, places: Type.Array(PlaceSpotsSchema),
}, { additionalProperties: false });
export type GatherRow = Static<typeof GatherRowSchema>;

// Sources keep their distinct published spots and index the item's shared availability groups.
// `prefabChoices` is present when the object's visual effect picks one of that many chests at random, so the row's
// chance applies only when the effect picks this row's chest. `choiceLabel` names the option that the player selects
// at the object, `cost` is the currency that the option takes, and `pickOne` is the number of items that the player
// picks one of. `actionChance` is present when the object's action that gives the loot runs only that often.
export const ContainerRowSchema = Type.Object({
  counterpart: optional(RefSchema), label: text, min: optional(count), max: optional(count), chance: optional(percent), prefabChoices: optional(count),
  choiceLabel: optional(text), cost: optional(Type.Object({ currency: RefSchema, amount: count }, { additionalProperties: false })), pickOne: optional(count),
  actionChance: optional(percent), openChance: optional(percent), openChanceLevel: optional(count), oddsUnavailable: optional(text),
  availabilityIndex: count, placementCount: count, places: Type.Array(PlaceSpotsSchema),
}, { additionalProperties: false });
export type ContainerRow = Static<typeof ContainerRowSchema>;

export const QuestGivenRowSchema = Type.Object({ counterpart: RefSchema, count }, { additionalProperties: false });
export type QuestGivenRow = Static<typeof QuestGivenRowSchema>;

export const QuestRewardRowSchema = Type.Object({ counterpart: RefSchema, count, choice: Type.Boolean() }, { additionalProperties: false });
export type QuestRewardRow = Static<typeof QuestRewardRowSchema>;

export const QuestLinkRowSchema = Type.Object({ counterpart: RefSchema, role: Type.Union([Type.Literal("gives"), Type.Literal("completes")]) }, { additionalProperties: false });
export type QuestLinkRow = Static<typeof QuestLinkRowSchema>;

export const RecipeRowSchema = Type.Object({ counterpart: RefSchema, count }, { additionalProperties: false });
export type RecipeRow = Static<typeof RecipeRowSchema>;

// A material row keeps its recipe anchor and the output/skill facts needed to read the equation locally.
export const UsedInRecipeRowSchema = Type.Object({
  counterpart: RefSchema, count, product: optional(RecipeRowSchema), skill: optional(RefSchema), requiredLevel: optional(count),
}, { additionalProperties: false });
export type UsedInRecipeRow = Static<typeof UsedInRecipeRowSchema>;

// A published class that starts with the item. The class page shows the count and whether the item starts equipped.
export const StartingGearOfRowSchema = Type.Object({ class: EntityRefSchema }, { additionalProperties: false });
export type StartingGearOfRow = Static<typeof StartingGearOfRowSchema>;

export const ContextualAbilityRefSchema = Type.Object({ ability: RefSchema, rankIndex: count }, { additionalProperties: false });
export type ContextualAbilityRef = Static<typeof ContextualAbilityRefSchema>;
export const AbilityPhaseSchema = Type.Object({ phaseIndex: count, name: optional(text), requirement: optional(text), abilities: Type.Array(ContextualAbilityRefSchema) }, { additionalProperties: false });
export type AbilityPhase = Static<typeof AbilityPhaseSchema>;

export const FactionRewardRowSchema = Type.Object({ counterpart: RefSchema, amount: number }, { additionalProperties: false });
export type FactionRewardRow = Static<typeof FactionRewardRowSchema>;

// A creature of a place. `level` covers the creature's placements in the place, and `roles` their marker categories.
export const CreatureRowSchema = Type.Object({ counterpart: RefSchema, level: optional(PublicLevelSchema), roles: Type.Array(text, { uniqueItems: true }), placementCount: count }, { additionalProperties: false });
export type CreatureRow = Static<typeof CreatureRowSchema>;

const markerCategory = publicMarkerCategory;
export const PlacementGroupSchema = Type.Object({ category: markerCategory, placementCount: Type.Integer({ minimum: 1 }) }, { additionalProperties: false });
export type PlacementGroup = Static<typeof PlacementGroupSchema>;

// A place that a player enters this place from, and the published spots of the teleports that lead here from it.
export const PlaceEntranceSchema = Type.Object({ place: RefSchema, placements }, { additionalProperties: false });
export type PlaceEntrance = Static<typeof PlaceEntranceSchema>;

// A place that a player can enter from the overworld. `placements` are the spots of its entrances in the overworld, or the
// challenge stone that starts it.
export const PlaceToEnterSchema = Type.Object({
  place: EntityRefSchema, group: Type.Union([Type.Literal("dungeon"), Type.Literal("challengeStone"), Type.Literal("other")]),
  levelRange: optional(PublicLevelRangeSchema), placements,
}, { additionalProperties: false });
export type PlaceToEnter = Static<typeof PlaceToEnterSchema>;

// An interactive object whose `CompleteTask` action completes an objective's task. The object has no page,
// so the row carries its placements.
export const ObjectiveCompletionSchema = Type.Object({ label: optional(text), placements, availability }, { additionalProperties: false });
export type ObjectiveCompletion = Static<typeof ObjectiveCompletionSchema>;

// Quest objectives follow the native task types. `text` is the task's authored description, or its name
// when it has none. `unsupported` keeps the raw type name so a task the decoder does not understand stays
// visible instead of vanishing.
const objectiveBase = { index: count, text, completions: Type.Array(ObjectiveCompletionSchema), locations: optional(placements), timeLimit: optional(number) };
export const QuestObjectiveSchema = Type.Union([
  Type.Object({ ...objectiveBase, type: Type.Literal("killNpc"), target: RefSchema, count: Type.Integer({ minimum: 1 }) }, { additionalProperties: false }),
  Type.Object({ ...objectiveBase, type: Type.Literal("getItem"), target: RefSchema, count: Type.Integer({ minimum: 1 }), keepItems: Type.Boolean() }, { additionalProperties: false }),
  Type.Object({ ...objectiveBase, type: Type.Literal("talkToNpc"), target: RefSchema }, { additionalProperties: false }),
  Type.Object({ ...objectiveBase, type: Type.Literal("useItem"), target: RefSchema, count: Type.Integer({ minimum: 1 }) }, { additionalProperties: false }),
  Type.Object({ ...objectiveBase, type: Type.Literal("enterScene"), target: RefSchema }, { additionalProperties: false }),
  Type.Object({ ...objectiveBase, type: Type.Literal("enterRegion") }, { additionalProperties: false }),
  Type.Object({ ...objectiveBase, type: Type.Literal("learnAbility"), target: RefSchema }, { additionalProperties: false }),
  Type.Object({ ...objectiveBase, type: Type.Literal("unsupported"), rawType: text }, { additionalProperties: false }),
]);
export type QuestObjective = Static<typeof QuestObjectiveSchema>;

export const QuestObjectiveRowSchema = Type.Object({ counterpart: RefSchema, objective: QuestObjectiveSchema }, { additionalProperties: false });
export type QuestObjectiveRow = Static<typeof QuestObjectiveRowSchema>;

// A character that starts or completes a quest, with the areas where its variants that do so stand.
const questPerson = { npc: RefSchema, areas: Type.Array(text, { uniqueItems: true }), locations: optional(placements) };
export const QuestTurnInSchema = Type.Object(questPerson, { additionalProperties: false });
export type QuestTurnIn = Static<typeof QuestTurnInSchema>;

// How a quest starts. An NPC has its own page and locations, so its row links the NPC and names the areas
// where it stands. A world quest zone and an interactive object have no page, so their rows carry
// placements. `pool` lists the other quests that the same zones offer.
export const QuestStartSchema = Type.Union([
  Type.Object({ kind: Type.Literal("npc"), ...questPerson }, { additionalProperties: false }),
  Type.Object({ kind: Type.Literal("worldZone"), placements, availability, zoneDelaySeconds: optional(number), pool: refs }, { additionalProperties: false }),
  Type.Object({ kind: Type.Literal("object"), label: optional(text), placements, availability }, { additionalProperties: false }),
]);
export type QuestStart = Static<typeof QuestStartSchema>;

// A world source whose availability names the quest. `subjects` link the creatures that a spawner spawns or
// the station that a station source serves; `label` names an object or container. The rules are the
// source's complete availability, not only the rules that name the quest.
export const QuestWorldChangeSchema = Type.Object({
  sourceKind: Type.Union([Type.Literal("creature"), Type.Literal("object"), Type.Literal("container"), Type.Literal("resource"), Type.Literal("craftingStation"), Type.Literal("worldZone")]),
  subjects: refs, label: optional(text), availability: Type.Array(AvailabilityRuleSchema, { minItems: 1 }), placements,
}, { additionalProperties: false });
export type QuestWorldChange = Static<typeof QuestWorldChangeSchema>;

// Where a creature appears. An entry groups the placements of variants that share a place label, availability,
// level, roles, quests, and random choice, and `variants` names those variants. `alternative` gives the chance that
// the entry's spawn is active, and `options` counts the random spots of the entry that the game picks one from.
export const NpcLocationSchema = Type.Object({
  label: text, placements: Type.Array(PlacementRefSchema, { minItems: 1 }), spotCount: count, availability,
  level: optional(PublicLevelSchema), alternative: optional(PublicAlternativeSchema),
  variants: Type.Array(anchor, { minItems: 1, uniqueItems: true }),
  roles: Type.Array(publicMarkerCategory, { uniqueItems: true }),
  quests: Type.Array(QuestLinkRowSchema),
}, { additionalProperties: false });
export type NpcLocation = Static<typeof NpcLocationSchema>;

// The authored `RPGWorldQuest` timing in seconds: active duration once it spawns, the cooldowns after
// completion and after expiry, the random jitter added to a cooldown, and the random initial cooldown.
export const WorldQuestFactsSchema = Type.Object({
  availableSeconds: number, cooldownAfterCompletionSeconds: number, cooldownAfterExpirySeconds: number, cooldownJitterSeconds: number, initialRollSeconds: number,
}, { additionalProperties: false });
export type WorldQuestFacts = Static<typeof WorldQuestFactsSchema>;

export const ArtSchema = Type.Object({ icon: optional(ArtRefSchema), portrait: optional(ArtRefSchema), artwork: optional(ArtRefSchema) }, { additionalProperties: false });
export type Art = Static<typeof ArtSchema>;

// A document names where its entity is only when the entity occupies space itself. A creature and
// a property stand at placements. A place IS a map space and, for a region, a region area, so it
// carries that space rather than a marker. An item, a quest, an ability, and a recipe occupy no
// space at all; a reader reaches their places through the entities that do.
const documentBase = { ref: EntityRefSchema, description: nullableText, art: ArtSchema };

// A set's tiers reward wearing a number of its members, which is what the game's tooltip shows
// under the member list: "(3) Tier 1: +10% Poison Damage, +10 Dodge chance".
export const GearSetTierSchema = Type.Object({ equipped: Type.Integer({ minimum: 1 }), stats: Type.Array(StatRowSchema) }, { additionalProperties: false });
export type GearSetTier = Static<typeof GearSetTierSchema>;

// The gear set of an item, in full on each member's page, as the game's item tooltip shows it. `set` links the set's page.
export const GearSetSchema = Type.Object({ set: RefSchema, members: refs, tiers: Type.Array(GearSetTierSchema) }, { additionalProperties: false });
export type GearSet = Static<typeof GearSetSchema>;

// The skill levels where a craft gives base experience, from the verified crafting rule: full, half, or none. `to` is
// absent when the band reaches the skill's highest level. `experience` is the base amount before skill modifiers.
export const RecipeExperienceBandSchema = Type.Object({
  band: Type.Union([Type.Literal("full"), Type.Literal("half"), Type.Literal("none")]),
  from: count, to: optional(count), experience: count,
}, { additionalProperties: false });
export type RecipeExperienceBand = Static<typeof RecipeExperienceBandSchema>;
// A rank's required skill level and base experience. A rank with no base experience has no bands. `highestLevel` is the
// highest level of the recipe's skill, where the last band ends.
export const RecipeRankSchema = Type.Object({ rank: count, requiredLevel: count, highestLevel: count, baseExperience: count, bands: Type.Array(RecipeExperienceBandSchema) }, { additionalProperties: false });
export type RecipeRank = Static<typeof RecipeRankSchema>;

// One recipe as the Crafting section of its product and the Teaches section of a recipe item show it. `recipe` keeps
// the key and the formatted name of the recipe, which has no page. `ranks` is empty when the recipe's skill does not
// resolve. `taughtBy` lists the published items whose game action teaches the recipe.
export const CraftSchema = Type.Object({
  recipe: Type.Object({ key: text, name: text }, { additionalProperties: false }),
  product: optional(RecipeRowSchema), station: optional(RefSchema), skill: optional(RefSchema), learnedByDefault: Type.Boolean(),
  materials: Type.Array(RecipeRowSchema), ranks: Type.Array(RecipeRankSchema), taughtBy: refs,
}, { additionalProperties: false });
export type Craft = Static<typeof CraftSchema>;

// A mechanics topic explains a game system of the published build. Its key and slug belong to the publication, not to a
// game record. A rule is `verified` when native evidence of the build proves its phrase, and `unknown` when the phrase
// names a branch that the evidence does not resolve. `phrase` names each operand as `{name}`, and `operands` holds its
// number, and `{#n}` names link `n` inside the sentence. A phrase without link tokens leads into the closing list of its
// `links`. The evidence stays in the rules record and the catalog.
export const MechanicsRuleSchema = Type.Object({
  id: anchor, status: Type.Union([Type.Literal("verified"), Type.Literal("unknown")]), phrase: text,
  operands: Type.Record(Type.String({ pattern: "^[a-z][A-Za-z0-9]*$" }), number), links: refs,
}, { additionalProperties: false });
export type MechanicsRule = Static<typeof MechanicsRuleSchema>;

// Entity placements retain only a target and the guide section that explains it. Rule prose lives in the guide.
export const PlacedRuleSchema = Type.Object({
  target: anchor, guide: EntityRefSchema, section: anchor,
  levelChances: optional(Type.Array(Type.Object({ level: count, chance: percent }, { additionalProperties: false }), { minItems: 1 })),
}, { additionalProperties: false });
export type PlacedRule = Static<typeof PlacedRuleSchema>;

// Captured build settings travel with eligible gear so the page never substitutes site constants.
// A preview uses template stats only; saved rolls, socketed gems and Heroic bonuses are separate.
export const CorruptionPreviewSchema = Type.Object({
  maxLevel: Type.Integer({ minimum: 1 }), allStatsPercentPerLevel: number,
  statBonuses: Type.Array(Type.Object({ stat: RefSchema, amountPerLevel: number, isPercent: Type.Boolean() }, { additionalProperties: false })),
}, { additionalProperties: false });
export type CorruptionPreview = Static<typeof CorruptionPreviewSchema>;
// A timed run always grants its token. Equipment in a boss reward table can appear in the bag.
export const DungeonRewardSchema = Type.Object({
  place: EntityRefSchema, bosses: Type.Array(EntityRefSchema), guaranteed: Type.Boolean(),
}, { additionalProperties: false });
export type DungeonReward = Static<typeof DungeonRewardSchema>;
// A template token has no saved value or affixes. These settings explain what its saved tooltip
// describes without pretending that the template is a particular rolled token.
export const CorruptionTokenInfoSchema = Type.Object({
  mobStatBonuses: optional(Type.Array(Type.Object({ stat: RefSchema, amountPerLevel: number, isPercent: Type.Boolean() }, { additionalProperties: false }))),
  affixesPerToken: optional(count),
}, { additionalProperties: false });


// An enchanting item's authored requirements all apply to the same piece of gear.
export const EnchantingSchema = Type.Object({
  fits: Type.Array(text, { minItems: 1 }),
  tiers: Type.Array(Type.Object({
    tier: count, successRate: percent, seconds: number, stats: Type.Array(StatRowSchema),
    currencyCosts: Type.Array(PriceSchema), itemCosts: Type.Array(Type.Object({ item: RefSchema, count }, { additionalProperties: false })),
  }, { additionalProperties: false }), { minItems: 1 }),
}, { additionalProperties: false });
export type Enchanting = Static<typeof EnchantingSchema>;

export const ItemFactsSchema = Type.Object({
  rarity: optional(text), itemType: optional(text), slot: optional(text), weaponType: optional(text), armorType: optional(text), weaponSlot: optional(text),
  attackSpeed: optional(number), minDamage: optional(count), maxDamage: optional(count), weaponDamageLabel: optional(text),
  // The game's weapon line is the damage range followed by this label ("8 - 13 Slashing Damage (Melee)"), with the
  // speed and the damage per second below it. A corruption preview changes only the range.
  itemPower: optional(number), damagePerSecond: optional(number),
  corruption: optional(CorruptionPreviewSchema), heroic: optional(Type.Object({ statBonusPercent: number }, { additionalProperties: false })),
  // Gear that only creatures in these places drop, where the Heroic tier pauses, so it never becomes Heroic.
  heroicPausedIn: optional(Type.Array(RefSchema, { minItems: 1 })),
  dungeonRewards: optional(Type.Array(DungeonRewardSchema, { minItems: 1 })), tokenInfo: optional(CorruptionTokenInfoSchema),
  stats: Type.Array(StatRowSchema), randomStats: Type.Array(RandomStatRowSchema), randomStatsMax: count,
  sockets: Type.Array(SocketRowSchema), gem: optional(GemSchema),
  enchantment: optional(RefSchema), sellPrice: optional(PriceSchema), buyPrice: optional(PriceSchema), currency: optional(RefSchema),
  enchanting: optional(EnchantingSchema),
  stackLimit: count, questDropOnly: Type.Boolean(), corruptionToken: Type.Boolean(),
  // A direct item action has a known rank; a game action targets an ability without publishing a rank.
  actionAbilities: Type.Array(Type.Object({ ability: RefSchema, rankIndex: optional(count) }, { additionalProperties: false })), useLines: Type.Array(NativeTextLineSchema),
  // `levelRequirement` is the threshold of the item's Level equipment requirement, which lists and search sort by.
  equipmentRequirements: requirements, levelRequirement: optional(count), useConditions: requirements, gearSet: optional(GearSetSchema),
}, { additionalProperties: false });
export type ItemFacts = Static<typeof ItemFactsSchema>;

export const CurrencyPurchaseRowSchema = Type.Object({
  item: RefSchema, price: PriceSchema, soldBy: Type.Array(RefSchema, { minItems: 1 }),
}, { additionalProperties: false });
export type CurrencyPurchaseRow = Static<typeof CurrencyPurchaseRowSchema>;
// The Heart's authored stone requirements name only the destinations reached by the scanned stone's child teleports.
export const ChallengeStoneUseSchema = Type.Object({
  stoneName: optional(text), regionName: optional(text), spot: optional(PlacementRefSchema),
  destinations: Type.Array(EntityRefSchema), unlinkedDestinations: optional(Type.Array(text)), count,
}, { additionalProperties: false });
export type ChallengeStoneUse = Static<typeof ChallengeStoneUseSchema>;


export const AdventurerItemRowSchema = Type.Union([
  Type.Object({ kind: Type.Literal("kitUpgradeItem"), adventurer: RefSchema }, { additionalProperties: false }),
  Type.Object({ kind: Type.Literal("equipmentBand"), minimumContentLevel: count }, { additionalProperties: false }),
  Type.Object({ kind: Type.Literal("equipmentReward"), chance: percent }, { additionalProperties: false }),
]);

export const ItemUseChestSchema = Type.Object({
  maxDrops: count, chance: percent,
  rows: Type.Array(Type.Object({ item: RefSchema, min: count, max: count, chance: percent })),
}, { additionalProperties: false });
export const ItemUsePackSchema = Type.Object({
  classes: refs, minLevel: optional(count), maxLevel: optional(count),
  entries: Type.Array(Type.Object({ item: RefSchema, min: count, max: count })),
  bonusChance: percent, worldShare: percent, minimumPicks: count, maximumPicks: optional(count),
  armorType: optional(text), stats: Type.Array(RefSchema),
  // The world loot that the band can give each class, with the character levels at which each item can appear. An
  // item without `max` stays available at every higher level of an open band.
  worldLoot: Type.Array(Type.Object({
    class: EntityRefSchema,
    items: Type.Array(Type.Object({ item: RefSchema, levels: Type.Array(Type.Object({ min: count, max: optional(count) }, { additionalProperties: false }), { minItems: 1 }) }, { additionalProperties: false })),
  }, { additionalProperties: false })),
}, { additionalProperties: false });
export type ItemUsePack = Static<typeof ItemUsePackSchema>;
export const ItemUseSchema = Type.Object({
  chests: Type.Array(ItemUseChestSchema), packs: Type.Array(ItemUsePackSchema),
  itemChanges: Type.Array(Type.Object({ action: Type.Union([Type.Literal("Gain"), Type.Literal("Remove")]), item: RefSchema, count })),
}, { additionalProperties: false });
export type ItemUse = Static<typeof ItemUseSchema>;
// An item that the use of another item gives: an entry of a supply pack band, with the classes and the levels of the
// band, or a row of a chest that the use spawns, with the recorded row chance. Neither claims an effective chance.
export const FromItemRowSchema = Type.Union([
  Type.Object({ kind: Type.Literal("pack"), source: EntityRefSchema, classes: refs, minLevel: optional(count), maxLevel: optional(count), min: count, max: count }, { additionalProperties: false }),
  Type.Object({ kind: Type.Literal("chest"), source: EntityRefSchema, min: count, max: count, chance: percent }, { additionalProperties: false }),
]);
export type FromItemRow = Static<typeof FromItemRowSchema>;
export const LootTableMembershipSchema = Type.Object({
  name: text, source: optional(RefSchema), world: optional(Type.Boolean()),
}, { additionalProperties: false });
export type LootTableMembership = Static<typeof LootTableMembershipSchema>;

// The cloth that the cloth roll of a kill can give: `chance` percent of kills of a creature of one of `creatureTypes`
// give `min` to `max` pieces of one cloth. Each of `levels` gives this cloth's chance per kill at its first and last
// creature level; in between, the chance changes steadily. The last range has no maximum level.
export const ClothDropSchema = Type.Object({
  creatureTypes: Type.Array(text, { minItems: 1, uniqueItems: true }), chance: percent, min: count, max: count,
  levels: Type.Array(Type.Object({ minLevel: count, maxLevel: optional(count), startChance: percent, endChance: optional(percent) }, { additionalProperties: false }), { minItems: 1 }),
}, { additionalProperties: false });
export type ClothDrop = Static<typeof ClothDropSchema>;
// A quest pickup that gives this item while its quest's task to get the item is open, and no more than the task still
// needs. A creature pickup appears where a creature of `counterpart` dies; a placed pickup sits at the spots of `places`.
// `amount` is the most that one pickup gives.
export const QuestPickupRowSchema = Type.Union([
  Type.Object({ kind: Type.Literal("creature"), counterpart: RefSchema, quest: optional(RefSchema), amount: count }, { additionalProperties: false }),
  Type.Object({ kind: Type.Literal("placed"), quest: optional(RefSchema), amount: count, singleUse: Type.Boolean(), placementCount: count, places: Type.Array(PlaceSpotsSchema) }, { additionalProperties: false }),
]);
export type QuestPickupRow = Static<typeof QuestPickupRowSchema>;
// The Dungeon Finder gives this item once after each successful Random run. `dungeons` are the places that it can queue.
export const DungeonFinderRewardSchema = Type.Object({ dungeons: Type.Array(EntityRefSchema) }, { additionalProperties: false });
export type DungeonFinderReward = Static<typeof DungeonFinderRewardSchema>;

// Effects applied by using the item or by a stat's on-hit proc, including the duration of the effect itself.
export const ItemAppliedEffectSchema = Type.Object({
  effect: RefSchema, trigger: Type.Union([Type.Literal("Use"), Type.Literal("On hit"), Type.Literal("After enchanting, on hit")]),
  chance: optional(number), durationSeconds: optional(number),
}, { additionalProperties: false });
export const PublicItemSchema = Type.Object({
  ...documentBase, facts: ItemFactsSchema, sourceSpotCount: count, sourceAvailabilities: Type.Array(availability),
  droppedBy: Type.Array(DropRowSchema), soldBy: Type.Array(VendorRowSchema), buys: Type.Array(CurrencyPurchaseRowSchema), gatheredFrom: Type.Array(GatherRowSchema),
  inContainers: Type.Array(ContainerRowSchema), collectedFrom: Type.Array(ContainerRowSchema), rewardedBy: Type.Array(QuestRewardRowSchema), givenBy: Type.Array(QuestGivenRowSchema),
  // `crafting` is the recipe that makes the item, and `teaches` the recipe of the item's first Recipe rank-up game action,
  // which the game's item tooltip reads. A row of `usedInRecipes` links the product's Crafting section and carries the
  // matching product quantity, skill, and verified first-rank gate for the material's recipe equation.
  crafting: optional(CraftSchema), teaches: optional(CraftSchema), usedInRecipes: Type.Array(UsedInRecipeRowSchema), usedInQuests: Type.Array(QuestObjectiveRowSchema),
  startingGearOf: Type.Array(StartingGearOfRowSchema), startingGearOfAdventurers: refs,
  fromItems: Type.Array(FromItemRowSchema), gainedFromItems: refs, lootTables: Type.Array(LootTableMembershipSchema),
  // `worldLoot` is the item's chance per kill by the creature levels whose World Loot can give it.
  worldLoot: optional(ItemWorldLootSchema), clothDrop: optional(ClothDropSchema),
  questPickups: Type.Array(QuestPickupRowSchema), dungeonFinder: optional(DungeonFinderRewardSchema), placedRules: Type.Array(PlacedRuleSchema),
  adventurers: Type.Array(AdventurerItemRowSchema),
  whenUsed: ItemUseSchema, appliesEffects: Type.Array(ItemAppliedEffectSchema),
  challengeStoneUses: optional(Type.Array(ChallengeStoneUseSchema)),
}, { additionalProperties: false });
export type PublicItem = Static<typeof PublicItemSchema>;

// An adventurer's gear preference: the armor type and weapon types that it takes as upgrades or claims from loot, and the
// stat that counts most when it scores gear (AdventurerWorldEngine.UpgradeEquipment and EquipmentScore,
// CompanionLootManager.ShouldCompanionNeed). It does not change what a kill drops.
export const LootSpecializationSchema = Type.Object({ armorType: optional(text), weaponTypes: Type.Array(text), stat: optional(RefSchema) }, { additionalProperties: false });
export type LootSpecialization = Static<typeof LootSpecializationSchema>;

// Facts that every variant of the page shares. `level` summarizes the levels of all locations. A fact that differs
// between variants is absent here and appears in each variant.
// `experience` describes one kill before modifiers: a whole roll from `min` to `max`, plus `perLevel` for each level
// of the killed creature.
// A kill's roll and level bonus. `levelDifference` holds the percentages that change a kill of a creature above or below
// the player's level, and `levelCap` the character level cap, where a creature level range without a maximum ends.
const killExperience = Type.Object({
  min: count, max: count, perLevel: count,
  levelDifference: optional(Type.Object({ higher: number, lower: number }, { additionalProperties: false })), levelCap: optional(count),
}, { additionalProperties: false });
// NPC records keep authored stat bonuses and growth distinct from the common starting stat.
// A missing input remains absent rather than implying a complete in-game total.
export const NpcStatRowSchema = Type.Object({
  stat: RefSchema, amount: number, isPercent: Type.Boolean(),
  startingValue: optional(number), perLevel: optional(number),
  minValue: optional(number), maxValue: optional(number), startPercentage: optional(number),
}, { additionalProperties: false });
export type NpcStatRow = Static<typeof NpcStatRowSchema>;
export const NpcFactsSchema = Type.Object({
  level: optional(PublicLevelSchema),
  npcType: optional(text), creatureType: optional(text), tameable: optional(Type.Boolean()), family: optional(text),
  faction: optional(RefSchema), species: optional(RefSchema),
  roles: Type.Array(markerCategory, { uniqueItems: true }),
  respawn: optional(Type.Object({ min: number, max: number }, { additionalProperties: false })),
  experience: optional(killExperience),
  stats: Type.Array(NpcStatRowSchema), immunities: Type.Array(text, { uniqueItems: true }), aggroRange: optional(number),
  lootSpecialization: optional(LootSpecializationSchema),
}, { additionalProperties: false });
export type NpcFacts = Static<typeof NpcFactsSchema>;

// The authored record facts that can differ between the variants of one page.
export const NPC_VARIANT_FIELD_VALUES = ["npcType", "creatureType", "tameable", "family", "faction", "species", "respawn", "experience", "stats", "immunities", "aggroRange", "lootSpecialization", "abilityPhases", "factionRewards", "linkedNpc"] as const;
export type NpcVariantField = typeof NPC_VARIANT_FIELD_VALUES[number];
const npcVariantField = Type.Union([
  Type.Literal("npcType"), Type.Literal("creatureType"), Type.Literal("tameable"), Type.Literal("family"), Type.Literal("faction"), Type.Literal("species"), Type.Literal("respawn"), Type.Literal("experience"),
  Type.Literal("stats"), Type.Literal("immunities"), Type.Literal("aggroRange"), Type.Literal("lootSpecialization"), Type.Literal("abilityPhases"), Type.Literal("factionRewards"), Type.Literal("linkedNpc"),
]);

export const NpcVariantFactsSchema = Type.Object({
  npcType: optional(text), creatureType: optional(text), tameable: optional(Type.Boolean()), family: optional(text), faction: optional(RefSchema), species: optional(RefSchema),
  respawn: optional(Type.Object({ min: number, max: number }, { additionalProperties: false })),
  experience: optional(killExperience),
  stats: optional(Type.Array(NpcStatRowSchema)), immunities: optional(Type.Array(text, { uniqueItems: true })), aggroRange: optional(number),
  lootSpecialization: optional(LootSpecializationSchema), abilityPhases: optional(Type.Array(AbilityPhaseSchema)),
  factionRewards: optional(Type.Array(FactionRewardRowSchema)), linkedNpc: optional(RefSchema),
}, { additionalProperties: false });
export type NpcVariantFacts = Static<typeof NpcVariantFactsSchema>;

// One authored record of the creature. `label` tells the variant apart from the others, and `facts` holds values for
// the page's `variantFields` that this record has. `level` covers the variant's locations. `portrait` is present when
// it differs from the page portrait.
export const NpcVariantSchema = Type.Object({
  key: text, anchor, label: text, level: optional(PublicLevelSchema), portrait: optional(ArtRefSchema), facts: NpcVariantFactsSchema,
}, { additionalProperties: false });
export type NpcVariant = Static<typeof NpcVariantSchema>;

// An item that adventurers can take as gear, with what it is.
const adventurerGearItem = { item: RefSchema, type: optional(text) };
export const AdventurerGearItemSchema = Type.Object(adventurerGearItem, { additionalProperties: false });
// The gear of an adventurer: the chance that a finished job tries an upgrade from the reward gear list, and the items of
// the adventurer's own gear kit, if it has one.
export const NpcAdventurerGearSchema = Type.Object({ rewardChance: percent, kit: Type.Array(AdventurerGearItemSchema) }, { additionalProperties: false });
// The party roles that the Dungeon Finder fills.
export const AdventurerRoleSchema = Type.Union([Type.Literal("Tank"), Type.Literal("Healer"), Type.Literal("Damage")]);
export type AdventurerRole = Static<typeof AdventurerRoleSchema>;
// What the game sets up for an adventurer on the world roster: the class and race, the party role, the talent tree in
// which the adventurer spends points first, linked to that tree on the class page, the level at which every save starts
// the adventurer, and the hours of play on a character after which the adventurer joins. `defaultRole` marks an
// adventurer without a role of their own, whom the Dungeon Finder places in a damage role.
const adventurerFacts = {
  class: RefSchema, race: optional(RefSchema), role: AdventurerRoleSchema, defaultRole: optional(Type.Literal(true)),
  preferredTree: optional(RefSchema), startingLevel: Type.Integer({ minimum: 1 }), joinAfterHours: count,
};
// An adventurer's page also names the abilities that the adventurer learns first when their requirements allow.
export const NpcAdventurerSchema = Type.Object({ ...adventurerFacts, priorityAbilities: refs }, { additionalProperties: false });
export type NpcAdventurer = Static<typeof NpcAdventurerSchema>;
export const AdventurerRosterRowSchema = Type.Object({ adventurer: RefSchema, ...adventurerFacts }, { additionalProperties: false });
export type AdventurerRosterRow = Static<typeof AdventurerRosterRowSchema>;
export const FlightStopSchema = Type.Object({
  id: text, name: text, master: optional(RefSchema), knownInitially: Type.Boolean(),
}, { additionalProperties: false });
export type FlightStop = Static<typeof FlightStopSchema>;
export const FlightRouteSchema = Type.Object({
  from: text, to: text, bidirectional: Type.Boolean(), fare: count, currency: optional(RefSchema),
}, { additionalProperties: false });
export const FlightNetworkSchema = Type.Object({
  id: text, scene: text, stops: Type.Array(FlightStopSchema), routes: Type.Array(FlightRouteSchema),
}, { additionalProperties: false });
export type FlightNetwork = Static<typeof FlightNetworkSchema>;
export const NpcFlightsSchema = Type.Object({
  stop: FlightStopSchema, destinations: Type.Array(Type.Object({
    destination: FlightStopSchema, direct: Type.Boolean(), fare: optional(count), currency: optional(RefSchema),
  }, { additionalProperties: false })),
}, { additionalProperties: false });
export type NpcFlights = Static<typeof NpcFlightsSchema>;

export const NpcAppliedEffectSchema = Type.Object({
  effect: RefSchema, via: Type.Union([Type.Literal("Invitation"), Type.Literal("NPC Ability")]), ability: optional(RefSchema),
  durationSeconds: optional(number), summons: optional(RefSchema),
  rank: optional(count), chance: optional(number), target: optional(text),
}, { additionalProperties: false });
export type NpcAppliedEffect = Static<typeof NpcAppliedEffectSchema>;
export const SourceActionSchema = Type.Object({ label: text, owner: optional(RefSchema) }, { additionalProperties: false });
export type SourceAction = Static<typeof SourceActionSchema>;

// A page groups the records that share a display name. `variantFields` lists the record facts that differ between
// them, so an empty list means that the variants differ only in where, when, and with what services they appear.
export const PublicNpcSchema = Type.Object({
  ...documentBase, facts: NpcFactsSchema,
  variantFields: Type.Array(npcVariantField, { uniqueItems: true }), variants: Type.Array(NpcVariantSchema, { minItems: 1 }),
  locations: Type.Array(NpcLocationSchema), places: Type.Array(PlaceSpotsSchema), spotCount: count,
  drops: Type.Array(NpcDropRowSchema), sharedDrops: Type.Array(NpcSharedDropSchema), sells: Type.Array(NpcVendorRowSchema), quests: Type.Array(QuestLinkRowSchema),
  summonedBy: refs, spawnedBy: Type.Array(Type.Object({ label: text, place: RefSchema }, { additionalProperties: false })),
  recruitedByActions: Type.Array(SourceActionSchema),
  abilityPhases: Type.Array(AbilityPhaseSchema), factionRewards: Type.Array(FactionRewardRowSchema),
  usedInQuests: Type.Array(QuestObjectiveRowSchema), bossOf: refs, hunter: optional(RefSchema), linkedNpc: optional(RefSchema), placedRules: Type.Array(PlacedRuleSchema),
  appliedEffects: Type.Array(NpcAppliedEffectSchema),
  adventurerGear: optional(NpcAdventurerGearSchema), adventurer: optional(NpcAdventurerSchema),
  flights: optional(Type.Array(NpcFlightsSchema)),
}, { additionalProperties: false });
export type PublicNpc = Static<typeof PublicNpcSchema>;

// `levelRange` is the range the game's quest UI shows as "[min-max]"; `levelRequirement` is the minimum level
// that the quest's mandatory requirements set.
export const QuestFactsSchema = Type.Object({
  chain: optional(Type.Object({ name: text, order: Type.Integer() }, { additionalProperties: false })),
  repeatable: Type.Boolean(), turnInWithoutNpc: Type.Boolean(), requirements,
  levelRange: optional(PublicLevelRangeSchema), levelRequirement: optional(count), experience: optional(count), objectiveText: optional(text), completedDescription: optional(text),
  worldQuest: optional(WorldQuestFactsSchema),
}, { additionalProperties: false });
export type QuestFacts = Static<typeof QuestFactsSchema>;

// `chainQuests` lists the chain in authored order and includes this quest. `unlocks` lists the quests whose
// requirements name this quest. `dungeon` is the dungeon that the game assigns to the quest's objectives.
export const PublicQuestSchema = Type.Object({
  ...documentBase, facts: QuestFactsSchema,
  starts: Type.Array(QuestStartSchema), turnIns: Type.Array(QuestTurnInSchema), objectives: Type.Array(QuestObjectiveSchema),
  itemsGiven: Type.Array(QuestGivenRowSchema), rewards: Type.Array(QuestRewardRowSchema), rewardChoices: Type.Array(QuestRewardRowSchema),
  chainQuests: refs, unlocks: refs, worldChanges: Type.Array(QuestWorldChangeSchema), dungeon: optional(RefSchema), placedRules: Type.Array(PlacedRuleSchema),
}, { additionalProperties: false });
export type PublicQuest = Static<typeof PublicQuestSchema>;

export const PLACE_TYPE_VALUES = ["dungeon", "zone", "region", "interior"] as const;

// Where a place is on the world map: the map space it occupies, and the region areas that bound
// it. Variants share their host's map space but select only their own unique markers.
export const PlaceSpaceSchema = Type.Object({ mapSpaceId: text, regionIds: Type.Array(text, { uniqueItems: true }), placementIds: optional(Type.Array(text, { uniqueItems: true })) }, { additionalProperties: false });
export type PlaceSpace = Static<typeof PlaceSpaceSchema>;

export const PlaceFactsSchema = Type.Object({
  placeType: Type.Union([Type.Literal("dungeon"), Type.Literal("zone"), Type.Literal("region"), Type.Literal("interior")]),
  levelRange: optional(PublicLevelRangeSchema), guideIncluded: Type.Boolean(),
}, { additionalProperties: false });
export type PlaceFacts = Static<typeof PlaceFactsSchema>;
export const ChallengeStoneStartSchema = Type.Object({
  heart: EntityRefSchema, stoneName: text, regionName: text, spot: PlacementRefSchema, count,
}, { additionalProperties: false });
export type ChallengeStoneStart = Static<typeof ChallengeStoneStartSchema>;
// The timer of a timed dungeon. Each threshold is the time left on the timer when the last boss dies, and the token levels
// that beating it adds. `maxLootItems` is the most items that the reward bag holds besides the token. `altars` are the
// spots of the dungeon's Altar of Corruption, and `guide` is the Corruption guide.
export const TimedDungeonSchema = Type.Object({
  totalSeconds: optional(Type.Number({ exclusiveMinimum: 0 })),
  thresholds: Type.Array(Type.Object({ remainingSeconds: Type.Number({ exclusiveMinimum: 0 }), tokenLevels: Type.Integer({ minimum: 1 }) }, { additionalProperties: false })),
  maxLootItems: optional(count), token: optional(EntityRefSchema), altars: placements, guide: EntityRefSchema,
}, { additionalProperties: false });
export type TimedDungeon = Static<typeof TimedDungeonSchema>;
// The Dungeon Finder can send a player to the dungeon, and a finished Random run gives `supplyPack`.
export const PlaceDungeonFinderSchema = Type.Object({ supplyPack: optional(EntityRefSchema) }, { additionalProperties: false });

// `quests` start in the place; `questObjectives` have an objective target or a completion object in it.
// An object in the place that gives items when used, such as a grave or a locked chest. Rows with the same label, cost,
// choice, and availability merge. `items` are the items it can give, and `placements` are its spots in the place.
export const PlaceLootObjectSchema = Type.Object({
  label: text, choiceLabel: optional(text), cost: optional(Type.Object({ currency: RefSchema, amount: count }, { additionalProperties: false })),
  availability: Type.Array(AvailabilityRuleSchema), items: Type.Array(RefSchema, { minItems: 1 }), placements,
}, { additionalProperties: false });
export type PlaceLootObject = Static<typeof PlaceLootObjectSchema>;
// Playable races whose new characters start in this scene. A race has no page, so keep its key and display name.
export const PlaceStartingRaceSchema = Type.Object({ entityKey: text, name: text }, { additionalProperties: false });
export type PlaceStartingRace = Static<typeof PlaceStartingRaceSchema>;
export const PublicPlaceSchema = Type.Object({
  ...documentBase, facts: PlaceFactsSchema, space: Type.Union([PlaceSpaceSchema, Type.Null()]), variantOf: optional(RefSchema),
  bosses: refs, creatures: Type.Array(CreatureRowSchema), npcs: Type.Array(CreatureRowSchema),
  services: Type.Array(PlacementGroupSchema), heroicConsoles: optional(placements), resources: Type.Array(PlacementGroupSchema), containers: Type.Array(PlacementGroupSchema), lootObjects: Type.Array(PlaceLootObjectSchema),
  quests: refs, questObjectives: refs, properties: refs, entrances: Type.Array(PlaceEntranceSchema), placesToEnter: Type.Array(PlaceToEnterSchema),
  startingRaces: Type.Array(PlaceStartingRaceSchema, { uniqueItems: true }), allPlayableRacesStartHere: Type.Boolean(),
  regions: refs, parent: optional(RefSchema), challengeStoneStart: optional(ChallengeStoneStartSchema),
  zones: optional(Type.Array(Type.Object({ place: EntityRefSchema, label: text }, { additionalProperties: false }))),
  questTurnIns: optional(refs),
  dungeonFinder: optional(PlaceDungeonFinderSchema), timedDungeon: optional(TimedDungeonSchema),
}, { additionalProperties: false });
export type PublicPlace = Static<typeof PublicPlaceSchema>;

export function placeCoverageNotes(place: PublicPlace): string[] {
  const notes: string[] = [];
  if (!place.space) notes.push(place.ref.key.startsWith("regions:") ? "This place is not marked on the map." : "Map unavailable.");
  if (!place.bosses.length && !place.creatures.length && !place.npcs.length && !place.services.length && !place.heroicConsoles?.length
    && !place.resources.length && !place.containers.length && !place.lootObjects.length && !place.quests.length
    && !place.questObjectives.length && !place.questTurnIns?.length && !place.properties.length && !place.entrances.length
    && !place.placesToEnter.length && !place.regions.length && !place.startingRaces.length && !place.zones?.length) {
    notes.push("No published activities or points of interest.");
  }
  return notes;
}

// The authored RPGProperty record: House or Business, and the purchase price, the sell price, and the income in the
// property's currency. The game pays the income of each owned property once every `incomeInterval` seconds of game
// time, only while the game runs.
export const PropertyFactsSchema = Type.Object({
  propertyType: optional(text), price: optional(PriceSchema), sellPrice: optional(PriceSchema), income: optional(PriceSchema),
  incomeInterval: optional(Type.Number({ exclusiveMinimum: 0 })),
}, { additionalProperties: false });
export type PropertyFacts = Static<typeof PropertyFactsSchema>;

// `locations` are the for-sale signs. `place` is their exact named area when it has a page, or their containing scene.
export const PublicPropertySchema = Type.Object({ ...documentBase, facts: PropertyFactsSchema, locations: placements, place: optional(RefSchema) }, { additionalProperties: false });
export type PublicProperty = Static<typeof PublicPropertySchema>;

export const AbilityRankSchema = Type.Object({ rankIndex: count, lines: Type.Array(NativeTextLineSchema, { minItems: 1 }) }, { additionalProperties: false });
export type AbilityRank = Static<typeof AbilityRankSchema>;

// The records of one ability name that share the same rank texts. `keys` lists their catalog entity keys. `icon` is
// present when it differs from the page icon.
// How a published class learns an ability: as its auto attack, or through a node of one of its talent trees. `talent`
// links the row of that node on the class page, and `requirements` are the requirements of the node.
export const LearnerRowSchema = Type.Object({
  class: RefSchema, via: Type.Union([Type.Literal("autoAttack"), Type.Literal("talentTree")]),
  tree: optional(text), tier: optional(count), talent: optional(RefSchema), requirements,
}, { additionalProperties: false });
export type LearnerRow = Static<typeof LearnerRowSchema>;

// `useRequirements` are what a character needs to use the version: costs, such as "Costs 9 Mana", and conditions, such
// as "Ursine Aspect is active". The ability tooltip shows neither.
// A rank's contributions remain separate so a base amount is not mistaken for the whole result.
export const EffectScalingSchema = Type.Object({
  stats: Type.Array(Type.Object({ stat: RefSchema, coefficientPercent: number, source: Type.Union([
    Type.Literal("damageType"), Type.Literal("healing"), Type.Literal("globalHealing"), Type.Literal("explicit"),
  ]) }, { additionalProperties: false })),
  baseAmount: number, baseKind: Type.Union([Type.Literal("flat"), Type.Literal("percentMax"),
    Type.Literal("percentCurrent"), Type.Literal("unknown")]), baseStat: optional(RefSchema),
  category: optional(text), mainType: optional(text), healing: Type.Boolean(), weaponPercent: number,
  weapons: Type.Array(Type.Union([Type.Literal("main hand"), Type.Literal("off hand"), Type.Literal("ranged")]), { uniqueItems: true }),
}, { additionalProperties: false });
export type EffectScaling = Static<typeof EffectScalingSchema>;

export const AbilityAppliedEffectSchema = Type.Object({
  effect: EntityRefSchema, rank: optional(count), effectRank: optional(count), chance: optional(number), target: optional(text),
  durationSeconds: optional(number), endless: optional(Type.Boolean()),
  scaling: optional(EffectScalingSchema),
}, { additionalProperties: false });
export type AbilityAppliedEffect = Static<typeof AbilityAppliedEffectSchema>;

export const AbilityVersionSchema = Type.Object({
  keys: Type.Array(text, { minItems: 1, uniqueItems: true }), anchor, icon: optional(ArtRefSchema),
  ranks: Type.Array(AbilityRankSchema, { minItems: 1 }), useRequirements: requirements, learnedBy: Type.Array(LearnerRowSchema), usedBy: refs, usedByItems: refs, taughtBy: refs,
  unlockedByActions: Type.Array(SourceActionSchema), appliedEffects: Type.Array(AbilityAppliedEffectSchema), scalesWith: refs,
}, { additionalProperties: false });
export type AbilityVersion = Static<typeof AbilityVersionSchema>;

// A page groups the ability records that share a display name. Records whose rank texts differ are separate versions.
export const PublicAbilitySchema = Type.Object({ ...documentBase, versions: Type.Array(AbilityVersionSchema, { minItems: 1 }) }, { additionalProperties: false });
export type PublicAbility = Static<typeof PublicAbilitySchema>;

// The pets whose stats a talent rank changes: the Hunter's beast, every summon, or the summons of one NPC.
export const TalentPetsSchema = Type.Union([
  Type.Object({ kind: Type.Literal("beast") }, { additionalProperties: false }),
  Type.Object({ kind: Type.Literal("summons") }, { additionalProperties: false }),
  Type.Object({ kind: Type.Literal("npc"), npc: RefSchema }, { additionalProperties: false }),
]);
export type TalentPets = Static<typeof TalentPetsSchema>;
// One rank of a passive talent: the stats that it changes, the stats that it changes for each set of pets, and the
// tooltip text that the game authored for a rank that changes no stat.
export const TalentRankSchema = Type.Object({
  rank: count, stats: Type.Array(StatRowSchema),
  petStats: Type.Array(Type.Object({ pets: TalentPetsSchema, stats: Type.Array(StatRowSchema, { minItems: 1 }) }, { additionalProperties: false })),
  text: Type.Array(NativeTextLineSchema),
}, { additionalProperties: false });
export type TalentRank = Static<typeof TalentRankSchema>;
// One node of a talent tree. An ability node links its ability, which carries its icon. A passive talent has its own
// `icon` and shows its first rank and its last rank.
export const TalentRowSchema = Type.Object({
  anchor, tier: count, position: count, name: text, ability: optional(RefSchema), icon: optional(ArtRefSchema), ranks: count,
  first: optional(TalentRankSchema), last: optional(TalentRankSchema), requirements,
}, { additionalProperties: false });
export type TalentRow = Static<typeof TalentRowSchema>;
// `points` names the talent points that the tree spends, and `pointsGuide` is the guide section that explains how you
// earn them when a guide does. `cost` is how many of them learning every rank of every node takes. Each rank costs its
// own amount, and a rank that the class knows from the start costs nothing.
export const TalentTreeSchema = Type.Object({ anchor, name: text, points: optional(text), pointsGuide: optional(PlacedRuleSchema), cost: count, rows: Type.Array(TalentRowSchema) }, { additionalProperties: false });
export type TalentTree = Static<typeof TalentTreeSchema>;
// A class's talents as the game's talent screen lays them out: each tree is a wedge around the centre, `angle` its middle
// and `width` its span in degrees, and each talent sits at the game's position, in the game's coordinates with y pointing
// up. `edges` are the lines that the screen draws from a talent to a talent that requires it, through `points`.
const point = Type.Tuple([number, number]);
export const TalentWebSchema = Type.Object({
  wedges: Type.Array(Type.Object({ tree: anchor, angle: number, width: number }, { additionalProperties: false }), { minItems: 1 }),
  nodes: Type.Array(Type.Object({ talent: anchor, x: number, y: number }, { additionalProperties: false })),
  edges: Type.Array(Type.Object({ from: anchor, to: anchor, points: Type.Array(point, { minItems: 2 }) }, { additionalProperties: false })),
}, { additionalProperties: false });
export type TalentWeb = Static<typeof TalentWebSchema>;
export const TalentPointsSchema = Type.Object({
  name: text, start: count, max: count,
  gains: Type.Array(Type.Object({ trigger: Type.Union([Type.Literal("characterLevelUp"), Type.Literal("skillLevelUp"), Type.Literal("npcKilled"), Type.Literal("itemGained"), Type.Literal("weaponTemplateLevelUp")]), amount: count }, { additionalProperties: false })),
}, { additionalProperties: false });
export type TalentPoints = Static<typeof TalentPointsSchema>;
export const ClassFactsSchema = Type.Object({
  races: refs, weapons: Type.Array(text), autoAttack: optional(RefSchema), talentPoints: Type.Array(TalentPointsSchema), highestLevel: optional(count),
}, { additionalProperties: false });
export type ClassFacts = Static<typeof ClassFactsSchema>;
export const StartingItemRowSchema = Type.Object({ item: RefSchema, count, equipped: Type.Boolean() }, { additionalProperties: false });
export type StartingItemRow = Static<typeof StartingItemRowSchema>;
// Each row is the experience from its level to the next level, from the first level to the level before the cap.
export const LevelCurveSchema = Type.Object({ template: text, cap: count, rows: Type.Array(Type.Object({ level: count, toNext: count }, { additionalProperties: false }), { minItems: 1 }) }, { additionalProperties: false });
export type LevelCurve = Static<typeof LevelCurveSchema>;
const statContributionValues = { starting: number, growth: number, isPercent: Type.Boolean() };
const StatContributionRowSchema = Type.Object({ stat: EntityRefSchema, ...statContributionValues }, { additionalProperties: false });
export type StatContributionRow = Static<typeof StatContributionRowSchema>;
export const PublicClassSchema = Type.Object({
  ...documentBase, facts: ClassFactsSchema,
  stats: Type.Array(StatContributionRowSchema),
  trees: Type.Array(TalentTreeSchema), web: optional(TalentWebSchema), startingGear: Type.Array(StartingItemRowSchema), placedRules: Type.Array(PlacedRuleSchema),
}, { additionalProperties: false });
export type PublicClass = Static<typeof PublicClassSchema>;
// `automatic` is false when a character does not receive the skill automatically.
export const SkillFactsSchema = Type.Object({ highestLevel: optional(count), automatic: Type.Boolean() }, { additionalProperties: false });
export type SkillFacts = Static<typeof SkillFactsSchema>;
// A recipe of the skill. `recipe` keeps the key and the name of the recipe, which has no page. `anchor` is the row's
// anchor, which a reference to a recipe without a published product links. `product` links the Crafting section.
export const SkillRecipeRowSchema = Type.Object({
  recipe: Type.Object({ key: text, name: text }, { additionalProperties: false }), anchor, product: optional(RefSchema), station: optional(RefSchema), requiredLevel: optional(count),
}, { additionalProperties: false });
export type SkillRecipeRow = Static<typeof SkillRecipeRowSchema>;
// `curve` is the skill's level template up to its highest level, when the skill has one.
// A gathering node that trains the skill, with its own requirements and its skill experience per use.
export const SkillGatheringNodeRowSchema = Type.Object({ node: RefSchema, requirements, experience: optional(count) }, { additionalProperties: false });
export type SkillGatheringNodeRow = Static<typeof SkillGatheringNodeRowSchema>;
// The verified ways that give the skill experience. `autoAttack` gives the experience of one hit with a weapon of the
// skill's type. `crafting` and `gathering` are present when a published recipe or gathering node trains the skill.
export const SkillExperienceSourcesSchema = Type.Object({
  autoAttack: optional(Type.Object({ perHit: count }, { additionalProperties: false })), crafting: Type.Boolean(), gathering: Type.Boolean(),
}, { additionalProperties: false });
export type SkillExperienceSources = Static<typeof SkillExperienceSourcesSchema>;
export const PublicSkillSchema = Type.Object({
  ...documentBase, facts: SkillFactsSchema, recipes: Type.Array(SkillRecipeRowSchema), curve: optional(LevelCurveSchema),
  gatheringNodes: Type.Array(SkillGatheringNodeRowSchema), experience: SkillExperienceSourcesSchema, placedRules: Type.Array(PlacedRuleSchema),
}, { additionalProperties: false });
export type PublicSkill = Static<typeof PublicSkillSchema>;

// An item that gives an attunement when you use it. While the attunement lasts, `boost` is added to the weight of each
// of `nodes`. `minutes` is how long it lasts, absent when it lasts until removed.
export const AttunementSchema = Type.Object({
  item: RefSchema, effect: text, boost: number, nodes: Type.Array(RefSchema, { minItems: 1 }), minutes: optional(number),
}, { additionalProperties: false });
export type Attunement = Static<typeof AttunementSchema>;
// Authored weights are not probabilities. `spawnerChances` turns them into each option's chance at a skill level.
export const SpawnerOptionSchema = Type.Object({ node: RefSchema, lowSkillWeight: number, highSkillWeight: number, teaserWeight: number }, { additionalProperties: false });
export type SpawnerOption = Static<typeof SpawnerOptionSchema>;
// One group's denominator is one spawner's eligible options, not the sum of all spawners in the group. `oddsVerified`
// is true when verified rules decide how the weights become chances, so a page may show chances and not only weights.
const spawnerGroupFields = {
  skill: optional(RefSchema), skillCap: count, respawnSeconds: number, jitterSeconds: number, despawnSeconds: number, playerRange: number,
  options: Type.Array(SpawnerOptionSchema, { minItems: 1 }), spawners: Type.Integer({ minimum: 1 }), oddsVerified: Type.Boolean(),
};
export const SpawnerGroupSchema = Type.Object({ ...spawnerGroupFields, placementCount: count, unplaced: count }, { additionalProperties: false });
export type SpawnerGroup = Static<typeof SpawnerGroupSchema>;
// Objects that a scene places directly and that share one cooldown.
export const PlacedNodeGroupSchema = Type.Object({ cooldownSeconds: number, objects: Type.Integer({ minimum: 1 }), placementCount: count, unplaced: count }, { additionalProperties: false });
export type PlacedNodeGroup = Static<typeof PlacedNodeGroupSchema>;
// An item of the node's loot table with its authored count range and chance.
export const NodeYieldRowSchema = Type.Object({ counterpart: RefSchema, min: optional(count), max: optional(count), chance: optional(percent) }, { additionalProperties: false });
export type NodeYieldRow = Static<typeof NodeYieldRowSchema>;
// `requirements` are the node's own requirements, such as a skill level and a tool. `requiredLevel` is the level of the
// requirement on the node's own skill. `variant` is true when another node shares the name but differs in content.
export const GatheringNodeFactsSchema = Type.Object({
  skill: optional(RefSchema), requiredLevel: optional(count), skillExperience: optional(count), characterExperience: optional(count), requirements, variant: Type.Boolean(),
}, { additionalProperties: false });
export type GatheringNodeFacts = Static<typeof GatheringNodeFactsSchema>;
// `placedRules` identify supported computed values and guide explanations, never embed the rule prose.
export const PublicGatheringNodeSchema = Type.Object({
  ...documentBase, facts: GatheringNodeFactsSchema, yields: Type.Array(NodeYieldRowSchema),
  spawners: Type.Array(SpawnerGroupSchema), placed: Type.Array(PlacedNodeGroupSchema), places: Type.Array(PlaceSpotsSchema),
  spotCount: count, placedRules: Type.Array(PlacedRuleSchema),
  // The attunements that favour a node of this node's spawner groups.
  attunements: Type.Array(AttunementSchema),
}, { additionalProperties: false });
export type PublicGatheringNode = Static<typeof PublicGatheringNodeSchema>;

const levelSpan = Type.Object({ count, minLevel: count, maxLevel: count }, { additionalProperties: false });
// The creatures that give character experience, counted by the level at which they spawn: the union of the levels of
// their published placements. A creature whose spawners roll a level is a fixed-level creature. A creature whose
// spawner scales the player's level into a zone range is a scaling creature, and `aboveFixed` lists the scaling
// creatures whose spawned level can exceed the highest fixed level. A creature without a published spawn is not counted.
export const ExperienceSourcesSchema = Type.Object({
  fixedCreatures: levelSpan,
  scalingCreatures: Type.Object({ count, aboveFixed: Type.Array(Type.Object({ creature: RefSchema, level: PublicLevelSchema }, { additionalProperties: false })) }, { additionalProperties: false }),
  quests: Type.Object({ count, maxLevel: count, maxRequirement: optional(count), withoutRange: count }, { additionalProperties: false }),
  levelModifiers: Type.Array(Type.Object({ lower: number, higher: number, creatures: count }, { additionalProperties: false })),
}, { additionalProperties: false });
export type ExperienceSources = Static<typeof ExperienceSourcesSchema>;
// A guide explains its topic in sections. `overview` has at most three sentences. Each section covers one mechanic or
// context. Its `lead` adds context when the verified rules do not already say it, and `rules` follow their recorded order.
// The `id` is the anchor that placed rules link.
export const GuideSectionSchema = Type.Object({ id: anchor, title: text, lead: Type.String(), rules: Type.Array(MechanicsRuleSchema) }, { additionalProperties: false });
export type GuideSection = Static<typeof GuideSectionSchema>;
const guide = { overview: text, sections: Type.Array(GuideSectionSchema, { minItems: 1 }),
  seeAlso: optional(Type.Array(Type.Object({ lead: text, ref: EntityRefSchema }, { additionalProperties: false }))) };
// Each entry is a published creature at one place where it spawns, with its levels there, the levels that its NPC page
// shows. `minExperience` and `maxExperience` are the lowest and highest whole amounts that a kill rolls before modifiers,
// and `experiencePerLevel` is the experience that each level of the creature adds to the roll.
export const KillCalculatorSchema = Type.Object({
  groups: Type.Array(Type.Object({
    place: optional(EntityRefSchema), name: text,
    creatures: Type.Array(Type.Object({
      creature: EntityRefSchema, level: PublicLevelSchema, minExperience: count, maxExperience: count, experiencePerLevel: count,
      lowerModifier: number, higherModifier: number,
    }, { additionalProperties: false }), { minItems: 1 }),
  }, { additionalProperties: false }), { minItems: 1 }),
  defaultCreature: EntityRefSchema, heroicMultiplier: optional(number),
}, { additionalProperties: false });
export type KillCalculator = Static<typeof KillCalculatorSchema>;
export const CharacterProgressionSchema = Type.Object({
  ...documentBase, topic: Type.Literal("character-progression"), curve: LevelCurveSchema, sources: ExperienceSourcesSchema,
  talentPoints: Type.Array(TalentPointsSchema), ...guide, killCalculator: KillCalculatorSchema,
}, { additionalProperties: false });
export type CharacterProgression = Static<typeof CharacterProgressionSchema>;
// The captured values of the build's Heroic tier settings, or the reason that the scan has none.
export const HeroicSettingsSchema = Type.Union([
  Type.Object({
    killExperienceMultiplier: number, essencePoints: optional(text), essenceBaseAmount: count, essencePerAffix: count,
    essenceEliteMultiplier: number, essenceRareMultiplier: number, essenceBossMultiplier: number,
    essenceHealthBaseline: number, essenceHealthFactorMin: number, essenceHealthFactorMax: number,
    baseHealthMultiplier: number, baseDamageMultiplier: number, gearScoreCoefficient: number, maxGearBonus: number,
    affixChance: number, extraAffixChance: number, maxAffixes: count, rareGuaranteedAffixes: count,
    affixLootDropMultiplier: number, heroicGearStatBonusPercent: number,
  }, { additionalProperties: false }),
  Type.Object({ unavailable: text }, { additionalProperties: false }),
]);
export type HeroicSettings = Static<typeof HeroicSettingsSchema>;
// Heroic Essence per kill for each creature rank and affix count at the health baseline, before the stored fraction.
export const EssenceExampleSchema = Type.Object({
  affixCounts: Type.Array(count, { minItems: 1 }),
  rows: Type.Array(Type.Object({ rank: Type.Union([Type.Literal("other"), Type.Literal("elite"), Type.Literal("rare"), Type.Literal("boss")]), essence: Type.Array(number, { minItems: 1 }) }, { additionalProperties: false }), { minItems: 1 }),
}, { additionalProperties: false });
export type EssenceExample = Static<typeof EssenceExampleSchema>;
export const HeroicConsoleLocationSchema = Type.Object({ place: EntityRefSchema, spot: PlacementRefSchema }, { additionalProperties: false });
export type HeroicConsoleLocation = Static<typeof HeroicConsoleLocationSchema>;
export const HeroicTierSchema = Type.Object({
  ...documentBase, topic: Type.Literal("heroic-tier"), settings: HeroicSettingsSchema, ...guide, example: optional(EssenceExampleSchema), consoles: optional(Type.Array(HeroicConsoleLocationSchema)),
}, { additionalProperties: false });
export type HeroicTier = Static<typeof HeroicTierSchema>;
// The most common spawner group of each gathering skill, as an example of weighted node selection. An example names no
// placements; the gathering node pages list them.
export const SpawnerExampleSchema = Type.Object(spawnerGroupFields, { additionalProperties: false });
export type SpawnerExample = Static<typeof SpawnerExampleSchema>;
// A worked craft and a worked gather. `product` links the Crafting section of the crafted item.
export const CraftingExampleSchema = Type.Object({
  craft: Type.Object({ product: EntityRefSchema, skill: RefSchema, rank: RecipeRankSchema }, { additionalProperties: false }),
  gather: Type.Object({ node: EntityRefSchema, skill: RefSchema, levelChances: Type.Array(Type.Object({ level: count, chance: percent }, { additionalProperties: false }), { minItems: 1 }) }, { additionalProperties: false }),
}, { additionalProperties: false });
export type CraftingExample = Static<typeof CraftingExampleSchema>;
// An enchanting material and where to get it. `worldLoot` marks a material that World Loot can give.
export const EnchantingItemRowSchema = Type.Object({
  item: EntityRefSchema, fits: Type.Array(text), stats: Type.Array(StatRowSchema),
  crafting: optional(RefSchema), vendors: refs, drops: refs, worldLoot: optional(Type.Literal(true)),
}, { additionalProperties: false });
// Where each activity starts: the crafting skills with their recipe count and the stations that make their recipes, and
// the gathering skills with their node count.
export const CraftingSkillRowSchema = Type.Object({ skill: EntityRefSchema, recipes: count, stations: Type.Array(EntityRefSchema) }, { additionalProperties: false });
export const GatheringSkillRowSchema = Type.Object({ skill: EntityRefSchema, nodes: count }, { additionalProperties: false });
export const CraftingAndGatheringSchema = Type.Object({
  ...documentBase, topic: Type.Literal("crafting-and-gathering"), ...guide,
  craftingSkills: Type.Array(CraftingSkillRowSchema), gatheringSkills: Type.Array(GatheringSkillRowSchema),
  enchantingItems: Type.Array(EnchantingItemRowSchema),
  spawnerExamples: Type.Array(SpawnerExampleSchema), attunements: Type.Array(AttunementSchema), example: CraftingExampleSchema,
}, { additionalProperties: false });
export type CraftingAndGathering = Static<typeof CraftingAndGatheringSchema>;
// Build-specific settings stay alongside the guide, not embedded as numeric constants in site copy.
const CorruptionBonusSchema = Type.Object({ stat: text, amountPerLevel: number, isPercent: Type.Boolean() }, { additionalProperties: false });
export const CorruptionGuideSchema = Type.Object({
  ...documentBase, topic: Type.Literal("corruption"), ...guide,
  maxLevel: optional(count), gearAllStatsPercentPerLevel: optional(number),
  nativeRules: Type.Object({
    altarWithoutTokenIncrement: count, completionFirstBonus: count, completionSecondBonus: count,
    completionOtherwiseBonus: count, timeoutDecrease: count, timeoutMinimum: count,
  }, { additionalProperties: false }),
  gearStatBonuses: optional(Type.Array(CorruptionBonusSchema)), mobStatBonuses: optional(Type.Array(CorruptionBonusSchema)),
  affixesPerToken: optional(count), affixes: optional(Type.Array(Type.Object({
    name: text, description: text, available: Type.Boolean(),
  }, { additionalProperties: false }))),
  dungeons: Type.Array(Type.Object({
    place: EntityRefSchema, totalSeconds: optional(count), firstRemainingSeconds: optional(count),
    secondRemainingSeconds: optional(count), maxLootItems: optional(count),
    bosses: optional(Type.Array(EntityRefSchema)), rewardsFromBossDrops: optional(Type.Boolean()),
  }, { additionalProperties: false })),
  token: optional(EntityRefSchema),
  tryIt: Type.Object({
    groups: Type.Array(Type.Object({
      place: EntityRefSchema, items: Type.Array(Type.Object({ item: EntityRefSchema, bosses: Type.Array(EntityRefSchema) }, { additionalProperties: false }), { minItems: 1 }),
    }, { additionalProperties: false }), { minItems: 1 }),
    defaultItem: EntityRefSchema,
  }, { additionalProperties: false }),
}, { additionalProperties: false });
export type CorruptionGuide = Static<typeof CorruptionGuideSchema>;
// `worldLoot` and `cloth` give what those rolls of a kill give at each creature level, which creature pages read for
// the level that they show.
export const LootGuideSchema = Type.Object({
  ...documentBase, topic: Type.Literal("loot"), ...guide, worldLoot: optional(WorldLootSchema), cloth: optional(ClothLootSchema),
}, { additionalProperties: false });
export type LootGuide = Static<typeof LootGuideSchema>;
// The gear that adventurers can take as upgrades, each item with what it is. `rewards` is the shared list of job rewards
// and arrival gear, with the adventurer level from which an item can be picked (level 1 for an item without a band).
// `kits` are the gear kits of single adventurers, whose items need no level.
export const AdventurerGearSchema = Type.Object({
  rewards: Type.Array(Type.Object({ ...adventurerGearItem, level: count }, { additionalProperties: false })),
  kits: Type.Array(Type.Object({ adventurer: RefSchema, items: Type.Array(AdventurerGearItemSchema, { minItems: 1 }) }, { additionalProperties: false })),
}, { additionalProperties: false });
export type AdventurerGear = Static<typeof AdventurerGearSchema>;
export const AdventurersGuideSchema = Type.Object({
  ...documentBase, topic: Type.Literal("adventurers"), ...guide, gear: AdventurerGearSchema, roster: Type.Array(AdventurerRosterRowSchema),
}, { additionalProperties: false });
export type AdventurersGuide = Static<typeof AdventurersGuideSchema>;
// A gear set: its pieces with what each piece is, as the item list's Type column names it, then its tiers as the item
// tooltip shows them. `type` is the armor type that all of its pieces share, or Weapons when all of them are weapons.
export const GearSetPieceSchema = Type.Object({ item: RefSchema, type: optional(text) }, { additionalProperties: false });
export type GearSetPiece = Static<typeof GearSetPieceSchema>;
export const PublicGearSetSchema = Type.Object({
  ...documentBase, type: optional(text), pieces: Type.Array(GearSetPieceSchema, { minItems: 1 }), tiers: Type.Array(GearSetTierSchema),
}, { additionalProperties: false });
export type PublicGearSet = Static<typeof PublicGearSetSchema>;

// A currency: the item that holds it in a bag, what merchants sell for it as the currency item's page lists it, the
// properties priced in it, and the quests that reward it.
export const CurrencyPropertyRowSchema = Type.Object({ property: RefSchema, price: count }, { additionalProperties: false });
export type CurrencyPropertyRow = Static<typeof CurrencyPropertyRowSchema>;
// A quest reward of the currency. `choice` is true when the reward is one of the rewards that the player picks one of.
export const CurrencyRewardRowSchema = Type.Object({ quest: RefSchema, amount: count, choice: Type.Boolean() }, { additionalProperties: false });
export type CurrencyRewardRow = Static<typeof CurrencyRewardRowSchema>;
export const PublicCurrencySchema = Type.Object({
  ...documentBase, item: optional(RefSchema), purchases: Type.Array(CurrencyPurchaseRowSchema), properties: Type.Array(CurrencyPropertyRowSchema),
  rewards: Type.Array(CurrencyRewardRowSchema),
}, { additionalProperties: false });
export type PublicCurrency = Static<typeof PublicCurrencySchema>;

// A crafting station: the skills whose recipes it makes, those recipes with their products and required levels, and the
// places where it stands with their spots on the map.
export const StationRecipeRowSchema = Type.Object({ recipe: RefSchema, product: optional(RefSchema), skill: optional(RefSchema), requiredLevel: optional(count) }, { additionalProperties: false });
export type StationRecipeRow = Static<typeof StationRecipeRowSchema>;
export const PublicCraftingStationSchema = Type.Object({
  ...documentBase, skills: Type.Array(RefSchema), recipes: Type.Array(StationRecipeRowSchema), places: Type.Array(PlaceSpotsSchema),
}, { additionalProperties: false });
export type PublicCraftingStation = Static<typeof PublicCraftingStationSchema>;

// Missing or partial capture sets `statsIncomplete`. An empty complete list means there are no displayable contributions.
export const PublicRaceSchema = Type.Object({
  ...documentBase, classes: Type.Array(RefSchema), start: optional(RefSchema), adventurers: Type.Array(RefSchema),
  stats: Type.Array(StatContributionRowSchema), statsIncomplete: optional(Type.Literal(true)),
}, { additionalProperties: false });
export type PublicRace = Static<typeof PublicRaceSchema>;

// A faction: its stances in order with the points that each stance holds and its alignment toward the player, the
// faction's default stance and starting points toward each faction, and the number of published NPCs that belong to it.
// `newCharacter` is a new character's standing with the faction, and `guide` the guide that explains standing.
export const FactionStanceSchema = Type.Object({
  name: text, points: count, alignment: Type.Union([Type.Literal("ally"), Type.Literal("neutral"), Type.Literal("enemy")]),
}, { additionalProperties: false });
export type FactionStance = Static<typeof FactionStanceSchema>;
export const FactionStandingSchema = Type.Object({ stance: text, points: count, alignment: FactionStanceSchema.properties.alignment }, { additionalProperties: false });
export type FactionStanding = Static<typeof FactionStandingSchema>;
export const FactionRelationSchema = Type.Object({ faction: RefSchema, stance: optional(text), startingPoints: count }, { additionalProperties: false });
export type FactionRelation = Static<typeof FactionRelationSchema>;
export const PublicFactionSchema = Type.Object({
  ...documentBase, stances: Type.Array(FactionStanceSchema), relations: Type.Array(FactionRelationSchema), members: count, shownInReputation: Type.Boolean(),
  newCharacter: optional(FactionStandingSchema), guide: optional(EntityRefSchema),
}, { additionalProperties: false });
export type PublicFaction = Static<typeof PublicFactionSchema>;

/** Captured stat definition and all published places that grant or change the stat. */
export const PublicStatSchema = Type.Object({
  ...documentBase, category: optional(text), statCategory: optional(text), note: optional(text), itemListColumn: optional(text), itemListCount: optional(count), unit: Type.Union([Type.Literal("flat"), Type.Literal("percent")]),
  base: number, min: optional(number), max: optional(number), vitality: Type.Boolean(), startPercentage: optional(number),
  recovery: Type.Array(Type.Object({ when: Type.Union([Type.Literal("outside-combat"), Type.Literal("in-combat")]), amount: number, interval: number }, { additionalProperties: false })),
  bonuses: Type.Array(Type.Object({ type: text, amount: number, damageType: optional(text), resistanceStat: optional(RefSchema),
    penetrationStat: optional(RefSchema), stat: optional(RefSchema) }, { additionalProperties: false })),
  onHit: Type.Array(Type.Object({ effect: RefSchema, rank: count, chance: number }, { additionalProperties: false })),
  procCooldown: number,
  grants: Type.Array(Type.Object({ source: RefSchema, family: Type.Union([
    Type.Literal("fixedItems"), Type.Literal("randomItems"), Type.Literal("gems"), Type.Literal("sets"),
    Type.Literal("talents"), Type.Literal("effects"), Type.Literal("enchantments"),
  ]), amount: optional(number), min: optional(number), max: optional(number), percent: optional(Type.Boolean()),
    tier: optional(number), class: optional(RefSchema) }, { additionalProperties: false })),
  sources: Type.Object({ fixedItems: refs, randomItems: refs, gems: refs, sets: refs,
    talents: Type.Array(Type.Object({ talent: RefSchema, class: RefSchema }, { additionalProperties: false })),
    effects: refs, classes: Type.Array(Type.Object({ class: RefSchema, ...statContributionValues }, { additionalProperties: false })),
    enchantments: refs }, { additionalProperties: false }),
  scalesWith: Type.Object({ playerAbilities: refs, creatureAbilities: refs, otherAbilities: refs,
    playerEffects: refs, creatureEffects: refs, otherEffects: refs }, { additionalProperties: false }),
}, { additionalProperties: false });
export type PublicStat = Static<typeof PublicStatSchema>;

/** The recorded timing and type-specific rank actions of an effect, with grouped sources and named-effect checks. */
export const EffectRankActionSchema = Type.Object({
  label: text, amount: optional(number), unit: optional(text), target: optional(RefSchema), detail: optional(text),
}, { additionalProperties: false });
export const PublicEffectSchema = Type.Object({
  ...documentBase, type: text, isState: Type.Boolean(), durationSeconds: number, endless: Type.Boolean(),
  pulses: count, stackLimit: count, persistent: Type.Boolean(), canBeManuallyRemoved: Type.Boolean(),
  ranks: Type.Array(Type.Object({ rank: count, actions: Type.Array(EffectRankActionSchema), scaling: optional(EffectScalingSchema), requiredEffect: optional(RefSchema),
    requiredEffectDamageModifier: optional(number) }, { additionalProperties: false })),
  appliedBy: Type.Array(Type.Object({ source: RefSchema, via: text, rank: optional(count), chance: optional(number),
    target: optional(text) }, { additionalProperties: false })),
  checkedBy: Type.Array(Type.Object({ owner: optional(RefSchema), label: text, state: text, target: text,
    group: optional(text), count: optional(count) }, { additionalProperties: false })),
  worldSources: Type.Array(Type.Object({ family: text, place: optional(RefSchema), sourceCount: count,
    labels: Type.Array(text) }, { additionalProperties: false })),
  explainedBy: Type.Array(Type.Object({ guide: EntityRefSchema, section: anchor, label: text, rule: MechanicsRuleSchema }, { additionalProperties: false })),
}, { additionalProperties: false });
export type PublicEffect = Static<typeof PublicEffectSchema>;

export const CombatGuideSchema = Type.Object({
  ...documentBase, topic: Type.Literal("combat"), ...guide,
  recovery: Type.Array(Type.Object({ stat: RefSchema, entries: Type.Array(Type.Object({
    when: Type.Union([Type.Literal("outside-combat"), Type.Literal("in-combat")]), amount: number, interval: number,
  }, { additionalProperties: false })) }, { additionalProperties: false })),
}, { additionalProperties: false });
export type CombatGuide = Static<typeof CombatGuideSchema>;

// A new character's standing with each faction, and the number of published NPCs of each faction. `standingChanges`
// counts the published creatures, quests, and items that change a standing.
export const FactionsGuideSchema = Type.Object({
  ...documentBase, topic: Type.Literal("factions"), ...guide,
  standings: Type.Array(Type.Object({ faction: EntityRefSchema, standing: FactionStandingSchema, members: count }, { additionalProperties: false }), { minItems: 1 }),
  standingChanges: count,
}, { additionalProperties: false });
export type FactionsGuide = Static<typeof FactionsGuideSchema>;
export const WorldQuestsGuideSchema = Type.Object({
  ...documentBase, topic: Type.Literal("world-quests"), ...guide,
}, { additionalProperties: false });
export type WorldQuestsGuide = Static<typeof WorldQuestsGuideSchema>;
export const TravelGuideSchema = Type.Object({
  ...documentBase, topic: Type.Literal("travel"), ...guide, networks: Type.Array(FlightNetworkSchema),
}, { additionalProperties: false });
export type TravelGuide = Static<typeof TravelGuideSchema>;
interface GuideSchemas {
  "character-progression": typeof CharacterProgressionSchema; "heroic-tier": typeof HeroicTierSchema;
  "crafting-and-gathering": typeof CraftingAndGatheringSchema; corruption: typeof CorruptionGuideSchema;
  loot: typeof LootGuideSchema; adventurers: typeof AdventurersGuideSchema; factions: typeof FactionsGuideSchema;
  "world-quests": typeof WorldQuestsGuideSchema; travel: typeof TravelGuideSchema; combat: typeof CombatGuideSchema;
}
const guideSchemas: GuideSchemas = {
  "character-progression": CharacterProgressionSchema, "heroic-tier": HeroicTierSchema,
  "crafting-and-gathering": CraftingAndGatheringSchema, corruption: CorruptionGuideSchema,
  loot: LootGuideSchema, adventurers: AdventurersGuideSchema, factions: FactionsGuideSchema,
  "world-quests": WorldQuestsGuideSchema, travel: TravelGuideSchema, combat: CombatGuideSchema,
} satisfies Record<MechanicsTopic, TSchema>;
const guideSchemaValues = MECHANICS_TOPICS.map((topic) => guideSchemas[topic]);
export const PublicMechanicsSchema = Type.Union(guideSchemaValues as [GuideSchemas[MechanicsTopic], ...GuideSchemas[MechanicsTopic][]]);
export type PublicMechanics = Static<typeof PublicMechanicsSchema>;


// Naming each schema in this interface keeps the emitted declarations bounded. The values and
// schema IDs come exclusively from PAGE_DOCUMENTS, never from another hand-maintained kind map.
interface PageDocumentSchemas {
  items: typeof PublicItemSchema; npcs: typeof PublicNpcSchema; quests: typeof PublicQuestSchema; places: typeof PublicPlaceSchema;
  properties: typeof PublicPropertySchema; abilities: typeof PublicAbilitySchema;
  classes: typeof PublicClassSchema; skills: typeof PublicSkillSchema; mechanics: typeof PublicMechanicsSchema; gatheringNodes: typeof PublicGatheringNodeSchema;
  gearSets: typeof PublicGearSetSchema; currencies: typeof PublicCurrencySchema; craftingStations: typeof PublicCraftingStationSchema;
  races: typeof PublicRaceSchema; factions: typeof PublicFactionSchema; stats: typeof PublicStatSchema; effects: typeof PublicEffectSchema;
}
export const PUBLIC_DOCUMENT_SCHEMAS = Object.fromEntries(
  PUBLIC_PAGE_KIND_VALUES.map((kind) => [kind, PAGE_DOCUMENTS[kind].schema()]),
) as unknown as PageDocumentSchemas;
export type PublicDocument = { [K in PublicPageKind]: Static<PageDocumentSchemas[K]> }[PublicPageKind];
export type PublicDocumentOf<K extends PublicPageKind> = Static<PageDocumentSchemas[K]>;

export const STATIC_DOCUMENT_SCHEMA_IDS = Object.fromEntries(
  PUBLIC_PAGE_KIND_VALUES.map((kind) => [kind, PAGE_DOCUMENTS[kind].schemaId]),
) as { readonly [K in PublicPageKind]: (typeof PAGE_DOCUMENTS)[K]["schemaId"] };
export type StaticDocumentSchemaId = typeof STATIC_DOCUMENT_SCHEMA_IDS[PublicPageKind];

/** Whether a reference kind has pages, which lets a caller narrow a registry or reference kind without a cast. */
export function isPublicPageKind(kind: string): kind is PublicPageKind {
  return Object.hasOwn(PAGE_DOCUMENTS, kind);
}

type StaticDocumentSchema<K extends PublicPageKind> = TObject<{
  schemaVersion: TLiteral<(typeof PAGE_DOCUMENTS)[K]["schemaId"]>;
  kind: TLiteral<K>;
  document: PageDocumentSchemas[K];
} & typeof identity>;
const staticDocument = <K extends PublicPageKind>(kind: K): StaticDocumentSchema<K> => Type.Object({
  schemaVersion: Type.Literal(STATIC_DOCUMENT_SCHEMA_IDS[kind]), ...identity, kind: Type.Literal(kind), document: PUBLIC_DOCUMENT_SCHEMAS[kind],
}, { additionalProperties: false });
type StaticDocumentSchemas = {
  [K in PublicPageKind as (typeof PAGE_DOCUMENTS)[K]["schemaId"]]: StaticDocumentSchema<K>
};
export const STATIC_DOCUMENT_SCHEMAS = Object.fromEntries(
  PUBLIC_PAGE_KIND_VALUES.map((kind) => [STATIC_DOCUMENT_SCHEMA_IDS[kind], staticDocument(kind)]),
) as StaticDocumentSchemas;
export type StaticDocument = { [K in PublicPageKind]: Static<StaticDocumentSchemas[(typeof PAGE_DOCUMENTS)[K]["schemaId"]]> }[PublicPageKind];
const documentReferences = PUBLIC_PAGE_KIND_VALUES.map((kind) => resourceReference(STATIC_DOCUMENT_SCHEMA_IDS[kind]));
export const documentReference = Type.Union(
  documentReferences as [typeof documentReferences[number], ...typeof documentReferences[number][]],
);
export type DocumentReference = Static<typeof documentReference>;

// The registry is data the site reads: labels, routes, and list shape per kind. A kind absent
// from the registry is not routed.
export const ListColumnSchema = Type.Object({ id: text, label: text, sortable: Type.Boolean(), numeric: Type.Boolean() }, { additionalProperties: false });
export type ListColumn = Static<typeof ListColumnSchema>;
export const ListFacetSchema = Type.Object({
  id: text, label: text,
  defaultHiddenValues: optional(Type.Array(text, { minItems: 1, uniqueItems: true })),
  valueLabels: optional(Type.Record(Type.String(), text)),
}, { additionalProperties: false });
export type ListFacet = Static<typeof ListFacetSchema>;

export const PublicKindEntrySchema = Type.Object({
  kind: referenceKind, label: text, plural: text, route: slug, icon: text,
  // `list` is true when the kind has a list page; a kind with pages always has one.
  pages: Type.Boolean(), list: Type.Boolean(), searchable: Type.Boolean(),
  defaultSort: optional(Type.Object({ id: text, dir: Type.Union([Type.Literal("asc"), Type.Literal("desc")]) }, { additionalProperties: false })),
  columns: Type.Array(ListColumnSchema), facets: Type.Array(ListFacetSchema),
}, { additionalProperties: false });
export type PublicKindEntry = Static<typeof PublicKindEntrySchema>;

const listValue = Type.Union([Type.String(), Type.Number(), Type.Null()]);
// A stat of an item row: its name, whether it is a percentage, and its amount. A fixed stat has equal `min` and `max`.
// A random stat has the range that it can roll.
export const ListStatSchema = Type.Object({ name: text, percent: Type.Boolean(), min: Type.Number(), max: Type.Number() }, { additionalProperties: false });
export type ListStat = Static<typeof ListStatSchema>;
// The numeric bounds of a numeric column whose cell shows a range as text, such as an NPC's level range. A missing
// `max` means the value has no upper bound. Range filters match a row whose bounds overlap theirs.
export const ListRangeSchema = Type.Object({ min: Type.Number(), max: optional(Type.Number()) }, { additionalProperties: false });
export type ListRange = Static<typeof ListRangeSchema>;
export const ListRowSchema = Type.Object({
  ref: EntityRefSchema, values: Type.Record(Type.String(), listValue), facets: Type.Record(Type.String(), Type.Array(Type.String())),
  // Full-size scene artwork for small illustrated lists; an entity reference keeps its compact icon.
  artwork: optional(ArtRefSchema),
  // References for relation-valued columns, in the same order as their displayed names.
  relations: optional(Type.Record(Type.String(), Type.Array(RefSchema, { minItems: 1 }))),
  // Additional text after each linked name, such as the talent tree through which a class grants an ability.
  relationSuffixes: optional(Type.Record(Type.String(), Type.Array(Type.String()))),
  stats: optional(Type.Array(ListStatSchema)),
  ranges: optional(Type.Record(Type.String(), ListRangeSchema)),
}, { additionalProperties: false });
export type ListRow = Static<typeof ListRowSchema>;

// A kind's list is partitioned like the map shards and the search corpus, because one row carries
// its reference, its icon, and its column and facet values, and a kind can hold thousands of rows.
// The list page loads every part; the budget bounds each file, not the data.
export const StaticKindListSchema = Type.Object({
  schemaVersion: Type.Literal("compendium.static-kind-list.v8"), ...identity, kind: PublicListKindSchema, part: count, rows: Type.Array(ListRowSchema),
}, { additionalProperties: false });
export type StaticKindList = Static<typeof StaticKindListSchema>;

// One search corpus for the map and the pages, and the index of published pages: an entry of a
// paged kind carries that entity's slug in its reference and its document reference, so the site
// derives its prerender entries from the corpus instead of a second list that repeats it.
//
// An entry names no placements. The map shards already carry each placement's entity and item
// keys, so the map resolves an entry's places from data it has loaded; repeating them here cost
// 1.86 MB of a 2.93 MB corpus, up to 594 ids for one creature. `hasPlacements` is the one bit a
// result needs to offer a map link before the shards are consulted.
// For places this bit includes mapped regions even when they have no markers.
export const PublicSearchEntrySchema = Type.Object({
  ref: EntityRefSchema, level: optional(Type.Union([count, PublicLevelRangeSchema])), place: optional(text),
  hasPlacements: Type.Boolean(), sourceKinds: Type.Array(text, { uniqueItems: true }),
  // Other names that find the entry, such as the name of a recipe that differs from the name of its product.
  aliases: optional(Type.Array(text, { minItems: 1, uniqueItems: true })),
  document: optional(documentReference),
}, { additionalProperties: false });
export type PublicSearchEntry = Static<typeof PublicSearchEntrySchema>;

export const StaticSearchIndexSchema = Type.Object({
  schemaVersion: Type.Literal("compendium.static-search.v6"), ...identity, part: count, entries: Type.Array(PublicSearchEntrySchema),
}, { additionalProperties: false });
export type StaticSearchIndex = Static<typeof StaticSearchIndexSchema>;

export const STATIC_COMPENDIUM_SCHEMAS: typeof STATIC_DOCUMENT_SCHEMAS & {
  "compendium.static-kind-list.v8": typeof StaticKindListSchema; "compendium.static-search.v6": typeof StaticSearchIndexSchema;
} = {
  ...STATIC_DOCUMENT_SCHEMAS,
  "compendium.static-kind-list.v8": StaticKindListSchema,
  "compendium.static-search.v6": StaticSearchIndexSchema,
};
export type StaticCompendiumResource = StaticDocument | StaticKindList | StaticSearchIndex;

export function isStaticDocumentSchemaId(schemaId: string): schemaId is StaticDocumentSchemaId {
  return Object.hasOwn(STATIC_DOCUMENT_SCHEMAS, schemaId);
}

export function isStaticDocument(value: { schemaVersion: string }): value is StaticDocument {
  return isStaticDocumentSchemaId(value.schemaVersion);
}

export function isEntityRef(ref: Ref): ref is EntityRef { return ref.key !== null; }

// Every artwork reference inside a document, wherever it sits, such as a reference's icon or a passive talent's icon. The
// publication ships exactly these files, and the publication graph checks them, so no field of artwork can be left out.
export function artEdges(document: unknown): ArtRef[] {
  const into: ArtRef[] = [];
  collectArt(document, into);
  return into;
}

const ART_URL = /^art\/[a-f0-9]{64}\.webp$/;
function collectArt(value: unknown, into: ArtRef[]): void {
  if (Array.isArray(value)) { for (const item of value) collectArt(item, into); return; }
  if (value === null || typeof value !== "object") return;
  const record = value as Record<string, unknown>;
  if (typeof record.url === "string" && ART_URL.test(record.url)) { into.push(record as ArtRef); return; }
  for (const child of Object.values(record)) collectArt(child, into);
}

// Every `EntityRef` inside a document, wherever it sits. Documents are plain JSON: any object with
// a string `key`, a `kind`, and a `name` is a reference.
export function collectRefs(value: unknown, into: EntityRef[] = []): EntityRef[] {
  if (Array.isArray(value)) { for (const item of value) collectRefs(item, into); return into; }
  if (value === null || typeof value !== "object") return into;
  const record = value as Record<string, unknown>;
  if (typeof record.key === "string" && typeof record.kind === "string" && typeof record.name === "string") into.push(record as EntityRef);
  for (const child of Object.values(record)) collectRefs(child, into);
  return into;
}

// Full placement references and compact per-place IDs both select published map spots.
// The publication graph validates each ID against its published placement set.
export function collectPlacementRefs(value: unknown, into: PlacementRef[] = []): PlacementRef[] {
  if (Array.isArray(value)) { for (const item of value) collectPlacementRefs(item, into); return into; }
  if (value === null || typeof value !== "object") return into;
  const record = value as Record<string, unknown>;
  if (typeof record.placementId === "string" && typeof record.mapSpaceId === "string" && typeof record.label === "string") into.push(record as PlacementRef);
  if (typeof record.mapSpaceId === "string" && typeof record.label === "string" && Array.isArray(record.placementIds))
    for (const placementId of record.placementIds) if (typeof placementId === "string")
      into.push({ placementId, mapSpaceId: record.mapSpaceId, label: record.label });
  for (const child of Object.values(record)) collectPlacementRefs(child, into);
  return into;
}

// The static resource schemas register with the rest of STATIC_RESOURCE_SCHEMAS in resources.ts.
schemaRegistry.register("compendium.public-art-ref.v1", ArtRefSchema);
schemaRegistry.register("compendium.public-entity-ref.v3", EntityRefSchema);
schemaRegistry.register("compendium.public-unresolved-ref.v1", UnresolvedRefSchema);
schemaRegistry.register("compendium.public-placement-ref.v1", PlacementRefSchema);
schemaRegistry.register("compendium.public-native-text-span.v1", NativeTextSpanSchema);
schemaRegistry.register("compendium.public-native-text-line.v1", NativeTextLineSchema);
schemaRegistry.register("compendium.public-requirement-span.v1", RequirementSpanSchema);
schemaRegistry.register("compendium.public-requirement-ref.v3", RequirementRefSchema);
schemaRegistry.register("compendium.public-requirement-group.v3", RequirementGroupSchema);
schemaRegistry.register("compendium.public-availability-rule.v1", AvailabilityRuleSchema);
schemaRegistry.register("compendium.public-place-space.v1", PlaceSpaceSchema);
schemaRegistry.register("compendium.public-gear-set-tier.v1", GearSetTierSchema);
schemaRegistry.register("compendium.public-loot-specialization.v1", LootSpecializationSchema);
schemaRegistry.register("compendium.public-random-stat-row.v1", RandomStatRowSchema);
schemaRegistry.register("compendium.public-gem.v1", GemSchema);
schemaRegistry.register("compendium.public-drop-row.v5", DropRowSchema);
schemaRegistry.register("compendium.public-vendor-row.v3", VendorRowSchema);
schemaRegistry.register("compendium.public-npc-drop-row.v2", NpcDropRowSchema);
schemaRegistry.register("compendium.public-npc-vendor-row.v1", NpcVendorRowSchema);
schemaRegistry.register("compendium.public-place-spots.v2", PlaceSpotsSchema);
schemaRegistry.register("compendium.public-gather-row.v3", GatherRowSchema);
schemaRegistry.register("compendium.public-container-row.v5", ContainerRowSchema);
schemaRegistry.register("compendium.public-quest-given-row.v1", QuestGivenRowSchema);
schemaRegistry.register("compendium.public-quest-reward-row.v1", QuestRewardRowSchema);
schemaRegistry.register("compendium.public-quest-link-row.v1", QuestLinkRowSchema);
schemaRegistry.register("compendium.public-objective-completion.v1", ObjectiveCompletionSchema);
schemaRegistry.register("compendium.public-quest-objective.v2", QuestObjectiveSchema);
schemaRegistry.register("compendium.public-quest-objective-row.v2", QuestObjectiveRowSchema);
schemaRegistry.register("compendium.public-quest-start.v1", QuestStartSchema);
schemaRegistry.register("compendium.public-quest-world-change.v1", QuestWorldChangeSchema);
schemaRegistry.register("compendium.public-npc-location.v2", NpcLocationSchema);
schemaRegistry.register("compendium.public-npc-variant.v1", NpcVariantSchema);
schemaRegistry.register("compendium.public-world-quest-facts.v1", WorldQuestFactsSchema);
schemaRegistry.register("compendium.public-recipe-row.v1", RecipeRowSchema);
schemaRegistry.register("compendium.public-used-in-recipe-row.v1", UsedInRecipeRowSchema);
schemaRegistry.register("compendium.public-craft.v1", CraftSchema);
schemaRegistry.register("compendium.public-placed-rule.v3", PlacedRuleSchema);
schemaRegistry.register("compendium.public-contextual-ability-ref.v1", ContextualAbilityRefSchema);
schemaRegistry.register("compendium.public-ability-rank.v1", AbilityRankSchema);
schemaRegistry.register("compendium.public-ability-version.v4", AbilityVersionSchema);
schemaRegistry.register("compendium.public-ability-phase.v2", AbilityPhaseSchema);
schemaRegistry.register("compendium.public-faction-reward-row.v1", FactionRewardRowSchema);
schemaRegistry.register("compendium.public-creature-row.v1", CreatureRowSchema);
schemaRegistry.register("compendium.public-placement-group.v1", PlacementGroupSchema);
schemaRegistry.register("compendium.public-place-entrance.v1", PlaceEntranceSchema);
schemaRegistry.register("compendium.public-place-to-enter.v1", PlaceToEnterSchema);
schemaRegistry.register("compendium.public-place-starting-race.v1", PlaceStartingRaceSchema);
schemaRegistry.register("compendium.public-timed-dungeon.v1", TimedDungeonSchema);
schemaRegistry.register("compendium.public-kind-entry.v4", PublicKindEntrySchema);
schemaRegistry.register("compendium.public-search-entry.v2", PublicSearchEntrySchema);
// Schema ids are lower case with hyphens, so a camel-case kind becomes hyphenated. A public document schema
// shares the version of its static document schema.
for (const [kind, schema] of Object.entries(PUBLIC_DOCUMENT_SCHEMAS)) schemaRegistry.register(`compendium.public-${kind.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}-document.${STATIC_DOCUMENT_SCHEMA_IDS[kind as PublicPageKind].split(".").at(-1)!}`, schema);
