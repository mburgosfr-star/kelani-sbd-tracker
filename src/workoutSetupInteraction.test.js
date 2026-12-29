import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { vi } from 'vitest';
import { readProfile, PROFILE_KEY } from './workoutPersistence';
import { mergeGeneratedWorkoutStructure } from './workoutStateMerge';
import { withOriginalPreparation } from './openWorkoutExercises';
import { getWorkoutAdjustmentDirections } from './completionState';
import App, { ExerciseCircle, WorkoutSetupSection, resolveWorkoutEffortForCompletion } from './App';
import { translations } from './translations';
import { applyWorkoutPreset, createWorkoutSetup, getWorkoutPreparation, getWorkoutAccessories } from './workoutSetup';
import { refreshSmartExercises, generateWorkoutsForTrainingModel } from './smartTrainingEngine';

test.each(['en', 'nl', 'ca'])('save core stability and generate a Smart workout in %s', language => {
  const t = translations[language];
  const save = vi.fn();
  const { rerender } = render(<WorkoutSetupSection workoutSetup={createWorkoutSetup()} t={t} onSave={save} />);
  fireEvent.click(screen.getByText(t.workoutSetup));
  fireEvent.change(screen.getByRole('combobox'), { target: { value: 'core' } });
  fireEvent.click(screen.getByRole('button', { name: t.close }));
  rerender(<WorkoutSetupSection workoutSetup={save.mock.calls[0][0]} t={t} onSave={save} />);
  fireEvent.click(screen.getByText(t.workoutSetup));
  expect(screen.getByRole('combobox').value).toBe('core');
  save.mockClear();
  expect(screen.queryByText(t.birdDog)).toBeNull();
  fireEvent.click(screen.getByText(t.editExercises));
  fireEvent.change(screen.getByLabelText(t.exerciseGroup), { target: { value: '6' } });
  const info = screen.getByLabelText(t.cooldownMassage + ' · ' + t.exerciseInfo);
  fireEvent.click(info);
  expect(screen.getByText(t.cooldownMassageGuide)).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: t.close }));
  const duration = screen.getByLabelText(t.seconds + ' ' + t.walk);
  fireEvent.change(duration, { target: { value: '180' } });

  fireEvent.click(screen.getByText(t.back));
  fireEvent.click(screen.getByRole('button', { name: t.close }));
  rerender(<WorkoutSetupSection workoutSetup={save.mock.calls[0][0]} t={t} onSave={save} />);
  fireEvent.click(screen.getByText(t.workoutSetup));
  expect(screen.getByRole('combobox').value).toBe('custom');
  const workouts = generateWorkoutsForTrainingModel('smart', {
    workoutSetup: save.mock.calls[0][0], squat: 100, bench: 70, deadlift: 140,
  });
  const day = workouts.find(w => w.type === 'training' && w.lifts.some(l => l.lift !== 'Bench'));
  expect(day.cooldownItems[0].durationSeconds).toBe(180);
  expect(day.cooldownItems.map(item => item.labelKey)).toEqual(['walk', 'bellyBreathing']);
  expect(day.prepItems.some(item => item.labelKey === 'birdDog')).toBe(true);
  expect(day.accessories.some(item => item.key === 'sidePlank')).toBe(true);
  expect(workouts.filter(w => w.type === 'rest').every(w => !w.cooldownItems?.length)).toBe(true);
});

test('a timed side plank can run both sides with explicit confirmation', () => {
  vi.useFakeTimers();
  try {
    const t = translations.nl;
    const finish = vi.fn();
    render(<ExerciseCircle seconds={20} perSide t={t} label={t.sidePlank} onClick={finish} />);
    fireEvent.click(screen.getByRole('button', { name: t.sidePlank }));
    act(() => vi.advanceTimersByTime(20000));
    fireEvent.click(screen.getByText(t.startNext));
    expect(finish).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(20000));
    fireEvent.click(screen.getByText(t.finishExercise));
    expect(finish).toHaveBeenCalledOnce();
  } finally {
    vi.useRealTimers();
  }
});

test('changing exercises retains logged preparation and updates open exercises without changing the lifts', () => {
  const options = { squat: 150, bench: 100, deadlift: 180, currentIndex: 0,
    workoutSetup: createWorkoutSetup(), history: [] };
  const plan = generateWorkoutsForTrainingModel('smart', options);
  const logged = { labelKey: 'catCamel', done: true, prescription: '1×8' };
  const started = { ...plan[0], prepItems: [logged] };
  const setup = applyWorkoutPreset(options.workoutSetup, 'core');
  setup.preparation.byLift.Squat = [{ key: 'birdDog', sets: 1, reps: 10 }];
  const next = refreshSmartExercises([started, ...plan.slice(1)], {
    ...options, workoutSetup: setup,
  }, new Set());
  expect(next[0].lifts).toBe(started.lifts);
  expect(next[0].prepItems[0]).toBe(logged);
  expect(next[0].prepItems[1]).toMatchObject({ labelKey: 'birdDog', prescription: '1×10' });
  expect(next[0].accessories.some(item => item.key === 'sidePlank')).toBe(true);
  const fresh = generateWorkoutsForTrainingModel('smart', { ...options, workoutSetup: setup });
  const restored = mergeGeneratedWorkoutStructure(JSON.parse(JSON.stringify(next)), fresh, [], 1);
  expect(restored[0].prepItems).toEqual(next[0].prepItems);
  const index = plan.findIndex((w, i) => i > 0 && w.type === 'training');
  expect(next[index].lifts).toBe(plan[index].lifts);
  expect(next[index].cooldownItems.map(item => item.labelKey)).toEqual(['walk', 'bellyBreathing']);
});

test.each([false, true])('finish a running exercise early (per side %s)', perSide => {
  const t = translations.nl;
  const finish = vi.fn();
  render(<ExerciseCircle seconds={20} perSide={perSide} t={t} label={t.sidePlank} onClick={finish} />);
  fireEvent.click(screen.getByRole('button', { name: t.sidePlank }));
  expect(screen.getByRole('timer')).toHaveTextContent('0:20');
  fireEvent.click(screen.getByText(t.finishExercise));
  expect(finish).toHaveBeenCalledOnce();
  expect(screen.queryByRole('timer')).toBeNull();
});

test('live workout setup saves open preparation for this session and future sessions', async () => {
  localStorage.clear();
  const t = translations.nl;
  localStorage.setItem('language', 'nl');
  localStorage.setItem(PROFILE_KEY, JSON.stringify({
    version: 1, language: 'nl', trainingModel: 'smart', currentCycle: 1, showWhatsNewAfterUpdates: false,
    workoutSetup: applyWorkoutPreset(createWorkoutSetup(), 'core'),
    prs: { Squat: 150, Bench: 100, Deadlift: 200 }, history: [],
  }));
  const view = render(<App />);
  const open = async () => fireEvent.click(await screen.findByRole('button', { name: 'Workout' }, { timeout: 5000 }));
  await open();
  const plan = () => readProfile(localStorage).inProgress.workouts;
  const first = () => plan()[0].prepItems;
  fireEvent.click(screen.getByText('1×8').closest('button'));
  await waitFor(() => expect(first()[0].done).toBe(true));
  fireEvent.click(screen.getByRole('button', { name: t.workoutSetup }));
  fireEvent.click(screen.getByText(t.editExercises));
  fireEvent.change(screen.getByLabelText(t.sets + ' ' + t.birdDog), { target: { value: '1' } });
  fireEvent.change(screen.getByLabelText(t.reps + ' ' + t.birdDog), { target: { value: '10' } });
  fireEvent.click(screen.getByText(t.back));
  fireEvent.click(screen.getByRole('button', { name: t.close }));
  await waitFor(() => expect(first()[1].prescription).toBe('1×10'), { timeout: 5000 });
  expect(first()[0]).toMatchObject({ done: true, prescription: '1×8' });
  expect(plan().slice(1).some(w => w.prepItems?.some(item =>
    item.labelKey === 'birdDog' && item.prescription === '1×10'))).toBe(true);
  view.unmount();
  render(<App />);
  await open();
  expect(first()[0].done).toBe(true);
  expect(first()[1].prescription).toBe('1×10');
  const edit = () => fireEvent.click(screen.getByRole('button', { name: t.actionEdit + ' · ' + t.birdDog }));
  const restore = () => screen.getByRole('button', { name: t.actionRestore + ' · ' + t.birdDog });
  edit();
  expect(screen.queryByRole('combobox')).toBeNull();
  expect(screen.getByLabelText(t.sets + ' ' + t.birdDog).value).toBe('1');
  fireEvent.change(screen.getByLabelText(t.reps + ' ' + t.birdDog), { target: { value: '12' } });
  fireEvent.click(screen.getByText(t.cancel));
  expect(first()[1].prescription).toBe('1×10');
  edit();
  fireEvent.change(screen.getByLabelText(t.reps + ' ' + t.birdDog), { target: { value: '15' } });
  fireEvent.click(screen.getByText(t.save));
  await waitFor(() => expect(first()[1].prescription).toBe('1×15'));
  fireEvent.click(restore());
  await waitFor(() => expect(first()[1].prescription).toBe('2×5'));
  expect(restore().disabled).toBe(true);
  expect(first()[0].done).toBe(true);
  expect(readProfile(localStorage).workoutSetup.preparation.byLift.Squat.find(entry =>
    entry.key === 'birdDog')).toMatchObject({ sets: 2, reps: 5 });
}, 20000);

test('partial accessories keep their targets, weight edits and recorded sets across setup changes', () => {
  const setup = applyWorkoutPreset(createWorkoutSetup(), 'core');
  setup.accessories.byLift.Squat = [{ key: 'row', sets: 3, reps: 8 },
    { key: 'sidePlank', sets: 2, durationSeconds: 20 }];
  const options = { squat: 150, bench: 100, deadlift: 180, history: [], currentIndex: 1, workoutSetup: setup };
  const day = { type: 'training', number: 2, lifts: [{ lift: 'Squat', warmups: [{ done: true }], sets: [] }] };
  const past = { ...day, number: 1 };
  const finished = { ...day, number: 3, completed: true };
  const refresh = workout => {
    const updated = refreshSmartExercises([past, workout, finished], options, new Set());
    expect(updated[0]).toBe(past);
    expect(updated[2]).toBe(finished);
    return updated[1];
  };
  const before = refresh(day);
  const [row, plank] = before.accessories;
  row.done[0] = true;
  row.completedReps = [8, null, null];
  row.weights[1] = 37;
  plank.done[0] = true;
  before.cooldownItems[0].done = true;
  setup.cooldown.enabled = false;
  setup.accessories.byLift.Squat[0].reps = 12;
  setup.accessories.byLift.Squat[1].durationSeconds = 30;
  setup.accessories.byLift.Squat.push({ key: 'deadBug', sets: 2, reps: 6 });
  const changed = refresh(refresh(before));
  expect(changed.cooldownItems).toEqual([before.cooldownItems[0]]);
  expect(changed.accessories.map(item => item.key)).toEqual(['row', 'sidePlank', 'deadBug']);
  expect(changed.accessories[0].plannedRepsBySet).toEqual([8, 12, 12]);
  expect(changed.accessories[0].weights[1]).toBe(37);
  expect(changed.accessories[1].durationSecondsBySet).toEqual([20, 30]);
  expect(changed.accessories[1].originalDose).toEqual({ sets: 2, durationSeconds: 20 });
  setup.accessories.byLift.Squat[1].durationSeconds = 20;
  const restored = refresh(changed).accessories[1];
  expect(restored.done).toEqual([true, false]);
  expect(restored.originalDose).toBeUndefined();
  expect(restored.durationSecondsBySet).toBeUndefined();
  expect(restored.durationSeconds).toBe(20);
  expect(getWorkoutAdjustmentDirections(changed).lowered).toBe(false);
  changed.accessories[0].done[1] = true;
  changed.accessories[0].skipped = [false, true, false];
  setup.accessories.enabled = false;
  const removed = refresh(changed);
  expect(removed.accessories[0].done).toEqual([true, true]);
  expect(removed.accessories[0].skipped).toEqual([false, true]);
  expect(removed.accessories[1].done).toEqual([true]);
  expect(removed.lifts).toBe(day.lifts);
});

test('timed preparation retains its custom starting values even before any set is logged', () => {
  const before = createWorkoutSetup();
  before.preparation.enabled = true;
  before.preparation.byLift.Squat = [{ key: 'walk', sets: 2, durationSeconds: 45 }];
  const original = { labelKey: 'walk', sets: 2, durationSeconds: 45, prescription: '2×45 s', done: false };
  const workout = { type: 'training', number: 1, lifts: [{ lift: 'Squat' }], prepItems: [original] };
  const edited = { ...original, sets: 1, durationSeconds: 90, prescription: '1×90 s' };
  const prepItems = withOriginalPreparation(workout, [edited], before);
  const [reloaded] = mergeGeneratedWorkoutStructure(
    [JSON.parse(JSON.stringify({ ...workout, prepItems }))], [{ ...workout, prepItems: [edited] }], [], 1);
  expect(reloaded.prepItems[0].originalDose).toEqual({ sets: 2, durationSeconds: 45 });
  expect(withOriginalPreparation(reloaded, [original], before)[0].originalDose).toBeUndefined();
});

test('bodyweight accessory actions edit the correct lift and restore logged and timed targets', async () => {
  localStorage.clear();
  const t = translations.nl;
  localStorage.setItem('language', 'nl');
  const workoutSetup = applyWorkoutPreset(createWorkoutSetup(), 'core');
  workoutSetup.accessories.byLift.Squat = [
    { key: 'deadBug', sets: 2, reps: 8 },
    { key: 'sidePlank', sets: 2, durationSeconds: 20 },
  ];
  const workouts = generateWorkoutsForTrainingModel('smart', {
    squat: 185, bench: 100, deadlift: 200, currentIndex: 0, currentCycle: 1, history: [], workoutSetup,
  });
  const day = workouts[0];
  for (const item of day.prepItems) item.done = true;
  for (const block of day.lifts) {
    for (const set of [...block.warmups, ...block.sets]) set.done = true;
  }
  const inProgress = { workouts, currentIndex: 0, selectedIndex: 0, currentCycle: 1,
    programVersion: 'kelani-program-profiles-v6' };
  const prs = { Squat: 185, Bench: 100, Deadlift: 200 };
  localStorage.setItem(PROFILE_KEY, JSON.stringify({
    version: 1, language: 'nl', trainingModel: 'smart', currentCycle: 1, prs, oneRMs: prs, history: [],
    workoutSetup, inProgress, showWhatsNewAfterUpdates: false,
  }));
  const open = async () => {
    const view = render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: 'Workout' }, { timeout: 5000 }));
    return view;
  };
  const view = await open();
  const button = (action, name) => screen.getByRole('button', { name: action + ' · ' + name });
  const accessories = () => readProfile(localStorage).inProgress.workouts[0].accessories;
  const change = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
  fireEvent.click(button(t.actionEdit, t.deadBug));
  change(t.sets + ' ' + t.deadBug, '1');
  change(t.reps + ' ' + t.deadBug, '16');
  fireEvent.click(screen.getByText(t.save));
  await waitFor(() => expect(accessories()[0]).toMatchObject({
    done: [false], reps: 16, perSide: true, originalDose: { sets: 2, reps: 8 },
  }));
  expect(readProfile(localStorage).workoutSetup.accessories.byLift.Squat[0]).toMatchObject({ sets: 1, reps: 16 });
  view.unmount();
  await open();
  fireEvent.click(button(t.actionRestore, t.deadBug));
  await waitFor(() => expect(accessories()[0]).toMatchObject({ done: [false, false], reps: 8 }));
  expect(button(t.actionRestore, t.deadBug).disabled).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: t.actionSkip }));
  fireEvent.click(screen.getByRole('button', { name: t.actionSkip }));
  fireEvent.click(button(t.actionEdit, t.sidePlank));
  change(t.seconds + ' ' + t.sidePlank, '30');
  fireEvent.click(screen.getByText(t.save));
  await waitFor(() => expect(accessories()[1].durationSeconds).toBe(30));
  fireEvent.click(button(t.actionRestore, t.sidePlank));
  await waitFor(() => expect(accessories()[1].durationSeconds).toBe(20));
  expect(accessories()[0].skipped).toEqual([true, true]);
  const firstDeadBug = () => screen.getByRole('button', { name: /Dead bug 1:/i });
  fireEvent.click(firstDeadBug()); // Undo the skip.
  fireEvent.click(firstDeadBug()); // Log eight per side.
  fireEvent.click(firstDeadBug()); // Correct the first set to seven.
  expect(firstDeadBug().getAttribute('aria-label')).toContain('7 reps');
  await waitFor(() => expect(accessories()[0]).toMatchObject({
    reps: 8, completedReps: [7, null], done: [true, true], skipped: [false, true],
  }));
  const secondDeadBug = () => screen.getByRole('button', { name: /Dead bug 2:/i });
  fireEvent.click(secondDeadBug());
  fireEvent.click(secondDeadBug());
  await waitFor(() => expect(accessories()[0]).toMatchObject({
    reps: 8, completedReps: [7, null], done: [true, true], skipped: [false, false],
  }));
  expect(secondDeadBug().getAttribute('aria-label')).toContain('8 reps');
  const logged = readProfile(localStorage).inProgress.workouts[0];
  expect(resolveWorkoutEffortForCompletion(logged)).toBe('hard');
  const set = logged.lifts[0].sets[0];
  set.plannedReps = set.reps;
  set.reps += 1;
  expect(resolveWorkoutEffortForCompletion(logged)).toBeNull();
}, 30000);

test('mixed signals include logged preparation, warm-ups, bodyweight sets and cooldown', () => {
  const before = applyWorkoutPreset(createWorkoutSetup(), 'core');
  before.accessories.byLift.Squat = [{ key: 'deadBug', sets: 2, reps: 8 }];
  const options = { squat: 150, bench: 100, deadlift: 180, currentIndex: 0, history: [], workoutSetup: before };
  const day = generateWorkoutsForTrainingModel('smart', options)[0];
  const next = JSON.parse(JSON.stringify(before));
  next.accessories.byLift.Squat[0] = { key: 'deadBug', sets: 1, reps: 16 };
  next.preparation.byLift.Squat.find(item => item.key === 'birdDog').reps = 7;
  next.cooldown.byLift.All[0].durationSeconds = 180;
  const [updated] = refreshSmartExercises([day], {
    ...options, workoutSetup: next, previousWorkoutSetup: before,
  }, new Set());
  const saved = JSON.parse(JSON.stringify(updated));
  const signals = () => getWorkoutAdjustmentDirections(saved);
  expect(signals()).toEqual({ lowered: false, raised: false });
  const dog = saved.prepItems.find(item => item.labelKey === 'birdDog');
  dog.done = true;
  expect(signals()).toEqual({ lowered: false, raised: true });
  saved.cooldownItems[0].done = true;
  expect(signals()).toEqual({ lowered: true, raised: true });
  dog.done = false;
  expect(signals()).toEqual({ lowered: true, raised: false });
  saved.cooldownItems[0].done = false;
  const deadBug = saved.accessories.find(item => item.key === 'deadBug');
  deadBug.done[0] = true;
  expect(signals()).toEqual({ lowered: true, raised: true });
  expect(resolveWorkoutEffortForCompletion(saved)).toBeNull();
  expect(resolveWorkoutEffortForCompletion(saved, 'good')).toBe('good');
  deadBug.done[0] = false;
  const [restored] = refreshSmartExercises([saved], { ...options, previousWorkoutSetup: next }, new Set());
  expect(restored.cooldownItems[0].originalDose).toBeUndefined();
  expect(restored.accessories[0].originalDose).toBeUndefined();
  expect(restored.prepItems.find(item => item.labelKey === 'birdDog').originalDose).toBeUndefined();
});

test('logged warm-up increases and reductions prompt even with a lowered work set', () => {
  const warmup = { weight: 90, originalWeight: 100, reps: 4, plannedReps: 3, done: true };
  const day = { type: 'training', lifts: [{ warmups: [warmup],
    sets: [{ weight: 120, originalWeight: 125, reps: 3, done: true }] }] };
  expect(resolveWorkoutEffortForCompletion(day)).toBeNull();
  expect(resolveWorkoutEffortForCompletion(day, 'easy')).toBe('easy');
  warmup.skipped = true;
  expect(resolveWorkoutEffortForCompletion(day)).toBe('hard');
  expect(resolveWorkoutEffortForCompletion({ type: 'training', warmups: [{ ...warmup,
    skipped: false, weight: 100 }] })).toBe('easy');
});

test.each(['nl', 'ca', 'en'])('search, select and save exercises in %s', language => {
  const t = translations[language];
  const save = vi.fn();
  const setup = createWorkoutSetup({ accessoryMode: 'standard', preparationMode: 'basicFirst' });
  render(<WorkoutSetupSection workoutSetup={setup} t={t} onSave={save} />);
  fireEvent.click(screen.getByText(t.workoutSetup));
  fireEvent.click(screen.getByText(t.editExercises));
  const search = value => fireEvent.change(screen.getByRole('searchbox'), { target: { value } });
  const list = screen.getByRole('dialog', { name: t.editExercises });
  const labels = () => Array.from(list.querySelectorAll('input[type=checkbox]'), input => input.getAttribute('aria-label'));
  expect(labels()).toHaveLength(26);
  expect(labels()).toEqual([...labels()].sort(new Intl.Collator(language, { sensitivity: 'base', numeric: true }).compare));
  search('s');
  expect(labels().length).toBeGreaterThan(0);
  expect(labels().every(name => name.toLowerCase().includes('s'))).toBe(true);
  search('band pull-aparts');
  expect(screen.getByLabelText(t.prepBandPullApart)).toBeVisible();
  fireEvent.change(screen.getByLabelText(t.exerciseGroup), { target: { value: '3' } });
  expect(screen.getByRole('searchbox')).toHaveValue('');
  expect(labels()).toHaveLength(150);
  search('CABLE CURLS');
  expect(screen.getByText('Cable Curls')).toBeVisible();
  fireEvent.click(screen.getByLabelText(t.exerciseCableCurl));
  search('');
  const filter = screen.getByRole('button', { name: new RegExp(t.selectedExercises) });
  fireEvent.click(filter);
  expect(labels()).toHaveLength(setup.accessories.byLift.Squat.length + 1);
  fireEvent.click(filter);
  search('xyz987');
  expect(screen.getByText(t.noMatchingExercises)).toBeVisible();
  search(t.exerciseCableCurl.normalize('NFD').replace(/\p{M}/gu, ''));
  expect(screen.getByLabelText(t.exerciseCableCurl)).toBeChecked();
  search('hip thrusts');
  expect(screen.getByLabelText(t.accessoryHipThrust)).toBeVisible();
  fireEvent.click(screen.getByText(t.back));
  fireEvent.click(screen.getByRole('button', { name: t.close }));
  expect(save.mock.calls[0][0].accessories.byLift.Squat.filter(item => item.key === 'exerciseCableCurl')).toHaveLength(1);
});

test('selected exercise order can be changed by drag or buttons without changing catalog order', () => {
  const t = translations.nl;
  const setup = applyWorkoutPreset(createWorkoutSetup(), 'core');
  const save = vi.fn();
  render(<WorkoutSetupSection inWorkout workoutSetup={setup} t={t} onSave={save} />);
  fireEvent.click(screen.getByLabelText(t.workoutSetup));
  fireEvent.click(screen.getByText(t.editExercises));
  const filter = () => fireEvent.click(screen.getByRole('button', { name: /Geselecteerd/ }));
  const rows = () => [...document.querySelectorAll('.library-list .exercise-option')];
  const catalog = rows().map(row => row.textContent);
  filter();
  expect(rows()[0]).toHaveTextContent(t.catCamel);
  fireEvent.click(screen.getByLabelText(t.moveExerciseDown + ' · ' + t.catCamel));
  expect(rows()[0]).toHaveTextContent(t.birdDog);
  filter();
  expect(rows().map(row => row.textContent)).toEqual(catalog);
  fireEvent.change(screen.getByLabelText(t.exerciseGroup), { target: { value: '3' } });
  filter();
  const grip = rows()[0].querySelector('.order-grip');
  grip.setPointerCapture = vi.fn();
  rows().forEach((row, i) => { row.getBoundingClientRect = () => ({ bottom: (i+1)*100 }); });
  const drag = (type, y) => fireEvent(grip, new MouseEvent(type, { bubbles: true, clientY: y, button: 0 }));
  drag('pointerdown', 50);
  drag('pointerup', 150);
  expect(rows()[0]).toHaveTextContent(t.modifiedCurl);
  fireEvent.change(screen.getByLabelText(t.exerciseGroup), { target: { value: '6' } });
  filter();
  fireEvent.click(screen.getByLabelText(t.moveExerciseUp + ' · ' + t.bellyBreathing));
  fireEvent.click(screen.getByText(t.back));
  fireEvent.click(screen.getByRole('button', { name: t.close }));
  const plan = save.mock.calls[0][0];
  expect(plan.preparation.byLift.Squat[0].key).toBe('birdDog');
  expect(plan.accessories.byLift.Squat.map(x => x.key)).toEqual(['modifiedCurl', 'sidePlank']);
  expect(plan.cooldown.byLift.All.map(x => x.key)).toEqual(['bellyBreathing', 'walk']);
});

test('reordering open exercises carries logged sets and keeps completed cards and history', () => {
  const setup = applyWorkoutPreset(createWorkoutSetup(), 'core');
  const options = { currentIndex: 1, workoutSetup: setup, history: [], squat: 90, bench: 70, deadlift: 120 };
  const days = [1,2,3].map(number => ({ type: 'training', number, lifts: ['Squat','Deadlift'].map(lift => ({ lift, sets: [], warmups: [] })) }));
  const before = refreshSmartExercises(days, options, new Set());
  const [plank, curl] = before[1].accessories;
  plank.done[0] = true;
  curl.done.fill(true);
  before[1].prepItems[0].done = true;
  setup.accessories.byLift.Squat.reverse();
  setup.accessories.byLift.Squat.unshift({ key: 'deadBug', sets: 2, reps: 6 });
  setup.preparation.byLift.Squat.reverse();
  setup.cooldown.byLift.All.reverse();
  const [past, current, future] = refreshSmartExercises(before, options, new Set());
  expect(past).toBe(before[0]);
  expect(current.accessories.map(item => item.key)).toEqual(['deadBug', 'modifiedCurl', 'sidePlank']);
  expect(current.accessories[1]).toBe(curl);
  expect(current.accessories[2].done).toEqual([true, false]);
  expect(current.prepItems[0].done).toBe(true);
  expect(current.prepItems[1].labelKey).toBe('prepBodyweightSquats');
  expect(future.prepItems[0].labelKey).toBe('prepBodyweightSquats');
  expect(future.accessories.map(item => item.key)).toEqual(['deadBug', 'modifiedCurl', 'sidePlank']);
  expect(current.cooldownItems[0].labelKey).toBe('bellyBreathing');
});

test('shared targets and accessory order are scoped to one combination in either order', () => {
  const setup = applyWorkoutPreset(createWorkoutSetup(), 'core');
  setup.preparation.byLift.Deadlift[0].reps = 12;
  setup.accessories.byLift.Deadlift[0].durationSeconds = 40;
  const t = translations.nl;
  const save = vi.fn();
  render(<WorkoutSetupSection inWorkout lifts={['Deadlift', 'Squat']} workoutSetup={setup} t={t} onSave={save} />);
  fireEvent.click(screen.getByLabelText(t.workoutSetup));
  fireEvent.click(screen.getByText(t.combinedExercises));
  expect(screen.getByLabelText(t.liftCombination)).toHaveValue('Squat+Deadlift');
  fireEvent.change(screen.getByLabelText(t.preparation + ' · ' + t.catCamel), { target: { value: 'Deadlift' } });
  fireEvent.change(screen.getByLabelText(t.accessories + ' · ' + t.sidePlank), { target: { value: 'Squat' } });
  fireEvent.click(screen.getByLabelText(t.moveExerciseUp + ' · ' + t.deadBug));
  fireEvent.click(screen.getByText(t.back));
  fireEvent.click(screen.getByRole('button', { name: t.close }));
  const saved = JSON.parse(JSON.stringify(save.mock.calls[0][0]));
  const day = lifts => ({ number: 1, type: 'training', lifts: lifts.map(lift => ({ lift, sets: [], warmups: [] })) });
  const refresh = lifts => refreshSmartExercises([day(lifts)], { workoutSetup: saved, history: [], currentIndex: 0 }, new Set())[0];
  for (const pair of [['Squat','Deadlift'],['Deadlift','Squat']]) {
    const current = refresh(pair);
    expect(current.prepItems.filter(item => item.labelKey === 'catCamel').map(item => item.prescription)).toEqual(['1×12']);
    expect(current.accessories.map(item => item.key)).toEqual(['deadBug','sidePlank','modifiedCurl']);
    expect(current.accessories[1].durationSeconds).toBe(20);
  }
  expect(refresh(['Squat']).prepItems[0].prescription).toBe('1×8');
  expect(refresh(['Deadlift']).accessories[0].durationSeconds).toBe(40);
  expect(refresh(['Deadlift','Bench']).accessories[0].durationSeconds).toBe(40);
});

test.each(['en', 'nl', 'ca'])('upper-back preset survives closing and reopening in %s', language => {
  const t = translations[language];
  const save = vi.fn();
  const panel = setup => <WorkoutSetupSection workoutSetup={setup} t={t} onSave={save} />;
  const { rerender } = render(panel(createWorkoutSetup({ weeklyTrainingDays: 4 })));
  fireEvent.click(screen.getByText(t.workoutSetup));
  const option = screen.getByRole('option', { name: t.accessoriesUpperBackFriendly });
  fireEvent.change(screen.getByRole('combobox'), { target: { value: option.value } });
  fireEvent.click(screen.getByRole('button', { name: t.close }));
  const saved = save.mock.calls[0][0];
  expect(saved.weeklyTrainingDays).toBe(4);
  const lifts = ['Squat', 'Bench', 'Deadlift'];
  for (const group of [...lifts.map(lift => [lift]), lifts]) {
    expect(getWorkoutPreparation(saved, group).map(item => item.key)).toEqual([
      'prepBeachStretch', 'prepThoracicFoamRoller', 'prepWallRollsExternalRotation',
      'prepClosedChainScapulaWall', 'prepScapPushupPosition',
    ]);
  }
  expect(getWorkoutAccessories(saved, lifts).map(item => item.key)).toEqual([
    'hipAbduction', 'legCurl', 'lateralRaise', 'row', 'plank', 'seatedCalfRaise',
  ]);
  expect(saved.cooldown.byLift.All).toMatchObject([
    { key: 'cooldownRhomboidStretch', sets: 4, durationSeconds: 10 },
    { key: 'cooldownMassage', durationSeconds: 120 },
  ]);
  rerender(panel(saved));
  fireEvent.click(screen.getByText(t.workoutSetup));
  expect(screen.getByRole('combobox').value).toBe('upperBackFriendly');
});

test.each(['en', 'nl', 'ca'])('Full Back combines both routines without repeated exercises in %s', language => {
  const t = translations[language];
  const save = vi.fn();
  const panel = setup => <WorkoutSetupSection workoutSetup={setup} t={t} onSave={save} />;
  const { rerender } = render(panel(applyWorkoutPreset(createWorkoutSetup(), 'upperBackFriendly')));
  fireEvent.click(screen.getByText(t.workoutSetup));
  const option = screen.getByRole('option', { name: t.fullBackPreset });
  fireEvent.change(screen.getByRole('combobox'), { target: { value: option.value } });
  fireEvent.click(screen.getByRole('button', { name: t.close }));
  const saved = save.mock.calls[0][0];
  const lifts = ['Squat', 'Bench', 'Deadlift'];
  for (const group of [...lifts.map(lift => [lift]), lifts]) {
    expect(getWorkoutPreparation(saved, group).map(item => item.key)).toEqual([
      'catCamel', 'birdDog', 'prepThoracicFoamRoller', 'prepClosedChainScapulaWall',
    ]);
  }
  expect(getWorkoutAccessories(saved, lifts).map(item => item.key)).toEqual([
    'sidePlank', 'modifiedCurl', 'row', 'deadBug',
  ]);
  expect(saved.cooldown.byLift.All.map(item => item.key)).toEqual(['cooldownRhomboidStretch', 'bellyBreathing']);
  rerender(panel(saved));
  fireEvent.click(screen.getByText(t.workoutSetup));
  expect(screen.getByRole('combobox').value).toBe('fullBack');
});
