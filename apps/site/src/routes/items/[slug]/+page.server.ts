import { loadEntityPage } from '$lib/server/entity-page';
import { pageEntriesOf } from '$lib/server/page-entries';
import type { EntryGenerator, PageServerLoad } from './$types';

export const entries: EntryGenerator = () => pageEntriesOf('items');
export const load: PageServerLoad = ({ params, url }) => loadEntityPage('items', params.slug, url);
