<script lang="ts">
  import type { PublicKindEntry, RequirementGroup } from '@afallon/contracts/public';
  import EntityLink from './EntityLink.svelte';
  import RequirementList from './RequirementList.svelte';

  export let requirements: RequirementGroup[];
  export let registry: PublicKindEntry[];
  export let kindLabels = true;
  export let opensSentence = true;
</script>

{#if requirements.length}
  <RequirementList {requirements} {kindLabels} {opensSentence} let:ref><EntityLink {ref} {registry} /></RequirementList>
{/if}
