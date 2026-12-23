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
  // Gaps explain what readers can and cannot find on the site, not how its data was built.
  const GAPS: Record<CoverageGap, { title: string; text: string }> = {
    itemWithoutSource: {
      title: 'Items Without a Known Source',
      text: 'We do not know how players can get these items. Their pages do not list a creature, merchant, quest, recipe, or other source.',
    },
    itemAdventurerOnly: {
      title: 'Items Only Adventurers Can Get',
      text: 'Adventurers can take these items as gear, but no known player source gives them.',
    },
    npcWithoutLocation: {
      title: 'NPCs Without a Map Location',
      text: 'These NPCs have no known map location yet.',
    },
    npcWithoutLevel: {
      title: 'NPCs Without a Level',
      text: 'These NPCs have a map location but no known fixed level. Adventurers and companions match the player level.',
    },
    placeWithoutMap: {
      title: 'Places Without a Map',
      text: 'These places have no map here yet, so their NPCs and objects cannot appear as map markers.',
    },
    unresolvedReference: {
      title: 'Names Without a Separate Page',
      text: 'An effect or condition can be known even when it has no separate page. The names under each entry show what it refers to.',
    },
    recipeWithoutTeacher: {
      title: 'Recipes Without a Known Teaching Item',
      text: 'These recipes are not learned by default, and we do not know which item teaches them. Other game actions may still teach them.',
    },
    recipeWithoutProduct: {
      title: 'Recipes Without a Product',
      text: 'These recipes do not make a known item, but you can still find them on their skill pages.',
    },
  };

  let hideConditions = false;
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
      {@const pages = gap.gap === 'unresolvedReference' && hideConditions
        ? gap.pages.filter(page => !review.conditionsByKey[page.key ?? '']) : gap.pages}
      <Card title={GAPS[gap.gap].title} count={gap.pages.length}>
        <p class="text">{GAPS[gap.gap].text}</p>
        {#if gap.gap==='unresolvedReference'}
          <label><input type="checkbox" bind:checked={hideConditions} /> Hide pages with only condition names ({gap.pages.length - review.conditionOnly} left)</label>
          <p class="text">For {review.conditionOnly} pages, every such name is a condition. Challenge Progress counts stacks in a challenge. "60 or more" includes higher totals, while "15 stacks" asks for exactly 15. Night Active checks the game's night effect. Rare Area checks a temporary effect, so standing in the area alone may be insufficient.</p>
        {:else if gap.gap==='npcWithoutLocation'}
          <p class="text">{review.eventNpcs} have a summon, spawn event or dialogue recorded. Follow the links on their pages before searching for a fixed spawn.</p>
        {:else if gap.gap==='itemWithoutSource'}
          <p class="text">{review.lists} appear on loot lists with no confirmed way to roll those lists.</p>
        {:else if gap.gap==='recipeWithoutTeacher'}
          <p class="text">For {review.alternatives} of these recipes you can get the finished item another way. Check the alternatives below before buying materials.</p>
          {#if data.coverage.buildId==='27015156'}<p class="text">Slippers of Speed has a crafting recipe. We could not confirm how to learn it.</p>{/if}
        {:else if gap.gap==='recipeWithoutProduct' && data.coverage.buildId==='27015156'}
          <p class="text">Demonic Bulwark Looted has no ingredients, crafting station or output in this build.</p>
        {:else if gap.gap==='npcWithoutLevel' && data.coverage.buildId==='27015156'}
          <p class="text">All seven merchant records have a base range of 100–100 in this build. Their encounter levels are unconfirmed. You do not need to use 100 as a shopping requirement.</p>
        {/if}
        {#if pages.length}
          <ul class="pages">{#each expanded[gap.gap] ? pages : pages.slice(0, INITIAL_ROWS) as page}<li><EntityLink ref={page} registry={data.registry} />{#if review.notes[gap.gap+'/'+page.key]}<small>{review.notes[gap.gap+'/'+page.key]}</small>{/if}</li>{/each}</ul>
          {#if !expanded[gap.gap] && pages.length > INITIAL_ROWS}
            <button class="show-more" type="button" on:click={() => expanded = { ...expanded, [gap.gap]: true }}>Show {formatNumber(pages.length - INITIAL_ROWS)} More</button>
          {/if}
        {/if}
      </Card>
    {/each}
  </div>
</PageShell>

<style>
  label { display: block; margin-bottom: .9rem; cursor: pointer; }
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
