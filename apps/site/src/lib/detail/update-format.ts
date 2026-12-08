import type { UpdateValue } from '@afallon/contracts/public';
import { durationRangeText, formatNumber, intervalText, percentText, rangeText, signedAmount } from '../format';
import { appliedEffectChance, appliedEffectDuration } from './effect-outcome';
import { scalingBreakdown } from './scaling-formula';

type Numeric = Extract<UpdateValue, { kind: 'quantity' | 'range' }>;

export function updateNumber(value: Numeric, exact: boolean, applicationDuration: boolean): string {
  if (value.kind === 'range') {
    if (value.unit === 'seconds') return durationRangeText(value.min, value.max, exact);
    const ranged = () => rangeText(value.min, value.max, exact)!;
    switch (value.unit) {
      case 'metres': return `${ranged()} m`;
      case 'degrees': return `${ranged()}°`;
      case 'percent': return `${ranged()}%`;
      case 'signed': case 'signedPercent':
        return `${signedAmount(value.min, value.unit === 'signedPercent', exact)}\u2013${signedAmount(value.max, value.unit === 'signedPercent', exact)}`;
      default: return ranged();
    }
  }
  const { amount, unit } = value;
  switch (unit) {
    case 'seconds': return applicationDuration && !exact ? appliedEffectDuration(amount) : intervalText(amount, exact);
    case 'metres': return `${formatNumber(amount, exact)} m`;
    case 'degrees': return `${formatNumber(amount, exact)}°`;
    case 'percent': return percentText(amount, exact);
    case 'signed': case 'signedPercent': return signedAmount(amount, unit === 'signedPercent', exact);
    case 'chancePerHit': return appliedEffectChance(amount, exact);
    default: return formatNumber(amount, exact);
  }
}

export function needsExactNumber(before: UpdateValue | null, after: UpdateValue | null, applicationDuration: boolean): boolean {
  if (before?.kind === 'scaling' && after?.kind === 'scaling') {
    const left = scalingBreakdown(before.formula), right = scalingBreakdown(after.formula);
    return left.note === right.note && left.parts.length === right.parts.length
      && left.parts.every((part, index) => part.id === right.parts[index]?.id && part.amount === right.parts[index]?.amount);
  }
  return (before?.kind === 'quantity' || before?.kind === 'range') && (after?.kind === 'quantity' || after?.kind === 'range')
    && updateNumber(before, false, applicationDuration) === updateNumber(after, false, applicationDuration);
}
