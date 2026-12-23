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
      <p>Look between the tents at Aradia's Camp. Talk to Aradia Stormweaver and choose "Whispers of the Meadow Song", then "Accept Quest".</p>
      <GuideImage src={aradia} title="Aradia Stormweaver" alt="Aradia stands beside the red tent at the campfire." width={1600} height={900} />
    </div>
    <div class="c-stack">
      <h3>Head south through Coalway Swamp</h3>
      <p>Bear southeast from the camp, then turn south toward the cabin. Leave room to go around the rocks. Look for an orange fire and green smoke rising from a cauldron outside a stone cottage.</p>
      <a class="c-link" href={spotOnMap(camp.lily)}>Show Lily's position on the map</a>
      <GuideImage src={lily} title="Lily Meadowsong" alt="Lily stands beside a smoking cauldron outside the cottage, with a large tree creature to her left." width={1600} height={900} />
      <p>Speak to Lily. When the objective reads "Ready to Turn In", choose the quest and select "Complete Quest". Before leaving, accept <a class="c-link" href={base + '/quests/return-to-the-arcane-weaver/'}>Return to the Arcane Weaver</a> from her.</p>
    </div>
  </Section>
{:else if slug === 'return-to-the-arcane-weaver'}
  <Section id="directions" title="Get back to Aradia">
    <p>Accept this quest from Lily before leaving the cabin. Check your bag for <a class="c-link" href={base + '/items/teleportation-rune-aradias-camp/'}>Teleportation Rune Aradia's Camp</a>. Use it to return to camp. If you don't have the rune, head north through the swamp and bear west toward the tents.</p>
    <p>Speak to Aradia by the fire and choose "Return to the Arcane Weaver". Select "Complete Quest". If you saved the gold from both errands, you have enough to <a class="c-link" href={base + '/start/#craft'}>buy a pickaxe here</a>.</p>
    <GuideImage src={aradia} title="Aradia Stormweaver" alt="Aradia stands between the campfire and a red tent." width={1600} height={900} />
  </Section>
{:else if slug === 'a-frosty-brew'}
  <Section id="directions" title="Before leaving Oakenvale">
    <p>Frosthollow Farm is in the northwest of Coalway Woods, in a level 15–30 area. Buy the hops from Edda at the farm and return to Thorne in Oakenvale. Turn in this quest to unlock <a class="c-link" href={base + '/quests/a-bite-in-the-brew/'}>A Bite in the Brew</a>.</p>
  </Section>
{:else if slug === 'a-bite-in-the-brew'}
  <Section id="directions" title="Look for red mushrooms">
    <p>From the statue beside the cooking fire in Oakenvale, head southeast. Check the grass beside the rocks for a red cap with pale spots and sparks. A marker can hold a different plant. Check the name before gathering and try another nearby spot if necessary.</p>
    <p>Choose "Take All" after each pick. Return to Thorne once you have three Embercaps.</p>
    <a class="c-link" href={base + '/skills/herbalism/#getting-started'}>See the mushroom and the photographed spot</a>
  </Section>
{:else if slug === 'a-taste-from-afar'}
  <Section id="directions" title="Find Edric Waylan">
    <p>Head southeast from Oakenvale toward the road to Chillwind Heights and the Sylvan Thickets. Buy the pods at Edric's camp. Take them back to Thorne in Oakenvale.</p>
  </Section>
{:else if slug === 'the-final-pour'}
  <Section id="directions" title="Find the brewing cask">
    <p>The three objectives point to the same cask just southwest of Thorne in Oakenvale. Check the name on each interaction prompt against your active objective. Return to Thorne once all three objectives are complete.</p>
  </Section>
{/if}
