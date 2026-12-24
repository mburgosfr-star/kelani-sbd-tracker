import { openExtraWarmups, positionExtraWarmups } from './extraWarmups';
import { normalizeWeightRounding } from './weightRounding';
import { roundTrainingWeight } from './workoutUnits';
import { WORKOUT_GRID_COLUMNS, WORKOUT_VOLUME_MIN_SETS, completeWorkoutVolumeGrid } from './workoutGridPolicy';
import { generateWarmups } from './warmupAndPrepGeneration';
import { roundPercent } from './smartPrescriptionEngine';
import { isTopSetLabel } from './workoutHistoryStats';

export const SMART_RETURN_TRAINING = Object.freeze({
  suggestedAfterDays: 7,
  loadFactor: 0.9,
  accessoryLoadFactor: 0.8,
  minimumWorkSetsPerLift: WORKOUT_VOLUME_MIN_SETS,
  version: 5,
});

function roundedLoad(weight, factor, incrementKg = 0.5) {
  const numericWeight = Number(weight);
  return Number.isFinite(numericWeight) && numericWeight > 0
    ? Math.max(2.5, roundTrainingWeight(numericWeight * factor, 'nearest', incrementKg))
    : weight;
}

function trainingMaxForBlock(block) {
  const reference = (block.sets || []).find(set =>
    Number(set.weight) > 0 && Number((set.weightLimitPrescription ? set.pct : set.precisePct) || set.pct) > 0
  );
  return reference
    ? Number(reference.weight) / Number((reference.weightLimitPrescription ? reference.pct : reference.precisePct) || reference.pct)
    : 0;
}

function localDayNumber(value) {
  if (!value) return null;
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return null;
  return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
}

function completedDayNumber(entry) {
  const isoDate = entry?.workoutSnapshot?.completedAt || entry?.completedAt;
  if (isoDate) return localDayNumber(isoDate);

  // Older records contain only the Dutch display date, not an ISO timestamp.
  const match = /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/.exec(entry?.date || '');
  if (!match) return null;
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  const parsed = new Date(year, month - 1, day);
  return parsed.getFullYear() === year && parsed.getMonth() === month - 1 && parsed.getDate() === day
    ? localDayNumber(parsed)
    : null;
}

export function getDaysSinceLastCompletedWorkout(history = [], today = new Date()) {
  const todayDay = localDayNumber(today);
  if (todayDay === null) return null;

  const days = (history || [])
    .filter(entry =>
      !entry?.manualMax && !entry?.seedMax &&
      !entry?.restDay && entry?.workoutSnapshot?.type !== 'rest' &&
      entry?.workoutSnapshot?.completed
    )
    .map(completedDayNumber)
    .filter(day => day !== null && day <= todayDay);
  if (!days.length) return null;
  return todayDay - Math.max(...days);
}

export function canChooseSmartReturnTraining(workout) {
  return workout?.type === 'training' &&
    !workout.completed &&
    !workout.smartReturnTraining &&
    (workout.lifts || []).length > 0 &&
    (workout.lifts || []).every(block => (block.sets || []).length > 0);
}

export function buildSmartReturnTraining(workout) {
  if (!canChooseSmartReturnTraining(workout)) return workout;
  const incrementKg = normalizeWeightRounding(workout.weightRounding).training;

  // An older saved return choice may still contain a two-set baseline.
  // Upgrade its untouched regular plan too, so restoring it cannot bring
  // back the retired volume range. Loads and recorded state are unchanged.
  const baselineLifts = workout.lifts.map(block => {
    const sets = block.smartPrescription?.fixedBackoffCount ? block.sets : completeWorkoutVolumeGrid(block);
    const gridItemCount = (block.warmups || []).length + sets.length;
    return {
      ...block,
      sets,
      ...(block.smartPrescription ? { smartPrescription: {
        ...block.smartPrescription,
        completeGrid: gridItemCount % WORKOUT_GRID_COLUMNS === 0,
        gridItemCount,
      } } : {}),
    };
  });
  const baseline = {
    ...workout,
    lifts: baselineLifts,
    sets: baselineLifts[0].sets,
    warmups: baselineLifts[0].warmups || [],
  };

  const lifts = baseline.lifts.map(block => {
    const trainingMax = trainingMaxForBlock(block);
    let topWeight = null;
    let sets = block.sets.map(set => {
      let weight = roundedLoad(set.weight, SMART_RETURN_TRAINING.loadFactor, incrementKg);
      if (isTopSetLabel(set.labelKey)) {
        topWeight = Number(weight);
      } else if (set.labelKey === 'backoff' && topWeight > 2.5 && Number(weight) >= topWeight) {
        weight = topWeight - 2.5;
      }
      const exactPct = trainingMax > 0 ? Number(weight) / trainingMax : 0;
      const pct = exactPct > 0 ? roundPercent(exactPct) : null;
      return {
        ...set,
        weight,
        originalWeight: weight,
        ...(pct !== null ? {
          pct,
          originalPct: pct,
          ...(Number(set.prescribedPct) > 0 ? { prescribedPct: pct } : {}),
          ...(Number(set.precisePct) > 0 ? { precisePct: exactPct } : {}),
        } : {}),
      };
    });
    const warmups = generateWarmups(sets, block.lift);
    if (!block.smartPrescription?.fixedBackoffCount) sets = completeWorkoutVolumeGrid({ sets, warmups });
    return {
      ...block,
      sets,
      warmups,
      smartPrescription: {
        ...(block.smartPrescription || {}),
        completeGrid: (warmups.length + sets.length) % WORKOUT_GRID_COLUMNS === 0,
        gridItemCount: warmups.length + sets.length,
      },
    };
  });

  return {
    ...workout,
    smartReturnTraining: true,
    smartReturnTrainingVersion: SMART_RETURN_TRAINING.version,
    smartDayType: 'deload',
    smartReturnBaseline: baseline,
    lifts,
    sets: lifts[0].sets,
    warmups: lifts[0].warmups,
    accessories: (workout.accessories || []).map(accessory => {
      if (accessory.bodyweight) return accessory;
      const weights = (accessory.weights || []).map(weight =>
        roundedLoad(weight, SMART_RETURN_TRAINING.accessoryLoadFactor, incrementKg)
      );
      return { ...accessory, weights, originalWeights: [...weights] };
    }),
  };
}

export function restoreSmartReturnTraining(workout) {
  return workout?.smartReturnTraining && workout.smartReturnBaseline
    ? workout.smartReturnBaseline
    : workout;
}

export const LOAD_REDUCTIONS = [0, 10, 20, 30];

export function normalizeLiftReductions(value) {
  return Object.fromEntries(['Squat', 'Bench', 'Deadlift'].map(lift =>
    [lift, LOAD_REDUCTIONS.includes(value?.[lift]) ? value[lift] : 0]));
}

export function buildReducedWorkout(workout, choices, ongoing = false) {
  if (workout?.completed) return workout;
  const baseline = restoreSmartReturnTraining(workout);
  if (!canChooseSmartReturnTraining(baseline)) return workout;
  const reductions = normalizeLiftReductions(choices);
  const increment = normalizeWeightRounding(baseline.weightRounding).training;
  const lifts = baseline.lifts.map(block => {
    const reduction = reductions[block.lift];
    if (!reduction) return block;
    const max = block.originalBlock ? 0 : baseline.smartLoadMaxes?.[block.lift] || trainingMaxForBlock(block);
    const sets = block.sets.map(set => {
      if (set.weightLimitUnavailable || !(set.weight > 0)) return set;
      // Start from the equipment-adjusted plan, including its rep target.
      const weight = Math.min(set.weight, roundedLoad(set.weight, 1 - reduction / 100, increment));
      const exact = max > 0 ? weight / max : 0;
      const pct = exact || set.pct;
      const adjusted = { ...set, weight, originalWeight: weight, pct, originalPct: pct,
        returnOriginalWeight: set.weight };
      // Keep the uncapped prescription for per-set toggles and rep explanations.
      if (exact) adjusted.precisePct = exact;
      if (set.prescribedPct) adjusted.prescribedPct = pct;
      return adjusted;
    });
    const warmups = block.originalBlock || sets.some(set => set.weightLimitUnavailable) ? block.warmups : generateWarmups(sets, block.lift);
    return { ...block, sets, warmups };
  });
  if (lifts.every((block, i) => block === baseline.lifts[i])) return baseline;
  return { ...baseline, smartReturnTraining: true, smartReturnTrainingVersion: SMART_RETURN_TRAINING.version,
    smartReturnBaseline: baseline, liftReductions: reductions, ongoingReduction: ongoing,
    lifts, sets: lifts[0].sets, warmups: lifts[0].warmups };
}

const recorded = set => set.done || set.failed || set.skipped;

export function hasOpenLoad(block) {
  return block.sets?.some(set => !recorded(set) && !set.weightLimitUnavailable);
}

export function adjustRemainingLoads(workout, choices, ongoing = false) {
  if (workout?.type !== 'training' || workout.completed || !workout.lifts?.some(hasOpenLoad)) return workout;
  const started = workout.lifts.some(block =>
    block.warmups?.some(set => recorded(set) || set.extraWarmup) || block.sets.some(recorded) || block.prepItems?.some(item => item.done)
  ) || workout.prepItems?.some(item => item.done);
  const baseline = restoreSmartReturnTraining(workout);
  const reductions = normalizeLiftReductions({ ...workout.liftReductions, ...choices });
  const plan = buildReducedWorkout(baseline, reductions, ongoing);
  if (!started) return plan;

  const lifts = workout.lifts.map((block, index) => {
    if (!hasOpenLoad(block) || reductions[block.lift] === (workout.liftReductions?.[block.lift] || 0)) return block;
    const target = plan.lifts[index];
    const sets = block.sets.map((set, i) => {
      if (recorded(set) || set.weightLimitUnavailable) return set;
      const next = target.sets[i];
      if (!next) return set;
      if (!reductions[block.lift] && set.effortBaselineReduction === 0) return next;
      return { ...next, effortBaselineWeight: set.effortBaselineWeight ?? set.originalWeight ?? set.weight,
        effortBaselineReduction: set.effortBaselineReduction ?? workout.liftReductions?.[block.lift] ?? 0 };
    });
    const previous = block.warmups || [];
    const logged = previous.filter(recorded);
    // Never reintroduce a warm-up once the work sets have started.
    const warmups = block.sets.some(recorded) || (previous.length && logged.length === previous.length)
      ? previous
      : positionExtraWarmups([...logged, ...(target.warmups || []).filter(set => !set.extraWarmup && !recorded(set) &&
          set.weight > (logged.at(-1)?.weight || 0)), ...openExtraWarmups(previous, sets)]);
    return { ...block, sets, warmups };
  });
  if (!lifts.some(block => reductions[block.lift] ||
      block.sets.some(set => recorded(set) && set.returnOriginalWeight > set.originalWeight))) {
    // Undoing a reduction before performing it must not mark the day as reduced.
    const { smartReturnTraining, smartReturnTrainingVersion, smartReturnBaseline,
      liftReductions, ongoingReduction, ...regular } = workout;
    return { ...regular, lifts, sets: lifts[0].sets, warmups: lifts[0].warmups };
  }
  return { ...workout, smartReturnTraining: true, smartReturnTrainingVersion: SMART_RETURN_TRAINING.version,
    smartReturnBaseline: baseline, liftReductions: reductions, ongoingReduction: ongoing,
    lifts, sets: lifts[0].sets, warmups: lifts[0].warmups };
}


// Rebuild only the open work that depends on a changed equipment prescription.
// An equipment change is neutral for effort, a mid-session reduction is not.
export function rebaseReducedLoads(workout, baseline) {
  const plan = buildReducedWorkout(baseline, workout.liftReductions, workout.ongoingReduction);
  const step = normalizeWeightRounding(baseline.weightRounding).training;
  const lifts = workout.lifts.map((block, index) => {
    const source = baseline.lifts[index];
    const previous = workout.smartReturnBaseline.lifts[index];
    if (!source || source.lift !== block.lift) return block;
    if (source === previous) {
      // Older reduced workouts only kept the equipment prescription on the baseline.
      let changed = false;
      const sets = block.sets.map((set, i) => {
        const prescription = source.sets[i]?.weightLimitPrescription;
        if (recorded(set) || set.weightLimitPrescription || !prescription) return set;
        changed = true;
        return { ...set, weightLimitPrescription: prescription };
      });
      return changed ? { ...block, sets } : block;
    }
    const target = plan.lifts[index];
    const sets = target.sets.map((next, i) => {
      const current = block.sets[i];
      if (!current) return next;
      if (recorded(current) || source.sets[i] === previous.sets[i]) return current;
      if (current.effortBaselineWeight == null) return next;
      const reduction = current.effortBaselineReduction ?? 0;
      const weight = source.sets[i].weight;
      return { ...next, effortBaselineReduction: reduction,
        effortBaselineWeight: reduction ? roundedLoad(weight, 1 - reduction / 100, step) : weight };
    });
    const logged = (block.warmups || []).filter(recorded);
    const warmups = block.sets.some(recorded) || (logged.length && logged.length === block.warmups.length)
      ? block.warmups : positionExtraWarmups([...logged, ...(target.warmups || []).filter(set => !set.extraWarmup && !recorded(set) &&
          (set.weightLimitUnavailable || set.weight > (logged.at(-1)?.weight || 0))),
          ...openExtraWarmups(block.warmups || [], sets)]);
    return { ...block, sets, warmups };
  });
  return { ...workout, smartReturnBaseline: baseline, lifts, sets: lifts[0].sets, warmups: lifts[0].warmups };
}
