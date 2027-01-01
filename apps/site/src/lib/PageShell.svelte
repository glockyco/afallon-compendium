<script lang="ts" context="module">
  export type Crumb = { label: string; href?: string };
</script>

<script lang="ts">
  import { browser } from '$app/environment';
  import { afterNavigate } from '$app/navigation';
  import Feedback from './Feedback.svelte';
  import { base } from '$app/paths';
  import { page } from '$app/stores';
  import { onMount } from 'svelte';
  import type { PublicKindEntry, PublicRelease } from '@afallon/contracts/public';
  import CompendiumSearch from './CompendiumSearch.svelte';
  import CompendiumSwitcher from './CompendiumSwitcher.svelte';
  import { preloadHoverCards } from './client-publication';
  import { iconUrl, COMPENDIUMS_URL, OTHER_COMPENDIUMS } from './compendiums';
  import { formatCalendarDate } from './format';
  import KofiGlyph from './KofiGlyph.svelte';
  import { kindGlyphSvg } from './kind-icon';
  import { GITHUB_URL, KOFI_URL, siteNavigation } from './site-navigation';
  import { DISCORD_URL, jsonLdScript, SITE_ORIGIN, STEAM_GUIDE_URL, STEAM_URL, UNOFFICIAL_NOTICE } from './seo';
  import './compendium.css';

  export let registry: PublicKindEntry[] = [];
  export let crumbs: Crumb[] = [];
  /** The release of the selected publication. The footer names it with its patch notes. */
  export let release: PublicRelease | undefined = undefined;
  /** False on a page that shows its own search, so the page has one search field. */
  export let search = true;

  if (browser) preloadHoverCards();

  $: navigationModel = siteNavigation(registry, base);
  // The footer repeats the bar's links, which a phone hides, with the pages about the Compendium itself.
  $: footerLinks = [...navigationModel.primary, { label: 'Coverage', href: `${base}/coverage/` }, { label: 'About', href: `${base}/about/` }];
  // A reactive function, so the markup that calls it follows client-side navigation.
  $: current = (href: string) => $page.url.pathname.startsWith(href);

  // Browse is a native disclosure, so the menu works without JavaScript. With JavaScript, Escape, an outside click, focus
  // that leaves the menu, or a navigation closes it.
  let browse: HTMLDetailsElement;

  // On a phone the panel stacks its columns, and each column opens on its own. The column of the current page starts open.
  let expanded: string | null = null;
  $: if (browse && !browse.open) expanded = navigationModel.sections.find((section) => section.links.some((link) => current(link.href)) || (section.more && current(section.more.href)))?.id ?? null;

  function closeBrowse(): void {
    if (browse) browse.open = false;
  }

  function onKeydown(event: KeyboardEvent): void {
    if (event.key !== 'Escape' || !browse.open) return;
    browse.open = false;
    browse.querySelector('summary')?.focus();
  }

  // Focus that moves to an element outside the menu closes it. Focus that moves to no element, as when Safari clicks a
  // link without focusing it, leaves the menu open for the click, and the pointer handler closes it.
  function onFocusout(event: FocusEvent): void {
    if (event.relatedTarget instanceof Node && !browse.contains(event.relatedTarget)) browse.open = false;
  }

  onMount(() => {
    const onPointerDown = (event: PointerEvent) => { if (!(event.target instanceof Node) || !browse.contains(event.target)) closeBrowse(); };
    document.addEventListener('pointerdown', onPointerDown);
    browse.addEventListener('keydown', onKeydown);
    browse.addEventListener('focusout', onFocusout);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      browse.removeEventListener('keydown', onKeydown);
      browse.removeEventListener('focusout', onFocusout);
    };
  });
  // The first load also counts as a navigation. It keeps a menu that a reader opened before the page became interactive.
  afterNavigate((navigated) => { if (navigated.type !== 'enter') closeBrowse(); });
  $: breadcrumbData = crumbs.length > 1 ? jsonLdScript({
    '@context': 'https://schema.org', '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((crumb, index) => ({
      '@type': 'ListItem', position: index + 1, name: crumb.label,
      item: `${SITE_ORIGIN}${crumb.href ?? $page.url.pathname}`,
    })),
  }) : '';
</script>

<svelte:head>{@html breadcrumbData}</svelte:head>

<div class="frame">
  <a class="c-skip" href="#content">Skip to Content</a>
  <header class="bar">
    <div class="bar-inner">
      <a class="brand" href={`${base}/`}>
        <img src={`${base}/logo.webp`} width="40" height="40" alt="" />
        <span class="brand-copy"><strong>Afallon</strong><span>Compendium</span></span>
      </a>
      <nav class="site-nav" aria-label="Site">
        <ul class="primary">
          {#each navigationModel.primary as link (link.href)}<li><a href={link.href} aria-current={current(link.href) ? 'page' : undefined}>{link.label}</a></li>{/each}
        </ul>
        <details class="browse" bind:this={browse}>
          <summary class:current={navigationModel.sections.some((section) => section.links.some((link) => current(link.href))) && !navigationModel.primary.some((link) => current(link.href))}>Browse</summary>
          <div class="panel">
            <div class="columns">
              {#each navigationModel.sections as section (section.id)}
                <section class="group" class:expanded={expanded === section.id} aria-labelledby={`nav-${section.id}`}>
                  <h2 id={`nav-${section.id}`}><button type="button" aria-expanded={expanded === section.id} on:click={() => (expanded = expanded === section.id ? null : section.id)}>{section.label}</button></h2>
                  <ul>{#each section.links as link (link.href)}
                    <li><a href={link.href} aria-current={current(link.href) ? 'page' : undefined}>
                      {#if link.icon && kindGlyphSvg(link.icon)}<span class="glyph" aria-hidden="true">{@html kindGlyphSvg(link.icon)}</span>{/if}
                      <span class="copy"><span class="label">{link.label}</span>{#if link.description}<span class="description">{link.description}</span>{/if}</span>
                    </a></li>
                  {/each}</ul>
                  {#if section.more}<a class="more" href={section.more.href}>{section.more.label}<span aria-hidden="true">→</span></a>{/if}
                </section>
              {/each}
            </div>
            <p class="panel-foot"><a href={KOFI_URL} rel="external"><KofiGlyph /><span>Support the Compendium on Ko-fi</span></a></p>
          </div>
        </details>
      </nav>
      {#if search}<div class="bar-search"><CompendiumSearch {registry} /></div>{/if}
      <div class="tools">
        <span class="divider" aria-hidden="true"></span>
        <CompendiumSwitcher />
        <a class="kofi" href={KOFI_URL} rel="external" aria-label="Support on Ko-fi" title="Support on Ko-fi"><KofiGlyph /><span>Support</span></a>
      </div>
    </div>
  </header>

  <main id="content" tabindex="-1">
    <!-- A page can open with a full-width band above its centered content. -->
    <slot name="hero" />
    <div class="c-page">
      {#if crumbs.length}
        <nav class="crumbs" aria-label="Breadcrumb">
          {#each crumbs as crumb, index}
            {#if index > 0}<span aria-hidden="true">/</span>{/if}
            {#if crumb.href}<a class="c-link" href={crumb.href}>{crumb.label}</a>{:else}<span aria-current="page">{crumb.label}</span>{/if}
          {/each}
        </nav>
      {/if}
      <div class="page-content"><slot /></div>
    </div>
  </main>

  <footer class="site-footer">
    <div class="footer-inner">
      <h2>Afallon Compendium</h2>
      <Feedback version={release?.version} />
      <section aria-labelledby="footer-site"><h3 id="footer-site">This Site</h3><ul><li><a href={base + '/start/'}>Getting Started</a></li><li><a href={base + '/controls/'}>Controls and Settings</a></li><li><a href={base + '/auction-house/'}>Auction House</a></li><li><a href={base + '/plan/'}>Crafting Planner</a></li>{#each footerLinks as link (link.href)}<li><a href={link.href}>{link.label}</a></li>{/each}</ul></section>
      <section aria-labelledby="footer-project"><h3 id="footer-project">Project</h3><ul><li><a href={GITHUB_URL} rel="external">Code on GitHub</a></li><li><a href={KOFI_URL} rel="external">Support on Ko-fi</a></li></ul></section>
      <section aria-labelledby="footer-game"><h3 id="footer-game">Game &amp; Community</h3><ul><li><a href={STEAM_URL} rel="external">Afallon on Steam</a></li><li><a href={DISCORD_URL} rel="external">Afallon Discord</a></li><li><a href={STEAM_GUIDE_URL} rel="external">Steam Guide</a></li></ul></section>
      <section class="others-band" aria-labelledby="footer-others"><h3 id="footer-others"><a href={COMPENDIUMS_URL} rel="external">Other Compendiums</a></h3><ul class="others">{#each OTHER_COMPENDIUMS as compendium (compendium.icon)}<li><a href={compendium.url} rel="external"><img src={iconUrl(compendium)} alt="" width="128" height="128" loading="lazy" /><span>{compendium.name}</span></a></li>{/each}</ul></section>
      <div class="notes">
        <p class="release">
          {#if release}
            <span>Afallon {release.version}</span>
            <span>Patched {formatCalendarDate(release.patchNotes.date)}</span>
            <span>Data from {formatCalendarDate(release.dataDate)}</span>
            <a href={release.patchNotes.url} rel="external">Patch Notes</a>
          {/if}
          <slot name="footer-extra" />
        </p>
        <p>{UNOFFICIAL_NOTICE}</p>
      </div>
    </div>
  </footer>
</div>

<style>
  main:focus { outline: none; }
  .frame { display: flex; flex-direction: column; min-height: 100vh; }
  /* The bar is one row of the brand, the site links, search, and support. Its links fill the bar's height, so the current
     link's gold rule sits on the bar's lower edge, under a faint gold line that closes the bar. */
  .bar { position: relative; z-index: 20; border-bottom: 1px solid var(--c-line); background: var(--c-surface-1); }
  .bar::after { content: ''; position: absolute; right: 0; bottom: -1px; left: 0; height: 1px; background: linear-gradient(90deg, transparent, color-mix(in srgb, var(--c-accent-line) 45%, transparent) 50%, transparent); pointer-events: none; }
  .bar-inner { position: relative; display: flex; align-items: stretch; gap: 1.5rem; width: min(72rem, 100%); margin: 0 auto; padding: 0 1.5rem; min-height: 4rem; }
  .brand { display: inline-flex; align-self: center; align-items: center; gap: .65rem; color: var(--c-text); text-decoration: none; }
  .brand img { width: 40px; height: 40px; flex: none; object-fit: contain; }
  .brand-copy { display: grid; gap: .2rem; line-height: 1; }
  .brand-copy strong { color: var(--c-text-strong); font: 700 1.25rem/1 var(--c-serif); letter-spacing: .01em; }
  .brand-copy span { color: var(--c-accent); font-size: .6875rem; font-weight: 600; letter-spacing: .22em; text-transform: uppercase; }
  .brand:hover strong { color: var(--c-accent-strong); }

  .site-nav { display: flex; align-items: stretch; gap: .25rem; }
  .primary { display: flex; align-items: stretch; gap: .25rem; margin: 0; padding: 0; list-style: none; }
  .primary li { display: flex; }
  .primary a, summary { display: inline-flex; align-items: center; gap: .4rem; height: 100%; padding: 0 .65rem; border-top: 2px solid transparent; border-bottom: 2px solid transparent; color: var(--c-text-soft); font-size: .9375rem; font-weight: 500; text-decoration: none; }
  .primary a:hover, summary:hover { color: var(--c-text-strong); border-bottom-color: var(--c-line-strong); }
  .primary a[aria-current='page'], summary.current { color: var(--c-text-strong); border-bottom-color: var(--c-accent); }
  .browse { display: flex; }
  summary { list-style: none; user-select: none; cursor: pointer; }
  summary::-webkit-details-marker { display: none; }
  summary::after { content: ''; width: .38rem; height: .38rem; margin-top: -.2rem; border-right: 1.5px solid currentcolor; border-bottom: 1.5px solid currentcolor; transform: rotate(45deg); opacity: .7; }
  details[open] > summary::after { margin-top: .15rem; transform: rotate(225deg); }
  details[open] > summary { color: var(--c-text-strong); border-bottom-color: var(--c-accent); }
  summary:focus-visible, .site-nav a:focus-visible { outline: 2px solid var(--c-accent); outline-offset: 2px; }
  /* One panel names every destination in labeled columns, so a reader scans all of them at once. It is placed against
     the bar, not the button, so it never runs past the screen edge, and keeps each column wide enough for a label and
     its line. A long label wraps inside its own highlight. */
  .panel { position: absolute; z-index: 1; top: calc(100% + .35rem); left: 1.5rem; width: min(66rem, calc(100% - 3rem)); max-height: calc(100vh - 5rem); overflow-y: auto; border: 1px solid var(--c-line); border-radius: var(--c-radius); background: var(--c-surface-1); box-shadow: 0 14px 32px var(--c-shadow); }
  /* The panel ends with one quiet line that links Ko-fi, aligned with the entry glyphs. */
  .panel-foot { margin: 0; padding: .7rem 1.65rem .8rem; border-top: 1px solid var(--c-line-soft); background: var(--c-surface-2); font-size: var(--c-text-small); }
  .panel-foot a { display: inline-flex; align-items: center; gap: .45rem; color: var(--c-text-dim); text-decoration: none; }
  .panel-foot a:hover { color: var(--c-accent); }
  .panel-foot :global(svg) { width: 1.15rem; height: 1.15rem; flex: none; }
  .columns { display: grid; grid-template-columns: repeat(auto-fit, minmax(14.5rem, 1fr)); gap: 1.25rem 1rem; padding: 1.1rem 1.1rem .9rem; }
  .group h2 { margin: 0 0 .4rem; padding: 0 .55rem .45rem; border-bottom: 1px solid var(--c-line-soft); color: var(--c-accent); font-size: .8125rem; font-weight: 600; line-height: 1.3; letter-spacing: .06em; text-transform: uppercase; }
  .group h2 button { all: unset; display: block; width: 100%; cursor: default; }
  .group ul { display: grid; gap: .15rem; margin: 0; padding: 0; list-style: none; }
  .group a { display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: start; gap: .65rem; padding: .5rem .55rem; border-radius: var(--c-radius-sm); color: var(--c-text); text-decoration: none; }
  /* An entry without a glyph, such as a mechanics page, starts its name where the column heading starts. */
  .group a:not(:has(.glyph)) { grid-template-columns: minmax(0, 1fr); }
  .group a:hover { background: var(--c-tint-hover); }
  .group a:hover .label, .group a[aria-current='page'] .label { color: var(--c-accent); }
  .glyph { display: grid; place-items: center; width: 2rem; height: 2rem; border: 1px solid var(--c-line-soft); border-radius: var(--c-radius-sm); background: var(--c-surface-2); color: var(--c-text-dim); }
  .glyph :global(svg) { width: 1.05rem; height: 1.05rem; }
  .group a:hover .glyph, .group a[aria-current='page'] .glyph { border-color: var(--c-accent-line); color: var(--c-accent); }
  .copy { display: grid; gap: .1rem; min-width: 0; grid-column: -2; }
  .label { font-weight: 600; line-height: 1.3; overflow-wrap: anywhere; }
  .description { color: var(--c-text-dim); font-size: var(--c-text-small); line-height: 1.35; }
  .group a[aria-current='page'] .label { font-weight: 700; }
  /* A column that names only some destinations ends with a link to all of them, aligned with the entry names. */
  .group a.more { display: inline-flex; gap: .4rem; margin-top: .35rem; padding: .35rem .55rem; color: var(--c-accent); font-size: var(--c-text-small); font-weight: 600; }
  .group a.more:hover { background: var(--c-tint-hover); color: var(--c-accent-strong); }
  .kofi { display: inline-flex; align-items: center; gap: .45rem; color: var(--c-text-dim); text-decoration: none; }
  .kofi:hover { color: var(--c-text-strong); }
  .kofi :global(svg) { width: 1.15rem; height: 1.15rem; flex: none; }
  .kofi { align-self: center; min-height: 2.25rem; padding: .4rem .5rem; border-radius: var(--c-radius-sm); font-size: var(--c-text-small); white-space: nowrap; }
  .kofi:hover :global(svg) { color: var(--c-accent); }
  /* The line, the switcher and Ko-fi end the bar as one group, as on Ancient Kingdoms. The line keeps the same space to
     the search field as to the switcher's glyph, which sits inside its button. */
  .tools { display: flex; align-items: center; gap: .25rem; margin-left: auto; }
  .bar-search + .tools { margin-left: -.4rem; }
  .divider { width: 1px; height: 1.5rem; margin-right: .3rem; background: var(--c-line); }
  /* The field keeps room for a query. Where the bar cannot give it that room, the field moves to a row of its own. */
  .bar-search { align-self: center; flex: 1 1 14rem; min-width: 14rem; max-width: 20rem; margin-left: auto; }

  main, .c-page { display: flex; flex: 1 1 auto; flex-direction: column; }
  .page-content { flex: 1 0 auto; }
  .c-page { width: min(72rem, 100%); margin: 0 auto; padding: 1.5rem 1.5rem 3rem; }
  .crumbs { display: flex; flex-wrap: wrap; gap: .4rem; margin-bottom: 1.1rem; color: var(--c-text-mute); font-size: var(--c-text-small); }
  .crumbs a { text-decoration: none; }
  .crumbs a:hover { text-decoration: underline; }

  /* The footer spans the window, with its content on the page column. Each group of links is a band with its label
     beside it, and the other compendiums are equal cards with their logos. */
  .site-footer { border-top: 1px solid var(--c-line); color: var(--c-text-mute); font-size: var(--c-text-small); }
  .footer-inner { width: min(72rem, 100%); margin: 0 auto; padding: 1.75rem 1.5rem 2.25rem; }
  .site-footer h2 { margin: 0 0 .5rem; color: var(--c-text-strong); font: 600 1.25rem/1.3 var(--c-serif); }
  .site-footer section { display: grid; grid-template-columns: 11rem minmax(0, 1fr); align-items: baseline; gap: .5rem 1.25rem; padding: .85rem 0; border-bottom: 1px solid var(--c-line); }
  .site-footer h3 { margin: 0; color: var(--c-text-strong); font: 600 .9375rem/1.4 var(--c-serif); }
  .site-footer h3 a { color: inherit; text-decoration-color: var(--c-line-strong); text-underline-offset: .2em; }
  .site-footer h3 a:hover { color: var(--c-accent); }
  .site-footer ul { display: flex; flex-wrap: wrap; gap: .1rem 1.4rem; margin: 0; padding: 0; list-style: none; }
  .site-footer ul a { display: inline-flex; align-items: center; min-height: 1.75rem; color: var(--c-accent); text-decoration: none; }
  .site-footer ul a:hover { color: var(--c-accent-strong); text-decoration: underline; }
  /* The label sits at the middle of the cards rather than on the baseline of their names. */
  .site-footer .others-band { align-items: center; }
  /* Five compendiums stand as three and two, and both rows fill the width. */
  .site-footer .others { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: .75rem; }
  .site-footer .others li { grid-column: span 2; }
  .site-footer .others li:nth-child(n + 4) { grid-column: span 3; }
  .site-footer .others a { gap: .6rem; width: 100%; min-height: 2.75rem; padding: 0 .75rem; border: 1px solid var(--c-line); border-radius: var(--c-radius-sm); background: var(--c-surface-1); color: var(--c-text); font-weight: 600; white-space: nowrap; }
  .site-footer .others a:hover { border-color: var(--c-accent-line); color: var(--c-accent); text-decoration: none; }
  .site-footer .others img { width: 1.75rem; height: 1.75rem; flex: none; object-fit: contain; }
  .notes { display: grid; gap: .35rem; padding-top: 1rem; }
  .notes p { margin: 0; text-wrap: pretty; }
  .release { display: flex; flex-wrap: wrap; gap: .3rem 1rem; }
  .release :global(a) { color: var(--c-accent); }

  /* Below the width of the full bar, Support keeps only the Ko-fi cup, so the search field keeps its room. */
  @media (max-width: 1180px) {
    .kofi span { display: none; }
  }

  /* Below 1070px the field beside the links would cut off its placeholder, so search gets its own row. */
  @media (max-width: 1069px) {
    .bar-inner { flex-wrap: wrap; gap: 0 1rem; padding: 0 1rem .7rem; }
    .site-footer section { grid-template-columns: minmax(0, 1fr); }
    .brand, .site-nav { min-height: 3.75rem; }
    /* The wrapped search row keeps clear space below the Browse underline. */
    .bar-search { flex-basis: 100%; min-width: 0; max-width: none; margin-top: .6rem; margin-left: 0; order: 3; }
    .bar-search :global(.compendium-search) { max-width: none; }
    .bar-search + .tools { margin-left: auto; }
  }

  /* Below the width of six links and the bar's controls, the bar holds the brand and Browse. The panel lists every
     destination. */
  @media (max-width: 50rem) {
    .primary { display: none; }
  }

  @media (max-width: 640px) {
    .panel-foot { padding: .7rem 1.05rem; }
    /* The panel stacks its columns as sections that open one at a time, with full-width rows. */
    .panel { left: .5rem; width: calc(100% - 1rem); }
    .columns { grid-template-columns: 1fr; gap: 0; padding: .4rem .5rem; }
    .group { border-bottom: 1px solid var(--c-line-soft); }
    .group:last-child { border-bottom: 0; }
    .group h2 { margin: 0; padding: 0; border: 0; }
    .group h2 button { display: flex; align-items: center; justify-content: space-between; box-sizing: border-box; min-height: 3rem; padding: 0 .55rem; cursor: pointer; }
    .group h2 button::after { content: ''; width: .45rem; height: .45rem; margin-top: -.25rem; border-right: 1.5px solid currentcolor; border-bottom: 1.5px solid currentcolor; transform: rotate(45deg); }
    .group.expanded h2 button::after { margin-top: .2rem; transform: rotate(225deg); }
    .group ul { display: none; padding-bottom: .5rem; }
    .group.expanded ul { display: grid; }
    .kofi { padding: .4rem; }
    .kofi span { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
    /* A phone keeps the brand, Browse, the switcher and Ko-fi on one row, so the controls drop their divider and sit
       closer together. */
    .bar-inner { column-gap: .5rem; }
    .divider { display: none; }
    .c-page { padding: 1.1rem 1rem 2.5rem; }
    .footer-inner { padding: 1.5rem 1rem 2rem; }
    .site-footer .others { grid-template-columns: minmax(0, 1fr); }
    .site-footer .others li:nth-child(n) { grid-column: auto; }
  }
  @media (max-width: 480px) {
    summary { padding: 0 .45rem; }
  }
</style>
