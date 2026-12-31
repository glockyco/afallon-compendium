<script lang="ts">
  import EntityPage from '$lib/detail/EntityPage.svelte';
  import PlacePage from '$lib/detail/pages/PlacePage.svelte';
  import type { PageData } from './$types';
  export let data: PageData;
</script>

<EntityPage {data}>
  {#if data.page.kind === 'places'}<PlacePage document={data.page.document} registry={data.registry} zones={data.zones} />{/if}
</EntityPage>
