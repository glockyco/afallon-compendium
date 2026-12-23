<script lang="ts">
  import { base } from '$app/paths';
  import PageShell from '$lib/PageShell.svelte';
  import SeoHead from '$lib/SeoHead.svelte';
  import type { PageData } from './$types';
  export let data: PageData;
  const tasks = [
    { id: 'class', name: 'Choose a class', text: 'Compare starting abilities and gear. Check which weapon fits your class before spending gold.', links: [['Classes','classes/'],['Equipment','items/?itemType=WEAPON'],['Combat','mechanics/combat/']] },
    { id: 'quest', name: 'Pick up a quest in Oakenvale', text: 'Find Thorne Ambercask and gather three Embercaps. Use the map link under the objective to stay near town.', links: [['A Bite in the Brew','quests/a-bite-in-the-brew/'],['Quest list','quests/']] },
    { id: 'craft', name: 'Make your first item', text: 'Try a Bolt of Linen or gather Iron Ore and turn it into an Iron Bar. Check the materials for a whole batch before leaving town.', links: [['Tailoring','skills/tailoring/#getting-started'],['Mining','skills/mining/#getting-started'],['Metallurgy','skills/metallurgy/#getting-started'],['Crafting planner','plan/']] },
    { id: 'travel', name: 'Explore beyond town', text: 'Look for flight masters and check the available routes. At Lake Thaldrin, buy a rod and bait from Fenric Doryn and try the fishing holes.', links: [['Flights','mechanics/travel/#finding-flights'],['Fishing','skills/fishing/#getting-started'],['Map','map/']] },
    { id: 'party', name: 'Invite adventurers', text: 'Learn how to meet recruits and form a party before taking on a dungeon.', links: [['Invitations','mechanics/adventurers/#meeting-and-inviting'],['Dungeon parties','mechanics/adventurers/#dungeon-finder-parties'],['Places','places/']] },
    { id: 'level', name: 'Plan your next levels', text: 'Check when you earn talent points, then review the requirements for Heroic Tier.', links: [['Talent points','mechanics/character-progression/#talent-points'],['Heroic Tier','mechanics/heroic-tier/#entering']] },
  ];
</script>

<SeoHead title="Getting Started | Afallon Compendium" description="Choose a class, follow an Oakenvale quest and learn the basics of gathering, crafting and travel in Afallon." />
<PageShell registry={data.registry} release={data.release} crumbs={[{ label: 'Compendium', href: base + '/' }, { label: 'Getting Started' }]}>
  <article class="reader-tool c-sections">
    <header class="c-stack">
      <h1>Getting started</h1>
      <p>Pick a goal or follow this route from Oakenvale.</p>
      <a class="c-link" href="#skills">Profession guides</a>
    </header>
    <section class="c-groups">
      <h2>First steps</h2>
      <ol class="c-steps c-groups" role="list">
      {#each tasks as task}
        <li class="c-stack" id={task.id}>
          <h3>{task.name}</h3>
          <p>{task.text}</p>
          <div class="links">{#each task.links as link}<a class="c-link" href={base + '/' + link[1]}>{link[0]}</a>{/each}</div>
        </li>
      {/each}
      </ol>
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
