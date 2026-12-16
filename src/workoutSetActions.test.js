import { epley, getHistoryMaxCandidates } from './workoutHistoryStats';
import { mergeAccessoryPrsFromWorkout } from './completionState';
import {
  cycleWorkoutSetReps,
  restartWorkout,
  cycleAccessorySetReps,
  changeOpenAccessorySetWeight,
  changeOpenMeetAttemptWeights,
  changeOpenWorkoutSetWeight,
  markOpenAccessorySetFailed,
  markOpenWorkoutSetFailed,
  restoreOpenAccessorySetWeight,
  restoreOpenMeetAttemptWeights,
  restoreOpenWorkoutSetWeight,
} from './workoutSetActions';

function openSet(weight = 100, pct = 0.75) {
  return {
    weight,
    originalWeight: weight,
    pct,
    originalPct: pct,
    reps: 3,
    done: false,
    failed: false,
    skipped: false,
  };
}

test('an open work set can be adjusted, restored and marked missed', () => {
  const adjusted = changeOpenWorkoutSetWeight(openSet(), 95);

  expect(adjusted).toMatchObject({
    weight: 95,
    originalWeight: 100,
    adjustedFromOriginal: true,
    done: false,
  });
  expect(adjusted.pct).toBeCloseTo(0.7125);

  expect(restoreOpenWorkoutSetWeight(adjusted)).toMatchObject({
    weight: 100,
    pct: 0.75,
    adjustedFromOriginal: false,
    done: false,
  });

  expect(markOpenWorkoutSetFailed(adjusted)).toMatchObject({
    weight: 95,
    originalWeight: 100,
    done: true,
    failed: true,
    skipped: true,
    failedWeight: 95,
    adjustedFromOriginal: true,
  });
});

test('set actions never rewrite a completed or missed performance', () => {
  const completed = { ...openSet(), done: true };
  const missed = { ...openSet(), done: true, failed: true, skipped: true };

  expect(changeOpenWorkoutSetWeight(completed, 90)).toBe(completed);
  expect(restoreOpenWorkoutSetWeight(completed)).toBe(completed);
  expect(markOpenWorkoutSetFailed(completed)).toBe(completed);
  expect(changeOpenWorkoutSetWeight(missed, 90)).toBe(missed);
  expect(restoreOpenWorkoutSetWeight(missed)).toBe(missed);
});

test('meet attempt adjustment stays available after warmups and preserves earlier attempts', () => {
  const attempts = [
    { ...openSet(100, 0.9), labelKey: 'opener', reps: 1, done: true },
    { ...openSet(110, 0.975), labelKey: 'secondAttempt', reps: 1 },
    { ...openSet(115, 1.025), labelKey: 'thirdAttempt', reps: 1 },
  ];

  const adjusted = changeOpenMeetAttemptWeights(attempts, 1, 115);

  expect(adjusted.map(set => set.weight)).toEqual([100, 115, 117.5]);
  expect(adjusted[0]).toBe(attempts[0]);
  expect(adjusted[0].done).toBe(true);
  expect(adjusted[1]).toMatchObject({
    done: false,
    adjustedFromOriginal: true,
  });
  expect(adjusted[2]).toMatchObject({
    done: false,
    adjustedFromOriginal: true,
  });
});

test('meet attempt adjustment keeps every open future attempt strictly higher', () => {
  const attempts = [
    { ...openSet(90, 0.9), labelKey: 'opener', reps: 1 },
    { ...openSet(97.5, 0.975), labelKey: 'secondAttempt', reps: 1 },
    { ...openSet(102.5, 1.025), labelKey: 'thirdAttempt', reps: 1 },
  ];

  expect(changeOpenMeetAttemptWeights(attempts, 0, 102.5).map(set => set.weight))
    .toEqual([102.5, 105, 107.5]);

  const afterMissedOpener = [
    { ...attempts[0], done: true, failed: true, skipped: true },
    attempts[1],
    attempts[2],
  ];
  expect(changeOpenMeetAttemptWeights(afterMissedOpener, 1, 85).map(set => set.weight))
    .toEqual([90, 85, 102.5]);
});

test('a lowered third attempt stays exactly as confirmed after a failed second attempt', () => {
  const attempts = [
    { ...openSet(162.5, 0.9), labelKey: 'opener', reps: 1, done: true },
    {
      ...openSet(175, 0.975),
      labelKey: 'secondAttempt',
      reps: 1,
      done: true,
      failed: true,
      skipped: true,
    },
    { ...openSet(185, 1.025), labelKey: 'thirdAttempt', reps: 1 },
  ];

  const adjusted = changeOpenMeetAttemptWeights(attempts, 2, 175);

  expect(adjusted.map(set => set.weight)).toEqual([162.5, 175, 175]);
  expect(adjusted[0]).toBe(attempts[0]);
  expect(adjusted[1]).toBe(attempts[1]);
  expect(adjusted[2]).toMatchObject({
    weight: 175,
    originalWeight: 185,
    adjustedFromOriginal: true,
    done: false,
  });
});

test('restoring a meet attempt cannot make it lower than a completed earlier attempt', () => {
  const attempts = [
    { ...openSet(100, 0.9), originalWeight: 90, labelKey: 'opener', reps: 1, done: true },
    { ...openSet(102.5, 0.975), originalWeight: 97.5, labelKey: 'secondAttempt', reps: 1,
      adjustedFromOriginal: true },
    { ...openSet(105, 1.025), originalWeight: 102.5, labelKey: 'thirdAttempt', reps: 1,
      adjustedFromOriginal: true },
  ];

  const restored = restoreOpenMeetAttemptWeights(attempts, 1);
  expect(restored.map(set => set.weight)).toEqual([100, 102.5, 105]);
  expect(restored[0]).toBe(attempts[0]);
  expect(restored[1].adjustedFromOriginal).toBe(true);
});

test('weighted accessory actions affect only an open set', () => {
  const accessory = {
    weights: [40, 40, 40],
    originalWeights: [40, 40, 40],
    done: [true, false, false],
    failed: [false, false, false],
    skipped: [false, false, false],
  };

  expect(changeOpenAccessorySetWeight(accessory, 0, 35)).toBe(accessory);

  const adjusted = changeOpenAccessorySetWeight(accessory, 1, 35);
  expect(adjusted.weights).toEqual([40, 35, 40]);
  expect(adjusted.adjustedFromOriginal).toEqual([false, true, false]);

  const restored = restoreOpenAccessorySetWeight(adjusted, 1);
  expect(restored.weights).toEqual([40, 40, 40]);
  expect(restored.adjustedFromOriginal).toEqual([false, false, false]);

  const missed = markOpenAccessorySetFailed(adjusted, 1);
  expect(missed).toMatchObject({
    done: [true, true, false],
    failed: [false, true, false],
    skipped: [false, true, false],
    failedWeights: [null, 35, null],
  });
});

test.each([0, 1, 2])('manual half-kilogram meet attempt %s survives saving and restore', index => {
  const attempts = [90, 100, 105].map(weight => openSet(weight));
  const requested = [90.5, 100.5, 104][index];
  const edited = changeOpenMeetAttemptWeights(attempts, index, requested);
  expect(edited[index].weight).toBe(requested);
  const reloaded = JSON.parse(JSON.stringify(edited));
  expect(reloaded[index].weight).toBe(requested);
  expect(restoreOpenMeetAttemptWeights(reloaded, index)[index].weight).toBe(attempts[index].weight);
  expect(markOpenWorkoutSetFailed(edited[index]).failedWeight).toBe(requested);
});

test('editing an earlier attempt preserves later manual weights and rounds automatic corrections up', () => {
  const attempts = [90, 100.5, 104].map(weight => openSet(weight));
  expect(changeOpenMeetAttemptWeights(attempts, 0, 90.5).map(s => s.weight))
    .toEqual([90.5, 100.5, 104]);
  expect(changeOpenMeetAttemptWeights(attempts, 0, 104).map(s => s.weight))
    .toEqual([104, 107.5, 110]);
});

test('manual work and accessory half-kilograms survive completion and serialization', () => {
  const set = changeOpenWorkoutSetWeight(openSet(), 99.5);
  expect(JSON.parse(JSON.stringify({ ...set, done: true })).weight).toBe(99.5);
  const accessory = changeOpenAccessorySetWeight({ weights: [20], done: [false] }, 0, 20.5);
  expect(JSON.parse(JSON.stringify(accessory)).weights).toEqual([20.5]);
});

test('work-set taps count down from the prescribed reps, record failure at zero and reset', () => {
  const planned = { ...openSet(), reps: 5 };
  let set = cycleWorkoutSetReps(planned);
  expect(set).toMatchObject({ reps: 5, done: true, failed: false });
  for (const reps of [4, 3, 2, 1]) {
    set = cycleWorkoutSetReps(set);
    expect(set).toMatchObject({ reps, plannedReps: 5, done: true, failed: false });
    expect(getHistoryMaxCandidates({ lift: 'Squat', sets: [set] }))
      .toEqual({ oneRM: 100, e1rm: epley(100, reps) });
  }
  set = cycleWorkoutSetReps(set);
  expect(set).toMatchObject({ reps: 0, plannedReps: 5, done: true, failed: true, skipped: true });
  expect(getHistoryMaxCandidates({ lift: 'Squat', sets: [set] })).toEqual({ oneRM: 0, e1rm: 0 });
  expect(cycleWorkoutSetReps(set)).toMatchObject({ reps: 5, done: false, failed: false, skipped: false });
  expect(cycleWorkoutSetReps(markOpenWorkoutSetFailed(planned))).toMatchObject({ reps: 5, done: false });
});

test('accessory counts are per set, and only successful sets contribute to a weight record', () => {
  let accessory = { key: 'row', reps: 2, weights: [20, 40], done: [false, false] };
  accessory = cycleAccessorySetReps(cycleAccessorySetReps(accessory, 0), 0);
  expect(accessory.completedReps).toEqual([1, null]);
  accessory = markOpenAccessorySetFailed(accessory, 1);
  expect(mergeAccessoryPrsFromWorkout({}, { accessories: [accessory] })).toEqual({ row: 20 });
  accessory = cycleAccessorySetReps(accessory, 0);
  expect(accessory.completedReps).toEqual([0, null]);
  expect(accessory.failed).toEqual([true, true]);
  expect(mergeAccessoryPrsFromWorkout({}, { accessories: [accessory] })).toEqual({});
  expect(cycleAccessorySetReps(accessory, 0)).toMatchObject({ completedReps: [null, null], done: [false, true] });
});

test('timed accessories still toggle without counting down time or reps', () => {
  const accessory = { reps: 1, durationSeconds: 30, done: [false] };
  const completed = cycleAccessorySetReps(accessory, 0);
  expect(completed.done).toEqual([true]);
  expect(cycleAccessorySetReps(completed, 0)).toMatchObject({ durationSeconds: 30, done: [false], failed: [false] });
});

test('bodyweight reps count down per set and reset after zero or a direct skip', () => {
  const acc = { key: 'deadBug', bodyweight: true, perSide: true, reps: 8, done: [false, true], completedReps: [null, 6] };
  let logged = cycleAccessorySetReps(acc, 0);
  expect(logged.done).toEqual([true, true]);
  for (let reps = 7; reps >= 0; reps--) {
    logged = cycleAccessorySetReps(logged, 0);
    expect(logged).toMatchObject({
      reps: 8, done: [true, true], completedReps: [reps, 6],
      failed: [reps === 0, false], skipped: [reps === 0, false],
    });
  }
  for (const result of [logged, markOpenAccessorySetFailed(acc, 0)]) {
    expect(cycleAccessorySetReps(result, 0)).toMatchObject({
      done: [false, true], skipped: [false, false], failed: [false, false], completedReps: [null, 6],
    });
  }
});

test('restart clears only session progress and restores targets without mutating the plan', () => {
  const set = { done: true, failed: true, skipped: true, plannedReps: 5, reps: 0, originalWeight: 60, weight: 55 };
  const workout = { type: 'training', number: 7, liftReductions: { Bench: 10 },
    prepItems: [{ done: true, skipped: true }], cooldownItems: [{ done: true }],
    warmups: [set], sets: [set], lifts: [{ lift: 'Bench', warmups: [set], sets: [set] }],
    accessories: [{ done: [true], weights: [15], originalWeights: [20], failed: [true], completedReps: [0] }] };
  const reset = restartWorkout(workout);
  for (const block of [reset, reset.lifts[0]]) {
    for (const item of [...block.warmups, ...block.sets]) {
      expect(item).toMatchObject({ done: false, failed: false, skipped: false, reps: 5, weight: 60 });
      expect(item).not.toHaveProperty('plannedReps');
    }
  }
  expect(reset).toMatchObject({ number: 7, liftReductions: { Bench: 10 },
    prepItems: [{ done: false, skipped: false }], cooldownItems: [{ done: false }],
    accessories: [{ done: [false], weights: [20], failed: [false], completedReps: [null] }] });
  expect(workout.sets[0].done).toBe(true);
  const completed = { ...workout, completed: true };
  expect(restartWorkout(completed)).toBe(completed);
});

test('manual reps survive completion, decrement against the planned count and reset', () => {
  const edited = changeOpenWorkoutSetWeight(openSet(), 100, 4);
  expect(edited).toMatchObject({ reps: 4, plannedReps: 3 });
  const logged = cycleWorkoutSetReps(edited);
  expect(logged).toMatchObject({ done: true, reps: 4, plannedReps: 3 });
  expect(cycleWorkoutSetReps(logged)).toMatchObject({ reps: 3, plannedReps: 3 });
  expect(changeOpenWorkoutSetWeight(logged, 95, 6)).toBe(logged);
  expect(restoreOpenWorkoutSetWeight(changeOpenWorkoutSetWeight(edited, 90, 2)))
    .toMatchObject({ weight: 100, reps: 3 });
  expect(restartWorkout({ sets: [logged] }).sets[0]).toMatchObject({ done: false, reps: 3 });
});

test('accessory rep changes persist when logged and can be restored while open', () => {
  const initial = { reps: 8, weights: [30, 30], done: [true, false] };
  const edited = changeOpenAccessorySetWeight(initial, 1, 25, 10);
  expect(cycleAccessorySetReps(edited, 1).completedReps).toEqual([null, 10]);
  expect(restoreOpenAccessorySetWeight(edited, 1)).toMatchObject({ weights: [30, 30], completedReps: [null, null] });
});
