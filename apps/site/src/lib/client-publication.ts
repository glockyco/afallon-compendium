import { base } from '$app/paths';
import type { MapDataLoader } from './map-data';

let loader: Promise<MapDataLoader> | undefined;

/**
 * The browser's one loader of published data. Its module contains every schema of the publication, which is larger than
 * most pages, and a page needs it only for a hover card, the search or a calculator. It therefore loads on first use.
 */
export function clientMapLoader(): Promise<MapDataLoader> {
  loader ??= import('./map-data').then(
    ({ MapDataLoader }) => new MapDataLoader(fetch, new URL(`${base}/data/`, window.location.href)),
    (cause: unknown) => {
      // The next use tries again, for example after the connection returns.
      loader = undefined;
      throw cause;
    },
  );
  return loader;
}

/** The content of a hover card, which draws every kind of page. */
export const tooltipPresenter = async () => (await import('./TooltipPresenter.svelte')).default;

/**
 * Starts loading what a hover card or the search needs. Every page calls this while it becomes interactive, which doesn't
 * wait for it. A failure stays silent here, and the first use reports it.
 */
export function preloadHoverCards(): void {
  Promise.all([clientMapLoader(), tooltipPresenter()]).catch(() => undefined);
}
