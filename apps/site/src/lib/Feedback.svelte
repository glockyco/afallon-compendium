<script lang="ts">
  import { page } from '$app/stores';
  export let version: string | undefined;
  let note = '';
  let status = '';
  $: report = [$page.url.pathname, version && 'Afallon ' + version, note.trim()].filter(Boolean).join('\n');
  async function copy() {
    try { await navigator.clipboard.writeText(report); status = 'Copied. Paste into your preferred community channel.'; }
    catch { status = 'Select the report below and copy it manually.'; }
  }
</script>

<details>
  <summary>Found a problem with this page?</summary>
  <div class="c-stack">
    <label>What did you expect to find?
      <textarea rows="3" maxlength="1600" bind:value={note} on:input={() => status = ''}></textarea>
    </label>
    <p>Copy your note with the page path and game version. Nothing is sent automatically.</p>
    <button type="button" class="c-action" disabled={!note.trim()} on:click={copy}>Copy Report</button>
    <span role="status">{status}</span>
    {#if status}<pre>{report}</pre>{/if}
  </div>
</details>
<style>
  details { margin-bottom: var(--c-space-block); max-width: 40rem; }
  summary { color: var(--c-accent); cursor: pointer; }
  div { padding-top: var(--c-space-block); }
  textarea, pre { display: block; width: 100%; margin-top: var(--c-space-caption); padding: .6rem; color: var(--c-text); font: inherit; background: var(--c-surface-1); border: 1px solid var(--c-line-strong); white-space: pre-wrap; overflow-wrap: anywhere; }
  button { justify-self: start; }
</style>
