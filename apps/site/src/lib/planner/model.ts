import { GEAR_PLACEMENTS, type PlannerBuild, type GearPlacement } from './build';

export interface Choice { key:string; name:string; slug:string }
export interface Node {
  anchor:string; name:string; tree:string; index:number; initial:number; costs:number[];
  gates:{ need:number; rules:{ label:string; target:string; rank:number }[] }[];
}
export interface Profession extends Choice {
  weapons:string[];
  trees:{ name:string; heroic:boolean; nodes:Node[] }[];
}
export interface Gear extends Choice {
  slot:string; weapon:string; level:number; requirements:string[]; stats:[string,number,boolean][];
  kind:string; variable:boolean; set?:{key:string;name:string;tiers:{at:number;bonus:string}[]}; power?:number;
}
export interface Member extends Choice { role:string; job:string; tree:string; start?:number; delay?:number; companion:boolean }
export const slotNames:Record<GearPlacement,string> = {
  helmet:'Head', shoulders:'Shoulders', chest:'Chest', pants:'Legs', gloves:'Hands', boots:'Feet', belt:'Waist',
  cape:'Back',neck:'Neck',ring:'Ring 1','ring-2':'Ring 2',trinket:'Trinket 1','trinket-2':'Trinket 2',
  main:'Main hand',off:'Off hand',ranged:'Ranged'
};
export function fits(g:Gear, slot:GearPlacement) {
  if (g.slot) return g.slot === slot.replace('-2','');
  return slot === 'main' ? ['One-Hand','TWO HAND'].includes(g.weapon)
    : slot === 'off' ? ['One-Hand','OFF HAND'].includes(g.weapon) : slot === 'ranged' && g.weapon === 'RANGED';
}
export function permitted(item:Gear,job:Profession) {
  const key=(value:string)=>value.toLowerCase().replace(/[- ]/g,'');
  return !item.weapon || job.weapons.some(w=>key(w)===key(item.kind));
}
export function equipment(build:PlannerBuild, items:Gear[],job:Profession) {
  const equipped = GEAR_PLACEMENTS.map(slot => {
    const entry = build.gear.find(g=>g.placement===slot);
    return {slot, entry, item:items.find(g=>g.key===entry?.item)};
  });
  const conflicts:string[] = [];
  if (equipped.some(g=>g.item?.weapon==='TWO HAND') && equipped.some(g=>g.slot==='off' && g.entry)) conflicts.push('Clear your off hand to use a two-handed weapon.');
  const sets=new Map<string,{set:NonNullable<Gear['set']>; pieces:Set<string>}>();
  const totals = new Map<string,number>();
  for (const {entry,slot,item} of equipped) {
    if (!entry) continue;
    if (!item || !fits(item,slot)) { conflicts.push(slotNames[slot]+' has an unrecognized item.'); continue; }
    if (!permitted(item,job)) conflicts.push(job.name+' cannot use '+item.name+'.');
    if (item.set) {
      const row=sets.get(item.set.key)??{set:item.set,pieces:new Set<string>()};
      row.pieces.add(item.key);
      sets.set(item.set.key,row);
    }
    if (item.level>build.level) conflicts.push(item.name+' needs level '+item.level+'.');
    for (const [stat,value,percent] of item.stats) {
      const label = stat + (percent ? ' (%)' : '');
      totals.set(label,(totals.get(label)??0)+value);
    }
  }
  return {equipped, conflicts, sets:[...sets.values()].map(({set,pieces})=>({...set,count:pieces.size})), totals:[...totals].sort(([a],[b])=>a.localeCompare(b))};
}
export function partySummary(build:PlannerBuild, members: Member[]) {
  const seats:Record<string,number> = {tank:1,healer:1,damage:3};
  const roles = [build.party.role, ...build.party.members.map(m=>members.find(a=>a.key===m.npc)?.role.toLowerCase())];
  for (const role of roles) if (role && Object.hasOwn(seats,role)) seats[role]=seats[role]!-1;
  return Object.entries(seats).filter(([,n])=>n!==0).map(([role,n])=>Math.abs(n)+' '+(role==='damage'?'damage dealer':role)+(Math.abs(n)===1?'':'s')+(n>0?' needed':' over target'));
}
export function talentPlan(build:PlannerBuild, job:Profession) {
  const nodes=job.trees.flatMap(t=>t.nodes);
  const byKey=new Map(job.trees.flatMap(t=>t.nodes.map(n=>[n.tree+'/'+n.index+'/'+t.heroic,n] as const)));
  const ranks=new Map(nodes.map(n=>[n.anchor,n.initial]));
  const conflicts:string[]=[];
  const base=Math.min(180,1+3*(build.level-1));
  let spent=0, essence=0;
  function missing(n:Node) {
    return n.gates.filter(g=>g.rules.filter(r=>(ranks.get(r.target)??0)>=r.rank).length<g.need)
      .map(g=>g.rules.map(r=>r.label).join(g.need===1?' or ':' and '));
  }
  function apply(tree:string,index:number,rank:number|undefined,heroic:boolean) {
    const n=byKey.get(tree+'/'+index+'/'+heroic);
    if (!n) { conflicts.push('Unrecognized talent in this build.'); return; }
    const before=ranks.get(n.anchor)!;
    const after=rank??before+1;
    if (after>n.costs.length || after<=before) { conflicts.push('Invalid rank for '+n.name); return; }
    if (!heroic && rank===undefined && missing(n).length) conflicts.push(n.name+' needs '+missing(n).join(', ')+'.');
    const cost=n.costs.slice(before,after).reduce((a,b)=>a+b,0);
    if (heroic) essence+=cost; else spent+=cost;
    ranks.set(n.anchor,after);
  }
  if (build.talents.kind==='ordered') for (const p of build.talents.purchases) apply(p.tree,p.node,undefined,false);
  else for (const p of build.talents.ranks) apply(p.tree,p.node,p.rank,false);
  for (const h of build.heroic) apply(h.tree,h.node,h.rank,true);
  for (const n of nodes) if (ranks.get(n.anchor)!>n.initial && missing(n).length) conflicts.push(n.name+' needs '+missing(n).join(', ')+'.');
  if (spent>base) conflicts.push('This plan exceeds the base budget by '+(spent-base)+' points.');
  return {base,spent,essence,ranks,missing,conflicts:[...new Set(conflicts)]};
}
