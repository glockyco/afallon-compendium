<script lang="ts">
  import { base } from '$app/paths';
  import { page } from '$app/stores';
  import type { PublicKindEntry } from '@afallon/contracts/public';
  import EntityLink from './EntityLink.svelte';
  import { linkText, type TextPart } from './text-links';

  /** One of our own sentences. Its names and topics become links. */
  export let text = '';
  export let registry: PublicKindEntry[];
  /** Text that the reader has just read. What it links stays plain here. */
  export let before = '';
  /** Parts that the caller has linked already, for a text with other content between them. */
  export let parts: TextPart[] | undefined = undefined;

  $: shown = parts ?? (() => {
    const options = { page: $page.url.pathname.slice(base.length), refs: $page.data.textRefs, seen: new Set<string>() };
    linkText(before, options);
    return linkText(text, options);
  })();
</script>

{#each shown as part}{#if part.kind === 'text'}{part.text}{:else if part.kind === 'topic'}<a class="c-link" href={base + part.href}>{part.text}</a>{:else}<EntityLink ref={part.ref} label={part.text} {registry} prose hideFallbackIcon tooltip={!part.ref.variant} />{/if}{/each}
