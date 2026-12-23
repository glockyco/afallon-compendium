<script lang="ts">
  import type { PublicKindEntry, Ref } from '@afallon/contracts/public';
  import EntityLink from '../../EntityLink.svelte';
  import SideCard from '../SideCard.svelte';
  import StaticMore from '../StaticMore.svelte';

  export let quests: Ref[];
  export let currentKey: string;
  export let chainName: string | undefined = undefined;
  export let registry: PublicKindEntry[];
  let expanded = false;
  $: currentIndex = Math.max(0, quests.findIndex((quest) => quest.key === currentKey));
  $: steps = quests.map((quest, index) => ({ quest, index }));
  $: firstStep = Math.max(0, Math.min(currentIndex - 1, quests.length - 4));
  $: shown = quests.length <= 6 || expanded ? steps : steps.slice(firstStep, firstStep + 4);
</script>

{#if quests.length > 1}
  <SideCard title={chainName ?? 'Quest Chain'} id="quest-chain">
    <p class="caption">Quest chain</p>
    <ol>
      {#each shown as { quest, index }}
        <li class:current={quest.key === currentKey}>
          <span class="number">{index + 1}</span>
          <span class="step-name">
            {#if quest.key === currentKey}
              <strong aria-current="step">{quest.name}</strong>
            {:else}
              <EntityLink ref={quest} {registry} hideFallbackIcon />
            {/if}
          </span>
        </li>
      {/each}
    </ol>
    {#if shown.length < quests.length}
      <StaticMore count={quests.length - shown.length}>
        <button slot="control" type="button" class="c-action more" on:click={() => (expanded = true)}>Show {quests.length - shown.length} More</button>
        <ol>
          {#each steps.filter(({ index }) => index < firstStep || index >= firstStep + 4) as { quest, index }}
            <li class:current={quest.key === currentKey}>
              <span class="number">{index + 1}</span>
              <span class="step-name">
                <EntityLink ref={quest} {registry} hideFallbackIcon />
              </span>
            </li>
          {/each}
        </ol>
      </StaticMore>
    {/if}
  </SideCard>
{/if}

<style>
  .caption { margin: .2rem 0 .75rem; color: var(--c-text-dim); font-size: .875rem; }
  ol { margin: 0; padding: 0; list-style: none; }
  li { display: grid; grid-template-columns: 1.75rem minmax(0, 1fr); gap: .65rem; position: relative; align-items: start; min-height: 2.5rem; padding: .25rem 0 .55rem; }
  li:not(:last-child)::after { content: ''; position: absolute; top: 1.9rem; bottom: -.2rem; left: .86rem; border-left: 1px solid var(--c-line); }
  .number { display: grid; place-items: center; width: 1.75rem; height: 1.75rem; border: 1px solid var(--c-line); border-radius: 50%; background: var(--c-surface-2); font-variant-numeric: tabular-nums; }
  .current .number { border-color: var(--c-accent); color: var(--c-accent-strong); }
  .step-name { min-width: 0; line-height: 1.4; padding-top: .175rem; overflow-wrap: anywhere; }
  strong { color: var(--c-accent-strong); font-weight: 600; }
  .step-name :global(.entity-link) { display: block; }
  .more { justify-self: start; }
</style>
