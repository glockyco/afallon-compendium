<script lang="ts">
  import { onMount } from 'svelte';

  import StaticDisclosure from './StaticDisclosure.svelte';

  export let count: number;
  export let summary = `Show ${count} more`;
  let enhanced = false;
  onMount(() => { enhanced = true; });
</script>

{#if enhanced}
  <slot name="control" />
{:else}
  <!-- Native disclosure keeps every extra link available in static HTML and without JavaScript. -->
  <StaticDisclosure {summary}><slot /></StaticDisclosure>
{/if}
