import { startGuide } from '$lib/server/guide-refs';
import { serverMapLoader } from '$lib/server/publication';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
  const { entries } = await serverMapLoader().loadIndexes();
  return { guideRefs: startGuide(entries) };
};
