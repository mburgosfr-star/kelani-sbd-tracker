import React from 'react';
import { WorkoutShareButton } from './CompletionVolume';
import { LIFT_ORDER, getAbsoluteWorkoutIndex, getEntryCycle, getEntryWorkoutNumber, isCompletedHistoryEntry } from './workoutHistoryStats';
import { isSquatBeltAlternativeLiftBlock, isDeadliftAlternativeLiftBlock, isBenchMachineAlternativeLiftBlock, isBenchHomeAlternativeLiftBlock, normalizeBenchPressVariant } from './programProfiles';
import { formatWeightFromKg } from './workoutUnits';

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

export function guideSessions(history, lift) {
  return collectSessions(history, lift, isExerciseGuideAvailableForLiftBlock);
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

export function completeLiftTotal(values) {
  return LIFT_ORDER.every(lift => Number.isFinite(Number(values[lift])) && Number(values[lift]) > 0)
    ? LIFT_ORDER.reduce((sum, lift) => sum + Number(values[lift]), 0) : null;
}

export function recordsByReps(history) {
  const best = {};
  const rows = new Map();
  for (const lift of LIFT_ORDER) {
    best[lift] = bestGuideSets(guideSessions(history, lift));
    for (const { reps, weight } of best[lift]) {
      if (!rows.has(reps)) rows.set(reps, { reps });
      rows.get(reps)[lift] = weight;
    }
  }
  const all = [...rows.values()].sort((a, b) => a.reps - b.reps);
  for (const row of all) row.Total = completeLiftTotal(row);
  return { best, all };
}

export function RepTotals({ rows, t, unit }) {
  if (!rows.length) return <p>{t.repTotalEmpty}</p>;
  return <section className="lift-rep-bests">
    <p>{t.repTotalNote}</p>
    <dl>{rows.map(row => (
      <div key={row.reps}>
        <dt>{row.reps} × {formatWeightFromKg(row.Total, unit, { recorded: true })}</dt>
        <dd className="rep-sum">{LIFT_ORDER.map(lift => <span key={lift}>
          {t[lift.toLowerCase()]} {formatWeightFromKg(row[lift], unit, { recorded: true })}
        </span>)}</dd>
      </div>
    ))}</dl>
  </section>;
}

export default function LiftRepRecords({ best, t, weightUnit, onShare, sharing = false }) {
  if (!best.length) return <p>{t.guideNoSets}</p>;
  return <section className="lift-rep-bests">
    <h3>{t.guideRepBests}</h3>
    <dl>
      {best.map(({ reps, weight, entry, benchmark }) => (
        <div key={reps} className={onShare ? "shareable-record" : undefined}>
          <dt>{reps} × {formatWeightFromKg(weight, weightUnit)}</dt>
          <dd>
            <span>{t.cycle} {getEntryCycle(entry)} · {t.workout} {getEntryWorkoutNumber(entry)}</span>
            {onShare && <WorkoutShareButton disabled={sharing}
              label={[t.shareAction, t[entry.lift.toLowerCase()], reps + ' × ' + formatWeightFromKg(weight, weightUnit)].join(' · ')}
              onClick={() => onShare({ lift: entry.lift, reps, weight, benchmark })} />}
          </dd>
        </div>
      ))}
    </dl>
  </section>;
}
