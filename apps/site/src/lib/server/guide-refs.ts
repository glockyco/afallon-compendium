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

const quarry = ['web-of-danger', 'scorched-silk', 'wrath-of-the-matriarch', 'explosive-escape'] as const;

function quarryStep(ref: ReturnType<typeof lookup>, slug: typeof quarry[number]) {
  const common = { quest: ref('quests', slug), darian: ref('npcs', 'darian') };
  switch (slug) {
    case 'web-of-danger':
      return {
        ...common, slug, title: 'Help Darian clear a path',
        hatchling: ref('npcs', 'orbweaver-hatchling'),
      } as const;
    case 'scorched-silk':
      return { ...common, slug, title: 'Burn the nest' } as const;
    case 'wrath-of-the-matriarch':
      return {
        ...common, slug, title: 'Burn through the web and defeat the Matriarch',
        matriarch: ref('npcs', 'orbweaver-matriarch'),
      } as const;
    case 'explosive-escape':
      return {
        ...common, slug, title: 'Blast a way out and find Lysander',
        barrel: ref('items', 'explosive-barrel'),
        lysander: ref('npcs', 'lysander-blazeborn'),
        camp: ref('places', 'aradias-camp'),
      } as const;
  }
}

export type QuarryStepData = ReturnType<typeof quarryStep>;

export function startGuide(entries: PublicSearchEntry[]) {
  const ref = lookup(entries);
  return {
    quarry: quarry.map(slug => quarryStep(ref, slug)),
    darian: ref('npcs', 'darian'),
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
    skywarden: ref('npcs', 'skywarden'),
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
  const tutorial = quarry.find(id => id === slug);
  if (tutorial) return { quarry: quarryStep(ref, tutorial) };
  switch (slug) {
    case 'whispers-of-the-meadow-song':
      return {
        slug,
        coalwaySwamp: ref('places', 'coalway-swamp'),
        merchant: ref('npcs', 'toadstalker-merchant'),
        aradiasCamp: ref('places', 'aradias-camp'),
        aradiaStormweaver: ref('npcs', 'aradia-stormweaver'),
        oozeling: ref('npcs', 'small-fen-oozeling'),
        lilysCabin: ref('places', 'lilys-cabin'),
        lilyMeadowsong: ref('npcs', 'lily-meadowsong'),
        returnToTheArcaneWeaver: ref('quests', 'return-to-the-arcane-weaver'),
      } as const;
    case 'return-to-the-arcane-weaver':
      return {
        slug,
        merchant: ref('npcs', 'toadstalker-merchant'),
        lilyMeadowsong: ref('npcs', 'lily-meadowsong'),
        teleportationRuneAradiasCamp: ref('items', 'teleportation-rune-aradias-camp'),
        aradiaStormweaver: ref('npcs', 'aradia-stormweaver'),
        darkWhispersInTheSwamp: ref('quests', 'dark-whispers-in-the-swamp'),
      } as const;
    case 'a-frosty-brew':
      return {
        slug,
        coalwayWoods: ref('places', 'coalway-woods'),
        oakenvale: ref('places', 'oakenvale'),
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
        oakenvale: ref('places', 'oakenvale'),
        chillwindHeights: ref('places', 'chillwind-heights'),
        sylvanThickets: ref('places', 'sylvan-thickets'),
        moondewPod: ref('items', 'moondew-pod'),
        edricWaylan: ref('npcs', 'edric-waylan'),
        edricWaylansCamp: ref('places', 'edric-waylans-camp'),
        thorneAmbercask: ref('npcs', 'thorne-ambercask'),
      } as const;
    case 'secrets-behind-bars':
      return { slug, castleRuins: ref('places', 'castle-ruins-coalway-swamp'), skeletonKey: ref('items', 'skeleton-key') } as const;
    case 'descent-into-darkness':
      return { slug, previous: ref('quests', 'secrets-behind-bars'), lysander: ref('npcs', 'lysander-blazeborn'), castleDungeons: ref('places', 'castle-dungeons') } as const;
    case 'the-sealed-chambers':
      return { slug, castleDungeons: ref('places', 'castle-dungeons') } as const;
    case 'the-maw-revealed':
      return { slug, gorehide: ref('npcs', 'gorehide-the-maw') } as const;
    case 'up-up-and-away':
      return { slug, potion: ref('items', 'strong-potion-of-speed'), tibbick: ref('npcs', 'tibbick'), observatory: ref('places', 'wards-observatory'), caelum: ref('npcs', 'archmage-caelum-ward') } as const;
    case 'carvings-in-the-deep':
      return { slug, stalker: ref('npcs', 'mandrith-stalker'), rift: ref('places', 'the-chitin-rift'), darian: ref('npcs', 'darian') } as const;
    case 'the-final-pour':
      return {
        slug,
        oakenvale: ref('places', 'oakenvale'),
        thorneAmbercask: ref('npcs', 'thorne-ambercask'),
      } as const;
    default:
      return undefined;
  }
}

export type QuestGuide = ReturnType<typeof questGuide>;
