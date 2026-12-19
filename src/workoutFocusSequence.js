import { generatePrepItems } from './warmupAndPrepGeneration';
import { normalizeWorkoutSetup } from './workoutSetup';

export function preparationOwners(workout, workoutSetup, preparationMode, preferredLift = null) {
  const lifts = (workout?.lifts || []).map(block => block.lift);
  const owners = new Map();
  const candidates = new Map();

  if (workoutSetup) {
    const setup = normalizeWorkoutSetup(workoutSetup);
    for (const lift of lifts) {
      for (const entry of setup.preparation.byLift[lift] || []) {
        if (!owners.has(entry.key)) owners.set(entry.key, lift);
        if (!candidates.has(entry.key)) candidates.set(entry.key, []);
        candidates.get(entry.key).push(lift);
      }
    }
  }

  // Older workout snapshots have no lift on their preparation items. Infer
  // ownership from the legacy per-lift lists, without changing saved data.
  for (const lift of lifts) {
    for (const item of generatePrepItems(lift, preparationMode)) {
      if (!owners.has(item.labelKey)) owners.set(item.labelKey, lift);
    }
  }

  return (workout?.prepItems || []).map(item => {
    const key = item?.labelKey || item?.key;
    const shared = candidates.get(key);
    if (workout.type === 'training' && !item.done && !item.skipped && shared?.length > 1) {
      if (shared.includes(preferredLift)) return preferredLift;
      const open = workout.lifts.find(block => shared.includes(block.lift) &&
        [...(block.warmups || []), ...(block.sets || [])].some(set => !set.done));
      if (open) return open.lift;
    }
    return lifts.includes(item?.lift) ? item.lift : owners.get(key) || lifts[0];
  });
}

// Shared preparation has one stored index, but each lift has its own display order.
export function preparationIndices(workout, setup, owners, lift) {
  const indices = owners.flatMap((owner, index) => owner === lift ? [index] : []);
  const entries = setup?.preparation?.byLift?.[lift];
  if (workout.type !== 'training' || !entries?.length || workout.completed) return indices;
  const rank = new Map(entries.map(({ key }, i) => [key, i]));
  const position = index => {
    const item = workout.prepItems[index];
    return rank.get(item.labelKey || item.key) ?? entries.length;
  };
  return indices.sort((a, b) => position(a) - position(b));
}

export function getActiveMultiLiftStep(workout, workoutSetup, preparationMode,
  prepOwners = preparationOwners(workout, workoutSetup, preparationMode), preferredLift = null) {
  const lifts = workout?.lifts || [];

  // Only change focus. Timer placements, history and preparation use the original indices.
  const preferred = workout.type === 'training' && preferredLift
    ? lifts.findIndex(block => block.lift === preferredLift) : -1;
  const order = lifts.map((_, index) => index);
  if (preferred > 0) order.unshift(...order.splice(preferred, 1));
  for (const liftIndex of order) {
    const liftBlock = lifts[liftIndex];
    const prepIndex = preparationIndices(workout, workoutSetup, prepOwners, liftBlock.lift)
      .find(index => !workout.prepItems[index].done && !workout.prepItems[index].skipped);
    // Preparation is a suggestion. Once training starts it must not reclaim focus.
    const suggestPrep = workout.type !== 'training' || (
      liftBlock.warmups?.length && !liftBlock.warmups.some(item => item.done) &&
      !liftBlock.sets?.some(item => item.done)
    );
    if (prepIndex !== undefined && suggestPrep) return { type: 'prep', liftIndex, index: prepIndex };

    const warmupIndex = (liftBlock.warmups || []).findIndex(item => !item.done);
    if (warmupIndex >= 0) return { type: 'warmup', liftIndex, index: warmupIndex };

    const setIndex = (liftBlock.sets || []).findIndex(item => !item.done);
    if (setIndex >= 0) return { type: 'set', liftIndex, index: setIndex };
  }

  return null;
}
