import { isTopSetLabel } from './workoutHistoryStats';

const recorded = set => set.done || set.failed || set.skipped;

export function extraWarmupWeights(block, maximum = Infinity) {
  const sets = block?.sets || [];
  const target = sets.find(set => isTopSetLabel(set.labelKey)) || sets[0];
  if (!Number.isFinite(target?.weight) || target.weightLimitUnavailable || sets.some(recorded)) return [];
  const count = Math.min(Math.ceil(target.weight / 10) - 1, Math.floor(maximum / 10));
  if (!Number.isSafeInteger(count) || count > 1000) return [];
  return Array.from({ length: count - 1 }, (_, i) => 20 + i * 10);
}

export function lastOpenExtraIndex(warmups = []) {
  return warmups.reduce((last, set, i) => set.extraWarmup && !recorded(set) &&
    (last < 0 || (set.addedOrder ?? 0) >= (warmups[last].addedOrder ?? 0)) ? i : last, -1);
}

// Keep logged positions and the athlete's planned set order intact.
export function positionExtraWarmups(warmups) {
  const start = warmups.findLastIndex(recorded) + 1;
  const extras = warmups.slice(start).filter(set => set.extraWarmup);
  if (!extras.length) return warmups;
  const result = warmups.filter((set, i) => i < start || !set.extraWarmup);
  for (const extra of extras) {
    const next = result.findIndex((set, i) => i >= start && set.weight > extra.weight);
    result.splice(next < 0 ? result.length : next, 0, extra);
  }
  return result.every((set, i) => set === warmups[i]) ? warmups : result;
}

export function changeExtraWarmup(workout, index, entry, maximum) {
  const block = workout?.lifts?.[index];
  if (!block || workout.completed || workout.type !== 'training' || block.sets.some(recorded)) return workout;
  let warmups = [...(block.warmups || [])];
  if (entry === null) {
    const last = lastOpenExtraIndex(warmups);
    if (last < 0) return workout;
    warmups.splice(last, 1);
  } else {
    const { weight, reps } = entry;
    if (!extraWarmupWeights(block, maximum).includes(weight) || !Number.isSafeInteger(reps) || reps < 1) return workout;
    const addedOrder = 1 + warmups.reduce((max, set) => Math.max(max, set.addedOrder ?? 0), 0);
    warmups.push({ weight, originalWeight: weight, reps, done: false, extraWarmup: true, addedOrder });
    warmups = positionExtraWarmups(warmups);
  }
  const lifts = workout.lifts.map((item, i) => i === index ? { ...item, warmups } : item);
  return { ...workout, lifts, warmups: lifts[0].warmups, sets: lifts[0].sets };
}

// Rebuild only the automatic portion. Manual repeats can share a weight with it.
export function openExtraWarmups(previous, sets, maximum) {
  const allowed = extraWarmupWeights({ sets }, maximum);
  return previous.filter(set => set.extraWarmup && !recorded(set) && allowed.includes(set.weight)).map(set =>
    allowed.includes(set.originalWeight) ? set : { ...set, originalWeight: set.weight });
}
