<script lang="ts">
  import { base } from '$app/paths';
  import EntityLink from '$lib/EntityLink.svelte';
  import PageShell from '$lib/PageShell.svelte';
  import SeoHead from '$lib/SeoHead.svelte';
  import type { PageData } from './$types';
  export let data: PageData;
  const SECTIONS = [['what-sells', 'What Sells'], ['prices', 'Prices'], ['selling', 'Selling'], ['buying', 'Buying and Bids']] as const;
</script>

<SeoHead title="Auction House | Afallon Compendium" description="What adventurers buy at the auction house in Afallon, how the suggested price changes, and what the deposit and the sale fee cost." />
<PageShell registry={data.registry} release={data.release} crumbs={[{ label: 'Compendium', href: base + '/' }, { label: 'Auction House' }]}>
  <article class="reader-tool c-sections">
    <header class="c-stack">
      <h1>Auction House</h1>
      <p>Talk to an <a class="c-link" href={base + '/map/?categories=auctioneer'}>auctioneer</a> to buy and sell. All auctioneers share one market. The other traders are <a class="c-link" href={base + '/mechanics/adventurers/#meeting-and-inviting'}>adventurers</a>, who gather, craft and trade while you play.</p>
      <nav class="links" aria-label="Auction House">
        {#each SECTIONS as [id, title]}<a class="c-link" href={'#' + id}>{title}</a>{/each}
      </nav>
    </header>
    <section class="c-stack" id="what-sells">
      <h2>What Sells</h2>
      <p>Adventurers buy only three kinds of goods. Anything else stays unsold, however cheap it is.</p>
      <h3>Gear</h3>
      <p>An adventurer buys a piece of gear that is better than the one they wear. They must be able to use it, so their class and level have to fit.</p>
      <h3>Food and Potions</h3>
      <ul class="goods">{#each data.goods.consumables as item (item.key)}<li><EntityLink ref={item} registry={data.registry} /></li>{/each}</ul>
      <h3>Materials</h3>
      <p>Adventurers buy materials for the things they craft themselves.</p>
      <table class="reader-table">
        <thead><tr><th>Material</th><th>Used For</th></tr></thead>
        <tbody>{#each data.goods.materials as { material, products } (material.key)}<tr><td><EntityLink ref={material} registry={data.registry} /></td><td>{#each products as product, index}{index ? ', ' : ''}<EntityLink ref={product} registry={data.registry} />{/each}</td></tr>{/each}</tbody>
      </table>
    </section>
    <section class="c-stack" id="prices">
      <h2>Prices</h2>
      <p>When you choose an item to sell, the auction house shows a suggested price. It goes down when many of the same item are for sale. It goes up when adventurers look for the item or buy it.</p>
      <p>Adventurers pay at most 35% more than the suggested price for materials, food and potions, and 30% more for gear. They also need enough gold, so expensive gear sells more slowly.</p>
    </section>
    <section class="c-stack" id="selling">
      <h2>Selling</h2>
      <p>You can have 30 auctions at a time. Each one lasts 12, 24 or 48 minutes. You pay a deposit when you start it, which depends on what a vendor pays for the same items.</p>
      <table class="reader-table">
        <thead><tr><th>Duration</th><th>Deposit</th></tr></thead>
        <tbody>
          <tr><td>12 minutes</td><td>15% of the vendor price</td></tr>
          <tr><td>24 minutes</td><td>30% of the vendor price</td></tr>
          <tr><td>48 minutes</td><td>60% of the vendor price</td></tr>
        </tbody>
      </table>
      <p>The deposit is at least 1 gold. You get it back when the items sell. You lose it when the auction runs out or when you cancel it.</p>
      <p>The auction house keeps 5% of every sale. Your gold and your unsold items go to your mailbox.</p>
      <p>You can't sell currency or quest items. You can't cancel an auction once someone has placed a bid.</p>
    </section>
    <section class="c-stack" id="buying">
      <h2>Buying and Bids</h2>
      <p>What you buy goes to your mailbox. You can open it at any mailbox.</p>
      <p>You can bid on gear and other items that don't stack, if the seller allows bids. Each new bid must be at least 5% higher than the last one. Your gold is held until the auction ends. If someone bids more, you get it back in your mailbox.</p>
    </section>
  </article>
</PageShell>

<style>
  .links { display: flex; flex-wrap: wrap; align-items: center; gap: var(--c-space-caption) 1.2rem; }
  .links a { padding-block: .2rem; }
  section { border-top: 1px solid var(--c-line); padding-top: var(--c-space-section); }
  .goods { display: flex; flex-wrap: wrap; gap: .5rem 1.25rem; margin: 0; padding: 0; list-style: none; }
  h3 { margin: 0; }
</style>
