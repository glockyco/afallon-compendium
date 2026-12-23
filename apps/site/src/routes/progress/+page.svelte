<script lang="ts">
  import { base } from '$app/paths';
  import { onDestroy } from 'svelte';
  import PageShell from '$lib/PageShell.svelte';
  import SeoHead from '$lib/SeoHead.svelte';
  import { progress } from '$lib/progress/session';
  import { match } from '$lib/progress/match';
  import Reader from '$lib/progress/reader.worker?worker&inline';
  import type { Snapshot } from '$lib/progress/read';
  import type { PageData } from './$types';
  export let data: PageData;
  const sampleData = {
    SaveFormatVersion:1, CharacterName:'River', ClassID:1, RaceID:1, Level:2,
    Quests:[{questID:55,state:0}], KilledNPCs:[{npcID:17,killedAmount:2}],
    Recipes:[{ID:35,rank:0,known:false},{ID:128,rank:1,known:true}], LearnedRecipes:[],
    DiscoveredRegions:[{regionName:'Abandoned quarry'}],
  };
  let reader: Worker | undefined;
  let error = '';
  let busy = false;
  let view: 'quests' | 'kills' | 'regions' | 'recipes' = 'quests';
  let filter = 'Recorded entries';
  let needle = '';
  let limit = 30;
  function cancel() {
    reader?.terminate();
    reader = undefined;
    busy = false;
  }
  onDestroy(cancel);
  function reset() { filter = 'Recorded entries'; needle = ''; limit = 30; }
  function clear() { cancel(); progress.set(null); error = ''; reset(); }
  function load(file: File, sample = false) {
    cancel();
    error = '';
    busy = true;
    try {
      const worker = reader = new Reader();
      worker.onerror = () => {
        if (worker !== reader) return;
        error = 'The reader stopped. Try a smaller file.';
        cancel();
      };
      worker.onmessage = ({ data: result }: MessageEvent<{error?: string; snapshot?: Snapshot}>) => {
        if (worker !== reader) return;
        if (result.snapshot) {
          progress.set({ snapshot: result.snapshot, sample, build:data.buildId, catalog:data.catalogId });
          view = 'quests';
          reset();
        } else error = result.error ?? 'Unable to read this file.';
        cancel();
      };
      worker.postMessage(file);
    } catch { cancel(); error = 'This browser could not start a local file reader.'; }
  }
  $: save = $progress?.catalog === data.catalogId && $progress.build === data.buildId ? $progress.snapshot : null;
  $: group = save && match(save[view], data.groups[view]);
  $: options = ['Recorded entries', ...(view === 'quests' ? ['Open','Ready to turn in','Turned in','Abandoned'] :
    view === 'recipes' ? ['Unlearned','Known'] : view === 'kills' ? ['Confirmed bosses'] : ['Confirmed areas']), 'Unknown','All'];
  $: rows = (group?.rows ?? []).filter((row) => row.name.toLowerCase().includes(needle.trim().toLowerCase()) &&
    (filter === 'All' || (filter === 'Recorded entries' && row.recorded) || filter === row.status ||
      (filter === 'Confirmed bosses' && row.boss && row.count) || (filter === 'Confirmed areas' && row.status === 'Recorded')));
  $: visible = rows.slice(0,limit);
  $: byZone = view === 'quests' && ['Open','Ready to turn in'].includes(filter);
  $: zones = byZone ? [...new Set(visible.flatMap((row) => row.zones?.length ? row.zones : ['Unassigned']))].sort() : [''];
</script>

<SeoHead title="Character Progress | Afallon Compendium" description="Read an Afallon character file locally to check quest status, kills, discoveries and recipes." />
<PageShell registry={data.registry} release={data.release} crumbs={[{ label:'Compendium',href:base+'/' },{ label:'Character Progress' }]}>
  <article class="reader-tool c-sections" data-sveltekit-preload-data="off" data-sveltekit-preload-code="off">
    <header class="c-stack">
      <h1>Character Progress</h1>
      <p>Your save is read in this browser, not uploaded, and not changed.</p>
      <p>Choose one character’s file. No shared state file is needed. Refreshing or closing this tab clears the selection. Select the file again after playing.</p>
      <details>
        <summary>Where is my Windows save?</summary>
        <code>%USERPROFILE%/<wbr />AppData/<wbr />LocalLow/<wbr />Stargazing interactive/<wbr />Afallon/<wbr />&lt;Name&gt;_RPGBCharacter.txt</code>
      </details>
      <div class="actions">
        <label class="picker">Choose Save<input type="file" accept=".txt,.json" on:change={(event) => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = '';
          if (file) load(file);
        }} /></label>
        <button type="button" on:click={() => load(new File([JSON.stringify(sampleData)],'sample.txt'),true)}>Try Sample</button>
        {#if $progress || busy}<button type="button" on:click={clear}>Clear Save</button>{/if}
      </div>
      {#if busy}<p role="status">Reading locally…</p>{/if}
      {#if error}<p role="alert">{error}{#if $progress}{' '}Your previous selection is still shown.{/if}</p>{/if}
    </header>
    {#if $progress && !save}
      <p>The reference data changed. Choose your file again.</p>
    {:else if save}
      <section class="c-stack">
        <h2>{#if $progress?.sample}Sample{' · '}{/if}<bdi>{save.name || 'Selected character'}</bdi></h2>
        {#if !save.verifiedFormat}
          <p>Unknown or missing save format. This reader cannot verify progress for this file.</p>
        {:else}
          <p>{data.groups.races.find((r) => r.id === String(save.race))?.name ?? 'Unknown race'} · {data.groups.classes.find((r) => r.id === String(save.profession))?.name ?? 'Unknown class'} · {save.level && data.cap && save.level <= data.cap ? 'Level ' + save.level : 'Level unknown'}</p>
          <a class="c-link" data-sveltekit-preload-data="off" href={base+'/planner/'}>Plan a character with this race, class and level</a>
          <p>Matched against Afallon {data.release.version}. The save format does not confirm the game version. Missing records are unknown.</p>
        {/if}
      </section>
      {#if save.verifiedFormat && group}
        <section class="c-stack">
          <div class="actions">
            <label>Progress<select bind:value={view} on:change={reset}>
              <option value="quests">Quests</option><option value="kills">NPC kills</option>
              <option value="regions">Discoveries</option><option value="recipes">Recipes</option>
            </select></label>
            <label>Show<select bind:value={filter} on:change={() => limit = 30}>{#each options as option}<option>{option}</option>{/each}</select></label>
            <label>Filter by name<input type="search" bind:value={needle} on:input={() => limit = 30} /></label>
          </div>
          {#if !group.available}<p>The save has no readable records for this category.</p>{/if}
          {#if group.unmatched || group.unreadable}<p>{group.unmatched} unmatched and {group.unreadable} unreadable records in this category.</p>{/if}
          {#if view === 'regions'}<p>Only recorded discoveries with one matching map area are confirmed. Shared area names and missing entries remain unknown.</p>
          {:else if view === 'quests'}<p>Select Open or Ready to turn in to group quests by starting zone.</p>
          {:else if view === 'recipes'}<p>Conflicting recipe records are shown as unknown. <a class="c-link" href={base + '/recipes/'}>Browse recipes</a></p>
          {:else}<p>Only positive counts confirm a kill. <a class="c-link" href={base + '/map/?categories=boss'}>Find bosses on the map</a></p>{/if}
          <p role="status">{rows.length ? 'Showing ' + visible.length + ' of ' + rows.length : 'No matches in this view.'}</p>
          {#each zones as zone}
            {#if zone}<h3>{zone}</h3>{/if}
            <ul>
              {#each visible.filter((r) => !zone || (r.zones?.length ? r.zones.includes(zone) : zone === 'Unassigned')) as row}
                <li>
                  <a class="c-link" href={base + row.href}>{row.name}</a>
                  <span>{row.count ? 'Killed × ' + row.count : row.status === 'Recorded' ? 'Discovered' : row.status}</span>
                  {#if row.map && row.status === 'Recorded'}<a class="c-link" href={base + row.map}>Map</a>{/if}
                </li>
              {/each}
            </ul>
          {/each}
          {#if limit < rows.length}<button type="button" on:click={() => limit += 30}>Show More</button>{/if}
        </section>
      {/if}
    {/if}
  </article>
</PageShell>
<style>
  code, bdi { overflow-wrap: anywhere; }
  summary { color: var(--c-accent); cursor: pointer; }
  code { display: block; margin-top: var(--c-space-caption); padding: var(--c-space-block); color: var(--c-text-soft); background: var(--c-surface-1); font-size: .88rem; }
  .actions, li { display:flex; flex-wrap:wrap; gap: var(--c-space-block); align-items:center; }
  .actions button { width: auto; }
  .actions label { flex: 1 1 10rem; min-width: 0; }
  .actions .picker { display: flex; flex: none; align-items: center; position: relative; overflow: hidden; min-height: 44px; padding: .6rem 1rem; border-radius: var(--c-radius-sm); color: var(--c-surface-deep); background: var(--c-accent); font-weight: 700; }
  .picker input { position: absolute; inset: 0; opacity: 0; cursor: pointer; }
  .picker:focus-within { outline: 2px solid var(--c-accent); outline-offset: 3px; }
  ul { padding:0; margin:0; }
  li { border-top: 1px solid var(--c-line); padding-block: var(--c-space-block); }
  li a:first-child { margin-right:auto; }
  li span { color:var(--c-text-soft); }
</style>
