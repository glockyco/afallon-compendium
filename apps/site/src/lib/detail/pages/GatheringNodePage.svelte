<script lang="ts">
  import { base } from '$app/paths';
  import { spawnerChances } from '@afallon/contracts/public/helpers';
  import type { NodeYieldRow, PublicGatheringNode, PublicKindEntry } from '@afallon/contracts/public';
  import EntityLink from '../../EntityLink.svelte';
  import MissingValue from '../../MissingValue.svelte';
  import Requirements from '../../Requirements.svelte';
  import { formatNumber, nameOf, rangeText } from '../../format';
  import { nodeOnMap, entityPlaceOnMap } from '../../map-links';
  import { skillLevelId } from '../../reader-levels';
  import AnswerCard from '../AnswerCard.svelte';
  import AttunementToggles from '../AttunementToggles.svelte';
  import DetailFrame from '../DetailFrame.svelte';
  import FactsCard from '../FactsCard.svelte';
  import DetailsDisclosure from '../DetailsDisclosure.svelte';
  import HowItWorks from '../HowItWorks.svelte';
  import { attunementBoosts, interpolateChance } from '../gathering-odds';
  import PlacesList from '../PlacesList.svelte';
  import LevelControl from '../LevelControl.svelte';
  import { planColumns, type RelationColumn } from '../relation-table';
  import RelationTable from '../RelationTable.svelte';
  import Section from '../Section.svelte';
  import SideCard from '../SideCard.svelte';
  import Sections from '../Sections.svelte';
  import SpawnerOdds from '../SpawnerOdds.svelte';
  import TitleBlock from '../TitleBlock.svelte';

  export let document: PublicGatheringNode;
  export let registry: PublicKindEntry[];

  const yieldColumns: RelationColumn<NodeYieldRow>[] = [
    { id: 'item', label: 'Item', value: (row) => nameOf(row.counterpart), sort: (row) => nameOf(row.counterpart) },
    { id: 'quantity', label: 'Quantity', numeric: true, value: (row) => rangeText(row.min, row.max) ?? undefined, sort: (row) => row.max ?? row.min },
    { id: 'chance', label: 'Chance per Use', numeric: true, value: (row) => row.chance, sort: (row) => row.chance },
  ];
  $: yieldPlan = planColumns(yieldColumns, document.yields);
  $: bonus = document.placedRules.find((rule) => rule.levelChances?.length);
  $: selectionGuide = document.placedRules.find((rule) => rule.section === 'node-selection');
  $: attunementGuide = document.placedRules.find((rule) => rule.section === 'attunement');
  $: timerGuide = document.placedRules.find((rule) => rule.section === 'node-availability');
  $: skillName = document.facts.skill ? nameOf(document.facts.skill) : undefined;
  $: additionalRequirements = document.facts.requirements.some((group) => group.mode !== 'all' || group.checkCount || group.requirements.some((requirement) =>
    !skillName || !requirement.label.toLocaleLowerCase().startsWith(`${skillName.toLocaleLowerCase()} `)));
  $: spots = document.places.reduce((sum, place) => sum + place.spotCount, 0);
  $: firstSpot = document.places.flatMap((place) => place.placementIds)[0];
  $: spawnerTotal = document.spawners.reduce((sum, group) => sum + group.spawners, 0);
  $: placedTotal = document.placed.reduce((sum, group) => sum + group.objects, 0);
  $: respawnValues = [...new Set([...document.spawners.map((group) => group.respawnSeconds), ...document.placed.map((group) => group.cooldownSeconds)].filter((seconds) => seconds > 0))];
  $: stats = [
    ...(document.facts.skillExperience ? [{ label: 'Skill experience', value: formatNumber(document.facts.skillExperience), note: 'Per use' }] : []),
    ...(document.facts.characterExperience ? [{ label: 'Character experience', value: formatNumber(document.facts.characterExperience), note: 'Per use' }] : []),
    ...(respawnValues.length ? [{ label: 'Respawn', value: respawnValues.length === 1 ? summaryDuration(respawnValues[0]!) : 'Varies', href: '#timers' }] : []),
    ...(spots ? [{ label: 'Spots', value: formatNumber(spots), href: '#locations' }] : []),
    ...(!spawnerTotal && placedTotal && placedTotal !== spots ? [{ label: 'Fixed spots', value: formatNumber(placedTotal) }] : []),
  ];
  $: places = document.places.map((place) => ({
    place: { key: null, label: place.label } as const,
    spotCount: place.spotCount,
    nameHref: place.placementIds.length ? entityPlaceOnMap(document.ref.key, place) : undefined,
  }));

  const bonusPercent = new Intl.NumberFormat('en-US', { maximumFractionDigits: 4 });
  const duration = (seconds: number) => {
    if (seconds < 60) return `${formatNumber(seconds)} ${seconds === 1 ? 'second' : 'seconds'}`;
    const hours = Math.floor(seconds / 3600), minutes = Math.floor(seconds % 3600 / 60), remainder = seconds % 60;
    return [
      hours && `${formatNumber(hours)} ${hours === 1 ? 'hour' : 'hours'}`,
      minutes && `${formatNumber(minutes)} ${minutes === 1 ? 'minute' : 'minutes'}`,
      remainder && `${formatNumber(remainder)} ${remainder === 1 ? 'second' : 'seconds'}`,
    ].filter(Boolean).join(' ');
  };
  const summaryDuration = (seconds: number) => {
    if (seconds <= 3600) return duration(seconds);
    const minutes = Math.round(seconds / 60), hours = Math.floor(minutes / 60), remaining = minutes % 60;
    return `${seconds % 60 ? 'About ' : ''}${formatNumber(hours)} ${hours === 1 ? 'hour' : 'hours'}${remaining ? ` ${remaining} ${remaining === 1 ? 'minute' : 'minutes'}` : ''}`;
  };
  // The reader's skill level and attunements decide the odds. The side card shows this node's chance in each spawner
  // group, and Spawn odds shows every option of those groups at the same level.
  let level = 1;
  let active: string[] = [];
  // Weights stop changing at the spawners' cap, but the skill and the extra-item chance go on to the skill's highest level.
  $: skillCap = Math.max(1, ...document.spawners.map((group) => group.skillCap), ...(bonus?.levelChances?.map((point) => point.level) ?? []));
  $: oddsGroups = document.spawners.filter((group) => group.oddsVerified);
  $: groupChances = oddsGroups.map((group) => {
    const index = group.options.findIndex((option) => option.node.key === document.ref.key);
    const chances = spawnerChances(group.options, level, group.skillCap, attunementBoosts(group.options, document.attunements, active));
    return { group, percent: index < 0 ? undefined : chances[index]!.percent };
  });
  // The extra-item chance grows evenly with the skill level between the published levels.
  $: bonusAtLevel = bonus?.levelChances ? interpolateChance(bonus.levelChances, level) : undefined;
</script>

<article class="detail-page">
  <DetailFrame>
    <div slot="head">
      <TitleBlock name={document.ref.name} imageUrl={document.art.icon ?? document.ref.icon ? `${base}/data/${(document.art.icon ?? document.ref.icon)!.url}` : undefined} typeRef={document.facts.skill} typeLine={document.facts.skill ? 'Node' : 'Gathering Node'} mapHref={firstSpot ? nodeOnMap(document.ref.key) : undefined} {registry} />
    </div>

    <div slot="answer">
      <AnswerCard title="Gives" id="yields">
        {#if document.yields.length}
          <RelationTable columns={yieldPlan.columns} rows={document.yields} label="Items gathered" mobileLabelNumbers sort={{ id: 'chance', dir: 'desc' }}>
            <svelte:fragment slot="cell" let:row let:column>
              {#if column === 'item'}<EntityLink ref={row.counterpart} {registry} />
              {:else if column === 'quantity'}{rangeText(row.min, row.max) ?? ''}
              {:else if column === 'chance'}{#if row.chance === undefined}<MissingValue explanation="The chance is unknown." />{:else}{formatNumber(row.chance)}%{/if}{/if}
            </svelte:fragment>
          </RelationTable>
        {:else}<p>No known yields for this node.</p>{/if}
        {#if document.facts.requiredLevel !== undefined && !additionalRequirements}<p class="requirement">Requires {skillName ?? 'skill'} level {formatNumber(document.facts.requiredLevel)} to gather.</p>{/if}
        {#if bonus?.levelChances}
          <p class="bonus">
            {#if document.facts.requiredLevel !== undefined && level < document.facts.requiredLevel}
              You need {skillName ?? 'skill'} level {formatNumber(document.facts.requiredLevel)} to gather it.
            {:else if bonusAtLevel !== undefined}
              At {skillName ?? 'skill'} level {formatNumber(level)}, you get one extra of each item <strong>{bonusPercent.format(bonusAtLevel)}%</strong> of the time.
            {/if}
            The chance of an extra item is {#each bonus.levelChances as endpoint, index}{index ? (index === bonus.levelChances.length - 1 ? ' to ' : ', ') : ''}{bonusPercent.format(endpoint.chance)}% at level {formatNumber(endpoint.level)}{/each}. <HowItWorks guide={bonus.guide} section={bonus.section} label="How gathering works" />
          </p>
        {/if}
      </AnswerCard>
    </div>

    <div slot="side" class="side-content">
      <FactsCard facts={stats} title="At a Glance" />
      {#if additionalRequirements}<SideCard title="To gather">
        <Requirements requirements={document.facts.requirements} {registry} kindLabels={false} />
      </SideCard>{/if}
      {#if spawnerTotal}<SideCard title="Spawns">
        <dl class="spawn-facts">
          {#if spawnerTotal}<div><dt>Possible spots</dt><dd>{formatNumber(spawnerTotal)}</dd></div>{/if}
          {#if placedTotal}<div><dt>Fixed spots</dt><dd>{formatNumber(placedTotal)}</dd></div>{/if}
        </dl>
        {#if oddsGroups.length}
          <div class="odds">
            <LevelControl id="node-skill-level" readerId={skillLevelId(document.facts.skill ?? { key: null, label: 'gathering' })} label={`${skillName ?? 'Skill'} level`} min={1} max={skillCap} fallback={1} bind:level />
            <dl class="spawn-facts">
              {#each groupChances as row, index}<div><dt>{groupChances.length > 1 ? `Chance in group ${index + 1}, ${formatNumber(row.group.spawners)} spots` : 'Chance to appear at a spot'}</dt><dd>{row.percent === undefined ? '' : `${bonusPercent.format(Math.round(row.percent * 10) / 10)}%`}</dd></div>{/each}
            </dl>
            <AttunementToggles attunements={document.attunements.filter((attunement) => attunement.nodes.some((node) => node.key === document.ref.key))} {registry} compact bind:active />
            <a class="c-link" href="#spawn-odds">What else can appear at these spots</a>
          </div>
        {:else if spawnerTotal}
          <p class="explanation">We don't know how often it appears at these spots.</p>
        {/if}
      </SideCard>{/if}
      {#if document.facts.variant}<p class="explanation">Another node with this name needs a different level or gives different items.</p>{/if}
    </div>

    <Sections>
    <Section id="locations" title="Where to Find" count={document.places.length} countUnit={document.places.length === 1 ? 'place' : 'places'}>
      {#if document.places.length}<PlacesList {places} {registry} />{:else}<p>No known location for this node.</p>{/if}
      {#if document.spawners.some((group) => group.unplaced) || document.placed.some((group) => group.unplaced)}<p class="footnote">Some spots are not on the map.</p>{/if}
    </Section>

    {#if document.spawners.length || document.placed.length}
    <div class="c-disclosures">
    {#if document.spawners.length}
      <DetailsDisclosure title="What Else Can Appear Here" id="spawn-odds" summary="Chances by Skill Level">
        <p class="intro">Only one of these appears at a spot at a time.{#if oddsGroups.length < document.spawners.length}{' '}For some spots we know only which one is more likely.{/if}</p>
        {#if oddsGroups.length}<LevelControl id="spawn-odds-level" readerId={skillLevelId(document.facts.skill ?? { key: null, label: 'gathering' })} label={`${skillName ?? 'Skill'} level`} min={1} max={skillCap} fallback={1} />{/if}
        <AttunementToggles attunements={document.attunements} {registry} bind:active />
        {#if selectionGuide || attunementGuide}<div class="guides">{#if selectionGuide}<HowItWorks guide={selectionGuide.guide} section={selectionGuide.section} label="How the game picks a node" />{/if}{#if attunementGuide}<HowItWorks guide={attunementGuide.guide} section={attunementGuide.section} label="How attunement changes the odds" />{/if}</div>{/if}
        <div class="c-groups">
          {#each document.spawners as group, index}
            <div class="c-stack">
              <h3>{document.spawners.length > 1 ? `Group ${index + 1} · ` : ''}{formatNumber(group.spawners)} {group.spawners === 1 ? 'spot' : 'spots'}</h3>
              <SpawnerOdds options={group.options} skillCap={group.skillCap} {level} boosts={attunementBoosts(group.options, document.attunements, active)} oddsVerified={group.oddsVerified} current={document.ref.key} {registry} label={`Spawn odds, group ${index + 1}`} />
            </div>
          {/each}
        </div>
      </DetailsDisclosure>
    {/if}
      <DetailsDisclosure title="Timers" id="timers">
        {#if timerGuide}<HowItWorks guide={timerGuide.guide} section={timerGuide.section} label="How node timers work" />{/if}
        <div class="c-groups">
          {#each document.spawners as group, index}
            <div class="c-stack">
              <h3>{document.spawners.length > 1 ? `Group ${index + 1}` : 'Changing spots'}</h3>
              <dl class="timer-facts"><div><dt>Respawn</dt><dd>{duration(group.respawnSeconds)}, plus or minus up to {duration(group.jitterSeconds)}</dd></div><div><dt>Removed after use</dt><dd>{duration(group.despawnSeconds)}</dd></div></dl>
            </div>
          {/each}
          {#each document.placed as group, index}
            <div class="c-stack">
              <h3>{document.placed.length > 1 ? `Fixed spots, group ${index + 1}` : 'Fixed spots'}</h3>
              <dl class="timer-facts"><div><dt>Spots</dt><dd>{formatNumber(group.objects)}</dd></div><div><dt>Ready again after</dt><dd>{duration(group.cooldownSeconds)}</dd></div></dl>
            </div>
          {/each}
        </div>
      </DetailsDisclosure>
    </div>
    {/if}
    </Sections>
  </DetailFrame>
</article>

<style>
  .intro, .footnote, .explanation { color: var(--c-text-dim); line-height: 1.5; }
  .bonus, .requirement { line-height: 1.5; }
  .guides { display: flex; flex-wrap: wrap; gap: .4rem 1.25rem; }
  .bonus strong { color: var(--c-text-strong); }
  .side-content { display: grid; align-content: start; gap: 1rem; min-width: 0; }
  h3 { color: var(--c-text-strong); font: 600 1rem/1.4 var(--c-serif); }
  .spawn-facts div, .timer-facts div { display: flex; flex-wrap: wrap; justify-content: space-between; gap: .2rem .6rem; padding: .35rem 0; }
  .spawn-facts dt, .timer-facts dt { color: var(--c-text-dim); }
  .spawn-facts dd, .timer-facts dd { color: var(--c-text-strong); font-variant-numeric: tabular-nums; }
  .odds { display: grid; gap: .85rem; margin-top: .75rem; }
  .odds > a { width: fit-content; font-size: var(--c-text-small); }
</style>
