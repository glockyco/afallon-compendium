<script lang="ts">
  import { phraseParts } from '@afallon/contracts/public/helpers';
  import type { MechanicsRule, PublicKindEntry, Ref } from '@afallon/contracts/public';
  import { base } from '$app/paths';
  import { page } from '$app/stores';
  import EntityLink from '../../EntityLink.svelte';
  import LinkedText from '../../LinkedText.svelte';
  import { linkText, refTarget } from '../../text-links';
  import { shownRowCount } from '../relation-table';
  import StaticMore from '../StaticMore.svelte';

  export let rule: Pick<MechanicsRule, 'phrase' | 'operands' | 'links'>;
  export let registry: PublicKindEntry[];
  /** On an entity page, its own name and icon are text, never a link back to the same page. */
  export let self: string | undefined = undefined;

  /** Text that the reader has just read. What it links stays plain here. */
  export let before = '';

  // A phrase names its links inside the sentence with `{#n}`, or leads into a closing list of them. A long closing list
  // shows its first few, as lists of rows do.
  let expanded = false;
  $: parts = phraseParts(rule.phrase);
  $: inline = parts.some((part) => part.kind === 'link');
  // The rule's own links come first. The other names and topics of its sentence link once each.
  $: linked = (() => {
    const options = { page: $page.url.pathname.slice(base.length), refs: $page.data.textRefs, seen: new Set(inline ? rule.links.flatMap((ref) => ref.key === null ? [] : [refTarget(ref)]) : []) };
    linkText(before, options);
    return parts.map((part, index) => part.kind === 'text' ? linkText(index > 0 && parts[index - 1]!.kind === 'link' ? part.text.replace(/^s(?![\w-])/, '') : part.text, options) : undefined);
  })();
  // Only an open phrase, such as "Altars can give", leads into the list of its links.
  $: listed = inline || /[.!?]$/.test(rule.phrase) ? [] : rule.links;
  $: shown = shownRowCount(listed.length, expanded);
  $: closing = listed.slice(0, shown);
  const operand = (name: string) => Object.hasOwn(rule.operands, name)
    ? rule.operands[name]!.toLocaleString('en-US', { maximumFractionDigits: 4 })
    : `{${name}}`;
  // "{#0}s" keeps its ending inside the link.
  const plural = (index: number) => { const next = parts[index + 1]; return next?.kind === 'text' && /^s(?![\w-])/.test(next.text); };
  // "A", "A and B", "A, B, and C". A shortened list ends with its control instead of "and".
  const separator = (index: number, count: number, complete: boolean) =>
    index === 0 ? ' ' : complete && index === count - 1 ? (count === 2 ? ' and ' : ', and ') : ', ';
  const shownRef = (ref: Ref): Ref => self && ref.key === self ? { ...ref, slug: undefined } : ref;
</script>

{#each parts as part, index}{#if part.kind === 'text'}<LinkedText parts={linked[index]} {registry} />{:else if part.kind === 'operand'}{operand(part.name)}{:else}{@const ref = rule.links[part.index]}{#if ref}<EntityLink ref={shownRef(ref)} label={plural(index) ? `${ref.key === null ? ref.label : ref.name}s` : undefined} {registry} prose hideFallbackIcon />{/if}{/if}{/each}{#if closing.length}<span class="links">{#each closing as ref, index}{separator(index, closing.length, shown === listed.length)}<EntityLink ref={shownRef(ref)} {registry} />{/each}{#if shown === listed.length}.{/if}</span>{#if shown < listed.length}<StaticMore count={listed.length - shown}><svelte:fragment slot="control">{', '}<button type="button" class="c-action more" on:click={() => (expanded = true)}>Show {listed.length - shown} More</button></svelte:fragment><span class="links">{#each listed.slice(shown) as ref, index}{separator(index, listed.length - shown, true)}<EntityLink ref={shownRef(ref)} {registry} />{/each}.</span></StaticMore>{/if}{/if}

<style>
  .more { margin-left: .2rem; }
</style>
