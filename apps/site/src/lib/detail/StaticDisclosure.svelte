<script lang="ts">
  import { setContext } from 'svelte';
  import { STATIC_DISCLOSURE } from './static-disclosure';

  export let summary: string;
  // Only the native, no-JavaScript fallback inherits this flag. Expanded rows
  // and controls use the full interactive links after hydration.
  setContext(STATIC_DISCLOSURE, true);
</script>

<details class="static-more">
  <summary>{summary}</summary>
  <slot />
</details>

<style>
  details { min-width: 0; }
  summary { width: fit-content; margin: .5rem .75rem; color: var(--c-accent); cursor: pointer; font-size: var(--c-text-small); text-decoration: underline; text-underline-offset: .2em; }
  summary:focus-visible { outline: 2px solid var(--c-accent); outline-offset: 2px; }
</style>
