<script lang="ts">
  import EntityPage from '$lib/detail/EntityPage.svelte';
  import NpcPage from '$lib/detail/pages/NpcPage.svelte';
  import type { PageData } from './$types';
  export let data: PageData;
</script>

<EntityPage {data}>
  {#if data.page.kind === 'npcs'}<NpcPage document={data.page.document} registry={data.registry} levelLoot={data.levelLoot} />{/if}
</EntityPage>
