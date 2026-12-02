import {
  SMART_TRAINING_FOCUSES,
  SMART_IDEAL_LOAD_POLICY,
  SMART_IDEAL_LEVELS,
  SMART_IDEAL_MEET_POLICY,
  SMART_IDEAL_POST_MEET,
  buildAcceleratedSmartIdealRoutePlan,
  buildAdjustedSmartIdealRoutePlan,
  getSmartIdealNormalTrainingDays,
  getSmartIdealNormalPeriodDays,
  getSmartIdealNormalPhase,
  getSmartIdealRouteEntryWorkoutNumber,
  getSmartIdealRouteWorkout,
  isSmartIdealRouteEnabled,
  resolveSmartIdealRouteStartCycle,
  summarizeSmartIdealFrequency,
} from './smartIdealRoute';
import { getSmartMaxConsecutiveTrainingDays, SMART_FREQUENCY_SCORE_TARGETS_BY_LEVEL } from './smartTrainingConstants';

const signature = workout => workout.type === 'rest'
  ? 'Rust'
  : workout.lifts.map(item =>
    `${item.lift} ${item.intensityRole[0].toUpperCase()}`
  ).join(' → ');

test.each([['beginner', 2], ['intermediate', 3], ['advanced', 4], ['elite', 5], ['superhuman', 6]])(
  '%s schedules each lift on %i days in both routes', (level, days) => {
    for (const focus of ['standard', 'practical']) {
      const summary = summarizeSmartIdealFrequency(level, focus);
      for (const lift of ['Squat', 'Bench', 'Deadlift']) expect(summary[lift].days).toBe(days);
    }
    expect(summarizeSmartIdealFrequency(level, 'beginnerSquat')).toEqual(summarizeSmartIdealFrequency(level));
  }
);

const expectedNormalWeek = {
  beginner: [
    'Squat H → Bench M',
    'Rust',
    'Deadlift H → Squat M',
    'Rust',
    'Bench H → Deadlift M',
    'Rust',
    'Rust',
  ],
  intermediate: [
    'Squat H → Bench L',
    'Deadlift M → Bench M',
    'Rust',
    'Bench H → Squat M → Deadlift L',
    'Rust',
    'Deadlift H → Squat L',
    'Rust',
  ],
  advanced: [
    'Squat H → Bench L',
    'Deadlift M → Bench M',
    'Squat M → Deadlift L',
    'Squat L → Bench L',
    'Bench H → Deadlift L',
    'Deadlift H → Squat L',
    'Rust',
  ],
  elite: [
    'Squat H → Bench L → Deadlift L',
    'Deadlift M → Bench M → Squat M',
    'Squat L',
    'Bench H → Deadlift L',
    'Squat M → Deadlift M → Bench L',
    'Deadlift H → Bench M → Squat L',
    'Rust',
  ],
  superhuman: [
    'Squat H → Bench L → Deadlift L',
    'Deadlift M → Bench M → Squat L',
    'Bench L → Squat L → Deadlift L',
    'Bench H → Squat M → Deadlift L',
    'Squat M → Bench M → Deadlift M',
    'Deadlift H → Bench L → Squat L',
    'Rust',
  ],
};

const expectedPracticalWeek = {
  beginner: [
    'Squat H → Bench H → Deadlift H',
    'Rust',
    'Squat M → Bench M',
    'Rust',
    'Deadlift M',
    'Rust',
    'Rust',
  ],
  intermediate: [
    'Squat H → Bench H → Deadlift H',
    'Deadlift L',
    'Rust',
    'Squat M → Bench M → Deadlift M',
    'Rust',
    'Squat L → Bench L',
    'Rust',
  ],
  advanced: [
    'Squat H → Bench H → Deadlift H',
    'Squat L → Bench L → Deadlift L',
    'Rust',
    'Squat M → Bench M → Deadlift M',
    'Bench L',
    'Squat L → Deadlift L',
    'Rust',
  ],
  elite: [
    'Squat H → Bench H → Deadlift H',
    'Squat M → Bench M → Deadlift M',
    'Squat L → Deadlift L',
    'Bench L',
    'Squat M → Bench M → Deadlift M',
    'Squat L → Bench L → Deadlift L',
    'Rust',
  ],
  superhuman: [
    'Squat H → Bench H → Deadlift H',
    'Squat M → Bench M → Deadlift M',
    'Squat M → Bench M → Deadlift M',
    'Squat L → Bench L → Deadlift L',
    'Squat L → Bench L → Deadlift L',
    'Squat L → Bench L → Deadlift L',
    'Rust',
  ],
};

test('legacy route entry uses demonstrated readiness instead of restarting the cycle', () => {
  const midCycleReadiness = {
    meetPlanReady: false,
    meetPlanHasCurrentCycleEvidence: true,
    meetPlanOpenerReady: true,
    meetPlanSecondAttemptReady: false,
    meetPlanReadiness: {
      Squat: {
        openerReady: true,
        secondAttemptReady: true,
        thirdAttemptPotential: true,
        projectedMeetReadyExposureCount: 0,
      },
      Bench: {
        openerReady: true,
        secondAttemptReady: true,
        thirdAttemptPotential: false,
        projectedMeetReadyExposureCount: 2,
      },
      Deadlift: {
        openerReady: true,
        secondAttemptReady: false,
        thirdAttemptPotential: false,
        projectedMeetReadyExposureCount: 2,
      },
    },
  };

  expect(getSmartIdealRouteEntryWorkoutNumber({
    athleteLevel: 'beginner',
    readiness: midCycleReadiness,
  })).toBe(17);
  expect(getSmartIdealRouteEntryWorkoutNumber({
    athleteLevel: 'beginner',
    trainingFocus: SMART_TRAINING_FOCUSES.PRACTICAL,
    readiness: midCycleReadiness,
  })).toBe(15);
  expect(getSmartIdealRouteEntryWorkoutNumber({
    athleteLevel: 'beginner',
    readiness: {
      ...midCycleReadiness,
      meetPlanHasCurrentCycleEvidence: false,
    },
  })).toBe(1);
  expect(getSmartIdealRouteEntryWorkoutNumber({
    athleteLevel: 'beginner',
    readiness: {
      ...midCycleReadiness,
      meetPlanReady: true,
    },
  })).toBe(27);
  expect(getSmartIdealRouteEntryWorkoutNumber({
    athleteLevel: 'beginner',
    readiness: {
      ...midCycleReadiness,
      meetPlanReadiness: {
        ...midCycleReadiness.meetPlanReadiness,
        Deadlift: {
          ...midCycleReadiness.meetPlanReadiness.Deadlift,
          projectedMeetReadyExposureCount: 3,
        },
      },
    },
  })).toBe(10);
  expect(getSmartIdealRouteEntryWorkoutNumber({
    athleteLevel: 'beginner',
    readiness: {
      ...midCycleReadiness,
      meetPlanSecondAttemptReady: true,
      meetPlanReadiness: {
        ...midCycleReadiness.meetPlanReadiness,
        Deadlift: {
          ...midCycleReadiness.meetPlanReadiness.Deadlift,
          secondAttemptReady: true,
          thirdAttemptPotential: true,
          projectedMeetReadyExposureCount: 0,
        },
      },
    },
  })).toBe(19);
});

test('existing records enable the ideal-route policy immediately', () => {
  expect(resolveSmartIdealRouteStartCycle({ currentCycle: 3 })).toBe(3);
  expect(resolveSmartIdealRouteStartCycle({
    savedStartCycle: 2,
    currentCycle: 3,
  })).toBe(2);
  expect(resolveSmartIdealRouteStartCycle({
    savedStartCycle: 4,
    currentCycle: 3,
  })).toBe(3);
  expect(isSmartIdealRouteEnabled({ currentCycle: 3, startCycle: 3 })).toBe(true);
  expect(isSmartIdealRouteEnabled({ currentCycle: 4, startCycle: 4 })).toBe(true);
});

test.each(SMART_IDEAL_LEVELS)(
  '%s follows the agreed seven-workout composition in all three normal phases',
  level => {
    [0, 7, 14].forEach(offset => {
      const actual = Array.from({ length: 7 }, (_, index) =>
        signature(getSmartIdealRouteWorkout({
          athleteLevel: level,
          workoutNumber: offset + index + 1,
        }))
      );

      expect(actual).toEqual(expectedNormalWeek[level]);
    });
  }
);

test.each(SMART_IDEAL_LEVELS)(
  '%s practical route groups each workout by intensity in all three normal phases',
  level => {
    [0, 7, 14].forEach(offset => {
      const workouts = Array.from({ length: 7 }, (_, index) =>
        getSmartIdealRouteWorkout({
          athleteLevel: level,
          trainingFocus: SMART_TRAINING_FOCUSES.PRACTICAL,
          workoutNumber: offset + index + 1,
        })
      );

      expect(workouts.map(signature)).toEqual(expectedPracticalWeek[level]);
      workouts.filter(workout => workout.type === 'training').forEach(workout => {
        expect(new Set(workout.lifts.map(item => item.intensityRole)).size).toBe(1);
      });
    });
  }
);

test.each([
  ['beginner', 3],
  ['intermediate', 4],
  ['advanced', 5],
  ['elite', 6],
])('the %s practical route has %i normal training days', (level, expectedDays) => {
  expect(getSmartIdealNormalTrainingDays({
    athleteLevel: level,
    trainingFocus: SMART_TRAINING_FOCUSES.PRACTICAL,
  })).toBe(expectedDays);
});

test('balanced training days have at least two lifts except the light Elite squat day', () => {
  SMART_IDEAL_LEVELS.forEach(level => {
    for (let workoutNumber = 1; workoutNumber <= 21; workoutNumber += 1) {
      const workout = getSmartIdealRouteWorkout({ athleteLevel: level, workoutNumber });
      if (workout.type === 'training') {
        if (level === 'elite' && workoutNumber % 7 === 3) {
          expect(signature(workout)).toBe('Squat L');
        } else {
          expect(workout.lifts.length).toBeGreaterThanOrEqual(2);
        }
      }
    }
  });
});

test('all normal intensity roles use the agreed phase loading', () => {
  const expected = [
    [1, 'triple', {
      heavy: [1, 0.925, 3, 0.875],
      medium: [2, 0.9, 4, 0.85],
      light: [3, 0.875, 5, 0.825],
    }],
    [8, 'double', {
      heavy: [1, 0.95, 3, 0.85],
      medium: [2, 0.925, 4, 0.825],
      light: [3, 0.9, 5, 0.8],
    }],
    [15, 'single', {
      heavy: [1, 1, 3, 0.825],
      medium: [2, 0.95, 4, 0.8],
      light: [3, 0.925, 5, 0.775],
    }],
  ];

  expected.forEach(([workoutNumber, phaseKey, byRole]) => {
    const phase = getSmartIdealNormalPhase(workoutNumber);
    expect(phase.key).toBe(phaseKey);
    Object.entries(byRole).forEach(([role, [topReps, topPct, volumeReps, volumePct]]) => {
      expect(phase.prescriptions[role]).toEqual({
        topSet: { reps: topReps, pct: topPct },
        volume: { reps: volumeReps, pct: volumePct },
      });
    });
  });
});

test.each([
  ['beginner', [1,5], [1,5]],
  ['intermediate', [1,3,5], [1,3,5]],
  ['advanced', [1,2,3,5], [1,3,4,5]],
  ['elite', [1,2,3,4,5], [1,2,3,4,5]],
  ['superhuman', [1,2,3,4,5], [1,2,3,4,5,6]],
])('%s uses the approved top sets for every lift', (athleteLevel, pl, pb) => {
  for (const trainingFocus of ['standard', 'practical']) {
    for (const [trainingApproach, expected] of [['powerlifting', pl], ['powerbuilding', pb]]) {
      for (const start of [1, 8, 15]) {
        const lifts = Array.from({ length: 7 }, (_, index) => getSmartIdealRouteWorkout({
          athleteLevel, trainingFocus, trainingApproach, workoutNumber: start + index,
        })).flatMap(day => day.lifts);
        for (const name of ['Squat', 'Bench', 'Deadlift']) {
          if (trainingApproach === 'powerbuilding') {
            for (const { prescription } of lifts.filter(item => item.lift === name)) {
              const n = prescription.topSet.reps;
              expect(prescription.backoff).toMatchObject({
                reps: 2 * n, setCount: n, pct: (95 - 5 * n - 2.5 * ((start - 1) / 7)) / 100,
              });
            }
          }
          const reps = lifts.filter(item => item.lift === name && item.prescription.topSet)
            .map(item => item.prescription.topSet.reps).sort((a, b) => a - b);
          expect(reps).toEqual(expected);
        }
      }
    }
  }
});

test.each(SMART_IDEAL_LEVELS)(
  '%s seven-workout frequency exactly matches the agreed score targets',
  level => {
    const actual = summarizeSmartIdealFrequency(level);
    const expected = SMART_FREQUENCY_SCORE_TARGETS_BY_LEVEL[level];

    ['Squat', 'Bench', 'Deadlift'].forEach(lift => {
      expect(actual[lift]).toEqual({
        days: expected[lift].days,
        score: expected[lift].score,
        mix: { ...expected[lift].defaultMix },
      });
    });
  }
);

test.each(SMART_IDEAL_LEVELS)(
  '%s practical route preserves the balanced frequency and intensity mix',
  level => {
    expect(summarizeSmartIdealFrequency(
      level,
      SMART_TRAINING_FOCUSES.PRACTICAL,
    )).toEqual(summarizeSmartIdealFrequency(level));
  }
);

test.each(SMART_IDEAL_LEVELS)(
  '%s practical route leaves taper and meet planning unchanged',
  level => {
    for (let workoutNumber = 22; workoutNumber <= 28; workoutNumber += 1) {
      expect(getSmartIdealRouteWorkout({
        athleteLevel: level,
        trainingFocus: SMART_TRAINING_FOCUSES.PRACTICAL,
        workoutNumber,
      })).toEqual(getSmartIdealRouteWorkout({ athleteLevel: level, workoutNumber }));
    }
  }
);

test('W25 is the single-lift Bench primer for every level', () => {
  const singleLiftDays = SMART_IDEAL_LEVELS.flatMap(level =>
    Array.from({ length: 4 }, (_, index) => {
      const workoutNumber = index + 22;
      const workout = getSmartIdealRouteWorkout({ athleteLevel: level, workoutNumber });
      return workout.type === 'training' && workout.lifts.length === 1 && workout.lifts[0].lift === 'Bench'
        ? `${level}-${workoutNumber}`
        : null;
    }).filter(Boolean)
  );

  expect(singleLiftDays).toEqual([
    'beginner-25',
    'intermediate-25',
    'advanced-25',
    'elite-25',
    'superhuman-25',
  ]);
});

const expectedTaper = {
  beginner: [
    'Squat H → Bench L',
    'Rust',
    'Deadlift H',
    'Bench H',
    'Rust',
  ],
  intermediate: [
    'Squat H → Bench L',
    'Deadlift H',
    'Rust',
    'Bench H',
    'Rust',
  ],
  advanced: [
    'Squat H → Bench L',
    'Deadlift H',
    'Rust',
    'Bench H',
    'Rust',
  ],
  elite: [
    'Squat H → Bench L',
    'Deadlift H → Squat L',
    'Rust',
    'Bench H',
    'Rust',
  ],
};

test.each(SMART_IDEAL_LEVELS)(
  '%s follows the agreed W22-W26 taper and disables the regular accessory plan',
  level => {
    const workouts = Array.from({ length: 5 }, (_, index) =>
      getSmartIdealRouteWorkout({
        athleteLevel: level,
        workoutNumber: index + 22,
      })
    );

    expect(workouts.map(signature)).toEqual(expectedTaper[level === 'superhuman' ? 'elite' : level]);
    workouts.forEach(workout => {
      expect(workout.stage).toBe('taper');
      expect(workout.accessoriesAllowed).toBe(false);
    });
  }
);

test('taper uses the agreed role-specific top sets and reduced grid volume', () => {
  const workouts = Array.from({ length: 4 }, (_, index) =>
    getSmartIdealRouteWorkout({
      athleteLevel: 'elite',
      workoutNumber: index + 22,
    })
  );

  const expected = {
    heavy: [1, 0.90, 3, 0.70],
    medium: [2, 0.85, 4, 0.65],
    light: [3, 0.80, 5, 0.60],
  };
  const topSetCounts = {};

  workouts.flatMap(workout => workout.lifts).forEach(item => {
    const [topReps, topPct, volumeReps, volumePct] = expected[item.intensityRole];
    const key = `${item.lift}-${item.intensityRole}`;
    topSetCounts[key] = (topSetCounts[key] || 0) + (item.prescription.topSet ? 1 : 0);
    if (item.prescription.topSet) {
      expect(item.prescription).toMatchObject({
        kind: 'top-set-with-backoffs',
        topSet: { reps: topReps, pct: topPct },
        backoff: {
          reps: volumeReps,
          pct: volumePct,
          setCount: volumeReps - 2,
        },
      });
    } else {
      expect(item.prescription).toMatchObject({
        kind: 'taper-work-sets',
        reps: volumeReps,
        pct: volumePct,
        minimumSetCount: 3,
        maximumSetCount: 7,
      });
    }
    expect(item.prescription).toMatchObject({
      basis: 'e1rm',
      fullGridRequired: !item.prescription.topSet,
    });
  });
  Object.entries(topSetCounts).forEach(([key, count]) => {
    expect(count).toBe(key === 'Bench-heavy' ? 0 : 1);
  });
});

test.each(SMART_IDEAL_LEVELS)(
  '%s schedules no Deadlift later than W24 and keeps W26 as the final rest day',
  level => {
    const taper = Array.from({ length: 6 }, (_, index) =>
      getSmartIdealRouteWorkout({
        athleteLevel: level,
        workoutNumber: index + 22,
      })
    );
    const lastDeadlift = taper.findLast(workout =>
      workout.type === 'training' &&
      workout.lifts.some(item => item.lift === 'Deadlift')
    );

    expect(lastDeadlift.workoutNumber).toBeLessThanOrEqual(24);
    expect(taper.at(-2).type).toBe('rest');
    expect(taper.at(-1).type).toBe('meet');
  }
);

test.each(SMART_IDEAL_LEVELS.flatMap(athleteLevel =>
  ['standard', 'practical', 'beginnerSquat'].map(trainingFocus => ({ athleteLevel, trainingFocus }))
))('$athleteLevel/$trainingFocus keeps taper loads while removing middle Bench and the final top single', options => {
  const taper = Array.from({ length: 4 }, (_, index) =>
    getSmartIdealRouteWorkout({ ...options, workoutNumber: index + 22 })
  );
  expect(taper[0].lifts.find(item => item.lift === 'Bench').prescription).toMatchObject({
    topSet: { reps: 3, pct: 0.8 }, backoff: { reps: 5, pct: 0.6 },
  });
  expect(taper.slice(1, 3).flatMap(workout => workout.lifts)
    .filter(item => item.lift === 'Bench')).toEqual([]);
  expect(taper.flatMap(workout => workout.lifts).find(item => item.lift === 'Deadlift').prescription)
    .toMatchObject({ topSet: { reps: 1, pct: 0.9 }, backoff: { reps: 3, pct: 0.7 } });
  const finalBench = taper[3].lifts.find(item => item.lift === 'Bench');
  expect(finalBench.prescription.topSet).toBeUndefined();
  expect(finalBench.prescription).toMatchObject({
    kind: 'taper-work-sets', pct: 0.7, reps: 3, minimumSetCount: 3,
    maximumSetCount: 7, fullGridRequired: true,
  });
});

test.each(SMART_IDEAL_LEVELS)('%s has the full simulated meet at W27', level => {
  const meet = getSmartIdealRouteWorkout({ athleteLevel: level, workoutNumber: 27 });

  expect(meet).toMatchObject({
    type: 'meet',
    stage: 'meet',
    accessoriesAllowed: false,
  });
  expect(meet.lifts.map(item => item.lift)).toEqual(['Squat', 'Bench', 'Deadlift']);
  meet.lifts.forEach(item => {
    expect(item.prescription).toEqual({
      kind: 'meet-attempts',
      attemptCount: 3,
      attemptPcts: {
        opener: 0.90,
        secondAttempt: 0.95,
        thirdAttempt: 1.00,
      },
      fullGridRequired: true,
    });
  });
});

test.each([
  ['beginner', 23],
  ['intermediate', 24],
  ['advanced', 24],
  ['elite', 24],
])(
  '%s spends one TOO EASY credit on the earliest remaining non-final taper rest',
  (level, skippedWorkoutNumber) => {
    const plan = buildAcceleratedSmartIdealRoutePlan({
      athleteLevel: level,
      startWorkoutNumber: 23,
      accelerationCredits: 1,
    });

    expect(plan).toMatchObject({
      requestedCredits: 1,
      appliedCredits: 1,
      unappliedCredits: 0,
    });
    expect(plan.workouts.map(workout => workout.workoutNumber))
      .not.toContain(skippedWorkoutNumber);
    expect(plan.workouts.find(workout => (
      workout.skippedRouteWorkoutNumbers?.includes(skippedWorkoutNumber)
    ))).toMatchObject({
      accelerationCreditsConsumed: 1,
      accelerationActions: ['remove-optional-rest'],
      skippedRouteWorkoutNumbers: [skippedWorkoutNumber],
    });
    expect(plan.workouts.map(workout => workout.workoutNumber)).toContain(27);
  }
);

test('a second TOO EASY credit removes the taper primer after the optional rest', () => {
  const plan = buildAcceleratedSmartIdealRoutePlan({
    athleteLevel: 'intermediate',
    startWorkoutNumber: 24,
    accelerationCredits: 2,
  });

  expect(plan).toMatchObject({
    requestedCredits: 2,
    appliedCredits: 2,
    unappliedCredits: 0,
  });
  expect(plan.workouts).toHaveLength(2);
  expect(plan.workouts[0]).toMatchObject({
    workoutNumber: 26,
    type: 'rest',
    stage: 'taper',
    accelerationCreditsConsumed: 2,
    accelerationActions: ['remove-optional-rest', 'remove-training'],
    skippedRouteWorkoutNumbers: [24, 25],
  });
  expect(plan.workouts[1]).toMatchObject({
    type: 'meet',
    workoutNumber: 27,
  });
  expect(plan.workouts.at(-1)).toMatchObject({ type: 'meet', workoutNumber: 27 });
});

test('a trailing completed rest lets a pending credit skip the duplicate rest now', () => {
  const plan = buildAcceleratedSmartIdealRoutePlan({
    athleteLevel: 'intermediate',
    startWorkoutNumber: 26,
    accelerationCredits: 1,
    hasTrailingCompletedRest: true,
  });

  expect(plan.workouts).toHaveLength(1);
  expect(plan.workouts[0]).toMatchObject({
    type: 'meet',
    workoutNumber: 27,
    accelerationCreditsConsumed: 1,
    skippedRouteWorkoutNumbers: [26],
  });
});

test('TOO EASY does not accelerate when Meet Day is already next', () => {
  const plan = buildAcceleratedSmartIdealRoutePlan({
    athleteLevel: 'intermediate',
    startWorkoutNumber: 26,
    accelerationCredits: 1,
  });

  expect(plan).toMatchObject({
    requestedCredits: 1,
    appliedCredits: 0,
    unappliedCredits: 1,
  });
  expect(plan.workouts.map(workout => workout.type)).toEqual(['rest', 'meet']);
});

test('one TOO HARD credit inserts one transition rest without consuming the next route row', () => {
  const plan = buildAdjustedSmartIdealRoutePlan({
    athleteLevel: 'intermediate',
    startWorkoutNumber: 23,
    delayCredits: 1,
  });

  expect(plan).toMatchObject({
    requestedDelayCredits: 1,
    appliedDelayCredits: 1,
    unappliedDelayCredits: 0,
  });
  expect(plan.workouts[0]).toMatchObject({
    workoutNumber: 23,
    type: 'rest',
    transitionPending: true,
    adjustmentReason: 'too-hard-recovery',
    delayCreditsConsumed: 1,
  });
  expect(plan.workouts[1]).toMatchObject({
    workoutNumber: 23,
    type: 'training',
  });
  expect(plan.workouts.findIndex(workout => workout.type === 'meet')).toBe(5);
});

test('TOO HARD inserts an extra rest even when the next ideal route row is already rest', () => {
  const plan = buildAdjustedSmartIdealRoutePlan({
    athleteLevel: 'beginner',
    startWorkoutNumber: 2,
    delayCredits: 1,
  });

  expect(plan.workouts.slice(0, 2)).toMatchObject([
    {
      workoutNumber: 2,
      type: 'rest',
      transitionPending: true,
      delayCreditsConsumed: 1,
    },
    {
      workoutNumber: 2,
      type: 'rest',
    },
  ]);
  expect(plan.workouts[1].transitionPending).not.toBe(true);
});

test('TOO HARD never increases an upcoming recovery block beyond two days', () => {
  const plan = buildAdjustedSmartIdealRoutePlan({
    athleteLevel: 'beginner',
    startWorkoutNumber: 6,
    delayCredits: 2,
  });

  expect(plan).toMatchObject({
    requestedDelayCredits: 2,
    appliedDelayCredits: 0,
    unappliedDelayCredits: 2,
  });
  expect(plan.workouts.slice(0, 2).every(workout => workout.type === 'rest'))
    .toBe(true);
  expect(plan.workouts[2].type).toBe('training');
});

test.each(SMART_IDEAL_LEVELS)(
  '%s adjusted route never schedules more than two consecutive rest days',
  athleteLevel => {
    for (let startWorkoutNumber = 1; startWorkoutNumber <= 29; startWorkoutNumber += 1) {
      const plan = buildAdjustedSmartIdealRoutePlan({
        athleteLevel,
        startWorkoutNumber,
        delayCredits: 3,
      });
      let consecutiveRestDays = 0;

      plan.workouts.forEach(workout => {
        consecutiveRestDays = workout.type === 'rest'
          ? consecutiveRestDays + 1
          : 0;
        expect(consecutiveRestDays).toBeLessThanOrEqual(2);
      });
    }
  }
);

test('one TOO EASY and one TOO HARD credit change the meet date by a net zero days', () => {
  const plan = buildAdjustedSmartIdealRoutePlan({
    athleteLevel: 'intermediate',
    startWorkoutNumber: 23,
    accelerationCredits: 1,
    delayCredits: 1,
  });

  expect(plan.appliedCredits).toBe(1);
  expect(plan.appliedDelayCredits).toBe(1);
  expect(plan.workouts.findIndex(workout => workout.type === 'meet')).toBe(4);
});

test('the ideal route uses precise e1RM and rounds only prescriptions', () => {
  expect(SMART_IDEAL_LOAD_POLICY).toEqual({
    basis: 'e1rm',
    workWeightIncrementKg: 0.5,
    achievedE1RMIncrementKg: null,
    displayedPercentageIncrement: 0.025,
    heavyPhaseMinimumIncreaseKg: 2.5,
    heavyPhaseCap: 'e1rm',
  });
});

test('meet policy uses e1RM attempts without requiring the third attempt to be pre-demonstrated', () => {
  expect(SMART_IDEAL_MEET_POLICY).toMatchObject({
    attemptPcts: {
      opener: 0.90,
      secondAttempt: 0.95,
      thirdAttempt: 1.00,
    },
    attemptWeightIncrementKg: 2.5,
    minimumAttemptIncreaseKg: 2.5,
    automaticAttemptBasis: 'e1rm',
    recalculateAfterNewReal1RM: true,
    recalculateAfterE1RMOnlyPR: true,
    preserveManualAttempts: true,
    lockAttemptsAfterMeetStarts: true,
    thirdAttemptPreDemonstrationRequired: false,
  });
  expect(SMART_IDEAL_MEET_POLICY.readinessEvidence).toEqual([
    'successful-90-percent-triple',
    'successful-95-percent-double',
    'achieved-current-cycle-e1rm-at-least-real-1rm',
    'successful-100-percent-single',
    'successful-taper-opener',
  ]);
});

test.each(SMART_IDEAL_LEVELS)(
  '%s gets the agreed post-meet recovery before the next cycle',
  level => {
    const plan = SMART_IDEAL_POST_MEET[level === 'superhuman' ? 'elite' : level];
    const recovery = Array.from({ length: plan.recoveryWorkouts }, (_, index) =>
      getSmartIdealRouteWorkout({
        athleteLevel: level,
        workoutNumber: index + 28,
      })
    );
    const nextCycle = getSmartIdealRouteWorkout({
      athleteLevel: level,
      workoutNumber: plan.nextCycleWorkout,
    });

    recovery.forEach(workout => {
      expect(workout).toMatchObject({ type: 'rest', stage: 'post-meet' });
    });
    expect(nextCycle).toMatchObject({
      type: 'new-cycle',
      stage: 'post-meet',
    });
  }
);

test('the current athlete level immediately changes the next ideal workout', () => {
  expect(signature(getSmartIdealRouteWorkout({
    athleteLevel: 'beginner', workoutNumber: 2,
  }))).toBe('Rust');
  expect(signature(getSmartIdealRouteWorkout({
    athleteLevel: 'intermediate', workoutNumber: 2,
  }))).toBe('Deadlift M → Bench M');
  expect(signature(getSmartIdealRouteWorkout({
    athleteLevel: 'elite', workoutNumber: 2,
  }))).toBe('Deadlift M → Bench M → Squat M');
});

test('every prescribed lift keeps the full-grid invariant and heavy-medium-light order', () => {
  const intensityOrder = { heavy: 0, medium: 1, light: 2, meet: 3 };

  SMART_IDEAL_LEVELS.forEach(level => {
    for (let workoutNumber = 1; workoutNumber <= 28; workoutNumber += 1) {
      const workout = getSmartIdealRouteWorkout({ athleteLevel: level, workoutNumber });
      const roles = workout.lifts.map(item => item.intensityRole);

      workout.lifts.forEach(item => {
        expect(item.prescription.fullGridRequired).toBe(!item.prescription.topSet);
      });
      expect(roles).toEqual([...roles].sort((a, b) =>
        intensityOrder[a] - intensityOrder[b]
      ));
    }
  });
});


test.each(['standard', 'practical', 'beginnerSquat'])(
  'beginner %s calendar repeats seven-day weeks without spending feedback credits',
  trainingFocus => {
    const plan = buildAdjustedSmartIdealRoutePlan({ athleteLevel: 'beginner', trainingFocus });
    expect(plan.appliedCredits).toBe(0);
    expect(plan.workouts).toHaveLength(28);
    expect(plan.workouts.map(row => row.type)).toEqual([
      ...Array(3).fill(['training', 'rest', 'training', 'rest', 'training', 'rest', 'rest']).flat(),
      'training', 'rest', 'training', 'rest', 'training', 'rest', 'meet',
    ]);
    expect(plan.workouts.filter(row => row.stage === 'normal')).toHaveLength(21);
    expect(plan.workouts.filter(row => row.type === 'training').map(row => row.workoutNumber))
      .toEqual([1, 3, 5, 8, 10, 12, 15, 17, 19, 22, 24, 25]);
  }
);

test('beginner taper spacing resumes the same prescription after completing its inserted rest', () => {
  const before = buildAdjustedSmartIdealRoutePlan({ athleteLevel: 'beginner', startWorkoutNumber: 25 });
  expect(before.workouts[0]).toMatchObject({
    type: 'rest', workoutNumber: 25, transitionPending: true, adjustmentReason: 'beginner-spacing',
  });
  const after = buildAdjustedSmartIdealRoutePlan({
    athleteLevel: 'beginner', startWorkoutNumber: 25, hasTrailingCompletedRest: true,
  });
  expect(after.workouts.map(row => row.type)).toEqual(['training', 'rest', 'meet']);
  expect(after.workouts[0]).toEqual(getSmartIdealRouteWorkout({ athleteLevel: 'beginner', workoutNumber: 25 }));
});

test.each([7, 14, 21])('a saved beginner route at %i retains its weekly rest day', startWorkoutNumber => {
  const pending = buildAdjustedSmartIdealRoutePlan({ athleteLevel: 'beginner', startWorkoutNumber });
  expect(pending.workouts[0].type).toBe('rest');
  const recovered = buildAdjustedSmartIdealRoutePlan({
    athleteLevel: 'beginner', startWorkoutNumber, hasTrailingCompletedRest: true,
  });
  expect(recovered.workouts[0].workoutNumber).toBe(startWorkoutNumber);
  expect(recovered.workouts[0].type).toBe('rest');
});


test.each([['beginner', 7], ['intermediate', 7], ['advanced', 7], ['elite', 7]])(
  'the %s training-day preview uses a %i-day normal period', (athleteLevel, days) => {
    expect(getSmartIdealNormalPeriodDays({ athleteLevel })).toBe(days);
  }
);

test.each([1, 3])('Superhuman keeps recovery after six training days with %i easy ratings', accelerationCredits => {
  for (const trainingFocus of ['standard', 'practical']) {
    for (const completedTrainingDays of [1, 5, 6]) {
      const options = { athleteLevel: 'superhuman', trainingFocus, meetDayEnabled: false,
        startWorkoutNumber: completedTrainingDays + 1, completedTrainingDays };
      const baseline = buildAcceleratedSmartIdealRoutePlan(options);
      const adjusted = buildAcceleratedSmartIdealRoutePlan({ ...options, accelerationCredits });
      expect(adjusted.appliedCredits).toBe(0);
      expect(adjusted.workouts[0].accelerationCreditsConsumed).toBe(accelerationCredits);
      expect(adjusted.workouts.map(({ type, workoutNumber }) => [type, workoutNumber]))
        .toEqual(baseline.workouts.map(({ type, workoutNumber }) => [type, workoutNumber]));
    }
  }
});

test.each(SMART_IDEAL_LEVELS)('%s respects per-lift streak limits across normal weeks', athleteLevel => {
  for (const trainingFocus of ['standard', 'practical']) {
    const streak = { Squat: 0, Bench: 0, Deadlift: 0 };
    for (let workoutNumber = 1; workoutNumber <= 14; workoutNumber++) {
      const { lifts } = getSmartIdealRouteWorkout({ athleteLevel, trainingFocus, workoutNumber });
      for (const lift of Object.keys(streak)) {
        streak[lift] = lifts.some(item => item.lift === lift) ? streak[lift] + 1 : 0;
        expect(streak[lift]).toBeLessThanOrEqual(getSmartMaxConsecutiveTrainingDays(athleteLevel, lift));
      }
    }
  }
});
