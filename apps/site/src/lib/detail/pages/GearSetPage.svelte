<script lang="ts">
  import { base } from '$app/paths';
  import type { GearSetPiece, PublicGearSet, PublicKindEntry } from '@afallon/contracts/public';
  import EntityLink from '../../EntityLink.svelte';
  import Price from '../../Price.svelte';
  import Requirements from '../../Requirements.svelte';
  import { formatNumber, nameOf, signedAmount } from '../../format';
  import AnswerCard from '../AnswerCard.svelte';
  import DetailFrame from '../DetailFrame.svelte';
  import FactsCard from '../FactsCard.svelte';
  import { lineHref, summaryText, type SetSources, type SummaryLine } from '../item-sources';
  import { planColumns, type RelationColumn } from '../relation-table';
  import RelationTable from '../RelationTable.svelte';
  import Section from '../Section.svelte';
  import Sections from '../Sections.svelte';
  import SummaryValue from '../SummaryValue.svelte';
  import TitleBlock from '../TitleBlock.svelte';

  export let document: PublicGearSet;
  export let registry: PublicKindEntry[];
  export let pieceSources: SetSources = { sellers: [], pieces: {} };

  $: pieceCount = document.pieces.length;
  $: sideFacts = document.tiers.length ? [{ label: 'Bonus tiers', value: formatNumber(document.tiers.length), href: '#set-bonuses' }] : [];
  $: sourcesOf = (row: GearSetPiece) => pieceSources.pieces[row.item.key ?? ''];
  // The sections that a source line names are on the page of the piece.
  function sourceHref(row: GearSetPiece, entry: SummaryLine): string | undefined {
    const href = lineHref(entry, registry, base);
    return href?.startsWith('#') && row.item.key !== null ? `${base}/items/${row.item.slug}/${href}` : href;
  }
  $: columns = [
    { id: 'item', label: 'Piece', value: (row) => nameOf(row.item), sort: (row) => nameOf(row.item) },
    { id: 'type', label: 'Type', value: (row) => row.type, sort: (row) => row.type ?? '' },
    { id: 'price', label: 'Price', numeric: true, value: (row) => sourcesOf(row)?.price?.amount, sort: (row) => sourcesOf(row)?.price?.amount },
    { id: 'source', label: 'How to Get It', value: (row) => sourcesOf(row)?.routes.map(summaryText).join() || undefined },
  ] satisfies RelationColumn<GearSetPiece>[];
  $: plan = planColumns(columns, document.pieces);
</script>

<article class="detail-page">
  <DetailFrame>
    <div slot="head">
      <TitleBlock name={document.ref.name} typeLine={document.type ? `${document.type} Gear Set` : 'Gear Set'} {registry} />
    </div>

    <div slot="answer">
      <AnswerCard title="Set Bonuses" id="set-bonuses">
        {#if document.description}<p class="description">{document.description}</p>{/if}
        {#if document.tiers.length}
          <p>You keep the earlier bonuses when you add pieces. Two of the same piece count once.</p>
          <ul class="tiers">
            {#each document.tiers as tier}
              <li><strong>{formatNumber(tier.equipped)} {tier.equipped === 1 ? 'piece' : 'pieces'}</strong>
                <span>{#each tier.stats as stat, index}{index ? ', ' : ''}{signedAmount(stat.amount, stat.isPercent)} <EntityLink ref={stat.stat} {registry} />{/each}</span></li>
            {/each}
          </ul>
        {:else}<p>This set has no bonus.</p>{/if}
      </AnswerCard>
    </div>

    <svelte:fragment slot="side">
      <FactsCard facts={sideFacts} title="At a Glance" />
    </svelte:fragment>
    <Sections>
      <Section id="pieces" title="Pieces" count={pieceCount}>
        {#if pieceSources.sellers.length}
          <ul class="sellers">{#each pieceSources.sellers as seller}<li><EntityLink ref={seller.counterpart} {registry} />{' '}sells every piece{#if seller.requirements.length}{' · '}<Requirements requirements={seller.requirements} {registry} />{/if}</li>{/each}</ul>
        {/if}
        <RelationTable columns={plan.columns} rows={document.pieces} label="Pieces">
          <svelte:fragment slot="cell" let:row let:column>
            {#if column === 'item'}<EntityLink ref={row.item} {registry} />
            {:else if column === 'type' && row.type}{row.type}
            {:else if column === 'price'}{@const price = sourcesOf(row)?.price}{#if price}<Price {price} showName />{/if}
            {:else if column === 'source'}{#each sourcesOf(row)?.routes ?? [] as entry}<span class="source"><span class="route">{entry.label}:</span>{' '}<SummaryValue {entry} {registry} href={sourceHref(row, entry)} /></span>{/each}{/if}
          </svelte:fragment>
        </RelationTable>
      </Section>
    </Sections>
  </DetailFrame>
</article>

<style>
  .sellers { display: grid; gap: .35rem; margin: 0; padding: 0; list-style: none; }
  .source { display: block; }
  .source + .source { margin-top: .25rem; }
  .route { color: var(--c-text-dim); }
  .description { color: var(--c-text-dim); line-height: 1.5; }
  .tiers { display: grid; gap: .6rem; list-style: none; padding: 0; margin: 0; }
  .tiers li { display: grid; gap: .15rem; border-bottom: 1px solid var(--c-line-soft); padding-bottom: .6rem; }
  .tiers li:last-child { border-bottom: 0; padding-bottom: 0; }
  .tiers strong { color: var(--c-text-strong); }
</style>
