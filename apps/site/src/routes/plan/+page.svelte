<script lang="ts">
  import { base } from '$app/paths';
  import { onMount } from 'svelte';
  import { page } from '$app/stores';
  import PageShell from '$lib/PageShell.svelte';
  import SeoHead from '$lib/SeoHead.svelte';
  import EntityLink from '$lib/EntityLink.svelte';
  import { plan } from '$lib/craft-plan';
  import { entityOnMap, itemOnMap } from '$lib/map-links';
  import { nameOf } from '$lib/format';
  import type { PageData } from './$types';
  export let data: PageData;
  $: registry = data.registry;
  $: products = Object.values(data.catalog).filter((row) => row.formula).sort((a,b) => nameOf(a.ref).localeCompare(nameOf(b.ref)));
  let slug = 'linen-warding-hem';
  let quantity = 1;
  let mounted = false;
  onMount(() => { mounted = true; });
  $: if (mounted) {
    slug = $page.url.searchParams.get('item') ?? 'linen-warding-hem';
    quantity = Number($page.url.searchParams.get('quantity') ?? '1');
  }
  $: target = products.find(({ ref }) => ref.key && ref.slug === slug)?.ref.key;
  function calculate(key: string | null | undefined, count: number) {
    if (!key) return { error: 'Choose a product available in this release.' };
    if (!Number.isInteger(count) || count < 1 || count > 9999) return { error: 'Choose a quantity from 1 to 9,999.' };
    try { return { rows: plan(data.catalog, key, count) }; }
    catch (e) { return { error: e instanceof Error ? e.message : 'Cannot calculate this recipe.' }; }
  }
  $: result = calculate(target, quantity);
</script>
<SeoHead title="Crafting Planner | Afallon Compendium" description="Calculate ingredients, quantities and crafting steps for Afallon recipes." />
<PageShell {registry} release={data.release} crumbs={[{ label: 'Compendium', href: base + '/' }, { label: 'Crafting Planner' }]}>
  <article class="c-sections reader-tool">
    <header class="c-stack">
      <h1>Crafting Planner</h1>
      <p>Choose how many finished items you want.</p>
    </header>
    <div class="inputs">
      <label>Product<select bind:value={slug}>
        {#if !target}<option value={slug}>Choose a recipe</option>{/if}
        {#each products as product}{#if product.ref.key}<option value={product.ref.slug}>{product.ref.name}</option>{/if}{/each}
      </select></label>
      <label>Quantity<input type="number" min="1" max="9999" bind:value={quantity} /></label>
    </div>
    {#if result.error}
      <p role="alert">{result.error}</p>
    {:else if result.rows}
      <section class="c-stack">
        <h2>Materials</h2>
        <p>Shared ingredients are totaled across recipes.</p>
        {#each result.rows.filter((row) => row.key !== target) as row (row.key)}
          <div class="supply">
            <div class="c-stack">
              <strong><EntityLink ref={row.item.ref} {registry} /></strong>
              {#if !row.item.formula && row.total}
                {#each row.item.vendors as sale}
                  <p><EntityLink ref={sale.seller} {registry} /> · {sale.amount * row.total} {nameOf(sale.currency)}{sale.conditional ? ' (conditions apply)' : ''}</p>
                {:else}
                  <p>{row.item.source || 'No known source in this release.'}</p>
                {/each}
                {#if row.item.mapped}<a class="c-link" href={itemOnMap(row.key)}>Find sources on the map</a>{/if}
              {/if}
            </div>
            <strong>{row.item.formula ? 'Make' : 'Get'} {row.total}</strong>
          </div>
        {/each}
      </section>
      <section class="c-stack" aria-live="polite">
        <h2>Craft in This Order</h2>
        <ol class="c-steps c-groups" role="list">
          {#each result.rows as row}
            {@const recipe = row.item.formula}
            {#if recipe && row.batches}
              <li class="c-stack">
                <h3>{nameOf(row.item.ref)} × {row.batches}</h3>
                <p>{#if recipe.skill}<EntityLink ref={recipe.skill} {registry} /> {recipe.level ?? ''}{/if}
                  {#if recipe.station}{' · '}<EntityLink ref={recipe.station} {registry} />
                    {#if recipe.station.key}{' · '}<a class="c-link" href={entityOnMap(recipe.station.key)}>Find station</a>{/if}
                  {/if}
                </p>
                <p>{row.batches * recipe.output} produced{row.spare ? ' · ' + row.spare + ' extra' : ''}{recipe.xp !== undefined ? ' · ' + recipe.xp + ' base XP per craft before level adjustments' : ''}</p>
                {#if !recipe.known}
                  {#each recipe.teachers as teacher}<p>Learn from <EntityLink ref={teacher} {registry} /></p>
                  {:else}<p>How to learn this recipe is unknown.</p>{/each}
                {/if}
              </li>
            {/if}
          {/each}
        </ol>
      </section>
      <div class="inputs">
        <a class="c-link" href={base + '/plan/?item=' + encodeURIComponent(slug) + '&quantity=' + quantity}>Link to this batch</a>
      </div>
    {/if}
  </article>
</PageShell>
<style>
  label { display: grid; gap: var(--c-space-caption); color: var(--c-text-soft); }
  input, select {
    min-width: 0; width: 100%; padding: .6rem; color: var(--c-text-strong); background: var(--c-surface-1);
    border: 1px solid var(--c-line-strong); border-radius: var(--c-radius-sm); min-height: 44px; font: inherit;
  }
  .inputs, .supply { display: grid; grid-template-columns: minmax(0, 1fr) 7rem; gap: var(--c-space-block); align-items: center; }
  .supply { grid-template-columns: minmax(0, 1fr) auto; padding-block: var(--c-space-block); border-top: 1px solid var(--c-line); }
  input:invalid { border-color: var(--c-danger); }
  @media(max-width: 36rem) {
    .supply { grid-template-columns: 1fr auto; }
    .supply { align-items: start; }
    .inputs { grid-template-columns: minmax(0, 1fr); }
  }
</style>
