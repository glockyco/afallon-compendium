<script lang="ts">
  import { base } from '$app/paths';
  import PageShell from '$lib/PageShell.svelte';
  import SeoHead from '$lib/SeoHead.svelte';
  import { entityDescription, entitySocialArt } from '$lib/seo';
  import type { loadEntityPage } from '$lib/server/entity-page';
  import type { LayoutData } from '../../routes/$types';

  /** What every entity page shows around the content of its kind. */
  export let data: LayoutData & Awaited<ReturnType<typeof loadEntityPage>>;

  $: document = data.page.document;
  $: summary = entityDescription(data.page, data.effectSubtitle);
  $: crumbs = [
    { label: 'Compendium', href: `${base}/` },
    { label: data.kind.plural, href: `${base}/${data.kind.route}/` },
    { label: document.ref.name },
  ];
</script>

<SeoHead title={data.title} description={summary} type="article" art={entitySocialArt(data.page)} imageAlt={document.ref.name} noindex={data.page.kind === 'effects' && data.page.document.type === 'Teleport'} />

<PageShell registry={data.registry} {crumbs} release={data.release}>
  <!-- Another page of the same kind starts fresh: its tabs, expanded tables and address belong to the page before it. -->
  {#key data.documentPath}<slot />{/key}
  <svelte:fragment slot="footer-extra"><a class="c-link" href={`${base}/data/${data.documentPath}`}>JSON</a></svelte:fragment>
</PageShell>
