<script lang="ts">
  import { onlyFriendlyRoles } from '@afallon/contracts/public/helpers';
  import type { PublicNpc } from '@afallon/contracts/public';
  import EntityHeader, { type HeaderFact } from './EntityHeader.svelte';
  import { npcHealthText } from './detail/npc-stats';
  import { creatureTypeLabel, nameOf, npcLevelText, npcTypeLabel, placesText, roleLabel } from './format';

  export let document: PublicNpc;
  export let variant: string | undefined = undefined;

  $: selected = document.variants.find((candidate) => candidate.anchor === variant);
  $: record = { ...document.facts, ...selected?.facts };
  $: level = selected?.level ?? document.facts.level;
  $: locations = selected ? document.locations.filter((location) => location.variants.includes(selected.anchor)) : document.locations;
  $: places = placesText(selected ? locations.map((location) => location.label) : document.places.map((place) => place.label));
  $: kind = [npcTypeLabel(record.npcType), creatureTypeLabel(record.creatureType), ...record.roles.map(roleLabel)].filter((part, index, parts) => part && parts.indexOf(part) === index).join(' · ');
  $: health = onlyFriendlyRoles(record.roles) ? undefined : npcHealthText(record.stats, level);
  $: facts = [
    ...(kind ? [{ label: 'Type', value: kind }] : []),
    ...(level ? [{ label: 'Level', value: npcLevelText(level) }] : []),
    ...(places ? [{ label: 'Found in', value: places }] : []),
    ...(health ? [{ label: 'Health', value: health }] : []),
    ...(record.faction ? [{ label: 'Faction', value: nameOf(record.faction) }] : []),
  ] satisfies HeaderFact[];
</script>

<article><EntityHeader name={document.ref.name} art={selected?.portrait ?? document.art.portrait ?? document.art.icon ?? document.ref.icon} artRole="portrait" {facts} description={document.description} compact />
  {#if selected && document.variantFields.length}<p class="context">{selected.label}</p>{/if}
</article>

<style>.context { margin: .5rem 0 0; color: var(--c-text-dim); font-size: .875rem; }</style>
