var canonicalItems = new System.Collections.Generic.List<object>();
var canonicalPetEffects = new System.Collections.Generic.List<object>();
var npcInviteEffectIds = new System.Collections.Generic.HashSet<int>();
var canonicalNpcs = new System.Collections.Generic.List<object>();
var canonicalQuests = new System.Collections.Generic.List<object>();
var canonicalLootTables = new System.Collections.Generic.List<object>();
var canonicalScenes = new System.Collections.Generic.List<object>();
var canonicalResources = new System.Collections.Generic.List<object>();
var canonicalStats = new System.Collections.Generic.List<object>();
var canonicalRegions = new System.Collections.Generic.List<object>();
var canonicalProperties = new System.Collections.Generic.List<object>();
var canonicalWorldPositions = new System.Collections.Generic.List<object>();

var database = Il2CppBLINK.RPGBuilder.Managers.GameDatabase.Instance;
var databaseAvailable = database != null;
var databaseError = databaseAvailable ? (string)null : "GameDatabase.Instance returned null.";
var localizationApiAvailable = false;
var localizationLanguage = (string)null;
var localizationLoadedEntryCount = -1;
var localizationError = (string)null;
try
{
    localizationLanguage = Il2Cpp.Localize.CurrentLanguage;
    localizationLoadedEntryCount = Il2Cpp.Localize.LoadedEntryCount;
    localizationApiAvailable = true;
}
catch (System.Exception error)
{
    localizationError = error.GetType().FullName + ": " + error.Message;
}

var items = databaseAvailable ? database.GetItems() : null;
var npcs = databaseAvailable ? database.GetNPCs() : null;
var quests = databaseAvailable ? database.GetQuests() : null;
var lootTables = databaseAvailable ? database.GetLootTables() : null;
var scenes = databaseAvailable ? database.GetGameScenes() : null;
var resources = databaseAvailable ? database.GetResources() : null;
var stats = databaseAvailable ? database.GetStats() : null;
var regions = databaseAvailable ? database.GetRegionTemplates() : null;
var properties = databaseAvailable ? database.GetProperties() : null;
var worldPositions = databaseAvailable ? database.GetWorldPositions() : null;
var weaponTypeFiles = IndexWeaponTypeFiles();
var armorSlotKeys = IndexSourceKeys(databaseAvailable ? database.GetArmorSlots() : null);
var gemSocketTypeKeys = IndexSourceKeys(databaseAvailable ? database.GetGemSocketTypes() : null);

var sourceItemTotal = items == null ? -1 : items.Count;
var sourceNpcTotal = npcs == null ? -1 : npcs.Count;
var sourceQuestTotal = quests == null ? -1 : quests.Count;
var sourceLootTableTotal = lootTables == null ? -1 : lootTables.Count;
var sourceSceneTotal = scenes == null ? -1 : scenes.Count;
var sourceResourceTotal = resources == null ? -1 : resources.Count;
var sourceStatTotal = stats == null ? -1 : stats.Count;
var sourceRegionTotal = regions == null ? -1 : regions.Count;
var sourcePropertyTotal = properties == null ? -1 : properties.Count;
var sourceWorldPositionTotal = worldPositions == null ? -1 : worldPositions.Count;

System.Collections.Generic.List<object> canonicalProjectGameActions(Il2CppSystem.Collections.Generic.List<Il2Cpp.GameActionsData.GameAction> itemGameActionList)
{
        var itemGameActions = new System.Collections.Generic.List<object>();
        if (itemGameActionList != null)
        {
            for (var gameActionIndex = 0; gameActionIndex < itemGameActionList.Count; gameActionIndex++)
            {
                var gameAction = itemGameActionList[gameActionIndex];
                if (gameAction == null) { itemGameActions.Add(new { sourceIndex = gameActionIndex, unavailable = "null GameAction record" }); continue; }
                var effectTemplate = gameAction.VisualEffectEntry == null ? null : gameAction.VisualEffectEntry.Template;
                var effectPrefabs = new System.Collections.Generic.List<object>();
                if (gameAction.type.ToString() == "TriggerVisualEffect" && effectTemplate != null && effectTemplate.PrefabKeys != null)
                {
                    for (var prefabIndex = 0; prefabIndex < effectTemplate.PrefabKeys.Count; prefabIndex++)
                    {
                        var key = effectTemplate.PrefabKeys[prefabIndex];
                        var loaded = UnityEngine.Resources.Load("RPGBSoft/" + key);
                        var pointer = loaded == null ? null : loaded.TryCast<Il2Cpp.AssetPointer>();
                        var asset = pointer == null ? null : pointer.Asset;
                        var prefab = asset == null ? null : asset.TryCast<UnityEngine.GameObject>();
                        var chests = new System.Collections.Generic.List<object>();
                        if (prefab != null)
                        {
                            foreach (var chest in prefab.GetComponentsInChildren<Il2CppBLINK.RPGBuilder.World.Chest>(true))
                            {
                                var loot = new System.Collections.Generic.List<object>();
                                for (var lootIndex = 0; chest.lootInstances != null && lootIndex < chest.lootInstances.Count; lootIndex++)
                                {
                                    var row = chest.lootInstances[lootIndex];
                                    if (row == null) continue;
                                    loot.Add(new { sourceIndex = lootIndex, itemId = row.item == null ? -1 : row.item.ID, min = row.minCount, max = row.maxCount, chance = row.dropChance });
                                }
                                chests.Add(new { name = chest.gameObject.name, maxDrops = chest.maxDrops, rows = loot });
                            }
                        }
                        effectPrefabs.Add(new { key, loaded = loaded != null, prefabAvailable = prefab != null, chests });
                    }
                }
                var actionRequirements = new System.Collections.Generic.List<object>();
                for (var groupIndex = 0; gameAction.Requirements != null && groupIndex < gameAction.Requirements.Count; groupIndex++)
                {
                    var group = gameAction.Requirements[groupIndex];
                    if (group == null) continue;
                    var checks = new System.Collections.Generic.List<object>();
                    for (var checkIndex = 0; group.Requirements != null && checkIndex < group.Requirements.Count; checkIndex++)
                    {
                        var check = group.Requirements[checkIndex];
                        if (check != null) checks.Add(new { type = check.type.ToString(), rule = check.condition.ToString(), classId = check.ClassID, level = check.Amount1, levelMax = check.Amount2, comparison = check.Value.ToString() });
                    }
                    actionRequirements.Add(new { checkCount = group.checkCount, requiredCount = group.requiredCount, checks });
                }
                itemGameActions.Add(new
                {
                    sourceIndex = gameActionIndex,
                    type = new { value = (int)gameAction.type, name = gameAction.type.ToString() },
                    chance = gameAction.chance,
                    alterAction = gameAction.AlterAction.ToString(),
                    requirements = actionRequirements,
                    visualEffect = effectTemplate == null ? null : (object)new { name = effectTemplate.entryName, prefabs = effectPrefabs },
                    nodeAction = new { value = (int)gameAction.NodeAction, name = gameAction.NodeAction.ToString() },
                    progressionType = new { value = (int)gameAction.ProgressionType, name = gameAction.ProgressionType.ToString() },
                    teleportType = new { value = (int)gameAction.TeleportType, name = gameAction.TeleportType.ToString() },
                    amount = gameAction.Amount,
                    targets = new
                    {
                        abilityId = gameAction.AbilityID, bonusId = gameAction.BonusID, recipeId = gameAction.RecipeID, resourceId = gameAction.ResourceID,
                        effectId = gameAction.EffectID, npcId = gameAction.NPCID, factionId = gameAction.FactionID, itemId = gameAction.ItemID,
                        currencyId = gameAction.CurrencyID, pointId = gameAction.PointID, talentTreeId = gameAction.TalentTreeID, skillId = gameAction.SkillID,
                        weaponTemplateId = gameAction.WeaponTemplateID, questId = gameAction.QuestID, dialogueId = gameAction.DialogueID,
                        gameSceneId = gameAction.GameSceneID, lootTableId = gameAction.LootTableID
                    }
                });
            }
        }
    return itemGameActions;
}

if (items != null)
{
    foreach (var itemPair in items)
    {
        var item = itemPair.Value;
        if (item == null)
        {
            canonicalItems.Add(new { sourceKey = itemPair.Key, nativeId = (int?)null, name = (string)null, internalName = (string)null, description = (string)null, localization = (object)null, icon = new { available = false, reason = "null database record" }, gameplay = (object)null, unavailable = "Database returned a null RPGItem record." });
            continue;
        }

        var itemName = item.entryDisplayName;
        var itemInternalName = item.entryName;
        var itemDescription = item.entryDescription;
        var itemNameKey = "item." + item.ID + ".name";
        var itemDescriptionKey = "item." + item.ID + ".desc";
        var itemDisplayHasKey = localizationApiAvailable && itemNameKey != null && Il2Cpp.Localize.HasKey(itemNameKey);
        var itemDescriptionHasKey = localizationApiAvailable && itemDescriptionKey != null && Il2Cpp.Localize.HasKey(itemDescriptionKey);
        var itemResolvedDisplayName = itemDisplayHasKey ? Il2Cpp.Localize.Get(itemNameKey, itemName) : itemName;
        var itemResolvedDescription = itemDescriptionHasKey ? Il2Cpp.Localize.Get(itemDescriptionKey, itemDescription) : itemDescription;
        var itemIcon = item.entryIcon;
        object itemIconMetadata;
        if (itemIcon == null)
        {
            itemIconMetadata = new { available = false, reason = "no authored Sprite reference" };
        }
        else
        {
            var itemRect = itemIcon.rect;
            var itemTexture = itemIcon.texture;
            itemIconMetadata = new
            {
                available = true,
                name = itemIcon.name,
                rect = new { x = itemRect.x, y = itemRect.y, width = itemRect.width, height = itemRect.height },
                textureName = itemTexture == null ? null : itemTexture.name
            };
        }

        var itemStats = new System.Collections.Generic.List<object>();
        var itemStatsAvailable = item.stats != null;
        if (item.stats != null)
        {
            for (var statIndex = 0; statIndex < item.stats.Count; statIndex++)
            {
                var stat = item.stats[statIndex];
                if (stat == null) { itemStats.Add(new { sourceIndex = statIndex, unavailable = "null ITEM_STATS record" }); continue; }
                itemStats.Add(new { sourceIndex = statIndex, statId = stat.statID, amount = stat.amount, isPercent = stat.isPercent });
            }
        }

        var itemRandomStats = new System.Collections.Generic.List<object>();
        var itemRandomStatsAvailable = item.randomStats != null;
        if (item.randomStats != null)
        {
            for (var randomIndex = 0; randomIndex < item.randomStats.Count; randomIndex++)
            {
                var randomStat = item.randomStats[randomIndex];
                if (randomStat == null) { itemRandomStats.Add(new { sourceIndex = randomIndex, unavailable = "null RandomizedStatData record" }); continue; }
                itemRandomStats.Add(new { sourceIndex = randomIndex, statId = randomStat.statID, minValue = randomStat.minValue, maxValue = randomStat.maxValue, isPercent = randomStat.isPercent, isInt = randomStat.isInt, chance = randomStat.chance });
            }
        }

        // A gem item carries the socket type it fits and the stats it grants once socketed.
        var itemGemStats = new System.Collections.Generic.List<object>();
        var itemGem = (object)null;
        if (item.gemData != null)
        {
            if (item.gemData.gemStats != null)
            {
                for (var gemIndex = 0; gemIndex < item.gemData.gemStats.Count; gemIndex++)
                {
                    var gemStat = item.gemData.gemStats[gemIndex];
                    if (gemStat == null) { itemGemStats.Add(new { sourceIndex = gemIndex, unavailable = "null GEM_STATS record" }); continue; }
                    itemGemStats.Add(new { sourceIndex = gemIndex, statId = gemStat.statID, amount = gemStat.amount, isPercent = gemStat.isPercent });
                }
            }
            itemGem = new
            {
                socketType = item.gemData.socketType,
                gemSocketType = GearAssetReference(item.gemData.GemSocketType, gemSocketTypeKeys, "GameDatabase.GemSocketTypes"),
                statsAvailable = item.gemData.gemStats != null,
                stats = itemGemStats
            };
        }
        var itemSockets = new System.Collections.Generic.List<object>();
        var itemSocketsAvailable = item.sockets != null;
        if (item.sockets != null)
        {
            for (var socketIndex = 0; socketIndex < item.sockets.Count; socketIndex++)
            {
                var socket = item.sockets[socketIndex];
                if (socket == null) { itemSockets.Add(new { sourceIndex = socketIndex, unavailable = "null SOCKETS_DATA record" }); continue; }
                itemSockets.Add(new { sourceIndex = socketIndex, socketType = socket.socketType, gemSocketType = GearAssetReference(socket.GemSocketType, gemSocketTypeKeys, "GameDatabase.GemSocketTypes") });
            }
        }

        string itemNativeTooltipText = null;
        string itemNativeTooltipError = null;
        var itemNativeTooltipSucceeded = false;
        try
        {
            var generated = Il2Cpp.ConsumableTooltip.Build(item, false);
            itemNativeTooltipText = string.IsNullOrWhiteSpace(generated) ? null : generated;
            itemNativeTooltipSucceeded = true;
        }
        catch (System.Exception error)
        {
            itemNativeTooltipError = error.GetType().FullName + ": " + error.Message;
        }

        var itemActionAbilities = new System.Collections.Generic.List<object>();
        var itemActionAbilitiesAvailable = item.actionAbilities != null;
        if (item.actionAbilities != null)
        {
            for (var actionIndex = 0; actionIndex < item.actionAbilities.Count; actionIndex++)
            {
                var action = item.actionAbilities[actionIndex];
                if (action == null) { itemActionAbilities.Add(new { sourceIndex = actionIndex, unavailable = "null ActionAbilityDATA record" }); continue; }
                itemActionAbilities.Add(new { sourceIndex = actionIndex, keyType = new { value = (int)action.keyType, name = action.keyType.ToString() }, key = action.key.ToString(), actionKeyName = action.actionKeyName, abilityId = action.abilityID, rankIndex = 0 });
            }
        }

        // The item reads its template actions when enabled and available, otherwise its own actions.
        var itemActionsTemplate = item.UseGameActionsTemplate ? item.GameActionsTemplate : null;
        var itemGameActionList = itemActionsTemplate != null ? itemActionsTemplate.GameActions : item.GameActions;
        var itemGameActions = canonicalProjectGameActions(itemGameActionList);

        canonicalItems.Add(new
        {
            sourceKey = itemPair.Key,
            nativeId = item.ID,
            name = itemResolvedDisplayName,
            internalName = itemInternalName,
            description = itemResolvedDescription,
            localization = new
            {
                apiAvailable = localizationApiAvailable,
                language = localizationLanguage,
                displayNameKey = itemNameKey,
                displayName = itemResolvedDisplayName,
                displayNameResolved = itemDisplayHasKey,
                descriptionKey = itemDescriptionKey,
                description = itemResolvedDescription,
                descriptionResolved = itemDescriptionHasKey,
                authoredInternalName = item._name,
                authoredDisplayName = item.displayName,
                authoredFileName = item._fileName,
                entryName = item.entryName,
                entryDisplayName = item.entryDisplayName,
                entryFileName = item.entryFileName,
                entryDescription = item.entryDescription,
                authoredDescription = item.description
            },
            icon = itemIconMetadata,
            gameplay = new
            {
                itemType = item.ItemType == null ? (object)new { available = false, sourceName = item.itemType } : new { available = true, nativeId = item.ItemType.ID, name = item.ItemType.entryDisplayName ?? item.ItemType.entryName, sourceName = item.itemType, canBeEquipped = item.ItemType.CanBeEquipped },
                armorSlot = GearAssetReference(item.ArmorSlot, armorSlotKeys, "GameDatabase.ArmorSlots", item.equipmentSlot),
                weaponType = GearAssetReference(item.WeaponType, weaponTypeFiles, "RPGBWeaponType.entryFileName", item.weaponType),
                armorType = item.ArmorType == null ? (object)new { available = false, sourceName = item.armorType } : new { available = true, nativeId = item.ArmorType.ID, name = item.ArmorType.entryDisplayName ?? item.ArmorType.entryName, sourceName = item.armorType },
                weaponSlot = item.WeaponSlot == null ? (object)new { available = false, sourceName = item.slotType } : new { available = true, nativeId = item.WeaponSlot.ID, name = item.WeaponSlot.entryDisplayName ?? item.WeaponSlot.entryName, sourceName = item.slotType },
                rarity = item.ItemRarity == null ? (object)new { available = false, sourceName = item.rarity } : new { available = true, nativeId = item.ItemRarity.ID, name = item.ItemRarity.entryDisplayName ?? item.ItemRarity.entryName, sourceName = item.rarity },
                questDropOnly = item.QuestDropOnly,
                attackSpeed = item.AttackSpeed,
                minDamage = item.minDamage,
                maxDamage = item.maxDamage,
                weaponDamageType = item.weaponDamageType == null ? (object)new { available = false } : new { available = true, nativeId = item.weaponDamageType.ID, name = item.weaponDamageType.entryDisplayName ?? item.weaponDamageType.entryName },
                attackMode = item.attackMode.ToString(),
                physicalLabel = item.physicalLabel.ToString(),
                autoAttackAbilityId = item.autoAttackAbilityID,
                sellPrice = item.sellPrice,
                convertToCurrencyId = item.convertToCurrency,
                sellCurrencyId = item.sellCurrencyID,
                buyPrice = item.buyPrice,
                buyCurrencyId = item.buyCurrencyID,
                stackLimit = item.stackLimit,
                isCorruptionToken = item.IsCorruptionToken,
                dropInWorld = item.dropInWorld,
                durationInWorld = item.durationInWorld,
                worldInteractableLayer = item.worldInteractableLayer,
                enchantmentId = item.enchantmentID,
                isEnchantmentConsumed = item.isEnchantmentConsumed,
                modelName = item.itemModelName,
                weaponModelKey = item.weaponModelKey,
                itemWorldModelKey = item.itemWorldModelKey,
                buildingPrefabKey = item.buildingPrefabKey,
                randomStatsMax = item.randomStatsMax,
                statsAvailable = itemStatsAvailable,
                stats = itemStats,
                randomStatsAvailable = itemRandomStatsAvailable,
                randomStats = itemRandomStats,
                socketsAvailable = itemSocketsAvailable,
                gemDataAvailable = item.gemData != null,
                gemData = itemGem,
                sockets = itemSockets,
                actionAbilitiesAvailable = itemActionAbilitiesAvailable,
                actionAbilities = itemActionAbilities,
                gameActions = new
                {
                    useTemplateFlag = item.UseGameActionsTemplate,
                    template = itemActionsTemplate == null ? null : (object)new { nativeId = itemActionsTemplate.ID, internalName = itemActionsTemplate.entryName, fileName = itemActionsTemplate.entryFileName },
                    available = itemGameActionList != null,
                    actions = itemGameActions
                },
                nativeUseTooltip = new
                {
                    generator = "ConsumableTooltip.Build(RPGItem, false)",
                    includeHint = false,
                    succeeded = itemNativeTooltipSucceeded,
                    text = itemNativeTooltipText,
                    error = itemNativeTooltipError
                },
                requirementsAvailable = item.Requirements != null,
                requirementsGroupCount = item.Requirements == null ? -1 : item.Requirements.Count,
                useRequirementsTemplate = item.UseRequirementsTemplate,
                requirementsTemplateId = item.RequirementsTemplate == null ? (int?)null : (int?)item.RequirementsTemplate.ID
            }
        });
    }
}

if (npcs != null)
{
    foreach (var npcPair in npcs)
    {
        var npc = npcPair.Value;
        if (npc == null)
        {
            canonicalNpcs.Add(new { sourceKey = npcPair.Key, nativeId = (int?)null, name = (string)null, internalName = (string)null, description = (string)null, localization = (object)null, icon = new { available = false, reason = "null database record" }, gameplay = (object)null, unavailable = "Database returned a null RPGNpc record." });
            continue;
        }

        var npcName = npc.entryDisplayName;
        var npcInternalName = npc.entryName;
        var npcDescription = npc.entryDescription;
        var npcNameKey = "npc." + npc.ID + ".name";
        var npcDescriptionKey = "npc." + npc.ID + ".desc";
        var npcDisplayHasKey = localizationApiAvailable && npcNameKey != null && Il2Cpp.Localize.HasKey(npcNameKey);
        var npcDescriptionHasKey = localizationApiAvailable && npcDescriptionKey != null && Il2Cpp.Localize.HasKey(npcDescriptionKey);
        var npcResolvedDisplayName = npcDisplayHasKey ? Il2Cpp.Localize.Get(npcNameKey, npcName) : npcName;
        var npcResolvedDescription = npcDescriptionHasKey ? Il2Cpp.Localize.Get(npcDescriptionKey, npcDescription) : npcDescription;
        var npcIcon = npc.entryIcon;
        object npcIconMetadata;
        if (npcIcon == null)
        {
            npcIconMetadata = new { available = false, reason = "no authored Sprite reference" };
        }
        else
        {
            var npcRect = npcIcon.rect;
            var npcTexture = npcIcon.texture;
            npcIconMetadata = new
            {
                available = true,
                name = npcIcon.name,
                rect = new { x = npcRect.x, y = npcRect.y, width = npcRect.width, height = npcRect.height },
                textureName = npcTexture == null ? null : npcTexture.name
            };
        }

        var npcLootTables = new System.Collections.Generic.List<object>();
        var npcLootTablesAvailable = npc.lootTables != null;
        if (npc.lootTables != null)
        {
            for (var lootIndex = 0; lootIndex < npc.lootTables.Count; lootIndex++)
            {
                var loot = npc.lootTables[lootIndex];
                if (loot == null) { npcLootTables.Add(new { sourceIndex = lootIndex, unavailable = "null LOOT_TABLES record" }); continue; }
                npcLootTables.Add(new { sourceIndex = lootIndex, lootTableId = loot.lootTableID, dropRate = loot.dropRate });
            }
        }

        var npcAiPhases = new System.Collections.Generic.List<object>();
        if (npc.Phases != null)
        {
            for (var phaseIndex = 0; phaseIndex < npc.Phases.Count; phaseIndex++)
            {
                var phase = npc.Phases[phaseIndex];
                var template = phase == null ? null : phase.PhaseTemplate;
                if (template == null) continue;
                var phaseName = phase.Preset == null
                    ? template.entryDisplayName ?? template.entryName
                    : phase.Preset.entryDisplayName ?? phase.Preset.entryName;
                var requirementTemplate = template.EnterPhaseRequirementsTemplate;
                var requirement = requirementTemplate == null ? null : (requirementTemplate.entryDisplayName ?? requirementTemplate.entryName);
                var abilityRefs = new System.Collections.Generic.List<object>();
                var behaviors = new System.Collections.Generic.List<object>();
                if (template.PotentialBehaviors != null)
                {
                    for (var behaviorIndex = 0; behaviorIndex < template.PotentialBehaviors.Count; behaviorIndex++)
                    {
                        var potential = template.PotentialBehaviors[behaviorIndex];
                        var behavior = potential == null ? null : potential.BehaviorTemplate;
                        if (behavior == null) continue;
                        if (behavior.PotentialAbilities != null)
                        {
                            for (var potentialIndex = 0; potentialIndex < behavior.PotentialAbilities.Count; potentialIndex++)
                            {
                                var potentialAbilities = behavior.PotentialAbilities[potentialIndex];
                                var abilitiesTemplate = potentialAbilities == null ? null : potentialAbilities.AbilitiesTemplate;
                                if (abilitiesTemplate == null || abilitiesTemplate.Abilities == null) continue;
                                for (var abilityIndex = 0; abilityIndex < abilitiesTemplate.Abilities.Count; abilityIndex++)
                                {
                                    var ability = abilitiesTemplate.Abilities[abilityIndex];
                                    if (ability == null) continue;
                                    abilityRefs.Add(new { behaviorIndex = behaviorIndex, potentialIndex = potentialIndex, sourceIndex = abilityIndex, abilityId = ability.abilityID, rankIndex = ability.abilityRank });
                                }
                            }
                        }

                        var state = behavior.DefaultState;
                        var stateTemplate = behavior.DefaultStateTemplate;
                        var roaming = stateTemplate == null ? null : stateTemplate.TryCast<Il2CppBLINK.RPGBuilder.AI.AIStateRoamingTemplate>();
                        var patrol = stateTemplate == null ? null : stateTemplate.TryCast<Il2CppBLINK.RPGBuilder.AI.AIStatePatrolTemplate>();
                        object movement = null;
                        if (roaming != null)
                        {
                            movement = new
                            {
                                kind = "roaming",
                                roamDistance = roaming.RoamDistance,
                                roamAroundSpawner = roaming.roamAroundSpawner,
                                usePOIs = roaming.UsePOIs,
                                poiPathName = roaming.POIPathName,
                                poiRoamRadius = roaming.POIRoamRadius
                            };
                        }
                        else if (patrol != null)
                        {
                            var patrolPathNames = new System.Collections.Generic.List<string>();
                            if (patrol.PatrolPathNames != null)
                                for (var pathNameIndex = 0; pathNameIndex < patrol.PatrolPathNames.Count; pathNameIndex++) patrolPathNames.Add(patrol.PatrolPathNames[pathNameIndex]);
                            movement = new
                            {
                                kind = "patrol",
                                patrolPathName = patrol.PatrolPathName,
                                randomPath = patrol.RandomPath,
                                patrolPathNames = patrolPathNames,
                                pauseAtFirstPointSeconds = patrol.PauseAtFirstPointDuration,
                                pauseAtPointSeconds = patrol.PauseAtPointDuration,
                                pauseAtLastPointSeconds = patrol.PauseAtLastPointDuration
                            };
                        }
                        behaviors.Add(new
                        {
                            behaviorIndex,
                            chance = potential.chance,
                            name = behavior.entryDisplayName ?? behavior.entryName,
                            defaultStateType = state == null ? null : state.GetType().FullName,
                            defaultStateTemplateType = stateTemplate == null ? null : stateTemplate.GetType().FullName,
                            movement
                        });
                    }
                }
                npcAiPhases.Add(new { phaseIndex = phaseIndex, name = phaseName, requirement = requirement, abilityRefs = abilityRefs, behaviors });
            }
        }
        var npcGuideStatsById = new System.Collections.Generic.Dictionary<int, object>();
        if (npc.stats != null) foreach (var stat in npc.stats) if (stat != null) npcGuideStatsById[stat.statID] = new { statId = stat.statID, value = stat.baseValue, perLevel = stat.bonusPerLevel, isPercent = false, minValue = (float?)null, maxValue = (float?)null, startPercentage = (float?)null };
        if (npc.CustomStats != null) foreach (var stat in npc.CustomStats) if (stat != null) npcGuideStatsById[stat.statID] = new { statId = stat.statID, value = stat.addedValue, perLevel = stat.valuePerLevel, isPercent = stat.Percent, minValue = stat.overrideMinValue ? (float?)stat.minValue : null, maxValue = stat.overrideMaxValue ? (float?)stat.maxValue : null, startPercentage = stat.overrideStartPercentage ? (float?)stat.startPercentage : null };
        if (npc.UseStatListTemplate && npc.StatListTemplate != null && npc.StatListTemplate.CustomStats != null) foreach (var stat in npc.StatListTemplate.CustomStats) if (stat != null) npcGuideStatsById[stat.statID] = new { statId = stat.statID, value = stat.addedValue, perLevel = stat.valuePerLevel, isPercent = stat.Percent, minValue = stat.overrideMinValue ? (float?)stat.minValue : null, maxValue = stat.overrideMaxValue ? (float?)stat.maxValue : null, startPercentage = stat.overrideStartPercentage ? (float?)stat.startPercentage : null };
        var npcGuideStats = new System.Collections.Generic.List<object>(npcGuideStatsById.Values);

        var npcMerchantTables = new System.Collections.Generic.List<object>();
        var npcMerchantTablesAvailable = npc.MerchantTables != null;
        if (npc.MerchantTables != null)
        {
            for (var merchantIndex = 0; merchantIndex < npc.MerchantTables.Count; merchantIndex++)
            {
                var merchant = npc.MerchantTables[merchantIndex];
                if (merchant == null) { npcMerchantTables.Add(new { sourceIndex = merchantIndex, unavailable = "null NPCMerchantTable record" }); continue; }
                npcMerchantTables.Add(new { sourceIndex = merchantIndex, merchantTableId = merchant.MerchantTableID, requirementsTemplateId = merchant.RequirementsTemplate == null ? (int?)null : (int?)merchant.RequirementsTemplate.ID });
            }
        }

        var npcGivenQuests = new System.Collections.Generic.List<object>();
        var npcGivenQuestsAvailable = npc.questGiven != null;
        if (npc.questGiven != null)
        {
            for (var questIndex = 0; questIndex < npc.questGiven.Count; questIndex++)
            {
                var quest = npc.questGiven[questIndex];
                if (quest == null) { npcGivenQuests.Add(new { sourceIndex = questIndex, unavailable = "null NPC_QUEST_DATA record" }); continue; }
                npcGivenQuests.Add(new { sourceIndex = questIndex, questId = quest.questID });
            }
        }

        var npcCompletedQuests = new System.Collections.Generic.List<object>();
        var npcCompletedQuestsAvailable = npc.questCompleted != null;
        if (npc.questCompleted != null)
        {
            for (var questIndex = 0; questIndex < npc.questCompleted.Count; questIndex++)
            {
                var quest = npc.questCompleted[questIndex];
                if (quest == null) { npcCompletedQuests.Add(new { sourceIndex = questIndex, unavailable = "null NPC_QUEST_DATA record" }); continue; }
                npcCompletedQuests.Add(new { sourceIndex = questIndex, questId = quest.questID });
            }
        }

        var npcStartItems = new System.Collections.Generic.List<object>();
        var npcStartItemsAvailable = npc.startItems != null;
        if (npc.startItems != null)
        {
            for (var itemIndex = 0; itemIndex < npc.startItems.Count; itemIndex++)
            {
                var startItem = npc.startItems[itemIndex];
                if (startItem == null) { npcStartItems.Add(new { sourceIndex = itemIndex, unavailable = "null StartingItemsDATA record" }); continue; }
                npcStartItems.Add(new { sourceIndex = itemIndex, itemId = startItem.itemID, count = startItem.count, equipped = startItem.equipped });
            }
        }

        var specialization = npc.AdventurerSpecialization;
        object npcAdventurerSpecialization;
        if (specialization == null)
        {
            npcAdventurerSpecialization = new { available = false };
        }
        else
        {
            var priorityAbilities = new System.Collections.Generic.List<int>();
            var blockedAbilities = new System.Collections.Generic.List<int>();
            var blockedBonuses = new System.Collections.Generic.List<int>();
            var allowedForms = new System.Collections.Generic.List<int>();
            if (specialization.PriorityAbilities != null) foreach (var id in specialization.PriorityAbilities) priorityAbilities.Add(id);
            if (specialization.BlockedAbilities != null) foreach (var id in specialization.BlockedAbilities) blockedAbilities.Add(id);
            if (specialization.BlockedBonuses != null) foreach (var id in specialization.BlockedBonuses) blockedBonuses.Add(id);
            if (specialization.AllowedForms != null) foreach (var id in specialization.AllowedForms) allowedForms.Add(id);
            npcAdventurerSpecialization = new
            {
                available = true,
                classId = specialization.ClassID,
                role = new { value = (int)specialization.Role, name = specialization.Role.ToString() },
                preferredTreeId = specialization.PreferredTreeID,
                behaviorName = specialization.Behavior == null ? null : (specialization.Behavior.entryDisplayName ?? specialization.Behavior.entryName),
                priorityAbilities,
                blockedAbilities,
                blockedBonuses,
                allowedForms
            };
        }

        object npcFlightNetwork;
        if (!npc.isFlightMaster && string.IsNullOrEmpty(npc.FlightNetworkResourcePath))
        {
            npcFlightNetwork = new { available = false, reason = "not authored" };
        }
        else
        {
            try
            {
                var network = npc.GetFlightNetwork();
                if (network == null)
                {
                    npcFlightNetwork = new { available = false, reason = "authored network did not resolve" };
                }
                else
                {
                    var stops = new System.Collections.Generic.List<object>();
                    var routes = new System.Collections.Generic.List<object>();
                    if (network.Stops != null)
                    {
                        foreach (var stop in network.Stops)
                        {
                            if (stop == null) continue;
                            stops.Add(new { id = stop.ID, name = stop.Name, landingPosition = new { x = stop.LandingPosition.x, y = stop.LandingPosition.y, z = stop.LandingPosition.z }, landingYaw = stop.LandingYaw, knownInitially = stop.KnownInitially });
                        }
                    }
                    if (network.Routes != null)
                    {
                        foreach (var route in network.Routes)
                        {
                            if (route == null) continue;
                            var waypoints = new System.Collections.Generic.List<object>();
                            if (route.Waypoints != null) foreach (var point in route.Waypoints) waypoints.Add(new { x = point.x, y = point.y, z = point.z });
                            routes.Add(new { from = route.From, to = route.To, bidirectional = route.Bidirectional, fare = route.Fare, speed = route.Speed, departureCruiseWaypoint = route.DepartureCruiseWaypoint, arrivalCruiseWaypoint = route.ArrivalCruiseWaypoint, waypoints });
                        }
                    }
                    var bounds = network.MapWorldBounds;
                    npcFlightNetwork = new
                    {
                        available = true,
                        networkId = network.NetworkID,
                        sceneName = network.SceneName,
                        mapWorldBounds = new { x = bounds.x, y = bounds.y, width = bounds.width, height = bounds.height },
                        minimumFlyoverHeight = network.MinimumFlyoverHeight,
                        currencyId = network.Currency == null ? (int?)null : network.Currency.ID,
                        stops,
                        routes
                    };
                }
            }
            catch (System.Exception error)
            {
                npcFlightNetwork = new { available = false, reason = error.GetType().FullName + ": " + error.Message };
            }
        }

        if (npc.InviteEffectID > 0) npcInviteEffectIds.Add(npc.InviteEffectID);
        canonicalNpcs.Add(new
        {
            sourceKey = npcPair.Key,
            nativeId = npc.ID,
            name = npcResolvedDisplayName,
            internalName = npcInternalName,
            description = npcResolvedDescription,
            localization = new
            {
                apiAvailable = localizationApiAvailable,
                language = localizationLanguage,
                displayNameKey = npcNameKey,
                displayName = npcResolvedDisplayName,
                displayNameResolved = npcDisplayHasKey,
                descriptionKey = npcDescriptionKey,
                description = npcResolvedDescription,
                descriptionResolved = npcDescriptionHasKey,
                authoredInternalName = npc._name,
                authoredDisplayName = npc.displayName,
                authoredFileName = npc._fileName,
                entryName = npc.entryName,
                entryDisplayName = npc.entryDisplayName,
                entryFileName = npc.entryFileName,
                entryDescription = npc.entryDescription,
                factionTitle = npc.factionTitle,
                bankText = npc.BankText,
                auctionText = npc.AuctionText,
                flightText = npc.FlightText,
                merchantText = npc.MerchantText,
                questText = npc.QuestText,
                dialogueText = npc.DialogueText,
                inspectText = npc.InspectText,
                tradeText = npc.TradeText,
                inviteText = npc.InviteText
            },
            icon = npcIconMetadata,
            gameplay = new
            {
                npcType = new { value = (int)npc.npcType, name = npc.npcType.ToString() },
                creatureType = new { value = (int)npc.creatureType, name = npc.creatureType.ToString() },
                hunterTamable = npc.HunterTamable,
                hunterBeastRole = new { value = (int)npc.HunterBeastRole, name = npc.HunterBeastRole.ToString() },
                equipmentAppearanceSelections = npc.EquipmentAppearanceSelections,
                adventurer = new
                {
                    authored = npc.npcType.ToString() == "ADVENTURER" || specialization != null,
                    classId = npc.AdventurerClassID,
                    preferredTreeId = npc.AdventurerPreferredTreeID,
                    keepPhaseAbilities = npc.AdventurerKeepPhaseAbilities,
                    raceId = npc.AdventurerRaceID,
                    specialization = npcAdventurerSpecialization,
                    aiLogicTemplateKey = npc.AILogicTemplateKey
                },
                npcFamily = npc.npcFamily == null ? (object)new { available = false } : new { available = true, nativeId = npc.npcFamily.ID, name = npc.npcFamily.entryDisplayName ?? npc.npcFamily.entryName },
                factionId = npc.factionID,
                speciesId = npc.speciesID,
                merchantTableId = npc.merchantTableID,
                dialogueId = npc.dialogueID,
                minLevel = npc.MinLevel,
                maxLevel = npc.MaxLevel,
                aiPhases = npcAiPhases,
                guideStats = npcGuideStats,
                isScalingWithPlayer = npc.isScalingWithPlayer,
                minExperience = npc.MinEXP,
                maxExperience = npc.MaxEXP,
                experienceBonusPerLevel = npc.EXPBonusPerLevel,
                lowerLevelExperienceModifier = npc.LowerLevelEXPModifier,
                higherLevelExperienceModifier = npc.HigherLevelEXPModifier,
                minRespawn = npc.MinRespawn,
                maxRespawn = npc.MaxRespawn,
                corpseDespawnTime = npc.corpseDespawnTime,
                isCombatEnabled = npc.isCombatEnabled,
                isMovementEnabled = npc.isMovementEnabled,
                isCollisionEnabled = npc.isCollisionEnabled,
                isTargetable = npc.isTargetable,
                isNameplateEnabled = npc.isNameplateEnabled,
                isPlayerInteractable = npc.isPlayerInteractable,
                isAuctioneer = npc.isAuctioneer,
                isBanker = npc.isBanker,
                isFlightMaster = npc.isFlightMaster,
                flightNetworkResourcePath = npc.FlightNetworkResourcePath,
                flightStopId = npc.FlightStopID,
                flightInteractionDistance = npc.FlightInteractionDistance,
                flightNetwork = npcFlightNetwork,
                isMerchant = npc.isMerchant,
                isQuestGiver = npc.isQuestGiver,
                isDialogue = npc.isDialogue,
                isInspectable = npc.isInspectable,
                isTradable = npc.isTradable,
                linkedNpcId = npc.HasLinkedNpc ? (int?)npc.LinkedNpcID : (int?)null,
                hasLinkedNpc = npc.HasLinkedNpc,
                inviteEffectId = npc.InviteEffectID,
                hasLootSpecialization = npc.HasLootSpecialization,
                lootSpecializationArmorType = npc.LootSpecArmorType == null ? (object)new { available = false } : new { available = true, nativeId = npc.LootSpecArmorType.ID, name = npc.LootSpecArmorType.entryDisplayName ?? npc.LootSpecArmorType.entryName },
                lootSpecializationWeaponType = npc.LootSpecWeaponType == null ? (object)new { available = false } : new { available = true, nativeId = npc.LootSpecWeaponType.ID, name = npc.LootSpecWeaponType.entryDisplayName ?? npc.LootSpecWeaponType.entryName },
                lootSpecializationWeaponType2 = npc.LootSpecWeaponType2 == null ? (object)new { available = false } : new { available = true, nativeId = npc.LootSpecWeaponType2.ID, name = npc.LootSpecWeaponType2.entryDisplayName ?? npc.LootSpecWeaponType2.entryName },
                lootSpecializationWeaponType3 = npc.LootSpecWeaponType3 == null ? (object)new { available = false } : new { available = true, nativeId = npc.LootSpecWeaponType3.ID, name = npc.LootSpecWeaponType3.entryDisplayName ?? npc.LootSpecWeaponType3.entryName },
                lootSpecializationStatId = npc.LootSpecStatID,
                useAggroRange = npc.UseAggroRange,
                aggroRange = npc.AggroRange,
                isDummyTarget = npc.isDummyTarget,
                resetPhaseAfterCombat = npc.ResetPhaseAfterCombat,
                instantlyHealAfterCombat = npc.InstantlyHealAfterCombat,
                immuneToStun = npc.IsImmuneToStun,
                immuneToSlow = npc.IsImmuneToSlow,
                lootTablesAvailable = npcLootTablesAvailable,
                lootTables = npcLootTables,
                merchantTablesAvailable = npcMerchantTablesAvailable,
                merchantTables = npcMerchantTables,
                givenQuestsAvailable = npcGivenQuestsAvailable,
                givenQuests = npcGivenQuests,
                completedQuestsAvailable = npcCompletedQuestsAvailable,
                completedQuests = npcCompletedQuests,
                startItemsAvailable = npcStartItemsAvailable,
                startItems = npcStartItems,
                requirementsNote = "NPC requirements are not a direct RPGNpc field; merchant and loot requirements remain in their source records."
            }
        });
    }
}

if (quests != null)
{
    foreach (var questPair in quests)
    {
        var quest = questPair.Value;
        if (quest == null)
        {
            canonicalQuests.Add(new { sourceKey = questPair.Key, nativeId = (int?)null, name = (string)null, internalName = (string)null, description = (string)null, localization = (object)null, icon = new { available = false, reason = "null database record" }, gameplay = (object)null, unavailable = "Database returned a null RPGQuest record." });
            continue;
        }

        var questName = quest.entryDisplayName;
        var questInternalName = quest.entryName;
        var questDescription = quest.entryDescription;
        var questNameKey = "quest." + quest.ID + ".name";
        var questDescriptionKey = "quest." + quest.ID + ".desc";
        var questDisplayHasKey = localizationApiAvailable && questNameKey != null && Il2Cpp.Localize.HasKey(questNameKey);
        var questDescriptionHasKey = localizationApiAvailable && questDescriptionKey != null && Il2Cpp.Localize.HasKey(questDescriptionKey);
        var questResolvedDisplayName = questDisplayHasKey ? Il2Cpp.Localize.Get(questNameKey, questName) : questName;
        var questResolvedDescription = questDescriptionHasKey ? Il2Cpp.Localize.Get(questDescriptionKey, questDescription) : questDescription;
        var questIcon = quest.entryIcon;
        object questIconMetadata;
        if (questIcon == null)
        {
            questIconMetadata = new { available = false, reason = "no authored Sprite reference" };
        }
        else
        {
            var questRect = questIcon.rect;
            var questTexture = questIcon.texture;
            questIconMetadata = new { available = true, name = questIcon.name, rect = new { x = questRect.x, y = questRect.y, width = questRect.width, height = questRect.height }, textureName = questTexture == null ? null : questTexture.name };
        }

        var questItemsGiven = new System.Collections.Generic.List<object>();
        var questItemsGivenAvailable = quest.itemsGiven != null;
        if (quest.itemsGiven != null)
        {
            for (var itemIndex = 0; itemIndex < quest.itemsGiven.Count; itemIndex++)
            {
                var given = quest.itemsGiven[itemIndex];
                if (given == null) { questItemsGiven.Add(new { sourceIndex = itemIndex, unavailable = "null QuestItemsGivenDATA record" }); continue; }
                questItemsGiven.Add(new { sourceIndex = itemIndex, itemId = given.itemID, count = given.count });
            }
        }

        var questObjectives = new System.Collections.Generic.List<object>();
        var questObjectivesAvailable = quest.objectives != null;
        if (quest.objectives != null)
        {
            for (var objectiveIndex = 0; objectiveIndex < quest.objectives.Count; objectiveIndex++)
            {
                var objective = quest.objectives[objectiveIndex];
                if (objective == null) { questObjectives.Add(new { sourceIndex = objectiveIndex, unavailable = "null QuestObjectiveDATA record" }); continue; }
                questObjectives.Add(new { sourceIndex = objectiveIndex, objectiveType = new { value = (int)objective.objectiveType, name = objective.objectiveType.ToString() }, taskId = objective.taskID, timeLimit = objective.timeLimit });
            }
        }

        var questRewardsGiven = new System.Collections.Generic.List<object>();
        var questRewardsGivenAvailable = quest.rewardsGiven != null;
        if (quest.rewardsGiven != null)
        {
            for (var rewardIndex = 0; rewardIndex < quest.rewardsGiven.Count; rewardIndex++)
            {
                var reward = quest.rewardsGiven[rewardIndex];
                if (reward == null) { questRewardsGiven.Add(new { sourceIndex = rewardIndex, unavailable = "null QuestRewardDATA record" }); continue; }
                questRewardsGiven.Add(new { sourceIndex = rewardIndex, rewardType = new { value = (int)reward.rewardType, name = reward.rewardType.ToString() }, itemId = reward.itemID, currencyId = reward.currencyID, treePointId = reward.treePointID, factionId = reward.factionID, weaponTemplateId = reward.weaponTemplateID, count = reward.count, experience = reward.Experience });
            }
        }

        var questRewardsToPick = new System.Collections.Generic.List<object>();
        var questRewardsToPickAvailable = quest.rewardsToPick != null;
        if (quest.rewardsToPick != null)
        {
            for (var rewardIndex = 0; rewardIndex < quest.rewardsToPick.Count; rewardIndex++)
            {
                var reward = quest.rewardsToPick[rewardIndex];
                if (reward == null) { questRewardsToPick.Add(new { sourceIndex = rewardIndex, unavailable = "null QuestRewardDATA record" }); continue; }
                questRewardsToPick.Add(new { sourceIndex = rewardIndex, rewardType = new { value = (int)reward.rewardType, name = reward.rewardType.ToString() }, itemId = reward.itemID, currencyId = reward.currencyID, treePointId = reward.treePointID, factionId = reward.factionID, weaponTemplateId = reward.weaponTemplateID, count = reward.count, experience = reward.Experience });
            }
        }

        canonicalQuests.Add(new
        {
            sourceKey = questPair.Key,
            nativeId = quest.ID,
            name = questResolvedDisplayName,
            internalName = questInternalName,
            description = questResolvedDescription,
            localization = new { apiAvailable = localizationApiAvailable, language = localizationLanguage, displayNameKey = questNameKey, displayName = questResolvedDisplayName, displayNameResolved = questDisplayHasKey, descriptionKey = questDescriptionKey, description = questResolvedDescription, descriptionResolved = questDescriptionHasKey, authoredInternalName = quest._name, authoredDisplayName = quest.displayName, authoredFileName = quest._fileName, entryName = quest.entryName, entryDisplayName = quest.entryDisplayName, entryFileName = quest.entryFileName, entryDescription = quest.entryDescription, authoredDescription = quest.description, completedDescription = quest.CompletedDescription, objectiveText = quest.ObjectiveText, progressText = quest.ProgressText, questChainName = quest.QuestChainName },
            icon = questIconMetadata,
            gameplay = new
            {
                questChainOrder = quest.QuestChainOrder,
                repeatable = quest.repeatable,
                canBeTurnedInWithoutNpc = quest.canBeTurnedInWithoutNPC,
                questItemsGivenAvailable = questItemsGivenAvailable,
                itemsGiven = questItemsGiven,
                objectivesAvailable = questObjectivesAvailable,
                objectives = questObjectives,
                rewardsGivenAvailable = questRewardsGivenAvailable,
                rewardsGiven = questRewardsGiven,
                rewardsToPickAvailable = questRewardsToPickAvailable,
                rewardsToPick = questRewardsToPick,
                requirementsAvailable = quest.Requirements != null,
                requirementsGroupCount = quest.Requirements == null ? -1 : quest.Requirements.Count,
                useRequirementsTemplate = quest.UseRequirementsTemplate,
                requirementsTemplateId = quest.RequirementsTemplate == null ? (int?)null : (int?)quest.RequirementsTemplate.ID
            }
        });
    }
}

if (lootTables != null)
{
    foreach (var lootTablePair in lootTables)
    {
        var lootTable = lootTablePair.Value;
        if (lootTable == null)
        {
            canonicalLootTables.Add(new { sourceKey = lootTablePair.Key, nativeId = (int?)null, name = (string)null, internalName = (string)null, description = (string)null, localization = (object)null, icon = new { available = false, reason = "null database record" }, gameplay = (object)null, unavailable = "Database returned a null RPGLootTable record." });
            continue;
        }

        var lootName = string.IsNullOrEmpty(lootTable.entryDisplayName) ? lootTable.entryName : lootTable.entryDisplayName;
        var lootInternalName = lootTable.entryName;
        var lootDescription = lootTable.entryDescription;
        var lootNameKey = (string)null;
        var lootDescriptionKey = (string)null;
        var lootDisplayHasKey = localizationApiAvailable && lootNameKey != null && Il2Cpp.Localize.HasKey(lootNameKey);
        var lootDescriptionHasKey = localizationApiAvailable && lootDescriptionKey != null && Il2Cpp.Localize.HasKey(lootDescriptionKey);
        var lootResolvedDisplayName = lootDisplayHasKey ? Il2Cpp.Localize.Get(lootNameKey, lootName) : lootName;
        var lootResolvedDescription = lootDescriptionHasKey ? Il2Cpp.Localize.Get(lootDescriptionKey, lootDescription) : lootDescription;
        var lootIcon = lootTable.entryIcon;
        object lootIconMetadata;
        if (lootIcon == null)
        {
            lootIconMetadata = new { available = false, reason = "no authored Sprite reference" };
        }
        else
        {
            var lootRect = lootIcon.rect;
            var lootTexture = lootIcon.texture;
            lootIconMetadata = new { available = true, name = lootIcon.name, rect = new { x = lootRect.x, y = lootRect.y, width = lootRect.width, height = lootRect.height }, textureName = lootTexture == null ? null : lootTexture.name };
        }

        var lootEntries = new System.Collections.Generic.List<object>();
        var lootEntriesAvailable = lootTable.lootItems != null;
        if (lootTable.lootItems != null)
        {
            for (var entryIndex = 0; entryIndex < lootTable.lootItems.Count; entryIndex++)
            {
                var entry = lootTable.lootItems[entryIndex];
                if (entry == null) { lootEntries.Add(new { sourceIndex = entryIndex, unavailable = "null LOOT_ITEMS record" }); continue; }
                lootEntries.Add(new { sourceIndex = entryIndex, itemId = entry.itemID, min = entry.min, max = entry.max, dropRate = entry.dropRate });
            }
        }
        System.Collections.Generic.List<int> worldLootStats = null;
        if (lootTable.WorldLootStats != null)
        {
            worldLootStats = new System.Collections.Generic.List<int>();
            foreach (var statId in lootTable.WorldLootStats) worldLootStats.Add(statId);
        }

        canonicalLootTables.Add(new
        {
            sourceKey = lootTablePair.Key,
            nativeId = lootTable.ID,
            name = lootResolvedDisplayName,
            internalName = lootInternalName,
            description = lootResolvedDescription,
            localization = new { apiAvailable = localizationApiAvailable, language = localizationLanguage, displayNameKey = lootNameKey, displayName = lootResolvedDisplayName, displayNameResolved = lootDisplayHasKey, descriptionKey = lootDescriptionKey, description = lootResolvedDescription, descriptionResolved = lootDescriptionHasKey, authoredInternalName = lootTable._name, authoredFileName = lootTable._fileName, entryName = lootTable.entryName, entryDisplayName = lootTable.entryDisplayName, entryFileName = lootTable.entryFileName, entryDescription = lootTable.entryDescription },
            icon = lootIconMetadata,
            gameplay = new
            {
                entriesAvailable = lootEntriesAvailable,
                entries = lootEntries,
                limitDroppedItems = lootTable.LimitDroppedItems,
                maxDroppedItems = lootTable.maxDroppedItems,
                hasMinimumDrops = lootTable.HasMinimumDrops,
                minDroppedItems = lootTable.minDroppedItems,
                levelBandGear = lootTable.LevelBandGear,
                includeWorldLoot = lootTable.IncludeWorldLoot,
                worldLootShare = lootTable.WorldLootShare,
                bonusDropChance = lootTable.BonusDropChance,
                worldLootStats = worldLootStats,
                worldLootArmorType = lootTable.WorldLootArmorType == null ? (object)new { available = false } : new { available = true, nativeId = lootTable.WorldLootArmorType.ID, name = lootTable.WorldLootArmorType.entryDisplayName ?? lootTable.WorldLootArmorType.entryName },
                requirementsAvailable = lootTable.Requirements != null,
                requirementsGroupCount = lootTable.Requirements == null ? -1 : lootTable.Requirements.Count,
                useRequirementsTemplate = lootTable.UseRequirementsTemplate,
                requirementsTemplateId = lootTable.RequirementsTemplate == null ? (int?)null : (int?)lootTable.RequirementsTemplate.ID,
                probabilitySemantics = "dropRate is preserved as authored. Effective drop probability is not inferred."
            }
        });
    }
}

if (scenes != null)
{
    foreach (var scenePair in scenes)
    {
        var scene = scenePair.Value;
        if (scene == null)
        {
            canonicalScenes.Add(new { sourceKey = scenePair.Key, nativeId = (int?)null, name = (string)null, internalName = (string)null, description = (string)null, localization = (object)null, icon = new { available = false, reason = "null database record" }, gameplay = (object)null, unavailable = "Database returned a null RPGGameScene record." });
            continue;
        }

        var sceneName = scene.entryDisplayName;
        var sceneInternalName = scene.entryName;
        var sceneDescription = scene.entryDescription;
        var sceneNameKey = "gamescene." + scene.ID + ".name";
        var sceneDescriptionKey = "gamescene." + scene.ID + ".desc";
        var sceneDisplayHasKey = localizationApiAvailable && sceneNameKey != null && Il2Cpp.Localize.HasKey(sceneNameKey);
        var sceneDescriptionHasKey = localizationApiAvailable && sceneDescriptionKey != null && Il2Cpp.Localize.HasKey(sceneDescriptionKey);
        var sceneResolvedDisplayName = sceneDisplayHasKey ? Il2Cpp.Localize.Get(sceneNameKey, sceneName) : sceneName;
        var sceneResolvedDescription = sceneDescriptionHasKey ? Il2Cpp.Localize.Get(sceneDescriptionKey, sceneDescription) : sceneDescription;
        var sceneIcon = scene.entryIcon;
        object sceneIconMetadata;
        if (sceneIcon == null)
        {
            sceneIconMetadata = new { available = false, reason = "no authored Sprite reference" };
        }
        else
        {
            var sceneRect = sceneIcon.rect;
            var sceneTexture = sceneIcon.texture;
            sceneIconMetadata = new { available = true, name = sceneIcon.name, rect = new { x = sceneRect.x, y = sceneRect.y, width = sceneRect.width, height = sceneRect.height }, textureName = sceneTexture == null ? null : sceneTexture.name };
        }

        var sceneBosses = new System.Collections.Generic.List<object>();
        var sceneBossesAvailable = scene.adventureGuideBosses != null;
        if (scene.adventureGuideBosses != null)
        {
            for (var bossIndex = 0; bossIndex < scene.adventureGuideBosses.Count; bossIndex++)
            {
                var boss = scene.adventureGuideBosses[bossIndex];
                if (boss == null) { sceneBosses.Add(new { sourceIndex = bossIndex, unavailable = "null ADVENTURE_GUIDE_BOSS record" }); continue; }
                sceneBosses.Add(new { sourceIndex = bossIndex, npcId = boss.npcID });
            }
        }

        var sceneRegions = new System.Collections.Generic.List<object>();
        var sceneRegionsAvailable = scene.regions != null;
        if (scene.regions != null)
        {
            for (var regionIndex = 0; regionIndex < scene.regions.Count; regionIndex++)
            {
                var region = scene.regions[regionIndex];
                if (region == null) { sceneRegions.Add(new { sourceIndex = regionIndex, unavailable = "null REGION_DATA record" }); continue; }
                sceneRegions.Add(new { sourceIndex = regionIndex, regionName = region.regionName, showInEditor = region.showInEditor, fogEnabled = region.fogEnabled, lightEnabled = region.lightEnabled, combatEnabled = region.combatEnabled, inCombat = region.inCombat, welcomeMessageText = region.welcomeMessageText, welcomeMessageDuration = region.welcomeMessageDuration });
            }
        }

        var sceneBounds = scene.mapBounds;
        canonicalScenes.Add(new
        {
            sourceKey = scenePair.Key,
            nativeId = scene.ID,
            name = sceneResolvedDisplayName,
            internalName = sceneInternalName,
            description = sceneResolvedDescription,
            localization = new { apiAvailable = localizationApiAvailable, language = localizationLanguage, displayNameKey = sceneNameKey, displayName = sceneResolvedDisplayName, displayNameResolved = sceneDisplayHasKey, descriptionKey = sceneDescriptionKey, description = sceneResolvedDescription, descriptionResolved = sceneDescriptionHasKey, authoredInternalName = scene._name, authoredFileName = scene._fileName, authoredDisplayName = scene.displayName, entryName = scene.entryName, entryDisplayName = scene.entryDisplayName, entryFileName = scene.entryFileName, entryDescription = scene.entryDescription, loadingBackgroundKey = scene.loadingBGKey, minimapImageKey = scene.minimapImageKey, adventureGuideDescription = scene.adventureGuideDescription, adventureGuideImageKey = scene.adventureGuideImageKey },
            icon = sceneIconMetadata,
            gameplay = new
            {
                mapBounds = new { center = new { x = sceneBounds.center.x, y = sceneBounds.center.y, z = sceneBounds.center.z }, size = new { x = sceneBounds.size.x, y = sceneBounds.size.y, z = sceneBounds.size.z }, min = new { x = sceneBounds.min.x, y = sceneBounds.min.y, z = sceneBounds.min.z }, max = new { x = sceneBounds.max.x, y = sceneBounds.max.y, z = sceneBounds.max.z } },
                mapSize = new { x = scene.mapSize.x, y = scene.mapSize.y },
                startPositionId = scene.startPositionID,
                isProceduralScene = scene.isProceduralScene,
                spawnPointName = scene.SpawnPointName,
                alwaysSpawnAtPoint = scene.AlwaysSpawnAtPoint,
                includedInAdventureGuide = scene.includedInAdventureGuide,
                dungeonLevelMin = scene.DungeonLevelMin,
                dungeonLevelMax = scene.DungeonLevelMax,
                zoneScalingMinLevel = scene.ZoneScalingMinLevel,
                zoneScalingMaxLevel = scene.ZoneScalingMaxLevel,
                defaultRegionAvailable = scene.DefaultRegion != null,
                defaultRegionName = scene.DefaultRegion == null ? null : scene.DefaultRegion.name,
                adventureGuideBossesAvailable = sceneBossesAvailable,
                adventureGuideBosses = sceneBosses,
                regionsAvailable = sceneRegionsAvailable,
                regions = sceneRegions
            }
        });
    }
}

if (resources != null)
{
    foreach (var resourcePair in resources)
    {
        var resource = resourcePair.Value;
        if (resource == null)
        {
            canonicalResources.Add(new { sourceKey = resourcePair.Key, nativeId = (int?)null, name = (string)null, internalName = (string)null, description = (string)null, localization = (object)null, icon = new { available = false, reason = "null database record" }, gameplay = (object)null, unavailable = "Database returned a null RPGResourceNode record." });
            continue;
        }

        var resourceName = resource.entryDisplayName;
        var resourceInternalName = resource.entryName;
        var resourceDescription = resource.entryDescription;
        var resourceNameKey = (string)null;
        var resourceDescriptionKey = (string)null;
        var resourceDisplayHasKey = localizationApiAvailable && resourceNameKey != null && Il2Cpp.Localize.HasKey(resourceNameKey);
        var resourceDescriptionHasKey = localizationApiAvailable && resourceDescriptionKey != null && Il2Cpp.Localize.HasKey(resourceDescriptionKey);
        var resourceResolvedDisplayName = resourceDisplayHasKey ? Il2Cpp.Localize.Get(resourceNameKey, resourceName) : resourceName;
        var resourceResolvedDescription = resourceDescriptionHasKey ? Il2Cpp.Localize.Get(resourceDescriptionKey, resourceDescription) : resourceDescription;
        var resourceIcon = resource.entryIcon;
        object resourceIconMetadata;
        if (resourceIcon == null)
        {
            resourceIconMetadata = new { available = false, reason = "no authored Sprite reference" };
        }
        else
        {
            var resourceRect = resourceIcon.rect;
            var resourceTexture = resourceIcon.texture;
            resourceIconMetadata = new { available = true, name = resourceIcon.name, rect = new { x = resourceRect.x, y = resourceRect.y, width = resourceRect.width, height = resourceRect.height }, textureName = resourceTexture == null ? null : resourceTexture.name };
        }

        var resourceRanks = new System.Collections.Generic.List<object>();
        var resourceRanksAvailable = resource.ranks != null;
        if (resource.ranks != null)
        {
            for (var rankIndex = 0; rankIndex < resource.ranks.Count; rankIndex++)
            {
                var rank = resource.ranks[rankIndex];
                if (rank == null) { resourceRanks.Add(new { sourceIndex = rankIndex, unavailable = "null RPGResourceNodeRankData record" }); continue; }
                resourceRanks.Add(new { sourceIndex = rankIndex, showedInEditor = rank.ShowedInEditor, unlockCost = rank.unlockCost, lootTableId = rank.lootTableID, skillLevelRequired = rank.skillLevelRequired, experience = rank.Experience, distanceMax = rank.distanceMax, gatherTime = rank.gatherTime, respawnTime = rank.respawnTime });
            }
        }

        canonicalResources.Add(new
        {
            sourceKey = resourcePair.Key,
            nativeId = resource.ID,
            name = resourceResolvedDisplayName,
            internalName = resourceInternalName,
            description = resourceResolvedDescription,
            localization = new { apiAvailable = localizationApiAvailable, language = localizationLanguage, displayNameKey = resourceNameKey, displayName = resourceResolvedDisplayName, displayNameResolved = resourceDisplayHasKey, descriptionKey = resourceDescriptionKey, description = resourceResolvedDescription, descriptionResolved = resourceDescriptionHasKey, authoredInternalName = resource._name, authoredFileName = resource._fileName, authoredDisplayName = resource.displayName, entryName = resource.entryName, entryDisplayName = resource.entryDisplayName, entryFileName = resource.entryFileName, entryDescription = resource.entryDescription },
            icon = resourceIconMetadata,
            gameplay = new
            {
                learnedByDefault = resource.learnedByDefault,
                skillRequiredId = resource.skillRequiredID,
                ranksAvailable = resourceRanksAvailable,
                ranks = resourceRanks
            }
        });
    }
}

if (stats != null)
{
    foreach (var statPair in stats)
    {
        var stat = statPair.Value;
        if (stat == null) continue;
        var statName = stat.entryDisplayName;
        var statDescription = stat.entryDescription;
        var statNameKey = "stat." + stat.ID + ".name";
        var statDescriptionKey = "stat." + stat.ID + ".desc";
        var statNameResolved = localizationApiAvailable && Il2Cpp.Localize.HasKey(statNameKey);
        var statDescriptionResolved = localizationApiAvailable && Il2Cpp.Localize.HasKey(statDescriptionKey);
        var statDisplayName = statNameResolved ? Il2Cpp.Localize.Get(statNameKey, statName) : statName;
        var statDisplayDescription = statDescriptionResolved ? Il2Cpp.Localize.Get(statDescriptionKey, statDescription) : statDescription;
        var statIcon = stat.entryIcon;
        object statIconMetadata;
        if (statIcon == null)
        {
            statIconMetadata = new { available = false, reason = "no authored Sprite reference" };
        }
        else
        {
            var statRect = statIcon.rect;
            var statTexture = statIcon.texture;
            statIconMetadata = new { available = true, name = statIcon.name, rect = new { x = statRect.x, y = statRect.y, width = statRect.width, height = statRect.height }, textureName = statTexture == null ? null : statTexture.name };
        }
        canonicalStats.Add(new
        {
            sourceKey = statPair.Key,
            nativeId = stat.ID,
            name = statDisplayName,
            internalName = stat.entryName,
            description = statDisplayDescription,
            localization = new { apiAvailable = localizationApiAvailable, language = localizationLanguage, displayNameKey = statNameKey, displayName = statDisplayName, displayNameResolved = statNameResolved, descriptionKey = statDescriptionKey, description = statDisplayDescription, descriptionResolved = statDescriptionResolved, authoredInternalName = stat._name, authoredFileName = stat._fileName, authoredDisplayName = stat.displayName, entryName = stat.entryName, entryDisplayName = stat.entryDisplayName, entryFileName = stat.entryFileName, entryDescription = stat.entryDescription },
            icon = statIconMetadata,
            gameplay = new { isPercentStat = stat.isPercentStat, isVitalityStat = stat.isVitalityStat, baseValue = stat.baseValue, procCooldown = stat.ProcCooldown }
        });
    }
}

var nullRegionCount = 0;
var regionKeys = IndexSourceKeys(regions);
if (regions != null) foreach (var pair in regions)
{
    var region = pair.Value;
    if (region == null) { nullRegionCount++; continue; }
    var parent = region.parentMajorRegion;
    var parentKey = GetSourceKey(parent, regionKeys);
    var sourceFieldPath = KeyFieldPath("RegionTemplates", pair.Key);
    canonicalRegions.Add(new
    {
        sourceKey = pair.Key, nativeId = region.ID >= 0 ? (int?)region.ID : null,
        name = region.entryDisplayName ?? region.entryName, internalName = region.entryName, description = region.entryDescription,
        localization = new { language = localizationLanguage, entryName = region.entryName, entryDisplayName = region.entryDisplayName, entryFileName = region.entryFileName },
        icon = new { available = region.entryIcon != null, name = region.entryIcon == null ? null : region.entryIcon.name },
        sourceFieldPath = sourceFieldPath,
        gameplay = new
        {
            regionType = new { value = (int)region.regionType, name = region.regionType.ToString() },
            parentMajorRegion = parent == null ? null : parentKey != null ? (object)new { sourceKey = parentKey } :
                new { unavailable = "Region template object has no unique dictionary key.", sourceFieldPath = sourceFieldPath + ".parentMajorRegion" },
            levelRangeMin = region.LevelRangeMin, levelRangeMax = region.LevelRangeMax,
            includedInAdventureGuide = region.includedInAdventureGuide, adventureGuideDescription = region.adventureGuideDescription
        }
    });
}

if (properties != null)
{
    foreach (var propertyPair in properties)
    {
        var property = propertyPair.Value;
        if (property == null) continue;
        var propertyName = property.entryDisplayName ?? property.entryName;
        var propertyImage = property.propertyImage;
        object propertyIconMetadata;
        if (propertyImage == null) propertyIconMetadata = new { available = false, reason = "no authored Sprite reference" };
        else { var rect = propertyImage.rect; var texture = propertyImage.texture; propertyIconMetadata = new { available = true, name = propertyImage.name, rect = new { x = rect.x, y = rect.y, width = rect.width, height = rect.height }, textureName = texture == null ? null : texture.name }; }
        canonicalProperties.Add(new { sourceKey = propertyPair.Key, nativeId = property.ID, name = propertyName, internalName = property.entryName, description = property.entryDescription, localization = new { displayName = propertyName, description = property.entryDescription }, icon = propertyIconMetadata, gameplay = new { income = property.incomeAmount } });
    }
}

// RPGWorldPosition records: RPGGameScene.startPositionID selects one as the arrival point of
// the first entry into a scene (RPGBuilderEssentials.InitializeGameState); later entries land
// where the player last left the scene.
if (worldPositions != null)
{
    foreach (var positionPair in worldPositions)
    {
        var worldPosition = positionPair.Value;
        if (worldPosition == null)
        {
            canonicalWorldPositions.Add(new { sourceKey = positionPair.Key, nativeId = (int?)null, name = (string)null, internalName = (string)null, position = (object)null, useRotation = false, rotation = (object)null, unavailable = "Database returned a null RPGWorldPosition record." });
            continue;
        }
        canonicalWorldPositions.Add(new
        {
            sourceKey = positionPair.Key,
            nativeId = worldPosition.ID,
            name = worldPosition.displayName ?? worldPosition.entryDisplayName ?? worldPosition.entryName,
            internalName = worldPosition.entryName,
            position = new { x = worldPosition.position.x, y = worldPosition.position.y, z = worldPosition.position.z },
            useRotation = worldPosition.useRotation,
            rotation = new { x = worldPosition.rotation.x, y = worldPosition.rotation.y, z = worldPosition.rotation.z }
        });
    }
}

var canonicalOwnerActions = new System.Collections.Generic.List<object>();
void addCanonicalOwnerActions(string ownerKind, string ownerId, string ownerPath, Il2CppSystem.Collections.Generic.List<Il2Cpp.GameActionsData.GameAction> inlineActions, Il2CppBLINK.RPGBuilder.Templates.GameActionsTemplate template)
{
    var selected = template == null ? inlineActions : template.GameActions;
    if (selected == null || selected.Count == 0) return;
    canonicalOwnerActions.Add(new
    {
        ownerKind, ownerId, ownerPath,
        template = template == null ? null : (object)new { nativeId = template.ID, internalName = template.entryName, fileName = template.entryFileName },
        actions = canonicalProjectGameActions(selected)
    });
}
if (databaseAvailable)
{
    foreach (var pair in database.GetEffects())
    {
        var effect = pair.Value;
        var effectPath = "GameDatabase.GetEffects()[" + pair.Key + "]";
        var inviteReferenced = npcInviteEffectIds.Remove(pair.Key);
        if (effect != null && effect.ID != pair.Key) inviteReferenced = npcInviteEffectIds.Remove(effect.ID) || inviteReferenced;
        if (effect == null)
        {
            if (inviteReferenced) canonicalPetEffects.Add(new { nativeId = pair.Key, sourceFieldPath = effectPath, unavailable = "Invite effect record is null." });
            continue;
        }
        if ((int)effect.effectType == 14 || inviteReferenced)
        {
            object firstRank;
            if (effect.ranks == null || effect.ranks.Count == 0 || effect.ranks[0] == null)
                firstRank = new { unavailable = "First effect rank is unavailable.", sourceFieldPath = effectPath + ".ranks[0]" };
            else
            {
                var rank = effect.ranks[0];
                firstRank = new { petNpcId = rank.petNPCDataID, petDuration = rank.petDuration, petSpawnCount = rank.petSPawnCount, sourceFieldPath = effectPath + ".ranks[0]",
                    sourceFieldPaths = new { petNpcId = effectPath + ".ranks[0].petNPCDataID", petDuration = effectPath + ".ranks[0].petDuration", petSpawnCount = effectPath + ".ranks[0].petSPawnCount" } };
            }
            canonicalPetEffects.Add(new { nativeId = effect.ID, sourceFieldPath = effectPath, effectType = new { value = (int)effect.effectType, name = effect.effectType.ToString(), sourceFieldPath = effectPath + ".effectType" },
                duration = effect.duration, endless = effect.endless, firstRank,
                sourceFieldPaths = new { duration = effectPath + ".duration", endless = effectPath + ".endless" } });
        }
        if (effect.ranks == null) continue;
        for (var rank = 0; rank < effect.ranks.Count; rank++)
        {
            var data = effect.ranks[rank];
            if (data != null) addCanonicalOwnerActions("effects", effect.ID.ToString(), "effects/" + effect.ID + "/ranks/" + rank, data.GameActions, data.UseGameActionsTemplate ? data.GameActionsTemplate : null);
        }
    }
    foreach (var effectId in npcInviteEffectIds)
    {
        canonicalPetEffects.Add(new { nativeId = effectId, sourceFieldPath = "GameDatabase.GetEffects()[" + effectId + "]", unavailable = "NPC invite effect ID is missing from the effects database." });
    }
    foreach (var pair in database.GetAbilities())
    {
        var ability = pair.Value;
        if (ability == null || ability.ranks == null) continue;
        for (var rank = 0; rank < ability.ranks.Count; rank++)
        {
            var data = ability.ranks[rank];
            if (data == null || data.Actions == null) continue;
            for (var index = 0; index < data.Actions.Count; index++)
            {
                var entry = data.Actions[index];
                if (entry != null && entry.GameActionsTemplate != null) addCanonicalOwnerActions("abilities", ability.ID.ToString(), "abilities/" + ability.ID + "/ranks/" + rank + "/actions/" + index, null, entry.GameActionsTemplate);
            }
        }
    }
    foreach (var pair in database.GetStats())
    {
        var stat = pair.Value;
        if (stat == null || stat.vitalityActions == null) continue;
        for (var index = 0; index < stat.vitalityActions.Count; index++)
        {
            var entry = stat.vitalityActions[index];
            if (entry != null && entry.GameActionsTemplate != null) addCanonicalOwnerActions("stats", stat.ID.ToString(), "stats/" + stat.ID + "/vitalityActions/" + index, null, entry.GameActionsTemplate);
        }
    }
    foreach (var pair in database.GetNPCs())
    {
        var npc = pair.Value;
        if (npc == null) continue;
        if (npc.stats != null) for (var statIndex = 0; statIndex < npc.stats.Count; statIndex++)
        {
            var stat = npc.stats[statIndex];
            if (stat == null || stat.vitalityActions == null) continue;
            for (var index = 0; index < stat.vitalityActions.Count; index++)
            {
                var entry = stat.vitalityActions[index];
                if (entry != null && entry.GameActionsTemplate != null) addCanonicalOwnerActions("npcs", npc.ID.ToString(), "npcs/" + npc.ID + "/stats/" + statIndex + "/vitalityActions/" + index, null, entry.GameActionsTemplate);
            }
        }
        if (npc.Phases != null) for (var phaseIndex = 0; phaseIndex < npc.Phases.Count; phaseIndex++)
        {
            var phase = npc.Phases[phaseIndex];
            var phaseActions = phase == null || phase.PhaseTemplate == null ? null : phase.PhaseTemplate.ActionsTemplate;
            if (phaseActions == null || phaseActions.PhaseActions == null) continue;
            for (var index = 0; index < phaseActions.PhaseActions.Count; index++)
            {
                var entry = phaseActions.PhaseActions[index];
                if (entry != null && entry.GameActionsTemplate != null) addCanonicalOwnerActions("npcPhases", npc.ID.ToString(), "npcs/" + npc.ID + "/phases/" + phaseIndex + "/actions/" + index, null, entry.GameActionsTemplate);
            }
        }
    }
    foreach (var pair in database.GetSpecies())
    {
        var species = pair.Value;
        if (species == null || species.stats == null) continue;
        for (var statIndex = 0; statIndex < species.stats.Count; statIndex++)
        {
            var stat = species.stats[statIndex];
            if (stat == null || stat.vitalityActions == null) continue;
            for (var index = 0; index < stat.vitalityActions.Count; index++)
            {
                var entry = stat.vitalityActions[index];
                if (entry != null && entry.GameActionsTemplate != null) addCanonicalOwnerActions("species", species.ID.ToString(), "species/" + species.ID + "/stats/" + statIndex + "/vitalityActions/" + index, null, entry.GameActionsTemplate);
            }
        }
    }
    foreach (var pair in database.GetRegionTemplates())
    {
        var region = pair.Value;
        if (region == null) continue;
        if (region.EnterGameActionsTemplate != null) addCanonicalOwnerActions("regions", pair.Key, "regions/" + pair.Key + "/enter", null, region.EnterGameActionsTemplate);
        if (region.ExitGameActionsTemplate != null) addCanonicalOwnerActions("regions", pair.Key, "regions/" + pair.Key + "/exit", null, region.ExitGameActionsTemplate);
    }
    foreach (var pair in database.GetDialogues())
    {
        var dialogue = pair.Value;
        if (dialogue == null || dialogue.dialogueGraph == null || dialogue.dialogueGraph.nodes == null) continue;
        for (var index = 0; index < dialogue.dialogueGraph.nodes.Count; index++)
        {
            var node = dialogue.dialogueGraph.nodes[index] == null ? null : dialogue.dialogueGraph.nodes[index].TryCast<Il2Cpp.RPGDialogueTextNode>();
            if (node != null && node.GameActionsTemplate != null) addCanonicalOwnerActions("dialogues", dialogue.ID.ToString(), "dialogues/" + dialogue.ID + "/nodes/" + index, null, node.GameActionsTemplate);
        }
    }
    var loadedTemplates = UnityEngine.Resources.FindObjectsOfTypeAll(Il2CppInterop.Runtime.Il2CppType.Of<Il2CppBLINK.RPGBuilder.Templates.GameActionsTemplate>());
    foreach (var candidate in loadedTemplates)
    {
        var template = candidate == null ? null : candidate.TryCast<Il2CppBLINK.RPGBuilder.Templates.GameActionsTemplate>();
        if (template != null) addCanonicalOwnerActions("templates", template.entryName, "templates/" + template.entryName, template.GameActions, null);
    }
}

return new
{
    schemaVersion = "compendium.canonical.v8",
    databaseAvailable = databaseAvailable,
    databaseError = databaseError,
    localization = new
    {
        apiAvailable = localizationApiAvailable,
        language = localizationLanguage,
        loadedEntryCount = localizationLoadedEntryCount,
        error = localizationError,
        note = localizationApiAvailable ? "Resolved values use Il2Cpp.Localize.Get(key, fallback); authored keys remain in each record." : "The concrete localization API was unavailable; raw authored values remain unresolved."
    },
    sourceTotals = new
    {
        items = sourceItemTotal,
        npcs = sourceNpcTotal,
        quests = sourceQuestTotal,
        lootTables = sourceLootTableTotal,
        scenes = sourceSceneTotal,
        resources = sourceResourceTotal,
        stats = sourceStatTotal,
        regions = sourceRegionTotal,
        properties = sourcePropertyTotal,
        worldPositions = sourceWorldPositionTotal
    },
    exportedTotals = new
    {
        items = canonicalItems.Count,
        npcs = canonicalNpcs.Count,
        quests = canonicalQuests.Count,
        lootTables = canonicalLootTables.Count,
        scenes = canonicalScenes.Count,
        resources = canonicalResources.Count,
        stats = canonicalStats.Count,
        regions = canonicalRegions.Count,
        properties = canonicalProperties.Count,
        worldPositions = canonicalWorldPositions.Count
    },
    guideCoverage = new { regionsObserved = sourceRegionTotal, regionsExported = canonicalRegions.Count, regionsNull = nullRegionCount },
    items = canonicalItems,
    npcs = canonicalNpcs,
    quests = canonicalQuests,
    lootTables = canonicalLootTables,
    scenes = canonicalScenes,
    resources = canonicalResources,
    stats = canonicalStats,
    regions = canonicalRegions,
    properties = canonicalProperties,
    worldPositions = canonicalWorldPositions,
    ownerActions = canonicalOwnerActions,
    petEffects = canonicalPetEffects,
};
