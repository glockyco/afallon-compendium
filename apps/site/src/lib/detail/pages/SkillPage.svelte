<script lang="ts">
  import { base } from '$app/paths';
  import type { PublicKindEntry, PublicSkill, SkillGatheringNodeRow, SkillRecipeRow } from '@afallon/contracts/public';
  import EntityLink from '../../EntityLink.svelte';
  import LinkedText from '../../LinkedText.svelte';
  import Requirements from '../../Requirements.svelte';
  import { formatNumber, nameOf } from '../../format';
  import AnswerCard from '../AnswerCard.svelte';
  import DetailFrame from '../DetailFrame.svelte';
  import DetailsDisclosure from '../DetailsDisclosure.svelte';
  import FactsCard from '../FactsCard.svelte';
  import { cumulativeExperience } from '../level-curve';
  import HowItWorks from '../HowItWorks.svelte';
  import { planColumns, type RelationColumn } from '../relation-table';
  import RelationTable from '../RelationTable.svelte';
  import Sections from '../Sections.svelte';
  import Section from '../Section.svelte';
  import TitleBlock from '../TitleBlock.svelte';
  import LevelCurve from '../sections/LevelCurve.svelte';

  import type { TailoringGuide } from '$lib/server/tailoring';
  import TailoringStart from '../sections/TailoringStart.svelte';

  import type { Walkthrough } from '$lib/server/walkthrough';
  export let starter: Walkthrough | undefined = undefined;
  import Starter from '../sections/Starter.svelte';
  export let tailoring: TailoringGuide = undefined;
  export let document: PublicSkill;
  export let registry: PublicKindEntry[];

  // Level bands summarize the published gate, never infer a required level for a recipe without one.
  const recipeBand = (row: SkillRecipeRow) => !row.product ? 'Unknown product' : row.requiredLevel === undefined ? 'Level Unknown' : row.requiredLevel < 1 ? 'No level requirement' : `Levels ${Math.floor((row.requiredLevel - 1) / 50) * 50 + 1}–${(Math.floor((row.requiredLevel - 1) / 50) + 1) * 50}`;
  const recipeOrder = (row: SkillRecipeRow) => row.requiredLevel === undefined ? Number.MAX_SAFE_INTEGER : row.requiredLevel;
  $: sortedRecipes = [...document.recipes].sort((a, b) => Number(!a.product) - Number(!b.product) || recipeOrder(a) - recipeOrder(b) || a.recipe.name.localeCompare(b.recipe.name));
  $: recipeBands = [...new Set(sortedRecipes.map(recipeBand))].map((label) => ({ label, rows: sortedRecipes.filter((row) => recipeBand(row) === label) }));

  // A level gate must be a conjunctive predicate on this skill, not a number in another requirement.
  const gate = (row: SkillGatheringNodeRow) => row.requirements.filter((group) => group.mode === 'all' && !group.checkCount)
    .flatMap((group) => group.requirements).find((requirement) => requirement.label.toLocaleLowerCase().startsWith(`${document.ref.name.toLocaleLowerCase()} `))?.label;
  const gateLevel = (row: SkillGatheringNodeRow) => {
    const match = gate(row)?.match(/\b(\d+)\b/);
    return match ? Number(match[1]) : undefined;
  };
  const nonGateRequirements = (row: SkillGatheringNodeRow) => row.requirements.filter((group) => group.mode === 'all' && !group.checkCount)
    .flatMap((group) => group.requirements).filter((requirement) => requirement.label !== gate(row));
  $: sortedNodes = [...document.gatheringNodes].sort((a, b) => (gateLevel(a) ?? 0) - (gateLevel(b) ?? 0) || nameOf(a.node).localeCompare(nameOf(b.node)));
  $: sharedRequirements = sortedNodes.length ? nonGateRequirements(sortedNodes[0]!)
    .filter((requirement, index, requirements) => requirements.findIndex((candidate) => candidate.label === requirement.label) === index)
    .filter((requirement) => sortedNodes.every((row) => nonGateRequirements(row).some((candidate) => candidate.label === requirement.label))) : [];
  $: sharedTool = sharedRequirements.length === 1 && /^has /i.test(sharedRequirements[0]!.label)
    ? sharedRequirements[0]!.spans.find((span) => 'ref' in span) : undefined;
  $: allVeins = sortedNodes.length > 0 && sortedNodes.every((row) => nameOf(row.node).endsWith(' Vein'));
  $: sharedToolArticle = sharedTool && 'ref' in sharedTool && /^[aeiou]/i.test(nameOf(sharedTool.ref)) ? 'an' : 'a';
  function extraRequirements(row: SkillGatheringNodeRow) {
    const levelGate = gate(row);
    return row.requirements.map((group) => group.mode === 'all' && !group.checkCount
      ? { ...group, requirements: group.requirements.filter((requirement) =>
        requirement.label !== levelGate && !sharedRequirements.some((shared) => shared.label === requirement.label)) }
      : group).filter((group) => group.requirements.length);
  }

  const recipeColumns: RelationColumn<SkillRecipeRow>[] = [
    { id: 'recipe', label: 'Product or Recipe', value: (row) => row.product ? nameOf(row.product) : row.recipe.name, sort: (row) => row.product ? nameOf(row.product) : row.recipe.name },
    { id: 'level', label: 'Level', numeric: true, value: (row) => row.requiredLevel, sort: (row) => row.requiredLevel },
    { id: 'station', label: 'Station', value: (row) => row.station ? nameOf(row.station) : undefined },
  ];
  const nodeColumns: RelationColumn<SkillGatheringNodeRow>[] = [
    { id: 'node', label: 'Node', value: (row) => nameOf(row.node), sort: (row) => nameOf(row.node) },
    { id: 'level', label: 'Level', numeric: true, value: (row) => gateLevel(row), sort: (row) => gateLevel(row) ?? 0 },
    { id: 'experience', label: 'XP', numeric: true, value: (row) => row.experience, sort: (row) => row.experience },
  ];
  $: sharedStation = document.recipes.length ? document.recipes.find((row) => row.station)?.station : undefined;
  $: stationShared = !!sharedStation && document.recipes.every((row) => !row.station || row.station.key === sharedStation.key);
  $: recipePlan = planColumns(recipeColumns.filter((column) => column.id !== 'station' || !stationShared), document.recipes);
  $: nodePlan = planColumns(nodeColumns, document.gatheringNodes);
  $: total = document.curve ? cumulativeExperience(document.curve)[document.curve.cap] : undefined;
  $: stats = [
    ...(document.facts.highestLevel ? [{ label: 'Highest level', value: formatNumber(document.facts.highestLevel), href: document.curve ? '#levels' : undefined }] : []),
    ...(document.recipes.length ? [{ label: 'Recipes', value: formatNumber(document.recipes.length), href: '#recipes' }] : []),
    ...(document.gatheringNodes.length ? [{ label: 'Gathering nodes', value: formatNumber(document.gatheringNodes.length), href: '#gathering-nodes' }] : []),
    ...(total !== undefined ? [{ label: 'Experience to highest level', value: formatNumber(total), href: '#levels' }] : []),
  ];
  const weaponCategory: Record<string, { value: string; singular: string }> = {
    'One-Handed Swords': { value: 'One handed sword', singular: 'a one-handed sword' },
    'Two-Handed Swords': { value: 'Two handed sword', singular: 'a two-handed sword' },
    Axes: { value: 'AXE', singular: 'an axe' }, 'Two-Handed Axes': { value: 'Two-Handed Axe', singular: 'a two-handed axe' },
    Bows: { value: 'BOW', singular: 'a bow' }, Staves: { value: 'STAFF', singular: 'a staff' },
    'Fist Weapons': { value: 'Fist weapon', singular: 'a fist weapon' }, Crossbows: { value: 'CROSSBOW', singular: 'a crossbow' },
    'Two-Handed Maces': { value: 'Two-Handed Mace', singular: 'a two-handed mace' },
  };
  $: weapon = weaponCategory[document.ref.name];
  $: weaponHref = weapon ? `${base}/items/?weapon=${encodeURIComponent(weapon.value)}` : `${base}/items/?itemType=WEAPON`;
  $: firstRecipe = sortedRecipes.find((row) => row.requiredLevel !== undefined) ?? sortedRecipes[0];
  $: lastRecipe = sortedRecipes.findLast((row) => row.requiredLevel !== undefined);
  $: firstNode = sortedNodes[0];
  $: lastNode = sortedNodes[sortedNodes.length - 1];
  $: levelingGuide = document.placedRules.find((rule) => rule.target === 'how-to-gain-experience' && rule.guide.slug === 'crafting-and-gathering')
    ?? document.placedRules.find((rule) => rule.target === 'how-to-gain-experience');
</script>

<article class="detail-page">
  <DetailFrame mobileRestFirst={Boolean(tailoring || starter)}>
    <div slot="head">
      <TitleBlock name={document.ref.name} imageUrl={document.art.icon ?? document.ref.icon ? `${base}/data/${(document.art.icon ?? document.ref.icon)!.url}` : undefined} typeLine="Skill" {registry} />
    </div>

    <div slot="answer">
      <AnswerCard title="How to level it" id="how-to-gain-experience">
        {#if starter}
          <p><LinkedText text={starter.summary} {registry} /></p>
          <div class="shortcuts">
            {#if starter.slug === 'mining' || starter.slug === 'metallurgy'}
              <a class="c-link" href={base + '/start/' + (starter.slug === 'mining' ? '#craft' : '#bar')}>Aradia's Camp</a>
              <a class="c-link" href="#getting-started">Oakenvale guide</a>
            {:else}
              <a class="c-link" href="#getting-started">Beginner's guide</a>
            {/if}
            {#if starter.product}
              <a class="c-link" href="#recipes">All {document.recipes.length} recipes</a>
            {:else}
              <a class="c-link" href="#gathering-nodes">Level requirements and XP</a>
            {/if}
          </div>
        {:else if tailoring}
          <p><LinkedText text={`You already know the first recipe. Turn ${tailoring.cloth.count} pieces of Linen Cloth into a Bolt of Linen at a Tailoring station to earn ${tailoring.xp} XP before bonuses.`} {registry} /></p>
          <div class="shortcuts">
            <a class="c-link" href="#getting-started">Beginner's guide</a>
            <a class="c-link" href="#recipes">All {document.recipes.length} recipes</a>
            {#if levelingGuide}<HowItWorks guide={levelingGuide.guide} section={levelingGuide.section} label="Crafting XP" />{/if}
          </div>
        {:else}
          {#if document.description}<p class="description">{document.description}</p>{/if}
          <ul class="routes">
            {#if document.experience.crafting && firstRecipe}
              <li><strong>Craft recipes</strong><span>Make a recipe for this skill. {#if firstRecipe.requiredLevel !== undefined}From <a class="c-link" href={`#${firstRecipe.anchor}`}>{firstRecipe.recipe.name} at level {formatNumber(firstRecipe.requiredLevel)}</a>{#if lastRecipe && lastRecipe !== firstRecipe}{' '}to <a class="c-link" href={`#${lastRecipe.anchor}`}>{lastRecipe.recipe.name} at level {formatNumber(lastRecipe.requiredLevel!)}</a>{/if}.{:else}See the <a class="c-link" href="#recipes">recipes</a> for their known requirements.{/if}</span></li>
            {/if}
            {#if document.experience.gathering && firstNode}
              <li><strong>Gather from nodes</strong><span>Each use gives the node's skill experience. From <EntityLink ref={firstNode.node} {registry} />{#if gate(firstNode)}{' '}({gate(firstNode)}){/if}{#if lastNode && lastNode !== firstNode}{' '}to <EntityLink ref={lastNode.node} {registry} />{#if gate(lastNode)}{' '}({gate(lastNode)}){/if}{/if}.</span></li>
            {/if}
            {#if document.experience.autoAttack}
              <li><strong>Auto-attack hits</strong><span>Every hit with {weapon?.singular ?? 'this weapon type'} gives {formatNumber(document.experience.autoAttack.perHit)} skill experience{document.facts.highestLevel ? ` until the skill reaches level ${formatNumber(document.facts.highestLevel)}` : ' below its highest level'}.{' '}<a class="c-link" href={weaponHref}>See All {document.ref.name.toLocaleLowerCase()}</a>.</span></li>
            {/if}
            {#if !document.experience.crafting && !document.experience.gathering && !document.experience.autoAttack}<li>No known experience source is listed for this skill.</li>{/if}
          </ul>
          {#if levelingGuide}<p class="guide"><HowItWorks guide={levelingGuide.guide} section={levelingGuide.section} /></p>{/if}
        {/if}
      </AnswerCard>
    </div>

    <div slot="side" class="side-content">
      <FactsCard facts={stats} title="At a Glance"><a slot="after" class="c-link progression" href={`${base}/mechanics/character-progression/`}>Character Progression</a></FactsCard>
      {#if document.curve && document.facts.highestLevel !== undefined && document.facts.highestLevel > 1}
        <DetailsDisclosure title="Level Curve" id="levels" summary="Experience and level breakpoints">
          <LevelCurve curve={document.curve} subject={document.ref.name} compact />
        </DetailsDisclosure>
      {/if}
    </div>

    <Sections>
      {#if starter}
        <Section title={document.ref.name + ' for Beginners'} id="getting-started">
          <Starter guide={starter} {registry} />
        </Section>
      {:else if tailoring}
        <Section title="Tailoring for Beginners" id="getting-started">
          <TailoringStart guide={tailoring} {registry} />
        </Section>
      {/if}

      {#if document.recipes.length}
        <Section id="recipes" title="Recipes" count={document.recipes.length} line={!starter && !tailoring && stationShared ? document.recipes.some((row) => !row.station) ? `Recipes use ${nameOf(sharedStation!)} unless a row says station not listed.` : `Recipes use ${nameOf(sharedStation!)}.` : undefined}>
          <div class="c-groups">
            {#each recipeBands as band}
              <div class="c-stack"><h3>{band.label} <span>{formatNumber(band.rows.length)}</span></h3>
                <RelationTable columns={recipePlan.columns} rows={band.rows} label={`Recipes: ${band.label}`} rowAnchors={(row) => [row.anchor]}>
                  <svelte:fragment slot="cell" let:row let:column>
                    {#if column === 'recipe'}{#if row.product}<EntityLink ref={row.product} {registry} />{:else}{row.recipe.name}<small class="exception">We don't know what it makes</small>{/if}{#if stationShared && !row.station}<small class="exception">Station not listed</small>{/if}
                    {:else if column === 'level' && row.requiredLevel !== undefined}{formatNumber(row.requiredLevel)}
                    {:else if column === 'station' && row.station}<EntityLink ref={row.station} {registry} />{/if}
                  </svelte:fragment>
                </RelationTable>
              </div>
            {/each}
          </div>
        </Section>
      {/if}

      {#if document.gatheringNodes.length}
        <Section id="gathering-nodes" title="Gathering Nodes" count={document.gatheringNodes.length}>
          {#if sharedTool && 'ref' in sharedTool}
            <p class="common-requirements">{allVeins ? 'Every vein' : 'Every listed node'} needs {sharedToolArticle} <EntityLink ref={sharedTool.ref} {registry} />.</p>
          {:else if sharedRequirements.length}
            <div class="common-requirements c-stack">Shared requirements<Requirements requirements={[{ mode: 'all', checkCount: false, requirements: sharedRequirements }]} {registry} kindLabels={false} /></div>
          {/if}
          <p>Level is the minimum skill required. XP is the base experience per use.</p>
          <RelationTable columns={nodePlan.columns} rows={sortedNodes} label="Gathering nodes" mobileAlignedNumbers sort={{ id: 'level', dir: 'asc' }}>
            <svelte:fragment slot="cell" let:row let:column>
              {#if column === 'node'}<EntityLink ref={row.node} {registry} hideFallbackIcon />{#if extraRequirements(row).length}<div class="common-requirements"><Requirements requirements={extraRequirements(row)} {registry} kindLabels={false} /></div>{/if}
              {:else if column === 'level'}{gateLevel(row) === undefined ? 'None' : formatNumber(gateLevel(row)!)}
              {:else if column === 'experience' && row.experience !== undefined}{formatNumber(row.experience)}{/if}
            </svelte:fragment>
          </RelationTable>
        </Section>
      {/if}
    </Sections>
  </DetailFrame>
</article>

<style>
  .shortcuts { display: flex; flex-wrap: wrap; align-items: baseline; gap: var(--c-space-caption) var(--c-space-group); }
  .description { color: var(--c-text-dim); line-height: 1.5; }
  .common-requirements { color: var(--c-text-dim); line-height: 1.5; }
  .routes { display: grid; gap: .75rem; list-style: none; padding: 0; }
  .routes li { display: grid; gap: .15rem; border-bottom: 1px solid var(--c-line-soft); padding: .3rem 0 .8rem; }
  .routes li:last-child { border-bottom: 0; padding-bottom: 0; }
  .routes strong { color: var(--c-text-strong); }
  .side-content { display: grid; align-content: start; gap: var(--c-space-block); min-width: 0; }
  .progression { display: inline-block; width: fit-content; min-height: 1.5rem; }
  .exception { display: block; color: var(--c-text-mute); }
  h3 { display: flex; align-items: baseline; gap: .5rem; color: var(--c-text-strong); font: 600 1.1rem/1.3 var(--c-serif); }
  h3 span { color: var(--c-text-dim); font: 400 .875rem/1.5 var(--c-sans); }
</style>
