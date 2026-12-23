import { test, expect } from 'bun:test';
import { equipment, fits, permitted, partySummary, talentPlan, type Profession, type Gear, type Member } from './model';
import type { PlannerBuild, GearEntry, GearPlacement } from './build';

const build: PlannerBuild = {
  catalog:'a'.repeat(64), class:'classes:1', race:'races:1', level:2,
  points:[], heroic:[], gear:[], party:{ role:'healer', members:[] },
  talents:{ kind:'ordered', purchases:[] },
};
const first={name:'Blast', tree:'talentTrees:1', index:0, anchor:'a', initial:1, costs:[1,2], gates:[]};
const second={...first,name:'Power',index:1,anchor:'b',initial:0,costs:[1,3],gates:[{need:1,rules:[{label:'Blast 2',target:'a',rank:2}]}]};
const job:Profession = {key:build.class, name:'Wizard',slug:'wizard',weapons:['Staff'],trees:[
  {heroic:false,name:'Fire',nodes:[first,second]},
  {heroic:true,name:'Heroic',nodes:[{...first,tree:'talentTrees:24',initial:0,anchor:'c',costs:[12,15]}]},
]};
test('free starting ranks, costs, budget and Heroic Essence stay separate',()=>{
  const plan=talentPlan({...build,talents:{kind:'ordered',purchases:[0,1,1].map(node=>({tree:first.tree,node}))},
    heroic:[{tree:'talentTrees:24',node:0,rank:2}]},job);
  expect(plan.spent).toBe(6);
  expect(plan.essence).toBe(27);
  expect(plan.base).toBe(4);
  expect(plan.conflicts).toEqual(['This plan exceeds the base budget by 2 points.']);
});
test('a later purchase does not erase an earlier missing requirement',()=>{
  const plan=talentPlan({...build,talents:{kind:'ordered',purchases:[1,0].map(node=>({tree:first.tree,node}))}},job);
  expect(plan.conflicts).toEqual(['Power needs Blast 2.']);
  expect(plan.missing(second)).toEqual([]);
});
const staff:Gear={key:'items:1',name:'Staff',slug:'staff',weapon:'TWO HAND',kind:'STAFF',slot:'',level:5,requirements:[],variable:false,stats:[['Health',10,false],['Health',4,true]]};
const entry=(placement:GearPlacement,item:string):GearEntry=>({placement,item,heroic:false,corruption:0,gems:[],rolls:[],enchantment:null});
test('equipment checks level, weapon training and hand conflicts while separating percentages',()=>{
  const shield={...staff,key:'items:2',kind:'Shield',name:'Shield',weapon:'OFF HAND',stats:[],level:1};
  expect(fits(staff,'main')).toBe(true);
  expect(fits(staff,'off')).toBe(false);
  expect(permitted(staff,job)).toBe(true);
  expect(permitted(shield,job)).toBe(false);
  const kit=equipment({...build,gear:[entry('main',staff.key),entry('off',shield.key)]},[staff,shield],job);
  expect(kit.totals).toEqual([['Health',10],['Health (%)',4]]);
  expect(kit.conflicts).toHaveLength(3);
});
test('party targets include the player and do not infer missing companion roles',()=>{
  const tank:Member={key:'npcs:1',role:'Tank',slug:'guard',name:'Guard',job:'Guard',tree:'',companion:false};
  const party={...build.party,members:[{kind:'adventurer' as const,npc:tank.key,level:null},{kind:'companion' as const,npc:'npcs:2',level:null}]};
  expect(partySummary({...build,party},[tank])).toEqual(['3 damage dealers needed']);
});
