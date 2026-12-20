import { getSmartMaxConsecutiveTrainingDays } from './smartTrainingConstants';

// The planner takes one stable key. The profile keeps the route and
// priority separately so previous app versions can still read the route.
const options = {
  standard: { none: 'standard', Squat: 'squatPriority', Bench: 'benchPriority', Deadlift: 'deadliftPriority' },
  practical: { none: 'practical', Squat: 'practicalSquat', Bench: 'practicalBench', Deadlift: 'practicalDeadlift' },
};
const byKey = new Map(Object.entries(options).flatMap(([route, priorities]) =>
  Object.entries(priorities).map(([priority, key]) => [key, { route, priority }])));

export function splitFocus(key) {
  return byKey.get(key) || byKey.get('standard');
}

export function combineFocus(route, priority) {
  const choices = options[splitFocus(route).route];
  return Object.hasOwn(choices, priority) ? choices[priority] : choices.none;
}

export function readFocus({ trainingFocus, liftPriority }) {
  const saved = splitFocus(trainingFocus);
  return combineFocus(saved.route, liftPriority ?? saved.priority);
}

export function storeFocus(key) {
  const { route, priority } = splitFocus(key);
  return { trainingFocus: key === 'squatPriority' ? key : route, liftPriority: priority };
}

export function activePriority(level, key) {
  return level === 'superhuman' ? 'none' : splitFocus(key).priority;
}

// [day to add, day to remove]. Keep every training day occupied and
// the other lift unchanged, including on the grouped practical route.
const changes = {
  standard: {
    beginner: { Squat: [5, 5], Bench: [3, 3], Deadlift: [1, 1] },
    intermediate: { Squat: [2, 4], Bench: [6, 4], Deadlift: [1, 6] },
    advanced: { Squat: [2, 5], Bench: [6, 3], Deadlift: [4, 4] },
    elite: { Squat: [4, 4], Bench: [3, 5], Deadlift: [3, 3] },
  },
  practical: {
    beginner: { Squat: [5, 1], Bench: [5, 1], Deadlift: [3, 1] },
    intermediate: { Squat: [2, 2], Bench: [2, 2], Deadlift: [6, 6] },
    advanced: { Squat: [5, 6], Bench: [6, 6], Deadlift: [5, 6] },
    elite: { Squat: [4, 3], Bench: [3, 3], Deadlift: [4, 3] },
  },
};

export function topRepsForCount(count, approach) {
  if (count === 1) return [5];
  const sequence = approach === 'powerbuilding' ? [1, 5, 3, 4, 2, 6] : [1, 5, 3, 2, 4];
  return sequence.slice(0, count).sort((a, b) => a - b);
}

const rank = { heavy: 0, medium: 1, light: 2 };
const cache = new WeakMap();

export function prioritizeRoute(base, level, focus, approach) {
  const priority = activePriority(level, focus);
  if (priority === 'none') return base;
  if (!cache.has(base)) cache.set(base, new Map());
  const key = priority + (approach === 'powerbuilding' ? 'PB' : 'PL');
  const plans = cache.get(base);
  if (plans.has(key)) return plans.get(key);
  const donor = priority === 'Deadlift' ? 'Squat' : 'Deadlift';
  const [add, remove] = changes[splitFocus(focus).route][level][priority];
  const rows = Object.fromEntries(Object.entries(base).map(([day, lifts]) =>
    [day, lifts.filter(item => Number(day) !== remove || item.lift !== donor).map(item => ({ ...item }))]));
  for (const name of [priority, donor]) {
    const slots = Object.values(rows).flat().filter(item => item.lift === name)
      .sort((a, b) => rank[a.intensityRole] - rank[b.intensityRole]);
    if (name === priority) {
      // Preserve the existing rep slots. The new day gets precisely the
      // next level's missing top set (or work only at six PL exposures).
      const previous = topRepsForCount(slots.length, approach);
      const next = topRepsForCount(slots.length + 1, approach);
      const added = { lift: name };
      rows[add].push(added);
      const index = next.findIndex(rep => !previous.includes(rep));
      slots.splice(index < 0 ? slots.length : index, 0, added);
    }
    const roles = slots.length === 1 ? ['medium'] : ['heavy', 'medium'];
    if (slots.length >= 5) roles.push('medium');
    slots.forEach((item, index) => {
      item.intensityRole = roles[index] || 'light';
      item.priorityRank = index;
    });
  }
  for (const row of Object.values(rows)) { row.forEach(Object.freeze); Object.freeze(row); }
  plans.set(key, Object.freeze(rows));
  return rows;
}

// Recovery slots do not consume a prescription. On reload the completed
// rest breaks the streak, so the pending session becomes available.
export function spacePrioritySessions(workouts, level, recentLifts, preserveFirst) {
  const result = [];
  const streak = { Squat: 0, Bench: 0, Deadlift: 0 };
  function record(names) {
    for (const name of Object.keys(streak)) streak[name] = names.includes(name) ? streak[name] + 1 : 0;
  }
  recentLifts.forEach(record);
  for (const workout of workouts) {
    const names = workout.lifts.map(item => item.lift);
    if (workout.stage === 'normal' && !(preserveFirst && !result.length) &&
        names.some(name => streak[name] >= getSmartMaxConsecutiveTrainingDays(level, name))) {
      result.push({ type: 'rest', workoutNumber: workout.workoutNumber, stage: workout.stage,
        phase: workout.phase, lifts: [], accessoriesAllowed: false,
        transitionPending: true, adjustmentReason: 'priority-spacing' });
      record([]);
    }
    result.push(workout);
    record(names);
  }
  return result;
}
