import { compareSyncWorkouts, workoutSyncKey } from './profileSyncRecords';
import { successfulWork } from './workoutCorrection';
import { epley } from './workoutHistoryStats';
import { roundTrainingWeight } from './workoutUnits';

export const variantsByLift = {
  Squat: ['exerciseFrontSquat', 'exercisePausedSquat'],
  Bench: ['exerciseNarrowBench', 'exerciseInclineBar'],
  Deadlift: ['exerciseTrapDead', 'exercisePausedDeadlift'],
};

// Read the completed snapshot once, even when each main lift has a history row.
export function variantRecord(history, plannedLift, exerciseId) {
  if (!Object.hasOwn(variantsByLift, plannedLift) || !variantsByLift[plannedLift].includes(exerciseId)) return null;
  const seen = new Set();
  let record = null;
  for (const row of [...history].sort(compareSyncWorkouts)) {
    const snapshot = row.workoutSnapshot;
    const key = workoutSyncKey(row);
    if (!snapshot?.completed || snapshot.type !== 'training' || seen.has(key)) continue;
    seen.add(key);
    for (const block of snapshot.lifts ?? []) {
      if (block.plannedLift !== plannedLift || block.exerciseId !== exerciseId || block.lift !== exerciseId) continue;
      for (const set of block.sets ?? []) {
        if (!successfulWork(set) || !Number.isFinite(set.weight) || !Number.isInteger(set.reps)) continue;
        const estimate = epley(set.weight, set.reps);
        if (!Number.isFinite(estimate)) continue;
        record = {
          exerciseId, plannedLift,
          bestEstimate: Math.max(record?.bestEstimate ?? 0, estimate),
          bestWeight: Math.max(record?.bestWeight ?? 0, set.weight),
          volume: (record?.volume ?? 0) + set.weight * set.reps,
          last: { key, date: row.date, weight: set.weight, reps: set.reps },
        };
      }
    }
  }
  return record;
}

// A null suggestion requires manual entry. Never fall back to the main lift's weight.
export function variantLoad(record, set, incrementKg, limitKg = null) {
  // Compensated reps belong to the reduced load, even when the source percentage survives.
  const pct = set.weightLimitPrescription ? set.pct : set.prescribedPct ?? set.originalPct ?? set.pct;
  if (!record || set.warmup || set.isWarmup || !Number.isFinite(pct) || pct <= 0 || pct > 1 ||
      ![0.5, 2.5].includes(incrementKg)) return null;
  const weight = roundTrainingWeight(record.bestEstimate * pct, 'nearest', incrementKg);
  if (!weight || (limitKg != null && (!Number.isFinite(limitKg) || weight > limitKg))) return null;
  return weight;
}

export function canReplaceLift(workout, block) {
  return workout?.type === 'training' && !workout.completed && !workout.cycleClosingTaper &&
    !workout.smartReturnTraining && !workout.smartReturnBaseline &&
    !['deload', 'recovery', 'meet'].includes(workout.smartDayType) &&
    !workout.smartDeloadByLift?.[block?.lift] && !!block?.sets?.length &&
    Object.hasOwn(variantsByLift, block.lift) &&
    [block.squatVariant, block.deadliftVariant, block.benchPressVariant].every(v => !v || v === 'standard') &&
    ![...block.sets, ...(block.warmups || [])].some(s => s.done || s.failed || s.skipped || s.failedAttempts);
}

export function replaceLift(workout, index, id, weights, maximum = Infinity) {
  const block = workout.lifts?.[index];
  if (!canReplaceLift(workout, block)) return workout;
  const original = block.originalBlock || block;
  let next = original;
  if (id) {
    if (!variantsByLift[block.lift].includes(id) || weights?.length !== original.sets.length ||
        !weights.every(value => Number.isFinite(value) && value > 0 && value <= maximum)) return workout;
    const sets = original.sets.map((set, i) => ({
      labelKey: set.labelKey, reps: set.reps, done: false,
      weight: weights[i], originalWeight: weights[i],
      ...(set.extraWorkSet && { extraWorkSet: true }),
      ...(Number.isFinite(maximum) && { equipmentMaxWeight: maximum }),
    }));
    next = { lift: original.lift, plannedLift: original.lift, exerciseId: id,
      originalBlock: original, sets, warmups: [], prepItems: block.prepItems };
  }
  const drafts = { ...workout.variantDrafts };
  if (block.originalBlock) drafts[block.exerciseId] = block;
  if (id) {
    const saved = drafts[id];
    if (saved && saved.plannedLift === original.lift && saved.originalBlock?.sets?.length === original.sets.length &&
        saved.sets.every(s => s.weight <= maximum) && saved.warmups.every(s => s.weight <= maximum) &&
        saved.sets.slice(0, weights.length).every((s, i) => s.weight === weights[i])) next = saved;
    delete drafts[id];
  }
  const lifts = workout.lifts.map((b, i) => i === index ? next : b);
  const updated = { ...workout, lifts, variantDrafts: drafts };
  if (!Object.keys(drafts).length) delete updated.variantDrafts;
  if (index === 0) Object.assign(updated, { sets: next.sets, warmups: next.warmups });
  return updated;
}
