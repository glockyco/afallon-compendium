<script lang="ts">
  import type { LootGuide, PublicKindEntry } from '@afallon/contracts/public';
  import { clothGroupText, worldLootGroupText } from '../../format';
  import { CHARACTER_LEVEL, readerLevels } from '../../reader-levels';
  import DropTable from '../DropTable.svelte';
  import LinkedText from '../../LinkedText.svelte';
  import GuideSection from '../GuideSection.svelte';
  import Hero from '../Hero.svelte';
  import { lootAtLevel, steadyLevel } from '../level-loot';
  import LevelControl from '../LevelControl.svelte';
  import LootGroup from '../LootGroup.svelte';
  import RulePhrase from '../sections/RulePhrase.svelte';
  import Sections from '../Sections.svelte';
  import TitleBlock from '../TitleBlock.svelte';

  export let document: LootGuide;
  export let registry: PublicKindEntry[];

  const pickDetails = new Set(['supply-pack-picks', 'supply-pack-world-loot']);
  const creatureGroups = [
    { title: 'How tables choose items', ids: ['creature-loot-entry-rolls', 'creature-loot-minimum'] },
    { title: 'World Loot and level limits', ids: ['creature-world-loot-gates', 'creature-loot-level-band'] },
    { title: 'Party size', ids: ['creature-loot-player-reward'] },
  ];
  const lootChanceRuleId = 'creature-loot-chance-inversion';
  const groupedCreatureRules = new Set([...creatureGroups.flatMap((group) => group.ids), lootChanceRuleId]);
  // World Loot and cloth at one creature level, which starts at the reader's character level. From `steady` on, every
  // level gives the same, so the control stops there.
  $: steady = steadyLevel(document);
  let chosenLevel: number | undefined;
  $: creatureLevel = Math.min(steady, chosenLevel ?? $readerLevels[CHARACTER_LEVEL] ?? 1);
  $: loot = lootAtLevel(document, creatureLevel);
  $: orHigher = creatureLevel === steady;
  const choose = (value: number | undefined) => { if (value !== undefined) chosenLevel = value; };
</script>

{#snippet levelControl(id: string)}
  <div class="level"><LevelControl {id} label="Creature level" min={1} max={steady} level={creatureLevel} onSelect={choose} compact slider={false} /></div>
{/snippet}

<article class="detail-page">
  <TitleBlock name={document.ref.name} {registry} />
  <Hero><p class="c-prose"><LinkedText text={document.overview} {registry} /></p></Hero>
  <Sections>
    {#each document.sections as section (section.id)}
      {@const detailRules = section.id === 'supply-packs' ? section.rules.filter((rule) => pickDetails.has(rule.id)) : []}
      {@const creatureDetails = section.id === 'creature-drops'}
      {@const lootChanceRule = creatureDetails
        ? section.rules.find((rule) => rule.id === lootChanceRuleId && rule.status === 'verified')
        : undefined}
      {@const otherCreatureRules = creatureDetails
        ? section.rules.filter((rule) => rule.status === 'verified' && rule.id !== 'creature-loot-table-gate' && !groupedCreatureRules.has(rule.id))
        : []}
      <GuideSection {section} {registry} rules={section.rules.filter((rule) => creatureDetails
        ? rule.id === 'creature-loot-table-gate' || rule.status === 'unknown'
        : !detailRules.length || !pickDetails.has(rule.id))}>
        {#if creatureDetails}
          <details class="rule-details c-disclosure">
            <summary>More about creature drops</summary>
            {#each creatureGroups as group (group.title)}
              {@const rules = section.rules.filter((rule) => rule.status === 'verified' && group.ids.includes(rule.id))}
              {#if rules.length}
                <div class="rule-group">
                  <h3>{group.title}</h3>
                  {#each rules as rule (rule.id)}<div class="rule-line"><RulePhrase {rule} {registry} /></div>{/each}
                </div>
              {/if}
            {/each}
            {#if otherCreatureRules.length}
              <div class="rule-group">
                <h3>Other creature drops</h3>
                {#each otherCreatureRules as rule (rule.id)}<div class="rule-line"><RulePhrase {rule} {registry} /></div>{/each}
              </div>
            {/if}
          </details>
          {#if lootChanceRule}
            <section id="loot-chance" class="loot-chance" aria-labelledby="loot-chance-title">
              <h3 id="loot-chance-title">Loot Chance and Luck</h3>
              <p><LinkedText text="Loot Chance is a stat that affects ordinary creature drops. Item pages show drop chances without Loot Chance bonuses." {registry} /></p>
              <div class="rule-line"><RulePhrase rule={lootChanceRule} {registry} /></div>
            </section>
          {/if}
          {#if loot.worldLoot}
            <section id="world-loot" class="level-loot" aria-labelledby="world-loot-title">
              <h3 id="world-loot-title">World Loot by Creature Level</h3>
              {@render levelControl('loot-world-level')}
              <LootGroup line={worldLootGroupText(creatureLevel, loot.worldLoot, loot.worldLoot.rows.length, orHigher)}>
                {#if loot.worldLoot.rows.length}<DropTable rows={loot.worldLoot.rows} {registry} label={`World Loot at creature level ${creatureLevel}`} />{/if}
              </LootGroup>
            </section>
          {/if}
        {/if}
        {#if section.id === 'cloth' && loot.cloth}
          <div class="level-loot">
            {@render levelControl('loot-cloth-level')}
            <LootGroup line={clothGroupText(creatureLevel, loot.cloth, loot.cloth.rows.length, orHigher)}>
              <DropTable rows={loot.cloth.rows} rate="cloth" quantity={false} {registry} label={`Cloth at creature level ${creatureLevel}`} />
            </LootGroup>
          </div>
        {/if}
        {#if detailRules.length}
          <details class="pick-details c-disclosure"><summary>How supply pack picks work</summary>
            {#each detailRules as rule (rule.id)}<div class="rule-line"><RulePhrase {rule} {registry} /></div>{/each}
          </details>
        {/if}
      </GuideSection>
    {/each}
  </Sections>
</article>

<style>
  .pick-details, .rule-details { border-top: 1px solid var(--c-line-soft); padding-top: .8rem; }
  .pick-details .rule-line, .rule-details .rule-line { margin: .6rem 0 0; line-height: 1.55; }
  .rule-group { margin-top: 1rem; }
  .rule-group h3 { margin: 0; color: var(--c-text-strong); font-size: var(--c-text-body); }
  .loot-chance, .level-loot { display: grid; gap: .55rem; padding-top: .8rem; border-top: 1px solid var(--c-line-soft); scroll-margin-top: 7rem; }
  .loot-chance h3, .level-loot h3 { margin: 0; color: var(--c-text-strong); font-size: var(--c-text-body); }
  .loot-chance p, .loot-chance .rule-line { margin: 0; line-height: 1.55; }
  .level { display: flex; justify-content: flex-start; }
  .rule-line { text-wrap: balance; }
  @supports (text-wrap: pretty) { .rule-line { text-wrap: pretty; } }
</style>
