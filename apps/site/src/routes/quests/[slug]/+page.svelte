<script lang="ts">
  import EntityPage from '$lib/detail/EntityPage.svelte';
  import QuestPage from '$lib/detail/pages/QuestPage.svelte';
  import type { PageData } from './$types';
  export let data: PageData;
</script>

<EntityPage {data}>
  {#if data.page.kind === 'quests'}<QuestPage document={data.page.document} registry={data.registry} guideRefs={data.guideRefs} nearby={data.nearby} placePages={data.placePages} />{/if}
</EntityPage>
