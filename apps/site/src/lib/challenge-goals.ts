/** What to do in a challenge, by the slug of its place. The deployment audit checks the reward steps against the item pages. */
export interface ChallengeGoal { text: string; rewards?: readonly number[] }

const poison: ChallengeGoal = { text: 'Stay alive until the challenge ends after 6 minutes.' };
const blood: ChallengeGoal = { text: 'Defeat a Bloodshroom Colossus.' };

export const CHALLENGE_GOALS: Readonly<Record<string, ChallengeGoal>> = {
  'challenge-stone-cemetary': { text: 'Bless as many graves as you can before the time runs out. You can open a chest at 15, 30 and 45 graves.', rewards: [15, 30, 45] },
  'challenge-stone-lumberjack': { text: 'Interact with as many tree stumps as you can before the time runs out. You can open a chest at 30 and 60 stumps.', rewards: [30, 60] },
  'challenge-stone-logging-camp': { text: 'Defeat as many Entlings as you can before the time runs out. You can open a chest at 20, 40 and 60 Entlings.', rewards: [20, 40, 60] },
  'challenge-stone-pyromancer': { text: 'Defeat Ignivar the Unhinged.' },
  'challenge-stone-poison': poison, 'challenge-stone-poison-corrupted': poison,
  'challenge-stone-blood': blood, 'challenge-stone-blood-corrupted': blood,
};
