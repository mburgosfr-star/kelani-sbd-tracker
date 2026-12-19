import {
  getSetPctForWeight, getSetTrainingMax,
} from './warmupAndPrepGeneration';
import { roundBarbellWeight } from './smartFrequencyPolicy';

export function isWorkoutSetFinalized(set = {}) {
  return Boolean(set.done || set.skipped);
}

function hasWorkoutSetRestoreTarget(set = {}) {
  return Boolean(
    set.plannedReps != null ||
    set.adjustedFromFailedSet ||
    set.adjustedFromOriginal ||
    set.adjustedWeight ||
    set.failedWeight ||
    Number(set.weight) !== Number(set.originalWeight ?? set.weight)
  );
}

export function changeOpenWorkoutSetWeight(set = {}, requestedWeight, reps) {
  if (reps != null && (!Number.isSafeInteger(reps) || reps < 1)) return set;
  if (isWorkoutSetFinalized(set)) return set;

  if (set.weightLimitUnavailable || !Number.isFinite(Number(requestedWeight))) return set;
  const nextWeight = Math.min(Number(requestedWeight),
    Number.isFinite(set.equipmentMaxWeight) ? Math.floor(set.equipmentMaxWeight / 0.5) * 0.5 : Infinity);
  if (!Number.isFinite(nextWeight) || nextWeight <= 0) return set;

  const { plannedReps, ...base } = set;
  const target = plannedReps ?? set.reps;
  const nextReps = reps ?? set.reps;
  const originalWeight = Number(set.originalWeight ?? set.weight) || nextWeight;
  const originalPct = Number(set.originalPct ?? set.pct) || 0;
  const nextPct = getSetPctForWeight(
    { ...set, originalWeight, originalPct },
    nextWeight
  );

  return {
    ...base,
    ...(nextReps != null && { reps: nextReps }),
    ...(target != null && nextReps !== target && { plannedReps: target }),
    weight: nextWeight,
    pct: nextPct || set.pct,
    done: false,
    failed: false,
    skipped: false,
    failedAttempts: 0,
    failedWeight: null,
    adjustedWeight: null,
    originalWeight,
    originalPct,
    adjustedFromFailedSet: false,
    adjustedFromOriginal: nextWeight !== originalWeight,
  };
}

export function restoreOpenWorkoutSetWeight(set = {}) {
  if (isWorkoutSetFinalized(set) || !hasWorkoutSetRestoreTarget(set)) return set;

  const restoredWeight = Number(set.originalWeight ?? set.weight) || Number(set.weight) || 0;
  const restoredPct = Number(
    set.originalPct ?? getSetPctForWeight(set, restoredWeight)
  ) || set.pct;

  const { plannedReps, ...base } = set;
  return {
    ...base,
    ...(plannedReps != null && { reps: plannedReps }),
    weight: restoredWeight,
    pct: restoredPct,
    done: false,
    failed: false,
    skipped: false,
    failedAttempts: 0,
    failedWeight: null,
    adjustedWeight: null,
    adjustedFromFailedSet: false,
    adjustedFromOriginal: false,
  };
}

export function markOpenWorkoutSetFailed(set = {}) {
  if (isWorkoutSetFinalized(set)) return set;

  const originalWeight = Number(set.originalWeight ?? set.weight) || 0;
  const originalPct = Number(set.originalPct ?? set.pct) || 0;

  return {
    ...set,
    done: true,
    failed: true,
    skipped: true,
    failedAttempts: (Number(set.failedAttempts) || 0) + 1,
    failedWeight: Number(set.weight) || originalWeight,
    originalWeight,
    originalPct,
    adjustedWeight: null,
    adjustedFromFailedSet: false,
    adjustedFromOriginal: Number(set.weight) !== originalWeight,
    effort: null,
  };
}

export function cycleWorkoutSetReps(set) {
  if (!set || set.weightLimitUnavailable) return set;

  const { plannedReps, ...previous } = set;
  const target = plannedReps ?? set.reps;
  if (set.failed || set.skipped) {
    return {
      ...previous,
      reps: target,
      done: false,
      failed: false,
      skipped: false,
      failedAttempts: 0,
      failedWeight: null,
      adjustedWeight: null,
      adjustedFromFailedSet: false,
      effort: null,
    };
  }
  if (!set.done) return { ...set, done: true, failed: false };
  if (set.reps <= 1) {
    return { ...markOpenWorkoutSetFailed({ ...previous, done: false }), reps: 0, plannedReps: target };
  }
  return { ...previous, reps: Number(set.reps) - 1, plannedReps: target, effort: null };
}

export function toggleChecklistItem(item, skip = false) {
  return { ...item, done: !item.done, skipped: !item.done && skip };
}

export function cycleAccessorySetReps(accessory, index) {
  if (!accessory?.done || index >= accessory.done.length) return accessory;

  const done = Boolean(accessory.done[index]);
  const failed = Boolean(accessory.failed?.[index] || accessory.skipped?.[index]);
  const reps = accessory.completedReps?.[index] ?? accessory.plannedRepsBySet?.[index] ?? accessory.reps;
  const duration = accessory.durationSecondsBySet?.[index] ?? accessory.durationSeconds;
  const countable = !(Number(duration) > 0) && Number(accessory.plannedRepsBySet?.[index] ?? accessory.reps) > 0;
  if (done && !failed && countable && reps <= 1) {
    const next = markOpenAccessorySetFailed({
      ...accessory,
      done: accessory.done.map((value, i) => i === index ? false : value),
    }, index);
    return { ...next, completedReps: accessory.done.map((_, i) => i === index ? 0 : accessory.completedReps?.[i] ?? null) };
  }

  return {
    ...accessory,
    done: accessory.done.map((value, i) => i === index
      ? (!failed && (!done || countable))
      : value),
    failed: accessory.done.map((_, i) => i === index ? false : Boolean(accessory.failed?.[i])),
    skipped: accessory.done.map((_, i) => i === index ? false : Boolean(accessory.skipped?.[i])),
    failedWeights: accessory.done.map((_, i) => i === index ? null : accessory.failedWeights?.[i] ?? null),
    adjustedFromFailedSet: accessory.done.map((_, i) => i === index ? false : Boolean(accessory.adjustedFromFailedSet?.[i])),
    adjustedFromOriginal: accessory.done.map((_, i) => i === index && !done ? false : Boolean(accessory.adjustedFromOriginal?.[i])),
    completedReps: accessory.done.map((_, i) => i === index
      ? (!done ? accessory.completedReps?.[i] ?? null : !failed && countable ? Number(reps) - 1 : null)
      : accessory.completedReps?.[i] ?? null),
  };
}

export function changeOpenMeetAttemptWeights(sets = [], setIndex, requestedWeight) {
  if (!Array.isArray(sets) || !sets[setIndex] || isWorkoutSetFinalized(sets[setIndex])) {
    return sets;
  }

  const roundedRequestedWeight = roundBarbellWeight(requestedWeight, 'nearest', 0.5);
  if (!Number.isFinite(roundedRequestedWeight) || roundedRequestedWeight <= 0) {
    return sets;
  }

  const nextSets = [...sets];
  let previousWeight = 0;

  for (let index = setIndex; index < sets.length; index += 1) {
    const set = sets[index];

    // A recorded attempt is historical fact. Never rewrite it while changing
    // the current or a later attempt, even for an unusual imported state.
    if (isWorkoutSetFinalized(set)) {
      previousWeight = Number(set.weight) || previousWeight;
      continue;
    }

    const currentWeight = Number(set.weight);
    // The weight the athlete explicitly confirms for the current attempt is
    // authoritative. In particular, a failed earlier attempt must not force
    // a retry or lowered third attempt 2.5kg upward again. Only later open
    // attempts retain the convenient strictly-increasing plan adjustment.
    const nextWeight = index === setIndex
      ? roundedRequestedWeight
      : (currentWeight > previousWeight ? currentWeight
        : roundBarbellWeight(previousWeight + 2.5, 'up', 2.5));

    if (index === setIndex || nextWeight !== currentWeight) {
      nextSets[index] = changeOpenWorkoutSetWeight(set, nextWeight);
    }

    previousWeight = nextWeight;
  }

  return nextSets;
}

export function restoreOpenMeetAttemptWeights(sets = [], setIndex) {
  const set = sets?.[setIndex];
  if (!set || isWorkoutSetFinalized(set)) return sets;

  const originalWeight = Number(set.originalWeight ?? set.weight);
  if (!Number.isFinite(originalWeight) || originalWeight <= 0) return sets;

  const previousWeight = setIndex > 0
    ? Number(sets[setIndex - 1]?.weight) || 0
    : 0;
  const safeRestoredWeight = setIndex > 0
    ? Math.max(originalWeight, previousWeight + 2.5)
    : originalWeight;

  return changeOpenMeetAttemptWeights(sets, setIndex, safeRestoredWeight);
}

function isAccessorySetFinalized(accessory = {}, setIndex) {
  return Boolean(
    accessory.done?.[setIndex] ||
    accessory.skipped?.[setIndex]
  );
}

export function changeOpenAccessorySetWeight(accessory = {}, setIndex, requestedWeight, reps) {
  if (reps != null && (!Number.isSafeInteger(reps) || reps < 1)) return accessory;
  if (isAccessorySetFinalized(accessory, setIndex)) return accessory;

  const nextWeight = Number(requestedWeight);
  if (!Number.isFinite(nextWeight) || nextWeight <= 0) return accessory;

  const weights = [...(accessory.weights || [])];
  if (setIndex < 0 || setIndex >= weights.length) return accessory;

  const originalWeights = accessory.originalWeights
    ? [...accessory.originalWeights]
    : [...weights];
  const adjustedFromOriginal = accessory.adjustedFromOriginal
    ? [...accessory.adjustedFromOriginal]
    : (accessory.done || weights).map(() => false);

  weights[setIndex] = nextWeight;
  adjustedFromOriginal[setIndex] = nextWeight !== Number(originalWeights[setIndex]);

  return {
    ...accessory,
    weights,
    ...(reps != null && { completedReps: weights.map((_, i) => i === setIndex
      ? (reps === accessory.reps ? null : reps) : accessory.completedReps?.[i] ?? null) }),
    originalWeights,
    adjustedFromOriginal,
  };
}

export function restoreOpenAccessorySetWeight(accessory = {}, setIndex) {
  if (isAccessorySetFinalized(accessory, setIndex)) return accessory;

  const weights = [...(accessory.weights || [])];
  if (setIndex < 0 || setIndex >= weights.length) return accessory;

  const originalWeight = Number(
    accessory.originalWeights?.[setIndex] ??
    accessory.failedWeights?.[setIndex] ??
    weights[setIndex]
  );
  if (!Number.isFinite(originalWeight) || originalWeight <= 0) return accessory;

  const adjustedFromOriginal = accessory.adjustedFromOriginal
    ? [...accessory.adjustedFromOriginal]
    : (accessory.done || weights).map(() => false);
  const adjustedFromFailedSet = accessory.adjustedFromFailedSet
    ? [...accessory.adjustedFromFailedSet]
    : (accessory.done || weights).map(() => false);
  const failed = accessory.failed
    ? [...accessory.failed]
    : (accessory.done || weights).map(() => false);
  const skipped = accessory.skipped
    ? [...accessory.skipped]
    : (accessory.done || weights).map(() => false);
  const failedWeights = accessory.failedWeights
    ? [...accessory.failedWeights]
    : (accessory.done || weights).map(() => null);

  weights[setIndex] = originalWeight;
  adjustedFromOriginal[setIndex] = false;
  adjustedFromFailedSet[setIndex] = false;
  failed[setIndex] = false;
  skipped[setIndex] = false;
  failedWeights[setIndex] = null;

  return {
    ...accessory,
    weights,
    ...(accessory.completedReps && { completedReps: accessory.completedReps.map((value, i) => i === setIndex ? null : value) }),
    adjustedFromOriginal,
    adjustedFromFailedSet,
    failed,
    skipped,
    failedWeights,
  };
}

export function markOpenAccessorySetFailed(accessory = {}, setIndex) {
  if (isAccessorySetFinalized(accessory, setIndex)) return accessory;

  const done = [...(accessory.done || [])];
  if (setIndex < 0 || setIndex >= done.length) return accessory;

  const defaults = done.map(() => false);
  const failed = accessory.failed ? [...accessory.failed] : [...defaults];
  const skipped = accessory.skipped ? [...accessory.skipped] : [...defaults];
  const failedWeights = accessory.failedWeights
    ? [...accessory.failedWeights]
    : done.map(() => null);
  const originalWeights = accessory.originalWeights
    ? [...accessory.originalWeights]
    : [...(accessory.weights || [])];
  const adjustedFromFailedSet = accessory.adjustedFromFailedSet
    ? [...accessory.adjustedFromFailedSet]
    : [...defaults];
  const adjustedWeights = accessory.adjustedWeights
    ? [...accessory.adjustedWeights]
    : [...(accessory.weights || [])];

  done[setIndex] = true;
  failed[setIndex] = true;
  skipped[setIndex] = true;
  failedWeights[setIndex] = Number(accessory.weights?.[setIndex]) || 0;
  adjustedFromFailedSet[setIndex] = false;
  adjustedWeights[setIndex] = accessory.weights?.[setIndex];

  return {
    ...accessory,
    done,
    failed,
    skipped,
    failedWeights,
    originalWeights,
    adjustedFromFailedSet,
    adjustedWeights,
  };
}

// Restart the session in place, keeping its schedule and equipment prescription.
export function lastOpenExtraSet(sets = []) {
  return sets.findLastIndex(set => set.extraWorkSet && !isWorkoutSetFinalized(set) && !set.failed);
}

export function updateExtraSets(workout, index, entry, maximum = Infinity) {
  const block = workout?.lifts?.[index];
  if (!block?.sets?.length || workout.type !== 'training' || workout.completed) return workout;
  const sets = [...block.sets];
  const removing = entry === null;
  const position = removing ? lastOpenExtraSet(sets) : sets.length;
  if (removing) {
    if (position < 0) return workout;
    sets.splice(position, 1);
  } else {
    const { weight, reps } = entry;
    if (!Number.isFinite(weight) || weight <= 0 || weight > maximum ||
        !Number.isSafeInteger(reps) || reps < 1) return workout;
    const max = workout.smartLoadMaxes?.[block.lift] || getSetTrainingMax(sets[0]);
    sets.push({
      labelKey: sets.some(set => set.labelKey === 'backoff' && set.weight === weight && set.reps === reps)
        ? 'backoff' : 'workSets',
      extraWorkSet: true, done: false, weight, originalWeight: weight, reps,
      ...(Number.isFinite(maximum) && { equipmentMaxWeight: maximum }),
      ...(max > 0 && { pct: weight / max, originalPct: weight / max }),
    });
  }
  const lifts = workout.lifts.map((item, i) => i === index ? { ...item, sets } : item);
  const next = { ...workout, lifts, sets: lifts[0].sets };
  // Keep the unreduced plan aligned so changing load cannot resurrect a removed set.
  const baseline = workout.smartReturnBaseline;
  if (baseline?.lifts?.[index]) {
    const original = [...baseline.lifts[index].sets];
    if (!removing) original.push(sets.at(-1));
    else if (original[position]?.extraWorkSet) original.splice(position, 1);
    const baseLifts = baseline.lifts.map((item, i) => i === index ? { ...item, sets: original } : item);
    next.smartReturnBaseline = { ...baseline, lifts: baseLifts, sets: baseLifts[0].sets };
  }
  return next;
}

export function restartWorkout(workout) {
  if (!workout || workout.completed || workout.type === 'rest') return workout;
  const clearItem = item => ({ ...item, done: false, skipped: false });
  const clearSet = ({ plannedReps, ...set }) => restoreOpenWorkoutSetWeight({
    ...clearItem(set),
    ...(plannedReps != null && { reps: plannedReps }),
    failed: false, failedAttempts: 0, failedWeight: null, adjustedWeight: null,
    adjustedFromFailedSet: false, adjustedFromOriginal: false, effort: null,
  });
  const clearBlock = block => ({
    ...block,
    ...(block.extraSets && { extraSets: [] }),
    ...(block.prepItems && { prepItems: block.prepItems.map(clearItem) }),
    ...(block.warmups && { warmups: block.warmups.filter(set => !set.extraWarmup).map(clearSet) }),
    ...(block.sets && { sets: block.sets.filter(set => !set.extraWorkSet).map(clearSet) }),
  });
  return {
    ...clearBlock(workout),
    ...(workout.smartReturnBaseline && { smartReturnBaseline: restartWorkout(workout.smartReturnBaseline) }),
    workoutEffort: null,
    ...(workout.lifts && { lifts: workout.lifts.map(clearBlock) }),
    ...(workout.cooldownItems && { cooldownItems: workout.cooldownItems.map(clearItem) }),
    ...(workout.accessories && { accessories: workout.accessories.map(acc => {
      const weights = acc.weights?.map((weight, i) => acc.originalWeights?.[i] ?? weight);
      const reset = { ...acc };
      for (const key of ['done', 'failed', 'skipped', 'adjustedFromOriginal', 'adjustedFromFailedSet']) {
        if (acc[key]) reset[key] = acc[key].map(() => false);
      }
      for (const key of ['failedWeights', 'completedReps']) {
        if (acc[key]) reset[key] = acc[key].map(() => null);
      }
      if (weights) reset.weights = weights;
      if (acc.adjustedWeights) reset.adjustedWeights = weights || [];
      return reset;
    }) }),
  };
}
