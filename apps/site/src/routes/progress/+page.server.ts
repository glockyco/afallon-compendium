import { serverMapLoader } from '$lib/server/publication';
import { loadCharacterLevelCap } from '$lib/server/character-level-cap';
import type { Target } from '$lib/progress/match';

export async function load() {
  const loader = serverMapLoader();
  const root = await loader.loadRoot();
  const { entries } = await loader.loadIndexes();
  const groups: Record<'quests'|'kills'|'regions'|'recipes'|'classes'|'races',Target[]> = {
    quests:[], kills:[], regions:[], recipes:[], classes:[], races:[],
  };
  const id = (key: string, kind: string) => {
    const [prefix, native] = key.split(':');
    if (prefix !== kind || !native || !/^\d+$/.test(native)) throw Error('Review native mapping for ' + key);
    return native;
  };
  const candidates = entries.filter(({ref}) => ['quests','npcs','places','skills','classes','races'].includes(ref.kind) && ref.slug);
  for (let i=0; i<candidates.length; i+=32) {
    const pages = await Promise.all(candidates.slice(i,i+32).map(({ref}) => loader.loadPageForRef(ref)));
    for (const page of pages) {
      const ref = page.document.ref;
      const href = '/' + page.kind + '/' + ref.slug + '/';
      if (page.kind === 'quests') {
        const places = page.document.starts.flatMap((start) => start.kind === 'npc' ? start.locations ?? [] : start.placements);
        const zones = [...new Set(places.map((place) => place.zone?.tab.name ?? place.label))];
        groups.quests.push({ id:id(ref.key,'quests'), name:ref.name, href, zones });
      } else if (page.kind === 'npcs') {
        const npc = page.document;
        const variants = npc.variants.length ? npc.variants : [{ key: ref.key, label:ref.name, anchor:'' }];
        for (const variant of variants) {
          const grouped = variants.length > 1;
          groups.kills.push({ id:id(variant.key,'npcs'), name:grouped ? ref.name + ' · ' + variant.label : ref.name,
            href:href + (grouped ? '#' + variant.anchor : ''), boss:npc.bossOf.length > 0,
            map: npc.spotCount && !grouped ? '/map/?entity=' + encodeURIComponent(ref.key) : undefined });
        }
      } else if (page.kind === 'skills') {
        for (const row of page.document.recipes) groups.recipes.push({ id:id(row.recipe.key,'recipes'),name:row.recipe.name,href:href+'#'+row.anchor });
      } else if (page.kind === 'places' && ref.key.startsWith('regions:')) {
        const unique = page.document.space?.regionIds.length === 1;
        groups.regions.push({ id:ref.key.slice('regions:'.length), name:ref.name, href, ambiguous: !unique,
          map:unique ? '/map/?place=' + encodeURIComponent(ref.key) : undefined });
      } else if (page.kind === 'classes' || page.kind === 'races') {
        groups[page.kind].push({ id:id(ref.key,page.kind), name:ref.name, href });
      }
    }
  }
  for (const targets of Object.values(groups)) {
    const ids = new Set<string>();
    for (const row of targets) {
      if (ids.has(row.id)) throw Error('Review duplicate progress identity for ' + row.name);
      ids.add(row.id);
    }
    targets.sort((a,b) => a.name.localeCompare(b.name));
  }
  return { groups, buildId: root.buildId, catalogId: root.catalogId, cap: await loadCharacterLevelCap(loader,root.kinds) };
}
