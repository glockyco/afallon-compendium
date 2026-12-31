<script lang="ts">
  import type { EntityRef } from '@afallon/contracts/public';
  import HowItWorks from './HowItWorks.svelte';
  export let label: string;
  /** A short qualifier under the value, such as "Per kill". */
  export let note: string | undefined = undefined;
  /** The guide section that explains how the game computes the value. */
  export let guide: { guide: EntityRef; section: string } | undefined = undefined;
</script>

<div class="fact-row"><dt>{label}</dt><dd><slot />{#if note}<span class="note">{note}</span>{/if}{#if guide}<span class="guide"><HowItWorks guide={guide.guide} section={guide.section} /></span>{/if}</dd></div>

<style>
  /* The rows share the columns of the list, so labels and values line up. */
  .fact-row { display: contents; }
  dt { color: var(--c-text-dim); }
  dd { min-width: 0; color: var(--c-text); overflow-wrap: break-word; }
  .guide { display: block; margin-top: .2rem; }
  .note { display: block; color: var(--c-text-mute); font-size: var(--c-text-small); }
  /* On a narrow screen each label sits above its value, and a margin separates one pair from the next. */
  @media (max-width: 640px) { .fact-row:not(:last-child) dd { margin-bottom: .45rem; } }
</style>
