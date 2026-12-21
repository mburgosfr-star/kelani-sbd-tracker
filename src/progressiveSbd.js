import { blocks } from './benchSessions';

const days = {
  beginner: [1, 3, 5], intermediate: [1, 2, 4, 6],
  advanced: [1, 2, 3, 5, 6], elite: [1, 2, 3, 5, 6],
  superhuman: [1, 2, 3, 4, 5, 6],
};

// Zero-based session indices. Only supplementary work can move.
const exchanges = {
  beginner: { Squat: [2, 1], Deadlift: [2, 0] },
  intermediate: { Squat: [3, 1], Deadlift: [2, 2] },
  advanced: { Squat: [4, 3], Deadlift: [2, 2] },
  elite: { Squat: [1, 1], Deadlift: [4, 0] },
  superhuman: { Squat: [1, 3], Deadlift: [1, 0] },
};

export function validProgression(value) {
  return ['off', 'none', 'Squat', 'Bench', 'Deadlift'].includes(value);
}

export function progressiveSessions(level, priority) {
  const plan = blocks[level].map(row => ({ ...row }));
  if (level === 'elite') {
    plan[2].Deadlift = 'technique';
    plan[4].Squat = 'technique';
  }
  if (level === 'superhuman') {
    plan[1].Squat = plan[5].Squat = 'technique';
    plan[2].Deadlift = plan[4].Deadlift = 'technique';
  }
  if (priority === 'Squat' || priority === 'Deadlift') {
    const [from, to] = exchanges[level][priority];
    delete plan[from][priority === 'Squat' ? 'Deadlift' : 'Squat'];
    plan[to][priority] = 'technique';
  }
  // Use one existing supplementary deadlift slot, after priority exchanges.
  const fourRepSession = { intermediate: 3, advanced: 4, elite: 2, superhuman: 4 }[level];
  const session = plan[fourRepSession];
  if (session?.Deadlift && session.Deadlift !== 'primary') session.Deadlift = 'fours';
  return plan;
}

const blockOf = n => Math.floor((n - 1) / 7);

// A synced preference is an intent. The current block belongs to its
// already recorded sessions, even when the device is offline.
export function resolveProgression(choice, number, completed, draft) {
  const block = blockOf(number);
  const started = [draft, ...completed].find(day => {
    const route = day?.smartIdealRoute;
    return route && !route.transitionPending && blockOf(route.workoutNumber) === block;
  });
  // The closing period, taper and recovery belong to the preceding program.
  const owner = started ?? (block >= 3 ? completed.slice().reverse().find(day =>
    day.smartIdealRoute && !day.smartIdealRoute.transitionPending && day.smartIdealRoute.workoutNumber <= 21) : null);
  const selected = owner ? owner.smartIdealRoute.progression : choice;
  return validProgression(selected) ? selected : 'off';
}

const main = [
  { pct: .86, reps: 5, back: .75, backReps: 5 },
  { pct: .925, reps: 3, back: .80, backReps: 4 },
  { pct: .975, reps: 2, back: .825, backReps: 3 },
];

const volumeLoads = [[.80, .75], [.825, .775], [.85, .80]];
const techniqueLoads = [[.775, .725], [.80, .75], [.825, .775]];

function liftStage(completed, lift, block) {
  let stage = Math.min(block, 2);
  let transitionStage = 1;
  for (const day of completed) {
    const route = day.smartIdealRoute;
    if (!route?.progression || blockOf(route.workoutNumber) >= block) continue;
    const item = day.lifts?.find(x => x.lift === lift && x.smartPrescription?.progressionStage != null);
    if (!item) continue;
    const previous = item.smartPrescription.progressionStage;
    if (!Number.isInteger(previous) || !main[previous]) continue;
    if (blockOf(route.workoutNumber) === 1) transitionStage = previous;
    const passed = item.sets?.length && item.sets.every(s => s.done && !s.failed && !s.skipped && !s.failedAttempts) &&
      !['hard', 'toomuch', 'veryhard', 'max'].includes(day.workoutEffort);
    stage = Math.min(2, previous + (passed ? 1 : 0));
  }
  return block === 3 ? Math.min(stage, transitionStage) : stage;
}

export function progressiveRows({ level, priority, completed, maxes, start, meet, trailingRest }) {
  // A level increase must not move a main session to an already completed day.
  const prior = completed.find(day => day.smartIdealRoute?.progression &&
    blockOf(day.smartIdealRoute.workoutNumber) === blockOf(start));
  const locked = prior?.smartIdealRoute.athleteLevel;
  const currentLevel = Object.hasOwn(days, locked) ? locked : level;
  const plans = new Map();
  const saved = completed.find(day => day.smartIdealRoute?.progressionBasis)?.smartIdealRoute.progressionBasis;
  const basis = Object.fromEntries(['Squat', 'Bench', 'Deadlift'].map(lift => {
    const value = saved?.[lift];
    return [lift, Number.isFinite(value) && value > 0 ? value : maxes[lift]];
  }));
  const rows = [];
  for (let n = start; n <= (meet ? 21 : 28); n++) {
    const block = blockOf(n);
    const day = n - block * 7;
    const sessionLevel = block === blockOf(start) ? currentLevel : level;
    if (!plans.has(sessionLevel)) plans.set(sessionLevel, progressiveSessions(sessionLevel, priority));
    const row = plans.get(sessionLevel)[days[sessionLevel].indexOf(day)];
    const meta = { workoutNumber: n, stage: 'normal', sessionLevel, progression: priority, progressionBasis: basis,
      phase: ['five', 'triple', 'double', 'transitionWeek'][block] };
    // Keep the seven logical coordinates used in snapshots and meet planning.
    if (sessionLevel === 'superhuman' && day === 4 && (n !== start || !trailingRest)) {
      rows.push({ ...meta, type: 'rest', transitionPending: true, lifts: [], accessoriesAllowed: false });
    }
    if (!row) {
      rows.push({ ...meta, type: 'rest', lifts: [], accessoriesAllowed: false, endsCycle: n === 28 });
      continue;
    }
    const lifts = Object.entries(row).map(([lift, role]) => {
      const primary = role === 'primary';
      const volume = role === 'volume';
      const stage = liftStage(completed, lift, block);
      const [pct, back] = (volume ? volumeLoads : techniqueLoads)[stage];
      const reps = volume ? 5 : role === 'fours' ? 4 : 3;
      const dose = primary ? main[stage] : { pct, back, reps, backReps: reps };
      let setCount = primary || volume || role === 'fours' ? 2 : 1;
      if (priority === 'Bench' && lift === 'Bench' && volume) setCount++;
      if (priority === 'Bench' && lift === 'Deadlift' && primary) setCount--;
      return { lift, progressionStage: primary ? stage : null, prescription: {
        topSet: { pct: dose.pct, reps: dose.reps },
        backoff: { pct: dose.back, reps: dose.backReps, setCount },
      } };
    });
    rows.push({ ...meta, type: 'training', lifts, accessoriesAllowed: true });
  }
  return rows;
}
