import { loadEntityPage } from '$lib/server/entity-page';
import { otherPageEntries } from '$lib/server/page-entries';
import type { EntryGenerator, PageServerLoad } from './$types';

export const entries: EntryGenerator = otherPageEntries;
export const load: PageServerLoad = ({ params, url }) => loadEntityPage(params.kind, params.slug, url);
