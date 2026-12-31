import { progressiveRows } from './progressiveSbd';
import { activePriority, prioritizeRoute, readFocus, spacePrioritySessions, splitFocus, topRepsForCount } from './smartLiftPriority';
import { WORKOUT_VOLUME_MIN_SETS, WORKOUT_VOLUME_MAX_SETS } from './workoutGridPolicy';
import { SMART_INTENSITY_POINTS } from './smartTrainingConstants';

export const SMART_IDEAL_LEVELS = Object.freeze([
  'beginner',
  'intermediate',
  'advanced',
  'elite',
  'superhuman',
]);

export const SMART_IDEAL_INTENSITY_ROLES = Object.freeze({
  HEAVY: 'heavy',
  MEDIUM: 'medium',
  LIGHT: 'light',
});

export const SMART_TRAINING_FOCUSES = Object.freeze({
  STANDARD: 'standard',
  PRACTICAL: 'practical',
  // Old backups remain valid but must keep their balanced schedule until explicit opt-in.
  LEGACY_BEGINNER_SQUAT: 'beginnerSquat',
  BEGINNER_SQUAT: 'squatPriority',
});

export function normalizeSmartTrainingFocus(value) {
  return readFocus({ trainingFocus: value });
}

export const SMART_IDEAL_LOAD_POLICY = Object.freeze({
  basis: 'e1rm',
  workWeightIncrementKg: 0.5,
  achievedE1RMIncrementKg: null,
  displayedPercentageIncrement: 0.025,
  heavyPhaseMinimumIncreaseKg: 2.5,
  heavyPhaseCap: 'e1rm',
});

export const SMART_IDEAL_MEET_POLICY = Object.freeze({
  attemptPcts: Object.freeze({
    opener: 0.90,
    secondAttempt: 0.95,
    thirdAttempt: 1.00,
  }),
  attemptWeightIncrementKg: 2.5,
  minimumAttemptIncreaseKg: 2.5,
  automaticAttemptBasis: 'e1rm',
  recalculateAfterNewReal1RM: true,
  recalculateAfterE1RMOnlyPR: true,
  preserveManualAttempts: true,
  lockAttemptsAfterMeetStarts: true,
  thirdAttemptPreDemonstrationRequired: false,
  readinessEvidence: Object.freeze([
    'successful-90-percent-triple',
    'successful-95-percent-double',
    'achieved-current-cycle-e1rm-at-least-real-1rm',
    'successful-100-percent-single',
    'successful-taper-opener',
  ]),
});

const H = SMART_IDEAL_INTENSITY_ROLES.HEAVY;
const M = SMART_IDEAL_INTENSITY_ROLES.MEDIUM;
const L = SMART_IDEAL_INTENSITY_ROLES.LIGHT;

const lift = (name, intensityRole) => Object.freeze({
  lift: name,
  intensityRole,
});

const route = (...lifts) => Object.freeze(lifts);

// The seven-workout ideal composition repeats across all three phases.
export const SMART_IDEAL_NORMAL_ROUTE = Object.freeze({
  beginner: Object.freeze({
    1: route(lift('Squat', H), lift('Bench', M)),
    2: route(),
    3: route(lift('Deadlift', H), lift('Squat', M)),
    4: route(),
    5: route(lift('Bench', H), lift('Deadlift', M)),
    6: route(),
    7: route(),
  }),
  intermediate: Object.freeze({
    1: route(lift('Squat', H), lift('Bench', L)),
    2: route(lift('Deadlift', M), lift('Bench', M)),
    3: route(),
    4: route(lift('Bench', H), lift('Squat', M), lift('Deadlift', L)),
    5: route(),
    6: route(lift('Deadlift', H), lift('Squat', L)),
    7: route(),
  }),
  advanced: Object.freeze({
    1: route(lift('Squat', H), lift('Bench', L)),
    2: route(lift('Deadlift', M), lift('Bench', M)),
    3: route(lift('Squat', M), lift('Deadlift', L)),
    4: route(lift('Squat', L), lift('Bench', L)),
    5: route(lift('Bench', H), lift('Deadlift', L)),
    6: route(lift('Deadlift', H), lift('Squat', L)),
    7: route(),
  }),
  elite: Object.freeze({
    1: route(lift('Squat', H), lift('Bench', L), lift('Deadlift', L)),
    2: route(lift('Deadlift', M), lift('Bench', M), lift('Squat', M)),
    3: route(lift('Squat', L)),
    4: route(lift('Bench', H), lift('Deadlift', L)),
    5: route(lift('Squat', M), lift('Deadlift', M), lift('Bench', L)),
    6: route(lift('Deadlift', H), lift('Bench', M), lift('Squat', L)),
    7: route(),
  }),
  superhuman: Object.freeze({
    1: route(lift('Squat', H), lift('Bench', L), lift('Deadlift', L)),
    2: route(lift('Deadlift', M), lift('Bench', M), lift('Squat', L)),
    3: route(lift('Bench', L), lift('Squat', L), lift('Deadlift', L)),
    4: route(lift('Bench', H), lift('Squat', M), lift('Deadlift', L)),
    5: route(lift('Squat', M), lift('Bench', M), lift('Deadlift', M)),
    6: route(lift('Deadlift', H), lift('Bench', L), lift('Squat', L)),
    7: route(),
  }),
});

// Preserve each level's normal lift frequency and heavy/medium/light mix,
// while grouping lifts with the same intensity into the same workout. Taper
// deliberately remains shared with the balanced route below.
export const SMART_PRACTICAL_NORMAL_ROUTE = Object.freeze({
  beginner: Object.freeze({
    1: route(lift('Squat', H), lift('Bench', H), lift('Deadlift', H)),
    2: route(),
    3: route(lift('Squat', M), lift('Bench', M)),
    4: route(),
    5: route(lift('Deadlift', M)),
    6: route(),
    7: route(),
  }),
  intermediate: Object.freeze({
    1: route(lift('Squat', H), lift('Bench', H), lift('Deadlift', H)),
    2: route(lift('Deadlift', L)),
    3: route(),
    4: route(lift('Squat', M), lift('Bench', M), lift('Deadlift', M)),
    5: route(),
    6: route(lift('Squat', L), lift('Bench', L)),
    7: route(),
  }),
  advanced: Object.freeze({
    1: route(lift('Squat', H), lift('Bench', H), lift('Deadlift', H)),
    2: route(lift('Squat', L), lift('Bench', L), lift('Deadlift', L)),
    3: route(),
    4: route(lift('Squat', M), lift('Bench', M), lift('Deadlift', M)),
    5: route(lift('Bench', L)),
    6: route(lift('Squat', L), lift('Deadlift', L)),
    7: route(),
  }),
  elite: Object.freeze({
    1: route(lift('Squat', H), lift('Bench', H), lift('Deadlift', H)),
    2: route(lift('Squat', M), lift('Bench', M), lift('Deadlift', M)),
    3: route(lift('Squat', L), lift('Deadlift', L)),
    4: route(lift('Bench', L)),
    5: route(lift('Squat', M), lift('Bench', M), lift('Deadlift', M)),
    6: route(lift('Squat', L), lift('Bench', L), lift('Deadlift', L)),
    7: route(),
  }),
  superhuman: Object.freeze({
    1: route(lift('Squat', H), lift('Bench', H), lift('Deadlift', H)),
    2: route(lift('Squat', M), lift('Bench', M), lift('Deadlift', M)),
    3: route(lift('Squat', M), lift('Bench', M), lift('Deadlift', M)),
    4: route(lift('Squat', L), lift('Bench', L), lift('Deadlift', L)),
    5: route(lift('Squat', L), lift('Bench', L), lift('Deadlift', L)),
    6: route(lift('Squat', L), lift('Bench', L), lift('Deadlift', L)),
    7: route(),
  }),
});

export const SMART_IDEAL_NORMAL_PHASES = Object.freeze([
  Object.freeze({
    key: 'triple',
    firstWorkout: 1,
    lastWorkout: 7,
    prescriptions: Object.freeze({
      [H]: Object.freeze({
        topSet: Object.freeze({ reps: 1, pct: 0.925 }),
        volume: Object.freeze({ reps: 3, pct: 0.875 }),
      }),
      [M]: Object.freeze({
        topSet: Object.freeze({ reps: 2, pct: 0.9 }),
        volume: Object.freeze({ reps: 4, pct: 0.85 }),
      }),
      [L]: Object.freeze({
        topSet: Object.freeze({ reps: 3, pct: 0.875 }),
        volume: Object.freeze({ reps: 5, pct: 0.825 }),
      }),
    }),
  }),
  Object.freeze({
    key: 'double',
    firstWorkout: 8,
    lastWorkout: 14,
    prescriptions: Object.freeze({
      [H]: Object.freeze({
        topSet: Object.freeze({ reps: 1, pct: 0.95 }),
        volume: Object.freeze({ reps: 3, pct: 0.85 }),
      }),
      [M]: Object.freeze({
        topSet: Object.freeze({ reps: 2, pct: 0.925 }),
        volume: Object.freeze({ reps: 4, pct: 0.825 }),
      }),
      [L]: Object.freeze({
        topSet: Object.freeze({ reps: 3, pct: 0.9 }),
        volume: Object.freeze({ reps: 5, pct: 0.8 }),
      }),
    }),
  }),
  Object.freeze({
    key: 'single',
    firstWorkout: 15,
    lastWorkout: 21,
    prescriptions: Object.freeze({
      [H]: Object.freeze({
        topSet: Object.freeze({ reps: 1, pct: 1 }),
        volume: Object.freeze({ reps: 3, pct: 0.825 }),
      }),
      [M]: Object.freeze({
        topSet: Object.freeze({ reps: 2, pct: 0.95 }),
        volume: Object.freeze({ reps: 4, pct: 0.8 }),
      }),
      [L]: Object.freeze({
        topSet: Object.freeze({ reps: 3, pct: 0.925 }),
        volume: Object.freeze({ reps: 5, pct: 0.775 }),
      }),
    }),
  }),
]);

const SMART_IDEAL_TAPER_PRESCRIPTIONS = Object.freeze({
  [H]: Object.freeze({
    topSet: Object.freeze({ reps: 1, pct: 0.90 }),
    volume: Object.freeze({ reps: 3, pct: 0.70 }),
  }),
  [M]: Object.freeze({
    topSet: Object.freeze({ reps: 2, pct: 0.85 }),
    volume: Object.freeze({ reps: 4, pct: 0.65 }),
  }),
  [L]: Object.freeze({
    topSet: Object.freeze({ reps: 3, pct: 0.80 }),
    volume: Object.freeze({ reps: 5, pct: 0.60 }),
  }),
});

export const SMART_IDEAL_TAPER_ROUTE = Object.freeze({
  beginner: Object.freeze({
    22: route(lift('Squat', H), lift('Bench', L)),
    23: route(),
    24: route(lift('Deadlift', H)),
    25: route(lift('Bench', H)),
  }),
  intermediate: Object.freeze({
    22: route(lift('Squat', H), lift('Bench', L)),
    23: route(lift('Deadlift', H)),
    24: route(),
    25: route(lift('Bench', H)),
  }),
  advanced: Object.freeze({
    22: route(lift('Squat', H), lift('Bench', L)),
    23: route(lift('Deadlift', H)),
    24: route(),
    25: route(lift('Bench', H)),
  }),
  elite: Object.freeze({
    22: route(lift('Squat', H), lift('Bench', L)),
    23: route(lift('Deadlift', H), lift('Squat', L)),
    24: route(),
    25: route(lift('Bench', H)),
  }),
});

function normalTable(level, focus, approach = 'powerlifting') {
  const routes = splitFocus(focus).route === 'practical' ? SMART_PRACTICAL_NORMAL_ROUTE : SMART_IDEAL_NORMAL_ROUTE;
  return prioritizeRoute(routes[level], level, focus, approach);
}

const BEGINNER_SQUAT_FOCUS_TAPER_ROUTE = Object.freeze({
  ...SMART_IDEAL_TAPER_ROUTE.beginner,
  24: route(lift('Deadlift', H), lift('Squat', L)),
});

export const SMART_IDEAL_POST_MEET = Object.freeze({
  beginner: Object.freeze({ recoveryWorkouts: 1, nextCycleWorkout: 29 }),
  intermediate: Object.freeze({ recoveryWorkouts: 1, nextCycleWorkout: 29 }),
  advanced: Object.freeze({ recoveryWorkouts: 1, nextCycleWorkout: 29 }),
  elite: Object.freeze({ recoveryWorkouts: 1, nextCycleWorkout: 29 }),
});

export const SMART_IDEAL_ROUTE_VERSION = 7;
export const SMART_IDEAL_MEET_WORKOUT_NUMBER = 27;

export function resolveSmartIdealRouteStartCycle({
  savedStartCycle,
  currentCycle = 1,
} = {}) {
  const cycle = Math.max(Number(currentCycle) || 1, 1);
  const explicitStart = Number(savedStartCycle);
  if (Number.isInteger(explicitStart) && explicitStart >= 1) {
    // A short-lived migration build wrote currentCycle + 1 here. The route
    // is now deliberately immediate, so pull any such future marker back to
    // the active cycle when the record is next loaded.
    return Math.min(explicitStart, cycle);
  }

  // Activate the controller immediately for existing Smart records. A
  // partially completed legacy cycle keeps its existing displayed workout
  // numbering, while readiness determines the relative ideal-route entry.
  // The fixed route therefore does not wait for a new cycle boundary.
  return cycle;
}

export function isSmartIdealRouteEnabled({
  currentCycle = 1,
  startCycle = null,
} = {}) {
  const cycle = Number(currentCycle);
  const start = Number(startCycle);

  return (
    Number.isInteger(cycle) &&
    cycle >= 1 &&
    Number.isInteger(start) &&
    start >= 1 &&
    cycle >= start
  );
}

function normalizeLevel(athleteLevel) {
  return SMART_IDEAL_LEVELS.includes(athleteLevel)
    ? athleteLevel
    : 'intermediate';
}

export function getSmartIdealNormalPhase(workoutNumber) {
  const number = Number(workoutNumber);

  return SMART_IDEAL_NORMAL_PHASES.find(phase =>
    number >= phase.firstWorkout && number <= phase.lastWorkout
  ) || null;
}

function buildGridPrescription({ definition, includeTopSet, taper = false, powerbuilding = false }) {
  const volume = {
    ...definition.volume,
    setCount: 'grid-dependent',
    minimumSetCount: WORKOUT_VOLUME_MIN_SETS,
    maximumSetCount: WORKOUT_VOLUME_MAX_SETS,
  };

  if (includeTopSet) {
    return {
      kind: 'top-set-with-backoffs',
      basis: SMART_IDEAL_LOAD_POLICY.basis,
      topSet: { ...definition.topSet },
      backoff: { ...definition.volume, setCount: powerbuilding ? Math.ceil(definition.topSet.reps / 2) : definition.volume.reps - 2 },
      fullGridRequired: false,
    };
  }

  return {
    kind: taper ? 'taper-work-sets' : 'work-sets',
    basis: SMART_IDEAL_LOAD_POLICY.basis,
    pct: volume.pct,
    reps: volume.reps,
    setCount: volume.setCount,
    minimumSetCount: volume.minimumSetCount,
    maximumSetCount: volume.maximumSetCount,
    fullGridRequired: true,
  };
}

function buildNormalPrescription(intensityRole, phase, includeTopSet) {
  return buildGridPrescription({
    definition: phase.prescriptions[intensityRole],
    includeTopSet,
  });
}

function buildTaperPrescription(intensityRole, includeTopSet) {
  return buildGridPrescription({
    definition: SMART_IDEAL_TAPER_PRESCRIPTIONS[intensityRole],
    includeTopSet,
    taper: true,
  });
}

function hasEarlierMatchingExposure({
  routeTable,
  firstWorkout,
  workoutNumber,
  liftName,
  intensityRole,
}) {
  for (let number = firstWorkout; number < workoutNumber; number += 1) {
    const rowNumber = number <= 21 ? ((number - 1) % 7) + 1 : number;
    if ((routeTable[rowNumber] || []).some(item => (
      item.lift === liftName && item.intensityRole === intensityRole
    ))) {
      return true;
    }
  }

  return false;
}

function buildTrainingWorkout({
  workoutNumber,
  stage,
  phase = null,
  lifts,
  routeTable,
}) {
  const firstWorkout = stage === 'taper' ? 22 : phase.firstWorkout;

  return {
    workoutNumber,
    type: 'training',
    stage,
    phase: phase?.key || null,
    // Regular accessories stop during taper; the workout accessory policy
    // retains only a light Row on days containing Bench.
    accessoriesAllowed: stage !== 'taper',
    lifts: lifts.map(item => {
      // The final Bench session keeps the existing 70% triples and full
      // grid, but no longer adds a 90% single before the meet.
      const isFinalTaperBench = stage === 'taper' &&
        workoutNumber === 25 && item.lift === 'Bench';
      const includeTopSet = !isFinalTaperBench && !hasEarlierMatchingExposure({
        routeTable,
        firstWorkout,
        workoutNumber,
        liftName: item.lift,
        intensityRole: item.intensityRole,
      });
      const prescription = stage === 'taper'
        ? buildTaperPrescription(item.intensityRole, includeTopSet)
        : buildNormalPrescription(item.intensityRole, phase, includeTopSet);

      return { ...item, prescription };
    }),
  };
}

// Rows are ordered by session type; columns are the three regular phases.
const POWERBUILDING_PERCENTAGES = [
  { top: [92.5, 95, 100], backoffReps: 2, volume: [90, 87.5, 85] },
  { top: [90, 92.5, 95], backoffReps: 3, volume: [87.5, 85, 82.5] },
  { top: [87.5, 90, 92.5], backoffReps: 4, volume: [85, 82.5, 80] },
  { top: [85, 87.5, 90], backoffReps: 5, volume: [82.5, 80, 77.5] },
  { top: [82.5, 85, 87.5], backoffReps: 6, volume: [80, 77.5, 75] },
  { top: [80, 82.5, 85], backoffReps: 8, volume: [75, 72.5, 70] },
];

// Session numbers follow intensity order, then calendar order within each role.
// This retains each route's placement and exact per-lift frequency.
function applyLevelTopSets(workout, routeTable, rowNumber, phase, trainingApproach) {
  const order = { heavy: 0, medium: 1, light: 2 };
  const phaseIndex = SMART_IDEAL_NORMAL_PHASES.indexOf(phase);
  return { ...workout, trainingApproach, lifts: workout.lifts.map(item => {
    const exposures = Object.entries(routeTable).flatMap(([row, lifts]) =>
      lifts.filter(entry => entry.lift === item.lift).map(entry => ({ ...entry, row: Number(row) })))
      .sort((a, b) => order[a.intensityRole] - order[b.intensityRole] || a.row - b.row);
    const session = item.priorityRank ?? exposures.findIndex(entry => entry.row === rowNumber);
    const powerbuilding = trainingApproach === 'powerbuilding';
    const reps = topRepsForCount(exposures.length, trainingApproach)[session];
    if (!reps) return { ...item, prescription: buildNormalPrescription(item.intensityRole, phase, false) };
    const topSet = { reps, pct: POWERBUILDING_PERCENTAGES[reps - 1].top[phaseIndex] / 100 };
    if (!powerbuilding) {
      const definition = { ...phase.prescriptions[item.intensityRole], topSet };
      return { ...item, prescription: buildGridPrescription({ definition, includeTopSet: true }) };
    }
    const definition = {
      topSet,
      volume: { reps: POWERBUILDING_PERCENTAGES[reps - 1].backoffReps, pct: POWERBUILDING_PERCENTAGES[reps - 1].volume[phaseIndex] / 100 },
    };
    return { ...item, prescription: buildGridPrescription({ definition, includeTopSet: true, powerbuilding: true }) };
  }) };
}

function buildRestWorkout(workoutNumber, stage) {
  return {
    workoutNumber,
    type: 'rest',
    stage,
    phase: null,
    accessoriesAllowed: false,
    lifts: [],
  };
}

export function getSmartIdealRouteWorkout({
  workoutNumber,
  athleteLevel = 'intermediate',
  trainingFocus = SMART_TRAINING_FOCUSES.STANDARD,
  trainingApproach = 'powerlifting',
  meetDayEnabled = true,
} = {}) {
  const number = Number(workoutNumber);
  if (!Number.isInteger(number) || number < 1) return null;

  const level = normalizeLevel(athleteLevel);
  const normalizedTrainingFocus = normalizeSmartTrainingFocus(trainingFocus);
  const squatFocus = level === 'beginner' &&
    activePriority(level, normalizedTrainingFocus) === 'Squat';
  if (!meetDayEnabled && number > 21) {
    const lastDay = 21 + getSmartIdealNormalPeriodDays({ athleteLevel: level });
    if (number > lastDay) return null;
    const options = { athleteLevel, trainingFocus, trainingApproach };
    const secondPeriodDay = getSmartIdealRouteWorkout({ ...options, workoutNumber: number - 14 });
    return {
      ...secondPeriodDay,
      workoutNumber: number,
      prescriptionPhase: secondPeriodDay.phase,
      phase: 'transitionWeek',
      endsCycle: number === lastDay,
    };
  }

  if (number <= 21) {
    const phase = getSmartIdealNormalPhase(number);
    const rowNumber = ((number - 1) % 7) + 1;
    const routeTable = normalTable(level, normalizedTrainingFocus, trainingApproach);
    const lifts = routeTable[rowNumber];

    if (!lifts.length) return buildRestWorkout(number, 'normal');
    const workout = buildTrainingWorkout({ workoutNumber: number, stage: 'normal', phase, lifts, routeTable });
    return applyLevelTopSets(workout, routeTable, rowNumber, phase, trainingApproach);
  }

  if (number <= 25) {
    const routeTable = squatFocus
      ? BEGINNER_SQUAT_FOCUS_TAPER_ROUTE
      : SMART_IDEAL_TAPER_ROUTE[level === 'superhuman' ? 'elite' : level];
    const lifts = routeTable[number];

    return lifts.length > 0
      ? buildTrainingWorkout({
        workoutNumber: number,
        stage: 'taper',
        lifts,
        routeTable,
      })
      : buildRestWorkout(number, 'taper');
  }

  if (number < SMART_IDEAL_MEET_WORKOUT_NUMBER) {
    return buildRestWorkout(number, 'taper');
  }

  if (number === SMART_IDEAL_MEET_WORKOUT_NUMBER) {
    const postMeet = SMART_IDEAL_POST_MEET[level === 'superhuman' ? 'elite' : level];

    return {
      workoutNumber: number,
      type: 'meet',
      stage: 'meet',
      phase: null,
      accessoriesAllowed: false,
      postMeetRecoveryTarget: postMeet.recoveryWorkouts,
      nextCycleWorkout: postMeet.nextCycleWorkout,
      lifts: ['Squat', 'Bench', 'Deadlift'].map(name => ({
        lift: name,
        intensityRole: 'meet',
        prescription: {
          kind: 'meet-attempts',
          attemptCount: 3,
          attemptPcts: { ...SMART_IDEAL_MEET_POLICY.attemptPcts },
          fullGridRequired: true,
        },
      })),
    };
  }

  const postMeet = SMART_IDEAL_POST_MEET[level === 'superhuman' ? 'elite' : level];
  if (number < postMeet.nextCycleWorkout) {
    return {
      ...buildRestWorkout(number, 'post-meet'),
      postMeetRecoveryTarget: postMeet.recoveryWorkouts,
      nextCycleWorkout: postMeet.nextCycleWorkout,
    };
  }

  if (number === postMeet.nextCycleWorkout) {
    return {
      workoutNumber: number,
      type: 'new-cycle',
      stage: 'post-meet',
      phase: null,
      accessoriesAllowed: false,
      postMeetRecoveryTarget: postMeet.recoveryWorkouts,
      nextCycleWorkout: postMeet.nextCycleWorkout,
      lifts: [],
    };
  }

  return {
    workoutNumber: number,
    type: 'complete',
    stage: 'post-meet',
    phase: null,
    accessoriesAllowed: false,
    lifts: [],
  };
}

export function getSmartIdealNormalPeriodDays({ athleteLevel = 'intermediate' } = {}) {
  return 7;
}

export function getSmartIdealNormalTrainingDays({
  athleteLevel = 'intermediate',
  trainingFocus = SMART_TRAINING_FOCUSES.STANDARD,
} = {}) {
  return Array.from({ length: getSmartIdealNormalPeriodDays({ athleteLevel }) }, (_, index) => getSmartIdealRouteWorkout({
    athleteLevel,
    trainingFocus,
    workoutNumber: index + 1,
  })).filter(workout => workout?.type === 'training').length;
}

function wouldJoinMoreThanSixTrainingDays(plan, restIndex, completedTrainingDays) {
  let days = 0;
  let before = restIndex - 1;
  while (before >= 0 && plan[before].type === 'training') {
    days++;
    before--;
  }
  if (before < 0) days += completedTrainingDays;
  for (let after = restIndex + 1; plan[after]?.type === 'training'; after++) days++;
  return days > 6;
}

/**
 * Calendar slots are separate from stable route coordinates. Keeping those
 * coordinates lets saved cycles resume without moving completed prescriptions.
 * Beginners alternate training and recovery, including during taper.
 */
function applyBeginnerCalendar(workouts, hasTrailingCompletedRest, preserveCurrentTraining) {
  const calendar = [];
  for (const workout of workouts) {
    const previousIsRest = calendar.length
      ? calendar.at(-1).type === 'rest'
      : hasTrailingCompletedRest;
    if (workout.workoutNumber === 25 && workout.type === 'training' && !previousIsRest &&
      !(preserveCurrentTraining && calendar.length === 0)) {
      calendar.push({
        workoutNumber: workout.workoutNumber,
        type: 'rest',
        stage: workout.stage,
        phase: workout.phase,
        accessoriesAllowed: false,
        lifts: [],
        transitionPending: true,
        adjustmentReason: 'beginner-spacing',
      });
    }
    calendar.push(workout);
  }
  return calendar;
}

export function buildAcceleratedSmartIdealRoutePlan({
  athleteLevel = 'intermediate',
  trainingFocus = SMART_TRAINING_FOCUSES.STANDARD,
  trainingApproach = 'powerlifting',
  meetDayEnabled = true,
  startWorkoutNumber = 1,
  accelerationCredits = 0,
  completedTrainingDays = 0,
  hasTrailingCompletedRest = false,
  preserveCurrentTraining = false,
} = {}) {
  const start = Math.max(Number(startWorkoutNumber) || 1, 1);
  const requestedCredits = Math.max(
    Math.floor(Number(accelerationCredits) || 0),
    0
  );
  let workouts = [];

  const finalRow = meetDayEnabled ? SMART_IDEAL_MEET_WORKOUT_NUMBER : 21 + getSmartIdealNormalPeriodDays({ athleteLevel });
  if (start > finalRow) {
    const postMeetWorkout = getSmartIdealRouteWorkout({
      athleteLevel,
      trainingFocus,
      trainingApproach,
      meetDayEnabled,
      workoutNumber: start,
    });
    if (postMeetWorkout) workouts.push(postMeetWorkout);
  }

  for (
    let workoutNumber = start;
    workoutNumber <= finalRow;
    workoutNumber += 1
  ) {
    const workout = getSmartIdealRouteWorkout({
      athleteLevel,
      trainingFocus,
      trainingApproach,
      meetDayEnabled,
      workoutNumber,
    });
    if (workout) workouts.push(workout);
  }



  if (athleteLevel === 'beginner') {
    workouts = applyBeginnerCalendar(workouts, hasTrailingCompletedRest, preserveCurrentTraining);
  }

  const next = workouts[0];
  const nextAfterRest = workouts[1];
  // Keep the intended recovery gaps when a lift has an extra exposure.
  const canRemoveRest = activePriority(athleteLevel, trainingFocus) === 'none' && requestedCredits > 0 && next?.type === 'rest' && nextAfterRest &&
    !wouldJoinMoreThanSixTrainingDays(workouts, 0, completedTrainingDays);
  const appliedCredits = canRemoveRest ? 1 : 0;
  if (canRemoveRest) {
    workouts = [{
      ...nextAfterRest,
      accelerationCreditsConsumed: 1,
      accelerationActions: ['remove-optional-rest'],
      skippedRouteWorkoutNumbers: next.transitionPending ? [] : [next.workoutNumber],
    }, ...workouts.slice(2)];
  }

  return {
    workouts,
    requestedCredits,
    appliedCredits,
    unappliedCredits: Math.max(requestedCredits - appliedCredits, 0),
  };
}

// Six preceding calendar slots plus today form the rolling weekly window.
function needsFrequencyRest(recent, limit) {
  if (!limit) return false;
  const lastSix = recent.slice(-6);
  const gap = Math.floor(7 / limit) - 1;
  return lastSix.filter(Boolean).length >= limit || (gap > 0 && lastSix.slice(-gap).some(Boolean));
}

function spaceRouteDays(plan, recent, limit, preserveCurrentTraining) {
  if (!limit) return plan;
  const slots = [...recent];
  const result = [];
  for (const day of plan) {
    const training = day.type === 'training' || day.type === 'meet';
    if (training && !(preserveCurrentTraining && !result.length)) {
      while (needsFrequencyRest(slots, limit)) {
        // Keep the pending route coordinate so resuming tomorrow cannot skip a lift.
        result.push({ type: 'rest', workoutNumber: day.workoutNumber, stage: day.stage,
          phase: day.phase, lifts: [], accessoriesAllowed: false,
          transitionPending: true, adjustmentReason: 'weekly-frequency' });
        slots.push(false);
      }
    }
    slots.push(training);
    result.push(day);
  }
  return result;
}

export function buildAdjustedSmartIdealRoutePlan({
  progression,
  weeklyTrainingDays,
  recentTrainingSlots = [],
  recentLifts = [],
  athleteLevel = 'intermediate',
  trainingFocus = SMART_TRAINING_FOCUSES.STANDARD,
  trainingApproach = 'powerlifting',
  meetDayEnabled = true,
  startWorkoutNumber = 1,
  accelerationCredits = 0,
  completedTrainingDays = 0,
  delayCredits = 0,
  hasTrailingCompletedRest = false,
  preserveCurrentTraining = false,
} = {}) {
  const limit = Number.isInteger(weeklyTrainingDays) && weeklyTrainingDays > 0 &&
    (progression || weeklyTrainingDays < getSmartIdealNormalTrainingDays({ athleteLevel, trainingFocus }))
    ? weeklyTrainingDays : null;
  const acceleratedPlan = buildAcceleratedSmartIdealRoutePlan({
    athleteLevel,
    trainingFocus: progression ? SMART_TRAINING_FOCUSES.STANDARD : trainingFocus,
    trainingApproach,
    meetDayEnabled,
    startWorkoutNumber,
    accelerationCredits: progression || needsFrequencyRest(recentTrainingSlots, limit) ? 0 : accelerationCredits,
    completedTrainingDays,
    hasTrailingCompletedRest,
    preserveCurrentTraining,
  });
  if (progression) {
    const rows = progressiveRows({ ...progression, level: athleteLevel, start: startWorkoutNumber,
      meet: meetDayEnabled, trailingRest: hasTrailingCompletedRest });
    const closing = meetDayEnabled ? acceleratedPlan.workouts.filter(row => row.workoutNumber > 21) : [];
    acceleratedPlan.workouts = [...rows, ...closing];
  }
  const requestedDelayCredits = Math.max(
    Math.floor(Number(delayCredits) || 0),
    0
  );
  const nextRouteWorkout = acceleratedPlan.workouts[0] || null;
  const appliedDelayCredits = requestedDelayCredits > 0 &&
    nextRouteWorkout && nextRouteWorkout.type !== 'rest' ? 1 : 0;
  const insertedRecoveryDays = Array.from(
    { length: appliedDelayCredits },
    () => ({
      workoutNumber: Number(nextRouteWorkout?.workoutNumber) ||
        Math.max(Number(startWorkoutNumber) || 1, 1),
      type: 'rest',
      stage: nextRouteWorkout?.stage || 'normal',
      phase: nextRouteWorkout?.phase || null,
      accessoriesAllowed: false,
      lifts: [],
      transitionPending: true,
      adjustmentReason: 'too-hard-recovery',
      delayCreditsConsumed: 1,
    })
  );

  const spaced = spaceRouteDays([...insertedRecoveryDays, ...acceleratedPlan.workouts],
    recentTrainingSlots, limit, preserveCurrentTraining);
  return {
    ...acceleratedPlan,
    workouts: progression || activePriority(athleteLevel, trainingFocus) === 'none' ? spaced
      : spacePrioritySessions(spaced, athleteLevel, recentLifts, preserveCurrentTraining),
    requestedDelayCredits,
    appliedDelayCredits: insertedRecoveryDays.length,
    unappliedDelayCredits: Math.max(
      requestedDelayCredits - insertedRecoveryDays.length,
      0
    ),
  };
}

// Include inserted rest days up to and including the last slot of a fresh block.
export function previewBlockDays({ athleteLevel, trainingFocus, trainingApproach, weeklyTrainingDays, progression = 'off' }) {
  const { workouts } = buildAdjustedSmartIdealRoutePlan({
    athleteLevel, trainingFocus, trainingApproach, weeklyTrainingDays, meetDayEnabled: false,
    progression: progression === 'off' ? null : { priority: progression, completed: [], maxes: {} },
  });
  return workouts.findIndex(day => day.workoutNumber === 7 && !day.transitionPending) + 1;
}

export function getSmartIdealRouteEntryWorkoutNumber({
  athleteLevel = 'intermediate',
  trainingFocus = SMART_TRAINING_FOCUSES.STANDARD,
  readiness = {},
} = {}) {
  const level = normalizeLevel(athleteLevel);
  const normalizedTrainingFocus = normalizeSmartTrainingFocus(trainingFocus);
  const routeTable = normalTable(level, normalizedTrainingFocus);
  const byLift = readiness.meetPlanReadiness || readiness.byLift || {};
  const hasCurrentCycleEvidence = Boolean(
    readiness.meetPlanHasCurrentCycleEvidence ??
    readiness.hasCurrentCycleMeetEvidence
  );
  const meetPlanReady = Boolean(
    readiness.meetPlanReady ?? readiness.ready
  );

  if (meetPlanReady) return SMART_IDEAL_MEET_WORKOUT_NUMBER;
  if (!hasCurrentCycleEvidence) return 1;

  const openerReady = Boolean(
    readiness.meetPlanOpenerReady ?? readiness.openerReady
  );
  const secondAttemptReady = Boolean(
    readiness.meetPlanSecondAttemptReady ?? readiness.secondAttemptReady
  );
  const maximumProjectedExposures = Math.max(
    0,
    ...['Squat', 'Bench', 'Deadlift'].map(liftName => (
      Number(byLift[liftName]?.projectedMeetReadyExposureCount) || 0
    ))
  );
  const phase = !openerReady
    ? SMART_IDEAL_NORMAL_PHASES[0]
    : secondAttemptReady || maximumProjectedExposures <= 2
      ? SMART_IDEAL_NORMAL_PHASES[2]
      : SMART_IDEAL_NORMAL_PHASES[1];
  const readinessProperty = phase.key === 'triple'
    ? 'openerReady'
    : phase.key === 'double'
      ? 'secondAttemptReady'
      : 'thirdAttemptPotential';
  const unresolvedLifts = ['Squat', 'Bench', 'Deadlift'].filter(
    liftName => !byLift[liftName]?.[readinessProperty]
  );
  const firstNeededHeavyRow = Object.entries(
    routeTable
  )
    .filter(([, lifts]) => lifts.some(item => (
      item.intensityRole === H && unresolvedLifts.includes(item.lift)
    )))
    .map(([rowNumber]) => Number(rowNumber))
    .sort((a, b) => a - b)[0] || 1;

  return phase.firstWorkout + firstNeededHeavyRow - 1;
}

export function summarizeSmartIdealFrequency(
  athleteLevel = 'intermediate',
  trainingFocus = SMART_TRAINING_FOCUSES.STANDARD,
) {
  const level = normalizeLevel(athleteLevel);
  const normalizedTrainingFocus = normalizeSmartTrainingFocus(trainingFocus);
  const routeTable = normalTable(level, normalizedTrainingFocus);
  const summary = ['Squat', 'Bench', 'Deadlift'].reduce((result, name) => ({
    ...result,
    [name]: {
      days: 0,
      score: 0,
      mix: { heavy: 0, medium: 0, light: 0 },
    },
  }), {});

  Object.values(routeTable).forEach(lifts => {
    lifts.forEach(item => {
      summary[item.lift].days += 1;
      summary[item.lift].score += SMART_INTENSITY_POINTS[item.intensityRole];
      summary[item.lift].mix[item.intensityRole] += 1;
    });
  });

  return summary;
}
