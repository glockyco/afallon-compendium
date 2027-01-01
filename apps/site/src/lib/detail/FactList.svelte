<div class="fact-list">
  {#if $$slots.note}<p class="note"><slot name="note" /></p>{:else}<dl><slot /></dl>{/if}
</div>

<style>
  dl { display: grid; grid-template-columns: fit-content(70%) minmax(0, 1fr); align-items: baseline; gap: .4rem 1.25rem; font-size: var(--c-text-body); line-height: 1.5; }
  .note { display: flex; align-items: baseline; gap: .4rem; color: var(--c-text-dim); font-size: var(--c-text-small); }
  @media (max-width: 640px) { dl { grid-template-columns: minmax(0, 1fr); gap: .15rem; } }
</style>
