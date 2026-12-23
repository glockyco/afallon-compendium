import { serverMapLoader } from '$lib/server/publication';
import { loadCharacterLevelCap } from '$lib/server/character-level-cap';
import costs from '$lib/server/talent-costs.json';
import type { Choice, Profession, Gear, Member } from '$lib/planner/model';

export async function load() {
  const reader=serverMapLoader();
  const root=await reader.loadRoot();
  const cap=await loadCharacterLevelCap(reader,root.kinds);
  if (!cap || root.catalogId!==costs.catalogId || root.buildId!==costs.buildId) throw Error('Refresh the verified planner rules and rank costs before publication');
  const prices:Record<string,number[]>=costs.nodes;
  const classes:Profession[]=[], gear:Gear[]=[], members:Member[]=[], races:(Choice & {offers:string[]})[]=[];
  const refs=(await reader.loadIndexes()).entries.filter(({ref})=>ref.slug && ['races','classes','items','npcs'].includes(ref.kind));
  for (let i=0;i<refs.length;i+=32) {
    const pages=await Promise.all(refs.slice(i,i+32).map(({ref})=>reader.loadPageForRef(ref)));
    for (const page of pages) {
      const {key,slug,name}=page.document.ref;
      const choice={key,slug:slug!,name};
      if (page.kind==='races') races.push({...choice,offers:page.document.classes.flatMap(c=>c.key?[c.key]:[])});
      if (page.kind==='classes') {
        const all=page.document.trees.flatMap(t=>t.rows);
        const trees=page.document.trees.map(t=>({name:t.name,heroic:t.points==='Heroic Essence',nodes:t.rows.map(n=>{
          const [,tree,index]=n.anchor.split('-');
          const [initial,id,...amounts]=prices[n.anchor]??[];
          if (initial===undefined || amounts.length!==n.ranks || (n.ability?.key && (n.ability.variant??n.ability.key.split(':')[1])!=='n'+id && n.ability.key!=='abilities:'+id)) throw Error('Check talent '+n.anchor);
          return {name:n.name,anchor:n.anchor,tree:'talentTrees:'+tree,index:Number(index),initial,costs:amounts,
            gates:n.requirements.map(g=>({
              need:g.mode==='all'?g.requirements.length:Math.max(1,g.requiredCount??1),
              rules:g.requirements.map(r=>{
                const ref=r.spans.find(s=>'ref' in s)?.ref;
                if (!ref?.key) throw Error('Unresolved talent '+n.anchor);
                const target=ref.kind==='classes'?ref.variant:all.find(a=>a.ability?.key===ref.key && a.ability?.variant===ref.variant)?.anchor;
                if (!target || !all.some(a=>a.anchor===target)) throw Error('Missing prerequisite '+n.name+' '+r.label);
                return {label:r.label,target,rank:Number(r.label.match(/rank (\d+)/)?.[1]??1)};
              })
            }))};
        })}));
        const points=page.document.facts.talentPoints[0];
        if (points?.start!==1 || points.max!==180 || !points.gains.some(g=>g.trigger==='characterLevelUp' && g.amount===3)) throw Error('Review point budget for '+name);
        classes.push({...choice,trees,weapons:page.document.facts.weapons});
      }
      if (page.kind==='items') {
        const f=page.document.facts;
        if (f.slot || f.weaponSlot) gear.push({...choice,slot:f.slot?.toLowerCase()??'',weapon:f.weaponSlot??'',level:f.levelRequirement??1,
          set:f.gearSet?.set.key?{key:f.gearSet.set.key,name:f.gearSet.set.name,
            tiers:f.gearSet.tiers.map(t=>({at:t.equipped,bonus:t.stats.map(s=>('name' in s.stat?s.stat.name:s.stat.label)+' '+s.amount+(s.isPercent?'%':'')).join(', ')}))}:undefined,
          kind:f.weaponType??f.armorType??f.slot??'',power:f.itemPower,variable:!!f.randomStats.length,
          requirements:f.equipmentRequirements.flatMap(g=>g.requirements.map(r=>r.label)),
          stats:f.stats.map(s=>[s.stat.key!==null?s.stat.name:s.stat.label,s.amount,s.isPercent])});
      }
      if (page.kind==='npcs') {
        const a=page.document.adventurer;
        if (a || page.document.recruitedByActions.length) members.push({...choice,role:a?.role??'Unknown',job:a?.class?.key?a.class.name:'Companion',
          tree:a?.preferredTree?.key?a.preferredTree.name:'',start:a?.startingLevel,delay:a?.joinAfterHours,companion:!a});
      }
    }
  }
  for (const rows of [gear,members,classes,races]) rows.sort((a,b)=>a.name.localeCompare(b.name));
  return {cap,catalog:root.catalogId,classes,gear,members,races};
}
