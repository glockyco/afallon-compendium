<script lang="ts">
  import '../compendium.css';
</script>

<section class="hero" aria-label="Overview">
  <div class="facts"><slot /></div>
</section>

<style>
  /* Line height adds leading above and below the text, so the box uses less vertical than horizontal padding to look even. */
  .hero { margin-bottom: 1.75rem; padding: .8rem 1.25rem; border: 1px solid var(--c-line); border-radius: var(--c-radius); background: var(--c-surface-1); }
  .facts { display: grid; gap: 1rem; align-content: start; }
</style>
