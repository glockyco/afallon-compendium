<script lang="ts">
  import type { GuideSection, MechanicsRule, PublicKindEntry } from '@afallon/contracts/public';
  import LinkedText from '../LinkedText.svelte';
  import Section from './Section.svelte';
  import RulePhrase from './sections/RulePhrase.svelte';

  /** A topic section supplies its lead and rules; pages may compose a different rule layout in the default slot. */
  export let section: GuideSection;
  export let registry: PublicKindEntry[];
  export let rules: MechanicsRule[] = section.rules;
  /** The heading level, 3 when the section sits inside a titled part of its page. */
  export let level: 2 | 3 = 2;
  // A name that the lead or an earlier rule links stays plain in the rules after it.
  const textBefore = (rows: MechanicsRule[], index: number) => [section.lead, ...rows.slice(0, index).map((rule) => rule.phrase)].join(' ');
  $: verified = rules.filter((rule) => rule.status === 'verified');
  $: unknown = rules.filter((rule) => rule.status === 'unknown');
</script>

<!-- The section reads as prose: the lead, its computed values, and then the verified rules. `top` holds data that readers
     need before the rules, and the default slot holds tables and examples. Unknown rules close the section as notes. -->
<Section id={section.id} title={section.title} {level}>
  {#if section.lead || $$slots.lead}<p class="lead"><LinkedText text={section.lead} {registry} /><slot name="lead" /></p>{/if}
  <slot name="top" />
  {#each verified as rule, index (rule.id)}<div class="rule"><RulePhrase {rule} {registry} before={textBefore(verified, index)} /></div>{/each}
  <slot />
  {#if unknown.length}
    <details class="unknown c-disclosure"><summary>Unconfirmed Details</summary>
      {#each unknown as rule (rule.id)}<div class="rule-line"><RulePhrase {rule} {registry} /></div>{/each}
    </details>
  {/if}
</Section>

<style>
  .lead, .rule, .unknown { line-height: 1.55; }
  .rule-line { text-wrap: balance; }
  @supports (text-wrap: pretty) { .rule-line { text-wrap: pretty; } }
  .unknown { border-top: 1px solid var(--c-line-soft); padding-top: .8rem; }
  .unknown .rule-line { margin: .6rem 0 0; }
</style>
