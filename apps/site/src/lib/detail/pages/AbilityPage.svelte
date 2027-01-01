<script lang="ts">
  import { base } from '$app/paths';
  import type { AbilityVersion, PublicAbility, PublicKindEntry } from '@afallon/contracts/public';
  import EntityLink from '../../EntityLink.svelte';
  import { listText, nameOf } from '../../format';
  import NativeText from '../../NativeText.svelte';
  import Requirements from '../../Requirements.svelte';
  import { isNamedAppliedEffect } from '../effect-outcome';
  import AnswerCard from '../AnswerCard.svelte';
  import DetailFrame from '../DetailFrame.svelte';
  import TitleBlock from '../TitleBlock.svelte';
  import AppliedEffects from '../sections/AppliedEffects.svelte';
  import AbilityScalingSection from '../sections/AbilityScalingSection.svelte';
  import AbilityReferencesSection from '../sections/AbilityReferencesSection.svelte';
  import AbilityVersionsSection from '../sections/AbilityVersionsSection.svelte';
  import LearnedBySection from '../sections/LearnedBySection.svelte';
  import { rankStatNote } from '../scaling-formula';
  import SideCard from '../SideCard.svelte';
  import Section from '../Section.svelte';
  import Sections from '../Sections.svelte';

  export let document: PublicAbility;
  export let registry: PublicKindEntry[];

  // The game data doesn't connect a tamed beast with its abilities. Patch 0.16.3 says that beasts can taunt.
  const PET_ABILITIES: Record<string, string> = { 'abilities:382': "A Hunter's tamed beast uses it." };
  // A reader who can learn the ability wants the version that they learn. Creatures can use another one.
  const uses = (version: AbilityVersion) => version.usedBy.length + version.usedByItems.length + version.unlockedByActions.length;
  $: learned = document.versions.filter((version) => version.learnedBy.length);
  $: main = (learned.length ? learned : document.versions).reduce((chosen, version) => uses(version) > uses(chosen) ? version : chosen);
  $: learners = [...new Set(main.learnedBy.map((entry) => nameOf(entry.class)))];
  $: icon = main.icon ?? document.art.icon ?? document.ref.icon;
  $: firstRank = main.ranks[0];
  $: hasSources = document.versions.some((version) => version.learnedBy.length || version.usedBy.length || version.usedByItems.length || version.unlockedByActions.length);
  $: everyCharacter = document.versions.some((version) => version.everyCharacter);
  $: grantOnly = hasSources && document.versions.every((version) => !version.learnedBy.length && !version.usedBy.length && !version.usedByItems.length);
  let showAllUsers = false;
</script>

<article class="detail-page">
  <DetailFrame side={main.useRequirements.length > 0}>
    <div slot="head"><TitleBlock name={document.ref.name} imageUrl={icon ? `${base}/data/${icon.url}` : undefined} {registry} /></div>
    <div slot="answer"><AnswerCard title="What it does">
      {#if document.versions.length > 1}<p class="version">{#if learners.length}{listText(learners)} version. <a class="c-link" href="#versions">Compare all {document.versions.length} versions</a>{:else}Version {document.versions.indexOf(main) + 1} of {document.versions.length}{/if}</p>{/if}
      {#if firstRank}
        {#if main.ranks.length > 1}<h3>Rank {firstRank.rankIndex + 1}</h3>{/if}
        <NativeText lines={firstRank.lines} />
        {@const stats = rankStatNote(main.appliedEffects, firstRank.rankIndex)}
        {#if stats}<p class="stats">{stats}</p>{/if}
      {/if}
      {#if main.appliedEffects.some(isNamedAppliedEffect)}<AppliedEffects rows={main.appliedEffects} {registry} heading={false} />{/if}
      {#if everyCharacter}<p>Every character can use it.</p>{:else if PET_ABILITIES[document.ref.key]}<p>{PET_ABILITIES[document.ref.key]}</p>{:else if !hasSources}<p class="source-note">We don't know who uses this ability.</p>{/if}
    </AnswerCard></div>
    <div slot="side"><SideCard title="Use requirements"><Requirements requirements={main.useRequirements} {registry} kindLabels={false} /></SideCard></div>
    <Sections>
      <AbilityScalingSection rows={main.appliedEffects} {registry} />
      {#if hasSources}
        <Section id="learners-and-users" title={grantOnly ? 'How it is granted' : 'Who learns and uses it'}>
          <div class="sources">
            <LearnedBySection versions={document.versions} {registry} />
            <AbilityReferencesSection versions={document.versions} relation="usedBy" {registry} compact onShowAll={() => (showAllUsers = true)} />
            <AbilityReferencesSection versions={document.versions} relation="usedByItems" {registry} compact onShowAll={() => (showAllUsers = true)} />
            {#each main.unlockedByActions as action}
              <p>{#if action.label === 'Dialogue'}A dialogue grants this ability.{:else}{action.label} grants this ability{/if}{#if action.owner}{' '}in <EntityLink ref={action.owner} {registry} />{/if}{action.label === 'Dialogue' ? '' : '.'}</p>
            {/each}
          </div>
        </Section>
      {/if}
      <AbilityVersionsSection versions={document.versions} {registry} {showAllUsers} icon={document.art.icon ?? document.ref.icon} />
    </Sections>
  </DetailFrame>
</article>

<style>
  .source-note { color: var(--c-text-dim); }
  .sources { display: grid; gap: 1rem; }
  .version { color: var(--c-text-dim); font-size: var(--c-text-small); }
  .stats { color: var(--c-text-dim); font-size: var(--c-text-small); }
  h3 { color: var(--c-accent-strong); font: 600 var(--c-text-body)/1.25 var(--c-serif); }
</style>
