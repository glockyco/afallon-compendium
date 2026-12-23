<script lang="ts">
  import { afterNavigate } from '$app/navigation';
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
</script>

<slot />
