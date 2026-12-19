import { getActiveMultiLiftStep, preparationOwners } from './workoutFocusSequence';

const workoutSetup = {
  preparation: {
    enabled: true,
    byLift: {
      Squat: [{ key: 'prepHipOpeners', sets: 2, reps: 10 }],
      Bench: [{ key: 'prepBandPullApart', sets: 2, reps: 20 }],
      Deadlift: [],
    },
  },
  accessories: { enabled: false, byLift: {} },
};

function workout({ squatPrep = false, benchPrep = false, squatWarmup = false, squatSet = false } = {}) {
  return {
    prepItems: [
      { labelKey: 'prepHipOpeners', done: squatPrep },
      { labelKey: 'prepBandPullApart', done: benchPrep },
    ],
    lifts: [
      { lift: 'Squat', warmups: [{ done: squatWarmup }], sets: [{ done: squatSet }] },
      { lift: 'Bench', warmups: [{ done: false }], sets: [{ done: false }] },
    ],
  };
}

test('focus alternates preparation and main work by lift while preparation stays in one list', () => {
  expect(getActiveMultiLiftStep(workout(), workoutSetup)).toEqual({ type: 'prep', liftIndex: 0, index: 0 });
  expect(getActiveMultiLiftStep(workout({ squatPrep: true }), workoutSetup))
    .toEqual({ type: 'warmup', liftIndex: 0, index: 0 });
  expect(getActiveMultiLiftStep(workout({ squatPrep: true, squatWarmup: true }), workoutSetup))
    .toEqual({ type: 'set', liftIndex: 0, index: 0 });
  expect(getActiveMultiLiftStep(workout({ squatPrep: true, squatWarmup: true, squatSet: true }), workoutSetup))
    .toEqual({ type: 'prep', liftIndex: 1, index: 1 });
  expect(getActiveMultiLiftStep(workout({ squatPrep: true, benchPrep: true, squatWarmup: true, squatSet: true }), workoutSetup))
    .toEqual({ type: 'warmup', liftIndex: 1, index: 0 });
});

test('older unlinked preparation uses lift-specific fallback without altering the workout', () => {
  const original = workout({ squatPrep: true, squatWarmup: true, squatSet: true });
  expect(getActiveMultiLiftStep(original, null, 'basicFirst'))
    .toEqual({ type: 'prep', liftIndex: 1, index: 1 });
  expect(original.prepItems[1]).toEqual({ labelKey: 'prepBandPullApart', done: false });
});

test('a shared movement selected for both lifts belongs to its first workout lift', () => {
  const sharedSetup = {
    ...workoutSetup,
    preparation: { enabled: true, byLift: {
      Squat: [{ key: 'prepLightRows', sets: 2, reps: 15 }],
      Bench: [{ key: 'prepLightRows', sets: 2, reps: 15 }],
      Deadlift: [],
    } },
  };
  const sharedWorkout = {
    prepItems: [{ labelKey: 'prepLightRows', done: false }],
    lifts: workout().lifts,
  };
  expect(getActiveMultiLiftStep(sharedWorkout, sharedSetup))
    .toEqual({ type: 'prep', liftIndex: 0, index: 0 });
});

test('optional preparation does not reclaim focus after a warm-up is skipped', () => {
  const training = { ...workout(), type: 'training' };
  Object.assign(training.lifts[0].warmups[0], { done: true, skipped: true });
  expect(getActiveMultiLiftStep(training, workoutSetup)).toEqual({ type: 'set', liftIndex: 0, index: 0 });
  training.lifts[0].sets[0].done = true;
  expect(getActiveMultiLiftStep(training, workoutSetup)).toEqual({ type: 'prep', liftIndex: 1, index: 1 });
});

test('a preferred lift keeps its own preparation and set indices until finished', () => {
  const day = { ...workout(), type: 'training' };
  const focus = () => getActiveMultiLiftStep(day, workoutSetup, undefined, undefined, 'Bench');
  expect(focus()).toEqual({ type: 'prep', liftIndex: 1, index: 1 });
  day.prepItems[1].done = true;
  expect(focus()).toEqual({ type: 'warmup', liftIndex: 1, index: 0 });
  day.lifts[1].warmups[0].done = true;
  expect(focus()).toEqual({ type: 'set', liftIndex: 1, index: 0 });
  day.lifts[1].sets[0].done = true;
  expect(focus()).toEqual({ type: 'prep', liftIndex: 0, index: 0 });
  expect(day.lifts.map(block => block.lift)).toEqual(['Squat', 'Bench']);
  day.type = 'meet';
  day.lifts[1].sets[0].done = false;
  expect(focus().liftIndex).toBe(0);
});

test('only open shared preparation follows a chosen training lift', () => {
  const shared = { key: 'catCamel', sets: 1, reps: 8 };
  const setup = { preparation: { enabled: true, byLift: {
    Squat: [shared, { key: 'birdDog' }], Deadlift: [shared], Bench: [],
  } } };
  const day = { type: 'training', lifts: ['Squat','Deadlift'].map(lift => ({
    lift, warmups: [{ done: false }], sets: [{ done: false }],
  })), prepItems: [{ labelKey: 'catCamel' }, { labelKey: 'birdDog' }] };
  const owners = preferred => preparationOwners(day, setup, 'basicFirst', preferred);
  expect(owners('Deadlift')).toEqual(['Deadlift','Squat']);
  expect(getActiveMultiLiftStep(day, setup, 'basicFirst', owners('Deadlift'), 'Deadlift'))
    .toEqual({ type: 'prep', liftIndex: 1, index: 0 });
  expect(owners('Squat')).toEqual(['Squat','Squat']);
  day.prepItems[0] = { ...day.prepItems[0], done: true, lift: 'Deadlift' };
  expect(owners('Squat')).toEqual(['Deadlift','Squat']);
});
