<script lang="ts">
  import type { AvailabilityRule, PlacementRef, PublicKindEntry, QuestObjective } from '@afallon/contracts/public';
  import Price from '../../Price.svelte';
  import Availability from '../../Availability.svelte';
  import EntityLink from '../../EntityLink.svelte';
  import ObjectiveText from '../../ObjectiveText.svelte';
  import { formatNumber } from '../../format';
  import { entityOnMap, entityPlaceOnMap, itemOnMap, questObjectiveOnMap, spotOnMap, spotPlacePage } from '../../map-links';
  import { questPlaces } from '../quest-places';
  import QuestPlaces from './QuestPlaces.svelte';

  import type { QuestRoutes } from '$lib/server/walkthrough';
  export let nearby: QuestRoutes = [];
  export let questKey: string;
  export let placePages: Record<string, string> = {};
  /** Names of the places where the quest starts. */
  export let starts: ReadonlySet<string> = new Set();
  export let objectives: QuestObjective[];
  export let registry: PublicKindEntry[];
  $: authoredCounts = objectives.map((objective) => 'count' in objective
    && new RegExp(`\\b${objective.count}\\b`).test(objective.text));
  $: objectivePlaces = (objective: QuestObjective) => questPlaces('locations' in objective ? objective.locations ?? [] : [],
    { href: (spot) => spotPlacePage(spot, placePages), starts, mapHref: (place) => questObjectiveOnMap(questKey, objective.index, place) });
  $: spotPlaces = (spots: PlacementRef[]) => questPlaces(spots, { href: (spot) => spotPlacePage(spot, placePages), mapHref: (_, [first]) => spotOnMap(first!.placementId) });
  /** The conditions of an object, without those about this quest itself, such as "in progress", which a reader takes for granted. */
  $: conditions = (rules: AvailabilityRule[]) => rules.filter((rule) => rule.effect === 'temporary' || !rule.requirements.every((group) =>
    group.requirements.every(({ spans }) => spans?.some((span) => 'ref' in span && span.ref.key === questKey))));
</script>

{#if objectives.length}
  <!-- The game lists objectives without an order, and most quests let you do them in any order. -->
  <ul class="objectives">
    {#each objectives as objective, index}
      {@const places = objectivePlaces(objective)}
      <li>
        <span class="mark" aria-hidden="true"></span>
        <div class="task"><p class="instruction"><ObjectiveText {objective} />{#if 'count' in objective && !authoredCounts[index]}<strong class="count">{formatNumber(objective.count)} required</strong>{/if}</p>
          {#if 'target' in objective}<p class="target"><EntityLink ref={objective.target} {registry} />{#if objective.target.key !== null && objective.target.kind === 'npcs'}{#if places.length > 1}<a class="c-link" href={questObjectiveOnMap(questKey, objective.index)}>All {formatNumber(objective.locations?.length ?? 0)} spots</a>{:else if !places.length}<a class="c-link" href={entityOnMap(objective.target.key)}>Show on Map</a>{/if}{/if}</p>{/if}
          <QuestPlaces {places} />
          {#if objective.type === 'killFamily'}<p class="family">Any of these count: {#each objective.targets as creature, position}{position ? ', ' : ''}<EntityLink ref={creature} {registry} />{/each}</p>{/if}
          {#each nearby.filter((route) => route.index === objective.index) as route}
            {#if route.kind === 'purchase'}
              <div class="source c-stack">
                <p>Buy from <EntityLink ref={route.vendor} {registry} /> for <strong><Price price={route.total} /></strong>{#if 'count' in objective && objective.count > 1}{' '}total ({formatNumber(objective.count)} at <Price price={route.unit} /> each){/if}.</p>
                <QuestPlaces places={spotPlaces([route.location])} />
              </div>
            {:else if route.kind === 'drop'}
              <p class="source">Dropped by {#each route.creatures as creature, position}{position ? ', ' : ''}<EntityLink ref={creature.ref} {registry} />{#if creature.rate}{' '}({creature.rate}){/if}{/each}{#if route.more}{' '}and {formatNumber(route.more)} more{/if}</p>
            {:else if route.kind === 'search'}
              <p class="source"><a class="c-link" href={itemOnMap(route.key)}>Search {route.count === 1 ? 'the spot' : `${formatNumber(route.count)} spots`} on the map</a></p>
            {:else}
              <p class="source"><a class="c-link" href={entityPlaceOnMap(route.key, route)}>Gather in {route.label}</a> · {route.count} possible {route.count === 1 ? 'spot' : 'spots'}</p>
            {/if}
          {/each}
          {#each objective.completions as completion}<div class="completion">
            {#if completion.label}<p>{completion.label}</p>{/if}
            <QuestPlaces places={spotPlaces(completion.placements)} />
            {#if conditions(completion.availability).length}<Availability rules={conditions(completion.availability)} {registry} />{/if}
          </div>{/each}
        </div>
      </li>
    {/each}
  </ul>
{:else}<p>No objectives are known for this quest.</p>{/if}

<style>
  .objectives { display: grid; gap: .75rem; margin: 0; padding: 0; list-style: none; }
  .objectives > li { display: grid; grid-template-columns: .6rem minmax(0, 1fr); gap: .75rem; align-items: start; }
  .mark { width: .6rem; height: .6rem; margin-top: .5rem; border: 1px solid var(--c-accent); border-radius: 50%; }
  .task { min-width: 0; padding: .1rem 0 .7rem; border-bottom: 1px solid var(--c-line-soft); }
  li:last-child .task { border-bottom: 0; }
  p { margin: 0; line-height: 1.5; }
  .count { display: inline-block; margin-left: .55rem; color: var(--c-text-dim); font-size: .875rem; font-weight: 600; white-space: nowrap; }
  .source { margin-top: var(--c-space-caption); }
  .target { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: .2rem 1rem; }
  .target, .family, .completion { margin-top: .35rem; color: var(--c-text-dim); font-size: .875rem; }
</style>
