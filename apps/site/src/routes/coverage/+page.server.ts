import type { PageServerLoad } from './$types';
import { serverMapLoader } from '$lib/server/publication';
import { reviewCoverage } from '$lib/server/coverage-review';

export const load: PageServerLoad = async () => {
  const reader=serverMapLoader();
  const coverage=await reader.loadCoverage();
  return {coverage,review:await reviewCoverage(reader,coverage)};
};
