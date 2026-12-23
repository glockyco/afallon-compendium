<script lang="ts">
  import { base } from '$app/paths';
  import Section from '../Section.svelte';
  import GuideImage from './GuideImage.svelte';
  import aradia from './field/aradia.webp';
  import lily from './field/lily.webp';
  import { spotOnMap } from '../../map-links';
  import { camp } from '../../camp';

  export let slug: string | undefined;
</script>

{#if slug === 'whispers-of-the-meadow-song'}
  <Section id="directions" title="From the camp to Lily's Cabin">
    <div class="c-stack">
      <h3>Find Aradia beside the fire</h3>
      <p>Look between the tents at <a class="c-link" href={base + '/places/aradias-camp/'}>Aradia's Camp</a>. Talk to <a class="c-link" href={base + '/npcs/aradia-stormweaver/'}>Aradia Stormweaver</a> and choose "Whispers of the Meadow Song", then "Accept Quest".</p>
      <a class="c-link" href={spotOnMap(camp.aradia)}>Show Aradia on the map</a>
      <GuideImage src={aradia} title="Aradia Stormweaver" alt="Aradia stands beside the red tent at the campfire." width={1600} height={900} />
    </div>
    <div class="c-stack">
      <h3>Head south through Coalway Swamp</h3>
      <p>Bear southeast from the camp, then turn south toward <a class="c-link" href={base + '/places/lilys-cabin/'}>the cabin</a>. Leave room to go around the rocks. Look for an orange fire and green smoke rising from a cauldron outside a stone cottage.</p>
      <a class="c-link" href={spotOnMap(camp.lily)}>Show Lily's position on the map</a>
      <GuideImage src={lily} title="Lily Meadowsong" alt="Lily stands beside a smoking cauldron outside the cottage, with a large tree creature to her left." width={1600} height={900} />
      <p>Speak to <a class="c-link" href={base + '/npcs/lily-meadowsong/'}>Lily</a>. When the objective reads "Ready to Turn In", choose the quest and select "Complete Quest". Before leaving, accept <a class="c-link" href={base + '/quests/return-to-the-arcane-weaver/'}>Return to the Arcane Weaver</a> from her.</p>
    </div>
  </Section>
{:else if slug === 'return-to-the-arcane-weaver'}
  <Section id="directions" title="Get back to Aradia">
    <p>Accept this quest from <a class="c-link" href={base + '/npcs/lily-meadowsong/'}>Lily</a> before leaving the cabin. Check your bag for <a class="c-link" href={base + '/items/teleportation-rune-aradias-camp/'}>Teleportation Rune Aradia's Camp</a>. Use it to return to camp. If you don't have the rune, head north through the swamp and bear west toward the tents.</p>
    <p>Speak to <a class="c-link" href={base + '/npcs/aradia-stormweaver/'}>Aradia</a> by the fire and choose "Return to the Arcane Weaver". Select "Complete Quest". Talk to her again to start <a class="c-link" href={base + '/quests/dark-whispers-in-the-swamp/'}>Dark Whispers in the Swamp</a>, or <a class="c-link" href={base + '/start/#next'}>see what else you can do at camp</a>.</p>
    <GuideImage src={aradia} title="Aradia Stormweaver" alt="Aradia stands between the campfire and a red tent." width={1600} height={900} />
  </Section>
{:else if slug === 'a-frosty-brew'}
  <Section id="directions" title="Before leaving Oakenvale">
    <p><a class="c-link" href={base + '/places/frosthollow-farm/'}>Frosthollow Farm</a> is in the northwest of Coalway Woods, in a level 15–30 area. Buy the <a class="c-link" href={base + '/items/frosthollow-hops/'}>hops</a> from <a class="c-link" href={base + '/npcs/edda/'}>Edda</a> at the farm and return to <a class="c-link" href={base + '/npcs/thorne-ambercask/'}>Thorne</a> in Oakenvale. Turn in this quest to unlock <a class="c-link" href={base + '/quests/a-bite-in-the-brew/'}>A Bite in the Brew</a>.</p>
  </Section>
{:else if slug === 'a-bite-in-the-brew'}
  <Section id="directions" title="Look for red mushrooms">
    <p>From the statue beside the cooking fire in <a class="c-link" href={base + '/places/oakenvale/'}>Oakenvale</a>, head southeast. Check the grass beside the rocks for a red cap with pale spots and sparks. A marker can hold a different plant. Check the name before gathering and try another nearby spot if necessary.</p>
    <p>Choose "Take All" after each pick. Return to <a class="c-link" href={base + '/npcs/thorne-ambercask/'}>Thorne</a> once you have three <a class="c-link" href={base + '/items/embercap/'}>Embercaps</a>.</p>
    <a class="c-link" href={base + '/skills/herbalism/#getting-started'}>See the mushroom and the photographed spot</a>
  </Section>
{:else if slug === 'a-taste-from-afar'}
  <Section id="directions" title="Find Edric Waylan">
    <p>Head southeast from Oakenvale toward the road to Chillwind Heights and the Sylvan Thickets. Buy the <a class="c-link" href={base + '/items/moondew-pod/'}>pods</a> at <a class="c-link" href={base + '/places/edric-waylans-camp/'}>Edric's camp</a>. Take them back to <a class="c-link" href={base + '/npcs/thorne-ambercask/'}>Thorne</a> in Oakenvale.</p>
  </Section>
{:else if slug === 'the-final-pour'}
  <Section id="directions" title="Find the brewing cask">
    <p>The three objectives point to the same cask just southwest of <a class="c-link" href={base + '/npcs/thorne-ambercask/'}>Thorne</a> in Oakenvale. Check the name on each interaction prompt against your active objective. Return to Thorne once all three objectives are complete.</p>
  </Section>
{/if}
