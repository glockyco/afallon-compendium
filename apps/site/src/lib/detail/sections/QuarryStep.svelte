<script lang="ts">
  import { base } from '$app/paths';
  import type { PublicKindEntry } from '@afallon/contracts/public';
  import type { QuarryStepData } from '../../server/guide-refs';
  import EntityLink from '../../EntityLink.svelte';
  import { spotOnMap } from '../../map-links';
  import { camp } from '../../camp';
  import GuideImage from './GuideImage.svelte';
  import darian from './quarry/darian.webp';
  import hatchling from './quarry/hatchling.webp';
  import nest from './quarry/nest.webp';
  import burning from './quarry/burning-nest.webp';
  import web from './quarry/web.webp';
  import matriarch from './quarry/matriarch.webp';
  import barrel from './quarry/barrel.webp';
  import fuse from './quarry/fuse.webp';
  import path from './quarry/path.webp';
  import lysander from './quarry/lysander.webp';
  import reward from './quarry/reward.webp';

  export let step: QuarryStepData;
  export let registry: PublicKindEntry[];
  export let detail = false;
</script>

{#snippet quest()}
  {#if detail}"{step.quest.name}"{:else}<EntityLink ref={step.quest} {registry} prose hideFallbackIcon />{/if}
{/snippet}

{#if step.slug === 'web-of-danger'}
  <p>Look for <EntityLink ref={step.darian} {registry} prose hideFallbackIcon /> by the lantern at the open tent. Accept {@render quest()}. Darian joins your group and follows you.</p>
  <p>Head east past the campfire. Kill 6 <EntityLink ref={step.hatchling} {registry} prose hideFallbackIcon label="Orbweaver Hatchlings" />. Look for the pale skull markings on their backs. If you need more, keep following the torches.</p>
  <div class="pair">
    <GuideImage src={darian} title="Darian's tent" alt="Darian stands between a chest and the lantern at the tent entrance." width={1600} height={900} />
    <GuideImage src={hatchling} title="Orbweaver Hatchlings" alt="Small dark spiders with white markings near the campfire." width={1600} height={900} />
  </div>
  <p>At 6/6, finish the fight and talk to Darian on the trail. Choose "Web of Danger", then "Complete Quest". You can take the next quest right there.</p>
  <a class="c-link" href={base + '/mechanics/combat/'}>How combat works</a>
{:else if step.slug === 'wrath-of-the-matriarch'}
  <p>Accept {@render quest()} from <EntityLink ref={step.darian} {registry} prose hideFallbackIcon />. Head northeast from the nest. A second web blocks the rock arch beside a green glow. Interact with "Spider webs" and choose "Set fire" again.</p>
  <div class="pair">
    <GuideImage src={web} title="The web across the arch" alt="Flames spread across the white web blocking the passage." width={1600} height={900} />
    <GuideImage src={matriarch} title="Orbweaver Matriarch" alt="The large green spider towers over the hatchlings near the ruins." width={1600} height={900} />
  </div>
  <p>Once the way opens, head east through the arch. Kill the <EntityLink ref={step.matriarch} {registry} prose hideFallbackIcon />, the big green spider near the ruins. If Darian isn't beside you, retrace your steps toward the arch to turn in the quest.</p>
{:else if step.slug === 'explosive-escape'}
  <p>Take {@render quest()} from <EntityLink ref={step.darian} {registry} prose hideFallbackIcon />. The objective can turn green while the exit is still blocked. Head south from the Matriarch, past the torch. Look for a single sparkling barrel beside the brush. Use "Bomb" to pick up the <EntityLink ref={step.barrel} {registry} prose hideFallbackIcon />.</p>
  <div class="pair">
    <GuideImage src={barrel} title="Pick up the bomb" alt="Gold sparks rise from a dark wooden barrel beside the path." width={1600} height={900} />
    <GuideImage src={fuse} title="Light the fuse" alt="A lit barrel sits against the fallen rocks at the exit." width={1600} height={900} />
  </div>
  <p>Go back past the fight and head northeast to the sparkling rocks. Choose "Ignite bomb". Wait for the blast, then walk through the gap.</p>
  <p>Outside, follow the torches west past the glowing mushrooms to <EntityLink ref={step.camp} {registry} prose hideFallbackIcon />. Cross the campfire clearing. <EntityLink ref={step.lysander} {registry} prose hideFallbackIcon label="Lysander Blazeborn" /> stands to the right of the red and yellow tent entrance.</p>
  <div class="pair">
    <GuideImage src={path} title="The path to camp" alt="Torches and tall glowing mushrooms line the path out of the quarry." width={1600} height={900} />
    <GuideImage src={lysander} title="Lysander Blazeborn" alt="Lysander holds a curved staff beside the striped tent." width={1600} height={900} />
  </div>
  <a class="c-link" href={spotOnMap(camp.lysander)}>Show Lysander on the map</a>
  <div class:pair={detail}>
    <div class="c-stack">
      <p>Choose "Explosive Escape" in his quest list. Select one weapon, then "Complete Quest" for the weapon and 40 gold. The four quests pay 110 gold in total.</p>
      {#if detail}
        <p>Check for a gold border around your choice before you finish. You can <a class="c-link" href="#rewards">compare the three weapons below</a>.</p>
        <a class="c-link" href={base + '/start/#quest'}>Find Aradia by the fire</a>
      {/if}
    </div>
    {#if detail}
      <div class="reward">
        <GuideImage src={reward} title="Choose a weapon" alt="The selected sword has a gold border in the reward list above Complete Quest." width={525} height={750} />
      </div>
    {/if}
  </div>
{:else}
  <p>Accept {@render quest()} from <EntityLink ref={step.darian} {registry} prose hideFallbackIcon />. Continue east to the pointed rocks covered in webs. Look for glowing amber egg sacs at the base.</p>
  <div class="pair">
    <GuideImage src={nest} title="Orbweaver nest" alt="Amber egg sacs glow through webbing on the rocks." width={1600} height={900} />
    <GuideImage src={burning} title="The burning nest" alt="The sacs burn beside the torch on the trail." width={1600} height={900} />
  </div>
  <p>Interact with "Orbweaver nest" and choose "Set fire". When the sacs catch fire, turn in the quest with Darian before heading on.</p>
{/if}

<style>
  .pair {
    display: grid;
    align-items: start;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 17rem), 1fr));
    gap: var(--c-space-block);
  }
  .reward { max-width: 18rem; }
</style>
