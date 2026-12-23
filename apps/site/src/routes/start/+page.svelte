<script lang="ts">
  import { base } from '$app/paths';
  import PageShell from '$lib/PageShell.svelte';
  import SeoHead from '$lib/SeoHead.svelte';
  import type { PageData } from './$types';
  import GuideImage from '$lib/detail/sections/GuideImage.svelte';
  import { camp as spots } from '$lib/camp';
  import { spotOnMap } from '$lib/map-links';
  import smith from '$lib/detail/sections/field/grimforge.webp';
  import vein from '$lib/detail/sections/field/campvein.webp';
  import furnace from '$lib/detail/sections/field/furnace.webp';
  import portal from './images/portal.webp';
  import camp from './images/camp.webp';
  export let data: PageData;
  type Step = { id: string; name: string; text: string; links: [string, string][]; pins?: [string, string][] } & (
    { image: string; alt: string } | { image?: never; alt?: never }
  );
  const tasks: Step[] = [
    {
      id: 'class',
      name: 'Choose a class',
      text: 'Open a class to see its starting gear and abilities. Check its weapon requirements before spending gold on a replacement.',
      links: [['Compare classes','classes/'],['Weapons','items/?itemType=WEAPON'],['Combat','mechanics/combat/']],
    },
    {
      id: 'cave',
      name: 'Leave the tutorial cave',
      text: 'Follow the introductory quests if this is your first character. To skip them, interact with the blue portal near the entrance and confirm "Skip intro quests?".',
      image: portal,
      alt: 'A glowing blue ring on the raised stone path in the tutorial cave.',
      links: [],
    },
    {
      id: 'quest',
      name: "Meet Aradia at the campfire",
      text: 'After skipping the introduction, look for the campfire among the tents. Speak to Aradia Stormweaver and accept Whispers of the Meadow Song. Head south through the swamp to find Lily by a cauldron outside her cabin. Watch for enemies on the way.',
      image: camp,
      alt: 'The fire between tents and tall glowing mushrooms at the camp in Coalway Swamp.',
      links: [['Find Aradia and Lily','quests/whispers-of-the-meadow-song/#directions'],["Aradia's Camp",'places/aradias-camp/']],
    },
    {
      id: 'return',
      name: 'Earn your pickaxe money',
      text: 'Complete the quest with Lily for 20 gold. Accept Return to the Arcane Weaver before leaving. Use the camp rune in your bag if you have it. Speak to Aradia again for 50 gold. Save 50 of the 70 gold for a pickaxe.',
      links: [['Return to the Arcane Weaver','quests/return-to-the-arcane-weaver/#directions'],['Camp rune','items/teleportation-rune-aradias-camp/']],
    },
    {
      id: 'craft',
      name: 'Buy a pickaxe from Grimforge',
      text: 'Find Grimforge Ironshaper beside the wagon south of the campfire. Choose "Let me see the weapons and armor." Then choose "General goods". Buy a pickaxe and keep it in your bag.',
      image: smith,
      alt: 'Grimforge stands beside the steps to a covered wagon, with the furnace to his left.',
      links: [['Pickaxe sources','items/pickaxe/']],
      pins: [['Show Grimforge on the map',spots.smith]],
    },
    {
      id: 'ore',
      name: 'Mine 3 Iron Ore',
      text: 'Head west from camp. Look for pale crystals at the foot of the rock face. Move close to a Small Iron Vein, interact (F by default) and choose "Take All". Each vein gives 1 or 2 Iron Ore. Check the second spot southwest of the first if the vein is gone or a different resource appears.',
      image: vein,
      alt: 'Silver crystals glowing against the foot of a large dark rock west of camp.',
      links: [['Other veins','gathering-nodes/small-iron-vein/']],
      pins: [['Pictured vein',spots.vein],['Second spot',spots.second]],
    },
    {
      id: 'bar',
      name: 'Smelt your first Iron Bar',
      text: 'Return to the wagon at camp. Look for the tall furnace next to the anvil. Open it, search for "iron bar", select Iron Bar and choose "Create". One bar costs 3 Iron Ore. If the recipe is hidden, uncheck "Have Materials".',
      image: furnace,
      alt: 'The fire glows through the arched opening of the furnace beside the anvil and wagon.',
      links: [['Iron Bar','items/iron-bar/'],['Plan a batch','plan/']],
      pins: [['Show the camp furnace',spots.furnace]],
    },
  ];
  const later = [
    {
      id: 'town',
      name: 'Once you reach Oakenvale',
      text: 'Find the statue beside the cooking fire in the square. The furnace is northwest of it, beside a green awning. Smelt your ore there. If you have 2 Linen Cloth instead, try making a Bolt of Linen at the tailoring station.',
      links: [['Oakenvale','places/oakenvale/'],['Smelt an Iron Bar','skills/metallurgy/#getting-started'],['Tailoring','skills/tailoring/#getting-started'],['Plan a batch','plan/']],
    },
    {
      id: 'brew',
      name: "Thorne's brewing quests",
      text: 'Start with A Frosty Brew in Oakenvale. The trip to Frosthollow Farm takes you into a level 15–30 area. Bring 80 gold for 10 hops. Turn them in before looking for Embercaps for the second quest.',
      links: [['A Frosty Brew','quests/a-frosty-brew/'],['Frosthollow Farm','places/frosthollow-farm/']],
    },
    {
      id: 'travel',
      name: 'Explore beyond town',
      text: 'Look for flight masters and check the available routes. At Lake Thaldrin, buy a rod and bait from Fenric Doryn and try the fishing holes.',
      links: [['Flights','mechanics/travel/#finding-flights'],['Fishing','skills/fishing/#getting-started'],['Map','map/']],
    },
    {
      id: 'party',
      name: 'Invite adventurers',
      text: 'Learn how to meet recruits and form a party before taking on a dungeon.',
      links: [['Invitations','mechanics/adventurers/#meeting-and-inviting'],['Dungeon parties','mechanics/adventurers/#dungeon-finder-parties'],['Places','places/']],
    },
    {
      id: 'level',
      name: 'Plan your next levels',
      text: 'Check when you earn talent points, then review the requirements for Heroic Tier.',
      links: [['Talent points','mechanics/character-progression/#talent-points'],['Heroic Tier','mechanics/heroic-tier/#entering']],
    },
  ];
</script>

<SeoHead title="Getting Started | Afallon Compendium" description="Follow two quests from Aradia's Camp, buy a pickaxe and smelt an Iron Bar in Coalway Swamp." />
<PageShell registry={data.registry} release={data.release} crumbs={[{ label: 'Compendium', href: base + '/' }, { label: 'Getting Started' }]}>
  <article class="reader-tool c-sections">
    <header class="c-stack">
      <h1>Getting started</h1>
      <p>If you skip the tutorial, these two quests will earn you enough gold to make your first Iron Bar at Aradia's Camp.</p>
      <div class="links"><a class="c-link" href="#quest">Aradia's Camp</a><a class="c-link" href="#town">Oakenvale</a><a class="c-link" href="#skills">Profession guides</a></div>
    </header>
    <section class="c-groups">
      <h2>From the cave to your first Iron Bar</h2>
      <ol class="c-steps c-groups" role="list">
      {#each tasks as task}
        <li class="c-stack" id={task.id}>
          <h3>{task.name}</h3>
          <p>{task.text}</p>
          {#if task.image}<GuideImage src={task.image} alt={task.alt} title={task.name} width={1600} height={900} />{/if}
          {#if task.links.length || task.pins}<div class="links">
            {#each task.pins ?? [] as [label, spot]}<a class="c-link" href={spotOnMap(spot)}>{label}</a>{/each}
            {#each task.links as link}<a class="c-link" href={base + '/' + link[1]}>{link[0]}</a>{/each}</div>{/if}
        </li>
      {/each}
      </ol>
    </section>
    <section class="c-groups">
      <h2>Further afield</h2>
      {#each later as goal}
        <div class="c-stack" id={goal.id}>
          <h3>{goal.name}</h3>
          <p>{goal.text}</p>
          <div class="links">{#each goal.links as link}<a class="c-link" href={base + '/' + link[1]}>{link[0]}</a>{/each}</div>
        </div>
      {/each}
    </section>
    <section class="c-stack" id="skills">
      <h2>Profession Guides</h2>
      <div class="links">{#each ['Fishing','Mining','Herbalism','Metallurgy','Smithing','Alchemy','Cooking','Tailoring'] as name}
        <a class="c-link" href={base + '/skills/' + name.toLowerCase() + '/#getting-started'}>{name}</a>
      {/each}</div>
    </section>
  </article>
</PageShell>
<style>
  .links { display: flex; flex-wrap: wrap; align-items: center; gap: var(--c-space-caption) 1.2rem; }
  .links a { padding-block: .2rem; }
  section { border-top: 1px solid var(--c-line); padding-top: var(--c-space-section); }
</style>
