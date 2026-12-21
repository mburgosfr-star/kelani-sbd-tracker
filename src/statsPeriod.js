import { localDateKey, parseWorkoutDateKey } from './workoutScheduleDates';
import { LIFT_ORDER, getSmartLiftSetsFromSnapshot, getWorkoutLabel, getAbsoluteWorkoutIndex } from './workoutHistoryStats';
import { kgToDisplayWeight } from './workoutUnits';

export function filterStatsPeriod(points, months, today = new Date()) {
  if (!months) return points;
  const start = new Date(today.getFullYear(), today.getMonth() - months, 1);
  const lastDay = new Date(start.getFullYear(), start.getMonth() + 1, 0).getDate();
  start.setDate(Math.min(today.getDate(), lastDay));
  const from = localDateKey(start);
  const to = localDateKey(today);
  return points.filter(point => {
    const day = parseWorkoutDateKey(point.date);
    return day && day >= from && day <= to;
  });
}

export function liftVolumes(history, unit) {
  const volumes = Object.fromEntries(LIFT_ORDER.map(lift => [lift, []]));
  for (const entry of history) {
    if (!LIFT_ORDER.includes(entry?.lift) || entry.manualMax || entry.seedMax) continue;
    const workout = entry.workoutSnapshot || entry;
    if (workout.type === 'meet' || workout.type === 'rest') continue;
    const sets = getSmartLiftSetsFromSnapshot(workout, entry.lift);
    let kg = 0;
    for (const set of sets) {
      if (!set?.done || set.failed || set.skipped || set.warmup || set.isWarmup) continue;
      const weight = Number(set.weight);
      const reps = Number(set.reps);
      if (weight > 0 && Number.isFinite(weight) && Number.isInteger(reps) && reps > 0) kg += weight * reps;
    }
    if (kg > 0) volumes[entry.lift].push({
      label: getWorkoutLabel(entry), date: entry.date,
      absoluteWorkoutIndex: getAbsoluteWorkoutIndex(entry), volume: kgToDisplayWeight(kg, unit),
    });
  }
  for (const points of Object.values(volumes)) points.sort((a, b) => a.absoluteWorkoutIndex - b.absoluteWorkoutIndex);
  return volumes;
}
