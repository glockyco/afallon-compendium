<script lang="ts">
  import { base } from '$app/paths';
  import Section from '../Section.svelte';
  import QuarryStep from './QuarryStep.svelte';
  import GuideImage from './GuideImage.svelte';
  import aradia from './field/aradia.webp';
  import lily from './field/lily.webp';
  import { spotOnMap } from '../../map-links';
  import { camp } from '../../camp';
  import { questSpots } from '../../quest-spots';

  import EntityLink from '../../EntityLink.svelte';
  import type { PublicKindEntry } from '@afallon/contracts/public';
  import type { QuestGuide } from '../../server/guide-refs';

  export let refs: QuestGuide;
  export let registry: PublicKindEntry[];
</script>

{#if refs?.quarry}
  <Section id="directions" title={refs.quarry.title}>
    <div class="c-stack">
      <QuarryStep step={refs.quarry} {registry} detail />
    </div>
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
      <p>Head south from camp through <EntityLink ref={refs.coalwaySwamp} {registry} prose hideFallbackIcon label="the swamp" />, then southeast to the <EntityLink ref={refs.merchant} {registry} prose hideFallbackIcon /> by a little tent. Pass the tent on the south side, then head south toward <EntityLink ref={refs.lilysCabin} {registry} prose hideFallbackIcon label="the cabin" />. Look for an orange fire and green smoke rising from a cauldron outside a stone cottage. A <EntityLink ref={refs.oozeling} {registry} prose hideFallbackIcon /> can follow you right up to Lily.</p>
      <a class="c-link" href={spotOnMap(camp.merchant)}>Show the tent on the map</a>
      <a class="c-link" href={spotOnMap(camp.lily)}>Show Lily's position on the map</a>
      <GuideImage src={lily} title="Lily Meadowsong" alt="Lily stands beside a smoking cauldron outside the cottage, with a large tree creature to her left." width={1600} height={900} />
      <p>Speak to <EntityLink ref={refs.lilyMeadowsong} {registry} prose hideFallbackIcon label="Lily" />. When the objective reads "Ready to Turn In", choose the quest and select "Complete Quest". Before leaving, accept <EntityLink ref={refs.returnToTheArcaneWeaver} {registry} prose hideFallbackIcon /> from her.</p>
    </div>
  </Section>
{:else if refs?.slug === 'return-to-the-arcane-weaver'}
  <Section id="directions" title="Get back to Aradia">
    <p>Accept this quest from <EntityLink ref={refs.lilyMeadowsong} {registry} prose hideFallbackIcon label="Lily" /> before leaving the cabin. Check your bag for <EntityLink ref={refs.teleportationRuneAradiasCamp} {registry} prose hideFallbackIcon />. Use it to return to camp, or save it and walk back.</p>
    <p>On foot, head north from the cabin. Bear northwest toward the <EntityLink ref={refs.merchant} {registry} prose hideFallbackIcon />. Walk around the south side of the little tent, then head northwest through the swamp to the campfire. Enemies can chase you into the shallows.</p>
    <div class="c-stack">
      <a class="c-link" href={spotOnMap(camp.merchant)}>Show the tent on the map</a>
      <a class="c-link" href={spotOnMap(camp.aradia)}>Show Aradia on the map</a>
    </div>
    <p>Speak to <EntityLink ref={refs.aradiaStormweaver} {registry} prose hideFallbackIcon label="Aradia" /> by the fire and choose "Return to the Arcane Weaver". Select "Complete Quest". Talk to her again to start <EntityLink ref={refs.darkWhispersInTheSwamp} {registry} prose hideFallbackIcon />, or <a class="c-link" href={base + '/start/#next'}>see what else you can do at camp</a>.</p>
    <GuideImage src={aradia} title="Aradia Stormweaver" alt="Aradia stands between the campfire and a red tent." width={1600} height={900} />
  </Section>
{:else if refs?.slug === 'a-frosty-brew'}
  <Section id="directions" title="Before leaving Oakenvale">
    <p><EntityLink ref={refs.frosthollowFarm} {registry} prose hideFallbackIcon /> is in the northwest of <EntityLink ref={refs.coalwayWoods} {registry} prose hideFallbackIcon />, in a level 15–30 area. Buy the <EntityLink ref={refs.frosthollowHops} {registry} prose hideFallbackIcon label="hops" /> from <EntityLink ref={refs.edda} {registry} prose hideFallbackIcon /> at the farm and return to <EntityLink ref={refs.thorneAmbercask} {registry} prose hideFallbackIcon label="Thorne" /> in <EntityLink ref={refs.oakenvale} {registry} prose hideFallbackIcon />. Turn in this quest to unlock <EntityLink ref={refs.aBiteInTheBrew} {registry} prose hideFallbackIcon />.</p>
  </Section>
{:else if refs?.slug === 'a-bite-in-the-brew'}
  <Section id="directions" title="Look for red mushrooms">
    <p>From the statue beside the cooking fire in <EntityLink ref={refs.oakenvale} {registry} prose hideFallbackIcon />, head southeast. Check the grass beside the rocks for a red cap with pale spots and sparks. A marker can hold a different plant. Check the name before gathering and try another nearby spot if necessary.</p>
    <p>Choose "Take All" after each pick. Return to <EntityLink ref={refs.thorneAmbercask} {registry} prose hideFallbackIcon label="Thorne" /> once you have three <EntityLink ref={refs.embercap} {registry} prose hideFallbackIcon label="Embercaps" />.</p>
    <a class="c-link" href={base + '/skills/herbalism/#getting-started'}>See the mushroom and the photographed spot</a>
  </Section>
{:else if refs?.slug === 'a-taste-from-afar'}
  <Section id="directions" title="Find Edric Waylan">
    <p>Head southeast from <EntityLink ref={refs.oakenvale} {registry} prose hideFallbackIcon /> toward the road to <EntityLink ref={refs.chillwindHeights} {registry} prose hideFallbackIcon /> and the <EntityLink ref={refs.sylvanThickets} {registry} prose hideFallbackIcon />. Buy the <EntityLink ref={refs.moondewPod} {registry} prose hideFallbackIcon label="pods" /> from <EntityLink ref={refs.edricWaylan} {registry} prose hideFallbackIcon /> at <EntityLink ref={refs.edricWaylansCamp} {registry} prose hideFallbackIcon label="his camp" />. Take them back to <EntityLink ref={refs.thorneAmbercask} {registry} prose hideFallbackIcon label="Thorne" />.</p>
  </Section>
{:else if refs?.slug === 'secrets-behind-bars'}
  <Section id="directions" title="Open the locked gate">
    <p>A pressure plate opens the gate in the <EntityLink ref={refs.castleRuins} {registry} prose hideFallbackIcon />. It is in a room on the upper floor, almost exactly above the gate.</p>
    <p>From the gate, head southeast through the ruins to the wide stairs and go up. Then follow the hallway northwest. The room is on the left and has a burning torch on a stand. The plate looks just like the rest of the floor, so walk through the middle of the room. This also completes the objective.</p>
    <a class="c-link" href={spotOnMap(questSpots.castlePlate)}>Show the pressure plate on the map</a>
    <p>The gate closes again when you leave the ruins. To open it from this side, step on the plate again or use a <EntityLink ref={refs.skeletonKey} {registry} prose hideFallbackIcon />, which uses up the key. From the other side, it opens when you walk up to it.</p>
  </Section>
{:else if refs?.slug === 'descent-into-darkness'}
  <Section id="directions" title="Enter the dungeons">
    <p>Go through the gate that you opened in <EntityLink ref={refs.previous} {registry} prose hideFallbackIcon label="the last quest" /> and into the <EntityLink ref={refs.castleDungeons} {registry} prose hideFallbackIcon />. <EntityLink ref={refs.lysander} {registry} prose hideFallbackIcon label="Lysander" /> comes with you.</p>
    <p>If the gate is closed, step on the pressure plate on the upper floor again.</p>
    <a class="c-link" href={spotOnMap(questSpots.castlePlate)}>Show the pressure plate on the map</a>
  </Section>
{:else if refs?.slug === 'the-sealed-chambers'}
  <Section id="directions" title="Open the chamber gate">
    <p>Once you have this quest, walk over a certain spot in the <EntityLink ref={refs.castleDungeons} {registry} prose hideFallbackIcon />. This opens the gate to the chamber, which is further south.</p>
    <a class="c-link" href={spotOnMap(questSpots.chamberGate)}>Show the spot on the map</a>
    <p>The gate closes again when you leave the dungeons. Walk over the same spot to open it again.</p>
  </Section>
{:else if refs?.slug === 'the-maw-revealed'}
  <Section id="directions" title="Place the bait first">
    <p>Use the Deadfall Bait Stone. <EntityLink ref={refs.gorehide} {registry} prose hideFallbackIcon /> only appears after that, right beside the stone.</p>
    <a class="c-link" href={spotOnMap(questSpots.baitStone)}>Show the bait stone on the map</a>
    <p>If you have to retreat, use the stone again.</p>
  </Section>
{:else if refs?.slug === 'up-up-and-away'}
  <Section id="directions" title="Get up to the observatory">
    <ol class="c-steps c-groups" role="list">
      <li class="c-stack">
        <h3>Take the crate and the potions</h3>
        <p>Pick up the supply crate near <EntityLink ref={refs.tibbick} {registry} prose hideFallbackIcon />. Then open the crate of potions beside it for 2 <EntityLink ref={refs.potion} {registry} prose hideFallbackIcon label="Strong Potions of Speed" />. They are with the quest items in your bag.</p>
        <a class="c-link" href={spotOnMap(questSpots.supplyCrate)}>Show the crate on the map</a>
      </li>
      <li class="c-stack">
        <h3>Climb the floating rocks</h3>
        <p>Use the Runestone near the crate to get to the first rock. Jump from rock to rock until you reach the next Runestone, and use that one too. Then look for the third Runestone to get further up.</p>
        <p>Save your 2 potions for the long jumps. A potion makes you 90% faster for 30 seconds. Drink one, then sprint and jump.</p>
        <p class="spots">Runestones on the map: <a class="c-link" href={spotOnMap(questSpots.firstRunestone)}>First</a> <a class="c-link" href={spotOnMap(questSpots.secondRunestone)}>Second</a> <a class="c-link" href={spotOnMap(questSpots.thirdRunestone)}>Third</a></p>
      </li>
      <li class="c-stack">
        <h3>Deliver the crate</h3>
        <p>Put the crate down at <EntityLink ref={refs.observatory} {registry} prose hideFallbackIcon /> and turn in the quest with <EntityLink ref={refs.caelum} {registry} prose hideFallbackIcon />.</p>
        <a class="c-link" href={spotOnMap(questSpots.crateDelivery)}>Show the delivery spot on the map</a>
      </li>
    </ol>
  </Section>
{:else if refs?.slug === 'carvings-in-the-deep'}
  <Section id="directions" title="Where to find the shards">
    <p>Kill <EntityLink ref={refs.stalker} {registry} prose hideFallbackIcon label="Mandrith Stalkers" /> in <EntityLink ref={refs.rift} {registry} prose hideFallbackIcon /> until you have 6 shards. More than half of them drop one. Then go back to <EntityLink ref={refs.darian} {registry} prose hideFallbackIcon />. You don't need to return to the spider mine for this quest.</p>
  </Section>
{:else if refs?.slug === 'the-final-pour'}
  <Section id="directions" title="Find the brewing cask">
    <p>The three objectives point to the same cask just southwest of <EntityLink ref={refs.thorneAmbercask} {registry} prose hideFallbackIcon label="Thorne" /> in <EntityLink ref={refs.oakenvale} {registry} prose hideFallbackIcon />. Check the name on each interaction prompt against your active objective. Return to Thorne once all three objectives are complete.</p>
  </Section>
{/if}

<style>
  .spots { display: flex; flex-wrap: wrap; gap: .25rem .9rem; }
</style>
