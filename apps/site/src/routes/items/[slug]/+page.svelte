<script lang="ts">
  import EntityPage from '$lib/detail/EntityPage.svelte';
  import ItemPage from '$lib/detail/pages/ItemPage.svelte';
  import type { PageData } from './$types';
  export let data: PageData;
</script>

<EntityPage {data}>
  {#if data.page.kind === 'items'}<ItemPage document={data.page.document} registry={data.registry} shops={data.shops} />{/if}
</EntityPage>
