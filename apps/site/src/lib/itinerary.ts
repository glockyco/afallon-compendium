import { browser } from '$app/environment';
import { writable, get } from 'svelte/store';

export interface Stop { id: string; label: string }
interface Journal { done: string[]; stops: Stop[] }
const empty = (): Journal => ({ done: [], stops: [] });
const key = 'afallon.itinerary.v1';
export function readJournal(value: string | null): Journal {
  if (!value) return empty();
  const data = JSON.parse(value);
  if (!Array.isArray(data?.done) || !Array.isArray(data.stops) ||
      !data.done.every((s: unknown) => typeof s === 'string') ||
      !data.stops.every((stop: Stop) => typeof stop?.label === 'string' && typeof stop.id === 'string')) throw Error('Invalid checklist');
  return { done: data.done, stops: data.stops };
}
export const journal = writable<Journal>(empty(), (set) => {
  if (!browser) return;
  function load() {
    if (get(storageWarning)) return;
    try { set(readJournal(localStorage.getItem(key))); }
    catch { storageWarning.set('Saved progress could not be read. Changes will stay in this tab.'); }
  }
  load();
  const sync = (event: StorageEvent) => { if (!event.key || event.key === key) load(); };
  window.addEventListener('storage', sync);
  return () => window.removeEventListener('storage', sync);
});
export const storageWarning = writable('');
export function change(update: (value: Journal) => Journal) {
  journal.update((value) => {
    const next = update(value);
    if (!get(storageWarning)) {
      try { localStorage.setItem(key, JSON.stringify(next)); }
      catch { storageWarning.set('Changes will stay in this tab. Browser storage is unavailable.'); }
    }
    return next;
  });
}
export function toggleStop(stop: Stop) {
  change((value) => ({ ...value, stops: value.stops.some((s) => s.id === stop.id)
    ? value.stops.filter((s) => s.id !== stop.id) : [...value.stops, stop] }));
}
