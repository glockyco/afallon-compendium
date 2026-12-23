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
  let stock: Record<string, number> = {};
  let invalid: Record<string, boolean> = {};
  $: invalidStock = result.rows?.some(({key}) => invalid[key] && key !== target);
  let mounted = false;
  onMount(() => { mounted = true; });
  $: if (mounted) {
    slug = $page.url.searchParams.get('item') ?? 'linen-warding-hem';
    quantity = Number($page.url.searchParams.get('quantity') ?? '1');
  }
  $: target = products.find(({ ref }) => ref.key && ref.slug === slug)?.ref.key;
  function calculate(key: string | null | undefined, count: number, owned: Record<string, number>) {
    if (!key) return { error: 'Choose a product available in this release.' };
    if (!Number.isInteger(count) || count < 1 || count > 9999) return { error: 'Choose a quantity from 1 to 9,999.' };
    try { return { rows: plan(data.catalog, key, count, owned) }; }
    catch (e) { return { error: e instanceof Error ? e.message : 'Cannot calculate this recipe.' }; }
  }
  $: result = calculate(target, quantity, stock);
</script>
<SeoHead title="Crafting Planner | Afallon Compendium" description="Calculate ingredients, quantities and crafting steps for Afallon recipes." />
<PageShell {registry} release={data.release} crumbs={[{ label: 'Compendium', href: base + '/' }, { label: 'Crafting Planner' }]}>
  <article class="c-sections reader-tool">
    <header class="c-stack">
      <h1>Crafting Planner</h1>
      <p>Choose how many finished items you want. Enter materials you already have to reduce the shopping list.</p>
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
        <p>Include any intermediate items you have. Shared ingredients are totaled across recipes.</p>
        {#each result.rows.filter((row) => row.key !== target) as row (row.key)}
          <div class="supply">
            <div class="c-stack">
              <strong><EntityLink ref={row.item.ref} {registry} /> × {row.total}</strong>
              {#if !row.item.formula && row.missing}
                {#each row.item.vendors as sale}
                  <p><EntityLink ref={sale.seller} {registry} /> · {sale.amount * row.missing} {nameOf(sale.currency)}{sale.conditional ? ' (conditions apply)' : ''}</p>
                {:else}
                  <p>{row.item.source || 'No known source in this release.'}</p>
                {/each}
                {#if row.item.mapped}<a class="c-link" href={itemOnMap(row.key)}>Find sources on the map</a>{/if}
              {/if}
            </div>
            <label>Owned<input aria-label={'Owned ' + nameOf(row.item.ref)} type="number" min="0" placeholder="0" value={stock[row.key] ?? ''}
              on:input={(event) => { const input = event.currentTarget;
                invalid[row.key] = !input.validity.valid || !Number.isSafeInteger(Number(input.value));
                if (!invalid[row.key]) stock[row.key] = Number(input.value); }} /></label>
            {#if invalid[row.key]}<span role="alert">Use a whole number of 0 or more.</span>
            {:else if !invalidStock}<strong>{row.item.formula ? 'Make' : 'Get'} {row.missing}</strong>{/if}
          </div>
        {/each}
      </section>
      {#if !invalidStock}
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
      {/if}
      <div class="inputs">
        <a class="c-link" href={base + '/plan/?item=' + encodeURIComponent(slug) + '&quantity=' + quantity}>Link to this batch without inventory</a>
        <button type="button" on:click={() => { stock = {}; invalid = {}; }}>Clear Stock</button>
      </div>
    {/if}
  </article>
</PageShell>
<style>
  .inputs, .supply { display: grid; grid-template-columns: minmax(0, 1fr) 7rem; gap: var(--c-space-block); align-items: center; }
  .supply { grid-template-columns: minmax(0, 1fr) 6rem 6rem; padding-block: var(--c-space-block); border-top: 1px solid var(--c-line); }
  input:invalid { border-color: var(--c-danger); }
  @media(max-width: 36rem) {
    .supply { grid-template-columns: 1fr auto; }
    .supply > div { grid-column: 1/-1; }
    .inputs { grid-template-columns: minmax(0, 1fr); }
  }
</style>
