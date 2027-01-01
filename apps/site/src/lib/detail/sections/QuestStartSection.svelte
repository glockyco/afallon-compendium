<script lang="ts">
  import type { PlacementRef, PublicKindEntry, PublicQuest, QuestStart, QuestTurnIn, Ref } from '@afallon/contracts/public';
  import Availability from '../../Availability.svelte';
  import EntityLink from '../../EntityLink.svelte';
  import LinkedText from '../../LinkedText.svelte';
  import LocationLinks from '../../LocationLinks.svelte';
  import { formatNumber, intervalText } from '../../format';
  import { entityOnMap, placePage, spotOnMap, spotPlacePage } from '../../map-links';
  import { questPlaces } from '../quest-places';
  import QuestPlaces from './QuestPlaces.svelte';

  export let placePages: Record<string, string> = {};
  export let document: PublicQuest;
  export let registry: PublicKindEntry[];

  type NpcStart = Extract<QuestStart, { kind: 'npc' }>;
  function sameNpc(start: NpcStart, turnIn: QuestTurnIn): boolean {
    if (start.npc.key !== null && turnIn.npc.key !== null) return start.npc.key === turnIn.npc.key;
    if (start.npc.key === null && turnIn.npc.key === null) return start.npc.label === turnIn.npc.label;
    return false;
  }
  $: npcStarts = document.starts.filter((start): start is NpcStart => start.kind === 'npc');
  $: people = npcStarts.map((start) => {
    const matches = document.turnIns.filter((turnIn) => sameNpc(start, turnIn));
    return { npc: start.npc, ends: matches.length > 0, areas: [...new Set([ ...start.areas, ...matches.flatMap(turnIn => turnIn.areas) ])],
      locations: [...start.locations ?? [], ...matches.flatMap(turnIn => turnIn.locations ?? [])] };
  });
  $: remainingTurnIns = document.turnIns.filter((turnIn) => !npcStarts.some((start) => sameNpc(start, turnIn)));
  $: zones = document.starts.filter((start): start is Extract<QuestStart, { kind: 'worldZone' }> => start.kind === 'worldZone');
  $: objects = document.starts.filter((start): start is Extract<QuestStart, { kind: 'object' }> => start.kind === 'object');
</script>

{#snippet startSpots(placements: PlacementRef[])}
  {#if placements.length}
    <a class="c-link" href={spotOnMap(placements[0]!.placementId)} aria-label={`Show ${placements.length === 1 ? 'the spot' : `the first of ${placements.length} spots`} on the map`}>{placements.length === 1 ? 'Show on Map' : `${formatNumber(placements.length)} spots`}</a>
  {/if}
{/snippet}

{#snippet npcPlaces(npc: Ref, areas: string[], locations: PlacementRef[])}
  {@const places = [
    ...questPlaces(locations, { href: (spot) => spotPlacePage(spot, placePages), mapHref: (_, spots) => spots.length > 1 && npc.key !== null ? entityOnMap(npc.key) : spotOnMap(spots[0]!.placementId) }),
    ...(npc.key === null ? [] : areas.map((label) => ({ label, ...(placePages[label] ? { href: placePage(placePages[label]) } : {}), mapHref: entityOnMap(npc.key!), spots: 1, start: false }))),
  ]}
  <p class="person"><EntityLink ref={npc} {registry} />{#if npc.key !== null && !places.length}<a class="c-link" href={entityOnMap(npc.key)}>Show on Map</a>{/if}</p>
  <QuestPlaces {places} />
{/snippet}

<div class="starters">
  {#each people as person}
    <div><h3>{person.ends ? 'Starts and ends with' : 'Starts with'}</h3>
      {@render npcPlaces(person.npc, person.areas, person.locations)}
    </div>
  {/each}
  {#if zones.length || objects.length}<div><h3>Starts with</h3>
    {#each zones as zone}
      <div class="source"><p><LinkedText text="Enter the zone while its world quest is active, or stay inside until it appears." {registry} /></p>
        {#if zone.placements.some(spot => spot.zone !== undefined)}<LocationLinks placements={zone.placements} />{:else}{@render startSpots(zone.placements)}{/if}
        {#if zone.availability.length}<Availability rules={zone.availability} {registry} />{/if}
        {#if zone.pool.length}<p>Other quests here: {#each zone.pool as quest, index}{index ? ', ' : ''}<EntityLink ref={quest} {registry} />{/each}</p>{/if}
        {#if zone.zoneDelaySeconds !== undefined}<p>The next quest here can come {intervalText(zone.zoneDelaySeconds)} after one ends.</p>{/if}
      </div>
    {/each}
    {#each objects as object}<div class="source"><p>Use {object.label ?? 'an object'}</p>
      {#if object.placements.some(spot => spot.zone !== undefined)}<LocationLinks placements={object.placements} />{:else}{@render startSpots(object.placements)}{/if}
      {#if object.availability.length}<Availability rules={object.availability} {registry} />{/if}</div>{/each}
  </div>{/if}
  {#if remainingTurnIns.length || (!document.turnIns.length && (document.facts.turnInWithoutNpc || document.facts.worldQuest))}
    <div><h3>{document.facts.worldQuest && !document.turnIns.length ? 'Completion' : 'Turn in to'}</h3>
      {#each remainingTurnIns as turnIn}
        {@render npcPlaces(turnIn.npc, turnIn.areas, turnIn.locations ?? [])}
      {/each}
      {#if !document.turnIns.length}<p>{document.facts.worldQuest ? 'It completes on its own when you finish its objectives.' : document.facts.turnInWithoutNpc ? 'You don\'t need to turn it in.' : 'We don\'t know who takes it.'}</p>{/if}
    </div>
  {/if}
</div>

<style>
  .starters { display: grid; gap: .85rem; padding-top: var(--c-space-block); border-top: 1px solid var(--c-line-soft); }
  h3 { margin-bottom: .25rem; color: var(--c-text-dim); font-size: .875rem; font-weight: 600; }
  .source { display: grid; gap: .35rem; }
  .source + .source { margin-top: .65rem; }
  .person { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: .2rem 1rem; }
</style>
