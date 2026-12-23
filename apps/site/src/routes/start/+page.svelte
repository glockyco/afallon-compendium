<script lang="ts">
  import { base } from '$app/paths';
  import { change, journal, storageWarning, toggleStop } from '$lib/itinerary';
  import { spotOnMap } from '$lib/map-links';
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
  function toggle(id: string) {
    change((value) => ({ ...value, done: value.done.includes(id) ? value.done.filter((v) => v !== id) : [...value.done, id] }));
  }
  function move(index: number) {
    change((value) => {
      const stops = value.stops.slice();
      stops.splice(index - 1, 0, ...stops.splice(index, 1));
      return { ...value, stops };
    });
  }
</script>

<SeoHead title="Getting Started | Afallon Compendium" description="Choose a class, follow an Oakenvale quest and learn the basics of gathering, crafting and travel in Afallon." />
<PageShell registry={data.registry} release={data.release} crumbs={[{ label: 'Compendium', href: base + '/' }, { label: 'Getting Started' }]}>
  <article class="reader-tool c-sections">
    <header class="c-stack">
      <h1>Getting started</h1>
      <p>Pick a goal or follow this route from Oakenvale. Your checklist and saved map stops stay in this browser. You don’t need a game save.</p>
      <div class="links"><a class="c-link" href={base + '/planner/'}>Character planner</a><a class="c-link" href={base + '/progress/'}>Read a character save</a><a class="c-link" href="#skills">Profession guides</a><a class="c-link" href="#stops">My stops ({$journal.stops.length})</a></div>
      {#if $storageWarning}<p role="status">{$storageWarning}</p>{/if}
    </header>
    <section class="c-groups">
      <h2>First Steps <span aria-live="polite">{tasks.filter((task) => $journal.done.includes(task.id)).length} of {tasks.length} complete</span></h2>
      {#each tasks as task}
        <div class="task c-stack">
          <label><input type="checkbox" checked={$journal.done.includes(task.id)} on:change={() => toggle(task.id)} />{task.name}</label>
          <p>{task.text}</p>
          <div class="links">{#each task.links as link}<a class="c-link" href={base + '/' + link[1]}>{link[0]}</a>{/each}</div>
        </div>
      {/each}
    </section>
    <section class="c-stack" id="skills">
      <h2>Profession Guides</h2>
      <div class="links">{#each ['Fishing','Mining','Herbalism','Metallurgy','Smithing','Alchemy','Cooking','Tailoring'] as name}
        <a class="c-link" href={base + '/skills/' + name.toLowerCase() + '/#getting-started'}>{name}</a>
      {/each}</div>
    </section>
    <section class="c-stack" id="stops">
      <h2>My Stops</h2>
      {#each $journal.stops as stop, i (stop.id)}
        <div class="links"><a class="c-link" href={spotOnMap(stop.id)}>{i+1}. {stop.label}</a>
          {#if i}<button type="button" on:click={() => move(i)}>Move up</button>{/if}
          <button type="button" on:click={() => toggleStop(stop)}>Remove</button>
        </div>
      {:else}
        <p>Select a spot on the <a class="c-link" href={base + '/map/'}>interactive map</a> and choose <strong>Save Stop</strong> to add it here.</p>
      {/each}
    </section>
  </article>
</PageShell>
<style>
  .task { padding-inline-start: 2.2rem; }
  .task label { display: flex; align-items: center; gap: .85rem; margin-inline-start: -2.2rem; font-weight: 700; font-size: 1.1rem; color: var(--c-text-strong); cursor: pointer; }
  input { width: 1.35rem; height: 1.35rem; flex: none; accent-color: var(--c-accent); }
  span { display: inline-block; font: 400 .9rem/1.5 system-ui; color: var(--c-text-soft); margin-inline-start: .5rem; }
  .links { display: flex; flex-wrap: wrap; align-items: center; gap: var(--c-space-caption) 1.2rem; }
  .links a { padding-block: .2rem; }
  section { border-top: 1px solid var(--c-line); padding-top: var(--c-space-section); }
</style>
