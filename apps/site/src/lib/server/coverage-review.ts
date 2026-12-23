import type { StaticCoverage } from '@afallon/contracts/public';
import type { serverMapLoader } from './publication';

// The publication counts every label without an entity page. Classify them without
// changing its immutable coverage resource or assuming matching names imply identity.
const conditions = new Set(['Night Active','Challenge Progress','Companion Active',...Array.from({length:5},(_,i)=>'Rare Area '+(i+1))]);
function labels(value:unknown, found:Set<string>) {
  if (!value || typeof value!=='object') return;
  if ('key' in value && value.key===null && 'label' in value && typeof value.label==='string') found.add(value.label);
  for (const child of Object.values(value)) labels(child,found);
}
export async function reviewCoverage(reader:ReturnType<typeof serverMapLoader>, coverage:StaticCoverage) {
  const notes:Record<string,string>={};
  const conditionsByKey: Record<string,boolean> = {};
  let eventNpcs=0, lists=0, alternatives=0;
  for (const {gap,pages} of coverage.gaps) {
    if (!['itemWithoutSource','npcWithoutLocation','unresolvedReference','recipeWithoutTeacher'].includes(gap)) continue;
    for(let i=0;i<pages.length;i+=24) {
      await Promise.all(pages.slice(i,i+24).map(async ref=>{
        const key=gap+'/'+ref.key;
        if(!ref.slug || ref.kind==='recipes')return;
        const page=await reader.loadPageForRef(ref);
        if(gap==='unresolvedReference'){
          const names=new Set<string>();
          labels(page.document,names);
          if(names.size && [...names].every(n=>conditions.has(n)))conditionsByKey[ref.key!]=true;
          notes[key]=[...names].sort().join(', ');
        } else if (page.kind==='items' && gap==='itemWithoutSource' && page.document.lootTables.length) {
          lists++;
          notes[key]='Loot list only · '+page.document.lootTables.map(t=>t.name).join(', ');
        } else if (page.kind==='items' && gap==='recipeWithoutTeacher') {
          const d=page.document;
          const routes=[d.droppedBy.length?'creature drops':'',d.inContainers.length?'containers':'',d.collectedFrom.length?'objects':''].filter(Boolean);
          if(routes.length){alternatives++;notes[key]='Try '+routes.join(' or ')+' instead.';}
        } else if (page.kind==='npcs' && gap==='npcWithoutLocation') {
          const n=page.document;
          const via=[n.summonedBy.length?'summon':'',n.spawnedBy.length?'spawn event':'',n.recruitedByActions.length?'dialogue':''].filter(Boolean);
          if(n.sells.length) notes[key]=n.sells.length+' offers listed. No confirmed place to shop.';
          if(via.length){eventNpcs++;notes[key]='Check '+via.join(' or ')+' on this page.';}
        }
      }));
    }
  }
  return {notes, conditionsByKey, conditionOnly:Object.keys(conditionsByKey).length, eventNpcs, lists, alternatives};
}
