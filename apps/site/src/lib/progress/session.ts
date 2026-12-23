import { writable } from 'svelte/store';
import type { Snapshot } from './read';

// Written by the picker in the browser only. No persistence, URL state or cross-tab messages.
export const progress = writable<{ build: string; catalog:string; sample: boolean; snapshot:Snapshot } | null>(null);
