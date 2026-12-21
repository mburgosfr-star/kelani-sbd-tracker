import { localDateKey, parseWorkoutDateKey } from './workoutScheduleDates';
import { isCompletedHistoryEntry } from './workoutHistoryStats';

// Monday-based ordinals from calendar dates, unaffected by daylight saving.
const week = key => Math.floor((Date.parse(key) / 86400000 + 3) / 7);

export function trainingMilestones(history = [], today = new Date()) {
  const now = localDateKey(today);
  const sessions = new Set();
  const weeks = new Set();
  for (const row of history) {
    const day = row?.workoutSnapshot || row;
    if (!isCompletedHistoryEntry(row) || row.seedMax || row.manualMax || row.restDay ||
        day.completed === false || day.type === 'rest' || day.type === 'meet') continue;
    const blocks = day.lifts?.length ? day.lifts : [day];
    const sets = blocks.flatMap(block => block.sets || []);
    if (sets.length ? !sets.some(s => s.done && !s.skipped && !s.isWarmup && !s.warmup)
      : row.completionOnly || row.failed || row.skipped || !(row.topWeight > 0)) continue;
    const key = parseWorkoutDateKey(row.date) || parseWorkoutDateKey(day.completedAt);
    if (key && key > now) continue;
    const id = (row.cycle || 1) + ':' + row.workoutNumber;
    if (sessions.has(id)) continue;
    sessions.add(id);
    if (key) weeks.add(week(key));
  }
  let previous, run = 0, longest = 0;
  for (const value of [...weeks].sort((a,b) => a-b)) {
    run = value === previous + 1 ? run + 1 : 1;
    longest = Math.max(longest, run);
    previous = value;
  }
  return { count: sessions.size, longest, current: previous >= week(now) - 1 ? run : 0 };
}

export function medalTargets(weeks, best) {
  const targets = weeks ? [2,3,4,5,6,8,10,12,16,20,26,32,40,52] : [1,10,25,50,100];
  while (targets.at(-1) <= best) targets.push(targets.at(-1) + (weeks ? 26 : 100));
  return targets;
}
