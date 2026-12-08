import { error } from '@sveltejs/kit';
import { updatePageEntries } from '$lib/server/page-entries';
import { serverMapLoader } from '$lib/server/publication';
import type { EntryGenerator, PageServerLoad } from './$types';

export const entries: EntryGenerator = updatePageEntries;

export const load: PageServerLoad = async ({ params }) => {
  const loader = serverMapLoader();
  const [root, update] = await Promise.all([loader.loadRoot(), loader.loadUpdate(params.buildId)]);
  if (!update) error(404, 'This build has no published comparison.');
  return { update, archive: (root.updates ?? []).map(({ current }) => current) };
};
