import { openExtraWarmups, positionExtraWarmups } from './extraWarmups';
import { rebaseReducedLoads } from './smartReturnTraining';
import { normalizeWeightRounding } from './weightRounding';
import { generateWarmups } from './warmupAndPrepGeneration';
import { isTopSetLabel } from './workoutHistoryStats';
import { setHasUserState } from './workoutStateMerge';
import { completeWorkoutVolumeGrid, WORKOUT_GRID_COLUMNS } from './workoutGridPolicy';

const MAX_COMPENSATED_REPS = 12;

export function estimateCompensatedReps(source, target) {
  return Math.round(30 * (Number(source.weight) * (1 + Number(source.reps) / 30) / target - 1));
}

const KEYS = ['Squat', 'Bench', 'Deadlift', 'benchCapacity'];
export const EMPTY_WEIGHT_LIMITS = { Squat: null, Bench: null, Deadlift: null, benchCapacity: null };

export function isValidWeightLimits(value) {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value) &&
    Object.keys(value).every(key => KEYS.includes(key)) && KEYS.every(key =>
      value[key] == null || (typeof value[key] === 'number' && Number.isFinite(value[key]) && value[key] >= 20)));
}

export function normalizeWeightLimits(value) {
  return isValidWeightLimits(value) ? { ...EMPTY_WEIGHT_LIMITS, ...value } : { ...EMPTY_WEIGHT_LIMITS };
}

export function latestLimitBodyWeight(bodyWeights = []) {
  return [...bodyWeights].reverse().find(entry => Number(entry?.bodyWeight) > 0)?.bodyWeight ?? null;
}

export function getLiftWeightLimit(lift, limits, bodyWeight) {
  const settings = normalizeWeightLimits(limits);
  let maximum = settings[lift] ?? Infinity;
  if (lift === 'Bench' && settings.benchCapacity != null) {
    // Without body weight the remaining bench capacity cannot be established.
    maximum = Math.min(maximum, Number(bodyWeight) > 0 ? settings.benchCapacity - Number(bodyWeight) : 0);
  }
  return Math.max(0, maximum);
}

export function setWorkoutWeightLimitDisabled(workout, liftIndex, setIndex, disabled) {
  if (!workout) return workout;
  const updateSets = sets => (sets || []).map((set, index) => {
    if (index !== setIndex || finalized(set)) return set;
    if (disabled) {
      const source = set.weightLimitPrescription;
      if (!source || set.done || set.failed || set.skipped) return set;
      const rest = { ...set };
      delete rest.equipmentMaxWeight;
      delete rest.weightLimitUnavailable;
      delete rest.weightLimitWarmupWeight;
      delete rest.weightLimitPrescription;
      delete rest.weightLimitRepCapped;
      const pct = Number.isFinite(Number(source.pct)) ? Number(source.pct) : Number(set.pct) || 0;
      return { ...rest, ...source, weight: Number(source.weight), reps: Number(source.reps), pct,
        originalWeight: Number(source.weight), originalPct: pct, weightLimitDisabled: true };
    }
    if (!set.weightLimitDisabled) return set;
    const { weightLimitDisabled: _disabled, ...rest } = set;
    return rest;
  });

  if (Number.isInteger(liftIndex) && workout.lifts?.[liftIndex]) {
    const lifts = workout.lifts.map((block, index) => index === liftIndex
      ? { ...block, sets: updateSets(block.sets) }
      : block);
    return { ...workout, lifts, ...(liftIndex === 0 && { sets: lifts[0].sets }) };
  }
  return { ...workout, sets: updateSets(workout.sets) };
}

const finalized = set => set.done || set.failed || set.skipped;

export function applyWorkoutWeightLimits(workout, limits, bodyWeight, rounding, activeLifts = null) {
  if (!workout || workout.completed || workout.type !== 'training') return workout;
  if (workout.liftReductions && workout.smartReturnBaseline?.lifts?.length) {
    // Limit the unreduced plan exactly once. Applying the rep conversion to
    // an already reduced weight makes the result depend on edit order.
    let baseline = workout.smartReturnBaseline;
    let missingPrescription = false;
    workout.lifts.forEach((block, index) => {
      block.sets.forEach((set, i) => {
        const original = baseline.lifts[index]?.sets[i];
        if (!original || finalized(set)) return;
        if (original.weightLimitPrescription && !set.weightLimitPrescription) missingPrescription = true;
        if (Boolean(set.weightLimitDisabled) !== Boolean(original.weightLimitDisabled)) {
          baseline = setWorkoutWeightLimitDisabled(baseline, index, i, Boolean(set.weightLimitDisabled));
        }
      });
    });
    const limited = applyWorkoutWeightLimits(baseline, limits, bodyWeight, rounding, workout.lifts);
    return !missingPrescription && limited === workout.smartReturnBaseline ? workout : rebaseReducedLoads(workout, limited);
  }
  const step = normalizeWeightRounding(rounding || workout.weightRounding).training;
  let changed = false;
  const blocks = workout.lifts?.length ? workout.lifts : [workout];
  const lifts = blocks.map((block, blockIndex) => {
    const lift = block.lift || workout.lift;
    const maximum = getLiftWeightLimit(lift, limits, bodyWeight);
    const trainingMax = block.originalBlock ? 0 : Number(workout.smartLoadMaxes?.[lift]) || 0;
    const cappedWeight = Math.floor(maximum / step) * step;
    let blockChanged = false;
    const applyLimit = (set, index, minimumReps = 0, topLimit = null) => {
      const active = activeLifts?.[blockIndex]?.sets?.[index];
      if (active && finalized(active)) return set;
      if (finalized(set) || set.weightLimitDisabled) return set;
      const unavailable = maximum < 20;
      const metadata = Number.isFinite(maximum) ? maximum : undefined;
      const source = set.weightLimitPrescription || {
        weight: set.originalWeight ?? set.weight, reps: set.plannedReps ?? set.reps, pct: set.originalPct ?? set.pct,
        ...(set.precisePct != null && { precisePct: set.precisePct }),
      };
      // Separate capped work sets by one loadable step, unless only the bar fits.
      // Keep the equipment limit itself unchanged for manual edits and restoration.
      const separate = topLimit?.weightLimitPrescription && !topLimit.weightLimitUnavailable &&
        !setHasUserState(set) && !set.manualWeight;
      const ceiling = separate
        ? Math.min(cappedWeight, Math.max(20, Math.floor(topLimit.weight / step) * step - step))
        : cappedWeight;
      const allowed = separate ? ceiling : maximum;
      const matchTop = minimumReps > Number(source.reps) && !setHasUserState(set);
      if (!matchTop && Number(set.weight) <= allowed && !set.weightLimitUnavailable &&
          (!set.weightLimitPrescription || setHasUserState(set))) {
        if (set.equipmentMaxWeight === metadata) return set;
        blockChanged = true;
        return { ...set, equipmentMaxWeight: metadata };
      }
      // Store the original prescription, not a repeatedly rounded conversion.
      if (!unavailable && !matchTop && Number(source.weight) <= allowed && set.weightLimitPrescription) {
        const { weightLimitPrescription, weightLimitUnavailable, weightLimitRepCapped, ...rest } = set;
        blockChanged = true;
        return { ...rest, ...source, originalWeight: source.weight, originalPct: source.pct, equipmentMaxWeight: metadata };
      }
      const equivalent = matchTop ? Number(source.weight) * (30 + Number(source.reps)) / (30 + minimumReps) : Number(source.weight);
      const target = unavailable ? 0 : Math.min(ceiling, matchTop ? Math.max(20, Math.round(equivalent / step) * step) : equivalent);
      // Same Epley load/repetition relationship used for prescription changes.
      // This approximates effort, not heavy-load specificity.
      const equivalentReps = matchTop && !unavailable && equivalent <= ceiling ? minimumReps
        : target > 0 ? Math.max(minimumReps, Number(source.reps), estimateCompensatedReps(source, target)) : Number(source.reps);
      // Limit additional repetitions only. Never shorten the original prescription.
      const reps = Math.min(equivalentReps, Math.max(MAX_COMPENSATED_REPS, Number(source.reps)));
      const repCapped = reps < equivalentReps;
      const pct = target > 0 && trainingMax > 0 ? target / trainingMax
        : target > 0 && source.weight > 0 ? Number(source.pct || 0) * target / source.weight : 0;
      if (set.weight === target && set.reps === reps && set.equipmentMaxWeight === metadata &&
          Boolean(set.weightLimitRepCapped) === repCapped && Boolean(set.weightLimitUnavailable) === unavailable) return set;
      blockChanged = true;
      return { ...set, weight: target, reps, pct, originalWeight: target, originalPct: pct,
        ...(source.precisePct != null && { precisePct: pct }),
        equipmentMaxWeight: metadata, weightLimitUnavailable: unavailable, weightLimitRepCapped: repCapped,
        weightLimitPrescription: source };
    };
    const originalSets = block.sets || [];
    const topIndex = originalSets.findIndex(set => isTopSetLabel(set.labelKey));
    const top = topIndex >= 0 ? applyLimit(originalSets[topIndex], topIndex) : null;
    const topTargetReps = top?.plannedReps ?? top?.reps;
    const minimumBackoffReps = top?.weightLimitPrescription && !top.weightLimitUnavailable &&
      topTargetReps > top.weightLimitPrescription.reps ? topTargetReps : 0;
    let sets = originalSets.map((set, index) => index === topIndex ? top :
      index > topIndex && set.labelKey === 'backoff'
        ? applyLimit(set, index, minimumBackoffReps, top)
        : applyLimit(set, index));
    const firstWork = sets.find(set => isTopSetLabel(set.labelKey)) || sets[0];
    const previousWarmups = block.warmups || [];
    let warmups = previousWarmups;
    if (maximum < 20) {
      warmups = previousWarmups.filter(set => !set.extraWarmup || finalized(set)).map(set => finalized(set) || set.weightLimitUnavailable ? set : {
        ...set, weight: 0, originalWeight: 0, weightLimitWarmupWeight: set.weight, weightLimitUnavailable: true,
      });
    } else if (!block.originalBlock && (firstWork?.weightLimitPrescription || firstWork?.weightLimitDisabled || originalSets.some(set => set.weightLimitPrescription) || previousWarmups.some(set => set.weightLimitUnavailable)) &&
        !sets.some(finalized)) {
      // Use the effective load and rep count, even if the cap was applied
      // earlier and this workout is now being restored from storage.
      const recorded = previousWarmups.filter(finalized);
      const last = recorded.at(-1);
      const lastRecordedWeight = Number(last?.originalWeight ?? last?.weight) || 0;
      const open = generateWarmups(sets).filter(set => set.weight > lastRecordedWeight);
      warmups = [...recorded, ...open.map(set => previousWarmups.find(previous =>
        !previous.extraWarmup && !finalized(previous) && !previous.weightLimitUnavailable &&
        (previous.originalWeight ?? previous.weight) === set.weight && previous.weight <= maximum && (previous.plannedReps ?? previous.reps) === set.reps
      ) || set)];

      if (!activeLifts && !recorded.some(set => set.extraWarmup) && !block.smartPrescription?.fixedBackoffCount && block.smartPrescription?.completeGrid && !sets.some(setHasUserState) &&
          (sets.length + warmups.length) % WORKOUT_GRID_COLUMNS !== 0) {
        sets = completeWorkoutVolumeGrid({ sets, warmups });
        blockChanged = true;
      }
      warmups = positionExtraWarmups([...warmups, ...openExtraWarmups(previousWarmups, sets, maximum)]);
    }
    if (warmups.length !== previousWarmups.length || warmups.some((set, index) => set !== previousWarmups[index])) {
      blockChanged = true;
    } else {
      warmups = previousWarmups;
    }
    if (!blockChanged) return block;
    changed = true;
    const gridItemCount = sets.length + warmups.length;
    return { ...block, sets, warmups, ...(block.smartPrescription && {
      smartPrescription: {
        ...block.smartPrescription, gridItemCount,
        completeGrid: gridItemCount % WORKOUT_GRID_COLUMNS === 0,
      },
    }) };
  });
  if (!changed) return workout;
  if (!workout.lifts?.length) return lifts[0];
  return { ...workout, lifts, sets: lifts[0].sets, warmups: lifts[0].warmups };
}

export function applyWeightLimitsToWorkouts(workouts, limits, bodyWeights, rounding) {
  const bodyWeight = latestLimitBodyWeight(bodyWeights);
  const next = workouts.map(workout => applyWorkoutWeightLimits(workout, limits, bodyWeight, rounding));
  return next.every((workout, index) => workout === workouts[index]) ? workouts : next;
}

// A set edit replaces one workout. Reuse results for the other immutable workouts
// until the limiter inputs change and the caller creates a fresh limiter.
export function createWorkoutWeightLimiter(limits, bodyWeights, rounding) {
  const bodyWeight = latestLimitBodyWeight(bodyWeights);
  const cache = new WeakMap();
  return workouts => {
    const next = workouts.map(workout => {
      if (!workout) return workout;
      if (!cache.has(workout)) {
        cache.set(workout, applyWorkoutWeightLimits(workout, limits, bodyWeight, rounding));
      }
      return cache.get(workout);
    });
    return next.every((workout, index) => workout === workouts[index]) ? workouts : next;
  };
}
