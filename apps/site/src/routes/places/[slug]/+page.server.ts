import { loadEntityPage } from '$lib/server/entity-page';
import { pageEntriesOf } from '$lib/server/page-entries';
import type { EntryGenerator, PageServerLoad } from './$types';

export const entries: EntryGenerator = () => pageEntriesOf('places');
export const load: PageServerLoad = ({ params, url }) => loadEntityPage('places', params.slug, url);
