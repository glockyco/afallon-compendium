<script lang="ts">
  import { afterNavigate, beforeNavigate } from '$app/navigation';
  import { updated } from '$app/stores';
  import { readerLevels } from '$lib/reader-levels';
  import { readerGearScore } from '$lib/reader-gear-score';

  // Calculations belong to one reference page. Keep them while adjusting
  // its filters or opening an anchor, and reset when leaving the page.
  afterNavigate(({ from, to }) => {
    if (from && from.url.pathname !== to?.url.pathname) {
      readerLevels.set({});
      readerGearScore.set(0);
    }
  });

  // After a deployment the data files of the old version are gone, so the next page loads in full.
  beforeNavigate(({ willUnload, to }) => {
    if ($updated && !willUnload && to?.url) window.location.href = to.url.href;
  });
</script>

<slot />
