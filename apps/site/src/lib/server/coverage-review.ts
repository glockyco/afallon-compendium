import type { StaticCoverage } from '@afallon/contracts/public';
import type { serverMapLoader } from './publication';

/** What the pages behind the coverage gaps say about another way to find or get their subject. */
export async function reviewCoverage(reader:ReturnType<typeof serverMapLoader>, coverage:StaticCoverage) {
  const notes:Record<string,string>={};
  let eventNpcs=0, lists=0, alternatives=0;
  for (const {gap,pages} of coverage.gaps) {
    if (!['itemWithoutSource','npcWithoutLocation','recipeWithoutTeacher'].includes(gap)) continue;
    for(let i=0;i<pages.length;i+=24) {
      await Promise.all(pages.slice(i,i+24).map(async ref=>{
        const key=gap+'/'+ref.key;
        if(!ref.slug || ref.kind==='recipes')return;
        const page=await reader.loadPageForRef(ref);
        if (page.kind==='items' && gap==='itemWithoutSource' && page.document.lootTables.length) {
          lists++;
          notes[key]='On '+page.document.lootTables.map(t=>t.name).join(', ');
        } else if (page.kind==='items' && gap==='recipeWithoutTeacher') {
          const d=page.document;
          const routes=[d.droppedBy.length?'creature drops':'',d.inContainers.length?'containers':'',d.collectedFrom.length?'objects':''].filter(Boolean);
          if(routes.length){alternatives++;notes[key]='Try '+routes.join(' or ')+' instead.';}
        } else if (page.kind==='npcs' && gap==='npcWithoutLocation') {
          const n=page.document;
          const via=[n.summonedBy.length?'summon':'',n.spawnedBy.length?'spawn event':'',n.recruitedByActions.length?'dialogue':''].filter(Boolean);
          if(n.sells.length) notes[key]=n.sells.length+' items for sale';
          if(via.length){eventNpcs++;notes[key]='Appears through a '+via.join(' or ');}
        }
      }));
    }
  }
  return {notes, eventNpcs, lists, alternatives};
}
