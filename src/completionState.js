import { checklistDose } from './workoutSetup';

export function getWorkoutAdjustmentDirections(workout = {}) {
  let lowered = false;
  let raised = false;

  function compare(actual, planned) {
    if (actual == null || planned == null) return;
    lowered ||= Number(actual) < Number(planned);
    raised ||= Number(actual) > Number(planned);
  }

  const blocks = workout.lifts || [];
  const items = key => {
    const nested = blocks.flatMap(block => block?.[key] || []);
    return nested.length ? nested : workout[key] || [];
  };
  for (const set of [...items('sets'), ...items('warmups')]) {
    if (set?.extraWarmup || !set?.done || set.failed || set.skipped || set.weightLimitUnavailable) continue;
    // Use the effective plan after equipment limits, never the uncapped prescription.
    compare(set.weight, set.effortBaselineWeight ?? set.originalWeight);
    compare(set.reps, set.plannedReps);
  }

  for (const item of [...items('prepItems'), ...(workout.cooldownItems || [])]) {
    if (!item?.done || item.skipped || !item.originalDose) continue;
    const dose = checklistDose(item);
    compare(dose.sets, item.originalDose.sets);
    compare(dose.reps, item.originalDose.reps);
    compare(dose.durationSeconds, item.originalDose.durationSeconds);
  }

  for (const accessory of workout.accessories || []) {
    const original = accessory.originalDose;
    const done = accessory.done || [];
    done.forEach((logged, index) => {
      if (!logged || accessory.failed?.[index] || accessory.skipped?.[index]) return;
      compare(accessory.weights?.[index], accessory.originalWeights?.[index]);
      const planned = accessory.plannedRepsBySet?.[index] ?? accessory.reps;
      compare(accessory.completedReps?.[index] ?? planned, original?.reps ?? planned);
      compare(accessory.durationSecondsBySet?.[index] ?? accessory.durationSeconds, original?.durationSeconds);
    });
    // Count a changed set total only after the group has been logged.
    if (done.length && done.every(Boolean)) compare(done.length, original?.sets);
  }

  return { lowered, raised };
}

export function mergeAccessoryPrsFromWorkout(currentAccessoryPRs = {}, workout = {}) {
  let nextAccessoryPRs = currentAccessoryPRs;

  (Array.isArray(workout?.accessories) ? workout.accessories : []).forEach(accessory => {
    const name = accessory?.key || accessory?.name;
    const bestWeight = Math.max(
      0,
      ...(Array.isArray(accessory?.weights) ? accessory.weights : [])
        .map((weight, index) => (accessory.failed?.[index] || accessory.skipped?.[index] ||
          (Array.isArray(accessory.done) && !accessory.done[index])) ? 0 : Number(weight) || 0)
    );

    if (!name || bestWeight <= (Number(nextAccessoryPRs?.[name]) || 0)) return;

    if (nextAccessoryPRs === currentAccessoryPRs) {
      nextAccessoryPRs = { ...currentAccessoryPRs };
    }
    nextAccessoryPRs[name] = bestWeight;
  });

  return nextAccessoryPRs;
}

export function matchesCompletedSmartGeneration(marker, state) {
  return Boolean(
    marker &&
    marker.history === state?.history &&
    marker.prs === state?.prs &&
    marker.oneRMs === state?.oneRMs &&
    marker.accessoryPRs === state?.accessoryPRs &&
    Number(marker.currentIndex) === Number(state?.currentIndex) &&
    Number(marker.currentCycle) === Number(state?.currentCycle)
  );
}
