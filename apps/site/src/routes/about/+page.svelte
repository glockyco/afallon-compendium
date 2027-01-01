<script lang="ts">
  import { base } from '$app/paths';
  import PageShell from '$lib/PageShell.svelte';
  import SeoHead from '$lib/SeoHead.svelte';
  import { iconUrl, COMPENDIUMS_URL, OTHER_COMPENDIUMS } from '$lib/compendiums';
  import { formatCalendarDate } from '$lib/format';
  import { GITHUB_URL, KOFI_URL } from '$lib/site-navigation';
  import { STEAM_URL, STEAM_GUIDE_URL } from '$lib/seo';
  import type { PageData } from './$types';
  export let data: PageData;
  const crumbs = [{ label: 'Compendium', href: `${base}/` }, { label: 'About' }];
</script>

<SeoHead title="About Afallon Compendium | Afallon Wiki" description="Learn how the Afallon Compendium wiki and interactive map are made, what they cover, and when the data was last updated." />

<PageShell registry={data.registry} release={data.release} {crumbs}>
  <article class="about">
    <header>
      <h1>About Afallon Compendium</h1>
      <p class="lead">Afallon Compendium is a fan-made wiki and interactive map for Afallon, generated from the game's files.</p>
    </header>
    <div class="columns">
      <div class="sections">
        <section aria-labelledby="game"><h2 id="game">About Afallon</h2>
          <p>Afallon is a single-player RPG with the feel of an MMO. You choose a class and race, explore an open world, and run dungeons with NPC adventurers. Stargazing interactive develops and publishes the game. It has been in Steam Early Access for Windows since November&nbsp;27,&nbsp;2025.</p>
          <p><a class="c-link" href={STEAM_URL} rel="external">Play Afallon on Steam</a></p>
        </section>
        <section aria-labelledby="reference"><h2 id="reference">How the Compendium is made</h2>
          <p>The Compendium is updated after each patch. This version covers Afallon {data.release.version}, the patch from {formatCalendarDate(data.release.patchNotes.date)}, and its data was read on {formatCalendarDate(data.release.dataDate)}. Drop chances, experience and other calculated values are checked against the game's code.</p>
          <p>Some entries and locations are still incomplete. <a class="c-link" href={`${base}/coverage/`}>Coverage</a> lists them.</p>
          <p><a class="c-link" href={GITHUB_URL} rel="external">Code on GitHub</a></p>
        </section>
        <section aria-labelledby="disclaimer"><h2 id="disclaimer">Unofficial Fan Project</h2>
          <p>Afallon Compendium is an unofficial fan project and is not affiliated with Stargazing interactive. Afallon and its names, artwork, and assets belong to their owners.</p>
        </section>
        <section class="more-compendiums" aria-labelledby="compendiums"><h2 id="compendiums"><a href={COMPENDIUMS_URL} rel="external">More Compendiums</a></h2>
          <ul class="compendiums">
            {#each OTHER_COMPENDIUMS as compendium (compendium.url)}
              <li><a href={compendium.url} rel="external"><img src={iconUrl(compendium)} alt="" width="128" height="128" loading="lazy" />{compendium.name}</a></li>
            {/each}
          </ul>
        </section>
      </div>
      <aside aria-labelledby="links"><h2 id="links">More Links</h2>
        <ul>
          <li><a href={STEAM_URL} rel="external">Game on Steam</a></li>
          <li><a href={STEAM_GUIDE_URL} rel="external">Steam Guide</a></li>
          <li><a href={`${base}/coverage/`}>Coverage</a></li>
          <li><a href={data.release.patchNotes.url} rel="external">Patch Notes</a></li>
          <li><a href={KOFI_URL} rel="external">Support on Ko-fi</a></li>
        </ul>
      </aside>
    </div>
  </article>
</PageShell>

<style>
  header { padding: 1.5rem 0 2rem; border-bottom: 1px solid var(--c-line); }
  h1 { margin: 0; color: var(--c-text-strong); font: 600 clamp(2rem, 4vw, 3rem)/1.12 var(--c-serif); }
  .lead { max-width: 49rem; margin: 1rem 0 0; color: var(--c-text); font-size: var(--c-text-lead); line-height: 1.55; }
  .columns { display: grid; grid-template-columns: minmax(0, 1fr) minmax(13rem, 17rem); align-items: start; gap: clamp(2rem, 5vw, 5rem); padding-top: 2rem; }
  /* Rules separate sections and never close the last one, which the footer's own rule already does. */
  .sections { display: grid; gap: 1.5rem; }
  section + section { padding-top: 1.5rem; border-top: 1px solid var(--c-line-soft); }
  h2 { margin: 0 0 .75rem; color: var(--c-text-strong); font: 600 1.5rem/1.25 var(--c-serif); }
  p { margin: 0 0 .8rem; color: var(--c-text-dim); line-height: 1.65; }
  p:last-child { margin-bottom: 0; }
  aside { padding: 1.2rem; border: 1px solid var(--c-line); border-radius: var(--c-radius); background: var(--c-surface-1); }
  aside h2 { font-size: 1.2rem; }
  ul { display: grid; gap: .65rem; margin: 0; padding: 0; list-style: none; }
  h2 a { color: inherit; text-decoration-color: var(--c-line); text-underline-offset: .2em; }
  h2 a:hover { color: var(--c-accent); text-decoration-color: currentColor; }
  li a { color: var(--c-accent); text-underline-offset: .2em; }
  @media (max-width: 700px) { .columns { grid-template-columns: minmax(0, 1fr); } header { padding-top: .5rem; } }
  /* Each other compendium as an equal tile, two in a row with the logo above the name, styled like the home page's
     tiles. Where the column is too narrow for every name on one line, such as beside More Links at tablet widths or on
     phones, the tiles become full-width rows. */
  .more-compendiums { container-type: inline-size; }
  /* Five compendiums stand as three and two, and both rows fill the width. */
  .compendiums { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: .75rem; }
  .compendiums li { display: grid; grid-column: span 2; }
  .compendiums li:nth-child(n + 4) { grid-column: span 3; }
  .compendiums a { display: flex; flex-direction: column; align-items: center; gap: .5rem; padding: .75rem .85rem; border: 1px solid var(--c-line); border-radius: var(--c-radius); background: var(--c-surface-1); color: var(--c-text-strong); font-weight: 600; line-height: 1.3; text-align: center; text-decoration: none; transition: border-color .15s ease; }
  .compendiums a:hover { border-color: var(--c-frame-hover); }
  .compendiums img { flex: none; width: 2.75rem; height: 2.75rem; }
  @container (width < 34rem) {
    .compendiums { grid-template-columns: minmax(0, 1fr); }
    .compendiums li:nth-child(n) { grid-column: auto; }
    .compendiums a { flex-direction: row; gap: .75rem; text-align: start; }
  }
</style>
