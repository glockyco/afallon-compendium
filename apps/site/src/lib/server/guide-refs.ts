import type { EntityRef, PublicSearchEntry } from '@afallon/contracts/public';

// Only serialize the references used by this page. Missing entries stop the build
// instead of silently turning into text or links to a similarly named entity.
function lookup(entries: PublicSearchEntry[]) {
  return (kind: EntityRef['kind'], slug: string): EntityRef => {
    const entry = entries.find(row => row.ref.kind === kind && row.ref.slug === slug && row.document);
    if (!entry) throw new Error(`Missing guide reference: ${kind}/${slug}`);
    return entry.ref;
  };
}

export function startGuide(entries: PublicSearchEntry[]) {
  const ref = lookup(entries);
  return {
    darian: ref('npcs', 'darian'),
    webOfDanger: ref('quests', 'web-of-danger'),
    orbweaverHatchling: ref('npcs', 'orbweaver-hatchling'),
    scorchedSilk: ref('quests', 'scorched-silk'),
    wrathOfTheMatriarch: ref('quests', 'wrath-of-the-matriarch'),
    orbweaverMatriarch: ref('npcs', 'orbweaver-matriarch'),
    explosiveEscape: ref('quests', 'explosive-escape'),
    lysanderBlazeborn: ref('npcs', 'lysander-blazeborn'),
    aradiasCamp: ref('places', 'aradias-camp'),
    aradiaStormweaver: ref('npcs', 'aradia-stormweaver'),
    whispersOfTheMeadowSong: ref('quests', 'whispers-of-the-meadow-song'),
    coalwaySwamp: ref('places', 'coalway-swamp'),
    lilyMeadowsong: ref('npcs', 'lily-meadowsong'),
    lilysCabin: ref('places', 'lilys-cabin'),
    returnToTheArcaneWeaver: ref('quests', 'return-to-the-arcane-weaver'),
    teleportationRuneAradiasCamp: ref('items', 'teleportation-rune-aradias-camp'),
    darkWhispersInTheSwamp: ref('quests', 'dark-whispers-in-the-swamp'),
    nighthornSanctum: ref('places', 'nighthorn-sanctum'),
    chestKey: ref('items', 'chest-key'),
    livingSludge: ref('npcs', 'living-sludge'),
    thistlefoot: ref('npcs', 'thistlefoot'),
    cleansingTheSwamp: ref('quests', 'cleansing-the-swamp'),
    oakenvale: ref('places', 'oakenvale'),
    linenCloth: ref('items', 'linen-cloth'),
    boltOfLinen: ref('items', 'bolt-of-linen'),
    thorneAmbercask: ref('npcs', 'thorne-ambercask'),
    aFrostyBrew: ref('quests', 'a-frosty-brew'),
    frosthollowFarm: ref('places', 'frosthollow-farm'),
    frosthollowHops: ref('items', 'frosthollow-hops'),
    embercap: ref('items', 'embercap'),
    lakeThaldrin: ref('places', 'lake-thaldrin'),
    makeshiftAngler: ref('items', 'makeshift-angler'),
    fishBait: ref('items', 'fish-bait'),
    fenricDoryn: ref('npcs', 'fenric-doryn'),
    grimforgeIronshaper: ref('npcs', 'grimforge-ironshaper'),
    pickaxe: ref('items', 'pickaxe'),
    smallIronVein: ref('gatheringNodes', 'small-iron-vein'),
    ironOre: ref('items', 'iron-ore'),
    furnace: ref('craftingStations', 'furnace'),
    ironBar: ref('items', 'iron-bar'),
    smithing: ref('craftingStations', 'smithing'),
  };
}

export function questGuide(entries: PublicSearchEntry[], slug: string) {
  const ref = lookup(entries);
  switch (slug) {
    case 'explosive-escape':
      return {
        slug,
        lysanderBlazeborn: ref('npcs', 'lysander-blazeborn'),
        aradiasCamp: ref('places', 'aradias-camp'),
      } as const;
    case 'whispers-of-the-meadow-song':
      return {
        slug,
        aradiasCamp: ref('places', 'aradias-camp'),
        aradiaStormweaver: ref('npcs', 'aradia-stormweaver'),
        lilysCabin: ref('places', 'lilys-cabin'),
        lilyMeadowsong: ref('npcs', 'lily-meadowsong'),
        returnToTheArcaneWeaver: ref('quests', 'return-to-the-arcane-weaver'),
      } as const;
    case 'return-to-the-arcane-weaver':
      return {
        slug,
        lilyMeadowsong: ref('npcs', 'lily-meadowsong'),
        teleportationRuneAradiasCamp: ref('items', 'teleportation-rune-aradias-camp'),
        aradiaStormweaver: ref('npcs', 'aradia-stormweaver'),
        darkWhispersInTheSwamp: ref('quests', 'dark-whispers-in-the-swamp'),
      } as const;
    case 'a-frosty-brew':
      return {
        slug,
        frosthollowFarm: ref('places', 'frosthollow-farm'),
        frosthollowHops: ref('items', 'frosthollow-hops'),
        edda: ref('npcs', 'edda'),
        thorneAmbercask: ref('npcs', 'thorne-ambercask'),
        aBiteInTheBrew: ref('quests', 'a-bite-in-the-brew'),
      } as const;
    case 'a-bite-in-the-brew':
      return {
        slug,
        oakenvale: ref('places', 'oakenvale'),
        thorneAmbercask: ref('npcs', 'thorne-ambercask'),
        embercap: ref('items', 'embercap'),
      } as const;
    case 'a-taste-from-afar':
      return {
        slug,
        moondewPod: ref('items', 'moondew-pod'),
        edricWaylan: ref('npcs', 'edric-waylan'),
        edricWaylansCamp: ref('places', 'edric-waylans-camp'),
        thorneAmbercask: ref('npcs', 'thorne-ambercask'),
      } as const;
    case 'the-final-pour':
      return {
        slug,
        thorneAmbercask: ref('npcs', 'thorne-ambercask'),
      } as const;
    default:
      return undefined;
  }
}

export type QuestGuide = ReturnType<typeof questGuide>;
