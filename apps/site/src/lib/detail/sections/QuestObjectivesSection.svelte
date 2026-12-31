<script lang="ts">
  import type { PublicKindEntry, QuestObjective } from '@afallon/contracts/public';
  import Price from '../../Price.svelte';
  import Availability from '../../Availability.svelte';
  import EntityLink from '../../EntityLink.svelte';
  import LocationLinks from '../../LocationLinks.svelte';
  import ObjectiveText from '../../ObjectiveText.svelte';
  import { formatNumber } from '../../format';
  import { entityOnMap, entityPlaceOnMap, itemOnMap, questObjectiveOnMap, zoneTabHref } from '../../map-links';
  import { groupPlacementsByLabel } from '../../placements';

  import type { QuestRoutes } from '$lib/server/walkthrough';
  export let nearby: QuestRoutes = [];
  export let questKey: string;
  export let objectives: QuestObjective[];
  export let registry: PublicKindEntry[];
  $: authoredCounts = objectives.map((objective) => 'count' in objective
    && new RegExp(`\\b${objective.count}\\b`).test(objective.text));
</script>

{#if objectives.length}
  <ol class="objectives">
    {#each objectives as objective, index}
      <li>
        <span class="number" aria-hidden="true">{index + 1}</span>
        <div class="task"><p class="instruction"><ObjectiveText {objective} />{#if 'count' in objective && !authoredCounts[index]}<strong class="count">{formatNumber(objective.count)} required</strong>{/if}</p>
          {#if 'target' in objective}<p class="target">Target: <EntityLink ref={objective.target} {registry} />{#if objective.target.key !== null && objective.target.kind === 'npcs'}{' '}· {#if objective.locations?.length}<a class="c-link" href={questObjectiveOnMap(questKey, objective.index)}>{objective.locations.length === 1 ? 'Show on Map' : `Show ${formatNumber(objective.locations.length)} spots on map`}</a>{:else}<a class="c-link" href={entityOnMap(objective.target.key)}>Show on Map</a>{/if}{/if}</p>{/if}
          {#each nearby.filter((route) => route.index === objective.index) as route}
            {#if route.kind === 'purchase'}
              <div class="source c-stack">
                <p>Buy from <EntityLink ref={route.vendor} {registry} /> for <strong><Price price={route.total} /></strong>{#if 'count' in objective && objective.count > 1}{' '}total ({formatNumber(objective.count)} at <Price price={route.unit} /> each){/if}.</p>
                <LocationLinks placements={[route.location]} />
              </div>
            {:else if route.kind === 'drop'}
              <p class="source">Dropped by {#each route.creatures as creature, position}{position ? ', ' : ''}<EntityLink ref={creature.ref} {registry} />{#if creature.rate}{' '}({creature.rate}){/if}{/each}{#if route.more}{' '}and {formatNumber(route.more)} more{/if}</p>
            {:else if route.kind === 'search'}
              <p class="source"><a class="c-link" href={itemOnMap(route.key)}>Search {route.count === 1 ? 'the spot' : `${formatNumber(route.count)} spots`} on the map</a></p>
            {:else}
              <p class="source"><a class="c-link" href={entityPlaceOnMap(route.key, route)}>Gather in {route.label}</a> · {route.count} possible {route.count === 1 ? 'spot' : 'spots'}</p>
            {/if}
          {/each}
          {#if objective.locations?.length}<ul class="areas">
            {#each groupPlacementsByLabel(objective.locations) as [label, spots]}
              {@const zone = zoneTabHref(spots[0]!.zone)}
              <li>{#if zone}<a class="c-link" href={zone}>{label}</a>{:else}{label}{/if}{#if spots.length > 1}{' '}({formatNumber(spots.length)}){/if}</li>
            {/each}
          </ul>{/if}
          {#each objective.completions as completion}<div class="completion">
            <p>{completion.label ?? 'Interactive object'}</p>
            {#if completion.placements.length}<LocationLinks placements={completion.placements} />{/if}
            {#if completion.availability.length}<Availability rules={completion.availability} {registry} />{/if}
          </div>{/each}
        </div>
      </li>
    {/each}
  </ol>
{:else}<p>No objectives are known for this quest.</p>{/if}

<style>
  .objectives { display: grid; gap: .75rem; margin: 0; padding: 0; list-style: none; }
  .objectives > li { display: grid; grid-template-columns: 1.8rem minmax(0, 1fr); gap: .75rem; align-items: start; }
  .number { display: grid; place-items: center; width: 1.8rem; height: 1.8rem; border: 1px solid var(--c-accent); border-radius: 50%; color: var(--c-accent-strong); font-variant-numeric: tabular-nums; }
  .task { min-width: 0; padding: .1rem 0 .7rem; border-bottom: 1px solid var(--c-line-soft); }
  li:last-child .task { border-bottom: 0; }
  p { margin: 0; line-height: 1.5; }
  .areas { display: flex; flex-wrap: wrap; gap: .2rem 1rem; margin: .35rem 0 0; padding: 0; list-style: none; color: var(--c-text-dim); font-size: .875rem; }
  .count { display: inline-block; margin-left: .55rem; color: var(--c-text-dim); font-size: .875rem; font-weight: 600; white-space: nowrap; }
  .source { margin-top: var(--c-space-caption); }
  .target, .completion { margin-top: .35rem; color: var(--c-text-dim); font-size: .875rem; }
</style>
