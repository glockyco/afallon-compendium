<script lang="ts">
  import { base } from '$app/paths';
  import PageShell from '$lib/PageShell.svelte';
  import SeoHead from '$lib/SeoHead.svelte';
  import type { PageData } from './$types';
  import QuarryStep from '$lib/detail/sections/QuarryStep.svelte';
  import GuideImage from '$lib/detail/sections/GuideImage.svelte';
  import { camp as spots } from '$lib/camp';
  import { spotOnMap } from '$lib/map-links';
  import smith from '$lib/detail/sections/field/grimforge.webp';
  import vein from '$lib/detail/sections/field/campvein.webp';
  import furnace from '$lib/detail/sections/field/furnace.webp';
  import skywarden from './images/skywarden.webp';
  import bridge from './images/bridge.webp';
  import camp from './images/camp.webp';
  import EntityLink from '$lib/EntityLink.svelte';
  export let data: PageData;
  $: refs = data.guideRefs;
  $: registry = data.registry;
</script>

<SeoHead title="Getting Started | Afallon Compendium" description="Follow Darian's tutorial quests out of the quarry, find Aradia's Camp and choose what to do in Coalway Swamp." />
<PageShell registry={data.registry} release={data.release} crumbs={[{ label: 'Compendium', href: base + '/' }, { label: 'Getting Started' }]}>
  <article class="reader-tool c-sections">
    <header class="c-stack">
      <h1>Getting started</h1>
      <p>Start with <EntityLink ref={refs.darian} {registry} prose hideFallbackIcon /> in the quarry. His four tutorial quests take you from fighting your first spiders to clearing a way out. Already in <EntityLink ref={refs.coalwaySwamp} {registry} prose hideFallbackIcon />? <a class="c-link" href="#quest">Find Aradia at the campfire</a>.</p>
      <nav class="links" aria-label="Getting started">
        <a class="c-link" href="#cave">Quarry Tutorial</a>
        <a class="c-link" href="#next">Back at Camp</a>
        <a class="c-link" href="#skills">Profession Guides</a>
        <a class="c-link" href="#town">Explore Oakenvale</a>
        <a class="c-link" href={base + '/controls/'}>Controls and Settings</a>
      </nav>
    </header>
    <section class="c-groups" id="cave">
      <div class="c-stack" id="class">
        <h2>Escape the Quarry</h2>
        <p>Still choosing a character? <a class="c-link" href={base + '/classes/'}>Compare classes</a> to see their starting gear, weapons and abilities.</p>
        <p>There is a free <EntityLink ref={refs.pickaxe} {registry} prose hideFallbackIcon label="pickaxe" /> close to where you start. Take it with you, and you can mine ore as soon as you leave the quarry. <a class="c-link" href={spotOnMap(spots.freePickaxe)}>Show the pickaxe on the map</a></p>
      </div>
      <ol class="c-steps c-groups" role="list">
        {#each refs.quarry as step}
          <li class="c-stack" id={step.slug}>
            <h3>{step.title}</h3>
            <QuarryStep {step} {registry} />
          </li>
        {/each}
      </ol>
    </section>
    <section class="c-groups">
      <div class="c-stack">
        <h2>Earn 70 Gold at Camp</h2>
        <p>Aradia needs a message delivered to Lily. You can earn 20 gold on the trip out and 50 more on your return. With the quarry rewards, that adds up to 180 gold.</p>
      </div>
      <ol class="c-steps c-groups" role="list">
        <li class="c-stack" id="quest">
          <h3>Meet Aradia at the campfire</h3>
          <p>Look for the fire between the tents at <EntityLink ref={refs.aradiasCamp} {registry} prose hideFallbackIcon />. Speak to <EntityLink ref={refs.aradiaStormweaver} {registry} prose hideFallbackIcon /> and accept <EntityLink ref={refs.whispersOfTheMeadowSong} {registry} prose hideFallbackIcon />.</p>
          <p>Head south from camp, then southeast through <EntityLink ref={refs.coalwaySwamp} {registry} prose hideFallbackIcon />. Watch for enemies all the way to the cabin. You'll find <EntityLink ref={refs.lilyMeadowsong} {registry} prose hideFallbackIcon /> beside a smoking cauldron outside <EntityLink ref={refs.lilysCabin} {registry} prose hideFallbackIcon label="her cabin" />.</p>
          <div class="links">
            <a class="c-link" href={spotOnMap(spots.aradia)}>Show Aradia on the map</a>
            <a class="c-link" href={spotOnMap(spots.lily)}>Show Lily on the map</a>
            <a class="c-link" href={base + '/quests/whispers-of-the-meadow-song/#directions'}>See the route photos</a>
          </div>
          <GuideImage src={camp} alt="The fire between tents and tall glowing mushrooms at the camp in Coalway Swamp." title="Meet Aradia at the campfire" width={1600} height={900} />
        </li>
        <li class="c-stack" id="return">
          <h3>Return to camp for your reward</h3>
          <p>Turn in the quest with Lily for 20 gold. Before leaving, accept <EntityLink ref={refs.returnToTheArcaneWeaver} {registry} prose hideFallbackIcon />.</p>
          <p>Use the <EntityLink ref={refs.teleportationRuneAradiasCamp} {registry} prose hideFallbackIcon label="camp rune" /> in your bag to return. To save the rune, <a class="c-link" href={base + '/quests/return-to-the-arcane-weaver/#directions'}>follow the walking directions</a>. Speak to <EntityLink ref={refs.aradiaStormweaver} {registry} prose hideFallbackIcon label="Aradia" /> again for 50 gold.</p>
        </li>
      </ol>
    </section>
    <section id="next" class="c-groups">
      <h2>What can I do back at camp?</h2>
      <div class="c-stack">
        <h3>Continue Aradia's story</h3>
        <p>Talk to Aradia again for <EntityLink ref={refs.darkWhispersInTheSwamp} {registry} prose hideFallbackIcon />. She sends you to <EntityLink ref={refs.nighthornSanctum} {registry} prose hideFallbackIcon /> to burn the Corrupted Scroll.</p>
      </div>
      <div class="c-stack">
        <h3>Spend your talent points</h3>
        <p>Open <a class="c-link" href={base + '/classes/'}>your class</a> to compare the talent trees. You start with 1 <a class="c-link" href={base + '/mechanics/character-progression/#talent-points'}>talent point</a> and normally gain 3 per level. At level 5, that's 13 points before spending or bonuses.</p>
      </div>
      <div class="c-stack">
        <h3>Get a key for a locked chest</h3>
        <p>A <EntityLink ref={refs.chestKey} {registry} prose hideFallbackIcon /> takes 2 <EntityLink ref={refs.ironBar} {registry} prose hideFallbackIcon label="Iron Bars" />. If you'd rather fight than mine, talk to <EntityLink ref={refs.thistlefoot} {registry} prose hideFallbackIcon /> in the swamp. Kill 10 <EntityLink ref={refs.livingSludge} {registry} prose hideFallbackIcon /> for <EntityLink ref={refs.cleansingTheSwamp} {registry} prose hideFallbackIcon /> and turn it in for both bars. Then <a class="c-link" href="#key">go straight to the anvil</a>.</p>
      </div>
      <div class="c-stack">
        <h3>Learn a profession</h3>
        <p>To <a class="c-link" href="#mining">mine the ore and make your own key</a>, you need a pickaxe. Use the free one from the quarry, or set aside 50 gold to buy one. If you'd prefer to fish, cook or make clothing, browse the <a class="c-link" href="#skills">profession guides</a> before buying tools.</p>
      </div>
    </section>
    <section class="c-stack" id="skills">
      <h2>Profession Guides</h2>
      <p>Each guide covers the tools you need, where to find a resource or station and what to do there.</p>
      <div class="links">{#each ['Fishing','Mining','Herbalism','Metallurgy','Smithing','Alchemy','Cooking','Tailoring'] as name}
        <a class="c-link" href={base + '/skills/' + name.toLowerCase() + '/#getting-started'}>{name}</a>
      {/each}</div>
    </section>
    <section class="c-groups">
      <h2>Further afield</h2>
      <div class="c-stack" id="town">
        <h3>Fly to Oakenvale for free</h3>
        <p>Head northwest from the campfire to the <EntityLink ref={refs.skywarden} {registry} prose hideFallbackIcon /> beside the green drake. Choose <EntityLink ref={refs.oakenvale} {registry} prose hideFallbackIcon />, then "Take flight". The trip takes about 43 seconds. You can fly there before you've visited town.</p>
        <div class="guide-pair">
          <GuideImage src={skywarden} title="The Skywarden at Aradia's Camp" alt="The flight master stands beside a green drake among the trees." width={1600} height={900} />
          <GuideImage src={bridge} title="Oakenvale's north gate" alt="A guard and a lantern mark the stone bridge to the town gate." width={1600} height={900} />
        </div>
        <p>From the landing, cross the stone bridge and follow the road south through the gate. Look for the statue beside the cooking fire. To fly back, return to the Skywarden across the bridge and choose "Aradia's Camp".</p>
        <div class="links">
          <a class="c-link" href={spotOnMap(spots.departure)}>Show the camp Skywarden</a>
          <a class="c-link" href={spotOnMap(spots.arrival)}>Show the Oakenvale Skywarden</a>
        </div>
      </div>
      <div class="c-stack">
        <h3>Craft in the town square</h3>
        <p>To <a class="c-link" href={base + '/skills/metallurgy/#getting-started'}>smelt an Iron Bar</a>, head northwest from the statue to the furnace beside a green awning. If you have 2 <EntityLink ref={refs.linenCloth} {registry} prose hideFallbackIcon />, try making a <EntityLink ref={refs.boltOfLinen} {registry} prose hideFallbackIcon /> at the <a class="c-link" href={base + '/skills/tailoring/#getting-started'}>tailoring station</a>.</p>
      </div>
      <div class="c-stack" id="brew">
        <h3>Thorne's brewing quests</h3>
        <p>Ask <EntityLink ref={refs.thorneAmbercask} {registry} prose hideFallbackIcon /> for <EntityLink ref={refs.aFrostyBrew} {registry} prose hideFallbackIcon /> in Oakenvale. The trip to <EntityLink ref={refs.frosthollowFarm} {registry} prose hideFallbackIcon /> takes you into a level 15–30 area. Bring 80 gold for 10 <EntityLink ref={refs.frosthollowHops} {registry} prose hideFallbackIcon />. Turn them in before looking for <EntityLink ref={refs.embercap} {registry} prose hideFallbackIcon label="Embercaps" /> for the second quest.</p>
      </div>
      <div class="c-stack" id="travel">
        <h3>Explore beyond town</h3>
        <p>Check the <a class="c-link" href={base + '/mechanics/travel/#finding-flights'}>flight routes</a> before setting out. At <EntityLink ref={refs.lakeThaldrin} {registry} prose hideFallbackIcon />, buy a <EntityLink ref={refs.makeshiftAngler} {registry} prose hideFallbackIcon label="rod" /> and <EntityLink ref={refs.fishBait} {registry} prose hideFallbackIcon label="bait" /> from <EntityLink ref={refs.fenricDoryn} {registry} prose hideFallbackIcon />, then try <a class="c-link" href={base + '/skills/fishing/#getting-started'}>fishing</a>.</p>
        <div class="links">
          <a class="c-link" href={base + '/map/'}>Open the world map</a>
        </div>
      </div>
      <div class="c-stack" id="party">
        <h3>Invite adventurers</h3>
        <p>Learn how to <a class="c-link" href={base + '/mechanics/adventurers/#meeting-and-inviting'}>meet recruits</a> and <a class="c-link" href={base + '/mechanics/adventurers/#dungeon-finder-parties'}>form a dungeon party</a>.</p>
        <div class="links">
          <a class="c-link" href={base + '/places/'}>Browse places</a>
        </div>
      </div>
      <div class="c-stack" id="level">
        <h3>Plan your next levels</h3>
        <p>Check when you earn <a class="c-link" href={base + '/mechanics/character-progression/#talent-points'}>talent points</a>, then review the requirements for <a class="c-link" href={base + '/mechanics/heroic-tier/#entering'}>Heroic Tier</a>.</p>
      </div>
    </section>
    <section class="c-groups" id="mining">
      <div class="c-stack">
        <h2>Craft a Chest Key at Camp</h2>
        <p>Mine 6 <EntityLink ref={refs.ironOre} {registry} prose hideFallbackIcon />, smelt it into 2 <EntityLink ref={refs.ironBar} {registry} prose hideFallbackIcon label="Iron Bars" /> and use the anvil to make a key. Already have both bars? <a class="c-link" href="#key">Start at the anvil</a>.</p>
      </div>
      <ol class="c-steps c-groups" role="list">
        <li class="c-stack" id="craft">
          <h3>Buy a pickaxe from Grimforge</h3>
          <p>If you took the free pickaxe from the quarry, go straight to the ore.</p>
          <p>Otherwise, find <EntityLink ref={refs.grimforgeIronshaper} {registry} prose hideFallbackIcon /> beside the wagon south of the campfire. Choose "Let me see the weapons and armor." Then choose "General goods". Buy a <EntityLink ref={refs.pickaxe} {registry} prose hideFallbackIcon label="pickaxe" /> for 50 gold and keep it in your bag.</p>
          <div class="links">
            <a class="c-link" href={spotOnMap(spots.smith)}>Show Grimforge on the map</a>
          </div>
          <GuideImage src={smith} alt="Grimforge stands beside the steps to a covered wagon, with the furnace to his left." title="Buy a pickaxe from Grimforge" width={1600} height={900} />
        </li>
        <li class="c-stack" id="ore">
          <h3>Mine 6 Iron Ore</h3>
          <p>Head west from camp. Look for pale crystals at the foot of the rock face. Move close to a <EntityLink ref={refs.smallIronVein} {registry} prose hideFallbackIcon />, interact (F by default) and choose "Take All". Each vein gives 1 or 2 Iron Ore. Try the second spot southwest of the first, then check <EntityLink ref={refs.ironOre} {registry} prose hideFallbackIcon label="other ore sources" /> until you have 6. A vein may be depleted or a different resource may appear.</p>
          <div class="links">
            <a class="c-link" href={spotOnMap(spots.vein)}>Pictured vein on the map</a>
            <a class="c-link" href={spotOnMap(spots.second)}>Second spot on the map</a>
          </div>
          <GuideImage src={vein} alt="Silver crystals glowing against the foot of a large dark rock west of camp." title="Mine 6 Iron Ore" width={1600} height={900} />
        </li>
        <li class="c-stack" id="bar">
          <h3>Smelt 2 Iron Bars</h3>
          <p>Return to the wagon at camp. Open the tall <EntityLink ref={refs.furnace} {registry} prose hideFallbackIcon label="furnace" /> next to the anvil. Search for "iron bar", select <EntityLink ref={refs.ironBar} {registry} prose hideFallbackIcon /> and choose "Create" twice, waiting for the first bar to finish. Each bar costs 3 <EntityLink ref={refs.ironOre} {registry} prose hideFallbackIcon />. If the recipe is hidden, uncheck "Have Materials".</p>
          <div class="links">
            <a class="c-link" href={spotOnMap(spots.furnace)}>Show the camp furnace</a>
            <a class="c-link" href={base + '/plan/?item=iron-bar&quantity=2'}>Plan a batch</a>
          </div>
          <GuideImage src={furnace} alt="The fire glows through the arched opening of the furnace beside the anvil and wagon." title="Smelt 2 Iron Bars" width={1600} height={900} />
        </li>
        <li class="c-stack" id="key">
          <h3>Make the key at the anvil</h3>
          <p>Use the <EntityLink ref={refs.smithing} {registry} prose hideFallbackIcon label="anvil" /> beside the furnace. Search for "chest key", select <EntityLink ref={refs.chestKey} {registry} prose hideFallbackIcon label="Simple Chest Key" /> and choose "Create". The recipe is available at <a class="c-link" href={base + '/skills/smithing/#getting-started'}>Smithing</a> level 1. Look for "Chest Key" in your bag.</p>
          <div class="links">
            <a class="c-link" href={spotOnMap(spots.anvil)}>Show the camp anvil</a>
            <a class="c-link" href={base + '/plan/?item=chest-key&quantity=1'}>Plan more keys</a>
          </div>
        </li>
      </ol>
    </section>
  </article>
</PageShell>
<style>
  .links { display: flex; flex-wrap: wrap; align-items: center; gap: var(--c-space-caption) 1.2rem; }
  .links a { padding-block: .2rem; }
  .c-steps { border-bottom: 0; padding-bottom: 0; }
  section { border-top: 1px solid var(--c-line); padding-top: var(--c-space-section); }
</style>
