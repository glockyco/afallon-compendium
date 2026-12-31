import { categoryLabel, isEntityRef } from '@afallon/contracts/public/helpers';
import type { PublicPlace, PublicPlacement } from '@afallon/contracts/public';
import { placeCreatureRows } from '../detail/place-rows';
import { formatNumber, levelText, listText, nameOf } from '../format';
import { SURFACE_MAP } from './map-navigation';
import { markerFor } from './marker-registry';
import type { FactRow, SelectionFacts } from './selection-facts';

/** The spots of a place. A place without its own list has a map to itself, so every spot on that map is its spot. */
export function placeSpotIds(place: PublicPlace, placements: readonly PublicPlacement[]): ReadonlySet<string> {
  const space = place.space;
  if (!space) return new Set();
  if (space.placementIds) return new Set(space.placementIds);
  // Some challenges take place in a copy of the overworld. The way in is the only spot that belongs to them.
  if (place.challengeStoneStart) return new Set([place.challengeStoneStart.spot.placementId]);
  return new Set(placements.flatMap((spot) => spot.mapSpaceId === space.mapSpaceId ? [spot.placementId] : []));
}

/** The overworld and its zones have too many spots to show at once. Any other place opens with all of its spots. */
export function opensWithEverySpot(place: PublicPlace): boolean {
  return place.facts.placeType !== 'zone' || place.space?.mapSpaceId !== SURFACE_MAP || place.variantOf !== undefined || place.challengeStoneStart !== undefined;
}

/** What the panel says about a place before the reader selects one of its spots. */
export function derivePlaceFacts(place: PublicPlace, spotCount: number): SelectionFacts {
  const answerRows: FactRow[] = [];
  if (place.parent) answerRows.push({ label: 'Part of', value: nameOf(place.parent), ...(isEntityRef(place.parent) ? { ref: place.parent } : {}) });
  for (const entrance of place.entrances) for (const spot of entrance.placements) {
    answerRows.push({ label: 'Entrance', value: spot.label, placementId: spot.placementId });
  }
  const stone = place.challengeStoneStart;
  if (stone) answerRows.push(
    { label: 'Start', value: `Challenge Stone in ${stone.regionName}`, placementId: stone.spot.placementId },
    { label: 'Cost', value: `${formatNumber(stone.count)} ${stone.heart.name}`, ref: stone.heart },
  );
  if (place.services.length) answerRows.push({ label: 'Services', value: listText(place.services.map(({ category, placementCount }) => {
    const marker = markerFor(category);
    return placementCount === 1 ? marker.label : `${formatNumber(placementCount)} ${marker.pluralLabel}`;
  })) });
  const bosses = placeCreatureRows(place.bosses, place.creatures).bosses
    .sort((left, right) => (left.level?.min ?? Infinity) - (right.level?.min ?? Infinity) || nameOf(left.counterpart).localeCompare(nameOf(right.counterpart)));
  for (const { counterpart, level } of bosses) {
    answerRows.push({ label: 'Boss', value: level ? `${nameOf(counterpart)} · Level ${levelText(level)}` : nameOf(counterpart), ...(isEntityRef(counterpart) ? { ref: counterpart } : {}) });
  }
  const level = place.facts.levelRange;
  return {
    kind: 'place', kindLabel: categoryLabel(place.facts.placeType), title: place.ref.name, art: null,
    summary: spotCount ? null : 'No spots are known here.', chips: level ? [`Level ${levelText(level)}`] : [],
    answerHeading: 'Bosses', answerRows, disclosureRows: [], placeName: null, mapName: '', stepperPlacementIds: [], coLocatedPlacementIds: [],
  };
}
