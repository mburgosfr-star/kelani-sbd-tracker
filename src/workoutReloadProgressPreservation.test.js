import { clearProfile, readProfile, saveProfile } from './workoutPersistence';
import { generateWarmups } from './warmupAndPrepGeneration';
import { hydrateWorkoutsWithHistory, mergeGeneratedWorkoutStructure } from './workoutStateMerge';
import { applyAccessoryPlanToWorkouts, generateAccessoriesForWorkout } from './accessoryGeneration';

function multiLiftWorkout({ done }) {
  return {
    number: 5,
    type: 'training',
    lift: 'Squat',
    lifts: [
      {
        lift: 'Squat',
        warmups: [{ reps: 5, weight: 20, done }],
        sets: [
          { labelKey: 'topTriple', reps: 3, pct: 0.725, weight: 90, originalWeight: 90, done },
          { labelKey: 'backoff', reps: 5, pct: 0.625, weight: 80, originalWeight: 80, done: false },
        ],
        prepItems: [],
      },
    ],
    prepItems: [],
    accessories: [],
  };
}

test('completed snapshots remain identical after regeneration, hydration and JSON reload', () => {
  const snapshot = {
    ...multiLiftWorkout({ done: true }), completed: true,
    prepItems: [{ labelKey: 'prepHipHinges', done: true }, { labelKey: 'prepBandPullApart', done: false }],
    cooldownItems: [{ labelKey: 'cooldown', done: false }],
  };
  const generated = { ...multiLiftWorkout({ done: false }),
    prepItems: [{ labelKey: 'prepLightRows', done: false }],
  };
  const history = [{ cycle: 2, workoutNumber: 5, lift: 'Squat', workoutSnapshot: snapshot }];
  const hydrated = hydrateWorkoutsWithHistory([generated], history, 2);
  expect(hydrated[0]).toEqual(snapshot);
  const merged = mergeGeneratedWorkoutStructure(hydrated, [generated], history, 2);
  expect(merged[0]).toEqual(snapshot);
  expect(hydrateWorkoutsWithHistory(JSON.parse(JSON.stringify(merged)), history, 2)[0]).toEqual(snapshot);
});

test('preserves a checked-off in-progress workout across a reload merge instead of wiping it', () => {
  const restoredWorkout = multiLiftWorkout({ done: true });
  const generatedWorkout = multiLiftWorkout({ done: false });

  // No history entry for workout 5 - it hasn't been completed yet, only
  // partially checked off in the athlete's current session.
  const result = mergeGeneratedWorkoutStructure(
    [restoredWorkout],
    [generatedWorkout],
    [],
    1
  );

  expect(result[0].lifts[0].warmups[0].done).toBe(true);
  expect(result[0].lifts[0].sets[0].done).toBe(true);
});

test('still adopts the freshly generated workout when the slot has never been touched', () => {
  const staleWorkout = multiLiftWorkout({ done: false });
  const freshWorkout = {
    ...multiLiftWorkout({ done: false }),
    label: 'Freshly Regenerated',
  };

  const result = mergeGeneratedWorkoutStructure(
    [staleWorkout],
    [freshWorkout],
    [],
    1
  );

  expect(result[0].label).toBe('Freshly Regenerated');
});

test('refreshes an untouched lift without replacing warmups recorded for another lift', () => {
  const saved = multiLiftWorkout({ done: true });
  const generated = multiLiftWorkout({ done: false });
  saved.lifts.push({
    lift: 'Bench',
    warmups: [{ weight: 20, reps: 5 }, { weight: 60, reps: 5 }, { weight: 80, reps: 5 }],
    sets: [{ labelKey: 'topSet', weight: 91, reps: 4 }],
  });
  generated.lifts.push({
    ...saved.lifts[1],
    warmups: [{ weight: 20, reps: 5 }, { weight: 70, reps: 5 }],
  });

  const [updated] = applyAccessoryPlanToWorkouts([saved], [generated], new Set(), saved.number);
  expect(updated.lifts[0].warmups).toEqual(saved.lifts[0].warmups);
  expect(updated.lifts[0].sets[0].done).toBe(true);
  expect(updated.lifts[1].warmups).toEqual(generated.lifts[1].warmups);
});

test.each(['training', 'meet'])('migrates preparation-only progress into the shared section across a %s reload', type => {
  const saved = multiLiftWorkout({ done: false });
  saved.type = type;
  saved.lifts[0].prepItems = [{ labelKey: 'prepHipOpeners', done: true }];
  const generated = multiLiftWorkout({ done: false });
  generated.type = type;
  generated.prepItems = [{ labelKey: 'prepHipOpeners', done: false }];
  generated.lifts[0].prepItems = [];

  const [restored] = mergeGeneratedWorkoutStructure(
    JSON.parse(JSON.stringify([saved])), [generated], [], 1
  );

  expect(restored.prepItems[0].done).toBe(true);
  expect(restored.lifts[0].warmups[0].done).toBe(false);
  expect(restored.lifts[0].sets[0].done).toBe(false);
});

test.each(['adjusted', 'done', 'failed', 'skipped'])(
  'preserves a Row that was %s before the main work, across reload and accessory regeneration', state => {
    const generated = multiLiftWorkout({ done: false });
    generated.lift = 'Bench';
    generated.lifts[0].lift = 'Bench';
    generated.accessories = generateAccessoriesForWorkout(generated, {
      accessoryMode: 'standard', oneRMs: { Squat: 100, Bench: 70, Deadlift: 120 }, smart: true,
    });
    const saved = JSON.parse(JSON.stringify(generated));
    const savedRow = saved.accessories.find(item => item.key === 'row');
    if (state === 'adjusted') {
      savedRow.weights[0] = 25;
      savedRow.adjustedFromOriginal[0] = true;
    } else {
      savedRow[state] = [true, false, false, false];
    }

    const reloaded = mergeGeneratedWorkoutStructure(JSON.parse(JSON.stringify([saved])), [generated], [], 1);
    const [restored] = applyAccessoryPlanToWorkouts(reloaded, [generated], new Set(), generated.number);
    expect(restored.accessories.find(item => item.key === 'row')).toEqual(savedRow);
    expect(restored.lifts[0].sets[0].done).toBe(false);
  }
);

test('preserves in-progress data for a flat (non-multi-lift) workout too', () => {
  const restoredWorkout = {
    number: 3,
    type: 'training',
    lift: 'Bench',
    lifts: [],
    warmups: [{ reps: 5, weight: 20, done: true }],
    sets: [
      { labelKey: 'topTriple', reps: 3, pct: 0.7, weight: 70, originalWeight: 70, done: true },
    ],
    prepItems: [],
  };
  const generatedWorkout = {
    number: 3,
    type: 'training',
    lift: 'Bench',
    lifts: [],
    warmups: [{ reps: 5, weight: 20, done: false }],
    sets: [
      { labelKey: 'topTriple', reps: 3, pct: 0.7, weight: 70, originalWeight: 70, done: false },
    ],
    prepItems: [],
  };

  const result = mergeGeneratedWorkoutStructure(
    [restoredWorkout],
    [generatedWorkout],
    [],
    1
  );

  expect(result[0].sets[0].done).toBe(true);
  expect(result[0].warmups[0].done).toBe(true);
});

test('does not touch an already-completed workout, regardless of user progress', () => {
  const completedWorkout = multiLiftWorkout({ done: true });
  const freshWorkout = {
    ...multiLiftWorkout({ done: false }),
    label: 'Freshly Regenerated',
  };
  const history = [{ cycle: 1, workoutNumber: 5, workoutSnapshot: completedWorkout }];

  const result = mergeGeneratedWorkoutStructure(
    [completedWorkout],
    [freshWorkout],
    history,
    1
  );

  expect(result[0].label).not.toBe('Freshly Regenerated');
  expect(result[0].lifts[0].sets[0].done).toBe(true);
});

test('repairs duplicated meet warmup padding while preserving checked progress', () => {
  const attempt = weight => ({
    reps: 1,
    weight,
    originalWeight: weight,
    done: false,
    failed: false,
    skipped: false,
  });
  const restoredWorkout = {
    number: 46,
    type: 'meet',
    lifts: [{
      lift: 'Squat',
      warmups: [20, 20, 20, 20, 30].map((weight, index) => ({
        reps: weight === 30 ? 3 : 5,
        weight,
        originalWeight: weight,
        done: index === 0,
      })),
      sets: [37.5, 42.5, 45].map(attempt),
    }],
    warmups: [],
    sets: [37.5, 42.5, 45].map(attempt),
  };
  const generatedWorkout = {
    ...restoredWorkout,
    lifts: [{
      ...restoredWorkout.lifts[0],
      warmups: [
        { reps: 5, weight: 20, originalWeight: 20, done: false },
        { reps: 3, weight: 30, originalWeight: 30, done: false },
      ],
    }],
  };

  const [result] = mergeGeneratedWorkoutStructure(
    [restoredWorkout],
    [generatedWorkout],
    [],
    1
  );

  expect(result.lifts[0].warmups).toEqual([
    { reps: 5, weight: 20, originalWeight: 20, done: true },
    { reps: 3, weight: 30, originalWeight: 30, done: false },
  ]);
  expect(result.lifts[0].sets).toEqual(restoredWorkout.lifts[0].sets);
});

test.each(['warmup', 'workSet', 'completed'])('warm-up regeneration preserves saved %s progress and the entire prescription', progress => {
  const saved = multiLiftWorkout({ done: false });
  // A saved ladder from before the 90% cap is deliberately left untouched.
  saved.lifts[0].warmups = [20, 70, 80].map(weight => ({ weight, reps: 1, done: false }));
  if (progress === 'warmup') saved.lifts[0].warmups[0].done = true;
  if (progress === 'workSet') saved.lifts[0].sets[0].failed = true;
  if (progress === 'completed') saved.completed = true;
  const generated = multiLiftWorkout({ done: false });
  generated.lifts[0].warmups = generateWarmups(generated.lifts[0].sets);
  const history = progress === 'completed'
    ? [{ cycle: 1, workoutNumber: saved.number, lift: 'Squat', workoutSnapshot: saved }]
    : [];
  const merged = mergeGeneratedWorkoutStructure([saved], [generated], history, 1);
  expect(merged[0].lifts[0]).toEqual(saved.lifts[0]);
  const reloaded = hydrateWorkoutsWithHistory(JSON.parse(JSON.stringify(merged)), history, 1);
  expect(reloaded[0].lifts[0]).toEqual(saved.lifts[0]);
});

test.each(['training', 'meet'])('manual half-kilograms survive reload and regeneration of a %s', type => {
  const saved = multiLiftWorkout({ done: false });
  saved.type = type;
  saved.lifts[0].sets[0] = { ...saved.lifts[0].sets[0], weight: 89.5, adjustedFromOriginal: true };
  const generated = multiLiftWorkout({ done: false });
  generated.type = type;
  const [reloaded] = mergeGeneratedWorkoutStructure(JSON.parse(JSON.stringify([saved])), [generated], [], 1);
  expect(reloaded.lifts[0].sets[0]).toMatchObject({ weight: 89.5, originalWeight: 90, adjustedFromOriginal: true });
});

test.each([false, true])('warm-up rep correction respects a session already started: %s', started => {
  const make = reps => ({ ...multiLiftWorkout({ done: false }), lifts: [{
    ...multiLiftWorkout({ done: false }).lifts[0],
    warmups: reps.map((count, index) => ({ reps: count, weight: [20, 60, 80][index], done: started && index === 0 })),
  }] });
  const old = make([5, 3, 3]);
  const fresh = make([5, 5, 3]);
  const [merged] = applyAccessoryPlanToWorkouts(JSON.parse(JSON.stringify([old])), [fresh], new Set(), old.number);
  expect(merged.lifts[0].warmups.map(set => set.reps)).toEqual(started ? [5, 3, 3] : [5, 5, 3]);
  expect(merged.lifts[0].warmups[0].done).toBe(started);
});

test.each([false, true])('exercise notes survive a saved checkpoint and regeneration with checked sets: %s', done => {
  const profile = { history: [], inProgress: { workouts: [multiLiftWorkout({ done: false })] } };
  const workout = multiLiftWorkout({ done });
  workout.exerciseNotes = { 'lift:Squat:standard': 'Keep the same stance' };
  try {
    const checkpoint = saveProfile(localStorage, profile);
    saveProfile(localStorage, { ...profile, inProgress: { workouts: [workout] } }, checkpoint);
    const restored = readProfile(localStorage);
    const [merged] = mergeGeneratedWorkoutStructure(
      restored.inProgress.workouts, [multiLiftWorkout({ done: false })], restored.history, 1
    );
    expect(merged.exerciseNotes).toEqual(workout.exerciseNotes);
    expect(merged.lifts[0].sets.map(set => set.done)).toEqual([done, false]);
    expect(restored.history).toEqual([]);
  } finally {
    clearProfile(localStorage);
  }
});
