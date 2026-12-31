import { loadEntityPage } from '$lib/server/entity-page';
import { pageEntriesOf } from '$lib/server/page-entries';
import type { EntryGenerator, PageServerLoad } from './$types';

export const entries: EntryGenerator = () => pageEntriesOf('npcs');
export const load: PageServerLoad = ({ params, url }) => loadEntityPage('npcs', params.slug, url);
