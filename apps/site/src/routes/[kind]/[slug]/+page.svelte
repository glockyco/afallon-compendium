<script lang="ts">
  import DetailPage from '$lib/detail/DetailPage.svelte';
  import EntityPage from '$lib/detail/EntityPage.svelte';
  import type { PageData } from './$types';
  export let data: PageData;
</script>

<EntityPage {data}>
  <DetailPage starter={data.starter} pieceSources={data.pieceSources} tailoring={data.tailoring} page={data.page} registry={data.registry} inlineItem={data.inlineItem} heroicItems={data.heroicItems} corruptionItems={data.corruptionItems} effectSubtitle={data.effectSubtitle} />
</EntityPage>
