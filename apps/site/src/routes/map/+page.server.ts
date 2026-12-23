import { serverMapLoader } from '$lib/server/publication';
import { stationAreas } from '$lib/server/station-areas';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async () => ({ stationAreas: await stationAreas(serverMapLoader()) });
