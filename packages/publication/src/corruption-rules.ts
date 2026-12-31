/**
 * Corruption rules that native and live evidence establish. A finished timed dungeon run adds `completionFirstBonus`
 * token levels when the first threshold is beaten, and `completionSecondBonus` when only the second one is.
 * A threshold is the time left on the timer, not the time spent. The game caps the level a dungeon starts at, but not
 * the level of the token, so a token can exceed the cap.
 */
export const CORRUPTION_NATIVE_RULES = {
  altarWithoutTokenIncrement: 1, completionFirstBonus: 2, completionSecondBonus: 1,
  completionOtherwiseBonus: 0, timeoutDecrease: 1, timeoutMinimum: 1,
} as const;
