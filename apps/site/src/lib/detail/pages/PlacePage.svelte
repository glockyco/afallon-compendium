<script lang="ts">
  import type { PublicKindEntry, PublicPlace } from '@afallon/contracts/public';
  import { categoryLabel, OVERWORLD_KEY, placeCoverageNotes } from '@afallon/contracts/public/helpers';
  import { base } from '$app/paths';
  import EntityLink from '../../EntityLink.svelte';
  import LinkedText from '../../LinkedText.svelte';
  import { formatNumber, levelText, listText } from '../../format';
  import { placeOnMap } from '../../map-links';
  import { CHALLENGE_GOALS } from '../../challenge-goals';
  import AnswerCard from '../AnswerCard.svelte';
  import DetailFrame from '../DetailFrame.svelte';
  import { placeCreatureRows } from '../place-rows';
  import { placeQuestRows } from '../quest-rows';
  import LinkSection from '../sections/LinkSection.svelte';
  import PlaceCreaturesSection from '../sections/PlaceCreaturesSection.svelte';
  import PlaceLootObjectsSection from '../sections/PlaceLootObjectsSection.svelte';
  import PlaceSideCards from '../sections/PlaceSideCards.svelte';
  import PlacesToEnterSection from '../sections/PlacesToEnterSection.svelte';
  import PointsOfInterestSection from '../sections/PointsOfInterestSection.svelte';
  import QuestRowsSection from '../sections/QuestRowsSection.svelte';
  import TitleBlock from '../TitleBlock.svelte';
  import Sections from '../Sections.svelte';
  import Section from '../Section.svelte';
  import TabSet from '../TabSet.svelte';

  export let document: PublicPlace;
  export let registry: PublicKindEntry[];
  export let zones: { label: string; document: PublicPlace; previousTab?: string }[] | undefined = undefined;

  $: tabs = (zones ?? []).map(zone => ({ key: zone.document.ref.slug!, alias: zone.previousTab, label: zone.label, anchors: ['zone-overview',
    ...(zone.document.regions.length ? ['areas'] : []),
    ...(zone.document.bosses.length ? ['bosses'] : []),
    ...(zone.document.creatures.length ? ['creatures'] : []),
    ...(zone.document.npcs.length ? ['npcs'] : []),
    ...(zone.document.resources.length || zone.document.containers.length ? ['points-of-interest'] : []),
    ...(zone.document.lootObjects.length ? ['loot-objects'] : []),
    ...(placeQuestRows(zone.document.quests, zone.document.questObjectives, zone.document.questTurnIns).length ? ['quests'] : []),
    ...(zone.document.properties.length ? ['properties'] : []),
  ] }));
  $: zoneBySlug = new Map((zones ?? []).map(zone => [zone.document.ref.slug, zone]));
  $: coverage = placeCoverageNotes(document);

  $: facts = document.facts;
  $: artwork = document.art.artwork;
  // A challenge stone copies a part of the open world. Its start, which the page shows too, names that part.
  $: variant = document.variantOf?.key === OVERWORLD_KEY ? undefined : document.variantOf;
  $: inhabitants = placeCreatureRows(document.bosses, document.creatures);
  $: quests = placeQuestRows(document.quests, document.questObjectives, document.questTurnIns);
  /** An area that covers a whole cave has no list of its own. */
  $: empty = !inhabitants.bosses.length && !inhabitants.creatures.length && !document.npcs.length && !quests.length && !document.resources.length && !document.containers.length && !document.lootObjects.length && !document.regions.length;
  $: hasSide = document.startingRaces.length > 0 || document.challengeStoneStart !== undefined || document.entrances.length > 0
    || document.dungeonFinder !== undefined || document.timedDungeon !== undefined || document.services.length > 0 || Boolean(document.heroicConsoles?.length);
  $: identity = [
    ...(facts.levelRange ? [{ label: facts.placeType === 'dungeon' ? 'For Levels' : 'Levels', text: levelText(facts.levelRange) }] : []),
    ...(facts.guideIncluded ? [{ text: 'In the Adventure Guide' }] : []),
  ];
  $: summary = [
    ...(!tabs.length && inhabitants.bosses.length ? [`${formatNumber(inhabitants.bosses.length)} ${inhabitants.bosses.length === 1 ? 'boss' : 'bosses'}`] : []),
    ...(!tabs.length && inhabitants.creatures.length ? [`${formatNumber(inhabitants.creatures.length)} ${inhabitants.creatures.length === 1 ? 'creature' : 'creatures'}`] : []),
    ...(!tabs.length && quests.length ? [`${formatNumber(quests.length)} ${quests.length === 1 ? 'quest' : 'quests'}`] : []),
    ...(document.placesToEnter.length ? [`${formatNumber(document.placesToEnter.length)} ${document.placesToEnter.length === 1 ? 'place to enter' : 'places to enter'}`] : []),
  ];
</script>

<!-- On phones the playable contents follow the artwork; desktop keeps the description before the contents. -->
<DetailFrame side={hasSide && !tabs.length} answer={Boolean(artwork || document.challengeStoneStart || document.description || summary.length || variant || coverage.length || document.parent)}>
  <svelte:fragment slot="head"><TitleBlock name={document.ref.name} typeLine={categoryLabel(facts.placeType)} facts={identity} mapHref={document.space ? placeOnMap(document.ref.key, document.variantOf ? 'all' : undefined) : undefined} {registry} /></svelte:fragment>
  <svelte:fragment slot="answer">
    {#if artwork || document.challengeStoneStart || document.description || summary.length || variant || coverage.length || document.parent}
      <AnswerCard title="Explore this place">
        {#if artwork}<img class="artwork" src={`${base}/data/${artwork.url}`} width={artwork.width} height={artwork.height} alt={`${document.ref.name} artwork`} />{/if}
        {#if variant}<p>A challenge version of <EntityLink ref={variant} {registry} />.</p>{/if}
        {#if document.challengeStoneStart && CHALLENGE_GOALS[document.ref.slug!]}<p><LinkedText text={CHALLENGE_GOALS[document.ref.slug!]!.text} {registry} /> Your party stays outside.</p>{/if}
        {#if document.parent}<p>Part of <EntityLink ref={document.parent} {registry} />.{#if empty}{" "}Its page lists what you can find there.{/if}</p>{/if}
        {#if summary.length}
          <div class="place-contents">
            <nav class="answer-links" aria-label="Explore this place">
              {#if document.placesToEnter.length}<a class="c-link" href="#places-to-enter">Places to Enter</a>{/if}
              {#if !tabs.length && inhabitants.bosses.length}<a class="c-link" href="#bosses">Bosses</a>{/if}
              {#if !tabs.length && inhabitants.creatures.length}<a class="c-link" href="#creatures">Creatures</a>{/if}
              {#if !tabs.length && quests.length}<a class="c-link" href="#quests">Quests</a>{/if}
              {#if !tabs.length && (document.resources.length || document.containers.length)}<a class="c-link" href="#points-of-interest">Gathering and Objects</a>{/if}
            </nav>
          </div>
        {/if}
        {#if document.description}<p class="description">{document.description}</p>{/if}
        {#if coverage.length}<p class="unmapped">{coverage.join(' ')}</p>{/if}
      </AnswerCard>
    {/if}
  </svelte:fragment>
  <svelte:fragment slot="side"><PlaceSideCards {document} {registry} /></svelte:fragment>
  <Sections>
    {#if tabs.length}
      <TabSet {tabs} label="Afallon zones" idPrefix="afallon-zones" let:key>
        {@const zone = zoneBySlug.get(key)!}
        <div class="zone-content">
          <Section id="zone-overview" title={zone.label}>
            {#if zone.document.facts.levelRange}<p>Levels {levelText(zone.document.facts.levelRange)}</p>{/if}
            {#if zone.document.description}<p class="description">{zone.document.description}</p>{/if}
            {#each placeCoverageNotes(zone.document) as note}<p class="unmapped">{note}</p>{/each}
            <div class="answer-links"><a class="c-link" href={`${base}/places/${zone.document.ref.slug}/`}>Zone page</a>
              {#if zone.document.space}<a class="c-link" href={placeOnMap(zone.document.ref.key, 'all')}>Show on Map</a>{/if}
            </div>
          </Section>
          <LinkSection id="areas" title="Areas" refs={zone.document.regions} {registry} />
          {#if zone.document.services.length || zone.document.heroicConsoles?.length}<PlaceSideCards document={zone.document} {registry} />{/if}
          {@render contents(zone.document)}
        </div>
      </TabSet>
      <PlacesToEnterSection rows={document.placesToEnter} {registry} />
    {:else}
      <PlacesToEnterSection rows={document.placesToEnter} {registry} />
      {@render contents(document)}
      <LinkSection id="areas" title="Areas" refs={document.regions} {registry} />
    {/if}
  </Sections>
</DetailFrame>

{#snippet contents(place: PublicPlace)}
  {@const rows = placeCreatureRows(place.bosses, place.creatures)}
  <PlaceCreaturesSection id="bosses" title="Bosses" rows={rows.bosses} {registry} />
  <PlaceCreaturesSection id="creatures" title="Creatures" rows={rows.creatures} {registry} />
  <PlaceCreaturesSection id="npcs" title="NPCs" rows={place.npcs} {registry} />
  <PointsOfInterestSection id="points-of-interest" title="Gathering and Objects" rows={[...place.resources, ...place.containers]} placeKey={place.ref.key} hasSpace={place.space !== null} />
  <PlaceLootObjectsSection rows={place.lootObjects} {registry} />
  <QuestRowsSection id="quests" title="Quests" roleLabel="Role" rows={placeQuestRows(place.quests, place.questObjectives, place.questTurnIns)} {registry} />
  <LinkSection id="properties" title="Properties" refs={place.properties} {registry} />
{/snippet}

<style>
  /* The artwork keeps its wide shape at every width and stops at a banner's height, so the place's contents stay near. */
  .artwork { display: block; width: 100%; height: auto; max-height: 15rem; object-fit: cover; border: 1px solid var(--c-frame-strong); border-radius: var(--c-radius); background: var(--c-surface-sunken); }
  .description { white-space: pre-line; order: 1; }
  .place-contents { display: grid; gap: .5rem; order: 2; }
  .zone-content { display: grid; gap: var(--c-space-block); min-width: 0; }
  .unmapped { margin: 0; color: var(--c-text-dim); }
  .answer-links { display: flex; flex-wrap: wrap; gap: .35rem 1rem; font-size: var(--c-text-small); }
  @media (max-width: 1023px) {
    .place-contents, .description { order: 0; }
  }
</style>
