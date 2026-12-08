## Context

The research and catalog comparison baseline is Afallon 0.16.7, Steam build `27015156`, catalog `3cb7d335ffd5d9c5b685353b33d86ddda333552acb5b6e041b31a1a20d3b11d7` (`artifacts/objects/sha256/6c/a77c8b8c51ac7916cba6a593b8697d3403a549f69d22351c128cbfc1596de3`). Stage against the selected follow-up publication `e26a3234` with catalog `14902c742ba26a83d76243b03fc26b08a14d4eb54509f8abed430ee1dc949ba1`. Preserve its three additional Combat rules when building a candidate.

The canonical target reports 83 observed templates and zero exported. `packages/scan/src/probes/collectors/canonical.csx:39-50,1143-1144,1351-1376` reads the dictionary and records the omission. The collector already uses dictionary keys as `ownerId` for region enter and exit actions (`1304-1309`), not as canonical identities. `packages/contracts/src/raw/database.ts:20-23,47-63,71-88` gives `regions` integer `sourceKey` and `nativeId`, and makes a specific exception for a reconciled zero export. Outside that exception the validator requires unique nonnegative native IDs equal to their source keys.

World region observations include inactive objects and project `nativeId`, `name`, `internalName`, and `fileName`, not the dictionary key (`packages/scan/src/probes/collectors/world-sources.csx:2457-2480`). Every non-null region template reference in the retained world-source scans has runtime ID `-1`. The artwork collector also uses runtime IDs for region icons and `adventureGuideImage` (`packages/scan/src/probes/collectors/artwork.csx:117,136-141` and `packages/contracts/src/raw/artwork.ts:9-18`). Keep both bindings in the string-keyed cutover.

The baseline catalog has 42 canonical scene entities, 182 spatial instances in `regions`, and 7,107 `placement_areas` rows. Scene `47` (Afallon) has 3,889 `placements` and 3,886 `placement_areas` rows. `packages/catalog/src/areas.ts:3-43` picks the smallest containing 2D geometry in a map space, sorting ties by name and region ID. It does not check region type or active state, so this is not game-selected zone evidence.

The 27015156 recovered `Templates/RegionTemplate.cs:5-14,47-51` declares `regionType`, `parentMajorRegion`, `LevelRangeMin`, `LevelRangeMax`, `includedInAdventureGuide`, `adventureGuideImage`, and `adventureGuideDescription`. `Managers/GameDatabase.cs:415` declares a string-keyed `GetRegionTemplates()` dictionary. `Managers/RegionManager.cs:193-201` declares `Outranks` and `Resolve`. The tooltip suggests smaller major regions win overlaps, but declarations do not establish which instances are active, how containment and ties work, or which observed templates are major. Verify selection on the matching `research/ghidra/27015156/Mechanics27015156.gpr` and in the owned runtime research session.

`packages/publication/src/documents/places.ts:208-253` projects scene-based content, with an exact area-label match for a descriptive unmapped zone. Public `placeWithoutMap` lists only published place documents whose `space` is null (`packages/publication/src/coverage.ts:13-20,32-37`). NPC location rows use plain labels and separate map spot links (`apps/site/src/lib/detail/sections/LocationsSection.svelte:71-83`). The shared `apps/site/src/lib/LocationLinks.svelte:7-18` component also links spots to the map, not to zone tabs. The site already has the `/map/` route, `TabSet.svelte` with `tab` URL state, and floating section navigation through `Sections.svelte`.

## Goals / Non-Goals

**Goals:**
- Keep source identity, region type, ownership, lore, geometry, artwork, and placement attribution aligned across scan, catalog, and publication.
- Show one Afallon tab per published major zone and retain every eligible scene and region record.
- Make area links select the correct zone without losing the specific area or map spot.

**Non-Goals:**
- Redesign dungeon, interior, or other place-kind pages.
- Add map layers, map routes, or a second tab component.
- Assign unknown records to a nearby zone or assert a game rule from a tooltip alone.

## Decisions

### Identify region templates by dictionary key

Use the key returned by `GetRegionTemplates()` as the template's source identity. Store it as a string and derive a reversible, escaped `regions:` entity key. Keep numeric identities for other kinds. Make the region native ID nullable rather than substituting an ordinal or a hash. Reconcile source counts and unique keys at admission. Resolve each instance's `RegionTemplate` and each non-null major parent against the same dictionary by game object identity. Use the same key for the canonical record, owner actions, spatial instance, and region artwork. Report a missing or ambiguous key rather than falling back to the display name or runtime ID.

The baseline `canonical_entities` table uses integer `native_id` and `source_key`, a primary key on build, kind and native ID, and an entity-key check derived from the native ID. Replace that assumption for regions without changing existing numeric identities. Update typed queries and artwork bindings at the same time. There is no published `regions:-1` alias to preserve.

### Capture types before assigning zones

Project the captured region type, parent key, guide level range, inclusion, lore, and artwork. Scene ownership describes where an instance occurs and does not imply a template's major parent. Publish an eligible region without mapped geometry with a missing-location label.

Prepare the declaration and native target review before a runtime session. During the shared owned 27015156 session, enumerate dictionary keys and types, parents, instance bindings, and active states. Record overlapping and boundary positions with their selected major and minor keys. Collect the changed canonical, artwork, and affected spatial targets using the owned scan workflow. Reuse unchanged captures and admissible scan evidence. Follow the [native-analysis procedure](../../../.agent/skills/native-analysis/SKILL.md) for exact address, unwind, binary hash, assembly, and diagnostic checks. Verify `RegionManager.Resolve`, `Outranks`, and the `Region` methods that supply containment and active instances. Do not assign game-selected zones before the captured template inventory and the full selection rule agree with runtime samples.

### Keep zone assignment separate from the area label

Join each mapped Afallon placement to region instances through captured keys, then apply the verified game rule. Record the selected major template and its evidence. Keep the more specific area label separate. Verify which minor regions may apply, how parent ownership affects eligibility, and how the game handles active state, height, ties, and fallback before using them. Preserve the map spot and report an unknown zone when no selection is verified. Do not use display names or the existing `placement_areas` row as the major-zone join.

The default map remains the game-provided map. Region polygons connect observed instances and map spots without changing the map layers. A repeated instance of one template does not create a second place page. Group zone content by distinct published placement IDs so an overlapping instance cannot attribute a spot to two zones. A quest can still have different locations in different zones. Keep existing scene-based relations for non-Afallon places.

### Publish one source of zone content

Project each eligible region template as a distinct place reference and document. The facts come from the template. Derive zone content from assigned placements and put captured minor areas under their verified owners. Use the existing `TabSet.svelte` and `Sections.svelte` for the Afallon zones, with published slugs as the `tab` values. Keep the standard layout for other places and preserve the existing overworld Places to Enter section.

Give NPC and quest locations structured zone references alongside their specific area labels and map spots. Group locations by resolved zone and area identities, not display text. A zone link opens `/places/afallon/?tab=<zone-slug>`. Keep the separate spot link on `/map/` and keep map spots available when the zone is unknown. Do not render dictionary keys or enum words as reader text.

### Keep eligible unmapped scenes discoverable

The catalog has 13 scenes with no catalog map space and no scene-owned placement. The accepted publication lists 32 places, with three in `placeWithoutMap`: Coalway Woods (`scenes:3`), Coalway Swamp (`scenes:9`), and Chillwind Heights (`scenes:11`). Their pages already have level ranges and lore, and display creatures and quests from matching Afallon area labels despite having no maps of their own. Keep those pages discoverable and their evidence-backed content visible. Do not label them as having no content. Distinguish the absence of a published map from the absence of published content in the list and page. Preserve reviewed exclusions and the withholding of unreleased seeds and dependents. Capturing a template or an instance does not make it public.

## Risks / Trade-offs

- Verify identity and coverage with duplicate display names, repeated instances, missing keys, and unresolved parents.
- A 2D map polygon can disagree with native containment or active-region state. Do not assign a zone from map geometry alone.
- Separate unrelated scan differences from region changes in the candidate catalog comparison.
- Keep each static document within the existing publication budget. Reference related documents rather than duplicating their facts.
- A map gap is not proof of missing content or of in-game unreachability.

## Migration Plan

Capture the required region evidence and complete the research gates before implementing attribution. Compare the candidate catalog with the reviewed 0.16.7 baseline. Stage its publication against the selected follow-up and verify graph links, parity, withholding, and the map and affected pages at 1440 px and 390 px. Use the [existing report and acceptance workflow](../../../.agent/skills/game-update/SKILL.md#7-accept-and-deploy) without deploying.
