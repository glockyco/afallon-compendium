<script lang="ts">
  import { base } from '$app/paths';
  import EntityHeader from '$lib/EntityHeader.svelte';
  import PageShell from '$lib/PageShell.svelte';
  import SeoHead from '$lib/SeoHead.svelte';
  import { formatNumber } from '$lib/format';
  import type { StaticUpdate } from '@afallon/contracts/public';
  import type { PageData } from './$types';

  export let data: PageData;

  const STATUS = { added: 'Added', removed: 'Removed', changed: 'Changed' } as const;
  type Change = StaticUpdate['changes'][number];
  type Link = NonNullable<Change['link']>;

  $: update = data.update;
  $: registry = new Map(data.registry.map((entry) => [entry.kind, entry]));
  $: crumbs = [{ label: 'Compendium', href: `${base}/` }, { label: 'What changed' }];
  $: sections = Object.entries(STATUS).map(([status, title]) => {
    const groups = new Map<Change['kind'], Change[]>();
    for (const change of update.changes) if (change.status === status) {
      const entries = groups.get(change.kind);
      if (entries) entries.push(change);
      else groups.set(change.kind, [change]);
    }
    return { status, title, groups: [...groups] };
  }).filter(({ groups }) => groups.length > 0);
  $: pageHref = (link: Link | undefined) => {
    const route = link && registry.get(link.kind)?.route;
    return route && link ? `${base}/${route}/${link.slug}/` : undefined;
  };
</script>

<SeoHead title={`What changed in Afallon ${update.current.version} | Afallon Compendium`} description={`Compare published game facts in Afallon ${update.current.version} and ${update.previous.version}.`} />

<PageShell registry={data.registry} {crumbs} release={data.release}>
  <div class="update">
    <EntityHeader name={`What changed in Afallon ${update.current.version}`}>
      <dl class="builds">
        <div><dt>Build</dt><dd>{update.current.buildId}</dd></div>
        <div><dt>Compared with</dt><dd>Afallon {update.previous.version} (build {update.previous.buildId})</dd></div>
      </dl>
      <p class="article"><a class="c-link" href={update.patchNotes.url} rel="external noopener noreferrer">Patch Notes</a></p>
    </EntityHeader>

    <section class="panel" aria-labelledby="comparison-coverage">
      <h2 id="comparison-coverage">Comparison coverage</h2>
      <p>This comparison covers published game facts. It does not include every change in the patch notes.</p>
      <details>
        <summary>Pages compared</summary>
        {#if update.coverage.compared.length}
          <ul class="coverage-grid">
            {#each update.coverage.compared as { kind, count }}
              <li>{registry.get(kind)?.plural}: {formatNumber(count)}</li>
            {/each}
          </ul>
        {:else}
          <p>No pages could be compared.</p>
        {/if}
      </details>
      {#if update.coverage.gaps.length}
        <details>
          <summary>Not comparable</summary>
          <ul class="coverage-grid">
            {#each update.coverage.gaps as { kind, facts }}
              <li><span class="gap-kind">{registry.get(kind)?.plural}:</span> {facts.join(', ')}</li>
            {/each}
          </ul>
        </details>
      {/if}
    </section>

    {#if sections.length === 0}
      <p class="panel">No changes were found in the published facts that could be compared.</p>
    {/if}
    {#each sections as { status, title, groups } (status)}
      <section class="changes" aria-labelledby={`changes-${status}`}>
        <h2 id={`changes-${status}`}>{title}</h2>
        {#each groups as [kind, entries] (kind)}
          <section class="panel kind" aria-label={`${title}: ${registry.get(kind)?.plural ?? kind}`}>
            <h3>{registry.get(kind)?.plural} <span class="count">{formatNumber(entries.length)}</span></h3>
            <ul class="entries">
              {#each entries as entry}
                {@const href = pageHref(entry.link)}
                <li>
                  {#if href}<a class="c-link" href={href}>{entry.name}</a>{:else}<span>{entry.name}</span>{/if}
                  {#if entry.facts.length}
                    <dl class="facts">
                      {#each entry.facts as fact}
                        <div class="fact">
                          <dt>{fact.label}</dt>
                          {#each [{ label: 'Before', values: fact.before }, { label: 'After', values: fact.after }] as { label, values }}
                            <dd>
                              <span class="side">{label}</span>
                              {#if values.length > 1}
                                <ul class="values">{#each values as value}<li>{value}</li>{/each}</ul>
                              {:else}
                                <span>{values[0] ?? 'None'}</span>
                              {/if}
                            </dd>
                          {/each}
                        </div>
                      {/each}
                    </dl>
                  {/if}
                </li>
              {/each}
            </ul>
          </section>
        {/each}
      </section>
    {/each}

    <nav class="panel" aria-labelledby="update-history">
      <h2 id="update-history">Update history</h2>
      <ul class="archive">
        {#each data.archive as release (release.buildId)}
          <li>
            {#if release.buildId === update.current.buildId}
              <span aria-current="page">Afallon {release.version} (build {release.buildId})</span>
            {:else}
              <a class="c-link" href={`${base}/updates/${encodeURIComponent(release.buildId)}/`}>Afallon {release.version} (build {release.buildId})</a>
            {/if}
          </li>
        {/each}
      </ul>
    </nav>
  </div>
</PageShell>

<style>
  .update { overflow-wrap: anywhere; }
  .builds { display: flex; flex-wrap: wrap; gap: .15rem 1rem; margin: .55rem 0 0; font-size: var(--c-text-small); }
  .builds div { display: flex; flex-wrap: wrap; column-gap: .35rem; }
  .builds dt { color: var(--c-text-dim); font-weight: 400; }
  .builds dd { color: var(--c-text); }
  .article { margin: .55rem 0 0; }
  h2, h3 { margin: 0; color: var(--c-text-strong); font-family: var(--c-serif); }
  h2 { font-size: 1.4rem; }
  h3 { font-size: 1.15rem; }
  .panel { padding: .9rem 1rem; border: 1px solid var(--c-line); border-radius: var(--c-radius-sm); background: var(--c-surface-1); }
  .panel > p { margin: .4rem 0 .65rem; color: var(--c-text-soft); }
  .changes { margin: 1.55rem 0; }
  .kind { margin-top: .65rem; }
  .changes + nav, .panel + nav { margin-top: 1.4rem; }
  summary { min-height: 1.75rem; color: var(--c-accent); cursor: pointer; }
  .gap-kind { color: var(--c-text-strong); }
  .coverage-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 16rem), 1fr)); gap: .45rem 1rem; margin: .3rem 0 .8rem; padding-left: 1.15rem; }
  .entries, .archive { list-style: none; margin: .45rem 0 0; padding: 0; }
  .entries > li { padding: .5rem 0; }
  .entries > li + li { border-top: 1px solid var(--c-line-soft); }
  .count { margin-left: .2rem; font: 500 var(--c-text-small) var(--c-sans, sans-serif); color: var(--c-text-dim); }
  .facts { margin: .35rem 0 0; }
  .fact { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .25rem .9rem; padding: .45rem .6rem; background: var(--c-surface-sunken); }
  .fact + .fact { margin-top: .25rem; }
  dt { grid-column: 1 / -1; color: var(--c-text-strong); font-weight: 600; }
  dd { margin: 0; min-width: 0; color: var(--c-text-soft); }
  .side { display: block; color: var(--c-text-dim); font-size: var(--c-text-small); }
  .values { padding-left: 1.15rem; }
  .archive li { padding: .2rem 0; }
  @media (max-width: 38rem) { .fact { grid-template-columns: minmax(0, 1fr); } }
</style>
