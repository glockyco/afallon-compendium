<script lang="ts">
  import { base } from '$app/paths';
  import type { CoverageGap } from '@afallon/contracts/public';
  import Card from '$lib/Card.svelte';
  import EntityHeader from '$lib/EntityHeader.svelte';
  import EntityLink from '$lib/EntityLink.svelte';
  import PageShell from '$lib/PageShell.svelte';
  import SeoHead from '$lib/SeoHead.svelte';
  import { formatNumber, readerNoun } from '$lib/format';
  import type { PageData } from './$types';
  export let data: PageData;

  const INITIAL_ROWS = 8;
  let expanded: Partial<Record<CoverageGap, boolean>> = {};
  // Gaps explain what readers can and cannot find on the site, not how its data was built. Names without a page of
  // their own concern only the links of the site, so they have no text here.
  const GAPS: Partial<Record<CoverageGap, { title: string; text: string }>> = {
    itemWithoutSource: {
      title: 'Items Without a Known Source',
      text: 'We do not know how players can get these items. Their pages do not list a creature, merchant, quest, recipe, or other source.',
    },
    itemAdventurerOnly: {
      title: 'Items Only Adventurers Can Get',
      text: "Adventurers can wear these items, but we don't know a way for players to get them.",
    },
    npcWithoutLocation: {
      title: 'NPCs Without a Map Location',
      text: "We don't know where these NPCs are.",
    },
    npcWithoutLevel: {
      title: 'NPCs Without a Level',
      text: 'These NPCs have a map location but no known fixed level. Adventurers and companions match the player level.',
    },
    placeWithoutMap: {
      title: 'Places Without a Map',
      text: 'These places have no map here yet.',
    },
    recipeWithoutTeacher: {
      title: 'Recipes Without a Known Teaching Item',
      text: 'These recipes are not learned by default, and we do not know which item teaches them. You may still learn them in another way.',
    },
    recipeWithoutProduct: {
      title: 'Recipes Without a Product',
      text: 'These recipes do not make a known item, but you can still find them on their skill pages.',
    },
  };

  $: coverage = data.coverage;
  $: review = data.review;
  $: kinds = new Map(data.registry.map((entry) => [entry.kind, entry]));
  $: crumbs = [{ label: 'Compendium', href: `${base}/` }, { label: 'Coverage' }];
  // Each entry is one short count, in alphabetical order of what it counts, so the grid reads as one list.
  $: published = [
    ...coverage.pages.flatMap((page) => {
      const kind = kinds.get(page.kind);
      return kind ? [{ noun: page.count === 1 ? readerNoun(kind.label) : readerNoun(kind.plural), count: page.count, href: `${base}/${kind.route}/` }] : [];
    }),
    { noun: coverage.placementCount === 1 ? 'map location' : 'map locations', count: coverage.placementCount, href: `${base}/map/` },
    { noun: coverage.mapCount === 1 ? 'map' : 'maps', count: coverage.mapCount, href: `${base}/map/` },
  ].sort((left, right) => left.noun.localeCompare(right.noun, 'en')).map((entry) => ({ label: `${formatNumber(entry.count)} ${entry.noun}`, href: entry.href }));
</script>

<SeoHead title="Data Coverage | Afallon Wiki" description="See what the Afallon Compendium covers for this game release, including known gaps in items, NPCs, places, and recipes." />

<PageShell registry={data.registry} {crumbs} release={data.release}>
  <EntityHeader name="Data Coverage" />
  <p class="intro">Explore what the compendium covers, and where an item, character, or place is still missing information.</p>

  <div class="c-stack">
    <Card title="What You Can Explore">
      <ul class="published">
        {#each published as entry (entry.label)}<li><a class="c-link" href={entry.href}>{entry.label}</a></li>{/each}
      </ul>
    </Card>

    {#each coverage.gaps as gap}
      {@const about = GAPS[gap.gap]}
      {#if about}
      <Card title={about.title} count={gap.pages.length}>
        <p class="text">{about.text}</p>
        {#if gap.gap==='npcWithoutLocation'}
          <p class="text">{review.eventNpcs} of them appear through a summon, an event or a dialogue. Their pages say how.</p>
        {:else if gap.gap==='itemWithoutSource'}
          <p class="text">{review.lists} are on loot lists that nothing drops.</p>
        {:else if gap.gap==='recipeWithoutTeacher'}
          <p class="text">For {review.alternatives} of these recipes you can get the finished item another way. Check the alternatives below before buying materials.</p>
          {#if data.coverage.buildId==='27015156'}<p class="text">Slippers of Speed has a crafting recipe. We could not confirm how to learn it.</p>{/if}
        {:else if gap.gap==='recipeWithoutProduct' && data.coverage.buildId==='27015156'}
          <p class="text">Demonic Bulwark Looted has no ingredients, crafting station or finished item.</p>
        {:else if gap.gap==='npcWithoutLevel' && data.coverage.buildId==='27015156'}
          <p class="text">We don't know the level of these seven merchants.</p>
        {/if}
        {#if gap.pages.length}
          <ul class="pages">{#each expanded[gap.gap] ? gap.pages : gap.pages.slice(0, INITIAL_ROWS) as page}<li><EntityLink ref={page} registry={data.registry} />{#if review.notes[gap.gap+'/'+page.key]}<small>{review.notes[gap.gap+'/'+page.key]}</small>{/if}</li>{/each}</ul>
          {#if !expanded[gap.gap] && gap.pages.length > INITIAL_ROWS}
            <button class="show-more" type="button" on:click={() => expanded = { ...expanded, [gap.gap]: true }}>Show {formatNumber(gap.pages.length - INITIAL_ROWS)} More</button>
          {/if}
        {/if}
      </Card>
      {/if}
    {/each}
  </div>
</PageShell>

<style>
  .intro { margin: 0 0 1.4rem; color: var(--c-text-dim); font-size: var(--c-text-body); line-height: 1.55; }
  .published { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 12rem), 1fr)); gap: .45rem 1rem; margin: 0; padding: 0; list-style: none; font-size: var(--c-text-body); }
  .text { margin: 0 0 .9rem; color: var(--c-text-dim); font-size: var(--c-text-body); line-height: 1.55; }
  .pages { columns: 16rem; column-gap: 1.5rem; margin: 0; padding: 0; list-style: none; font-size: var(--c-text-body); }
  small { display:block; font-size:var(--c-text-small); color:var(--c-text-soft); margin:.15rem 0 .45rem; }
  .pages li { break-inside: avoid; padding: .15rem 0; min-height: 1.5rem; }
  .published a { display: inline-flex; align-items: center; min-height: 1.5rem; }
  .show-more { display: block; margin-top: .8rem; padding: .5rem .75rem; border: 1px solid var(--c-line); border-radius: var(--c-radius-sm); background: var(--c-surface-2); color: var(--c-accent); cursor: pointer; font: inherit; font-size: var(--c-text-small); }
  .show-more:hover { border-color: var(--c-frame-hover); color: var(--c-accent-strong); }
</style>
