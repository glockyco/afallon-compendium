<div class="experience"><slot /></div>

<style>
  .experience { display: grid; justify-items: start; gap: .65rem; }
  .experience :global(p) { margin: 0; }
  /* Both level controls share one label column, so their steppers line up. */
  .experience { grid-template-columns: max-content auto; align-items: center; column-gap: .6rem; }
  .experience :global(.level-control) { display: contents; }
  .experience > :global(p), .experience > :global(a) { grid-column: 1 / -1; }
  @container (max-width: 18rem) {
    .experience { grid-template-columns: minmax(0, 1fr); gap: .35rem; }
    .experience :global(.level-control) { display: grid; justify-items: start; gap: .3rem; }
  }
</style>
