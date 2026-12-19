import { checklistDose, checklistItem, getWorkoutPreparation } from './workoutSetup';

// Restore the first dose for this session, never a later edit or a catalog default.
export function withOriginalPreparation(workout, items, previousSetup) {
  const previous = new Map((workout.prepItems || []).map(item => [item.labelKey, item]));
  const targets = previousSetup
    ? getWorkoutPreparation(previousSetup, workout.lifts.map(block => block.lift)) : [];
  return items.map(item => {
    const saved = previous.get(item.labelKey);
    if (!saved || saved.done) return item;
    const before = targets.find(entry => entry.labelKey === item.labelKey);
    const originalDose = saved.originalDose ?? checklistDose(before ?? saved);
    if (!originalDose || (item.prescription === saved.prescription && !saved.originalDose)) return item;
    const target = checklistItem(originalDose).prescription;
    return item.prescription === target ? item : { ...item, originalDose };
  });
}

// A checklist circle logs the entire movement. Accessory circles log individual sets.
function checklist(previous = [], next = []) {
  const logged = previous.filter(item => item.done || item.skipped);
  const keys = new Set(logged.map(item => item.labelKey));
  return [...logged, ...next.filter(item => !keys.has(item.labelKey))];
}

function mergeAccessory(old, next, active) {
  const logged = old.done.map((done, i) => done || old.failed?.[i] || old.skipped?.[i]);
  const count = logged.filter(Boolean).length;
  if (count === logged.length && count) return old;
  if (!next && !count) return null;
  const length = Math.max(count, next?.done.length || 0);
  // When the requested total shrinks, discard open slots from the end first.
  const indices = Array.from({ length: Math.max(length, logged.length) }, (_, i) => i);
  for (let i = indices.length - 1; indices.length > length; i--) {
    if (!logged[i]) indices.splice(i, 1);
  }
  const result = { ...old, ...next };
  if (active && next) {
    const original = old.originalDose ?? {
      sets: old.done.length,
      ...(old.durationSeconds ? { durationSeconds: old.durationSeconds } : { reps: old.reps }),
    };
    if (original.sets === next.done.length && original.reps === next.reps &&
        original.durationSeconds === next.durationSeconds) delete result.originalDose;
    else result.originalDose = original;
  }
  for (const key of ['weights', 'originalWeights', 'adjustedWeights', 'done', 'failed',
    'skipped', 'failedWeights', 'completedReps', 'adjustedFromFailedSet', 'adjustedFromOriginal']) {
    if (!old[key] && !next?.[key]) continue;
    result[key] = indices.map((i, j) => old[key]?.[i] ?? next?.[key]?.[j] ??
      (key === 'adjustedWeights' ? next.weights[j] : ['failedWeights', 'completedReps'].includes(key) ? null : false));
  }
  // The target on a logged set is also the reference used to evaluate effort.
  for (const [field, targets] of [['reps', 'plannedRepsBySet'], ['durationSeconds', 'durationSecondsBySet']]) {
    if (result[field] == null) continue;
    const values = indices.map(i => logged[i] ? old[targets]?.[i] ?? old[field] : result[field]);
    if (values.some(value => value !== result[field])) result[targets] = values;
    else delete result[targets];
  }
  return result;
}

export function updateOpenExercises(workout, generated, active = true) {
  const remaining = new Map(generated.accessories.map(item => [item.key, item]));
  const accessories = [];
  for (const old of workout.accessories || []) {
    const merged = mergeAccessory(old, remaining.get(old.key), active);
    if (merged) accessories.push(merged);
    remaining.delete(old.key);
  }
  accessories.push(...remaining.values());
  // Keep logged cards in place. Reorder the remaining cards by the saved
  // exercise keys, including partially logged cards with their original sets.
  const order = new Map(generated.accessories.map((item, index) => [item.key, index]));
  const movable = item => order.has(item.key) && item.done.some((done, i) =>
    !done && !item.skipped?.[i] && !item.failed?.[i]);
  const pending = accessories.filter(movable).sort((a, b) => order.get(a.key) - order.get(b.key));
  let cursor = 0;
  const cooldown = (generated.cooldownItems || []).map(item => {
    const old = workout.cooldownItems?.find(entry => entry.labelKey === item.labelKey);
    if (!active || !old || old.done) return item;
    const originalDose = old.originalDose ?? checklistDose(old);
    return checklistItem(originalDose).prescription === item.prescription ? item : { ...item, originalDose };
  });
  const exercises = {
    prepItems: checklist(workout.prepItems, generated.prepItems),
    accessories: accessories.map(item => movable(item) ? pending[cursor++] : item),
    cooldownItems: checklist(workout.cooldownItems, cooldown),
  };
  return { ...workout, ...exercises, ...(workout.smartReturnBaseline && {
    smartReturnBaseline: { ...workout.smartReturnBaseline, ...exercises },
  }) };
}
