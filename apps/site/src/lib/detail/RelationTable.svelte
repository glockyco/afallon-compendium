<script lang="ts" generics="Row">
  import { onMount, tick } from 'svelte';
  import Hint from '../Hint.svelte';
  import { KILL_CHANCE_HINT } from '../format';
  import { growingCount } from '../growing-count';
  import HowItWorks from './HowItWorks.svelte';
  import LootChanceHint from './LootChanceHint.svelte';
  import { sortRows, toggleSort, type SortState, type SortValue } from '../table';
  import { shownRowCount, type RelationColumn } from './relation-table';
  import { detailNavigation } from './detail-navigation';
  import { fragmentId } from './tab-state';

  import StaticMore from './StaticMore.svelte';
  /** The columns that `planColumns` keeps. The first column names the counterpart of the row. */
  export let columns: RelationColumn<Row>[];
  export let rows: Row[];
  /** The accessible name of the table. */
  export let label: string;
  /** Show labels beside each numeric value on phones when two adjacent numbers need different units. */
  export let mobileLabelNumbers = false;
  /** Align the name and the first two numeric columns to fixed shared tracks on phones. */
  export let mobileAlignedNumbers = false;
  /** The first sort order. Without it, rows keep their published order until a reader sorts them. */
  export let sort: SortState | undefined = undefined;
  /** The anchors that a row holds, such as the variants of an NPC that stand at a location. */
  export let rowAnchors: (row: Row) => readonly string[] = () => [];

  let expanded = false;
  // Hidden rows cost nothing until a reader reveals them: the table builds only the rows it shows, and builds revealed
  // rows in steps so that a long relation does not stall the page.
  const REVEAL_STEP = 100;
  const built = growingCount(shownRowCount(rows.length, false), REVEAL_STEP);
  let mounted = false;

  function sortValue(row: Row, id: string): SortValue {
    return columns.find((column) => column.id === id)?.sort?.(row);
  }

  $: sorted = sort ? sortRows(rows, sortValue, sort) : rows;
  $: shown = shownRowCount(sorted.length, expanded);
  $: if (mounted) built.growTo(shown);
  $: builtRows = sorted.slice(0, Math.min($built, shown));
  // An address can name a row that is not built yet. Its anchor waits beside the control that reveals the row, so every
  // fragment link has a target in the page, and without a script the browser lands at that control.
  $: waitingAnchors = sorted.slice(builtRows.length).flatMap((row) => rowAnchors(row));
  // A table with one row has nothing to order, so its headings are plain text.
  $: sortable = rows.length > 1;
  // By default a phone places up to two numeric values beside the name. Other fields become labeled detail lines.
  // With labels, every numeric value can sit in its own labeled cell, so all of them stay beside one another.
  $: besideName = columns.map((column, index) => index > 0 && (mobileLabelNumbers ? Boolean(column.numeric) : index <= 2 && columns.slice(1, index + 1).every((entry) => entry.numeric)));
  $: numberCount = Math.max(1, columns.filter((column, index) => index > 0 && besideName[index]).length);
  // A quantity plus a chance leaves too little room for names. Give the name the full first row and put both values
  // beneath it, retaining their relationship with the chance heading.
  $: quantityUnderName = columns[1]?.id === 'quantity' && columns[1]?.numeric === true && columns[2]?.numeric === true && (columns[2]?.id === 'chance' || columns[2]?.id === 'rate');

  // The address can name an anchor in a row that the limit hides. Such a row opens the table, is built, and scrolls into
  // view. A built row is already in the page, and the browser scrolls to it.
  async function revealTarget(): Promise<void> {
    const id = fragmentId(window.location.hash);
    const index = id ? sorted.findIndex((row) => rowAnchors(row).includes(id)) : -1;
    if (index < 0 || index < $built) return;
    await buildThrough(index);
    // On Back and Forward the router restores the old scroll position first, so the scroll waits for the next frame.
    requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ block: 'center' }));
  }

  async function buildThrough(index: number): Promise<void> {
    if (index >= shown) {
      expanded = true;
      await tick();
    }
    built.showAtLeast(index + 1);
    await tick();
  }

  // A tab set asks the tables of its panel to reveal an anchor before it scrolls, also for a repeated fragment link.
  const navigation = detailNavigation();
  async function revealAnchor(id: string): Promise<boolean> {
    const index = sorted.findIndex((row) => rowAnchors(row).includes(id));
    if (index < 0) return false;
    if (index >= $built) await buildThrough(index);
    return true;
  }

  onMount(() => {
    mounted = true;
    void revealTarget();
    const onHashChange = () => void revealTarget();
    window.addEventListener('hashchange', onHashChange);
    const removeRevealer = navigation?.addRevealer(revealAnchor);
    return () => {
      window.removeEventListener('hashchange', onHashChange);
      removeRevealer?.();
      built.stop();
    };
  });

  function sortBy(column: RelationColumn<Row>): void {
    sort = toggleSort(sort ?? { id: '', dir: 'asc' }, column.id, column.numeric === true);
    void tick().then(revealTarget);
  }
</script>

<div class="relation-table" style={`--numbers: ${numberCount}`} class:labeled-numbers={mobileLabelNumbers} class:aligned-numbers={mobileAlignedNumbers || quantityUnderName} class:two-numbers={mobileAlignedNumbers && numberCount === 2 && !quantityUnderName} class:quantityUnderName>
  <!-- A phone restyles the table as blocks, and some browsers then drop the table semantics. The explicit roles keep them. -->
  <!-- svelte-ignore a11y_no_redundant_roles -->
  <table role="table" aria-label={label}>
    <!-- svelte-ignore a11y_no_redundant_roles -->
    <thead role="rowgroup" class:single={!sortable}>
      <!-- svelte-ignore a11y_no_redundant_roles -->
      <tr role="row">
        {#each columns as column, columnIndex}
          <th scope="col" role="columnheader" class:num={column.numeric} class:detail={columnIndex > 0 && !besideName[columnIndex]} aria-sort={column.sort && sortable && sort?.id === column.id ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined}>
            {#if column.sort && sortable}
              {#if column.hint === KILL_CHANCE_HINT}
                <LootChanceHint wrapsControl compact={false} let:control><button type="button" class="c-sort" aria-describedby={control.describedBy} on:focus={control.show} on:blur={control.close} on:keydown={control.keydown} on:click={() => sortBy(column)}>{column.label}<span class="c-sort-mark" class:c-sort-mark--idle={sort?.id !== column.id} aria-hidden="true">{sort?.id === column.id ? (sort.dir === 'asc' ? '▲' : '▼') : '↕'}</span></button></LootChanceHint>
              {:else if column.hint}
                <Hint text={column.hint} wrapsControl let:control><button type="button" class="c-sort" aria-describedby={control.describedBy} on:focus={control.show} on:blur={control.close} on:keydown={control.keydown} on:click={() => sortBy(column)}>{column.label}<span class="c-sort-mark" class:c-sort-mark--idle={sort?.id !== column.id} aria-hidden="true">{sort?.id === column.id ? (sort.dir === 'asc' ? '▲' : '▼') : '↕'}</span></button></Hint>
              {:else}<button type="button" class="c-sort" on:click={() => sortBy(column)}>{column.label}<span class="c-sort-mark" class:c-sort-mark--idle={sort?.id !== column.id} aria-hidden="true">{sort?.id === column.id ? (sort.dir === 'asc' ? '▲' : '▼') : '↕'}</span></button>{/if}
            {:else if column.hint === KILL_CHANCE_HINT}<LootChanceHint compact={false}>{column.label}</LootChanceHint>
            {:else if column.hint}<Hint text={column.hint}>{column.label}</Hint>
            {:else}{column.label}{/if}
            {#each column.rules ?? [] as entry}<HowItWorks guide={entry.guide} section={entry.section} />{/each}
          </th>
        {/each}
      </tr>
    </thead>
    <!-- svelte-ignore a11y_no_redundant_roles -->
    <tbody role="rowgroup">
      {#each builtRows as row}
        <!-- svelte-ignore a11y_no_redundant_roles -->
        <tr role="row">
          {#each columns as column, columnIndex}
            <td role="cell" class:num={column.numeric} class:name={columnIndex === 0} class:detail={columnIndex > 0 && !besideName[columnIndex]} class:quantity={quantityUnderName && columnIndex === 1}>
              {#if columnIndex === 0}{#each rowAnchors(row) as anchor}<span class="anchor" id={anchor}></span>{/each}{/if}
              {#if columnIndex > 0}<span class="cell-label" aria-hidden={!mobileLabelNumbers && !(quantityUnderName && columnIndex === 1)}>{column.label}</span>{/if}
              <span class="cell-value"><slot name="cell" {row} column={column.id} /></span>
            </td>
          {/each}
        </tr>
      {/each}
    </tbody>
  </table>
  {#if mounted}{#each waitingAnchors as anchor}<span class="anchor" id={anchor}></span>{/each}{/if}
  {#if shown < sorted.length}
    <StaticMore count={sorted.length - shown}>
      <button slot="control" type="button" class="c-action show-all" on:click={() => (expanded = true)}>Show {sorted.length - shown} More</button>
      <ul class="static-rows">
        {#each sorted.slice(shown) as row}
          <li>
            {#each rowAnchors(row) as anchor}<span class="anchor" id={anchor}></span>{/each}
            {#each columns as column, index}
              <span class="static-cell">{#if index > 0}<span class="static-label">{column.label}: </span>{/if}<slot name="cell" {row} column={column.id} /></span>
            {/each}
          </li>
        {/each}
      </ul>
    </StaticMore>
  {/if}
</div>

<style>
  .relation-table { min-width: 0; border: 1px solid var(--c-line-soft); border-radius: var(--c-radius); background: var(--c-surface-1); overflow: hidden; }
  th :global(.how-it-works) { margin-left: .5rem; font-weight: 400; }
  table { width: 100%; border-collapse: collapse; font-size: var(--c-text-body); }
  /* Cells align on the text baseline, so a name after an icon lines up with plain values in the same row. */
  th, td { padding: .55rem .75rem; text-align: left; vertical-align: middle; }
  th { border-bottom: 1px solid var(--c-line-soft); color: var(--c-text-mute); font-size: var(--c-text-label); font-weight: 600; white-space: normal; }
  tbody tr:hover { background: var(--c-tint-hover); }
  tbody td { border-top: 1px solid var(--c-line-soft); overflow-wrap: break-word; }
  .num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
  th.num :global(.c-sort) { flex-direction: row-reverse; justify-content: flex-start; width: 100%; }
  td :global(small) { display: block; margin-top: .15rem; color: var(--c-text-mute); font-size: var(--c-text-small); white-space: normal; }
  .cell-label { display: none; }
  .anchor { scroll-margin-top: 6rem; }
  tr:has(.anchor:target) td { background: color-mix(in srgb, var(--c-accent) 12%, transparent); }
  .show-all { margin: .5rem .75rem; min-height: 1.5rem; }
  .static-rows { list-style: none; margin: 0; padding: 0; }
  .static-rows li { display: flex; flex-wrap: wrap; gap: .25rem .85rem; padding: .5rem .75rem; border-top: 1px solid var(--c-line-soft); }
  .static-cell { min-width: 0; }
  .static-label { margin-right: .3em; color: var(--c-text-mute); font-size: var(--c-text-label); }
  /* Treat a name and its icon as one compact link, letting only the text wrap. */
  td.name .cell-value :global(.tooltip-anchor) { display: inline-flex; max-width: 100%; min-width: 0; vertical-align: middle; }
  td.name .cell-value :global(.entity-link),
  td.name .cell-value :global(.entity-text) { display: inline-flex; align-items: center; width: fit-content; max-width: 100%; min-width: 0; vertical-align: middle; }
  td.name .cell-value :global(img),
  td.name .cell-value :global(.kind-icon) { flex: none; top: 0; }
  td.name .cell-value :global(.name) { min-width: 0; }

  /* Phones keep comparable values aligned with their headings; a quantity/chance pair gives the whole first row to the name. */
  @media (max-width: 640px) {
    table, tbody, tr, td { display: block; }
    thead { display: block; padding: .2rem .7rem; border-bottom: 1px solid var(--c-line-soft); }
    thead tr { display: flex; flex-wrap: wrap; justify-content: space-between; gap: .4rem; }
    thead th { border-bottom: 0; }
    /* A detail value carries its own label, so its heading stays only when it sorts the table. */
    thead th.detail:not(:has(:global(.c-sort))) { display: none; }
    thead.single { position: absolute; width: 1px; height: 1px; padding: 0; overflow: hidden; clip-path: inset(50%); }
    tbody tr { display: grid; grid-template-columns: minmax(0, 1fr) auto auto; align-items: center; gap: 0 .6rem; padding: .45rem .7rem; border-top: 1px solid var(--c-line-soft); }
    tbody tr:first-child { border-top: 0; }
    tbody td { min-width: 0; padding: .1rem 0; border: 0; }
    tbody td.name { font-weight: 600; }
    tbody td.detail { grid-column: 1 / -1; display: grid; grid-template-columns: minmax(5rem, 38%) minmax(0, 1fr); gap: .5rem; font-size: var(--c-text-small); }
    tbody td:not(.name):has(> .cell-value:empty) { display: none; }
    td.num { white-space: nowrap; }
    td.num:not(.detail) { text-align: right; }
    td.num.detail { text-align: left; }
    .cell-label { display: none; }
    td.detail .cell-label { display: block; color: var(--c-text-mute); }
    .cell-value { min-width: 0; }
    td.num .cell-value { font-variant-numeric: tabular-nums; }
    /* Numeric headings and values share a right edge, while long names can take the full row when quantity moves below. */
    .aligned-numbers thead { padding: .2rem .7rem; }
    .aligned-numbers thead tr,
    .aligned-numbers tbody tr { display: grid; grid-template-columns: minmax(0, 1fr) max-content; gap: 0 .4rem; }
    .aligned-numbers.two-numbers thead tr,
    .aligned-numbers.two-numbers tbody tr { grid-template-columns: minmax(0, 1fr) 4.2rem 3rem; }
    .aligned-numbers thead th { min-width: 0; padding: .2rem 0; }
    .aligned-numbers thead th.num, .aligned-numbers thead th.num :global(.c-sort) { text-align: right; white-space: nowrap; }
    .aligned-numbers thead th.detail { grid-column: 1 / -1; text-align: left; }
    .aligned-numbers tbody tr { padding: .45rem .7rem; }
    .aligned-numbers td.num { white-space: normal; }
  }
  @media (max-width: 640px) {
    .labeled-numbers thead { display: none; }
    .labeled-numbers tbody tr { grid-template-columns: repeat(var(--numbers), minmax(0, 1fr)); gap: .2rem .6rem; }
    .labeled-numbers tbody td.name { grid-column: 1 / -1; }
    .labeled-numbers tbody td.num { display: grid; align-content: start; gap: .15rem; text-align: left; white-space: normal; }
    .labeled-numbers tbody td.num .cell-label { display: block; color: var(--c-text-mute); font-size: var(--c-text-small); }
    .labeled-numbers tbody td.num .cell-value { white-space: nowrap; }
  }
  @media (max-width: 640px) {
    .quantityUnderName thead:not(.single) { display: block; }
    .quantityUnderName thead tr,
    .quantityUnderName tbody tr { display: grid; grid-template-columns: minmax(0, 1fr) max-content; gap: 0 .6rem; }
    .quantityUnderName thead th:nth-child(2) { display: none; }
    /* Detail values below the pair carry their own labels, so their headings would only repeat them. */
    .quantityUnderName thead th.detail { display: none; }
    .quantityUnderName thead th:nth-child(3) { grid-column: 2; text-align: right; white-space: nowrap; }
    .quantityUnderName tbody td.name { grid-column: 1 / -1; grid-row: 1; }
    .quantityUnderName tbody td.quantity { grid-column: 1; grid-row: 2; color: var(--c-text-mute); font-size: var(--c-text-small); text-align: left; white-space: nowrap; }
    .quantityUnderName tbody td.quantity .cell-value::before { content: '× '; }
    .quantityUnderName tbody td.quantity:has(:global(.missing-value)) .cell-value::before { content: 'Quantity '; }
    .quantityUnderName tbody td.quantity .cell-label { display: block; position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
    .quantityUnderName tbody td:nth-child(3) { grid-column: 2; grid-row: 2; align-self: center; text-align: right; white-space: nowrap; }
    .quantityUnderName tbody td:nth-child(3) .cell-label { display: none; }
    .quantityUnderName tbody td.detail { grid-column: 1 / -1; grid-row: auto; }
  }
</style>
