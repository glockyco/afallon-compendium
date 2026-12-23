<script lang="ts">
  import { tick } from 'svelte';
  import { Maximize2, X } from 'lucide';
  import { iconNodeToSvg } from '../../icon-svg';

  export let src: string;
  export let alt: string;
  export let title: string;
  export let width: number;
  export let height: number;

  let dialog: HTMLDialogElement;
  let viewport: HTMLDivElement;
  let zoomed = false;

  async function toggleZoom(event: MouseEvent) {
    const rect = viewport.getBoundingClientRect();
    const x = event.detail ? event.clientX - rect.left : rect.width / 2;
    const y = event.detail ? event.clientY - rect.top : rect.height / 2;
    const relativeX = x / rect.width;
    const relativeY = y / rect.height;
    zoomed = !zoomed;
    await tick();
    if (zoomed) {
      viewport.scrollLeft = relativeX * (viewport.scrollWidth - viewport.clientWidth);
      viewport.scrollTop = relativeY * (viewport.scrollHeight - viewport.clientHeight);
    }
  }
  const expand = iconNodeToSvg(Maximize2, 'currentColor');
  const close = iconNodeToSvg(X, 'currentColor');

  function open(event: MouseEvent) {
    // Preserve the full image link for alternate clicks and browsers without modal dialogs.
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || !dialog.showModal) return;
    event.preventDefault();
    zoomed = false;
    dialog.showModal();
  }
</script>

<a href={src} class="preview" class:portrait={height > width} aria-label={`Enlarge ${title}`} aria-haspopup="dialog" on:click={open}>
  <img {src} {alt} {width} {height} loading="lazy" />
  <span aria-hidden="true">{@html expand}</span>
</a>

<dialog class="guide-image" bind:this={dialog} aria-label={title} on:pointerdown={(event) => { if (event.target === dialog) dialog.close(); }}>
  <div class="viewer">
    <div class="bar">
      <strong>{title}</strong>
      <button on:click={() => dialog.close()} aria-label="Close image">{@html close}</button>
    </div>
    <div class="viewport" bind:this={viewport}>
      <button class="photo" style:--native-width={`${width}px`} class:zoomed aria-label={zoomed ? 'Fit image' : 'Zoom in'} on:click={toggleZoom}>
        <img {src} {alt} {width} {height} loading="lazy" />
      </button>
    </div>
  </div>
</dialog>

<style>
  .preview { width: 100%; position: relative; display: block; cursor: zoom-in; border-radius: var(--c-radius); overflow: hidden; }
  img { display: block; width: 100%; height: auto; }
  .preview span { display: grid; place-items: center; position: absolute; bottom: .5rem; right: .5rem; width: 1.8rem; height: 1.8rem; color: var(--c-text-strong); background: var(--c-shadow-strong); border-radius: var(--c-radius-sm); }
  .preview.portrait span { bottom: 14%; }
  .preview span :global(svg) { width: 1rem; height: 1rem; }
  .preview:hover span, .preview:focus-visible span { color: var(--c-accent-strong); }
  :global(html:has(dialog[open].guide-image)) { overflow: hidden; }
  dialog { margin: auto; max-width: 96vw; max-height: 96dvh; padding: 0; border: 1px solid var(--c-frame); border-radius: var(--c-radius); background: var(--c-surface-sunken); color: var(--c-text-strong); }
  dialog::backdrop { background: rgb(0 0 0 / 82%); }
  .viewer { display: grid; grid-template-columns: minmax(0, 1fr); grid-template-rows: auto minmax(0, 1fr); max-height: 95dvh; }
  .bar { display: flex; padding-left: 1rem; gap: .5rem; justify-content: space-between; align-items: center; }
  button { display: grid; place-items: center; background: none; border: 0; padding: 0; color: inherit; cursor: pointer; min-width: 44px; min-height: 44px; }
  .bar button { flex: 0 0 44px; height: 44px; }
  .bar :global(svg) { width: 20px; height: 20px; }
  button:hover { color: var(--c-accent); }
  button:focus-visible { outline: 2px solid var(--c-accent); outline-offset: -3px; }
  .viewport { overflow: auto; overscroll-behavior: contain; }
  .photo { cursor: zoom-in; }
  .photo img { width: auto; max-width: 95vw; max-height: calc(95dvh - 3.5rem); object-fit: contain; }
  .photo.zoomed { cursor: zoom-out; }
  .photo.zoomed img { width: max(min(100vw, 1250px), var(--native-width)); max-width: none; max-height: none; }
</style>
