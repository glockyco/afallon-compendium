import { writable } from 'svelte/store';

export const readerGearScore = writable<number>(0);

export function setReaderGearScore(score: number): void {
  if (!Number.isFinite(score)) return;
  const bounded = Math.min(1250, Math.max(0, Math.trunc(score)));
  readerGearScore.set(bounded);
}
