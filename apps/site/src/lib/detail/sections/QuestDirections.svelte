<script lang="ts">
  import { base } from '$app/paths';
  import Section from '../Section.svelte';
  import GuideImage from './GuideImage.svelte';
  import aradia from './field/aradia.webp';
  import lily from './field/lily.webp';
  import { spotOnMap } from '../../map-links';
  import { camp } from '../../camp';

  import EntityLink from '../../EntityLink.svelte';
  import type { PublicKindEntry } from '@afallon/contracts/public';
  import type { QuestGuide } from '../../server/guide-refs';

  export let refs: QuestGuide;
  export let registry: PublicKindEntry[];
</script>

{#if refs?.slug === 'explosive-escape'}
  <Section id="directions" title="Outside the quarry">
    <p>Look for <EntityLink ref={refs.lysanderBlazeborn} {registry} prose hideFallbackIcon label="Lysander Blazeborn" /> at <EntityLink ref={refs.aradiasCamp} {registry} prose hideFallbackIcon /> to turn in the quest. Then <a class="c-link" href={base + '/start/#quest'}>find Aradia by the fire</a>.</p>
  </Section>
{:else if refs?.slug === 'whispers-of-the-meadow-song'}
  <Section id="directions" title="From the camp to Lily's Cabin">
    <div class="c-stack">
      <h3>Find Aradia beside the fire</h3>
      <p>Look between the tents at <EntityLink ref={refs.aradiasCamp} {registry} prose hideFallbackIcon />. Talk to <EntityLink ref={refs.aradiaStormweaver} {registry} prose hideFallbackIcon /> and choose "Whispers of the Meadow Song", then "Accept Quest".</p>
      <a class="c-link" href={spotOnMap(camp.aradia)}>Show Aradia on the map</a>
      <GuideImage src={aradia} title="Aradia Stormweaver" alt="Aradia stands beside the red tent at the campfire." width={1600} height={900} />
    </div>
    <div class="c-stack">
      <h3>Head south through Coalway Swamp</h3>
      <p>Bear southeast from the camp, then turn south toward <EntityLink ref={refs.lilysCabin} {registry} prose hideFallbackIcon label="the cabin" />. Leave room to go around the rocks. Look for an orange fire and green smoke rising from a cauldron outside a stone cottage.</p>
      <a class="c-link" href={spotOnMap(camp.lily)}>Show Lily's position on the map</a>
      <GuideImage src={lily} title="Lily Meadowsong" alt="Lily stands beside a smoking cauldron outside the cottage, with a large tree creature to her left." width={1600} height={900} />
      <p>Speak to <EntityLink ref={refs.lilyMeadowsong} {registry} prose hideFallbackIcon label="Lily" />. When the objective reads "Ready to Turn In", choose the quest and select "Complete Quest". Before leaving, accept <EntityLink ref={refs.returnToTheArcaneWeaver} {registry} prose hideFallbackIcon /> from her.</p>
    </div>
  </Section>
{:else if refs?.slug === 'return-to-the-arcane-weaver'}
  <Section id="directions" title="Get back to Aradia">
    <p>Accept this quest from <EntityLink ref={refs.lilyMeadowsong} {registry} prose hideFallbackIcon label="Lily" /> before leaving the cabin. Check your bag for <EntityLink ref={refs.teleportationRuneAradiasCamp} {registry} prose hideFallbackIcon />. Use it to return to camp. If you don't have the rune, head north through the swamp and bear west toward the tents.</p>
    <p>Speak to <EntityLink ref={refs.aradiaStormweaver} {registry} prose hideFallbackIcon label="Aradia" /> by the fire and choose "Return to the Arcane Weaver". Select "Complete Quest". Talk to her again to start <EntityLink ref={refs.darkWhispersInTheSwamp} {registry} prose hideFallbackIcon />, or <a class="c-link" href={base + '/start/#next'}>see what else you can do at camp</a>.</p>
    <GuideImage src={aradia} title="Aradia Stormweaver" alt="Aradia stands between the campfire and a red tent." width={1600} height={900} />
  </Section>
{:else if refs?.slug === 'a-frosty-brew'}
  <Section id="directions" title="Before leaving Oakenvale">
    <p><EntityLink ref={refs.frosthollowFarm} {registry} prose hideFallbackIcon /> is in the northwest of Coalway Woods, in a level 15–30 area. Buy the <EntityLink ref={refs.frosthollowHops} {registry} prose hideFallbackIcon label="hops" /> from <EntityLink ref={refs.edda} {registry} prose hideFallbackIcon /> at the farm and return to <EntityLink ref={refs.thorneAmbercask} {registry} prose hideFallbackIcon label="Thorne" /> in Oakenvale. Turn in this quest to unlock <EntityLink ref={refs.aBiteInTheBrew} {registry} prose hideFallbackIcon />.</p>
  </Section>
{:else if refs?.slug === 'a-bite-in-the-brew'}
  <Section id="directions" title="Look for red mushrooms">
    <p>From the statue beside the cooking fire in <EntityLink ref={refs.oakenvale} {registry} prose hideFallbackIcon />, head southeast. Check the grass beside the rocks for a red cap with pale spots and sparks. A marker can hold a different plant. Check the name before gathering and try another nearby spot if necessary.</p>
    <p>Choose "Take All" after each pick. Return to <EntityLink ref={refs.thorneAmbercask} {registry} prose hideFallbackIcon label="Thorne" /> once you have three <EntityLink ref={refs.embercap} {registry} prose hideFallbackIcon label="Embercaps" />.</p>
    <a class="c-link" href={base + '/skills/herbalism/#getting-started'}>See the mushroom and the photographed spot</a>
  </Section>
{:else if refs?.slug === 'a-taste-from-afar'}
  <Section id="directions" title="Find Edric Waylan">
    <p>Head southeast from Oakenvale toward the road to Chillwind Heights and the Sylvan Thickets. Buy the <EntityLink ref={refs.moondewPod} {registry} prose hideFallbackIcon label="pods" /> from <EntityLink ref={refs.edricWaylan} {registry} prose hideFallbackIcon /> at <EntityLink ref={refs.edricWaylansCamp} {registry} prose hideFallbackIcon label="his camp" />. Take them back to <EntityLink ref={refs.thorneAmbercask} {registry} prose hideFallbackIcon label="Thorne" /> in Oakenvale.</p>
  </Section>
{:else if refs?.slug === 'the-final-pour'}
  <Section id="directions" title="Find the brewing cask">
    <p>The three objectives point to the same cask just southwest of <EntityLink ref={refs.thorneAmbercask} {registry} prose hideFallbackIcon label="Thorne" /> in Oakenvale. Check the name on each interaction prompt against your active objective. Return to Thorne once all three objectives are complete.</p>
  </Section>
{/if}
