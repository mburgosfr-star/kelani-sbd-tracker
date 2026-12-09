export function isOptionalBackoff(workout, set) {
  return workout?.type === 'training' && workout.trainingApproach === 'powerbuilding' &&
    workout.smartIdealRoute?.stage !== 'taper' && set?.labelKey === 'backoff';
}

export function getWorkoutAdjustmentDirections(workout = {}) {
  let lowered = false;
  let raised = false;

  const compareWeight = (weight, originalWeight) => {
    if (weight == null || originalWeight == null) return;
    lowered ||= Number(weight) < Number(originalWeight);
    raised ||= Number(weight) > Number(originalWeight);
  };

  const liftSets = (workout.lifts || []).flatMap(block => block?.sets || []);
  const workSets = liftSets.length ? liftSets : workout.sets || [];
  for (const set of workSets) {
    if (!set || (!set.done && !set.failed && !set.skipped) || set.weightLimitUnavailable) continue;
    // originalWeight is the load offered to the lifter, after equipment limits.
    compareWeight(set.weight, set.originalWeight);
    lowered ||= set.plannedReps != null && Number(set.reps) < Number(set.plannedReps);
  }

  for (const accessory of workout.accessories || []) {
    accessory.done?.forEach((done, index) => {
      if (!done && !accessory.failed?.[index] && !accessory.skipped?.[index]) return;
      compareWeight(accessory.weights?.[index], accessory.originalWeights?.[index]);
      const completedReps = accessory.completedReps?.[index];
      lowered ||= completedReps != null && Number(completedReps) < Number(accessory.reps);
    });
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
