import { CoverageLedgerSchema, ScanCoverageSchema, ScanTargetEnvelopeSchema, decodeContract, type Canonical, type CorruptionCapture } from "@afallon/contracts";
import { compileMapSpaces } from "@afallon/contracts/spatial";
import { entityKey, regionEntityKey, publicEntityDetails, stableJson, type ArtifactReference, type NormalizedDatabaseInput, type NormalizedEntity, type ItemSource, type NormalizedSceneSpawn, type NormalizedRaceStart, type ProvenanceReference, type CatalogDerivation, type CatalogEndpoint, type NormalizedReference } from "@afallon/contracts/catalog";
import { collectPlacements, collectRegions, attachShapes } from "./placements";
import { collectPatrolPaths, collectWorldConditions, conditionRowsFor, withoutProvenance, classifyItemCondition, producerRows } from "./conditions";
import { addSourceIndex, relationRows } from "./relations";
import { randomChoices, signPropertyFacts, sourceDetails, worldRelations } from "./world";
import { entityDetails } from "./projections";
import { decodeAbilityGameplay, decodeCraftingStationGameplay, decodedPrice, decodeGearSetGameplay, decodeItemGameplay, decodeNpcGameplay, decodePropertyGameplay, decodeQuestGameplay, decodeQuestLocalization, questMinimumLevel, decodeRecipeGameplay, decodeRegionGameplay, decodeSceneGameplay, decodeTaskGameplay, validateSupportedSemantics, type GameplayCoverageIssue, type RequirementGroupPayload } from "./decoders";
import { parseTooltipMarkup } from "./tooltip-markup";
import { assertEvidencePointer, evidenceReference, type AdmittedCatalog } from "./evidence";
import { pointer, type Blocker, type Exclusion, type SceneContext } from "./context";
import { hashRelation } from "./database";
import { collectSourceGates } from "./availability";
import { collectPlacementAreas } from "./areas";
import { assignOverworldZones } from "./overworld-zones";
import { normalizeProgression } from "./progression";
import { normalizeMechanicsRules } from "./mechanics";
import { gatheringNodes, linkGatheringYields } from "./gathering";
import { itemGameActions } from "./item-actions";
import { mergeOwnerGameActions, ownerGameActions, worldOwnerGameActions } from "./owner-actions";
import { normalizeCorruption } from "./corruption";

// A place has a closed level range only when its maximum is a level. The game reads a zone scaling of 0 to 0 as no
// range. A minimum below 1 becomes 1, and a maximum below the minimum becomes the minimum.
function placeLevels(min: number | null | undefined, max: number | null | undefined): { levelMin: number | null; levelMax: number | null } {
  if (max === null || max === undefined || max < 1) return { levelMin: null, levelMax: null };
  const levelMin = Math.max(1, min ?? 1);
  return { levelMin, levelMax: Math.max(max, levelMin) };
}

// Entity rows keep the gameplay that support evidence carried before the progression capture: the tooltip ranks of
// abilities, the weapon types of classes, and the recipe, station, and gear set fields. The progression tables hold the
// rest, so entity details and the pages that read them do not change with the capture.
export function entityGameplay(kind: string, gameplay: Record<string, unknown> | undefined): unknown {
  if (gameplay === undefined) return null;
  if (kind === "abilities") return { ranks: gameplay.ranks };
  if (kind === "classes") return { allowedWeaponTypes: gameplay.allowedWeaponTypes };
  if (kind === "races") return { startingSceneId: gameplay.startingSceneId, startingPositionId: gameplay.startingPositionId };
  if (kind === "recipes" || kind === "craftingStations" || kind === "gearSets") return gameplay;
  return null;
}

export function collectRaceStarts(
  races: NonNullable<AdmittedCatalog["support"]["value"]["tables"]["races"]>,
  entities: readonly NormalizedEntity[],
  positions: ReadonlyMap<number, { row: Canonical["worldPositions"][number]; index: number }>,
  supportReference: ArtifactReference,
  canonicalReference: ArtifactReference,
  blockers: Blocker[],
): NormalizedRaceStart[] {
  const raceStarts: NormalizedRaceStart[] = [];
  for (const [index, record] of races.entries()) {
    if ("unavailable" in record) continue;
    const raceKey = entityKey("races", record.entry.nativeId);
    const raceGameplay = record.gameplay;
    const path = `/tables/races/${index}/gameplay`;
    const scenePath = `${path}/startingSceneId`, positionPath = `${path}/startingPositionId`;
    const sceneSourceFieldPath = `GameDatabase.Races[${record.sourceKey}].startingSceneID`;
    const positionSourceFieldPath = `GameDatabase.Races[${record.sourceKey}].startingPositionID`;
    const sceneId = raceGameplay?.startingSceneId, positionId = raceGameplay?.startingPositionId;
    if (typeof sceneId !== "number" || !Number.isInteger(sceneId) || typeof positionId !== "number" || !Number.isInteger(positionId)) {
      blockers.push({ kind: "unavailable-race-start", key: raceKey, detail: `Race start IDs are missing at ${sceneSourceFieldPath} or ${positionSourceFieldPath}.`, provenance: [pointer(supportReference, path)] });
      continue;
    }
    const sceneKey = entityKey("scenes", sceneId), scene = entities.find((row) => row.entityKey === sceneKey);
    if (!scene) blockers.push({ kind: "missing-reference", key: `race-start:${raceKey}:${sceneKey}`, detail: `Race starting scene ${sceneKey} at ${sceneSourceFieldPath} is not captured.`, provenance: [pointer(supportReference, scenePath)] });
    const worldPosition = positions.get(positionId);
    if (!worldPosition) blockers.push({ kind: "missing-reference", key: `race-start:${raceKey}:worldPositions:${positionId}`, detail: `Race starting world position ${positionId} at ${positionSourceFieldPath} is not captured.`, provenance: [pointer(supportReference, positionPath)] });
    raceStarts.push({ raceKey, startingSceneId: sceneId, startingPositionId: positionId, sceneKey: scene ? sceneKey : null, position: worldPosition?.row.position ?? null, sceneSourceFieldPath, positionSourceFieldPath,
      provenance: [pointer(supportReference, scenePath), pointer(supportReference, positionPath), ...(worldPosition ? [pointer(canonicalReference, `/worldPositions/${worldPosition.index}`)] : [])] });
  }
  return raceStarts;
}

/** Resolve each roster member's authored invite to the captured effect and its first pet rank. */
export function collectAdventurerInviteEffects(
  world: NormalizedDatabaseInput["adventurerWorld"],
  canonical: Canonical,
  progressionFacts: NonNullable<NormalizedDatabaseInput["progressionFacts"]>,
  reference: ArtifactReference,
  blockers: Blocker[],
): NonNullable<NormalizedDatabaseInput["adventurerInviteEffects"]> {
  if (!world) return [];
  const npcs = new Map(canonical.npcs.map((npc, index) => [npc.nativeId, { npc, index }]));
  const effects = new Map(canonical.petEffects.map((effect, index) => [effect.nativeId, { effect, index }]));
  const facts = new Map(progressionFacts.filter((fact) => fact.kind === "effects").map((fact) => [fact.entityKey, fact]));
  const rows: NonNullable<NormalizedDatabaseInput["adventurerInviteEffects"]> = [];
  for (const link of world.links) {
    if (link.kind !== "roster" || link.npc?.entityKey === null || link.npc === null) continue;
    const adventurerKey = link.npc.entityKey;
    const npcId = Number(adventurerKey.slice("npcs:".length));
    const npcEntry = npcs.get(npcId);
    if (!npcEntry) {
      blockers.push({ kind: "missing-reference", key: `adventurer-invite:${adventurerKey}:npc`, detail: `Roster member ${adventurerKey} lacks a captured NPC record.`, provenance: link.provenance });
      continue;
    }
    const inviteEffectId = npcEntry.npc.gameplay.inviteEffectId;
    const npcPointer = pointer(reference, `/npcs/${npcEntry.index}/gameplay/inviteEffectId`);
    if (typeof inviteEffectId !== "number" || !Number.isSafeInteger(inviteEffectId) || inviteEffectId < 0) {
      blockers.push({ kind: "unavailable-adventurer-invite", key: adventurerKey, detail: `Roster member ${adventurerKey} has no captured invite effect ID.`, provenance: [npcPointer] });
      continue;
    }
    const effectKey = entityKey("effects", inviteEffectId);
    const entry = effects.get(inviteEffectId);
    if (!entry || "unavailable" in entry.effect) {
      blockers.push({ kind: "missing-reference", key: `adventurer-invite:${adventurerKey}:${effectKey}`, detail: `Invite effect ${effectKey} has no captured pet facts.`, provenance: [npcPointer, ...(entry ? [pointer(reference, `/petEffects/${entry.index}`)] : [])] });
      continue;
    }
    const fact = facts.get(effectKey);
    if (!fact || fact.kind !== "effects") {
      blockers.push({ kind: "missing-reference", key: `adventurer-invite:${adventurerKey}:${effectKey}:progression`, detail: `Invite effect ${effectKey} has no normalized effect fact.`, provenance: [npcPointer, pointer(reference, `/petEffects/${entry.index}`)] });
      continue;
    }
    const { effect } = entry;
    if (fact.details.effectType.value !== effect.effectType.value || fact.details.duration !== effect.duration || fact.details.endless !== effect.endless)
      throw new Error(`Conflicting captured effect facts for ${effectKey}.`);
    const effectPointer = pointer(reference, `/petEffects/${entry.index}`);
    if (effect.effectType.value !== 14) blockers.push({ kind: "unsupported-adventurer-invite", key: adventurerKey, detail: `Invite effect ${effectKey} has type ${effect.effectType.name}, not Pet.`, provenance: [npcPointer, effectPointer] });
    let firstRank: (typeof rows)[number]["firstRank"] = null;
    if ("unavailable" in effect.firstRank) {
      blockers.push({ kind: "unavailable-adventurer-invite-rank", key: adventurerKey, detail: `${effect.firstRank.unavailable} at ${effect.firstRank.sourceFieldPath}.`, provenance: [pointer(reference, `/petEffects/${entry.index}/firstRank`)] });
    } else {
      const rank = effect.firstRank;
      firstRank = { petNpcId: rank.petNpcId, petDuration: rank.petDuration, petSpawnCount: rank.petSpawnCount, sourceFieldPaths: rank.sourceFieldPaths };
      const progressionRank = fact.details.ranks[0];
      if (progressionRank && ((progressionRank.pet?.entityKey != null && progressionRank.pet.entityKey !== entityKey("npcs", rank.petNpcId))
        || progressionRank.petDuration !== rank.petDuration || progressionRank.petSpawnCount !== rank.petSpawnCount))
        throw new Error(`Conflicting captured first pet rank for ${effectKey}.`);
      if (rank.petNpcId !== npcId) blockers.push({ kind: "mismatched-adventurer-invite-pet", key: adventurerKey, detail: `Invite effect ${effectKey} summons NPC ${rank.petNpcId} instead of ${adventurerKey}.`, provenance: [pointer(reference, `/petEffects/${entry.index}/firstRank/petNpcId`), npcPointer] });
    }
    rows.push({ adventurerKey, effectKey, effectType: { value: effect.effectType.value, name: effect.effectType.name },
      duration: effect.duration, endless: effect.endless, firstRank,
      inviteEffectSourceFieldPath: `GameDatabase.GetNPCs()[${npcEntry.npc.sourceKey}].InviteEffectID`,
      sourceFieldPath: effect.sourceFieldPath,
      sourceFieldPaths: { effectType: effect.effectType.sourceFieldPath, ...effect.sourceFieldPaths },
      firstRankSourceFieldPath: effect.firstRank.sourceFieldPath,
      provenance: [npcPointer, effectPointer, ...fact.provenance, ...link.provenance] });
  }
  return rows;
}

function canonicalEntities(canonical: Canonical, buildId: string, reference: ArtifactReference): NormalizedEntity[] {
  const entities: NormalizedEntity[] = [];
  for (const kind of ["items", "npcs", "quests", "lootTables", "scenes", "resources", "stats", "properties"] as const) for (const [index, row] of canonical[kind].entries()) entities.push({ entityKey: entityKey(kind, row.nativeId), buildId, kind, nativeId: row.nativeId, ...publicEntityDetails(row), sourceKey: row.sourceKey, publicData: { localization: row.localization, gameplay: row.gameplay, icon: row.icon }, provenance: [pointer(reference, `/${kind}/${index}`)] });
  if (canonical.schemaVersion === "compendium.canonical.v8") for (const [index, row] of canonical.regions.entries()) {
    entities.push({ entityKey: regionEntityKey(row.sourceKey), buildId, kind: "regions", nativeId: row.nativeId, ...publicEntityDetails(row), sourceKey: row.sourceKey, publicData: { localization: row.localization, gameplay: row.gameplay, icon: row.icon, sourceFieldPath: row.sourceFieldPath }, provenance: [pointer(reference, `/regions/${index}`)] });
  }
  const seen = new Set<string>();
  for (const entity of entities) { if (seen.has(entity.entityKey)) throw new Error(`Duplicate canonical identity ${entity.entityKey}.`); seen.add(entity.entityKey); }
  return entities;
}

function mergeEvidence<T extends { provenance: ProvenanceReference[] }>(rows: readonly T[], key: (row: T) => string, fact: (row: T) => unknown = (row) => ({ ...row, provenance: [] })): T[] {
  const merged = new Map<string, T>();
  for (const row of rows) {
    const id = key(row), previous = merged.get(id);
    if (!previous) { merged.set(id, { ...row, provenance: [...row.provenance] }); continue; }
    if (stableJson(fact(previous)) !== stableJson(fact(row))) throw new Error(`Conflicting authored fact ${id}.`);
    previous.provenance = [...new Map([...previous.provenance, ...row.provenance].map((ref) => [`${ref.sha256}:${ref.pointer ?? ""}`, ref])).values()];
  }
  return [...merged.values()].sort((a, b) => key(a).localeCompare(key(b)));
}

type FactRows = {
  adventurerWorld?: NonNullable<NormalizedDatabaseInput["adventurerWorld"]>;
  dungeonFinderTank?: NormalizedDatabaseInput["dungeonFinderTank"];
  adventurerInviteEffects?: NormalizedDatabaseInput["adventurerInviteEffects"];
  itemFacts: NonNullable<NormalizedDatabaseInput["itemFacts"]>; itemStats: NonNullable<NormalizedDatabaseInput["itemStats"]>; itemRandomStats: NonNullable<NormalizedDatabaseInput["itemRandomStats"]>; itemGemStats: NonNullable<NormalizedDatabaseInput["itemGemStats"]>; itemSockets: NonNullable<NormalizedDatabaseInput["itemSockets"]>; itemGameActions: NonNullable<NormalizedDatabaseInput["itemGameActions"]>;
  ownerGameActions?: NormalizedDatabaseInput["ownerGameActions"];
  npcFacts: NonNullable<NormalizedDatabaseInput["npcFacts"]>; npcStats: NonNullable<NormalizedDatabaseInput["npcStats"]>; npcAbilityPhases: NonNullable<NormalizedDatabaseInput["npcAbilityPhases"]>; npcPhaseAbilities: NonNullable<NormalizedDatabaseInput["npcPhaseAbilities"]>; npcFactionRewards: NonNullable<NormalizedDatabaseInput["npcFactionRewards"]>;
  questFacts: NonNullable<NormalizedDatabaseInput["questFacts"]>; questObjectives: NonNullable<NormalizedDatabaseInput["questObjectives"]>; questRewards: NonNullable<NormalizedDatabaseInput["questRewards"]>;
  placeFacts: NonNullable<NormalizedDatabaseInput["placeFacts"]>; propertyFacts: NonNullable<NormalizedDatabaseInput["propertyFacts"]>; taskFacts: NonNullable<NormalizedDatabaseInput["taskFacts"]>; abilityFacts: NonNullable<NormalizedDatabaseInput["abilityFacts"]>;
  raceStarts?: NormalizedDatabaseInput["raceStarts"];
  recipeFacts: NonNullable<NormalizedDatabaseInput["recipeFacts"]>; recipeRanks: NonNullable<NormalizedDatabaseInput["recipeRanks"]>; recipeProducts: NonNullable<NormalizedDatabaseInput["recipeProducts"]>; recipeMaterials: NonNullable<NormalizedDatabaseInput["recipeMaterials"]>; craftingStationFacts: NonNullable<NormalizedDatabaseInput["craftingStationFacts"]>;
  gearSetFacts: NonNullable<NormalizedDatabaseInput["gearSetFacts"]>; gearSetMembers: NonNullable<NormalizedDatabaseInput["gearSetMembers"]>; gearSetTiers: NonNullable<NormalizedDatabaseInput["gearSetTiers"]>; gearSetTierStats: NonNullable<NormalizedDatabaseInput["gearSetTierStats"]>;
  artworkAssets: NonNullable<NormalizedDatabaseInput["artworkAssets"]>; artworkBindings: NonNullable<NormalizedDatabaseInput["artworkBindings"]>; bonusArtworkBindings: NonNullable<NormalizedDatabaseInput["bonusArtworkBindings"]>;
};

export function collectTypedFacts(admitted: AdmittedCatalog, entities: NormalizedEntity[], bindings: NormalizedDatabaseInput["bindings"], conditions: NormalizedDatabaseInput["conditions"], blockers: Blocker[], progressionLabels: ReadonlyMap<string, string> = new Map()): FactRows {
  const settings = admitted.relationships.value.adventurerWorldSettings, settingsPath = "/adventurerWorldSettings";
  const rows: FactRows = { itemFacts: [], itemStats: [], itemRandomStats: [], itemGemStats: [], itemSockets: [], itemGameActions: [], npcFacts: [], npcStats: [], npcAbilityPhases: [], npcPhaseAbilities: [], npcFactionRewards: [], questFacts: [], questObjectives: [], questRewards: [], placeFacts: [], propertyFacts: [], taskFacts: [], abilityFacts: [], recipeFacts: [], recipeRanks: [], recipeProducts: [], recipeMaterials: [], craftingStationFacts: [], gearSetFacts: [], gearSetMembers: [], gearSetTiers: [], gearSetTierStats: [], artworkAssets: [], artworkBindings: [], bonusArtworkBindings: [] };
  const entityByKey = new Map(entities.map((row) => [row.entityKey, row]));
  const reference = (kind: string, nativeId: number | null | undefined, label: string, path: string, provenance: ProvenanceReference[]): NormalizedReference | null => {
    if (nativeId === undefined || nativeId === null) return null;
    if (nativeId < 0) return null;
    const key = entityKey(kind, nativeId), target = entityByKey.get(key), progressionLabel = progressionLabels.get(key);
    // Bonuses and tree points are progression facts, not canonical entities.
    if (!target && progressionLabel !== undefined) return { entityKey: key, label: progressionLabel };
    if (!target) { blockers.push({ kind: "missing-reference", key: `${path}:${key}`, detail: `Typed fact references missing ${key}.`, provenance }); return { entityKey: null, label }; }
    return { entityKey: key, label: target.name ?? label };
  };
  const issueRows = (subject: string, issues: GameplayCoverageIssue[], provenance: ArtifactReference) => { for (const issue of issues) blockers.push({ kind: "unsupported-enum", key: `${subject}:${issue.path}`, detail: issue.detail, provenance: [pointer(provenance, issue.path)] }); };
  if ("unavailable" in settings) {
    blockers.push({ kind: "unavailable-adventurer-world-settings", key: "adventurer-world", detail: `${settings.unavailable} Source field: ${settings.sourceFieldPath}.`, provenance: [pointer(admitted.relationships.reference, settingsPath)] });
  } else {
    const regionNames = settings.jobRegionNames;
    const regions = "unavailable" in regionNames ? null : regionNames;
    if ("unavailable" in regionNames) blockers.push({ kind: "unavailable-adventurer-job-regions", key: "adventurer-world:jobRegionNames", detail: `${regionNames.unavailable} Source field: ${regionNames.sourceFieldPath}.`, provenance: [pointer(admitted.relationships.reference, `${settingsPath}/jobRegionNames`)] });
    const provenance = [pointer(admitted.relationships.reference, settingsPath), ...["maximumPresent", "minimumJobSeconds", "maximumJobSeconds", "experienceBarPerJob", "goldPerLevelPerJob", "equipmentRewardChance"].map((field) => pointer(admitted.relationships.reference, `${settingsPath}/${field}`))];
    const world: NonNullable<NormalizedDatabaseInput["adventurerWorld"]> = {
      asset: settings.asset, maximumPresent: settings.maximumPresent,
      jobRegionNames: regions, minimumJobSeconds: settings.minimumJobSeconds, maximumJobSeconds: settings.maximumJobSeconds,
      experienceBarPerJob: settings.experienceBarPerJob, goldPerLevelPerJob: settings.goldPerLevelPerJob,
      equipmentRewardChance: settings.equipmentRewardChance, sourceFieldPaths: settings.sourceFieldPaths, provenance, links: [],
    };
    rows.adventurerWorld = world;
    const addAdventurerLink = (kind: typeof world.links[number]["kind"], position: number, itemPosition: number, kitId: string | null, npcId: number | null, itemId: number | null, fieldPath: string, startingLevel: number | null = null, joinAfterHours: number | null = null, minimumContentLevel: number | null = null) => {
      const path = `${settingsPath}/${fieldPath}`, linkProvenance = [pointer(admitted.relationships.reference, path)];
      world.links.push({ kind, position, itemPosition, kitId, npc: reference("npcs", npcId, `NPC ${npcId}`, `${path}/npcId`, linkProvenance), item: reference("items", itemId, `Item ${itemId}`, `${path}/itemId`, linkProvenance), startingLevel, joinAfterHours, minimumContentLevel, provenance: linkProvenance });
    };
    settings.roster.forEach((npcId, index) => addAdventurerLink("roster", index, 0, null, npcId, null, `roster/${index}`));
    settings.arrivals.forEach((arrival, index) => addAdventurerLink("arrival", index, 0, null, arrival.npcId, null, `arrivals/${index}`, arrival.startingLevel, arrival.joinAfterHours));
    settings.equipmentBands.forEach((band, index) => addAdventurerLink("equipmentBand", index, 0, null, null, band.itemId, `equipmentBands/${index}`, null, null, band.minimumContentLevel));
    settings.equipmentRewards.forEach((itemId, index) => addAdventurerLink("equipmentReward", index, 0, null, null, itemId, `equipmentRewards/${index}`));
    settings.kitUpgrades.forEach((kit, index) => {
      addAdventurerLink("kitUpgrade", index, 0, kit.id, kit.npcId, null, `kitUpgrades/${index}`);
      kit.itemIds.forEach((itemId, itemIndex) => addAdventurerLink("kitUpgradeItem", index, itemIndex, kit.id, kit.npcId, itemId, `kitUpgrades/${index}/itemIds/${itemIndex}`));
    });
  }
  const conditionsByOwner = new Map<string, NormalizedDatabaseInput["conditions"]>();
  for (const condition of conditions) { const values = conditionsByOwner.get(condition.ownerKey) ?? []; values.push(condition); conditionsByOwner.set(condition.ownerKey, values); }
  const statPercent = new Map(admitted.canonical.value.stats.map((stat) => [stat.nativeId, stat.gameplay.isPercentStat === true]));
  const statStartingValues = new Map(admitted.canonical.value.stats.map((stat) => [stat.nativeId, typeof stat.gameplay.baseValue === "number" ? stat.gameplay.baseValue : null]));
  const itemLevels = new Map(admitted.lootRules.value.itemLevels.map((row) => [row.itemId, row.requiredLevel]));
  const flightResolver = admitted.profile === undefined || admitted.sceneCatalog === undefined ? null : compileMapSpaces(admitted.profile, admitted.sceneCatalog.value);
  const flightBlockers = new Set<string>();
  const resolveFlightStop = (networkId: string, sceneName: string, stop: { id: string; landingPosition: { x: number; y: number; z: number } }, provenance: ProvenanceReference[]) => {
    const matches = admitted.sceneCatalog?.value.scenes.flatMap((scene) => scene.state === "matched" && scene.nativeId !== null ? scene.buildMatches.flatMap((match) => match.path.split("/").at(-1)?.replace(/\.unity$/i, "") === sceneName ? [{ sceneNativeId: scene.nativeId!, scenePath: match.path }] : []) : []) ?? [];
    const resolution = matches.length === 1 && flightResolver !== null
      ? flightResolver.resolve(matches[0]!.sceneNativeId, matches[0]!.scenePath, stop.landingPosition)
      : { state: "unresolved" as const, candidates: [], issues: [matches.length === 0 ? `Flight network scene "${sceneName}" is absent from the current scene catalog.` : `Flight network scene "${sceneName}" is ambiguous in the current scene catalog.`] };
    if (resolution.state !== "resolved") {
      const key = `flight-stop:${networkId}:${sceneName}:${stop.id}`;
      if (!flightBlockers.has(key)) {
        flightBlockers.add(key);
        blockers.push({ kind: `${resolution.state}-flight-stop-space`, key, detail: `Flight stop "${stop.id}" has no unique current-build map coordinate: ${resolution.issues.join(" ")}`, provenance });
      }
    }
    return resolution;
  };

  let itemsWithoutActions = 0;
  for (const [index, item] of admitted.canonical.value.items.entries()) {
    const path = `/items/${index}/gameplay`, provenance = [pointer(admitted.canonical.reference, `/items/${index}`)], decoded = decodeItemGameplay(item.gameplay, admitted.canonical.reference, path);
    issueRows(entityKey("items", item.nativeId), decoded.issues, admitted.canonical.reference);
    const value = decoded.value, enumName = (field: typeof value.weaponType): string | null => field?.available === true && typeof field.name === "string" ? field.name : null;
    const itemType = enumName(value.itemType), hasArmorFields = itemType === "ARMOR" || itemType === "Trinket", hasWeaponFields = itemType === "WEAPON";
    const enchantment = reference("enchantments", value.enchantmentId, `Enchantment ${String(value.enchantmentId ?? "unknown")}`, `${path}/enchantmentId`, provenance);
    const sell = decodedPrice(value.sellPrice, value.sellCurrencyId), buy = decodedPrice(value.buyPrice, value.buyCurrencyId);
    const sellCurrency = reference("currencies", sell?.currencyId, `Currency ${String(sell?.currencyId ?? "unknown")}`, `${path}/sellCurrencyId`, provenance);
    const buyCurrency = reference("currencies", buy?.currencyId, `Currency ${String(buy?.currencyId ?? "unknown")}`, `${path}/buyCurrencyId`, provenance);
    const currency = reference("currencies", value.convertToCurrencyId, `Currency ${String(value.convertToCurrencyId ?? "unknown")}`, `${path}/convertToCurrencyId`, provenance);
    const sellPrice = sell?.amount ?? null, buyPrice = buy?.amount ?? null;
    const actions = value.actionAbilities.flatMap((row, actionIndex) => {
      const ability = reference("abilities", row.abilityId, `Ability ${row.abilityId}`, `${path}/actionAbilities/${actionIndex}/abilityId`, provenance);
      return ability === null ? [] : [{ ability, rankIndex: row.rankIndex, sourceIndex: row.sourceIndex }];
    });
    const useLines = value.nativeUseTooltip.text === null ? [] : parseTooltipMarkup(value.nativeUseTooltip.text);
    const gemType = value.gemData?.gemSocketType?.available === true ? value.gemData.gemSocketType.name ?? null : value.gemData?.socketType || null;
    rows.itemFacts.push({ entityKey: entityKey("items", item.nativeId), rarity: enumName(value.rarity), itemType, armorSlot: hasArmorFields ? enumName(value.armorSlot) : null, weaponSlot: hasWeaponFields ? enumName(value.weaponSlot) : null, weaponType: hasWeaponFields ? enumName(value.weaponType) : null, armorType: hasArmorFields ? enumName(value.armorType) : null, attackSpeed: value.attackSpeed ?? null, minDamage: value.minDamage ?? null, maxDamage: value.maxDamage ?? null, weaponDamageType: hasWeaponFields ? enumName(value.weaponDamageType) : null, attackMode: hasWeaponFields ? value.attackMode ?? null : null, physicalLabel: hasWeaponFields ? value.physicalLabel ?? null : null, randomStatsMax: value.randomStatsMax ?? 0, gemType, enchantment, sellPrice, sellCurrency, buyPrice, buyCurrency, currency, stackLimit: value.stackLimit ?? 1, questDropOnly: value.questDropOnly ?? false, corruptionToken: value.isCorruptionToken ?? false, levelRequirement: itemLevels.get(item.nativeId) ?? null, actionAbilities: actions, useLines, conditionIds: (conditionsByOwner.get(entityKey("items", item.nativeId)) ?? []).map((row) => row.conditionId), provenance });
    for (const [statIndex, stat] of (value.stats ?? []).entries()) { const statRef = reference("stats", stat.statId, `Stat ${stat.statId}`, `${path}/stats/${statIndex}`, provenance); if (statRef) rows.itemStats.push({ entityKey: entityKey("items", item.nativeId), statIndex, stat: statRef, amount: stat.amount, isPercent: stat.isPercent || (statPercent.get(stat.statId) ?? false), provenance }); }
    for (const [statIndex, stat] of (value.randomStats ?? []).entries()) { const statRef = reference("stats", stat.statId, `Stat ${stat.statId}`, `${path}/randomStats/${statIndex}`, provenance); if (statRef) rows.itemRandomStats.push({ entityKey: entityKey("items", item.nativeId), statIndex, stat: statRef, min: stat.minValue, max: stat.maxValue, isPercent: stat.isPercent || (statPercent.get(stat.statId) ?? false), whole: stat.isInt ?? false, chance: stat.chance ?? null, provenance }); }
    for (const [statIndex, stat] of (value.gemData?.stats ?? []).entries()) { const statRef = reference("stats", stat.statId, `Stat ${stat.statId}`, `${path}/gemData/stats/${statIndex}`, provenance); if (statRef) rows.itemGemStats.push({ entityKey: entityKey("items", item.nativeId), statIndex, stat: statRef, amount: stat.amount, isPercent: stat.isPercent || (statPercent.get(stat.statId) ?? false), provenance }); }
    if (value.gameActions === undefined) itemsWithoutActions += 1;
    rows.itemGameActions.push(...itemGameActions(entityKey("items", item.nativeId), value.gameActions, path, provenance, reference, blockers));
    for (const [socketIndex, socket] of (value.sockets ?? []).entries()) rows.itemSockets.push({ entityKey: entityKey("items", item.nativeId), socketIndex, socketType: socket.socketType || null, gemType: socket.gemSocketType?.available === true ? socket.gemSocketType.name ?? null : null, provenance });
  }
  // A canonical scan from before item game actions were captured cannot say what an item teaches.
  if (itemsWithoutActions > 0) blockers.push({ kind: "uncaptured-item-game-actions", key: "items", detail: `${itemsWithoutActions} items have no captured game action list.`, provenance: [admitted.canonical.reference] });

  for (const [index, npc] of admitted.canonical.value.npcs.entries()) {
    const path = `/npcs/${index}/gameplay`, provenance = [pointer(admitted.canonical.reference, `/npcs/${index}`)], decoded = decodeNpcGameplay(npc.gameplay, admitted.canonical.reference, path), value = decoded.value;
    issueRows(entityKey("npcs", npc.nativeId), decoded.issues, admitted.canonical.reference);
    const faction = reference("factions", value.factionId, `Faction ${String(value.factionId ?? "unknown")}`, `${path}/factionId`, provenance), species = reference("species", value.speciesId, `Species ${String(value.speciesId ?? "unknown")}`, `${path}/speciesId`, provenance), linkedNpc = reference("npcs", value.linkedNpcId, `NPC ${String(value.linkedNpcId ?? "unknown")}`, `${path}/linkedNpcId`, provenance);
    const weaponTypes = [value.lootSpecializationWeaponType, value.lootSpecializationWeaponType2, value.lootSpecializationWeaponType3].flatMap((entry) => entry?.available === true && entry.name ? [entry.name] : []);
    const specializationStat = reference("stats", value.lootSpecializationStatId, `Stat ${String(value.lootSpecializationStatId ?? "unknown")}`, `${path}/lootSpecializationStatId`, provenance);
    const authoredAdventurer = value.adventurer?.authored === true ? value.adventurer : null;
    const adventurerSpecialization = authoredAdventurer?.specialization.available === true ? authoredAdventurer.specialization : null;
    const adventurer = authoredAdventurer === null ? null : {
      class: reference("classes", authoredAdventurer.classId, `Class ${authoredAdventurer.classId}`, `${path}/adventurer/classId`, provenance),
      race: reference("races", authoredAdventurer.raceId, `Race ${authoredAdventurer.raceId}`, `${path}/adventurer/raceId`, provenance),
      preferredTree: reference("talentTrees", authoredAdventurer.preferredTreeId, `Talent tree ${authoredAdventurer.preferredTreeId}`, `${path}/adventurer/preferredTreeId`, provenance),
      keepPhaseAbilities: authoredAdventurer.keepPhaseAbilities,
      aiLogicTemplateKey: authoredAdventurer.aiLogicTemplateKey,
      specialization: adventurerSpecialization === null ? null : {
        class: reference("classes", adventurerSpecialization.classId, `Class ${adventurerSpecialization.classId}`, `${path}/adventurer/specialization/classId`, provenance),
        role: adventurerSpecialization.role.name,
        preferredTree: reference("talentTrees", adventurerSpecialization.preferredTreeId, `Talent tree ${adventurerSpecialization.preferredTreeId}`, `${path}/adventurer/specialization/preferredTreeId`, provenance),
        behaviorName: adventurerSpecialization.behaviorName,
        priorityAbilities: adventurerSpecialization.priorityAbilities.map((abilityId, abilityIndex) => reference("abilities", abilityId, `Ability ${abilityId}`, `${path}/adventurer/specialization/priorityAbilities/${abilityIndex}`, provenance)).filter((row): row is NormalizedReference => row !== null),
        blockedAbilities: adventurerSpecialization.blockedAbilities.map((abilityId, abilityIndex) => reference("abilities", abilityId, `Ability ${abilityId}`, `${path}/adventurer/specialization/blockedAbilities/${abilityIndex}`, provenance)).filter((row): row is NormalizedReference => row !== null),
        blockedBonuses: adventurerSpecialization.blockedBonuses,
        allowedForms: adventurerSpecialization.allowedForms,
      },
    };
    const availableFlightNetwork = value.flightNetwork?.available === true ? value.flightNetwork : null;
    const flightNetwork = availableFlightNetwork === null ? null : { resourcePath: value.flightNetworkResourcePath ?? null, stopId: value.flightStopId ?? null, interactionDistance: value.flightInteractionDistance ?? null, networkId: availableFlightNetwork.networkId, sceneName: availableFlightNetwork.sceneName, mapWorldBounds: availableFlightNetwork.mapWorldBounds, minimumFlyoverHeight: availableFlightNetwork.minimumFlyoverHeight, currency: reference("currencies", availableFlightNetwork.currencyId, `Currency ${String(availableFlightNetwork.currencyId ?? "unknown")}`, `${path}/flightNetwork/currencyId`, provenance), stops: availableFlightNetwork.stops.map((stop) => ({ ...stop, resolution: resolveFlightStop(availableFlightNetwork.networkId, availableFlightNetwork.sceneName, stop, provenance) })), routes: availableFlightNetwork.routes };
    rows.npcFacts.push({ entityKey: entityKey("npcs", npc.nativeId), minLevel: value.minLevel ?? null, maxLevel: value.maxLevel ?? null, scalesWithPlayer: value.isScalingWithPlayer ?? false, npcType: value.npcType?.name ?? null, creatureType: value.creatureType?.name ?? null, family: value.npcFamily?.available === true ? value.npcFamily.name ?? null : null, faction, species, isMerchant: value.isMerchant ?? false, isQuestGiver: value.isQuestGiver ?? false, isCombatEnabled: value.isCombatEnabled ?? false, isDummyTarget: value.isDummyTarget ?? false, isAuctioneer: value.isAuctioneer ?? false, isBanker: value.isBanker ?? false, isFlightMaster: value.isFlightMaster ?? false, hunterTamable: value.hunterTamable ?? false, hunterBeastRole: value.hunterBeastRole?.name ?? null, equipmentAppearanceSelections: value.equipmentAppearanceSelections || null, adventurer, flightNetwork, minRespawn: value.minRespawn ?? null, maxRespawn: value.maxRespawn ?? null, minExperience: value.minExperience ?? null, maxExperience: value.maxExperience ?? null, lowerLevelExperienceModifier: value.lowerLevelExperienceModifier ?? null, higherLevelExperienceModifier: value.higherLevelExperienceModifier ?? null, experienceBonusPerLevel: value.experienceBonusPerLevel ?? null, immuneToStun: value.immuneToStun ?? false, immuneToSlow: value.immuneToSlow ?? false, aggroRange: value.useAggroRange === false ? null : value.aggroRange ?? null, linkedNpc, lootSpecialization: value.hasLootSpecialization === true ? { armorType: value.lootSpecializationArmorType?.available === true ? value.lootSpecializationArmorType.name ?? null : null, weaponTypes, stat: specializationStat } : null, provenance });
    const stats = value.guideStats ?? value.stats?.map((stat) => ({ statId: stat.statId, value: stat.baseValue ?? stat.minValue ?? stat.maxValue ?? 0, perLevel: stat.bonusPerLevel })) ?? [];
    for (const [statIndex, stat] of stats.entries()) { const statRef = reference("stats", stat.statId, `Stat ${stat.statId}`, `${path}/guideStats/${statIndex}`, provenance); if (statRef) rows.npcStats.push({ entityKey: entityKey("npcs", npc.nativeId), statIndex, stat: statRef, amount: stat.value, isPercent: ("isPercent" in stat && stat.isPercent === true) || (statPercent.get(stat.statId) ?? false), startingValue: statStartingValues.get(stat.statId) ?? null, perLevel: stat.perLevel ?? null, minValue: "minValue" in stat ? stat.minValue ?? null : null, maxValue: "maxValue" in stat ? stat.maxValue ?? null : null, startPercentage: "startPercentage" in stat ? stat.startPercentage ?? null : null, provenance }); }
    for (const [phaseIndex, phase] of (value.aiPhases ?? []).entries()) {
      rows.npcAbilityPhases.push({ entityKey: entityKey("npcs", npc.nativeId), phaseIndex: phase.phaseIndex, name: phase.name || null, requirement: phase.requirement || null, provenance });
      for (const [abilityIndex, contextual] of phase.abilityRefs.entries()) {
        const ability = reference("abilities", contextual.abilityId, `Ability ${contextual.abilityId}`, `${path}/aiPhases/${phaseIndex}/abilityRefs/${abilityIndex}/abilityId`, provenance);
        if (ability) rows.npcPhaseAbilities.push({ entityKey: entityKey("npcs", npc.nativeId), phaseIndex: phase.phaseIndex, abilityIndex, sourceIndex: contextual.sourceIndex, ability, rankIndex: contextual.rankIndex, provenance });
      }
    }
    for (const [rewardIndex, reward] of (value.factionRewards ?? []).entries()) { const faction = reference("factions", reward.factionId, `Faction ${reward.factionId}`, `${path}/factionRewards/${rewardIndex}`, provenance); if (faction) rows.npcFactionRewards.push({ entityKey: entityKey("npcs", npc.nativeId), rewardIndex, faction, amount: reward.amount, provenance }); }
  }

  const taskById = new Map<number, NonNullable<NormalizedDatabaseInput["taskFacts"]>[number]>();
  for (const [index, task] of admitted.relationships.value.tasks.entries()) {
    const path = `/tasks/${index}`, provenance = [pointer(admitted.relationships.reference, path)], decoded = decodeTaskGameplay(task, admitted.relationships.reference, path), value = decoded.value;
    issueRows(entityKey("tasks", task.nativeId), decoded.issues, admitted.relationships.reference);
    let target: NormalizedReference | null = null;
    if (value.taskType === "learnAbility") target = reference("abilities", value.abilityToLearnID, `Ability ${String(value.abilityToLearnID ?? "unknown")}`, `${path}/abilityToLearnID`, provenance);
    else if (value.taskType === "killNPC") target = reference("npcs", value.npcToKillID, value.npcToKillName ?? `NPC ${String(value.npcToKillID ?? "unknown")}`, `${path}/npcToKillID`, provenance);
    // A family has no record of its own. Its creatures name it.
    else if (value.taskType === "killNPCFamily" && value.NPCFamily) target = { entityKey: null, label: value.NPCFamily.name };
    else if (value.taskType === "getItem") target = reference("items", value.itemToGetID, value.itemToGetName ?? `Item ${String(value.itemToGetID ?? "unknown")}`, `${path}/itemToGetID`, provenance);
    else if (value.taskType === "useItem") target = reference("items", value.itemToUseID, value.itemToUseName ?? `Item ${String(value.itemToUseID ?? "unknown")}`, `${path}/itemToUseID`, provenance);
    else if (value.taskType === "talkToNPC") target = reference("npcs", value.npcToTalkToID, value.npcToTalkToName ?? `NPC ${String(value.npcToTalkToID ?? "unknown")}`, `${path}/npcToTalkToID`, provenance);
    else if (value.taskType === "reachSkillLevel") target = reference("skills", value.skillRequiredID, value.skillRequiredName ?? `Skill ${String(value.skillRequiredID ?? "unknown")}`, `${path}/skillRequiredID`, provenance);
    else if (value.taskType === "enterScene" && value.sceneName) { const scene = entities.find((row) => row.kind === "scenes" && (row.name === value.sceneName || row.internalName === value.sceneName)); target = scene ? { entityKey: scene.entityKey, label: scene.name ?? value.sceneName } : { entityKey: null, label: value.sceneName }; }
    const fact = { entityKey: entityKey("tasks", task.nativeId), taskType: value.taskType, target, count: value.taskValue ?? null, keepItems: value.taskType === "getItem" ? value.keepItems ?? false : null, sceneName: value.sceneName || null, provenance };
    rows.taskFacts.push(fact); taskById.set(task.nativeId, fact);
  }

  const questLevels = new Map((admitted.questLevels?.value.quests ?? []).map((row, index) => [row.nativeId, { row, index }]));
  for (const [index, quest] of admitted.canonical.value.quests.entries()) {
    const path = `/quests/${index}/gameplay`, provenance = [pointer(admitted.canonical.reference, `/quests/${index}`)], decoded = decodeQuestGameplay(quest.gameplay, admitted.canonical.reference, path), value = decoded.value, localization = decodeQuestLocalization(quest.localization, admitted.canonical.reference, `/quests/${index}/localization`), key = entityKey("quests", quest.nativeId);
    issueRows(key, decoded.issues, admitted.canonical.reference);
    const experience = (value.rewardsGiven ?? []).filter((reward) => reward.rewardType.name === "Experience").reduce((sum, reward) => sum + reward.experience, 0) || null;
    // A quest evaluates either its requirement template or its inline groups, never both.
    const selectedSemantics = value.useRequirementsTemplate === true ? "requirements-template" : "inline-requirements";
    const questConditions = (conditionsByOwner.get(key) ?? []).filter((condition) => condition.semantics === selectedSemantics);
    const minimum = questConditions.flatMap((condition) => (condition.payload as { groups?: (RequirementGroupPayload | null)[] }).groups ?? []);
    const level = questLevels.get(quest.nativeId), levelProvenance = level && admitted.questLevels ? [pointer(admitted.questLevels.reference, `/quests/${level.index}`)] : [];
    const dungeon = level ? reference("scenes", level.row.dungeonSceneId, `Scene ${String(level.row.dungeonSceneId)}`, `/quests/${level.index}/dungeonSceneId`, levelProvenance) : null;
    rows.questFacts.push({ entityKey: key, chainName: localization.questChainName, chainOrder: value.questChainOrder ?? null, repeatable: value.repeatable ?? false, turnInWithoutNpc: value.canBeTurnedInWithoutNpc ?? false, completedDescription: localization.completedDescription, objectiveText: localization.objectiveText, levelRequirement: questMinimumLevel(minimum), levelRange: level?.row.levelRange ?? null, dungeon, experience, conditionIds: questConditions.map((condition) => condition.conditionId), provenance: [...provenance, ...levelProvenance] });
    for (const [objectiveIndex, objective] of (value.objectives ?? []).entries()) { const task = taskById.get(objective.taskId), taskRef = reference("tasks", objective.taskId, `Task ${objective.taskId}`, `${path}/objectives/${objectiveIndex}/taskId`, provenance); if (taskRef) rows.questObjectives.push({ questEntityKey: key, objectiveIndex, taskType: task?.taskType ?? "unsupported", task: taskRef, target: task?.target ?? null, count: task?.count ?? null, keepItems: task?.keepItems ?? null, sceneName: task?.sceneName ?? null, provenance }); }
    const rewards = (set: "given" | "pick", values: typeof value.rewardsGiven) => { for (const [rewardIndex, reward] of (values ?? []).entries()) { const type = reward.rewardType.name; let target: NormalizedReference | null = null; if (type === "item") target = reference("items", reward.itemId, `Item ${reward.itemId}`, `${path}/${set}/${rewardIndex}/itemId`, provenance); else if (type === "currency") target = reference("currencies", reward.currencyId, `Currency ${reward.currencyId}`, `${path}/${set}/${rewardIndex}/currencyId`, provenance); else if (type === "FactionPoint") target = reference("factions", reward.factionId, `Faction ${reward.factionId}`, `${path}/${set}/${rewardIndex}/factionId`, provenance); else if (type === "treePoint") target = reference("treePoints", reward.treePointId, `Tree point ${reward.treePointId}`, `${path}/${set}/${rewardIndex}/treePointId`, provenance); if (type === "Experience" || target) rows.questRewards.push({ questEntityKey: key, rewardSet: set, rewardIndex, rewardType: type, target, count: reward.count, experience: type === "Experience" ? reward.experience : null, provenance }); } };
    rewards("given", value.rewardsGiven); rewards("pick", value.rewardsToPick);
    for (const [rewardIndex, given] of (value.itemsGiven ?? []).entries()) { const target = reference("items", given.itemId, `Item ${given.itemId}`, `${path}/itemsGiven/${rewardIndex}/itemId`, provenance); if (target) rows.questRewards.push({ questEntityKey: key, rewardSet: "itemGiven", rewardIndex, rewardType: "item", target, count: given.count, experience: null, provenance }); }
  }

  const mapsByScene = new Map<number, string[]>();
  for (const binding of bindings) { const values = mapsByScene.get(binding.sceneNativeId) ?? []; values.push(binding.mapSpaceId); mapsByScene.set(binding.sceneNativeId, values); }
  for (const [index, scene] of admitted.canonical.value.scenes.entries()) { const path = `/scenes/${index}/gameplay`, provenance = [pointer(admitted.canonical.reference, `/scenes/${index}`)], decoded = decodeSceneGameplay(scene.gameplay, admitted.canonical.reference, path), value = decoded.value, guideIncluded = value.includedInAdventureGuide ?? false, hasDungeonLevels = (value.dungeonLevelMin ?? 0) > 0 || (value.dungeonLevelMax ?? 0) > 0; rows.placeFacts.push({ entityKey: entityKey("scenes", scene.nativeId), placeType: guideIncluded && hasDungeonLevels ? "dungeon" : "zone", guideIncluded, guideDescription: value.adventureGuideDescription ?? scene.description, ...placeLevels(hasDungeonLevels ? value.dungeonLevelMin : value.zoneScalingMinLevel, hasDungeonLevels ? value.dungeonLevelMax : value.zoneScalingMaxLevel), mapSpaceIds: [...new Set(mapsByScene.get(scene.nativeId) ?? [])].sort(), bosses: (value.adventureGuideBosses ?? []).map((boss, bossIndex) => reference("npcs", boss.npcId, `NPC ${boss.npcId}`, `${path}/adventureGuideBosses/${bossIndex}`, provenance)).filter((boss): boss is NormalizedReference => boss !== null), parentSceneKey: null, provenance }); }
  const majorRegionKeys = new Set(admitted.canonical.value.schemaVersion === "compendium.canonical.v8"
    ? admitted.canonical.value.regions.filter(region => region.gameplay.regionType.value === 1).map(region => region.sourceKey) : []);
  if (admitted.canonical.value.schemaVersion === "compendium.canonical.v8") for (const [index, region] of admitted.canonical.value.regions.entries()) {
    const key = regionEntityKey(region.sourceKey), path = `/regions/${index}/gameplay`, provenance = [pointer(admitted.canonical.reference, `/regions/${index}`)];
    const { value, issues } = decodeRegionGameplay(region.gameplay, admitted.canonical.reference, path);
    issueRows(key, issues, admitted.canonical.reference);
    const parent = value.parentMajorRegion;
    if (parent && "sourceKey" in parent && !majorRegionKeys.has(parent.sourceKey)) {
      blockers.push({ kind: "missing-reference", key: `region-parent:${key}`, detail: `Parent dictionary key ${parent.sourceKey} does not identify a captured major region.`, provenance: [pointer(admitted.canonical.reference, `${path}/parentMajorRegion`)] });
    }
    rows.placeFacts.push({ entityKey: key, placeType: "region", guideIncluded: value.includedInAdventureGuide, guideDescription: value.adventureGuideDescription ?? region.description, ...placeLevels(value.levelRangeMin, value.levelRangeMax), mapSpaceIds: [], bosses: [], parentSceneKey: null, provenance });
  }
  for (const [index, property] of admitted.canonical.value.properties.entries()) { const path = `/properties/${index}/gameplay`, provenance = [pointer(admitted.canonical.reference, `/properties/${index}`)], decoded = decodePropertyGameplay(property.gameplay, admitted.canonical.reference, path), value = decoded.value; issueRows(entityKey("properties", property.nativeId), decoded.issues, admitted.canonical.reference); rows.propertyFacts.push({ entityKey: entityKey("properties", property.nativeId), income: value.income ?? value.incomeAmount ?? null, incomeInterval: admitted.relationships.value.propertySettings?.incomeInterval ?? null, purchasePrice: value.purchasePrice ?? null, sellPrice: value.sellPrice ?? null, currency: reference("currencies", value.currencyId, `Currency ${String(value.currencyId ?? "unknown")}`, `${path}/currencyId`, provenance), propertyType: value.propertyType?.name ?? null, provenance }); }

  const supportFamilies = ["abilities", "recipes", "craftingStations", "gearSets"] as const;
  for (const family of supportFamilies) for (const [index, support] of (admitted.support.value.tables[family] ?? []).entries()) {
    if ("unavailable" in support) continue;
    const key = entityKey(family, support.entry.nativeId), path = `/tables/${family}/${index}`, provenance = [pointer(admitted.support.reference, path)];
    if (family === "abilities") {
      if (support.gameplay === undefined) throw new Error(`Ability ${key} has no gameplay tooltip evidence.`);
      const value = decodeAbilityGameplay(support.gameplay, admitted.support.reference, `${path}/gameplay`).value;
      rows.abilityFacts.push({
        entityKey: key,
        ranks: value.ranks.map((rank, rankIndex) => ({ rankIndex: rank.rankIndex, lines: parseTooltipMarkup(rank.text), provenance: [pointer(admitted.support.reference, `${path}/gameplay/ranks/${rankIndex}`)] })),
        provenance,
      });
    }
    else if (family === "recipes" && support.gameplay !== undefined) { const value = decodeRecipeGameplay(support.gameplay, admitted.support.reference, `${path}/gameplay`).value; rows.recipeFacts.push({ entityKey: key, skill: reference("skills", value.craftingSkillId, `Skill ${value.craftingSkillId}`, `${path}/gameplay/craftingSkillId`, provenance), station: reference("craftingStations", value.craftingStationId, `Crafting station ${value.craftingStationId}`, `${path}/gameplay/craftingStationId`, provenance), learnedByDefault: value.learnedByDefault, provenance }); for (const rank of value.ranks) { rows.recipeRanks.push({ entityKey: key, rank: rank.rankIndex, unlockCost: rank.unlockCost, experience: rank.experience, craftTime: rank.craftTime, provenance }); for (const [productIndex, product] of rank.craftedItems.entries()) { const item = reference("items", product.itemId, `Item ${product.itemId}`, `${path}/gameplay/ranks/${rank.rankIndex}/craftedItems/${productIndex}`, provenance); if (item) rows.recipeProducts.push({ entityKey: key, rank: rank.rankIndex, productIndex, item, count: product.count, chance: product.chance, provenance }); } for (const [materialIndex, material] of rank.components.entries()) { const item = reference("items", material.itemId, `Item ${material.itemId}`, `${path}/gameplay/ranks/${rank.rankIndex}/components/${materialIndex}`, provenance); if (item) rows.recipeMaterials.push({ entityKey: key, rank: rank.rankIndex, materialIndex, item, count: material.count, provenance }); } } }
    else if (family === "craftingStations" && support.gameplay !== undefined) { const value = decodeCraftingStationGameplay(support.gameplay, admitted.support.reference, `${path}/gameplay`).value; rows.craftingStationFacts.push({ entityKey: key, maxDistance: value.maxDistance, skillRefs: value.craftSkillIds.map((id, skillIndex) => reference("skills", id, `Skill ${id}`, `${path}/gameplay/craftSkillIds/${skillIndex}`, provenance)).filter((skill): skill is NormalizedReference => skill !== null), provenance }); }
    else if (family === "gearSets" && support.gameplay !== undefined) {
      const value = decodeGearSetGameplay(support.gameplay, admitted.support.reference, `${path}/gameplay`).value;
      rows.gearSetFacts.push({ entityKey: key, provenance });
      for (const [memberIndex, member] of value.itemsInSet.entries()) { const item = reference("items", member.itemId, `Item ${member.itemId}`, `${path}/gameplay/itemsInSet/${memberIndex}`, provenance); if (item) rows.gearSetMembers.push({ entityKey: key, memberIndex, item, provenance }); }
      for (const tier of value.gearSetTiers) {
        rows.gearSetTiers.push({ entityKey: key, tierIndex: tier.tierIndex, equipped: tier.equippedAmount, provenance });
        for (const [statIndex, tierStat] of tier.stats.entries()) { const statRef = reference("stats", tierStat.statId, `Stat ${tierStat.statId}`, `${path}/gameplay/gearSetTiers/${tier.tierIndex}/stats/${statIndex}`, provenance); if (statRef) rows.gearSetTierStats.push({ entityKey: key, tierIndex: tier.tierIndex, statIndex, stat: statRef, amount: tierStat.amount, isPercent: tierStat.isPercent || (statPercent.get(tierStat.statId) ?? false), provenance }); }
      }
    }
  }

  // Tree artwork belongs to its canonical entity; bonus artwork belongs to its progression fact.
  const assets = new Map<string, NonNullable<NormalizedDatabaseInput["artworkAssets"]>[number]>(), bindingsByRole = new Map<string, string>();
  for (const [index, record] of admitted.artwork.value.records.entries()) {
    const provenance = [pointer(admitted.artwork.reference, `/records/${index}`)];
    const key = record.family === "regions"
      ? "sourceKey" in record && record.sourceKey !== null ? regionEntityKey(record.sourceKey) : null
      : record.nativeId === null ? null : entityKey(record.family, record.nativeId);
    if (key === null) {
      blockers.push({ kind: "unresolved-artwork-identity", key: `artwork:${record.family}:${index}`, detail: "Artwork has no usable authored entity key.", provenance });
      continue;
    }
    if (record.status !== "extracted" || record.image === null) { blockers.push({ kind: "artwork-unavailable", key: `${key}:${record.role}`, detail: record.reason ?? `Artwork status is ${record.status}.`, provenance }); continue; }
    if (record.family === "bonuses" ? !progressionLabels.has(key) : !entityByKey.has(key)) { blockers.push({ kind: "missing-reference", key: `artwork:${key}:${record.role}`, detail: `Artwork references missing ${key}.`, provenance }); continue; }
    const { sha256: assetId, bytes, width, height } = record.image, previous = assets.get(assetId);
    if (previous) {
      if (previous.bytes !== bytes || previous.width !== width || previous.height !== height) throw new Error(`Artwork asset ${assetId} has conflicting metadata.`);
      previous.provenance.push(...provenance);
      if (record.sourceName.localeCompare(previous.sourceName) < 0) previous.sourceName = record.sourceName;
    } else {
      assets.set(assetId, { assetId, sha256: assetId, bytes, width, height, sourceName: record.sourceName, provenance: [...provenance] });
    }
    const roleKey = `${key}:${record.role}`, bound = bindingsByRole.get(roleKey);
    if (bound && bound !== assetId) throw new Error(`Artwork binding ${roleKey} names multiple assets.`);
    bindingsByRole.set(roleKey, assetId);
    if (record.family === "bonuses") rows.bonusArtworkBindings.push({ factKey: key, role: record.role, assetId, provenance });
    else rows.artworkBindings.push({ entityKey: key, role: record.role, assetId, provenance });
  }
  rows.artworkAssets.push(...[...assets.values()].sort((a, b) => a.assetId.localeCompare(b.assetId)));
  rows.artworkBindings = mergeEvidence(rows.artworkBindings, (row) => `${row.entityKey}:${row.role}`);
  rows.bonusArtworkBindings = mergeEvidence(rows.bonusArtworkBindings, (row) => `${row.factKey}:${row.role}`);
  return rows;
}

interface QuestInteractionOwner { sourceId: string; placementId: string; interactionIndex: number }

function questInteractionOwners(context: SceneContext, sourcePlacement: ReadonlyMap<string, string>): Map<number, QuestInteractionOwner> {
  const owners = new Map<number, QuestInteractionOwner>();
  context.world.interactions.forEach((interaction, interactionIndex) => {
    if (interaction.family !== "interactableObject" || interaction.source.gameObjectInstanceId === null || interaction.source.componentInstanceId === null) return;
    const identity = context.sourceByComponent.get(interaction.source.componentInstanceId);
    const placementId = identity === undefined ? undefined : sourcePlacement.get(identity.sourceId);
    if (identity !== undefined && placementId !== undefined) owners.set(interaction.source.gameObjectInstanceId, { sourceId: identity.sourceId, placementId, interactionIndex });
  });
  return owners;
}

export function collectQuestPickups(
  contexts: readonly SceneContext[],
  sourcePlacement: ReadonlyMap<string, string>,
  taskFacts: NonNullable<NormalizedDatabaseInput["taskFacts"]>,
  endpointFor: (kind: string, id: number | null | undefined) => CatalogEndpoint | null,
): NonNullable<NormalizedDatabaseInput["questPickups"]> {
  const questPickups: NonNullable<NormalizedDatabaseInput["questPickups"]> = [];
  const taskByKey = new Map(taskFacts.map((row) => [row.entityKey, row]));
  const addPickup = (fields: SceneContext["world"]["questFieldInteractions"][number]["fields"], origin: NonNullable<NormalizedDatabaseInput["questPickups"]>[number]["origin"]) => {
    if (fields.kind.name !== "Pickup" || fields.item === null || fields.task === null) return;
    const item = endpointFor("items", fields.item.nativeId), task = endpointFor("tasks", fields.task.nativeId);
    if (item === null || task === null) return;
    const taskFact = taskByKey.get(task.entityKey!);
    if (taskFact?.taskType !== "getItem" || taskFact.target?.entityKey !== item.entityKey) return;
    questPickups.push({ item, amount: fields.amount, quest: endpointFor("quests", fields.quest?.nativeId),
      task, prerequisiteTask: endpointFor("tasks", fields.prerequisiteTask?.nativeId),
      requiredItemCount: fields.requiredItemCount, singleUse: fields.singleUse, origin });
  };
  for (const context of contexts) {
    const owners = questInteractionOwners(context, sourcePlacement);
    for (const pickup of context.world.questFieldInteractions) {
      const source = pickup.source.componentInstanceId === null ? null : context.sourceByComponent.get(pickup.source.componentInstanceId);
      const placementId = (source === null || source === undefined ? undefined : sourcePlacement.get(source.sourceId))
        ?? (pickup.source.gameObjectInstanceId === null ? undefined : owners.get(pickup.source.gameObjectInstanceId)?.placementId) ?? null;
      addPickup(pickup.fields, { kind: "placed", placementId, sceneNativeId: context.sceneNativeId });
    }
    for (const director of context.world.huntTanneryDirectors) for (const drop of director.drops) {
      const npc = endpointFor("npcs", drop.npcID);
      if (npc !== null) addPickup(drop.prefab, { kind: "creature", npc, sceneNativeId: context.sceneNativeId });
    }
  }
  return [...new Map(questPickups.map((row) => [stableJson(row), row] as const)).values()];
}

export function normalizeCatalog(admitted: AdmittedCatalog, planReference: ArtifactReference): NormalizedDatabaseInput {
  const { plan, profile, contexts, canonical, relationships, lootRules } = admitted;
  const profileReference = evidenceReference(plan.spatialProfile);
  const gameplay = validateSupportedSemantics(canonical.value, relationships.value, canonical.reference, relationships.reference);
  const resolver = compileMapSpaces(profile, admitted.sceneCatalog.value);
  const bindings = profile.bindings.map((binding) => ({ id: binding.id, mapSpaceId: binding.mapSpaceId, sceneNativeId: binding.sceneNativeId, scenePath: binding.scenePath, frame: binding.frame, domain: binding.domain }));
  const blockers: Blocker[] = [], exclusions: Exclusion[] = [];
  const placements = collectPlacements(contexts, bindings, resolver, profileReference, blockers, exclusions);
  const choices = randomChoices(contexts, blockers);
  attachShapes(contexts, placements.sourceForComponent, placements.placements, blockers);
  const regionKeys = new Set(canonical.value.schemaVersion === "compendium.canonical.v8" ? canonical.value.regions.map(region => region.sourceKey) : []);
  const regions = collectRegions(contexts, plan.buildId, resolver, blockers, regionKeys);
  assignOverworldZones(placements.placements, contexts, plan.buildId, admitted.overworldSceneId, canonical.value, canonical.reference);
  for (const placement of placements.placements) placement.buildId = plan.buildId;
  for (const source of placements.sources) source.buildId = plan.buildId;
  const entities = canonicalEntities(canonical.value, plan.buildId, canonical.reference);
  if (canonical.value.schemaVersion !== "compendium.canonical.v8" && canonical.value.regions.length) {
    blockers.push({ kind: "unresolved-region-identity", key: "legacy-region-templates", detail: "Legacy canonical region templates do not carry dictionary keys.", provenance: [pointer(canonical.reference, "/regions")] });
  }
  const supportKinds = ["abilities", "effects", "recipes", "craftingStations", "factions", "currencies", "skills", "classes", "races", "talentTrees", "enchantments", "gearSets", "species", "stats"] as const;
  const admittedKeys = new Set(entities.map((row) => row.entityKey));
  for (const [kind, table] of Object.entries(admitted.support.value.tables)) for (const [index, row] of table.entries()) {
    if ("unavailable" in row) blockers.push({ kind: "unavailable-support-record", key: `support:${kind}:${row.sourceKey}`, detail: `${row.unavailable} at ${row.sourceFieldPath}.`, provenance: [pointer(admitted.support.reference, `/tables/${kind}/${index}`)] });
  }
  for (const kind of supportKinds) {
    const table = admitted.support.value.tables[kind] ?? [], expected = admitted.support.value.sourceTotals[kind];
    if (expected !== undefined && table.length !== expected) throw new Error(`Support ${kind} count ${table.length} differs from source total ${expected}.`);
    if (kind === "stats") continue;
    for (const [index, row] of table.entries()) {
      if ("unavailable" in row) continue;
      const key = entityKey(kind, row.entry.nativeId); if (admittedKeys.has(key)) continue;
      const definition = row.entry as typeof row.entry & { description?: unknown; localization?: unknown; icon?: unknown };
      entities.push({ entityKey: key, buildId: plan.buildId, kind, nativeId: row.entry.nativeId, ...publicEntityDetails(definition), sourceKey: row.sourceKey, publicData: { localization: definition.localization ?? null, gameplay: entityGameplay(kind, row.gameplay), icon: definition.icon ?? null }, provenance: [pointer(admitted.support.reference, `/tables/${kind}/${index}`)] }); admittedKeys.add(key);
    }
  }
  for (const [index, row] of relationships.value.currencies.entries()) { const key = entityKey("currencies", row.nativeId); if (!admittedKeys.has(key)) { entities.push({ entityKey: key, buildId: plan.buildId, kind: "currencies", nativeId: row.nativeId, ...publicEntityDetails(row), sourceKey: null, publicData: { localization: null, gameplay: null, icon: null }, provenance: [pointer(relationships.reference, `/currencies/${index}`)] }); admittedKeys.add(key); } }
  for (const [index, row] of relationships.value.tasks.entries()) { const key = entityKey("tasks", row.nativeId); if (!admittedKeys.has(key)) { entities.push({ entityKey: key, buildId: plan.buildId, kind: "tasks", nativeId: row.nativeId, ...publicEntityDetails(row), sourceKey: null, publicData: { localization: null, gameplay: row, icon: null }, provenance: [pointer(relationships.reference, `/tasks/${index}`)] }); admittedKeys.add(key); } }
  entities.sort((a, b) => a.entityKey.localeCompare(b.entityKey));
  const knownEntities = new Set(entities.map((row) => row.entityKey));
  // A QuestFieldInteraction shares its GameObject with the authored InteractableObject. The quest
  // component itself has no verified serialized identity, so attach its role to that verified opener.
  const questRolePlacements = new Set(placements.roles.filter((role) => role.role === "questLocation").map((role) => role.placementId));
  for (const context of contexts) {
    const owners = questInteractionOwners(context, placements.sourcePlacement);
    context.world.questFieldInteractions.forEach((interaction, index) => {
      const objectId = interaction.source.gameObjectInstanceId;
      const owner = objectId === null ? undefined : owners.get(objectId);
      if (owner === undefined || questRolePlacements.has(owner.placementId)) return;
      questRolePlacements.add(owner.placementId);
      placements.roles.push({ placementId: owner.placementId, sourceId: owner.sourceId, role: "questLocation", npcId: null, scope: "authored", evidence: [
        pointer(context.worldReference, `/questFieldInteractions/${index}/fields/kind`),
        pointer(context.worldReference, `/interactions/${owner.interactionIndex}/source`),
      ] });
    });
  }
  const roles = placements.roles.filter((role) => {
    if (role.npcId !== null && role.npcId < 0) { role.npcId = null; return true; }
    if (role.npcId === null || knownEntities.has(entityKey("npcs", role.npcId))) return true;
    blockers.push({ kind: "missing-reference", key: `role:${role.placementId}:${role.role}:${role.npcId}`, detail: `Role references missing NPC ${role.npcId}.`, provenance: [] });
    return false;
  });
  const spawn = producerRows(contexts, blockers);
  for (const row of spawn.candidates) if (row.npcId !== null) { if (row.npcId < 0) row.npcId = null; else if (!knownEntities.has(entityKey("npcs", row.npcId))) { blockers.push({ kind: "missing-reference", key: `spawn:${row.sourceId}:${row.candidateIndex}:${row.npcId}`, detail: `Spawn candidate references missing NPC ${row.npcId}.`, provenance: row.provenance }); row.npcId = null; } }
  const relations = relationRows(relationships.value, canonical.value, lootRules.value, roles, knownEntities, gameplay, relationships.reference, lootRules.reference, blockers);
  relations.linkedNpcRules = relations.linkedNpcRules.flatMap((row, index) => {
    const provenance = [pointer(lootRules.reference, `/linkedNpcs/${index}`)];
    if (row.npcId < 0) return [];
    if (!knownEntities.has(entityKey("npcs", row.npcId))) { blockers.push({ kind: "missing-reference", key: `linked-npc:${row.npcId}`, detail: `Linked NPC rule references missing NPC ${row.npcId}.`, provenance }); return []; }
    const linked = (nativeId: number | null, field: string): number | null => { if (nativeId === null || nativeId < 0) return null; if (knownEntities.has(entityKey("npcs", nativeId))) return nativeId; blockers.push({ kind: "missing-reference", key: `linked-npc:${row.npcId}:${field}:${nativeId}`, detail: `Linked NPC rule references missing NPC ${nativeId}.`, provenance }); return null; };
    return [{ ...row, authoredLinkedNpcId: linked(row.authoredLinkedNpcId, "authored") ?? -1, resolvedLinkedNpcId: linked(row.resolvedLinkedNpcId, "resolved"), resolvedLootSpecNpcId: linked(row.resolvedLootSpecNpcId, "loot-specialization") }];
  });
  const statPercent = new Map(canonical.value.stats.map((stat) => [stat.nativeId, stat.gameplay.isPercentStat === true]));
  const progression = normalizeProgression(admitted.support.value, admitted.support.reference, new Map(entities.map((row) => [row.entityKey, row.name])), statPercent, blockers);
  const gathering = gatheringNodes(contexts, new Map(entities.map((row) => [row.entityKey, row.name])), blockers);
  const mechanicsRules = normalizeMechanicsRules(admitted.mechanicsRules.document, admitted.mechanicsRules.reference, new Map([...entities.map((row) => [row.entityKey, row.name] as const), ...progression.progressionFacts.map((row) => [row.entityKey, row.name] as const), ...gathering.gatheringNodes.map((row) => [row.entityKey, row.name] as const)]), blockers);
  const conditions = [...spawn.conditions, ...collectWorldConditions(contexts, blockers), ...relations.conditions, ...progression.conditions, ...gathering.conditions];
  for (const kind of ["lootTables", "quests", "tasks", "resources"] as const) for (const [index, row] of relationships.value[kind].entries()) if ("nativeId" in row && typeof row.nativeId === "number") conditions.push(...conditionRowsFor("entity", entityKey(kind, row.nativeId), row, pointer(relationships.reference, `/${kind}/${index}`)));
  for (const [index, row] of (relationships.value.items ?? []).entries()) conditions.push(...conditionRowsFor("entity", entityKey("items", row.nativeId), row, pointer(relationships.reference, `/items/${index}`)));
  for (const condition of conditions) {
    if (condition.ownerType !== "entity" || !condition.ownerKey.startsWith("items:")) continue;
    const classification = classifyItemCondition(condition.payload);
    condition.scope = classification.scope;
    if (classification.scope === null && classification.requirementTypes.length > 0) blockers.push({ kind: "unclassified-item-requirement", key: `${condition.ownerKey}:${classification.requirementTypes.join(",")}`, detail: `Item condition contains unclassified or mixed requirement types: ${classification.requirementTypes.join(", ")}.`, provenance: condition.provenance });
  }
  const meaningfulConditions = conditions.filter((row) => { const payload = withoutProvenance(row.payload); return row.semantics !== "inline-requirements" || payload === null || typeof payload !== "object" || !("groups" in payload) || !Array.isArray(payload.groups) || payload.groups.length > 0; });
  const meaningfulConditionIds = new Set(meaningfulConditions.map((row) => row.conditionId));
  const omittedConditionIds = new Set(conditions.filter((row) => !meaningfulConditionIds.has(row.conditionId)).map((row) => row.conditionId));
  for (const binding of [...relations.merchantBindings, ...relations.lootBindings]) if (binding.conditionId !== null && omittedConditionIds.has(binding.conditionId)) binding.conditionId = null;
  const worlds = worldRelations(contexts, placements.sourcePlacement, relations.lootEntries, meaningfulConditions, relations.itemIndex, blockers);
  // Visual-effect rewards can make an InteractableObject useful even when its own Actions list is empty.
  // Derive this role from projected item rows, so an unresolved/decorative effect does not become a map spot.
  for (const candidate of worlds.visualEffectRoles) {
    const existing = roles.find((role) => role.placementId === candidate.placementId && role.sourceId === candidate.sourceId && role.role === "usefulInteraction");
    if (existing) {
      for (const evidence of candidate.evidence) if (!existing.evidence.some((row) => row.sha256 === evidence.sha256 && row.pointer === evidence.pointer)) existing.evidence.push(evidence);
      continue;
    }
    const role = { placementId: candidate.placementId, sourceId: candidate.sourceId, role: "usefulInteraction" as const,
      npcId: null, scope: "authored" as const, evidence: candidate.evidence };
    roles.push(role);
    placements.roles.push(role);
  }
  const sourceGates = collectSourceGates(contexts, meaningfulConditions, blockers);
  const placementAreas = collectPlacementAreas(placements.placements, regions);
  const bindingsByScene = new Map<number, Set<string>>();
  for (const binding of bindings) { const maps = bindingsByScene.get(binding.sceneNativeId) ?? new Set<string>(); maps.add(binding.mapSpaceId); bindingsByScene.set(binding.sceneNativeId, maps); }
  for (const transition of worlds.transitions) {
    if (transition.sourceId === null || !placements.sourcePlacement.has(transition.sourceId)) blockers.push({ kind: "unresolved-transition-source", key: `transition:${transition.transitionId}`, detail: "Transition has no verified source coordinate.", provenance: transition.provenance });
    if (transition.destinationSceneNativeId === null) {
      blockers.push({ kind: "unresolved-transition-destination", key: `transition:${transition.transitionId}`, detail: "Transition has no destination scene or coordinate.", provenance: transition.provenance });
      continue;
    }
    const destinationScene = admitted.sceneCatalog.value.scenes.find((scene) => scene.nativeId === transition.destinationSceneNativeId && scene.state === "matched" && scene.buildMatches.length === 1);
    const destinationPosition = transition.destinationPosition;
    if (destinationScene !== undefined && destinationPosition !== null && typeof destinationPosition === "object" && "x" in destinationPosition && "y" in destinationPosition && "z" in destinationPosition) {
      const resolution = resolver.resolve(transition.destinationSceneNativeId, destinationScene.buildMatches[0]!.path, destinationPosition as { x: number; y: number; z: number });
      transition.destinationResolution = resolution;
      if (resolution.state === "resolved") transition.destinationMapSpaceId = resolution.candidates[0]!.mapSpaceId;
      else blockers.push({ kind: `${resolution.state}-transition-destination`, key: `transition:${transition.transitionId}`, detail: `Transition has no unique current-build destination coordinate: ${resolution.issues.join(" ")}`, provenance: transition.provenance });
    } else {
      const destinations = bindingsByScene.get(transition.destinationSceneNativeId);
      if (destinations?.size === 1) transition.destinationMapSpaceId = [...destinations][0]!;
      blockers.push({ kind: "unresolved-transition-destination", key: `transition:${transition.transitionId}`, detail: "Transition has no verified destination coordinate.", provenance: transition.provenance });
    }
    if (!knownEntities.has(entityKey("scenes", transition.destinationSceneNativeId))) blockers.push({ kind: "missing-reference", key: `transition:${transition.transitionId}`, detail: `Transition references missing scene ${transition.destinationSceneNativeId}.`, provenance: transition.provenance });
  }
  const conditionsByOwner = new Map<string, string[]>();
  for (const condition of meaningfulConditions) { const rows = conditionsByOwner.get(condition.ownerKey) ?? []; rows.push(condition.conditionId); conditionsByOwner.set(condition.ownerKey, rows); }
  for (const sources of relations.itemIndex.values()) for (const source of sources.values()) {
    const owners: string[] = [];
    if (Array.isArray(source.context.ownerEntityKeys)) for (const owner of source.context.ownerEntityKeys) if (typeof owner === "string") owners.push(owner);
    if (typeof source.context.lootTableId === "number") owners.push(entityKey("lootTables", source.context.lootTableId));
    if (typeof source.context.resourceId === "number") owners.push(entityKey("resources", source.context.resourceId));
    source.conditionIds = [...new Set([...source.conditionIds, ...owners.flatMap((owner) => conditionsByOwner.get(owner) ?? [])])].sort();
  }
  const npcPlacements = new Map<number, Set<string>>();
  for (const role of roles) if (role.npcId !== null) { const rows = npcPlacements.get(role.npcId) ?? new Set<string>(); rows.add(role.placementId); npcPlacements.set(role.npcId, rows); }
  for (const [npcIndex, npc] of canonical.value.npcs.entries()) for (const [startIndex, startItem] of (decodeNpcGameplay(npc.gameplay, canonical.reference, `/npcs/${npcIndex}/gameplay`).value.startItems ?? []).entries()) {
    if (startItem.itemId < 0) continue;
    const provenance = [pointer(canonical.reference, `/npcs/${npcIndex}/gameplay/startItems/${startIndex}`)];
    if (!knownEntities.has(entityKey("items", startItem.itemId))) { blockers.push({ kind: "missing-reference", key: `npc-start-item:${npc.nativeId}:${startIndex}:items:${startItem.itemId}`, detail: `NPC starter inventory references missing item ${startItem.itemId}.`, provenance }); continue; }
    addSourceIndex(relations.itemIndex, startItem.itemId, "npc-start-item", `${npc.nativeId}:${startItem.sourceIndex ?? startIndex}`, npcPlacements.get(npc.nativeId) ?? [], [], { ownerEntityKey: entityKey("npcs", npc.nativeId), ownerLabel: npc.name, count: startItem.count, equipped: startItem.equipped, provenance });
  }
  const rolesByPlacement = new Map<string, typeof roles>();
  for (const role of roles) { const rows = rolesByPlacement.get(role.placementId) ?? []; rows.push(role); rolesByPlacement.set(role.placementId, rows); }
  for (const placement of placements.placements) placement.roles = (rolesByPlacement.get(placement.placementId) ?? []).map((row) => ({ role: row.role, npcId: row.npcId, scope: row.scope, sourceIds: [row.sourceId] }));
  const patrolPaths = collectPatrolPaths(contexts, blockers);
  const coverageOccurrences: NormalizedDatabaseInput["coverageOccurrences"] = [];
  for (const source of admitted.sources) {
    if (source.kind === "target-envelope") {
      const envelope = decodeContract(ScanTargetEnvelopeSchema, source.value, { objectId: source.reference.sha256, target: source.key });
      const issues = envelope.diagnostics.map((diagnostic, index) => ({ code: diagnostic.code, detail: diagnostic.message, recordPath: `/diagnostics/${index}` }));
      if (envelope.outcome !== "succeeded") issues.push({ code: `target-${envelope.outcome}`, detail: `Target ${envelope.targetIdentity} has outcome ${envelope.outcome}; native proof is incomplete.`, recordPath: "/outcome" });
      for (const issue of issues) {
        const kind = `source-target-${issue.code}`, subjectKey = envelope.targetIdentity;
        blockers.push({ kind, key: subjectKey, detail: issue.detail, provenance: [pointer(source.reference, issue.recordPath)] });
        for (const origin of source.origins) coverageOccurrences.push({ runId: origin.runId, kind, subjectKey, semanticDiscriminator: "", artifactHash: source.reference.sha256, sourceKey: origin.targetIdentity, recordPath: issue.recordPath, evidence: issue });
      }
    } else if (source.kind === "compendium.coverage.v2") {
      const ledger = decodeContract(CoverageLedgerSchema, source.value, { objectId: source.reference.sha256, target: source.key });
      if (ledger.buildId !== plan.buildId || ledger.runId !== source.runId) throw new Error("Coverage ledger source lineage differs from its admitted target.");
      for (const [index, diagnostic] of ledger.diagnostics.entries()) {
        if (diagnostic.category === "unset") continue;
        const kind = `source-coverage-${diagnostic.category}`, subjectKey = `${diagnostic.sourceKey}:${diagnostic.issueType}`;
        blockers.push({ kind, key: subjectKey, detail: diagnostic.details.map((row) => row.detail).join("; "), provenance: [pointer(source.reference, `/diagnostics/${index}`)] });
        for (const recordPath of diagnostic.sourceEntryIds.length ? diagnostic.sourceEntryIds : [`/diagnostics/${index}`]) coverageOccurrences.push({ runId: source.runId, kind, subjectKey, semanticDiscriminator: "", artifactHash: source.reference.sha256, sourceKey: diagnostic.sourceKey, recordPath, evidence: diagnostic });
      }
    } else if (source.kind === "compendium.scan-coverage.v1") {
      const coverage = decodeContract(ScanCoverageSchema, source.value, { objectId: source.reference.sha256, target: source.key });
      for (const [index, issue] of coverage.issues.entries()) {
        const kind = `source-coverage-${issue.collector}`, subjectKey = `${source.targetIdentity}:${issue.recordPath}`;
        blockers.push({ kind, key: subjectKey, detail: issue.detail, provenance: [pointer(source.reference, `/issues/${index}`)] });
        for (const origin of source.origins) coverageOccurrences.push({ runId: origin.runId, kind, subjectKey, semanticDiscriminator: "", artifactHash: source.reference.sha256, sourceKey: origin.targetIdentity, recordPath: `/issues/${index}`, evidence: issue });
      }
    }
  }
  const sceneSpawns: NormalizedSceneSpawn[] = [];
  const positions = new Map(canonical.value.worldPositions.map((row, index) => [row.nativeId, { row, index }]));
  const raceStarts = collectRaceStarts(admitted.support.value.tables.races ?? [], entities, positions, admitted.support.reference, canonical.reference, blockers);
  for (const scene of canonical.value.scenes) {
    const startPositionId = gameplay.get(entityKey("scenes", scene.nativeId))?.startPositionId;
    if (startPositionId === undefined || startPositionId < 0) continue;
    const position = positions.get(startPositionId);
    if (!position) { blockers.push({ kind: "missing-reference", key: `scene-spawn:${scene.nativeId}:${startPositionId}`, detail: `Scene arrival references missing world position ${startPositionId}.`, provenance: [pointer(canonical.reference, `/scenes/${canonical.value.scenes.indexOf(scene)}/gameplay/startPositionId`)] }); continue; }
    sceneSpawns.push({ sceneNativeId: scene.nativeId, startPositionId, position: position.row.position });
  }
  const uniqueConditions = mergeEvidence(meaningfulConditions, (row) => row.conditionId, withoutProvenance);
  const factRows = collectTypedFacts(admitted, entities, bindings, uniqueConditions, blockers, new Map(progression.progressionFacts.map((row) => [row.entityKey, row.name ?? row.entityKey])));
  factRows.raceStarts = raceStarts;
  factRows.adventurerInviteEffects = collectAdventurerInviteEffects(factRows.adventurerWorld, canonical.value, progression.progressionFacts, canonical.reference, blockers);
  const ownerActionRows = ownerGameActions(canonical.value.ownerActions, entities, canonical.reference, blockers);
  factRows.ownerGameActions = mergeOwnerGameActions([...ownerActionRows, ...worldOwnerGameActions(contexts, ownerActionRows, entities, relations.itemIndex, blockers)]);
  const endpointFor = (kind: string, id: number | null | undefined) => {
    if (id === null || id === undefined || id < 0) return null;
    const key = entityKey(kind, id), entity = entities.find((row) => row.entityKey === key);
    if (!entity) throw new Error(`Quest pickup or Dungeon Finder references missing ${key}.`);
    return { entityKey: key, label: entity.name ?? key };
  };
  const questPickups = collectQuestPickups(contexts, placements.sourcePlacement, factRows.taskFacts, endpointFor);
  for (const pickup of questPickups) {
    if (pickup.origin.kind !== "placed" || pickup.origin.placementId === null || pickup.item.entityKey === null) continue;
    const itemId = Number(pickup.item.entityKey.slice("items:".length));
    addSourceIndex(relations.itemIndex, itemId, "quest-pickup", pickup.origin.placementId, [pickup.origin.placementId], [], {
      questEntityKey: pickup.quest?.entityKey ?? null, taskEntityKey: pickup.task?.entityKey ?? null,
      amount: pickup.amount, requiredItemCount: pickup.requiredItemCount, singleUse: pickup.singleUse,
    });
  }
  const itemSources: ItemSource[] = canonical.value.items.map((row) => ({ itemKey: entityKey("items", row.nativeId), itemId: row.nativeId, sources: [...relations.itemIndex.get(row.nativeId)?.values() ?? []].sort((a, b) => `${a.sourceKind}:${a.sourceKey}`.localeCompare(`${b.sourceKind}:${b.sourceKey}`)).map((source) => ({ ...source, probability: null })) }));
  const finderCaptures = admitted.sources.filter((source) => source.kind === "compendium.corruption-capture.v3");
  const finder = finderCaptures[0]?.value as CorruptionCapture | undefined;
  if (finderCaptures.some((source) => stableJson((source.value as CorruptionCapture).dungeonFinder) !== stableJson(finder?.dungeonFinder))) throw new Error("Conflicting Dungeon Finder settings across admitted scan targets.");
  let dungeonFinder: NormalizedDatabaseInput["dungeonFinder"] = null;
  if (finder === undefined) {
    blockers.push({ kind: "unavailable-dungeon-finder-settings", key: "dungeon-finder", detail: "No current Dungeon Finder settings capture is admitted.", provenance: [admitted.relationships.reference] });
  } else if ("unavailable" in finder.dungeonFinder) {
    blockers.push({ kind: "unavailable-dungeon-finder-settings", key: "dungeon-finder", detail: `${finder.dungeonFinder.unavailable} at ${finder.dungeonFinder.sourceFieldPath}.`, provenance: finderCaptures.map((source) => pointer(source.reference, "/dungeonFinder")) });
  } else {
    const settings = finder.dungeonFinder;
    dungeonFinder = {
      supplyPack: endpointFor("items", settings.supplyPackId),
      dungeons: settings.enabledSceneIds.map((id) => endpointFor("scenes", id)).filter((scene): scene is NonNullable<typeof scene> => scene !== null),
    };
    factRows.dungeonFinderTank = {
      tankItemPowerShare: settings.tankItemPowerShare, tankGearPieces: settings.tankGearPieces,
      sourceFieldPaths: settings.tankSourceFieldPaths,
      provenance: finderCaptures.flatMap((source) => [pointer(source.reference, "/dungeonFinder/tankItemPowerShare"), pointer(source.reference, "/dungeonFinder/tankGearPieces")]),
    };
  }
  const corruption = normalizeCorruption(admitted.sources, contexts, canonical.value, entities);
  // The canonical property records carry only the income. Each for-sale sign reads the whole authored record, so the
  // signs supply the type, the currency, and the prices. A field that both sources carry must agree.
  const signs = signPropertyFacts(contexts), entityNames = new Map(entities.map((row) => [row.entityKey, row.name]));
  for (const row of factRows.propertyFacts) {
    const sign = signs.get(Number(row.entityKey.slice("properties:".length)));
    if (!sign) continue;
    const merge = <T>(authored: T | null, signed: T | null, field: string): T | null => {
      if (authored !== null && signed !== null && authored !== signed) throw new Error(`Property ${row.entityKey} has conflicting ${field} values.`);
      return authored ?? signed;
    };
    row.income = merge(row.income, sign.income, "income");
    row.purchasePrice = merge(row.purchasePrice, sign.purchasePrice, "purchase price");
    row.sellPrice = merge(row.sellPrice, sign.sellPrice, "sell price");
    row.propertyType = merge(row.propertyType, sign.propertyType, "type");
    if (row.currency === null && sign.currencyId !== null && sign.currencyId >= 0) {
      const key = entityKey("currencies", sign.currencyId);
      if (!entityNames.has(key)) throw new Error(`Property ${row.entityKey} names missing currency ${key}.`);
      row.currency = { entityKey: key, label: entityNames.get(key) ?? key };
    }
    row.provenance = [...row.provenance, ...sign.provenance];
  }
  const recipeProductKeys = new Set(factRows.recipeProducts.flatMap((row) => row.item.entityKey === null ? [] : [row.item.entityKey]));
  const entitiesByKey = new Map(entities.map((row) => [row.entityKey, row]));
  const sceneGrantItems = new Set(questPickups.flatMap((row) => row.item.entityKey === null ? [] : [row.item.entityKey]));
  if (dungeonFinder?.supplyPack?.entityKey) sceneGrantItems.add(dungeonFinder.supplyPack.entityKey);
  for (const item of itemSources) if (item.sources.length === 0 && !recipeProductKeys.has(item.itemKey) && !sceneGrantItems.has(item.itemKey)) {
    const entity = entitiesByKey.get(item.itemKey)!;
    blockers.push({ kind: "unmodeled-item-source", key: item.itemKey, detail: `No admitted merchant, loot, container, interactive object, resource, quest, NPC starter-inventory, recipe-product, quest-pickup, or Dungeon Finder source exists for ${entity.name ?? item.itemKey}. Class and race starting gear and other acquisition paths are not projected by the admitted evidence.`, provenance: entity.provenance });
  }
  // Yields of resource node records keep their resource link; build 25434619 has no such record.
  const worldYields = linkGatheringYields(mergeEvidence(worlds.resourceYields, (row) => row.yieldId), gathering.nodeBySpawnerOutput, blockers);
  const resourceYields = [...relations.resourceYields, ...worldYields];
  const questAssociations = mergeEvidence([...relations.questAssociations, ...worlds.questAssociations], (row) => row.associationId);
  worlds.transitions = mergeEvidence(worlds.transitions, (row) => row.transitionId);
  worlds.worldQuestFacts = mergeEvidence(worlds.worldQuestFacts, (row) => row.entityKey);
  const details = entityDetails(entities, roles, itemSources, uniqueConditions, { ...relations, resourceYields, questAssociations, transitions: worlds.transitions });
  const sceneRows = new Map<number, { nativeId: number; path: string; name: string | null }>();
  for (const scene of canonical.value.scenes) if (scene.internalName || scene.name) sceneRows.set(scene.nativeId, { nativeId: scene.nativeId, path: scene.internalName || scene.name!, name: scene.name });
  for (const binding of bindings) sceneRows.set(binding.sceneNativeId, { nativeId: binding.sceneNativeId, path: binding.scenePath, name: canonical.value.scenes.find((row) => row.nativeId === binding.sceneNativeId)?.name ?? null });
  for (const context of contexts) sceneRows.set(context.sceneNativeId, { nativeId: context.sceneNativeId, path: context.scenePath, name: sceneRows.get(context.sceneNativeId)?.name ?? null });
  const derivations: CatalogDerivation[] = [];
  const add = (factKind: string, factKey: string, inputs: ProvenanceReference[]) => derivations.push({ factKind, factKey, rule: `afallon.${factKind}`, version: 1, inputs: [...new Map(inputs.map((row) => [`${row.sha256}:${row.pointer ?? ""}`, row])).values()] });
  for (const entity of entities) add("canonical-entity", entity.entityKey, entity.provenance);
  for (const placement of placements.placements) add("placement", placement.placementId, placement.provenance);
  for (const placement of placements.placements) if (placement.zone) add("placement-zone", placement.placementId, placement.zone.provenance);
  for (const choice of choices) {
    add("random-choice", choice.choiceId, choice.provenance);
    for (const entry of choice.entries) add("random-choice-entry", `${choice.choiceId}:${entry.entryIndex}`, entry.provenance);
  }
  for (const row of regions) add("region", row.regionId, row.provenance);
  for (const row of uniqueConditions) add("condition", row.conditionId, row.provenance);
  for (const row of spawn.candidates) add("spawn-candidate", `${row.sourceId}:${row.candidateIndex}`, row.provenance);
  for (const row of worlds.worldQuestFacts) add("world-quest-fact", row.entityKey, row.provenance);
  for (const row of sourceGates) add("source-gate", row.gateId, row.provenance);
  for (const row of placementAreas) add("placement-area", row.placementId, [...placements.placements.find((placement) => placement.placementId === row.placementId)!.provenance, ...regions.find((region) => region.regionId === row.regionId)!.provenance]);
  for (const item of itemSources) for (const row of item.sources) add("item-source", `${item.itemKey}:${row.sourceKind}:${row.sourceKey}`, [canonical.reference, relationships.reference, lootRules.reference, ...contexts.flatMap((context) => [context.identityReference, context.roleReference, context.npcReference, context.worldReference])]);
  for (const row of details) add("entity-detail", row.entityKey, [canonical.reference, relationships.reference, lootRules.reference, ...contexts.map((context) => context.roleReference)]);
  for (const row of worlds.transitions) add("transition", row.transitionId, row.provenance);
  for (const row of questAssociations) add("quest-association", row.associationId, row.provenance);
  for (const row of resourceYields) add("resource-yield", row.yieldId, row.provenance);
  for (const row of patrolPaths) add("patrol-path", hashRelation("patrol", [row.sceneNativeId, row.name, row.worldPoints]), row.provenance);
  for (const row of sceneSpawns) add("scene-arrival", String(row.sceneNativeId), [pointer(canonical.reference, `/scenes/${canonical.value.scenes.findIndex((scene) => scene.nativeId === row.sceneNativeId)}`), pointer(canonical.reference, `/worldPositions/${positions.get(row.startPositionId)!.index}`)]);
  for (const row of raceStarts) add("race-start", row.raceKey, row.provenance);
  if (factRows.adventurerWorld) add("adventurer-world-settings", "world", factRows.adventurerWorld.provenance);
  if (factRows.dungeonFinderTank) add("dungeon-finder-tank-settings", "finder", factRows.dungeonFinderTank.provenance);
  for (const row of factRows.adventurerInviteEffects ?? []) add("adventurer-invite-effect", row.adventurerKey, row.provenance);
  if (corruption) {
    add("corruption-settings", "combat", corruption.provenance);
    for (const dungeon of corruption.dungeons) add("corruption-dungeon", dungeon.scene.entityKey!, dungeon.provenance);
    for (const requirement of corruption.heartRequirements ?? []) add("corruption-heart-requirement", requirement.sourceId, requirement.provenance);
  }
  const derivationIndex = new Map<string, CatalogDerivation>();
  for (const derivation of derivations) {
    const key = `${derivation.factKind}:${derivation.factKey}`;
    const previous = derivationIndex.get(key);
    if (previous) previous.inputs = [...new Map([...previous.inputs, ...derivation.inputs].map((reference) => [`${reference.sha256}:${reference.pointer ?? ""}`, reference])).values()];
    else derivationIndex.set(key, derivation);
  }
  const documents = new Map(admitted.sources.filter((source) => source.value !== null).map((source) => [source.reference.sha256, source.value]));
  const checkedPointers = new Set<string>();
  for (const derivation of derivationIndex.values()) for (const reference of derivation.inputs) {
    const key = `${reference.sha256}:${reference.pointer ?? ""}`;
    if (checkedPointers.has(key)) continue;
    if (!documents.has(reference.sha256)) throw new Error(`Derivation ${derivation.factKind}:${derivation.factKey} references unadmitted evidence ${reference.sha256}.`);
    assertEvidencePointer(documents.get(reference.sha256), reference.pointer ?? "", key);
    checkedPointers.add(key);
  }
  const fallbackEvidence = [canonical.reference, relationships.reference, profileReference, ...contexts.map((context) => context.roleReference)];
  for (const blocker of blockers) if (blocker.provenance.length === 0) blocker.provenance = fallbackEvidence;
  const sourceRunIds = Object.fromEntries(admitted.sources.map((source) => [source.reference.sha256, [...new Set(source.origins.map((origin) => origin.runId))]]));
  const sourceRunId = contexts[0]?.snapshotRunId;
  if (!sourceRunId) throw new Error("Catalog has no admitted observation context.");
  return { buildId: plan.buildId, sourceRunId, sourceRunIds, derivations: [...derivationIndex.values()], imagery: admitted.imagery.map(({ reference, document }) => ({ assetId: `${document.layer.mapSpaceId}:${document.layer.id}`, mapSpaceId: document.layer.mapSpaceId, kind: document.layer.kind, sha256: reference.sha256, bytes: reference.bytes, metadata: document.layer, provenance: [evidenceReference(reference)] })), ...factRows, corruption, questPickups, dungeonFinder, progressionFacts: progression.progressionFacts, progressionLinks: progression.progressionLinks, talentNodes: progression.talentNodes, spellbookNodes: progression.spellbookNodes, mechanicsRules, gatheringNodes: gathering.gatheringNodes, gatheringNodeSources: gathering.gatheringNodeSources, worldQuestFacts: worlds.worldQuestFacts, identityResults: contexts.map((context) => ({ runId: context.snapshotRunId, snapshotId: context.snapshotId, snapshotPrefix: context.snapshotPrefix, snapshotSha256: context.snapshotReference.sha256, character: context.character, sceneHandle: context.sceneHandle, result: context.identityResult })), entities, scenes: [...sceneRows.values()], mapSpaces: profile.mapSpaces, bindings, placements: placements.placements, sources: placements.sources, roles, regions, conditions: uniqueConditions, spawnCandidates: mergeEvidence(spawn.candidates, (row) => `${row.sourceId}:${row.candidateIndex}`), sourceGates, randomChoices: choices, placementAreas, merchantTables: relations.merchantTables, merchantBindings: relations.merchantBindings, merchantStock: relations.merchantStock, lootTables: relations.lootTables, lootBindings: relations.lootBindings, lootEntries: relations.lootEntries, linkedNpcRules: relations.linkedNpcRules, resourceYields, questAssociations, transitions: worlds.transitions, itemSources, entityDetails: details, sourceDetails: sourceDetails(contexts, placements.sourcePlacement), patrolPaths, sceneSpawns, blockers: [...new Map(blockers.map((row) => [`${row.kind}:${row.key}`, row])).values()], coverageOccurrences, exclusions: [...new Map(exclusions.map((row) => [row.key, row])).values()], inputCoverage: null, provenance: { plan: planReference, profile: profileReference, sources: admitted.sources.map((source) => source.reference) } };
}
