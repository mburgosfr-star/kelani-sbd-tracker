import { readProfile } from './workoutPersistence';
import {
  adjustRemainingLoads, buildReducedWorkout, buildSmartReturnTraining,
  SMART_RETURN_TRAINING,
  getDaysSinceLastCompletedWorkout,
  restoreSmartReturnTraining,
} from './smartReturnTraining';
import {
  buildSmartReadinessSignals,
  generateWorkoutsForTrainingModel,
  isSmartIdealRoutePristine,
} from './smartTrainingEngine';
import { TRAINING_MODELS } from './smartTrainingConstants';
import { applyAccessoryPlanToWorkouts } from './accessoryGeneration';
import { mergeGeneratedWorkoutStructure } from './workoutStateMerge';
import { warmupLoadJumpsNeverIncrease } from './warmupAndPrepGeneration';
import { formatSetPercentDisplay } from './workoutHistoryStats';
import { fireEvent, render, screen } from '@testing-library/react';
import { applyWorkoutWeightLimits, estimateCompensatedReps, setWorkoutWeightLimitDisabled } from './weightLimits';
import App, { CurrentWorkout, resolveWorkoutEffortForCompletion } from './App';
import { translations } from './translations';

const options = {
  programProfile: 'kelaniSbd',
  athleteLevel: 'intermediate',
  squat: 150,
  bench: 100,
  deadlift: 200,
  accessoryMode: 'standard',
  preparationMode: 'off',
  history: [],
  currentIndex: 0,
  currentCycle: 1,
};

test('suggestion uses the latest completed session date, including older Dutch dates', () => {
  const history = [
    { date: '20-09-2026', workoutSnapshot: { completed: true } },
    { date: '26-09-2026', workoutSnapshot: { completed: true } },
    { date: '01-10-2026', restDay: true, workoutSnapshot: { type: 'rest', completed: true } },
    { date: '02-10-2026', manualMax: true, workoutSnapshot: { completed: true } },
  ];
  expect(getDaysSinceLastCompletedWorkout(history, new Date(2026, 9, 3))).toBe(7);
  expect(getDaysSinceLastCompletedWorkout([
    ...history,
    { workoutSnapshot: { completed: true, completedAt: '2026-10-02T18:00:00+02:00' } },
  ], new Date(2026, 9, 3))).toBe(1);
  expect(getDaysSinceLastCompletedWorkout([], new Date(2026, 9, 3))).toBeNull();
});

test('return choice lightens only the current Smart training and can be restored', () => {
  const generated = generateWorkoutsForTrainingModel(TRAINING_MODELS.SMART, options);
  const regular = generated[0];
  const lighter = buildSmartReturnTraining(regular);

  expect(lighter).toMatchObject({
    number: regular.number,
    type: 'training',
    smartDayType: 'deload',
    smartReturnTraining: true,
    smartIdealRoute: regular.smartIdealRoute,
    smartReturnTrainingVersion: SMART_RETURN_TRAINING.version,
  });
  expect(lighter.lifts.map(block => block.lift)).toEqual(regular.lifts.map(block => block.lift));
  expect(lighter.accessories.map(accessory => accessory.key))
    .toEqual(regular.accessories.map(accessory => accessory.key));
  lighter.accessories.forEach((accessory, index) => {
    expect(accessory.weights.length).toBe(regular.accessories[index].weights.length);
    accessory.weights.forEach((weight, setIndex) => {
      expect(weight).toBeLessThanOrEqual(regular.accessories[index].weights[setIndex]);
    });
  });
  lighter.lifts.forEach((block, index) => {
    expect(block.sets.length).toBeGreaterThanOrEqual(1);
    expect(block.sets.filter(set => ['backoff', 'workSets'].includes(set.labelKey)).length).toBeLessThanOrEqual(7);
    if (block.sets[1]?.labelKey === 'backoff') expect(block.sets.length - 1).toBe((block.sets[1].reps) - 2);
        else expect((block.sets.length + block.warmups.length) % 5).toBe(0);
    block.sets.slice(0, Math.min(block.sets.length, regular.lifts[index].sets.length)).forEach((set, setIndex) => {
      expect(set.weight).toBeLessThanOrEqual(regular.lifts[index].sets[setIndex].weight);
      expect(set.weight % 0.5).toBe(0);
    });
    expect(block.warmups.every(warmup => warmup.weight < block.sets[0].weight)).toBe(true);
    expect(warmupLoadJumpsNeverIncrease(
      block.warmups.map(warmup => warmup.weight), block.sets[0].weight
    )).toBe(true);
  });
  expect(lighter.prepItems).toEqual(regular.prepItems);
  expect(restoreSmartReturnTraining(lighter)).toEqual(regular);
});

test('the reported low-load collisions keep a real top/back-off difference', () => {
  const makeSet = (lift, labelKey, weight, pct, reps) => ({
    lift, labelKey, weight, originalWeight: weight,
    pct, precisePct: pct, originalPct: pct, reps, done: false,
  });
  const regular = {
    type: 'training',
    lifts: [
      { lift: 'Squat', sets: [
        makeSet('Squat', 'topSingle', 40, 0.9, 1),
        ...Array.from({ length: 5 }, () => makeSet('Squat', 'backoff', 37.5, 0.825, 4)),
      ] },
      { lift: 'Bench', sets: [
        makeSet('Bench', 'topTriple', 27.5, 0.775, 3),
        ...Array.from({ length: 3 }, () => makeSet('Bench', 'backoff', 27.5, 0.775, 6)),
      ] },
    ],
    accessories: [{ key: 'row', weights: [15, 15, 15, 15], originalWeights: [15, 15, 15, 15] }],
    prepItems: [{ key: 'hipOpeners', done: false }],
  };
  const lighter = buildSmartReturnTraining(regular);

  expect(lighter.lifts[0].sets[0].weight).toBe(36);
  expect(lighter.lifts[0].sets[1].weight).toBe(34);
  expect(lighter.lifts[1].sets[0].weight).toBe(25);
  expect(lighter.lifts[1].sets[1].weight).toBe(22.5);
  lighter.lifts.forEach(block => {
    expect(block.sets.length).toBeGreaterThanOrEqual(1);
    expect((block.warmups.length + block.sets.length) % 5).toBe(0);
    expect(block.sets[1].pct).toBeLessThan(block.sets[0].pct);
  });
  expect(lighter.accessories[0].weights).toEqual([12, 12, 12, 12]);
  expect(lighter.prepItems).toEqual(regular.prepItems);
});

test('rounded beginner top and back-off loads have matching displayed percentages', () => {
  const regular = generateWorkoutsForTrainingModel(TRAINING_MODELS.SMART, {
    ...options,
    athleteLevel: 'beginner',
    squat: 45,
    bench: 35,
    deadlift: 65,
  })[0];
  const lighter = buildSmartReturnTraining(regular);

  lighter.lifts.forEach(block => {
    const top = block.sets.find(set => /^top|^heavySingle/.test(set.labelKey));
    const backoffs = block.sets.filter(set => set.labelKey === 'backoff');
    if (top && backoffs.length) {
      backoffs.forEach(set => expect(set.weight).toBeLessThan(top.weight));
    }
    const percentByWeight = new Map();
    block.sets.forEach(set => {
      const display = formatSetPercentDisplay(set.prescribedPct || set.pct);
      if (percentByWeight.has(set.weight)) {
        expect(display).toBe(percentByWeight.get(set.weight));
      }
      percentByWeight.set(set.weight, display);
    });
  });
});

test('the chosen return workout survives save/reload merging and does not change future route slots', () => {
  const generated = generateWorkoutsForTrainingModel(TRAINING_MODELS.SMART, options);
  const lighter = buildSmartReturnTraining(generated[0]);
  const saved = JSON.parse(JSON.stringify([lighter, ...generated.slice(1)]));
  const merged = mergeGeneratedWorkoutStructure(saved, generated, [], 1);
  const regenerated = applyAccessoryPlanToWorkouts(merged, generated, new Set(), 1);

  expect(regenerated[0]).toEqual(lighter);
  expect(regenerated[1]).toEqual(generated[1]);
  expect(regenerated[2].smartIdealRoute).toEqual(generated[2].smartIdealRoute);
});

test('an untouched older return workout upgrades on reload without changing a started one', () => {
  const generated = generateWorkoutsForTrainingModel(TRAINING_MODELS.SMART, options);
  const current = buildSmartReturnTraining(generated[0]);
  const old = {
    ...current,
    smartReturnTrainingVersion: undefined,
    accessories: [],
    lifts: current.lifts.map(block => ({ ...block, sets: block.sets.slice(0, 2) })),
  };
  const upgraded = mergeGeneratedWorkoutStructure([old, ...generated.slice(1)], generated, [], 1)[0];
  expect(upgraded).toEqual(current);

  const prepStarted = {
    ...old,
    smartReturnBaseline: {
      ...old.smartReturnBaseline,
      prepItems: [{ labelKey: 'prepHipOpeners', done: false }],
    },
    prepItems: [{ labelKey: 'prepHipOpeners', done: true }],
  };
  const prepUpgraded = mergeGeneratedWorkoutStructure(
    [prepStarted, ...generated.slice(1)], generated, [], 1
  )[0];
  expect(prepUpgraded.smartReturnTrainingVersion).toBe(SMART_RETURN_TRAINING.version);
  expect(prepUpgraded.prepItems[0].done).toBe(true);
  expect(prepUpgraded.accessories).toEqual(current.accessories);

  const started = {
    ...old,
    lifts: old.lifts.map((block, index) => ({
      ...block,
      sets: block.sets.map((set, setIndex) => ({
        ...set,
        done: index === 0 && setIndex === 0,
      })),
    })),
  };
  expect(mergeGeneratedWorkoutStructure([started, ...generated.slice(1)], generated, [], 1)[0])
    .toEqual(started);
});

test('an easy return session leaves the next training day in place', () => {
  const first = buildSmartReturnTraining(
    generateWorkoutsForTrainingModel(TRAINING_MODELS.SMART, options)[0]
  );
  const completed = {
    ...first,
    completed: true,
    workoutEffort: 'easy',
    smartReturnBaseline: undefined,
    lifts: first.lifts.map(block => ({
      ...block,
      sets: block.sets.map(set => ({ ...set, done: true })),
    })),
  };
  const history = completed.lifts.map(block => ({
    cycle: 1,
    workoutNumber: 1,
    lift: block.lift,
    smartDayType: 'deload',
    workoutEffort: 'easy',
    workoutSnapshot: completed,
  }));
  const next = generateWorkoutsForTrainingModel(TRAINING_MODELS.SMART, {
    ...options,
    history,
    currentIndex: 1,
  })[1];

  expect(next.smartIdealRoute.workoutNumber).toBe(2);
  expect(next.smartDecisionSummary.readiness.meetProjection.pendingTooEasyAccelerationCount).toBe(0);
  expect(buildSmartReadinessSignals({ history, currentCycle: 1 }).rollingLiftExposureCounts)
    .toEqual({ Squat: 0, Bench: 0, Deadlift: 0 });
  expect(isSmartIdealRoutePristine({ history, currentCycle: 1 })).toBe(false);
});

test('the Workout screen places the reversible lighter choice beside completion', () => {
  const workout = generateWorkoutsForTrainingModel(TRAINING_MODELS.SMART, options)[0];
  const choose = vi.fn();
  const props = {
    trainingModel: TRAINING_MODELS.SMART,
    workout,
    currentCycle: 1,
    totalWorkouts: 28,
    isReadOnly: false,
    preparationMode: 'off',
    daysSinceLastWorkout: 7,
    canChangeReturnTraining: true,
    onChooseReturnTraining: choose,
    onComplete: vi.fn(),
    t: translations.nl,
  };

  const view = render(<CurrentWorkout {...props} />);
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /workoutinformatie/i })).not.toBeInTheDocument();
  const actions = screen.getByTestId('workout-actions');
  expect(actions).toContainElement(screen.getByRole('button', { name: translations.nl.completeWorkout }));
  expect(actions).toContainElement(screen.getByRole('button', { name: translations.nl.smartReturnTrainingChoose }));
  expect(actions).toHaveStyle({ display: 'flex', gap: '8px' });
  fireEvent.click(screen.getByRole('button', { name: translations.nl.smartReturnTrainingChoose }));
  expect(choose).not.toHaveBeenCalled();
  fireEvent.click(screen.getAllByRole('button', { name: '−20%' })[0]);
  fireEvent.click(screen.getByLabelText(translations.nl.liftLoadOngoing));
  fireEvent.click(screen.getByRole('button', { name: translations.nl.save }));
  expect(choose).toHaveBeenCalledWith(expect.objectContaining({ [workout.lifts[0].lift]: 20 }), true);

  view.rerender(<CurrentWorkout {...props} workout={buildSmartReturnTraining(workout)} />);
  expect(screen.getByTestId('smart-workout-explanation')).toHaveTextContent(translations.nl.smartReturnTrainingShort);
  fireEvent.click(screen.getByRole('button', { name: translations.nl.smartReturnTrainingRestore }));
  expect(choose).toHaveBeenCalledWith(false);
});


test.each(['nl', 'en', 'ca'])('lighter action is available in %s until the active Smart workout has no open work sets', language => {
  const t = translations[language];
  const workout = generateWorkoutsForTrainingModel(TRAINING_MODELS.SMART, options)[0];
  const props = { trainingModel: TRAINING_MODELS.SMART, workout, currentCycle: 1,
    totalWorkouts: 28, isReadOnly: false, canChangeReturnTraining: true,
    onChooseReturnTraining: vi.fn(), onComplete: vi.fn(), preparationMode: 'off', t };
  const view = render(<CurrentWorkout {...props} />);
  expect(screen.getByRole('button', { name: t.smartReturnTrainingChoose })).toBeEnabled();
  const started = { ...workout, lifts: workout.lifts.map((block, i) => i ? block : {
    ...block, warmups: block.warmups.map(set => ({ ...set, done: true })),
  }) };
  view.rerender(<CurrentWorkout {...props} workout={started} />);
  fireEvent.click(screen.getByRole('button', { name: t.smartReturnTrainingChoose }));
  expect(screen.getByText(t.remainingLoadHint)).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: t.cancel }));
  for (const override of [
    { isReadOnly: true },
    { canChangeReturnTraining: false },
    { workout: { ...workout, completed: true } },
    { workout: { ...workout, type: 'meet' } },
    { workout: { ...workout, type: 'rest' } },
    { trainingModel: TRAINING_MODELS.CLASSIC },
    { workout: { ...workout, lifts: workout.lifts.map(block => ({
      ...block, sets: block.sets.map(set => ({ ...set, done: true })),
    })) } },
  ]) {
    view.rerender(<CurrentWorkout {...props} {...override} />);
    expect(screen.queryByRole('button', { name: t.smartReturnTrainingChoose })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: t.smartReturnTrainingRestore })).not.toBeInTheDocument();
  }
});


test('upgrading a saved two-set return choice also upgrades the regular plan restored by its button', () => {
  const baseline = { number: 1, type: 'training', smartIdealRoute: { workoutNumber: 1 },
    lifts: [{ lift: 'Bench', warmups: [{ weight: 20 }, { weight: 50 }],
      sets: [{ labelKey: 'topSingle', weight: 90, originalWeight: 90, reps: 1, pct: 0.9 },
        ...Array.from({ length: 2 }, () => ({ labelKey: 'backoff', weight: 80, originalWeight: 80, reps: 3, pct: 0.8 }))],
    }] };
  const old = { ...baseline, smartReturnTraining: true, smartReturnTrainingVersion: 4,
    smartReturnBaseline: baseline };
  const restored = JSON.parse(JSON.stringify(old));
  const upgraded = mergeGeneratedWorkoutStructure([restored], [baseline], [], 1)[0];
  const regular = restoreSmartReturnTraining(upgraded);
  expect(upgraded.smartReturnTrainingVersion).toBe(SMART_RETURN_TRAINING.version);
  expect(regular.lifts[0].sets.filter(set => set.labelKey === 'backoff')).toHaveLength(7);
  expect(regular.lifts[0].sets.filter(set => set.labelKey === 'backoff').every(set =>
    set.weight === 80 && set.reps === 3 && set.pct === 0.8)).toBe(true);
  const started = { ...restored, lifts: restored.lifts.map(block => ({ ...block,
    sets: block.sets.map((set, index) => ({ ...set, done: index === 0 })),
  })) };
  expect(mergeGeneratedWorkoutStructure([started], [baseline], [], 1)[0]).toEqual(started);
});

test('reducing one lift preserves capped reps, effort baseline and other lifts through reload and reset', () => {
  const plan = generateWorkoutsForTrainingModel(TRAINING_MODELS.SMART, options)[0];
  const lift = plan.lifts[0].lift;
  const limits = { [lift]: 60 };
  const regular = applyWorkoutWeightLimits(plan, limits);
  const reduced = buildReducedWorkout(regular, { [lift]: 20 }, true);
  expect(reduced.lifts.slice(1)).toEqual(regular.lifts.slice(1));
  expect(reduced.accessories).toEqual(regular.accessories);
  expect(reduced.lifts[0].sets.map(s => s.reps)).toEqual(regular.lifts[0].sets.map(s => s.reps));
  expect(reduced.lifts[0].sets[0].weight).toBeLessThan(regular.lifts[0].sets[0].weight);
  expect(reduced.lifts[0].warmups.every(s => s.weight < reduced.lifts[0].sets[0].weight)).toBe(true);
  const saved = JSON.parse(JSON.stringify(reduced));
  expect(applyWorkoutWeightLimits(saved, limits)).toEqual(saved);
  expect(buildReducedWorkout(saved, { [lift]: 10 })).toEqual(buildReducedWorkout(regular, { [lift]: 10 }));
  expect(buildReducedWorkout(saved, {})).toEqual(JSON.parse(JSON.stringify(regular)));
  const set = saved.lifts[0].sets[0];
  set.done = true;
  expect(resolveWorkoutEffortForCompletion(saved, 'good')).toBe('good');
  set.weight -= 2.5;
  expect(resolveWorkoutEffortForCompletion(saved)).toBe('hard');
});

test('adjusting after warm-ups and again after the top set preserves logged work and uses absolute percentages', () => {
  const block = { lift: 'Squat', warmups: [{ weight: 20, done: true }, { weight: 60, done: true }],
    sets: [{ labelKey: 'topSet', weight: 120, reps: 3, pct: 0.9 },
      { labelKey: 'backoff', weight: 100, reps: 5, pct: 0.75 }] };
  const workout = { type: 'training', lifts: [block] };
  const first = adjustRemainingLoads(workout, { Squat: 10 });
  expect(first.warmups).toEqual(block.warmups);
  expect(first.sets[1].weight).toBe(90);
  first.sets[0].done = true;
  const next = adjustRemainingLoads(JSON.parse(JSON.stringify(first)), { Squat: 20 });
  expect(next.sets[0]).toEqual(first.sets[0]);
  expect(next.sets[1].weight).toBe(80);
  expect(next.warmups).toEqual(block.warmups);
  const reset = adjustRemainingLoads(next, { Squat: 0 });
  expect(reset.sets[1].weight).toBe(100);
  expect(reset.sets[0]).toEqual(first.sets[0]);
  next.sets[1].done = true;
  expect(resolveWorkoutEffortForCompletion(next)).toBe('hard');
  expect(adjustRemainingLoads(next, { Squat: 30 })).toBe(next);
});

test('a preselected reduction is neutral, further reductions count only once performed', () => {
  const regular = generateWorkoutsForTrainingModel(TRAINING_MODELS.SMART, options)[0];
  const lift = regular.lifts[0].lift;
  const first = adjustRemainingLoads(regular, { [lift]: 10 }, true);
  first.lifts[0].warmups.forEach(set => { set.done = true; });
  first.lifts[0].sets[0].done = true;
  const next = adjustRemainingLoads(first, { [lift]: 20 }, true);
  expect(resolveWorkoutEffortForCompletion(next, 'good')).toBe('good');
  expect(next.lifts[0].sets[1].effortBaselineWeight).toBe(first.lifts[0].sets[1].weight);
  next.lifts[0].sets[1].done = true;
  expect(resolveWorkoutEffortForCompletion(next)).toBe('hard');
});

test('mid-session percentages use the capped load and leave completed lifts and skipped work intact', () => {
  const limits = { Deadlift: 100 };
  const workout = applyWorkoutWeightLimits({ type: 'training', lifts: [
    { lift: 'Bench', sets: [{ labelKey: 'topSet', weight: 60, done: true, reps: 1 }] },
    { lift: 'Deadlift', sets: [{ labelKey: 'topSet', weight: 130, reps: 1, skipped: true, done: true },
      { labelKey: 'backoff', weight: 120, reps: 5 }] },
  ] }, limits);
  const next = adjustRemainingLoads(workout, { Deadlift: 20 });
  expect(next.lifts[0]).toBe(workout.lifts[0]);
  expect(next.lifts[1].sets[0]).toBe(workout.lifts[1].sets[0]);
  expect(next.lifts[1].sets[1]).toMatchObject({ weight: 80, reps: workout.lifts[1].sets[1].reps });
  expect(applyWorkoutWeightLimits(next, limits).lifts[1].sets[1].weight).toBe(80);
});

test('the active workout saves a second reduction after a logged top set and survives reopening', async () => {
  localStorage.clear();
  const key = 'kel-powerlifting-user-data-v1';
  localStorage.setItem('language', 'en');
  localStorage.setItem(key, JSON.stringify({
    version: 1, trainingModel: 'smart', currentCycle: 1, showWhatsNewAfterUpdates: false,
    prs: { Squat: 150, Bench: 100, Deadlift: 200 }, history: [],
  }));
  const open = async () => {
    const view = render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: 'Workout' }, { timeout: 3000 }));
    return view;
  };
  const view = await open();
  const block = () => readProfile(localStorage).inProgress.workouts[0].lifts[0];
  const initial = block();
  const row = () => screen.getByTestId('workout-lift-grid-0');
  const log = index => fireEvent.click(row().querySelectorAll('[data-testid="workout-circle-reps"]')[index].closest('button'));
  const adjust = percent => {
    fireEvent.click(screen.getByRole('button', { name: 'Adjust load' }));
    fireEvent.click(screen.getAllByRole('button', { name: '−' + percent + '%' })[0]);
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  };
  initial.warmups.forEach((_, i) => log(i));
  adjust(10);
  log(initial.warmups.length);
  const top = block().sets[0];
  expect(top.done).toBe(true);
  expect(top.weight).toBeLessThan(initial.sets[0].weight);
  adjust(20);
  expect(block().sets[0]).toEqual(top);
  const backoff = block().sets[1];
  expect(Math.abs(backoff.weight - initial.sets[1].weight * 0.8)).toBeLessThanOrEqual(1.25);
  view.unmount();
  await open();
  expect(block().sets.slice(0, 2)).toEqual([top, backoff]);
}, 15000);

describe('equipment limits combined with remaining load adjustments', () => {
  const plan = () => ({
    type: 'training', weightRounding: { training: 2.5, meet: 2.5 },
    smartLoadMaxes: { Deadlift: 200, Bench: 100 },
    lifts: [
      { lift: 'Deadlift', warmups: [{ weight: 20, reps: 5 }, { weight: 140, reps: 3 }],
        sets: [{ labelKey: 'topSet', weight: 160, reps: 3, pct: 0.8, precisePct: 0.8 },
          { labelKey: 'backoff', weight: 150, reps: 4, pct: 0.75 }] },
      { lift: 'Bench', warmups: [], sets: [{ labelKey: 'topSet', weight: 90, reps: 1, pct: 0.9 }] },
    ],
  });
  const cap = (workout, Deadlift = 125) => applyWorkoutWeightLimits(workout, { Deadlift });
  const reduce = (workout, Deadlift = 20) => adjustRemainingLoads(workout, { Deadlift });
  const reload = workout => JSON.parse(JSON.stringify(workout));

  test('applying in either order and changing limits gives the same weights, reps and intensity', () => {
    const expected = reduce(cap(plan()));
    const next = cap(reduce(plan()));
    expect(next.sets).toEqual(expected.sets);
    expect(next.sets[0]).toMatchObject({ weight: 100, reps: 12, pct: 0.5, originalWeight: 100 });
    expect(next.warmups).toEqual(expected.warmups);
    const tighter = cap(reload(next), 100);
    expect(tighter.sets).toEqual(reduce(cap(plan(), 100)).sets);
    expect(estimateCompensatedReps(tighter.sets[0].weightLimitPrescription, 100)).toBe(23);
    expect(tighter.sets[0]).toMatchObject({ weight: 80, reps: 12, pct: 0.4, weightLimitRepCapped: true });
    expect(cap(tighter, 100)).toBe(tighter);
    expect(cap(tighter, null).sets[0]).toMatchObject({ weight: 127.5, reps: 3, pct: 0.6375 });
    expect(reduce(tighter, 0).sets[0]).toMatchObject({ weight: 100, reps: 12, pct: 0.5, weightLimitRepCapped: true });
  });

  test('reopening a legacy reduced workout restores the missing limit without changing its loads', () => {
    const initial = reduce(cap(plan()));
    const legacy = reload(initial);
    delete legacy.lifts[0].sets[0].weightLimitPrescription;
    const restored = cap(legacy);
    expect(restored.sets).toEqual(initial.sets);
    expect(cap(restored)).toBe(restored);
  });

  test('disabling and restoring a single cap respects the active reduction', () => {
    const initial = reduce(cap(plan()));
    const bypass = cap(setWorkoutWeightLimitDisabled(initial, 0, 0, true));
    expect(bypass.sets[0]).toMatchObject({ weight: 127.5, reps: 3, weightLimitDisabled: true });
    expect(bypass.sets[1].weight).toBeLessThanOrEqual(100);
    const restored = cap(setWorkoutWeightLimitDisabled(reload(bypass), 0, 0, false));
    expect(restored.sets).toEqual(initial.sets);
    expect(restored.warmups).toEqual(initial.warmups);
  });

  test('restoring normal after warmups clears the unused reduction and keeps the equipment plan', () => {
    const limited = cap(plan());
    limited.lifts[0].warmups[0].done = true;
    const lighter = reduce(limited);
    const reset = reduce(reload(lighter), 0);
    expect(reset.smartReturnTraining).toBeFalsy();
    expect(reset.sets[0]).toMatchObject({ weight: 125, reps: 12, precisePct: 0.625 });
    expect(reset.warmups[0].done).toBe(true);
    expect(cap(reset, null).sets[0]).toMatchObject({ weight: 160, reps: 3, precisePct: 0.8 });
  });

  test('a temporarily unavailable bench capacity can recover without losing a reduction', () => {
    const lighter = adjustRemainingLoads(plan(), { Bench: 20 });
    const blocked = applyWorkoutWeightLimits(lighter, { benchCapacity: 155 }, null);
    expect(blocked.lifts[1].sets[0].weightLimitUnavailable).toBe(true);
    const restored = applyWorkoutWeightLimits(reload(blocked), { benchCapacity: 155 }, 80);
    expect(restored.lifts[1].sets[0]).toMatchObject({ weight: 60, reps: 7, pct: 0.6 });
    expect(restored.lifts[0].sets).toEqual(lighter.lifts[0].sets);
  });

  test('a completed reduced top set cannot inflate the next backoff when the limit changes', () => {
    const first = reduce(cap(plan()));
    first.sets[0].done = true;
    const changed = cap(reload(first), 100);
    expect(changed.sets[0]).toEqual(first.sets[0]);
    expect(estimateCompensatedReps(changed.sets[1].weightLimitPrescription, 100)).toBe(21);
    expect(changed.sets[1]).toMatchObject({ weight: 80, reps: 12, weightLimitRepCapped: true });
  });

  test('changing a cap after the top set preserves logged work and keeps equipment changes neutral', () => {
    const before = cap(plan());
    before.lifts[0].warmups.forEach(set => { set.done = true; });
    before.sets[0].done = true;
    const lighter = reduce(before);
    const changed = cap(reload(lighter), 100);
    expect(changed.sets[0]).toEqual(before.sets[0]);
    expect(changed.warmups).toEqual(before.warmups);
    expect(changed.sets[1]).toMatchObject({ weight: 80, effortBaselineWeight: 100 });
    const normal = reduce(changed, 0);
    expect(normal.sets[1].weight).toBe(100);
    expect(normal.sets[1].effortBaselineWeight).toBeUndefined();
    normal.sets[1].done = true;
    expect(resolveWorkoutEffortForCompletion(normal, 'good')).toBe('good');
  });
});

test('generated Smart lifts have the same open set targets regardless of which control is applied first', () => {
  const workouts = generateWorkoutsForTrainingModel(TRAINING_MODELS.SMART, options);
  const training = workouts.filter(w => w.type === 'training' && w.lifts?.length).slice(0, 4);
  expect(training.length).toBeGreaterThan(0);
  for (const workout of training) {
    const limits = { Squat: 80, Bench: 55, Deadlift: 110 };
    const choices = { Squat: 10, Bench: 20, Deadlift: 30 };
    const limit = w => applyWorkoutWeightLimits(w, limits);
    const reduce = w => adjustRemainingLoads(w, choices);
    const targets = w => w.lifts.map(block => block.sets.map(({ weight, reps, pct }) => [weight, reps, pct]));
    const expected = reduce(limit(workout));
    const actual = limit(reduce(workout));
    expect(targets(actual)).toEqual(targets(expected));
    expect(targets(limit(JSON.parse(JSON.stringify(actual))))).toEqual(targets(actual));
  }
});
