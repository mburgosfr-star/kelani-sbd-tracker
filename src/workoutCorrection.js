import { localDateKey, parseWorkoutDateKey } from './workoutScheduleDates';
import { getSetPctForWeight } from './warmupAndPrepGeneration';
import { compareSyncWorkouts, groupSyncRows, sameValue, workoutSyncKey } from './profileSyncRecords';
import { fingerprintWorkout } from './profileSyncMerge';
import { LIFT_ORDER, isNewE1RM, epley, getHistoryMaxCandidates } from './workoutHistoryStats';

export const successfulWork = set => set?.done && !set.failed && !set.skipped &&
  !set.warmup && !set.isWarmup && set.weight > 0 && set.reps > 0;

export function correctedBlocks(workout) {
  return workout.lifts?.length ? workout.lifts : [workout];
}

function resultFor(block, previous) {
  const sets = block.sets.filter(successfulWork);
  const estimate = set => epley(set.weight, set.reps);
  const topSet = sets.reduce((a, b) => estimate(a) >= estimate(b) ? a : b);
  const oneRMToday = Math.max(...sets.map(s => Number(s.weight)));
  const e1RMToday = estimate(topSet);
  return { topSet, oneRMToday, e1RMToday, ...recordFields(previous, oneRMToday, e1RMToday) };
}

function recordFields(previous, actual, estimated) {
  const { oneRM: previousBest1RM, e1rm: previousBestE1RM } = previous;
  return { previousBest1RM, previousBestE1RM,
    best1RM: Math.max(previousBest1RM, actual), bestE1RM: Math.max(previousBestE1RM, estimated),
    is1RMPR: actual > previousBest1RM, isE1RMPR: isNewE1RM(estimated, previousBestE1RM) };
}

// Replay only the lifts whose sets changed. Never use a later inherited record
// as evidence for what was lifted on the corrected day.
export async function correctWorkout({ history, key, original, blocks, notes, prs, oneRMs, dateKey }) {
  const groups = groupSyncRows(history, workoutSyncKey);
  const rows = groups.get(key);
  if (!rows?.length || !original.completed || original.type !== 'training' ||
      !rows.every(row => sameValue(row.workoutSnapshot, original))) throw new Error('Stale workout');
  const before = correctedBlocks(original);
  const changed = new Set();
  const updated = before.map((block, i) => {
    const sets = block.sets.map((set, j) => {
      if (!successfulWork(set)) return set;
      const { weight, reps } = blocks[i].sets[j];
      if (!(Number.isFinite(weight) && weight > 0 && Number.isInteger(reps) && reps > 0 &&
          Number.isFinite(epley(weight, reps)))) throw new Error('Invalid set');
      if (weight === set.weight && reps === set.reps) return set;
      changed.add(block.lift);
      return { ...set, weight, reps, ...(set.pct && { pct: getSetPctForWeight(set, weight) }) };
    });
    return { ...block, sets };
  });
  const day = dateKey === undefined ? null : correctionDay(dateKey);
  const workout = { ...original };
  if (!sameValue(original.exerciseNotes || {}, notes)) workout.exerciseNotes = notes;
  if (day) workout.completedAt = day.toISOString();
  if (changed.size && original.lifts?.length) workout.lifts = updated;
  const flat = updated.find(block => block.lift === original.lift);
  if (changed.size && flat && original.sets) workout.sets = flat.sets;
  const tracked = [...changed].filter(lift => LIFT_ORDER.includes(lift) &&
    rows.some(row => row.lift === lift && !row.completionOnly));
  const records = new Map(tracked.map(lift => [lift, { oneRM: 0, e1rm: 0 }]));
  const replacements = new Map();
  let replay = false;
  for (const group of [...groups.values()].sort((a,b) => compareSyncWorkouts(a[0], b[0]))) {
    const target = rows === group;
    replay ||= target;
    const source = group[0].workoutSnapshot;
    let snapshot = target ? workout : source;
    const updates = new Map();
    for (const row of group) {
      const best = records.get(row.lift);
      if (!best || row.completionOnly) continue;
      const current = getHistoryMaxCandidates(row);
      if (row.manualMax) {
        records.set(row.lift, current);
        continue;
      }
      if (target) {
        const summary = source.completedSummary;
        const prior = summary?.results?.find(r => r.lift === row.lift) ||
          (summary?.lift === row.lift ? summary : {});
        best.oneRM = Math.max(best.oneRM, Number(prior.previousBest1RM) || 0);
        best.e1rm = Math.max(best.e1rm, Number(prior.previousBestE1RM) || 0);
      }
      const result = target ? resultFor(updated.find(b => b.lift === row.lift), best)
        : recordFields(best, current.oneRM, current.e1rm);
      if (replay && !row.seedMax) updates.set(row.lift, result);
      records.set(row.lift, { oneRM: result.best1RM, e1rm: result.bestE1RM });
    }
    if (!target && !updates.size) continue;
    const summary = source?.completedSummary;
    if (summary && updates.size) {
      const patch = item => updates.has(item.lift) ? { ...item, ...updates.get(item.lift) } : item;
      const next = { ...patch(summary), ...(summary.results && { results: summary.results.map(patch) }) };
      if (!sameValue(summary, next)) {
        snapshot = { ...snapshot, completedSummary: next };
        delete snapshot.milestoneCelebration;
      }
    }
    const nextRows = group.map(row => {
      const result = updates.get(row.lift);
      const next = { ...row, ...(snapshot && { workoutSnapshot: snapshot }) };
      if (result) {
        for (const field of Object.keys(result)) if (field in row) next[field] = result[field];
        if (target) Object.assign(next, { oneRMToday: result.oneRMToday, e1rm: result.e1RMToday,
          topWeight: result.topSet.weight, topReps: result.topSet.reps });
      }
      return target && day ? datedRow(next, day, snapshot) : next;
    });
    if (sameValue(group, nextRows)) continue;
    const corrected = await withCorrectionParents(group, nextRows);
    group.forEach((row, i) => replacements.set(row, corrected[i]));
  }
  const nextPrs = { ...prs }, nextOne = { ...oneRMs };
  for (const [lift, value] of records) {
    const old = getHistoryMaxCandidates(rows.find(row => row.lift === lift));
    nextPrs[lift] = Math.max(value.e1rm, prs[lift] > old.e1rm ? prs[lift] : 0);
    nextOne[lift] = Math.max(value.oneRM, oneRMs[lift] > old.oneRM ? oneRMs[lift] : 0);
  }
  return { history: history.map(row => replacements.get(row) || row), prs: nextPrs, oneRMs: nextOne,
    dateCorrection: day ? { key, dateKey, snapshot: replacements.get(rows[0])?.workoutSnapshot || original } : null,
    recalculateRatios: tracked.length > 0 };
}

// Without Web Crypto keep the normal conflict dialog for divergent edits.
async function withCorrectionParents(group, nextRows) {
  if (!globalThis.crypto?.subtle) return nextRows;
  const parent = await fingerprintWorkout(group);
  return nextRows.map((row, i) => ({
    ...row, correctionParents: [...(group[i].correctionParents || []), parent].slice(-8),
  }));
}

function correctionDay(dateKey) {
  if (!dateKey || parseWorkoutDateKey(dateKey) !== dateKey || dateKey > localDateKey()) {
    throw new Error('Invalid completion date');
  }
  // Anchor the local calendar day at noon across daylight saving transitions.
  return new Date(dateKey + 'T12:00:00');
}

function datedRow(row, day, workoutSnapshot) {
  const next = { ...row, date: day.toLocaleDateString('nl-NL'), workoutSnapshot };
  if (row.completedAt) next.completedAt = workoutSnapshot.completedAt;
  if (row.timestamp) next.timestamp = typeof row.timestamp === 'number' ? day.getTime() : workoutSnapshot.completedAt;
  if (row.completedDate) next.completedDate = localDateKey(day);
  return next;
}

export async function correctRestDay({ history, key, original, dateKey, prs, oneRMs }) {
  const group = history.filter(row => workoutSyncKey(row) === key);
  const [row] = group;
  if (group.length !== 1 || !row.restDay || row.workoutSnapshot !== original ||
      !original?.completed || original.type !== 'rest') {
    throw new Error('Invalid rest day correction');
  }
  const day = correctionDay(dateKey);
  const next = datedRow(row, day, { ...original, completedAt: day.toISOString() });
  const [corrected] = await withCorrectionParents(group, [next]);
  return { history: history.map(item => item === row ? corrected : item), prs, oneRMs,
    dateCorrection: { key, dateKey, snapshot: corrected.workoutSnapshot } };
}
