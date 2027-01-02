import { getAbsoluteWorkoutIndex, isCompletedHistoryEntry } from './workoutHistoryStats';
import { isSquatBeltAlternativeLiftBlock, isDeadliftAlternativeLiftBlock, isBenchMachineAlternativeLiftBlock, isBenchHomeAlternativeLiftBlock, normalizeBenchPressVariant } from './programProfiles';

export function isExerciseGuideAvailableForLiftBlock(liftBlock, benchPressVariant = 'standard') {
  if (liftBlock?.plannedLift) return false;
  if (!liftBlock || !['Squat', 'Bench', 'Deadlift'].includes(liftBlock.lift)) return false;
  if (isSquatBeltAlternativeLiftBlock(liftBlock)) return false;
  if (isDeadliftAlternativeLiftBlock(liftBlock)) return false;
  if (isBenchMachineAlternativeLiftBlock(liftBlock)) return false;

  if (liftBlock.lift === 'Bench') {
    return normalizeBenchPressVariant(liftBlock.benchPressVariant || benchPressVariant) === 'standard';
  }

  return true;
}

function variantKey(block, benchVariant) {
  if (block.plannedLift) return block.exerciseId || null;
  if (block.lift === 'Bench') {
    const variant = normalizeBenchPressVariant(block.benchPressVariant || benchVariant);
    if (variant !== 'standard') return variant;
    if (isBenchHomeAlternativeLiftBlock(block)) return null;
    return isBenchMachineAlternativeLiftBlock(block) ? 'machineAlternative' : 'standard';
  }
  if (block.lift === 'Squat') {
    if (block.squatVariant && block.squatVariant !== 'standard') return block.squatVariant;
    return isSquatBeltAlternativeLiftBlock(block) ? null : 'standard';
  }
  if (block.deadliftVariant && block.deadliftVariant !== 'standard') return block.deadliftVariant;
  return isDeadliftAlternativeLiftBlock(block) ? null : 'standard';
}

export function previousLiftSessions(history, target, benchVariant, cycle, workoutNumber) {
  const key = variantKey(target, benchVariant);
  if (!key) return [];
  const before = getAbsoluteWorkoutIndex({ cycle, workoutNumber });
  return collectSessions(history, target.lift, (block, variant) => variantKey(block, variant) === key, before).slice(0, 5);
}

export function guideSessions(history, lift, before = Infinity) {
  return collectSessions(history, lift, isExerciseGuideAvailableForLiftBlock, before);
}

function collectSessions(history, lift, matches, before = Infinity) {
  const sessions = new Map();
  for (const entry of history) {
    if (entry?.lift !== lift || !isCompletedHistoryEntry(entry) || entry.manualMax ||
        entry.seedMax || entry.completionOnly || entry.restDay) continue;
    const snapshot = entry.workoutSnapshot || entry;
    if (snapshot.completed === false) continue;
    const block = snapshot.lifts?.find(item => item.lift === lift) ||
      (!snapshot.lifts?.length && snapshot.lift === lift ? snapshot : null);
    if (!block || getAbsoluteWorkoutIndex(entry) >= before ||
        !matches(block, snapshot.benchPressVariant || entry.benchPressVariant)) continue;
    const groups = [];
    for (const set of block.sets || []) {
      if (!set?.done || set.failed || set.skipped || set.isWarmup || set.warmup ||
          !(set.weight > 0 && set.reps > 0)) continue;
      const previous = groups.at(-1);
      if (previous?.weight === set.weight && previous.reps === set.reps) previous.count++;
      else groups.push({ weight: set.weight, reps: set.reps, count: 1 });
    }
    const index = getAbsoluteWorkoutIndex(entry);
    if (groups.length) sessions.set(index, { entry, groups, index });
  }
  return [...sessions.values()].sort((a, b) => b.index - a.index);
}

export function bestGuideSets(sessions) {
  const best = new Map();
  // Replay oldest first. A tie updates the displayed session, not the original gain.
  for (const { entry, groups } of [...sessions].reverse()) {
    for (const group of groups) {
      const reps = Number(group.reps);
      const weight = Number(group.weight);
      if (!Number.isInteger(reps) || reps < 1 || !Number.isFinite(weight)) continue;
      const prior = best.get(reps);
      if (!prior || weight > prior.weight) best.set(reps, { reps, weight, entry, benchmark: prior?.weight });
      else if (weight === prior.weight) prior.entry = entry;
    }
  }
  return [...best.values()].sort((a, b) => a.reps - b.reps);
}

export function repOpportunity(block, index, best) {
  const next = block?.sets?.[index];
  if (!next || next.done) return null;
  return repImprovement(block, index, best);
}

export function repImprovement(block, index, best) {
  const next = block?.sets?.[index];
  if (!next || next.failed || next.skipped || next.warmup || next.isWarmup || next.weightLimitUnavailable) return null;
  const reps = Number(next.reps);
  const weight = Number(next.weight);
  const previous = best.find(item => item.reps === reps);
  if (!previous || !Number.isFinite(weight)) return null;
  let benchmark = previous.weight;
  for (const [i, set] of block.sets.entries()) {
    if (i !== index && set?.done && !set.failed && !set.skipped && !set.warmup && !set.isWarmup &&
        Number(set.reps) === reps && Number(set.weight) > benchmark) benchmark = Number(set.weight);
  }
  return weight > benchmark ? { reps, weight, benchmark, index, lift: block.lift } : null;
}
