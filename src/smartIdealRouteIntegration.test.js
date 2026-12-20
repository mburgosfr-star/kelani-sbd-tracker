import { applyAccessoryPlanToWorkouts } from './accessoryGeneration';
import { mergeGeneratedWorkoutStructure } from './workoutStateMerge';
import {
  buildSmartIdealTrainingWorkout,
  countFailedOrSkippedSetsFromSnapshot,
  generateWorkoutsForTrainingModel,
  projectNextSmartCalendarCycle,
  regenerateSmartWorkoutsAfterCompletion,
  getNextSmartIdealRouteWorkoutNumber,
  hasAutomaticTooHardWorkoutOutcome,
  isSmartCycleCompleteAfterHistory,
  isSmartIdealRoutePristine,
  shouldFollowSmartIdealRoute,
} from './smartTrainingEngine';
import {
  SMART_DAY_TYPES,
  SMART_DECISION_REASONS,
  TRAINING_MODELS,
} from './smartTrainingConstants';
import {
  SMART_IDEAL_LEVELS,
  SMART_IDEAL_ROUTE_VERSION,
  buildAdjustedSmartIdealRoutePlan,
  getSmartIdealRouteWorkout,
} from './smartIdealRoute';
import { warmupLoadJumpsNeverIncrease } from './warmupAndPrepGeneration';

const baseOptions = {
  programProfile: 'kelaniSbd',
  squat: 150,
  bench: 100,
  deadlift: 200,
  accessoryMode: 'off',
  preparationMode: 'off',
  currentCycle: 1,
  idealRouteEnabled: true,
};

function generateCurrent({
  history = [],
  currentIndex = 0,
  athleteLevel = 'intermediate',
  options = {},
} = {}) {
  return generateWorkoutsForTrainingModel(TRAINING_MODELS.SMART, {
    ...baseOptions,
    ...options,
    athleteLevel,
    history,
    currentIndex,
  })[currentIndex];
}

test.each(SMART_IDEAL_LEVELS)(
  'Smart defaults to the complete canonical %s route without Classic substitutions',
  athleteLevel => {
    const { idealRouteEnabled: _legacyFlag, ...options } = baseOptions;
    const workouts = generateWorkoutsForTrainingModel(TRAINING_MODELS.SMART, {
      ...options,
      athleteLevel,
      history: [],
      currentIndex: 0,
    });

    const calendar = [
      ...buildAdjustedSmartIdealRoutePlan({ athleteLevel }).workouts,
      getSmartIdealRouteWorkout({ athleteLevel, workoutNumber: 28 }),
    ];
    for (let workoutNumber = 1; workoutNumber <= calendar.length; workoutNumber += 1) {
      const expected = calendar[workoutNumber - 1];
      const actual = workouts[workoutNumber - 1];

      expect(actual).toMatchObject({
        number: workoutNumber,
        type: expected.type,
        smartIdealRoute: {
          workoutNumber: expected.workoutNumber,
          stage: expected.stage,
        },
      });
      expect((actual.lifts || []).map(({ lift, intensityRole }) => ({
        lift,
        intensityRole: intensityRole || (expected.type === 'meet' ? 'meet' : null),
      }))).toEqual(expected.lifts.map(({ lift, intensityRole }) => ({
        lift,
        intensityRole,
      })));

      if (actual.type === 'training') {
        expect(actual.smartSourceWorkoutNumber).toBeNull();
        expect(actual.smartFrequencyValidated).toBe(true);
        if (workoutNumber === 1) {
          expect(actual.smartTrainingSelectionSummary).toMatchObject({
            templateIndependent: true,
            reasonFlags: expect.arrayContaining(['ideal-route']),
          });
        }
      }
    }
  }
);

test('retired beginner squat priority uses the balanced training and taper calendar', () => {
  const focused = generateWorkoutsForTrainingModel(TRAINING_MODELS.SMART, {
    ...baseOptions,
    athleteLevel: 'beginner',
    trainingFocus: 'beginnerSquat',
  });
  const standard = generateWorkoutsForTrainingModel(TRAINING_MODELS.SMART, {
    ...baseOptions,
    athleteLevel: 'beginner',
  });

  expect(focused.map(w => [w.type, w.lifts])).toEqual(standard.map(w => [w.type, w.lifts]));
});

test('Classic generation remains separate and never receives Smart route metadata', () => {
  const classic = generateWorkoutsForTrainingModel(TRAINING_MODELS.CLASSIC, {
    ...baseOptions,
    idealRouteEnabled: true,
  });

  expect(classic).toHaveLength(28);
  expect(classic.every(workout => !workout.smartIdealRoute)).toBe(true);
  expect(classic[27]).toMatchObject({ number: 28, type: 'meet' });
});

test('Smart exposes the full provisional ideal route through meet and one recovery day', () => {
  const workouts = generateWorkoutsForTrainingModel(TRAINING_MODELS.SMART, {
    ...baseOptions,
    athleteLevel: 'intermediate',
    history: [],
    currentIndex: 0,
  });
  const visible = workouts.filter(workout => workout.smartVisible !== false);

  expect(visible).toHaveLength(28);
  expect(visible[0]).toMatchObject({
    number: 1,
    type: 'training',
    smartSelectable: true,
  });
  expect(visible.slice(1).every(workout => (
    workout.smartFuturePreview === true && workout.smartSelectable === false
  ))).toBe(true);
  expect(visible[26]).toMatchObject({
    number: 27,
    type: 'meet',
    smartIdealRoute: { workoutNumber: 27, stage: 'meet' },
  });
  expect(visible[27]).toMatchObject({
    number: 28,
    type: 'rest',
    smartIdealRoute: { workoutNumber: 28, stage: 'post-meet' },
  });

  visible
    .filter(workout => workout.type === 'training')
    .forEach(workout => {
      expect(workout.lifts.length).toBeGreaterThan(0);
      workout.lifts.forEach(liftBlock => {
        expect(liftBlock.sets.length).toBeGreaterThan(0);
      });
    });
});

test('Smart previews every required recovery day after a meet with failed attempts', () => {
  let history = [];
  let cachedPlan = null;

  for (let index = 0; index < 27; index += 1) {
    const workout = generateCurrent({
      history,
      currentIndex: index,
      athleteLevel: 'intermediate',
    });
    if (workout.type === 'meet') {
      cachedPlan = generateWorkoutsForTrainingModel('smart', {
        ...baseOptions, athleteLevel: 'intermediate', history, currentIndex: index,
      });
    }
    history = workout.type === 'meet'
      ? completeWorkoutWithFailures(history, workout, { failedSetCount: 1 })
      : completeWorkout(history, workout);
  }

  const workouts = generateWorkoutsForTrainingModel(TRAINING_MODELS.SMART, {
    ...baseOptions,
    athleteLevel: 'intermediate',
    history,
    currentIndex: 27,
  });
  const recoveryPreview = workouts
    .filter(workout => workout.smartVisible !== false)
    .slice(27);

  expect(recoveryPreview).toHaveLength(2);
  const beforeForecast = JSON.stringify(history);
  const nextCycleForecast = projectNextSmartCalendarCycle({
    ...baseOptions, athleteLevel: 'intermediate', history, currentIndex: 27,
  });
  expect(nextCycleForecast[0].type).toBe('training');
  expect(nextCycleForecast.filter(workout => workout.type === 'training').length).toBeGreaterThan(7);
  expect(nextCycleForecast.filter(workout => workout.type === 'meet')).toHaveLength(1);
  expect(nextCycleForecast.every(workout => !workout.completed)).toBe(true);
  expect(JSON.stringify(history)).toBe(beforeForecast);

  expect(recoveryPreview.map(workout => ({
    number: workout.number,
    type: workout.type,
    stage: workout.smartIdealRoute?.stage,
    target: workout.smartIdealRoute?.postMeetRecoveryTarget,
  }))).toEqual(Array.from({ length: 2 }, (_, offset) => ({
    number: 28 + offset,
    type: 'rest',
    stage: 'post-meet',
    target: 2,
  })));
  expect(recoveryPreview[0]).toMatchObject({
    number: 28,
    smartSelectable: true,
  });
  expect(recoveryPreview.slice(1).every(workout => (
    workout.smartFuturePreview === true && workout.smartSelectable === false
  ))).toBe(true);

  const finishedMeet = history.at(-1).workoutSnapshot;
  const completedNumbers = new Set(history.map(entry => entry.workoutNumber));
  const savedPlan = cachedPlan.filter(workout => workout.smartVisible !== false).map(workout => ({
    ...workout,
    completed: completedNumbers.has(workout.number),
  }));
  expect(savedPlan).toHaveLength(28);
  const refreshed = regenerateSmartWorkoutsAfterCompletion({
    workouts: savedPlan,
    finishedWorkout: finishedMeet,
    completedIndex: 26,
    nextHistory: history,
    currentCycle: 1,
    nextWorkoutIndex: 27,
    generationOptions: { ...baseOptions, athleteLevel: 'intermediate' },
  });
  expect(refreshed.filter(workout => workout.smartVisible !== false)).toHaveLength(29);
  expect(refreshed[26]).toEqual(finishedMeet);
  expect(refreshed[26].workoutEffort).toBe('hard');
  expect(countFailedOrSkippedSetsFromSnapshot(refreshed[26])).toBe(1);
  expect(refreshed.slice(0, 26)).toEqual(savedPlan.slice(0, 26));
  expect(refreshed.filter(workout => workout.smartVisible !== false).slice(27))
    .toEqual(recoveryPreview);
});

function completeWorkout(history, workout, effort = 'good') {
  const completed = {
    ...workout,
    completed: true,
    workoutEffort: workout.type === 'rest' ? 'easy' : effort,
    lifts: (workout.lifts || []).map(liftBlock => ({
      ...liftBlock,
      warmups: (liftBlock.warmups || []).map(item => ({ ...item, done: true })),
      sets: (liftBlock.sets || []).map(set => ({
        ...set,
        done: true,
        failed: false,
        skipped: false,
      })),
    })),
  };
  completed.warmups = completed.lifts[0]?.warmups || [];
  completed.sets = completed.lifts[0]?.sets || [];

  if (completed.type === 'rest') {
    return [...history, {
      cycle: 1,
      workoutNumber: completed.number,
      restDay: true,
      completionOnly: true,
      workoutEffort: 'easy',
      smartDayType: SMART_DAY_TYPES.RECOVERY,
      workoutSnapshot: completed,
    }];
  }

  return [
    ...history,
    ...(completed.lifts || []).map(liftBlock => ({
      cycle: 1,
      workoutNumber: completed.number,
      lift: liftBlock.lift,
      workoutEffort: completed.workoutEffort,
      smartDayType: completed.type === 'meet'
        ? SMART_DAY_TYPES.MEET
        : SMART_DAY_TYPES.TRAINING,
      workoutSnapshot: completed,
    })),
  ];
}

function completeWorkoutWithFailures(
  history,
  workout,
  { failedSetCount = 1, accessoryFailure = false } = {}
) {
  const nextHistory = completeWorkout(history, workout, 'hard');
  const completedSnapshot = nextHistory.at(-1)?.workoutSnapshot;
  let remainingFailures = Math.max(Number(failedSetCount) || 0, 0);

  (completedSnapshot?.lifts || []).forEach(liftBlock => {
    (liftBlock.sets || []).forEach(set => {
      if (remainingFailures <= 0) return;
      set.done = true;
      set.failed = true;
      set.skipped = true;
      remainingFailures -= 1;
    });
  });

  if (accessoryFailure) {
    completedSnapshot.accessories = [{
      name: 'Row',
      done: [true],
      failed: [true],
      skipped: [true],
    }];
  }

  return nextHistory;
}

function legacyEntry({ workoutNumber, type = 'training', effort = 'good' }) {
  return {
    cycle: 1,
    workoutNumber,
    lift: 'Squat',
    workoutEffort: effort,
    smartDayType: type === 'meet' ? SMART_DAY_TYPES.MEET : SMART_DAY_TYPES.TRAINING,
    workoutSnapshot: {
      number: workoutNumber,
      type,
      workoutEffort: effort,
      lifts: [{
        lift: 'Squat',
        sets: [{ weight: 100, reps: 5, done: true, failed: false, skipped: false }],
      }],
    },
  };
}

function legacyWorkoutEntries({
  workoutNumber,
  effort = 'good',
  lifts = [],
  rest = false,
}) {
  const snapshot = {
    number: workoutNumber,
    type: rest ? 'rest' : 'training',
    workoutEffort: rest ? 'easy' : effort,
    lifts: lifts.map(({ lift, weight, reps, intensityRole }) => ({
      lift,
      intensityRole,
      sets: [{
        weight,
        reps,
        done: true,
        failed: false,
        skipped: false,
      }],
    })),
  };

  if (rest) {
    return [{
      cycle: 1,
      workoutNumber,
      restDay: true,
      completionOnly: true,
      workoutEffort: 'easy',
      smartDayType: SMART_DAY_TYPES.RECOVERY,
      workoutSnapshot: snapshot,
    }];
  }

  return lifts.map(({ lift, weight, reps, e1rm }) => ({
    cycle: 1,
    workoutNumber,
    lift,
    topWeight: weight,
    topReps: reps,
    e1rm: Number(e1rm) || weight * (1 + reps / 30),
    workoutEffort: effort,
    smartDayType: SMART_DAY_TYPES.TRAINING,
    workoutSnapshot: snapshot,
  }));
}

function expectLiftSetCounts(workout) {
  (workout.lifts || []).forEach(liftBlock => {
    expect(liftBlock.warmups.length + liftBlock.sets.length).toBeGreaterThan(0);

    if (workout.type === 'meet') {
      // Meet warm-ups and the three attempts are two separate complete
      // rows. Their combined item count is deliberately not padded to a
      // multiple of four.
      expect(liftBlock.warmups.length).toBeGreaterThan(0);
      expect(liftBlock.warmups.length).toBeLessThanOrEqual(4);
      expect(liftBlock.sets).toHaveLength(3);
      return;
    }

    const backoffs = liftBlock.sets.filter(set => set.labelKey === 'backoff');
    const fillsGrid = (liftBlock.warmups.length + liftBlock.sets.length) % 5 === 0;
    if (backoffs.length) expect(backoffs).toHaveLength(backoffs[0].reps - 2);
    else expect(fillsGrid).toBe(true);
    expect(liftBlock.smartPrescription?.completeGrid).toBe(fillsGrid);
  });
}

test('automatic TOO HARD counts explicit accessory failures but ignores untouched optional work', () => {
  const snapshot = {
    type: 'training',
    lifts: [{
      lift: 'Bench',
      sets: [{ done: true, failed: false, skipped: false }],
    }],
    accessories: [{
      name: 'Row',
      done: [false, true],
      failed: [false, true],
      skipped: [false, true],
    }],
  };

  expect(countFailedOrSkippedSetsFromSnapshot(snapshot)).toBe(1);
  expect(hasAutomaticTooHardWorkoutOutcome(snapshot)).toBe(true);
  expect(hasAutomaticTooHardWorkoutOutcome({
    ...snapshot,
    accessories: [{
      name: 'Row',
      done: [false, false],
      failed: [false, false],
      skipped: [false, false],
    }],
  })).toBe(false);
});

test('a legacy MAX set is normalized to the automatic TOO HARD outcome', () => {
  expect(hasAutomaticTooHardWorkoutOutcome({
    type: 'training',
    lifts: [{
      lift: 'Squat',
      sets: [{ done: true, effort: 'max' }],
    }],
  })).toBe(true);
});

test('the live ideal route starts with the exact intermediate W1 prescription', () => {
  const workout = generateCurrent();

  expect(workout.smartDecisionSummary).toMatchObject({
    dayType: SMART_DAY_TYPES.TRAINING,
    reason: SMART_DECISION_REASONS.IDEAL_ROUTE,
    readiness: {
      meetProjection: {
        available: true,
        minimumWorkoutNumber: 27,
        maximumWorkoutNumber: 27,
        label: 'C1W27',
        projectedByIdealRoute: true,
      },
    },
  });
  expect(workout.smartIdealRoute).toMatchObject({
    version: SMART_IDEAL_ROUTE_VERSION,
    workoutNumber: 1,
    athleteLevel: 'intermediate',
    stage: 'normal',
    phase: 'triple',
  });
  expect(workout.lifts.map(({ lift, intensityRole }) => [lift, intensityRole]))
    .toEqual([
      ['Squat', 'heavy'],
      ['Bench', 'light'],
    ]);

  const squat = workout.lifts[0];
  expect(squat.sets[0]).toMatchObject({
    labelKey: 'topSingle',
    reps: 1,
    precisePct: 0.925,
    weight: 139,
  });
  expect(squat.sets.slice(1).every(set => (
    set.labelKey === 'backoff' &&
    set.reps === 3 &&
    set.precisePct === 0.875
  ))).toBe(true);

  const bench = workout.lifts[1];
  expect(bench.sets[0]).toMatchObject({
    labelKey: 'topSet',
    reps: 5,
    precisePct: 0.825,
    weight: 82.5,
  });
  expect(bench.sets.slice(1).every(set => (
    set.labelKey === 'backoff' &&
    set.reps === 5 &&
    set.precisePct === 0.825 &&
    set.weight === 82
  ))).toBe(true);
  expectLiftSetCounts(workout);
});

test('GOOD completion advances to W2 and the current level changes the route immediately', () => {
  const w1 = generateCurrent();
  const history = completeWorkout([], w1);
  const intermediateW2 = generateCurrent({ history, currentIndex: 1 });
  const eliteW2 = generateCurrent({
    history,
    currentIndex: 1,
    athleteLevel: 'elite',
  });

  expect(intermediateW2.lifts.map(({ lift, intensityRole }) => [lift, intensityRole]))
    .toEqual([
      ['Deadlift', 'medium'],
      ['Bench', 'medium'],
    ]);
  expect(eliteW2.lifts.map(({ lift, intensityRole }) => [lift, intensityRole]))
    .toEqual([
      ['Deadlift', 'medium'],
      ['Bench', 'medium'],
      ['Squat', 'medium'],
    ]);
  expectLiftSetCounts(eliteW2);
});

test('an ideal rest remains part of the pristine GOOD route', () => {
  let history = [];
  const w1 = generateCurrent({ history, currentIndex: 0 });
  history = completeWorkout(history, w1);
  const w2 = generateCurrent({ history, currentIndex: 1 });
  history = completeWorkout(history, w2);
  const w3 = generateCurrent({ history, currentIndex: 2 });

  expect(w3.type).toBe('rest');
  expect(w3.smartIdealRoute).toMatchObject({
    workoutNumber: 3,
    stage: 'normal',
  });

  history = completeWorkout(history, w3);
  expect(isSmartIdealRoutePristine({ history, currentCycle: 1 })).toBe(true);
});

test('TOO HARD keeps the ideal route and inserts exactly one recovery day', () => {
  const w1 = generateCurrent();
  const history = completeWorkout([], w1, 'hard');
  const next = generateCurrent({ history, currentIndex: 1 });

  expect(isSmartIdealRoutePristine({ history, currentCycle: 1 })).toBe(false);
  expect(next).toMatchObject({
    number: 2,
    type: 'rest',
    smartIdealRoute: {
      workoutNumber: 2,
      transitionPending: true,
      adjustmentReason: 'too-hard-recovery',
      delayCreditsConsumed: 1,
    },
    smartDecisionSummary: {
      reason: SMART_DECISION_REASONS.IDEAL_ROUTE,
      readiness: {
        meetProjection: {
          label: 'C1W28',
          minimumWorkoutNumber: 28,
          maximumWorkoutNumber: 28,
          delayedByTooHardCount: 1,
          pendingTooHardDelayCount: 1,
        },
      },
    },
  });
});

test('explicit mixed-workout feedback controls the calendar while the failure remains recorded', () => {
  const first = generateCurrent();
  const history = completeWorkout([], first, 'good');
  const snapshot = history.at(-1).workoutSnapshot;
  const [failedSet, raisedSet] = snapshot.lifts.flatMap(block => block.sets);
  failedSet.failed = true;
  raisedSet.originalWeight = raisedSet.weight;
  raisedSet.weight += 2.5;
  snapshot.workoutEffortManuallyChosen = true;

  expect(countFailedOrSkippedSetsFromSnapshot(snapshot)).toBe(1);
  expect(generateCurrent({ history, currentIndex: 1 })).toMatchObject({
    number: 2,
    type: 'training',
    smartIdealRoute: { workoutNumber: 2 },
  });
});

test('multiple failed sets in one non-meet workout still add only one rest day', () => {
  const w1 = generateCurrent();
  let history = completeWorkoutWithFailures([], w1, { failedSetCount: 2 });
  const recovery = generateCurrent({ history, currentIndex: 1 });

  expect(recovery).toMatchObject({
    number: 2,
    type: 'rest',
    smartDayType: SMART_DAY_TYPES.RECOVERY,
    smartIdealRoute: {
      workoutNumber: 2,
      transitionPending: true,
      delayCreditsConsumed: 1,
    },
    smartDecisionSummary: {
      reason: SMART_DECISION_REASONS.IDEAL_ROUTE,
      readiness: {
        meetProjection: {
          label: 'C1W28',
          delayedByTooHardCount: 1,
        },
      },
    },
  });

  history = completeWorkout(history, recovery);
  const resumedRoute = generateCurrent({ history, currentIndex: 2 });
  expect(resumedRoute).toMatchObject({
    number: 3,
    type: 'training',
    smartIdealRoute: {
      workoutNumber: 2,
      delayCreditsConsumed: 0,
    },
  });
  expect(resumedRoute.smartIdealRoute.transitionPending).toBeUndefined();
  expect(resumedRoute.smartDayType).toBe(SMART_DAY_TYPES.TRAINING);

  const controlW2 = generateCurrent({
    history: completeWorkout([], w1, 'good'),
    currentIndex: 1,
  });
  const prescription = workout => (workout.lifts || []).map(liftBlock => ({
    lift: liftBlock.lift,
    intensityRole: liftBlock.intensityRole,
    sets: (liftBlock.sets || []).map(set => ({
      reps: set.reps,
      weight: set.weight,
      pct: set.pct,
    })),
  }));
  expect(prescription(resumedRoute)).toEqual(prescription(controlW2));
});

test('an explicitly failed accessory set earns the same single TOO HARD rest day', () => {
  const w1 = generateCurrent();
  const history = completeWorkoutWithFailures([], w1, {
    failedSetCount: 0,
    accessoryFailure: true,
  });
  const recovery = generateCurrent({ history, currentIndex: 1 });

  expect(recovery).toMatchObject({
    type: 'rest',
    smartIdealRoute: {
      transitionPending: true,
      adjustmentReason: 'too-hard-recovery',
      delayCreditsConsumed: 1,
    },
  });
  expect(recovery.smartDecisionSummary?.readiness?.meetProjection?.label)
    .toBe('C1W28');
});

test.each(['hard', 'good'])('a beginner keeps the planned W2 rest after %s feedback', effort => {
  const options = { athleteLevel: 'beginner' };
  const w1 = generateCurrent(options);
  let history = completeWorkout([], w1, effort);
  const rest = generateCurrent({ ...options, history, currentIndex: 1 });
  expect(rest).toMatchObject({
    number: 2, type: 'rest',
    smartIdealRoute: { workoutNumber: 2, delayCreditsConsumed: 0 },
  });
  expect(rest.smartIdealRoute.transitionPending).toBeUndefined();
  history = completeWorkout(history, rest);
  expect(generateCurrent({ ...options, history, currentIndex: 2 })).toMatchObject({
    number: 3, type: 'training', smartIdealRoute: { workoutNumber: 3 },
  });
});

test('failed work keeps an already planned rest on the route', () => {
  const failedRouteSnapshot = {
    number: 2,
    type: 'training',
    workoutEffort: 'tooMuch',
    smartIdealRoute: {
      version: 1,
      workoutNumber: 1,
      stage: 'normal',
      phase: 'triple',
    },
    lifts: [{
      lift: 'Squat',
      sets: [{ weight: 100, reps: 3, done: true, failed: true, skipped: false }],
    }],
  };
  const history = [
    legacyEntry({ workoutNumber: 1, effort: 'good' }),
    {
      cycle: 1,
      workoutNumber: 2,
      lift: 'Squat',
      workoutEffort: 'tooMuch',
      smartDayType: SMART_DAY_TYPES.TRAINING,
      workoutSnapshot: failedRouteSnapshot,
    },
  ];

  expect(shouldFollowSmartIdealRoute({
    history,
    currentCycle: 1,
    readiness: {
      recentFatigueScore: 1,
      recentFailedOrSkippedSetCount: 1,
    },
    nextRouteWorkout: getSmartIdealRouteWorkout({
      athleteLevel: 'beginner',
      workoutNumber: 2,
    }),
  })).toBe(true);

  const recovery = generateCurrent({
    history,
    currentIndex: 2,
    athleteLevel: 'beginner',
  });
  expect(recovery).toMatchObject({
    number: 3,
    type: 'rest',
    smartIdealRoute: {
      workoutNumber: 2,
      delayCreditsConsumed: 0,
    },
  });
});

test('TOO EASY before training changes neither the next row nor any later rest', () => {
  const w1 = generateCurrent();
  const easyHistory = completeWorkout([], w1, 'easy');
  const normalHistory = completeWorkout([], w1, 'good');
  const easy = generateCurrent({ history: easyHistory, currentIndex: 1 });
  const normal = generateCurrent({ history: normalHistory, currentIndex: 1 });
  expect(easy.smartIdealRoute).toEqual(normal.smartIdealRoute);
  expect(easy.smartDecisionSummary.readiness.meetProjection).toMatchObject({
    label: 'C1W27', acceleratedByTooEasyCount: 0, pendingTooEasyAccelerationCount: 0,
  });

  const continued = generateCurrent({ history: completeWorkout(easyHistory, easy, 'good'), currentIndex: 2 });
  expect(continued).toMatchObject({ type: 'rest', smartIdealRoute: { workoutNumber: 3 } });
});

test('TOO EASY before rest skips that rest and keeps all later route rows', () => {
  const w1 = generateCurrent();
  let history = completeWorkout([], w1, 'good');
  const w2 = generateCurrent({ history, currentIndex: 1 });
  history = completeWorkout(history, w2, 'easy');
  const w3 = generateCurrent({ history, currentIndex: 2 });
  expect(w3).toMatchObject({
    number: 3, type: 'training',
    smartIdealRoute: { workoutNumber: 4, skippedRouteWorkoutNumbers: [3] },
  });
  expect(w3.smartDecisionSummary.readiness.meetProjection.label).toBe('C1W26');
  history = completeWorkout(history, w3, 'good');
  const w4 = generateCurrent({ history, currentIndex: 3 });
  expect(w4).toMatchObject({ type: 'rest', smartIdealRoute: { workoutNumber: 5 } });
});

test('legacy unmarked work is valid evidence and starts at the first unresolved heavy row', () => {
  const history = [legacyEntry({ workoutNumber: 1, effort: 'good' })];
  const routeStartAtActualW2 = generateCurrent({ history, currentIndex: 1 });

  expect(shouldFollowSmartIdealRoute({
    history,
    currentCycle: 1,
    readiness: {
      recentFatigueScore: 0,
      recentFailedOrSkippedSetCount: 0,
    },
  })).toBe(true);
  expect(routeStartAtActualW2.number).toBe(2);
  expect(routeStartAtActualW2.smartIdealRoute).toMatchObject({
    workoutNumber: 4,
    stage: 'normal',
    phase: 'triple',
  });
});

test('legacy migration activates the route controller even while readiness still reports fatigue', () => {
  const history = [legacyEntry({ workoutNumber: 1, effort: 'hard' })];
  expect(shouldFollowSmartIdealRoute({
    history,
    currentCycle: 1,
    readiness: {
      recentFatigueScore: 1,
      recentFailedOrSkippedSetCount: 0,
    },
  })).toBe(true);

  expect(shouldFollowSmartIdealRoute({
    history,
    currentCycle: 1,
    readiness: {
      recentFatigueScore: 0,
      recentFailedOrSkippedSetCount: 1,
    },
  })).toBe(true);
});

test('a legacy user starts immediately regardless of how much unmarked history exists', () => {
  const history = [1, 2, 3, 4, 5].map(workoutNumber => (
    legacyEntry({ workoutNumber, effort: 'good' })
  ));

  expect(shouldFollowSmartIdealRoute({
    history,
    currentCycle: 1,
    readiness: {
      recentFatigueScore: 0,
      recentFailedOrSkippedSetCount: 0,
    },
  })).toBe(true);

  const rejoinedW6 = generateCurrent({ history, currentIndex: 5 });
  expect(rejoinedW6.number).toBe(6);
  expect(rejoinedW6.smartIdealRoute).toMatchObject({
    workoutNumber: 4,
    stage: 'normal',
  });
});

test('a beginner with only Squat evidence starts at the first unresolved Deadlift row', () => {
  let history = Array.from({ length: 33 }, (_, index) => (
    legacyEntry({
      workoutNumber: index + 1,
      effort: index === 32 ? 'hard' : 'good',
    })
  ));
  const projectedMeetLabels = [];
  let meet = null;

  for (let currentIndex = 33; currentIndex < 66; currentIndex += 1) {
    const workout = generateCurrent({
      history,
      currentIndex,
      athleteLevel: 'beginner',
    });

    if (currentIndex === 33) {
      expect(workout.number).toBe(34);
      expect(workout.smartIdealRoute).toMatchObject({
        workoutNumber: 3,
        stage: 'normal',
        phase: 'triple',
      });
      expect(workout.smartTrainingSelectionSummary?.reasonFlags).toContain(
        'ideal-route'
      );
      expect(workout.smartDecisionSummary?.readiness?.meetProjection).toMatchObject({
        currentWorkoutNumber: 34,
        minimumWorkoutNumber: 59,
        maximumWorkoutNumber: 59,
        minimumWorkoutsBeforeMeet: 25,
        projectedByIdealRoute: true,
      });
      expect(
        workout.smartDecisionSummary?.readiness?.meetProjection?.projectedBySimulation
      ).not.toBe(true);
    }

    const projection = workout.smartDecisionSummary?.readiness?.meetProjection;
    if (projection?.projectedByIdealRoute) {
      projectedMeetLabels.push(projection.label);
    }

    if (workout.type === 'meet') {
      meet = workout;
      break;
    }

    history = completeWorkout(history, workout, 'good');
  }

  expect(new Set(projectedMeetLabels)).toEqual(new Set(['C1W59']));
  expect(meet).toBeTruthy();
  expect(meet.number).toBe(59);
  expect(meet.smartIdealRoute).toMatchObject({
    workoutNumber: 27,
    stage: 'meet',
  });
});

test('a legacy beginner keeps planned rest after HARD and then resumes the ideal route', () => {
  let history = [
    ...legacyWorkoutEntries({
      workoutNumber: 17,
      effort: 'hard',
      lifts: [{ lift: 'Deadlift', weight: 42.5, reps: 4, e1rm: 48.1666666667, intensityRole: 'heavy' }],
    }),
    ...legacyWorkoutEntries({
      workoutNumber: 24,
      lifts: [{ lift: 'Deadlift', weight: 52.5, reps: 2, e1rm: 55, intensityRole: 'heavy' }],
    }),
    ...legacyWorkoutEntries({
      workoutNumber: 28,
      effort: 'hard',
      lifts: [{ lift: 'Bench', weight: 30, reps: 1, e1rm: 30, intensityRole: 'heavy' }],
    }),
    ...legacyWorkoutEntries({
      workoutNumber: 29,
      lifts: [{ lift: 'Squat', weight: 30, reps: 5, intensityRole: 'medium' }],
    }),
    ...legacyWorkoutEntries({ workoutNumber: 30, rest: true }),
    ...legacyWorkoutEntries({
      workoutNumber: 31,
      lifts: [{ lift: 'Deadlift', weight: 50, reps: 2, e1rm: 52.5, intensityRole: 'heavy' }],
    }),
    ...legacyWorkoutEntries({
      workoutNumber: 32,
      lifts: [{ lift: 'Bench', weight: 22.5, reps: 5, e1rm: 27.5, intensityRole: 'medium' }],
    }),
    ...legacyWorkoutEntries({
      workoutNumber: 33,
      effort: 'hard',
      lifts: [{ lift: 'Squat', weight: 37.5, reps: 3, e1rm: 42.5, intensityRole: 'heavy' }],
    }),
    ...legacyWorkoutEntries({
      workoutNumber: 34,
      effort: 'easy',
      lifts: [{ lift: 'Bench', weight: 17.5, reps: 5, e1rm: 20.4166666667, intensityRole: 'light' }],
    }),
  ];
  const legacyBeginnerOptions = {
    squat: 42.5,
    bench: 32.5,
    deadlift: 60,
    oneRMs: { Squat: 42.5, Bench: 32.5, Deadlift: 60 },
  };
  const deliveredRouteNumbers = [];
  const deliveredWorkoutTypes = [];
  let meet = null;

  for (let currentIndex = 34; currentIndex < 59; currentIndex += 1) {
    const workout = generateCurrent({
      history,
      currentIndex,
      athleteLevel: 'beginner',
      options: legacyBeginnerOptions,
    });
    deliveredRouteNumbers.push(workout.smartIdealRoute?.workoutNumber);
    deliveredWorkoutTypes.push(workout.type);

    if (currentIndex === 34) {
      expect(workout.number).toBe(35);
      expect(workout.smartIdealRoute).toMatchObject({
        workoutNumber: 15,
        stage: 'normal',
        phase: 'single',
      });
      expect(workout.lifts.map(block => [block.lift, block.intensityRole]))
        .toEqual([
          ['Squat', 'heavy'],
          ['Bench', 'medium'],
        ]);
      expect(workout.smartIdealRoute.transitionPending).toBeUndefined();
      expect(workout.smartTrainingSelectionSummary?.reasonFlags).not.toContain(
        'ideal-route-frequency-transition'
      );
      expect(workout.smartDecisionSummary?.readiness).toMatchObject({
        meetPlanWeakestLift: 'Deadlift',
        meetPlanWeakestPhase: 'second-attempt',
        meetProjection: { label: 'C1W48' },
      });
    }

    if (workout.type === 'meet') {
      meet = workout;
      break;
    }

    history = completeWorkout(
      history,
      workout,
      currentIndex === 34 ? 'hard' : 'good'
    );
  }

  expect(deliveredRouteNumbers).toEqual([
    15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 25, 26, 27,
  ]);
  expect(deliveredWorkoutTypes).toEqual([
    'training', 'rest', 'training', 'rest', 'training',
    'rest', 'rest', 'training', 'rest', 'training', 'rest', 'training', 'rest', 'meet',
  ]);
  expect(meet).toBeTruthy();
  expect(meet.number).toBe(48);
  expect(meet.smartIdealRoute).toMatchObject({
    workoutNumber: 27,
    stage: 'meet',
  });
  expect(meet.lifts.find(block => block.lift === 'Squat').warmups)
    .toEqual([
      { reps: 5, weight: 20, originalWeight: 20, done: false },
      { reps: 1, weight: 30, originalWeight: 30, done: false },
    ]);
  expect(meet.lifts.find(block => block.lift === 'Bench').warmups).toEqual([]);
  expect(meet.lifts.find(block => block.lift === 'Deadlift').warmups)
    .toEqual([
      { reps: 5, weight: 20, originalWeight: 20, done: false },
      { reps: 3, weight: 40, originalWeight: 40, done: false },
    ]);
});

test('adaptive recovery satisfies pending beginner route rests after a mid-cycle migration', () => {
  const routeSnapshot = ({
    number,
    routeNumber,
    type = 'training',
    effort = 'good',
    marked = true,
  }) => ({
    number,
    type,
    workoutEffort: type === 'rest' ? 'easy' : effort,
    smartIdealRoute: marked ? {
      version: 1,
      workoutNumber: routeNumber,
      athleteLevel: 'beginner',
      stage: 'normal',
      phase: routeNumber >= 15 ? 'single' : null,
    } : undefined,
    lifts: type === 'rest' ? [] : [{
      lift: 'Squat',
      sets: [{
        weight: 40,
        reps: 1,
        done: true,
        failed: false,
        skipped: false,
      }],
    }],
  });
  const entryFor = snapshot => ({
    cycle: 1,
    workoutNumber: snapshot.number,
    restDay: snapshot.type === 'rest',
    completionOnly: snapshot.type === 'rest',
    lift: snapshot.type === 'rest' ? undefined : 'Squat',
    workoutEffort: snapshot.workoutEffort,
    smartDayType: snapshot.type === 'rest'
      ? SMART_DAY_TYPES.RECOVERY
      : SMART_DAY_TYPES.TRAINING,
    workoutSnapshot: snapshot,
  });
  const history = [
    routeSnapshot({ number: 35, routeNumber: 17, effort: 'hard' }),
    routeSnapshot({ number: 36, routeNumber: 18, type: 'rest' }),
    routeSnapshot({ number: 37, routeNumber: 19, effort: 'hard' }),
    routeSnapshot({ number: 38, type: 'rest', marked: false }),
    routeSnapshot({ number: 39, routeNumber: 20, type: 'rest' }),
  ].map(entryFor);

  expect(getNextSmartIdealRouteWorkoutNumber({
    history,
    currentCycle: 1,
    athleteLevel: 'beginner',
  })).toBe(22);

  const w40 = generateCurrent({
    history,
    currentIndex: 39,
    athleteLevel: 'beginner',
    options: {
      squat: 42.5,
      bench: 32.5,
      deadlift: 60,
      oneRMs: { Squat: 42.5, Bench: 32.5, Deadlift: 60 },
    },
  });

  expect(w40).toMatchObject({
    number: 40,
    type: 'training',
    smartIdealRoute: {
      workoutNumber: 22,
      athleteLevel: 'beginner',
      stage: 'taper',
    },
  });
  expect(w40.lifts.map(({ lift, intensityRole }) => [lift, intensityRole]))
    .toEqual([
      ['Squat', 'heavy'],
      ['Bench', 'light'],
    ]);
});

test('an unmarked meet-type deviation still blocks the fixed route for the rest of the cycle', () => {
  const history = [
    legacyEntry({ workoutNumber: 1, type: 'meet', effort: 'good' }),
    legacyEntry({ workoutNumber: 2, type: 'training', effort: 'good' }),
  ];

  expect(shouldFollowSmartIdealRoute({
    history,
    currentCycle: 1,
    readiness: {
      recentFatigueScore: 0,
      recentFailedOrSkippedSetCount: 0,
    },
  })).toBe(false);
});

test('the pristine route reaches the double phase and keeps every generated grid full', () => {
  let history = [];

  for (let index = 0; index < 7; index += 1) {
    const workout = generateCurrent({ history, currentIndex: index });
    expectLiftSetCounts(workout);
    history = completeWorkout(history, workout);
  }

  const w8 = generateCurrent({ history, currentIndex: 7 });
  const heavy = w8.lifts.find(liftBlock => liftBlock.intensityRole === 'heavy');

  expect(w8.smartIdealRoute.phase).toBe('double');
  expect(heavy.sets[0]).toMatchObject({
    labelKey: 'topSingle',
    reps: 1,
    precisePct: 0.95,
  });
  expect(heavy.sets.slice(1).every(set => (
    set.reps === 3 && set.precisePct === 0.85
  ))).toBe(true);
  expectLiftSetCounts(w8);
});

test('normal heavy phase changes guarantee a 2.5 kg rise when the cycle cap allows it', () => {
  const topWeights = [1, 8, 15].map(workoutNumber => {
    const routeWorkout = getSmartIdealRouteWorkout({
      workoutNumber,
      athleteLevel: 'intermediate',
    });
    const workout = buildSmartIdealTrainingWorkout({
      sourceWorkout: { number: workoutNumber },
      routeWorkout,
      athleteLevel: 'intermediate',
      squat: 40,
      bench: 40,
      deadlift: 40,
      preparationMode: 'off',
    });

    return workout.lifts[0].sets[0].weight;
  });

  expect(topWeights).toEqual([37, 39.5, 40]);
});

test('C4W18 top single and backoffs use the confirmed real Bench 1RM', () => {
  const routeWorkout = getSmartIdealRouteWorkout({
    workoutNumber: 18,
    athleteLevel: 'intermediate',
  });
  const workout = buildSmartIdealTrainingWorkout({
    sourceWorkout: { number: 18 },
    routeWorkout,
    athleteLevel: 'intermediate',
    squat: 147.5,
    bench: 100,
    deadlift: 180,
    preparationMode: 'off',
  });
  const bench = workout.lifts.find(block => block.lift === 'Bench');
  const topSingle = bench.sets.find(set => set.labelKey === 'topSingle');
  const backoffs = bench.sets.filter(set => set.labelKey === 'backoff');

  expect(topSingle).toMatchObject({
    weight: 100,
    reps: 1,
    pct: 1,
    precisePct: 1,
  });
  expect(backoffs.length).toBeGreaterThan(0);
  expect(backoffs.every(set => (
    set.weight === 82.5 && set.pct === 0.825 && set.precisePct === 0.825
  ))).toBe(true);
});

test('beginner W22 keeps taper intensities and five-rep light work on a full grid', () => {
  const routeWorkout = getSmartIdealRouteWorkout({
    workoutNumber: 22,
    athleteLevel: 'beginner',
  });
  const workout = buildSmartIdealTrainingWorkout({
    sourceWorkout: { number: 40 },
    routeWorkout,
    athleteLevel: 'beginner',
    squat: 42.5,
    bench: 32.5,
    deadlift: 60,
    preparationMode: 'basicFirst',
  });
  const squat = workout.lifts.find(block => block.lift === 'Squat');
  const bench = workout.lifts.find(block => block.lift === 'Bench');

  expect(squat.warmups.map(({ weight, reps }) => ({ weight, reps })))
    .toEqual([
      { weight: 20, reps: 5 },
      { weight: 30, reps: 1 },
    ]);
  expect(squat.sets).toHaveLength(2);
  expect(squat.sets[0]).toMatchObject({
    weight: 38.5,
    reps: 1,
    pct: 0.9,
    precisePct: 0.9,
    prescribedPct: 0.9,
  });
  expect(squat.sets.slice(1)).toEqual(
    expect.arrayContaining(Array.from({ length: 1 }, () => expect.objectContaining({
      labelKey: 'backoff',
      weight: 29.5,
      reps: 3,
      precisePct: 0.70,
      prescribedPct: 0.70,
    })))
  );
  expect(squat.warmups.length + squat.sets.length).toBe(4);

  expect(bench.warmups).toHaveLength(0);
  expect(bench.sets.map(({ weight, reps }) => ({ weight, reps })))
    .toEqual(expect.arrayContaining([
      { weight: 26, reps: 3 },
      ...Array.from({ length: 3 }, () => ({ weight: 19.5, reps: 5 })),
    ]));
  expect(bench.warmups.length + bench.sets.length).toBe(4);
});

test('beginner W24 uses a useful five-column deadlift ladder and preserves the prescribed taper percentage', () => {
  const routeWorkout = getSmartIdealRouteWorkout({
    workoutNumber: 24,
    athleteLevel: 'beginner',
  });
  const workout = buildSmartIdealTrainingWorkout({
    sourceWorkout: { number: 42 },
    routeWorkout,
    athleteLevel: 'beginner',
    squat: 42.5,
    bench: 32.5,
    deadlift: 60,
    preparationMode: 'basicFirst',
  });
  const deadlift = workout.lifts.find(block => block.lift === 'Deadlift');

  expect(deadlift.warmups.map(({ weight, reps }) => ({ weight, reps })))
    .toEqual([
      { weight: 20, reps: 5 },
      { weight: 40, reps: 3 },
    ]);
  expect(deadlift.sets).toHaveLength(2);
  expect(deadlift.sets[0]).toMatchObject({
    weight: 54,
    reps: 1,
    pct: 0.9,
    precisePct: 0.9,
    prescribedPct: 0.9,
  });
  expect(deadlift.sets[1]).toMatchObject({
    labelKey: 'backoff',
    weight: 42,
    reps: 3,
    precisePct: 0.70,
    prescribedPct: 0.70,
  });
  expect(deadlift.warmups.length + deadlift.sets.length).toBe(4);

  expect(workout.lifts.map(block => block.lift)).toEqual(['Deadlift']);
});

test('C4W22 preserves intermediate taper weights in five-column grids', () => {
  const routeWorkout = getSmartIdealRouteWorkout({
    workoutNumber: 22,
    athleteLevel: 'intermediate',
  });
  const workout = buildSmartIdealTrainingWorkout({
    sourceWorkout: { number: 22 },
    routeWorkout,
    athleteLevel: 'intermediate',
    squat: 147.5,
    bench: 100,
    deadlift: 180,
    preparationMode: 'off',
  });
  const squat = workout.lifts.find(block => block.lift === 'Squat');
  const bench = workout.lifts.find(block => block.lift === 'Bench');

  expect(squat.warmups.map(({ weight, reps }) => ({ weight, reps })))
    .toEqual([
      { weight: 20, reps: 5 },
      { weight: 70, reps: 3 },
      { weight: 110, reps: 1 },
    ]);
  expect(squat.sets[0]).toMatchObject({
    labelKey: 'topSingle',
    weight: 133,
    reps: 1,
    prescribedPct: 0.9,
  });
  expect(squat.sets.slice(1)).toEqual(
    Array.from({ length: 1 }, () => expect.objectContaining({
      labelKey: 'backoff',
      weight: 103.5,
      reps: 3,
      prescribedPct: 0.70,
    }))
  );
  expect(squat.warmups.length + squat.sets.length).toBe(5);

  expect(bench.warmups.map(({ weight, reps }) => ({ weight, reps })))
    .toEqual([
      { weight: 20, reps: 5 },
      { weight: 70, reps: 3 },
    ]);
  expect(bench.sets[0]).toMatchObject({
    labelKey: 'topTriple', weight: 80, reps: 3, prescribedPct: 0.8,
  });
  expect(bench.sets.slice(1)).toEqual(
    Array.from({ length: 3 }, () => expect.objectContaining({
      labelKey: 'backoff', weight: 60, reps: 5, prescribedPct: 0.60,
    }))
  );
  expect(bench.warmups.length + bench.sets.length).toBe(6);
});

test('beginner W25 uses the minimum taper volume needed to fill its grid', () => {
  const routeWorkout = getSmartIdealRouteWorkout({
    workoutNumber: 25,
    athleteLevel: 'beginner',
  });
  const workout = buildSmartIdealTrainingWorkout({
    sourceWorkout: { number: 25 },
    routeWorkout,
    athleteLevel: 'beginner',
    squat: 42.5,
    bench: 35,
    deadlift: 60,
    preparationMode: 'off',
  });
  const bench = workout.lifts[0];

  expect(bench.lift).toBe('Bench');
  expect(bench.warmups.length + bench.sets.length).toBe(5);
  expect(bench.sets.length).toBeGreaterThanOrEqual(3);
  expect(bench.sets.length).toBeLessThanOrEqual(7);
  bench.sets.forEach(set => {
    expect(set).toMatchObject({
      labelKey: 'workSets',
      reps: 3,
      prescribedPct: 0.70,
    });
    expect(Math.abs(set.weight - 35 * 0.70)).toBeLessThanOrEqual(1.25);
  });
});

test('every ideal-route taper day preserves its role dose and reduced grid volume from 10kg through 1000kg', () => {
  const taperDose = {
    heavy: { topReps: 1, topPct: 0.90, volumeReps: 3, volumePct: 0.70 },
    medium: { topReps: 2, topPct: 0.85, volumeReps: 4, volumePct: 0.65 },
    light: { topReps: 3, topPct: 0.80, volumeReps: 5, volumePct: 0.60 },
  };
  SMART_IDEAL_LEVELS.forEach(athleteLevel => {
    for (let workoutNumber = 22; workoutNumber <= 25; workoutNumber += 1) {
      const routeWorkout = getSmartIdealRouteWorkout({
        workoutNumber,
        athleteLevel,
      });
      if (routeWorkout.type !== 'training') continue;

      for (let realOneRM = 10; realOneRM <= 1000; realOneRM += 2.5) {
        const workout = buildSmartIdealTrainingWorkout({
          sourceWorkout: { number: workoutNumber },
          routeWorkout,
          athleteLevel,
          squat: realOneRM,
          bench: realOneRM,
          deadlift: realOneRM,
          preparationMode: 'off',
        });

        workout.lifts.forEach(liftBlock => {
          const warmups = liftBlock.warmups || [];
          const workSets = liftBlock.sets || [];
          const diagnostic = {
            athleteLevel,
            workoutNumber,
            realOneRM,
            lift: liftBlock.lift,
          };

          if (workSets[0].labelKey === 'workSets') expect((warmups.length + workSets.length) % 5).toBe(0);
          warmups.forEach(warmup => {
            expect({
              ...diagnostic,
              warmupWeight: warmup.weight,
              isTenKgMultiple: Number(warmup.weight) % 10 === 0,
              belowTarget: Number(warmup.weight) <= Number(workSets[0]?.weight) * 0.90,
            }).toMatchObject({
              isTenKgMultiple: true,
              belowTarget: true,
            });
          });
          expect({
            ...diagnostic,
            safeWarmupJumps: warmupLoadJumpsNeverIncrease(
              warmups.map(warmup => warmup.weight),
              Number(workSets[0]?.weight) || 0,
          { allowLargerFinalJump: true }
            ),
          }).toMatchObject({ safeWarmupJumps: true });

          const dose = taperDose[liftBlock.intensityRole];
          const topSets = workSets.filter(set => set.labelKey.startsWith('top'));
          const volumeSets = workSets.filter(set => (
            set.labelKey === 'backoff' || set.labelKey === 'workSets'
          ));
          if (volumeSets[0].labelKey === 'backoff') expect(volumeSets).toHaveLength(volumeSets[0].reps - 2);
          else expect(volumeSets.length).toBeGreaterThanOrEqual(3);
          expect(volumeSets.length).toBeLessThanOrEqual(7);
          expect(topSets.length).toBeLessThanOrEqual(1);
          topSets.forEach(set => {
            expect(set).toMatchObject({
              reps: dose.topReps,
              prescribedPct: dose.topPct,
            });
          });
          volumeSets.forEach(set => {
            expect({
              ...diagnostic,
              labelKey: set.labelKey,
              reps: set.reps,
              prescribedPct: set.prescribedPct,
              barbellRoundedNearTarget: Math.abs(
                Number(set.weight) - realOneRM * dose.volumePct
              ) <= 1.25,
            }).toMatchObject({
              labelKey: topSets.length ? 'backoff' : 'workSets',
              reps: dose.volumeReps,
              prescribedPct: dose.volumePct,
              barbellRoundedNearTarget: true,
            });
          });
        });
      }
    }
  });
}, 15000);

test.each(['beginner', 'intermediate', 'advanced', 'elite'])(
  '%s uses exactly the smallest allowed volume count that completes each five-column grid',
  athleteLevel => {
    const workouts = generateWorkoutsForTrainingModel(TRAINING_MODELS.SMART, {
      ...baseOptions,
      athleteLevel,
    });

    workouts.slice(0, 27).filter(workout => workout.type === 'training')
      .forEach(workout => {
        workout.lifts.forEach(liftBlock => {
          const minimum = 3;
          const maximum = 7;
          const topCount = liftBlock.sets.filter(set => (
            set.labelKey.startsWith('top')
          )).length;
          const volumeSets = liftBlock.sets.filter(set => (
            set.labelKey === 'backoff' || set.labelKey === 'workSets'
          ));
          const expectedCount = topCount ? volumeSets[0].reps - 2 : Array.from(
            { length: maximum - minimum + 1 },
            (_, index) => minimum + index
          ).find(count => (
            (liftBlock.warmups.length + topCount + count) % 5 === 0
          ));

          expect(volumeSets).toHaveLength(expectedCount);
          expect(volumeSets.every(set => (
            set.labelKey === (topCount ? 'backoff' : 'workSets')
          ))).toBe(true);
        });
      });
  }
);

test.each(['beginner', 'intermediate', 'advanced', 'elite'])(
  '%s live route preserves dose, barbell, grid and Bench/Row invariants through the meet',
  athleteLevel => {
    let history = [];

    for (let index = 0; index < 27; index += 1) {
      const workout = generateCurrent({
        history,
        currentIndex: index,
        athleteLevel,
        options: { accessoryMode: 'standard' },
      });

      expectLiftSetCounts(workout);
      const rows = (workout.accessories || []).filter(item => item.key === 'row');
      const needsRow = workout.type === 'training' && workout.lifts.some(block => block.lift === 'Bench');
      expect(rows).toHaveLength(needsRow ? 1 : 0);
      if (workout.type === 'training' && workout.smartIdealRoute?.stage === 'taper') {
        expect(workout.accessories).toEqual(rows);
        rows.forEach(row => {
          expect(row.reps).toBe(5);
          expect(row.weights).toHaveLength(4);
          row.weights.forEach(weight => {
            expect(weight % 0.5).toBe(0);
            // Light Row is half of the 25% source load, with rounding at
            // both stages. The total rounding error is at most 0.375 kg.
            expect(Math.abs(weight - workout.smartLoadMaxes.Deadlift * 0.125)).toBeLessThanOrEqual(0.375 + 1e-8);
          });
        });
      }
      if (workout.type !== 'training') expect(workout.accessories).toEqual([]);

      (workout.lifts || []).forEach(liftBlock => {
        const workSets = liftBlock.sets || [];
        const highestWorkWeight = Math.max(
          0,
          ...workSets.map(set => Number(set.weight) || 0)
        );

        [...(liftBlock.warmups || []), ...workSets].forEach(item => {
          expect((Number(item.weight) || 0) / (workout.type === 'meet' ? 2.5 : 0.5)).toBeCloseTo(
            Math.round((Number(item.weight) || 0) / (workout.type === 'meet' ? 2.5 : 0.5)),
            8
          );
        });
        (liftBlock.warmups || []).forEach(warmup => {
          expect(Number(warmup.weight)).toBeLessThan(highestWorkWeight);
          expect((Number(warmup.weight) || 0) % 10).toBe(0);
        });
        expect(warmupLoadJumpsNeverIncrease(
          (liftBlock.warmups || []).map(warmup => warmup.weight),
          Number(workSets[0]?.weight) || 0,
          { allowLargerFinalJump: true }
        )).toBe(true);

        if (workout.smartIdealRoute?.stage === 'normal') {
          const volumeSets = workSets.filter(set => (
            set.labelKey === 'backoff' || set.labelKey === 'workSets'
          ));
          if (volumeSets[0].labelKey === 'backoff') expect(volumeSets).toHaveLength(volumeSets[0].reps - 2);
          else expect(volumeSets.length).toBeGreaterThanOrEqual(3);
          expect(volumeSets.length).toBeLessThanOrEqual(7);
        }

        if (workout.smartIdealRoute?.stage === 'taper') {
          const volumeSets = workSets.filter(set => (
            set.labelKey === 'backoff' || set.labelKey === 'workSets'
          ));
          if (volumeSets[0].labelKey === 'backoff') expect(volumeSets).toHaveLength(volumeSets[0].reps - 2);
          else expect(volumeSets.length).toBeGreaterThanOrEqual(3);
          expect(volumeSets.length).toBeLessThanOrEqual(7);
        }

        if (
          workout.smartIdealRoute?.stage === 'taper' &&
          liftBlock.intensityRole === 'heavy' &&
          liftBlock.lift !== 'Bench'
        ) {
          expect(workSets[0]).toMatchObject({
            labelKey: 'topSingle',
            reps: 1,
            precisePct: 0.9,
          });
          expect(workSets).toHaveLength(2);
          workSets.slice(1).forEach(set => {
            expect(set).toMatchObject({
              labelKey: 'backoff',
              reps: 3,
              precisePct: 0.70,
            });
          });
        }
      });

      if (workout.type === 'meet') {
        expect(workout.smartDecisionSummary?.readiness?.meetPlanReady).toBe(true);
        workout.lifts.forEach(liftBlock => {
          const weights = liftBlock.sets.map(set => Number(set.weight));
          expect(weights[0]).toBeLessThan(weights[1]);
          expect(weights[1]).toBeLessThan(weights[2]);
        });
      }

      history = completeWorkout(history, workout);
    }
  }
);

test('elite ideal route reaches W27 meet and requires one post-meet recovery workout', () => {
  let history = [];

  for (let index = 0; index < 27; index += 1) {
    const workout = generateCurrent({
      history,
      currentIndex: index,
      athleteLevel: 'elite',
    });

    if (index === 26) {
      expect(workout.type).toBe('meet');
      expect(workout.smartIdealRoute).toMatchObject({
        stage: 'meet',
        postMeetRecoveryTarget: 1,
        nextCycleWorkout: 29,
      });
      expectLiftSetCounts(workout);
    }

    history = completeWorkout(history, workout);
  }

  expect(isSmartCycleCompleteAfterHistory(history, 1)).toBe(false);

  for (let index = 27; index < 28; index += 1) {
    const recovery = generateCurrent({
      history,
      currentIndex: index,
      athleteLevel: 'elite',
    });
    expect(recovery.type).toBe('rest');
    expect(recovery.smartIdealRoute).toMatchObject({
      stage: 'post-meet',
      postMeetRecoveryTarget: 1,
    });
    history = completeWorkout(history, recovery);
    expect(isSmartCycleCompleteAfterHistory(history, 1)).toBe(true);
  }
});

test('W27 remains the meet when readiness diagnostics are incomplete', () => {
  const history = Array.from({ length: 26 }, (_, index) => ({
    cycle: 1,
    workoutNumber: index + 1,
    workoutEffort: 'good',
    smartDayType: SMART_DAY_TYPES.TRAINING,
    workoutSnapshot: {
      number: index + 1,
      type: 'training',
      workoutEffort: 'good',
      smartIdealRoute: {
        version: 1,
        workoutNumber: index + 1,
        stage: index < 21 ? 'normal' : 'taper',
      },
      lifts: [],
      sets: [],
    },
  }));
  const w27 = generateCurrent({
    history,
    currentIndex: 26,
    options: { skipMeetProjectionSimulation: true },
  });

  expect(w27.smartDecisionSummary?.readiness?.meetPlanReady).toBe(false);
  expect(w27.type).toBe('meet');
  expect(w27.number).toBe(27);
  expect(w27.smartIdealRoute).toMatchObject({
    workoutNumber: 27,
    stage: 'meet',
  });
});


function beginnerMeetCycleDay(index) {
  if (index < 21) return [0, 2, 4].includes(index % 7) ? 'training' : 'rest';
  return ['training', 'rest', 'training', 'rest', 'training', 'rest', 'meet', 'rest'][index - 21];
}

test.each(['standard', 'practical', 'beginnerSquat', 'squatPriority'])(
  'beginner %s completes the new calendar across save/reload boundaries', trainingFocus => {
    let history = [];
    for (let currentIndex = 0; currentIndex < 29; currentIndex += 1) {
      const workout = generateCurrent({ history: JSON.parse(JSON.stringify(history)), currentIndex,
        athleteLevel: 'beginner', options: { trainingFocus } });
      expect(workout.number).toBe(currentIndex + 1);
      expect(workout.type).toBe(beginnerMeetCycleDay(currentIndex));
      if (workout.type === 'training') expectLiftSetCounts(workout);
      history = completeWorkout(history, workout);
      expect(isSmartCycleCompleteAfterHistory(history, 1)).toBe(currentIndex === 28);
    }
  }
);

function previousBeginnerPlan(trainingFocus) {
  return Array.from({ length: 28 }, (_, index) => {
    const number = index + 1;
    const routeWorkout = getSmartIdealRouteWorkout({ athleteLevel: 'beginner', workoutNumber: number, trainingFocus });
    const workout = routeWorkout.type === 'training'
      ? buildSmartIdealTrainingWorkout({ ...baseOptions, sourceWorkout: { number }, routeWorkout, athleteLevel: 'beginner' })
      : { number, type: routeWorkout.type, lifts: [], smartIdealRoute: { ...routeWorkout, athleteLevel: 'beginner' } };
    return { ...workout, smartIdealRoute: { ...workout.smartIdealRoute, version: 3 } };
  });
}

test.each(['standard', 'practical', 'beginnerSquat', 'squatPriority'])(
  'an existing %s beginner at W15 keeps history and started work, then finishes the remaining route', trainingFocus => {
    const saved = previousBeginnerPlan(trainingFocus);
    let history = [];
    saved.slice(0, 14).forEach(workout => { history = completeWorkout(history, workout); });
    const historyBefore = JSON.stringify(history);
    saved[14].lifts[0].sets[0].done = true;
    saved[14].lifts[0].sets[0].weight += 2.5;
    const generated = generateWorkoutsForTrainingModel('smart', { ...baseOptions, athleteLevel: 'beginner',
      trainingFocus, history, currentIndex: 14 });
    const merged = mergeGeneratedWorkoutStructure(saved, generated, history, 1);
    expect(merged[14]).toEqual(saved[14]);
    expect(JSON.stringify(history)).toBe(historyBefore);
    expect(merged.slice(0, 14)).toEqual(history.filter(entry => entry.completionOnly || entry.lift === entry.workoutSnapshot.lifts[0]?.lift).map(entry => entry.workoutSnapshot));
    history = completeWorkout(history, merged[14]);
    for (let currentIndex = 15; currentIndex < 29; currentIndex += 1) {
      const workout = generateCurrent({ history, currentIndex, athleteLevel: 'beginner', options: { trainingFocus } });
      expect(workout.number).toBe(currentIndex + 1);
      expect(workout.type).toBe(beginnerMeetCycleDay(currentIndex));
      history = completeWorkout(history, workout);
    }
    expect(isSmartCycleCompleteAfterHistory(history, 1)).toBe(true);
  }
);


test('a started older beginner taper session is never duplicated by the new spacing day', () => {
  const saved = previousBeginnerPlan('standard');
  let history = [];
  saved.slice(0, 24).forEach(workout => { history = completeWorkout(history, workout); });
  saved[24].lifts[0].warmups[0].done = true;
  const generated = generateWorkoutsForTrainingModel('smart', {
    ...baseOptions, athleteLevel: 'beginner', history, currentIndex: 24, inProgressWorkout: saved[24],
  });
  const merged = mergeGeneratedWorkoutStructure(saved, generated, history, 1);
  expect(merged[24]).toEqual(saved[24]);
  expect(merged.slice(24, 28).map(workout => workout.type)).toEqual(['training', 'rest', 'meet', 'rest']);
  expect(generated[24].smartDecisionSummary.readiness.meetProjection.label).toBe('C1W27');
});


test('the beginner calendar forecast uses the same 29-day meet cycle without changing history', () => {
  const history = [];
  const forecast = projectNextSmartCalendarCycle({ ...baseOptions, athleteLevel: 'beginner', history, currentIndex: 0 });
  expect(forecast.map(workout => workout.type)).toEqual(Array.from({ length: 29 }, (_, index) => beginnerMeetCycleDay(index)));
  expect(history).toEqual([]);
});

test('precise rolling e1RM changes future Smart loads without changing started or completed sets', () => {
  const oneRMs = { Squat: 100, Bench: 75, Deadlift: 125 };
  const options = { ...baseOptions, squat: 100, bench: 75, deadlift: 125, oneRMs,
    currentIndex: 0, athleteLevel: 'intermediate', skipMeetProjectionSimulation: true };
  const original = generateWorkoutsForTrainingModel('smart', { ...options, history: [] });
  const higher = generateWorkoutsForTrainingModel('smart', {
    ...options, history: [{ cycle: 0, workoutNumber: 12, lift: 'Squat',
      topWeight: 100, topReps: 3, e1rm: 110 }],
  });
  expect(higher[0].smartLoadMaxes.Squat).toBeCloseTo(110);
  expect(higher[0].lifts.find(block => block.lift === 'Squat').sets[0].weight)
    .toBeGreaterThan(original[0].lifts.find(block => block.lift === 'Squat').sets[0].weight);
  const saved = JSON.parse(JSON.stringify(original));
  saved[0].lifts[0].sets[0].done = true;
  expect(mergeGeneratedWorkoutStructure(saved, higher, [], 1)[0].lifts).toEqual(saved[0].lifts);
  const completed = { ...saved[0], completed: true };
  expect(mergeGeneratedWorkoutStructure(saved, higher, [{ cycle: 1, workoutNumber: 1,
    workoutSnapshot: completed }], 1)[0]).toEqual(completed);
  expect(oneRMs).toEqual({ Squat: 100, Bench: 75, Deadlift: 125 });
});

test('untouched meet uses updated e1RM while a started legacy meet survives save and regeneration', () => {
  const options = { ...baseOptions, currentIndex: 26, history: [], oneRMs: {
    Squat: 150, Bench: 100, Deadlift: 200,
  }, athleteLevel: 'intermediate', skipMeetProjectionSimulation: true };
  const previous = generateWorkoutsForTrainingModel('smart', options);
  const upgraded = generateWorkoutsForTrainingModel('smart', {
    ...options, e1RMs: { Squat: 160, Bench: 110, Deadlift: 210 },
  });
  const meetIndex = upgraded.findIndex(workout => workout.type === 'meet');
  expect(meetIndex).toBeGreaterThanOrEqual(0);
  expect(upgraded[meetIndex].meetAttemptBasis).toBe('e1rm');
  expect(upgraded[meetIndex].lifts[0].sets.map(set => set.weight)).toEqual([145, 152.5, 160]);
  expect(mergeGeneratedWorkoutStructure(previous, upgraded, [], 1)[meetIndex].lifts)
    .toEqual(upgraded[meetIndex].lifts);
  const saved = JSON.parse(JSON.stringify(previous));
  delete saved[meetIndex].meetAttemptBasis;
  saved[meetIndex].lifts[0].sets[0].done = true;
  expect(mergeGeneratedWorkoutStructure(saved, upgraded, [], 1)[meetIndex].lifts)
    .toEqual(saved[meetIndex].lifts);
});

test.each(SMART_IDEAL_LEVELS.flatMap(athleteLevel =>
  ['standard', 'practical', 'beginnerSquat'].map(trainingFocus => ({ athleteLevel, trainingFocus }))
))('$athleteLevel/$trainingFocus generates the reduced Bench taper through the real selection pipeline', ({ athleteLevel, trainingFocus }) => {
  let history = [];
  const taperBench = [];
  for (let currentIndex = 0; currentIndex < 28; currentIndex += 1) {
    const workout = generateCurrent({ history, currentIndex, athleteLevel,
      options: { trainingFocus, bench: 104 } });
    if (workout.type === 'training' && workout.smartIdealRoute?.stage === 'taper') {
      const bench = workout.lifts.find(block => block.lift === 'Bench');
      if (bench) {
        taperBench.push(workout.smartIdealRoute.workoutNumber);
        if (workout.smartIdealRoute.workoutNumber === 25) {
          expect(bench.sets.length).toBeGreaterThanOrEqual(3);
          expect(bench.sets.length).toBeLessThanOrEqual(7);
          expect((bench.warmups.length + bench.sets.length) % 5).toBe(0);
          bench.sets.forEach(set => {
            expect(set).toMatchObject({ labelKey: 'workSets', reps: 3, prescribedPct: 0.7 });
            expect(Math.abs(set.weight - workout.smartLoadMaxes.Bench * 0.7)).toBeLessThanOrEqual(1.25);
          });
        }
      }
    }
    history = completeWorkout(history, workout);
    if (workout.type === 'meet') break;
  }
  expect(taperBench).toEqual([22, 25]);
});

test('upgrading a taper preserves started and completed legacy Bench work, replacing only untouched plans', () => {
  const options = { ...baseOptions, athleteLevel: 'intermediate', bench: 100 };
  const generated = generateWorkoutsForTrainingModel('smart', options);
  const saved = JSON.parse(JSON.stringify(generated));
  // Representative previous prescriptions, without any real user history.
  const middle = saved[22];
  middle.lifts.push({ lift: 'Bench', role: 'secondary', warmups: [],
    sets: [{ labelKey: 'topDouble', weight: 85, originalWeight: 85, reps: 2, done: false }] });
  const finalBench = saved[24].lifts[0];
  finalBench.sets = [{ labelKey: 'topSingle', weight: 90, originalWeight: 90, reps: 1, done: false },
    ...finalBench.sets.map(set => ({ ...set, labelKey: 'backoff' }))];
  const merged = mergeGeneratedWorkoutStructure(saved, generated, [], 1);
  expect(merged[22].lifts.map(block => block.lift)).toEqual(['Deadlift']);
  expect(merged[24].lifts[0].sets.every(set => set.labelKey === 'workSets')).toBe(true);

  finalBench.sets[0].done = true;
  finalBench.sets[0].weight = 87.5;
  expect(mergeGeneratedWorkoutStructure(saved, generated, [], 1)[24]).toEqual(saved[24]);
  middle.lifts[0].warmups[0].done = true;
  expect(mergeGeneratedWorkoutStructure(saved, generated, [], 1)[22]).toEqual(middle);
  const history = completeWorkout([], middle);
  const before = JSON.stringify(history);
  expect(mergeGeneratedWorkoutStructure(saved, generated, history, 1)[22])
    .toEqual(history[0].workoutSnapshot);
  expect(JSON.stringify(history)).toBe(before);
});

test('half-kilogram training precision applies at every level and focus, while warmups stay on ten kilograms', () => {
  for (const athleteLevel of ['beginner', 'intermediate', 'advanced', 'elite']) {
    for (const trainingFocus of ['standard', 'practical', 'beginnerSquat']) {
      for (let workoutNumber = 1; workoutNumber <= 27; workoutNumber += 1) {
        const routeWorkout = getSmartIdealRouteWorkout({ athleteLevel, trainingFocus, workoutNumber });
        if (routeWorkout.type !== 'training') continue;
        const workout = buildSmartIdealTrainingWorkout({ routeWorkout, athleteLevel,
          squat: 157.5, bench: 104, deadlift: 184, accessoryMode: 'standard' });
        workout.lifts.forEach(block => {
          expectLiftSetCounts({ lifts: [block] });
          block.sets.forEach(set => expect(set.weight % 0.5).toBe(0));
          block.warmups.forEach(set => {
            expect(set.weight % 10).toBe(0);
            expect(set.weight).toBeLessThan(block.sets[0].weight);
          });
        });
      }
    }
  }
});

test('80% of a 104 kg training basis is 83 kg, and regeneration preserves existing manual, started and completed work', () => {
  const routeWorkout = { type: 'training', stage: 'normal', phase: 'triple', workoutNumber: 1,
    lifts: [{ lift: 'Bench', intensityRole: 'medium', prescription: { reps: 3, pct: 0.8, minimumSetCount: 2 } }] };
  const fresh = buildSmartIdealTrainingWorkout({ routeWorkout, bench: 104, squat: 157.5, deadlift: 184 });
  expect(fresh.lifts[0].sets[0].weight).toBe(83);
  const old = structuredClone(fresh);
  old.lifts[0].sets[0] = { ...old.lifts[0].sets[0], weight: 82.5, originalWeight: 82.5 };
  expect(mergeGeneratedWorkoutStructure([old], [fresh], [], 1)[0].lifts[0].sets[0].weight).toBe(83);
  const manual = structuredClone(old);
  Object.assign(manual.lifts[0].sets[0], { weight: 81.5, adjustedFromOriginal: true });
  expect(mergeGeneratedWorkoutStructure([manual], [fresh], [], 1)[0].lifts[0].sets[0]).toEqual(manual.lifts[0].sets[0]);
  const started = structuredClone(old);
  started.lifts[0].warmups[0].done = true;
  expect(mergeGeneratedWorkoutStructure([started], [fresh], [], 1)[0].lifts[0].sets[0].weight).toBe(82.5);
  const completed = { ...old, completed: true };
  expect(mergeGeneratedWorkoutStructure([completed], [fresh], [], 1)[0]).toBe(completed);
});

test('repeated easy ratings keep Superhuman recovery on days seven and fourteen after reload', () => {
  let history = [];
  for (let currentIndex = 0; currentIndex < 15; currentIndex++) {
    const workout = generateCurrent({ history, currentIndex, athleteLevel: 'superhuman' });
    expect(workout.type).toBe((currentIndex + 1) % 7 === 0 ? 'rest' : 'training');
    expect(workout.smartIdealRoute.workoutNumber).toBe(currentIndex + 1);
    history = JSON.parse(JSON.stringify(completeWorkout(history, workout, 'easy')));
  }
});

test('switching to squat priority protects completed days and a started deadlift workout', () => {
  const options = { ...baseOptions, athleteLevel: 'beginner' };
  const old = generateWorkoutsForTrainingModel('smart', options);
  const next = generateWorkoutsForTrainingModel('smart', { ...options, trainingFocus: 'squatPriority' });
  old[2].lifts[0].sets[0].done = true;
  const merged = applyAccessoryPlanToWorkouts(old, next, new Set([1, 2]), 3);
  expect(merged.slice(0, 3)).toEqual(old.slice(0, 3));
  expect(merged[4].lifts.map(block => block.lift)).toEqual(['Bench', 'Squat']);
});

describe('Beginner five-rep rounding plateau', () => {
  function series(trainingFocus, training = 2.5) {
    const options = { squat: 50, bench: 35, deadlift: 65, trainingFocus, weightRounding: { training, meet: 2.5 } };
    let history = [];
    const tops = [];
    for (let currentIndex = 0; currentIndex < 21; currentIndex++) {
      const workout = generateCurrent({ athleteLevel: 'beginner', options, currentIndex, history });
      const top = workout.lifts?.find(item => item.lift === 'Bench')?.sets[0];
      if (top?.reps >= 5) tops.push([top.weight, top.reps]);
      history = completeWorkout(history, workout);
    }
    return tops;
  }

  test.each(['standard', 'practical', 'squatPriority'])('%s adds one rep only on the third match', focus => {
    expect(series(focus)).toEqual([[30, 5], [30, 5], [30, 6]]);
    expect(series(focus, 0.5).map(([, reps]) => reps)).toEqual([5, 5, 5]);
  });

  test('only credits successful matching sessions in this cycle without intervening setbacks', () => {
    const make = (workoutNumber, history = [], currentCycle = 1) => buildSmartIdealTrainingWorkout({
      athleteLevel: 'beginner', squat: 50, bench: 35, deadlift: 65,
      routeWorkout: getSmartIdealRouteWorkout({ athleteLevel: 'beginner', workoutNumber }),
      history, currentCycle, weightRounding: { training: 2.5, meet: 2.5 },
    });
    const reps = (history, cycle) => make(15, history, cycle).lifts.find(b => b.lift === 'Bench').sets[0].reps;
    const history = [1, 8, 12].reduce((h, n) => completeWorkout(h, make(n)), []);
    expect(reps(history)).toBe(6);
    expect(reps(history, 2)).toBe(5);
    expect(reps(history.filter(entry => entry.workoutNumber !== 1))).toBe(5);
    for (const change of [{ skipped: true }, { failed: true }, { done: false },
      { effort: 'max' }, { plannedReps: 6 }, { weight: 27.5 }, { precisePct: undefined }]) {
      const copy = structuredClone(history);
      Object.assign(copy.find(e => e.workoutNumber === 8).workoutSnapshot.lifts[1].sets[0], change);
      expect(reps(copy)).toBe(5);
    }
    history.at(-1).workoutSnapshot.workoutEffort = 'hard';
    expect(reps(history)).toBe(5);
  });
});

test('elite priority inserts recovery once and resumes the pending row after reload', () => {
  const options = { trainingFocus: 'squatPriority' };
  let history = [];
  const rows = [];
  for (let currentIndex = 0; currentIndex < 8; currentIndex++) {
    const day = generateCurrent({ athleteLevel: 'elite', currentIndex, history, options });
    rows.push(day.smartIdealRoute.transitionPending ? 'rest' : day.smartIdealRoute.workoutNumber);
    history = completeWorkout(history, day);
  }
  expect(rows).toEqual([1, 2, 3, 'rest', 4, 5, 6, 7]);
});

test('changing priority preserves the started day and applies to following sessions', () => {
  const started = generateCurrent({ athleteLevel: 'beginner' });
  started.lifts[0].sets[0].done = true;
  const workouts = generateWorkoutsForTrainingModel(TRAINING_MODELS.SMART, {
    ...baseOptions, currentIndex: 0, history: [], athleteLevel: 'beginner',
    inProgressWorkout: started, trainingFocus: 'deadliftPriority',
  });
  expect(workouts[0]).toEqual(started);
  expect(workouts[2].lifts.find(x => x.lift === 'Squat').sets[0].reps).toBe(5);
});
