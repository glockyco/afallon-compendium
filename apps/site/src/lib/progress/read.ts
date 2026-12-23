// The worker emits only the fields used by the progress page. Never return the input object or a parser error excerpt.
export const maxBytes = 128 * 1024 * 1024;
type Row = Record<string, unknown>;
export type Status = 'Open' | 'Ready to turn in' | 'Abandoned' | 'Turned in' | 'Known' | 'Unlearned' | 'Recorded' | 'Unknown';
type Evidence = { value: Status; count?: number };
export interface Facts { rows: Map<string, Evidence>; unreadable: number; available: boolean }
export interface Snapshot {
  name?: string; verifiedFormat: boolean; level?: number; race?: number; profession?: number;
  quests: Facts; kills: Facts; regions: Facts; recipes: Facts;
}
const integer = (n: unknown): n is number => typeof n === 'number' && Number.isSafeInteger(n) && n >= 0;
const record = (v: unknown): v is Row => typeof v === 'object' && v !== null && !Array.isArray(v);
const validName = (s: unknown): s is string => typeof s === 'string' && s.length > 0 && s.length <= 160 && !/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/u.test(s);
const unknown: Evidence = { value: 'Unknown' };
function facts(input: unknown, key: string, value: (row: Row) => Evidence): Facts {
  const rows = new Map<string, Evidence>();
  let unreadable = 0;
  if (!Array.isArray(input)) return { rows, unreadable, available: false };
  if (input.length > 16384) throw Error('Too many progress records in this file.');
  for (const row of input) {
    if (!record(row) || !(key === 'regionName' ? validName(row[key]) : integer(row[key]))) { unreadable++; continue; }
    const id = String(row[key]);
    rows.set(id, rows.has(id) ? unknown : value(row));
  }
  return { rows, unreadable, available: true };
}

export function readProgress(input: unknown): Snapshot {
  if (!record(input) || !('ClassID' in input || 'RaceID' in input) ||
      !['Quests','Recipes','DiscoveredRegions','KilledNPCs'].some((key) => Array.isArray(input[key]))) {
    throw Error('Choose a single Afallon character file. This file has no recognized character progress.');
  }
  const verifiedFormat = input.SaveFormatVersion === 1;
  const source = verifiedFormat ? input : {};
  const learned = facts(source.LearnedRecipes,'recipeID',() => ({value:'Recorded'}));
  const recipes = facts(source.Recipes,'ID',({known,rank}) => {
    if (!integer(rank)) return unknown;
    if (known === true && rank > 0) return { value: 'Known' };
    if (known === false && rank === 0 && learned.available) return { value: 'Unlearned' };
    return unknown;
  });
  recipes.unreadable += learned.unreadable;
  for (const [id, evidence] of learned.rows) {
    if (evidence.value !== 'Recorded' || recipes.rows.get(id)?.value !== 'Known') recipes.rows.set(id,unknown);
  }
  return {
    verifiedFormat, name: validName(input.CharacterName) ? input.CharacterName : undefined,
    level: integer(source.Level) && source.Level > 0 ? source.Level : undefined,
    race: integer(source.RaceID) ? source.RaceID : undefined, profession: integer(source.ClassID) ? source.ClassID : undefined,
    quests: facts(source.Quests,'questID',({state}) => {
      switch (state) {
        case 0: return { value: 'Open' };
        case 1: return { value: 'Ready to turn in' };
        case 2: return { value: 'Abandoned' };
        case 4: return { value: 'Turned in' };
        default: return unknown;
      }
    }),
    kills: facts(source.KilledNPCs,'npcID',({killedAmount}) =>
      integer(killedAmount) && killedAmount > 0 ? { value:'Recorded', count:killedAmount } : unknown),
    regions: facts(source.DiscoveredRegions,'regionName',() => ({value:'Recorded'})), recipes,
  };
}

export function parseSave(text: string) {
  // Bound nesting and collection size before JSON.parse allocates objects for unrelated world data.
  let quoted = false, depth = 0, tokens = 0;
  for (let i=0; i<text.length; i++) {
    const ch = text[i];
    if (quoted && ch === '\\') { i++; continue; }
    if (ch === '"') quoted = !quoted;
    if (quoted) continue;
    if (ch === '{' || ch === '[') depth++;
    if (ch === '}' || ch === ']') depth--;
    if (depth > 96 || ((ch === ',' || ch === '[' || ch === '{') && ++tokens > 8000000)) {
      throw Error('This file exceeds the supported structure limits.');
    }
  }
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { throw Error('This file is not valid JSON. Choose an intact character file.'); }
  return readProgress(raw);
}
