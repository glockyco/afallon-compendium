import { test, expect } from 'bun:test';
import { readProgress, parseSave } from './read';
import { match } from './match';

const character = { ClassID:0, RaceID:6, Level:1, SaveFormatVersion:1, Quests:[] };
test('accept, abandon, reaccept, fulfill and turn in remain distinct', () => {
  const values = [0,2,0,1,4,3,7].map((state) => readProgress({
    ...character,Quests:[{questID:55,state}],
  }).quests.rows.get('55')?.value);
  expect(values).toEqual(['Open','Abandoned','Open','Ready to turn in','Turned in','Unknown','Unknown']);
});
test('confirmed kills are per record and zero or missing evidence stays unknown', () => {
  const snapshot = readProgress({...character,KilledNPCs:[{npcID:17,killedAmount:2},{npcID:19,killedAmount:0}]});
  const result = match(snapshot.kills,['17','18','19'].map((id) => ({id,href:'/shared/',name:'Creature'})));
  expect(result.rows.map((r) => r.count)).toEqual([2,undefined,undefined]);
  expect(result.rows.map((r) => r.status)).toEqual(['Recorded','Unknown','Unknown']);
});
test('duplicate areas, absent records and visits do not establish discovery', () => {
  const snapshot = readProgress({...character,EnteredRegions:[{regionName:'Visited'}],DiscoveredRegions:[{regionName:'Duplicated'}]});
  const result = match(snapshot.regions,[{id:'Duplicated',ambiguous:true,href:'/',name:'Area'},{id:'Visited',href:'/',name:'House'}]);
  expect(result.rows.every((r) => r.status === 'Unknown')).toBe(true);
});
test('recipe learning checks both fields, positive ranks, duplicate records and starting recipes', () => {
  const data = readProgress({...character,LearnedRecipes:[{recipeID:35},{recipeID:7}],Recipes:[
    {ID:35,rank:1,known:true},{ID:7,rank:0,known:false},{ID:8,rank:0,known:false},{ID:9,rank:1,known:true},
    {ID:12,rank:1,known:true},{ID:12,rank:1,known:true},
  ]});
  expect([...data.recipes.rows.values()].map((e) => e.value)).toEqual(['Known','Unknown','Unlearned','Known','Unknown']);
});
test('version and malformed input are handled without copying private fields into results or errors', () => {
  const data = readProgress({...character,SaveFormatVersion:undefined,HunterTalentVersion:1,Inventory:{item:'private'}});
  expect(data.verifiedFormat).toBe(false);
  expect(data.level).toBeUndefined();
  expect(data).not.toHaveProperty('Inventory');
  expect(() => parseSave('{"private":')).toThrow('not valid JSON');
  expect(() => parseSave('{}')).toThrow('single Afallon');
  expect(() => parseSave('['.repeat(97))).toThrow('structure limits');
  expect(() => readProgress({...character,Quests:Array(16385)})).toThrow('Too many');
  expect(parseSave(JSON.stringify({...character,Other:'["quoted"]'})).level).toBe(1);
});
