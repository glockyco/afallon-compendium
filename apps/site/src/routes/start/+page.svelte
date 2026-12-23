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
</script>

<SeoHead title="Getting Started | Afallon Compendium" description="Choose a class, find your first quests at Aradia's Camp, earn 70 gold and decide where to go next in Coalway Swamp." />
<PageShell registry={data.registry} release={data.release} crumbs={[{ label: 'Compendium', href: base + '/' }, { label: 'Getting Started' }]}>
  <article class="reader-tool c-sections">
    <header class="c-stack">
      <h1>Getting started</h1>
      <p>New to Afallon? Start with the tutorial in the cave. If you're already outside, find <a class="c-link" href="#quest">Aradia by the campfire</a>. Two errands will earn you 70 gold and unlock the next quest in Coalway Swamp.</p>
      <nav class="links" aria-label="Getting started">
        <a class="c-link" href="#class">Choose a Class</a>
        <a class="c-link" href="#next">After the First Two Quests</a>
        <a class="c-link" href="#town">Explore Oakenvale</a>
        <a class="c-link" href="#skills">Profession Guides</a>
      </nav>
    </header>
    <section class="c-groups">
      <h2>Your first quests</h2>
      <ol class="c-steps c-groups" role="list">
        <li class="c-stack" id="class">
          <h3>Choose a class</h3>
          <p><a class="c-link" href={base + '/classes/'}>Compare classes</a> to see their starting gear and abilities. Check which <a class="c-link" href={base + '/items/?itemType=WEAPON'}>weapons</a> your class can use before spending gold on a replacement.</p>
          <div class="links">
            <a class="c-link" href={base + '/mechanics/combat/'}>How combat works</a>
          </div>
        </li>
        <li class="c-stack" id="cave">
          <h3>Leave the tutorial cave</h3>
          <p>Follow the quests in the cave to play through the tutorial. To skip it, use the blue portal near <a class="c-link" href={base + '/npcs/darian/'}>Darian</a> and confirm "Skip intro quests?".</p>
          <GuideImage src={portal} alt="A glowing blue ring on the raised stone path in the tutorial cave." title="Leave the tutorial cave" width={1600} height={900} />
        </li>
        <li class="c-stack" id="quest">
          <h3>Meet Aradia at the campfire</h3>
          <p>After skipping the introduction, look for the fire between the tents at <a class="c-link" href={base + '/places/aradias-camp/'}>Aradia's Camp</a>. Speak to <a class="c-link" href={base + '/npcs/aradia-stormweaver/'}>Aradia Stormweaver</a> and accept <a class="c-link" href={base + '/quests/whispers-of-the-meadow-song/'}>Whispers of the Meadow Song</a>.</p>
          <p>Head southeast, then south through <a class="c-link" href={base + '/places/coalway-swamp/'}>Coalway Swamp</a>. Watch for enemies on the way. You'll find <a class="c-link" href={base + '/npcs/lily-meadowsong/'}>Lily Meadowsong</a> beside a smoking cauldron outside <a class="c-link" href={base + '/places/lilys-cabin/'}>her cabin</a>.</p>
          <div class="links">
            <a class="c-link" href={spotOnMap(spots.aradia)}>Show Aradia on the map</a>
            <a class="c-link" href={spotOnMap(spots.lily)}>Show Lily on the map</a>
            <a class="c-link" href={base + '/quests/whispers-of-the-meadow-song/#directions'}>See the route photos</a>
          </div>
          <GuideImage src={camp} alt="The fire between tents and tall glowing mushrooms at the camp in Coalway Swamp." title="Meet Aradia at the campfire" width={1600} height={900} />
        </li>
        <li class="c-stack" id="return">
          <h3>Return to camp for your reward</h3>
          <p>Turn in the quest with Lily for 20 gold. Before leaving, accept <a class="c-link" href={base + '/quests/return-to-the-arcane-weaver/#directions'}>Return to the Arcane Weaver</a>.</p>
          <p>Use the <a class="c-link" href={base + '/items/teleportation-rune-aradias-camp/'}>camp rune</a> if you have it. Speak to <a class="c-link" href={base + '/npcs/aradia-stormweaver/'}>Aradia</a> again for 50 gold. You've now earned 70 gold in total.</p>
        </li>
      </ol>
    </section>
    <section id="next" class="c-groups">
      <h2>What can I do back at camp?</h2>
      <div class="c-stack">
        <h3>Continue Aradia's story</h3>
        <p>Talk to Aradia again for <a class="c-link" href={base + '/quests/dark-whispers-in-the-swamp/'}>Dark Whispers in the Swamp</a>. She sends you to <a class="c-link" href={base + '/places/nighthorn-sanctum/'}>Nighthorn Sanctum</a> to burn the Corrupted Scroll. You can keep your gold and head straight to the quest.</p>
      </div>
      <div class="c-stack">
        <h3>Spend your talent points</h3>
        <p>Open <a class="c-link" href={base + '/classes/'}>your class</a> to compare the talent trees. You start with 1 <a class="c-link" href={base + '/mechanics/character-progression/#talent-points'}>talent point</a> and normally gain 3 per level. If you reached level 3, that's 7 points before any spending or bonuses.</p>
      </div>
      <div class="c-stack">
        <h3>Get a key for a locked chest</h3>
        <p>A <a class="c-link" href={base + '/items/chest-key/'}>Chest Key</a> takes 2 Iron Bars. If you'd rather fight than mine, talk to <a class="c-link" href={base + '/npcs/thistlefoot/'}>Thistlefoot</a> in the swamp. Kill 10 Living Sludge for <a class="c-link" href={base + '/quests/cleansing-the-swamp/'}>Cleansing the Swamp</a> and turn it in for both bars. Then <a class="c-link" href="#key">go straight to the anvil</a>.</p>
      </div>
      <div class="c-stack">
        <h3>Learn a profession</h3>
        <p>To try <a class="c-link" href="#mining">Mining and Smithing at camp</a>, set aside 50 gold for a pickaxe. You can keep using it after you make the key. If you'd prefer to fish, cook or make clothing, browse the <a class="c-link" href="#skills">profession guides</a> before buying tools.</p>
      </div>
    </section>
    <section class="c-groups" id="mining">
      <div class="c-stack">
        <h2>Craft a Chest Key at Camp</h2>
        <p>Mine 6 Iron Ore, smelt it into 2 Iron Bars and use the anvil to make a key. You can do all three near Aradia's Camp.</p>
      </div>
      <ol class="c-steps c-groups" role="list">
        <li class="c-stack" id="craft">
          <h3>Buy a pickaxe from Grimforge</h3>
          <p>Find <a class="c-link" href={base + '/npcs/grimforge-ironshaper/'}>Grimforge Ironshaper</a> beside the wagon south of the campfire. Choose "Let me see the weapons and armor." Then choose "General goods". Buy a <a class="c-link" href={base + '/items/pickaxe/'}>pickaxe</a> for 50 gold and keep it in your bag.</p>
          <div class="links">
            <a class="c-link" href={spotOnMap(spots.smith)}>Show Grimforge on the map</a>
          </div>
          <GuideImage src={smith} alt="Grimforge stands beside the steps to a covered wagon, with the furnace to his left." title="Buy a pickaxe from Grimforge" width={1600} height={900} />
        </li>
        <li class="c-stack" id="ore">
          <h3>Mine 6 Iron Ore</h3>
          <p>Head west from camp. Look for pale crystals at the foot of the rock face. Move close to a <a class="c-link" href={base + '/gathering-nodes/small-iron-vein/'}>Small Iron Vein</a>, interact (F by default) and choose "Take All". Each vein gives 1 or 2 Iron Ore. Try the second spot southwest of the first, then check <a class="c-link" href={base + '/items/iron-ore/'}>other ore sources</a> until you have 6. A vein may be depleted or a different resource may appear.</p>
          <div class="links">
            <a class="c-link" href={spotOnMap(spots.vein)}>Pictured vein on the map</a>
            <a class="c-link" href={spotOnMap(spots.second)}>Second spot on the map</a>
          </div>
          <GuideImage src={vein} alt="Silver crystals glowing against the foot of a large dark rock west of camp." title="Mine 6 Iron Ore" width={1600} height={900} />
        </li>
        <li class="c-stack" id="bar">
          <h3>Smelt 2 Iron Bars</h3>
          <p>Return to the wagon at camp. Open the tall <a class="c-link" href={base + '/crafting-stations/furnace/'}>furnace</a> next to the anvil. Search for "iron bar", select <a class="c-link" href={base + '/items/iron-bar/'}>Iron Bar</a> and choose "Create" twice, waiting for the first bar to finish. Each bar costs 3 <a class="c-link" href={base + '/items/iron-ore/'}>Iron Ore</a>. If the recipe is hidden, uncheck "Have Materials".</p>
          <div class="links">
            <a class="c-link" href={spotOnMap(spots.furnace)}>Show the camp furnace</a>
            <a class="c-link" href={base + '/plan/?item=iron-bar&quantity=2'}>Plan a batch</a>
          </div>
          <GuideImage src={furnace} alt="The fire glows through the arched opening of the furnace beside the anvil and wagon." title="Smelt 2 Iron Bars" width={1600} height={900} />
        </li>
        <li class="c-stack" id="key">
          <h3>Make the key at the anvil</h3>
          <p>Use the <a class="c-link" href={base + '/crafting-stations/smithing/'}>anvil</a> beside the furnace. Search for "chest key", select <a class="c-link" href={base + '/items/chest-key/#crafting'}>Simple Chest Key</a> and choose "Create". The recipe is available at Smithing level 1. Look for "Chest Key" in your bag.</p>
          <div class="links">
            <a class="c-link" href={spotOnMap(spots.anvil)}>Show the camp anvil</a>
            <a class="c-link" href={base + '/plan/?item=chest-key&quantity=1'}>Plan more keys</a>
          </div>
        </li>
      </ol>
    </section>
    <section class="c-groups">
      <h2>Further afield</h2>
      <div class="c-stack" id="town">
        <h3>Once you reach Oakenvale</h3>
        <p>Find the statue beside the cooking fire in <a class="c-link" href={base + '/places/oakenvale/'}>Oakenvale</a>. To <a class="c-link" href={base + '/skills/metallurgy/#getting-started'}>smelt an Iron Bar</a>, head northwest from the statue to the furnace beside a green awning. If you have 2 <a class="c-link" href={base + '/items/linen-cloth/'}>Linen Cloth</a>, try making a <a class="c-link" href={base + '/items/bolt-of-linen/'}>Bolt of Linen</a> at the <a class="c-link" href={base + '/skills/tailoring/#getting-started'}>tailoring station</a>.</p>
      </div>
      <div class="c-stack" id="brew">
        <h3>Thorne's brewing quests</h3>
        <p>Ask <a class="c-link" href={base + '/npcs/thorne-ambercask/'}>Thorne Ambercask</a> for <a class="c-link" href={base + '/quests/a-frosty-brew/'}>A Frosty Brew</a> in Oakenvale. The trip to <a class="c-link" href={base + '/places/frosthollow-farm/'}>Frosthollow Farm</a> takes you into a level 15–30 area. Bring 80 gold for 10 <a class="c-link" href={base + '/items/frosthollow-hops/'}>Frosthollow Hops</a>. Turn them in before looking for <a class="c-link" href={base + '/items/embercap/'}>Embercaps</a> for the second quest.</p>
      </div>
      <div class="c-stack" id="travel">
        <h3>Explore beyond town</h3>
        <p>Check the <a class="c-link" href={base + '/mechanics/travel/#finding-flights'}>flight routes</a> before setting out. At <a class="c-link" href={base + '/places/lake-thaldrin/'}>Lake Thaldrin</a>, buy a <a class="c-link" href={base + '/items/makeshift-angler/'}>rod</a> and <a class="c-link" href={base + '/items/fish-bait/'}>bait</a> from <a class="c-link" href={base + '/npcs/fenric-doryn/'}>Fenric Doryn</a>, then try <a class="c-link" href={base + '/skills/fishing/#getting-started'}>fishing</a>.</p>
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
  .c-steps { border-bottom: 0; padding-bottom: 0; }
  section { border-top: 1px solid var(--c-line); padding-top: var(--c-space-section); }
</style>
