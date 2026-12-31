import { OVERWORLD_KEY } from '@afallon/contracts/public/helpers';

/** Areas remain reference pages. The world leads to its zones rather than competing with them. */
export function placeDestination(key: string, placeType: string): 'world' | 'area' | 'dungeon' | 'destination' {
  if (key === OVERWORLD_KEY) return 'world';
  if (placeType === 'region') return 'area';
  return placeType === 'dungeon' ? 'dungeon' : 'destination';
}
