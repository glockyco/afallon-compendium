<script lang="ts">
  import { dev } from '$app/environment';
  import type { PublicKindEntry, PublicPlacement, StaticDocument } from '@afallon/contracts/public';
  import { alternativeText, formatNumber, npcLevelText } from '../format';
  import TooltipPresenter from '../TooltipPresenter.svelte';
  import { markerFor } from './marker-registry';

  export let page: StaticDocument | null;
  export let selectedPlacement: PublicPlacement | null;
  export let registry: PublicKindEntry[];
  export let mapSpaceLabels: Readonly<Record<string, string>>;
  $: placementFacts = selectedPlacement ? [
    { label: 'Placement', value: page && page.document.ref.name !== selectedPlacement.label ? selectedPlacement.label : undefined },
    { label: 'Map', value: mapSpaceLabels[selectedPlacement.mapSpaceId] },
    { label: 'Category', value: selectedPlacement.categories.map((category) => markerFor(category).label).join(', ') },
    { label: 'Level', value: selectedPlacement.level ? npcLevelText(selectedPlacement.level) : undefined },
    { label: 'Spawn', value: selectedPlacement.alternative ? alternativeText(selectedPlacement.alternative.chance, selectedPlacement.alternative.options) : undefined },
    { label: 'Movement', value: [...new Set(selectedPlacement.movement.map((movement) => movement.kind === 'patrol' ? 'Patrolling' : 'Roaming'))].join(', ') || undefined },
    { label: 'Position', value: selectedPlacement.position.map((coordinate) => formatNumber(Math.round(coordinate))).join(', ') },
  ].filter((fact): fact is { label: string; value: string } => Boolean(fact.value)) : [];
</script>

{#if dev}
  <details class="development-inspector">
    <summary>Development Inspection</summary>
    {#if page}<TooltipPresenter {page} {registry} />{/if}
    {#if placementFacts.length}
      <dl class="placement-facts">
        {#each placementFacts as fact (fact.label)}<dt>{fact.label}</dt><dd>{fact.value}</dd>{/each}
      </dl>
    {/if}
    {#if page}<details class="entity-block"><summary>Published Document</summary><pre>{JSON.stringify(page.document, null, 2)}</pre></details>{/if}
    {#if selectedPlacement}<details class="entity-block"><summary>Published Placement</summary><pre>{JSON.stringify(selectedPlacement, null, 2)}</pre></details>{/if}
  </details>
{/if}

<style>
  .development-inspector { margin-top: 1rem; padding-top: .8rem; border-top: 1px solid var(--c-line); }
  .placement-facts { display: grid; grid-template-columns: fit-content(70%) minmax(0, 1fr); gap: .3rem .8rem; margin: .8rem 0; font-size: var(--c-text-small); }
  dt { color: var(--c-text-mute); }
  dd { margin: 0; color: var(--c-text); overflow-wrap: anywhere; }
  pre { max-height: 24rem; overflow: auto; color: var(--c-text-soft); font: .875rem/1.5 ui-monospace, monospace; white-space: pre-wrap; overflow-wrap: anywhere; }
</style>
