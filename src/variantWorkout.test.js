import { createWorkoutSetup } from './workoutSetup';
import { applyAccessoryPlanToWorkouts } from './accessoryGeneration';
import { applyWorkoutWeightLimits } from './weightLimits';
import { finishVariants } from './variantSnapshot';
import { readProfile } from './workoutPersistence';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import App, { CurrentWorkout, buildBackupPayload, validateImportedBackup } from './App';
import { translations } from './translations';
import { replaceLift } from './variantLoads';
import { currentDraft, chooseDraft, installDraft, PROGRAM_VERSION } from './openWorkoutSync';
import { mergeGeneratedWorkoutStructure } from './workoutStateMerge';
import { calculatePrsFromHistory, getCompletedWorkoutNumbers } from './workoutHistoryStats';

const block = { lift: 'Squat', warmups: [{ weight: 20, reps: 5 }], sets: [{ labelKey: 'topSet', weight: 80, reps: 3, pct: .8 }] };
const day = { type: 'training', number: 1, lifts: [block], smartLoadMaxes: { Squat: 100 } };
const id = 'exerciseFrontSquat';
const draft = replaceLift(day, 0, id, [120]);
const profile = { currentCycle: 1, history: [], prs: { Squat: 100, Bench: 60, Deadlift: 150 } };
const local = workout => ({ ...profile, inProgress: { currentCycle: 1, currentIndex: 0, programVersion: PROGRAM_VERSION, workouts: [workout] } });

test.each(['nl','en','ca'])('replace a lift through its pencil in %s', lang => {
  const t = translations[lang];
  const apply = vi.fn();
  const props = { currentCycle: 1, totalWorkouts: 10, t, trainingModel: 'smart', onNoteChange: vi.fn(), onReplaceLift: apply };
  const view = render(<CurrentWorkout {...props} workout={day} />);
  fireEvent.click(screen.getByRole('button', { name: 'Squat · ' + t.exerciseNote }));
  fireEvent.click(screen.getByText(t.variantOpen));
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(screen.getByRole('textbox')).toBeVisible();
  fireEvent.click(screen.getByText(t.variantOpen));
  fireEvent(window, new Event('kelani-data-back'));
  fireEvent.click(screen.getByText(t.variantOpen));
  const panel = within(screen.getByRole('dialog'));
  fireEvent.click(panel.getByText(t[id]));
  expect(panel.getByText(t.variantApply)).toBeDisabled();
  fireEvent.change(panel.getByRole('textbox'), { target: { value: '62,5' } });
  fireEvent.click(panel.getByText(t.variantApply));
  expect(apply).toHaveBeenCalledWith(0, id, [62.5]);
  expect(screen.queryByRole('dialog')).toBeNull();
  view.rerender(<CurrentWorkout {...props} workout={draft} />);
  expect(screen.getByRole('button', { name: t[id] })).toBeVisible();
  expect(screen.queryByText(/120%/)).toBeNull();
});

test('round trip through open sync, backup and regeneration, then restore', () => {
  const remote = installDraft(profile, currentDraft(local(draft)));
  const copy = JSON.parse(JSON.stringify(buildBackupPayload(remote)));
  expect(validateImportedBackup(copy)).toBe(true);
  const selected = chooseDraft(profile, copy.data, profile);
  const restored = mergeGeneratedWorkoutStructure([selected.value.workout], [day], [], 1)[0];
  expect(restored).toEqual(draft);
  expect(replaceLift(restored, 0, null).lifts[0]).toEqual(block);
  expect(chooseDraft(local(replaceLift(day, 0, id, [60])), remote, profile)).toEqual({ conflict: true });
});

test('completed work counts once without recording a false main lift', () => {
  const done = structuredClone(draft);
  done.lifts[0].sets[0].done = true;
  expect(replaceLift(done, 0, null)).toBe(done);
  const workoutSnapshot = finishVariants({ ...done, completed: true });
  const history = [{ lift: 'Squat', seedMax: true, topWeight: 100 },
    { cycle: 1, workoutNumber: 1, lift: 'Squat', completionOnly: true, workoutSnapshot }];
  expect(workoutSnapshot.lifts[0].originalBlock).toBeUndefined();
  expect(calculatePrsFromHistory(history).Squat).toBe(100);
  expect(getCompletedWorkoutNumbers(history, 1).has(1)).toBe(true);
  const props = { history, currentCycle: 1, totalWorkouts: 10, t: translations.en, trainingModel: 'smart', isReadOnly: true };
  const view = render(<CurrentWorkout {...props} workout={draft} />);
  expect(screen.queryByRole('table', { name: translations.en.statsVolume })).toBeNull();
  view.rerender(<CurrentWorkout {...props} workout={workoutSnapshot} />);
  expect(screen.queryByRole('table', { name: translations.en.statsVolume })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: translations.en.viewTrainingResult }));
  const volume = within(screen.getByRole('table', { name: translations.en.statsVolume }));
  expect(volume.getAllByText('360')).toHaveLength(2);
});

test('eligibility and equipment limits', () => {
  for (const patch of [{ completed: true }, { type: 'meet' }, { cycleClosingTaper: true },
    { smartDayType: 'recovery' }, { smartReturnTraining: true }, { smartDayType: 'deload' }]) {
    const locked = { ...day, ...patch };
    expect(replaceLift(locked, 0, id, [70])).toBe(locked);
  }
  expect(replaceLift(day, 0, id, [70], 60)).toBe(day);
  expect(replaceLift(day, 0, id, [0])).toBe(day);
});

test('generated Smart workout keeps the change on reload, then restores the original via the pencil', async () => {
  localStorage.clear();
  localStorage.setItem('language', 'en');
  localStorage.setItem('kel-powerlifting-user-data-v1', JSON.stringify({
    version: 1, trainingModel: 'smart', currentCycle: 1, showWhatsNewAfterUpdates: false,
    prs: { Squat: 150, Bench: 100, Deadlift: 200 }, history: [],
  }));
  const t = translations.en;
  const open = async () => {
    const view = render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: 'Workout' }, { timeout: 5000 }));
    return view;
  };
  const blockNow = () => readProfile(localStorage).inProgress.workouts[0].lifts[0];
  const edit = () => {
    fireEvent.click(screen.getAllByRole('button', { name: new RegExp(t.exerciseNote + '$') })[0]);
    fireEvent.click(screen.getByText(t.variantOpen));
    return within(screen.getByRole('dialog'));
  };
  const view = await open();
  const before = blockNow();
  const panel = edit();
  const variant = { Squat: id, Deadlift: 'exerciseTrapDead', Bench: 'exerciseNarrowBench' }[before.lift];
  fireEvent.click(panel.getByText(t[variant]));
  panel.getAllByRole('textbox').forEach(input => fireEvent.change(input, { target: { value: '40' } }));
  fireEvent.click(panel.getByText(t.variantApply));
  expect(blockNow().exerciseId).toBe(variant);
  view.unmount();
  const reopened = await open();
  expect(blockNow().exerciseId).toBe(variant);
  fireEvent.click(edit().getByText(t.variantRestore));
  expect(blockNow().sets).toEqual(before.sets);
  expect(blockNow().warmups).toEqual(before.warmups);
  reopened.unmount();
  localStorage.clear();
}, 20000);

test('finishing a variant in the app advances the program without raising the main max', async () => {
  localStorage.clear();
  localStorage.setItem('language', 'en');
  const logged = structuredClone(draft);
  logged.lifts[0].sets[0].done = true;
  localStorage.setItem('kel-powerlifting-user-data-v1', JSON.stringify({
    ...local(logged), version: 1, trainingModel: 'smart', showWhatsNewAfterUpdates: false,
  }));
  const view = render(<App />);
  fireEvent.click(await screen.findByRole('button', { name: 'Workout' }, { timeout: 5000 }));
  fireEvent.click(screen.getByRole('button', { name: translations.en.completeWorkout }));
  const good = screen.queryByText(translations.en.workoutEffortGood);
  if (good) fireEvent.click(good);
  const saved = readProfile(localStorage);
  const entry = saved.history.find(row => row.workoutNumber === 1 && row.lift === 'Squat');
  expect(entry).toMatchObject({ completionOnly: true, topWeight: 0, e1rm: 0 });
  expect(entry.workoutSnapshot.lifts[0].lift).toBe(id);
  expect(saved.prs.Squat).toBe(100);
  expect(saved.inProgress.currentIndex).toBeGreaterThan(0);
  expect(within(screen.getByRole('table', { name: translations.en.statsVolume })).getAllByText('360')).toHaveLength(4);
  view.unmount();
  localStorage.clear();
}, 20000);

test.each([[100, '60'], [120, '']])('a later variant uses the capped intensity and respects the equipment limit with a %i kg record', (weight, expected) => {
  const prior = replaceLift(day, 0, id, [weight]);
  prior.lifts[0].sets[0] = { ...prior.lifts[0].sets[0], done: true, reps: 1 };
  const history = [{ cycle: 1, workoutNumber: 1, lift: 'Squat', completionOnly: true,
    workoutSnapshot: finishVariants({ ...prior, completed: true }) }];
  const limits = { Squat: 60 };
  const next = applyWorkoutWeightLimits({ ...day, number: 2 }, limits);
  expect(next.lifts[0].sets[0]).toMatchObject({ weight: 60, reps: 12, pct: 0.6 });
  const t = translations.en;
  const apply = vi.fn();
  render(<CurrentWorkout currentCycle={1} totalWorkouts={10} t={t} trainingModel="smart"
    onNoteChange={vi.fn()} onReplaceLift={apply} workout={next} history={history} weightLimits={limits} variantStep={2.5} />);
  fireEvent.click(screen.getByRole('button', { name: 'Squat · ' + t.exerciseNote }));
  fireEvent.click(screen.getByText(t.variantOpen));
  const panel = within(screen.getByRole('dialog'));
  fireEvent.click(panel.getByText(t[id]));
  expect(panel.getByRole('textbox')).toHaveValue(expected);
  if (!expected) {
    expect(panel.getByText(t.variantApply)).toBeDisabled();
    fireEvent.change(panel.getByRole('textbox'), { target: { value: '59.8' } });
  }
  fireEvent.click(panel.getByText(t.variantApply));
  expect(apply).toHaveBeenCalledWith(0, id, [60]);
});

test.each([false, true])('same-lift replanning keeps a replacement and its own weight (logged %s)', logged => {
  const started = structuredClone(draft);
  started.lifts[0].sets[0].done = logged;
  const next = { ...day, number: 2 };
  const changed = { ...day, lifts: [{ ...block, sets: [{ ...block.sets[0], weight: 85 }] }] };
  const plan = applyAccessoryPlanToWorkouts([started, next], [changed, { ...changed, number: 2 }], new Set(), 1);
  expect(plan[0].lifts[0]).toEqual(started.lifts[0]);
  expect(plan[0].sets).toEqual(started.lifts[0].sets);
  expect(plan[1].lifts[0].sets[0].weight).toBe(85);
});

test('a secondary replacement keeps its identity when the route changes', () => {
  const bench = { ...block, lift: 'Bench' };
  const pair = { ...day, lifts: [block, bench], exerciseNotes: { Bench: 'note' } };
  const changed = replaceLift(pair, 1, 'exerciseInclineBar', [35]);
  const [active] = applyAccessoryPlanToWorkouts([changed], [pair], new Set(), 1);
  expect(active.lifts[1].exerciseId).toBe('exerciseInclineBar');
  expect(active.exerciseNotes).toEqual(pair.exerciseNotes);
  expect(replaceLift(active, 1, null).lifts).toEqual(pair.lifts);
});

test.each(['en', 'nl', 'ca'])('planned share uses the scheduled day and actual variant in %s', language => {
  const t = translations[language];
  const onShareWorkoutCard = vi.fn();
  const onComplete = vi.fn();
  const workout = { ...draft, exerciseNotes: { Squat: 'PRIVATE' }, accessories: [
    { nameKey: 'sidePlank', perSide: true, done: [false, false], bodyweight: true, durationSeconds: 30 },
  ] };
  const props = { currentCycle: 7, totalWorkouts: 10, t, language, trainingModel: 'smart', onShareWorkoutCard,
    onComplete, workout, scheduledDateKey: '2027-01-03', isReadOnly: true };
  const saved = JSON.stringify(workout);
  const view = render(<CurrentWorkout {...props} />);
  const button = () => screen.getByRole('button', { name: t.shareWorkoutPlan });
  const status = screen.getByRole('button', { name: t.previewNotCompletable });
  expect(status).toBeDisabled();
  expect(button().parentElement).toBe(status.parentElement);
  fireEvent.click(button());
  const card = onShareWorkoutCard.mock.calls[0][0];
  expect(card.kind).toBe('plan');
  expect(card.subtitle).toContain('2027');
  if (language === 'en') expect(card.subtitle).toBe('Sunday, January 3, 2027');
  expect(card.rows[0]).toMatchObject({ label: t[id], value: '1×3×120 kg' });
  expect(card.rows[1]).toMatchObject({ label: t.sidePlank + ' ' + t.perSide, value: '2×30s' });
  expect(JSON.stringify(card)).not.toMatch(/PRIVATE|originalBlock|80 kg/);
  for (const onRestart of [undefined, vi.fn()]) {
    view.rerender(<CurrentWorkout {...props} isReadOnly={false} weightUnit="lb"
      onRestart={onRestart} onSaveSetup={vi.fn()} canChangeReturnTraining onChooseReturnTraining={vi.fn()} />);
    const finish = screen.getByRole('button', { name: t.completeWorkout });
    expect(button().textContent).toBe(t.shareAction);
    expect(button().parentElement).toBe(finish.parentElement);
    expect(finish).toBeDisabled();
    expect(screen.getByText(t.footerOptions)).toBeVisible();
    expect(screen.queryByText(t.footerRestart)).toBeNull();
  }
  fireEvent.click(button());
  expect(onShareWorkoutCard.mock.lastCall[0].rows[0].value).toContain('lb');
  expect(onComplete).not.toHaveBeenCalled();
  expect(JSON.stringify(workout)).toBe(saved);
  view.rerender(<CurrentWorkout {...props} scheduledDateKey="" />);
  expect(screen.queryByRole('button', { name: t.shareWorkoutPlan })).toBeNull();
  view.rerender(<CurrentWorkout {...props} workout={{ ...workout, completed: true }} />);
  expect(screen.queryByRole('button', { name: t.shareWorkoutPlan })).toBeNull();
});

test('rapid finish and feedback taps save one workout and keep the first rating', async () => {
  const logged = structuredClone(day);
  logged.lifts[0].warmups[0].done = true;
  logged.lifts[0].sets[0].done = true;
  localStorage.clear();
  localStorage.setItem('language', 'en');
  localStorage.setItem('kel-powerlifting-user-data-v1', JSON.stringify({
    ...local(logged), workoutSetup: createWorkoutSetup({ weeklyTrainingDays: 1 }), version: 1, trainingModel: 'smart', showWhatsNewAfterUpdates: false,
  }));
  const view = render(<App />);
  try {
    const t = translations.en;
    fireEvent.click(await screen.findByRole('button', { name: 'Workout' }, { timeout: 5000 }));
    const finish = screen.getByRole('button', { name: t.completeWorkout });
    expect(finish).toBeEnabled();
    act(() => { finish.click(); finish.click(); });
    expect(screen.getAllByText(t.workoutEffortQuestion)).toHaveLength(1);
    expect(readProfile(localStorage).history).toHaveLength(0);
    fireEvent.click(screen.getByRole('button', { name: t.cancel }));
    expect(readProfile(localStorage).history).toHaveLength(0);
    fireEvent.click(screen.getByRole('button', { name: t.completeWorkout }));
    const good = screen.getByText(t.workoutEffortGood);
    const hard = screen.getByText(t.workoutEffortHard);
    act(() => { good.click(); good.click(); hard.click(); });
    const saved = readProfile(localStorage);
    expect(saved.history).toHaveLength(1);
    expect(saved.history[0].workoutSnapshot.workoutEffort).toBe('good');
    expect(saved.inProgress.currentIndex).toBe(1);
    fireEvent.click(screen.getByRole('button', { name: 'Workout' }));
    const rest = await screen.findByTestId('complete-rest-day-button');
    expect(rest).toBeEnabled();
    fireEvent.click(rest);
    const afterRest = readProfile(localStorage);
    expect(afterRest.history).toHaveLength(2);
    expect(afterRest.history[0]).toEqual(saved.history[0]);
    expect(afterRest.history[1]).toMatchObject({ restDay: true, workoutNumber: 2, date: saved.history[0].date });
  } finally {
    view.unmount();
    localStorage.clear();
  }
}, 15000);

test('two quick taps on a work set adjust reps without resetting rest or completing the workout', async () => {
  const logged = structuredClone(day);
  logged.lifts[0].warmups[0].done = true;
  logged.lifts[0].sets.push({ labelKey: 'backoff', weight: 70, reps: 5, pct: .7 });
  localStorage.clear();
  localStorage.setItem('language', 'en');
  localStorage.setItem('kel-powerlifting-user-data-v1', JSON.stringify({
    ...local(logged), version: 1, trainingModel: 'smart', showWhatsNewAfterUpdates: false,
  }));
  const view = render(<App />);
  try {
    fireEvent.click(await screen.findByRole('button', { name: 'Workout' }, { timeout: 5000 }));
    const first = () => screen.getAllByTestId('workout-circle-reps')[1].closest('button');
    fireEvent.click(first());
    const timerKey = 'kelani-sbd-tracker-active-rest-timer';
    const deadline = JSON.parse(localStorage.getItem(timerKey)).endTime;
    expect(deadline).toBeGreaterThan(Date.now());
    fireEvent.click(first());
    const saved = readProfile(localStorage);
    expect(saved.inProgress.workouts[0].lifts[0].sets[0]).toMatchObject({ done: true, reps: 2, plannedReps: 3 });
    expect(saved.inProgress.workouts[0].lifts[0].sets[1].done).toBeFalsy();
    expect(JSON.parse(localStorage.getItem(timerKey)).endTime).toBe(deadline);
    expect(saved.history).toHaveLength(0);
    expect(screen.getByRole('button', { name: translations.en.completeWorkout })).toBeDisabled();
  } finally {
    view.unmount();
    localStorage.clear();
  }
}, 15000);
