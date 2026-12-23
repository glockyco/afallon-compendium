import { json } from '@sveltejs/kit';
import { serverMapLoader } from '$lib/server/publication';
import type { Destination } from '$lib/discovery';

export const prerender = true;

export async function GET() {
  const loader = serverMapLoader();
  const { entries } = await loader.loadIndexes();
  const pages = await Promise.all(entries.filter(({ ref }) => ref.kind === 'mechanics' && ref.slug)
    .map(({ ref }) => loader.loadDocument('mechanics', ref.slug!)));
  return json(pages.flatMap((page): Destination[] => page.kind !== 'mechanics' ? [] :
    page.document.sections.map(({ id, title }) => ({
      title, detail: page.document.ref.name, href: '/mechanics/' + page.document.ref.slug + '/#' + id,
    }))));
}
