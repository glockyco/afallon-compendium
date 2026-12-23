import { writable } from 'svelte/store';
export type ReaderLevels = Readonly<Record<string, number>>;

export const CHARACTER_LEVEL = 'character';
/** The id of the reader's level in a skill. A skill without a page falls back to its name. */
export const skillLevelId = (skill: { key: string | null; name?: string; label?: string }): string => `skill:${skill.key ?? skill.name ?? skill.label ?? ''}`;

export const readerLevels = writable<ReaderLevels>({});

export function setReaderLevel(id: string, level: number): void {
  readerLevels.update((levels) => ({ ...levels, [id]: level }));
}

/** Forgets the level of a reader value, so pages fall back to their own starting level. */
export function clearReaderLevel(id: string): void {
  readerLevels.update((levels) => Object.fromEntries(Object.entries(levels).filter(([key]) => key !== id)));
}
