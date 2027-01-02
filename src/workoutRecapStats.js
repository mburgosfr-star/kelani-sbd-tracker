import { bestGuideSets, guideSessions, isExerciseGuideAvailableForLiftBlock } from './repRecords';
import { buildCompletedWorkoutLiftSummaries, getAbsoluteWorkoutIndex } from './workoutHistoryStats';

function earnedRepRecords(block, done, history, before, variant) {
  if (!done.length || !history.length || !isExerciseGuideAvailableForLiftBlock(block, variant)) return [];
  const previous = bestGuideSets(guideSessions(history, block.lift, before));
  const today = bestGuideSets([{ groups: done.filter(set => !set.weightLimitUnavailable) }]);
  return today.filter(set => previous.some(old => old.reps === set.reps && old.weight < set.weight));
}

export function workoutRecapStats(workout, history = [], cycle = 1, variant) {
  const before = getAbsoluteWorkoutIndex({ cycle, workoutNumber: workout.number });
  const saved = workout.completedSummary;
  const results = saved?.results || (saved?.lift ? [saved] : []);
  const best = key => Object.fromEntries(results.map(r => [r.lift, r[key]]));
  const summaries = buildCompletedWorkoutLiftSummaries({
    completedSummary: { results }, completedWorkout: workout,
    best1RMs: best('best1RM'), bestE1RMs: best('bestE1RM'),
  });
  const blocks = workout.lifts?.length ? workout.lifts : [workout];
  const lifts = blocks.map(block => {
    const sets = (block.sets || []).filter(s => !s.warmup && !s.isWarmup);
    const done = sets.filter(s => s.done && !s.failed && !s.skipped);
    const top = done.reduce((a, b) => !a || Number(b.weight) > Number(a.weight) ? b : a, null);
    const record = results.find(r => r.lift === block.lift);
    const summary = summaries.find(r => r.lift === block.lift);
    const earned = key => Boolean(top && summary && (record['is' + key + 'PR'] ??
      (record['previousBest' + key] != null && summary[key === '1RM' ? 'oneRMToday' : 'e1RMToday'] > record['previousBest' + key])));
    const repRecords = earnedRepRecords(block, done, history, before, workout.benchPressVariant || variant);
    return { block, top, done, repRecords, summary, count: done.length, total: sets.length, one: earned('1RM'), estimated: record?.previousBestE1RM != null ? Boolean(top && summary?.isE1RMPR) : earned('E1RM') };
  });
  const sum = key => lifts.reduce((n, item) => n + Number(item[key]), 0);
  const records = sum('one') + sum('estimated') + lifts.reduce((n, item) => n + item.repRecords.length, 0);
  return { lifts, records, count: sum('count'), total: sum('total') };
}
