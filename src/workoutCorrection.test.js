import { workoutRecapStats } from "./workoutRecapStats";
import { buildAchievementCard } from "./achievementShare";
import React from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { addLocalDays, localDateKey, buildWorkoutScheduleDateKeys } from './workoutScheduleDates';
import { getFutureCalendarWorkouts } from './calendarIntegration';
import { correctRestDay, correctWorkout } from './workoutCorrection';
import { calculatePrsFromHistory } from './workoutHistoryStats';
import WorkoutCorrectionSheet from './WorkoutCorrectionSheet';
import { translations } from './translations';

const set = { weight: 150, reps: 1, done: true };
const original = { type: 'training', completed: true, number: 1, lift: 'Squat',
  sets: [set], lifts: [{ lift: 'Squat', sets: [set, { ...set, weight: 200, failed: true }] },
    { lift: 'Bench', sets: [{ ...set, weight: 60 }] }],
  completedSummary: { lift: 'Squat', oneRMToday: 150, previousBest1RM: 90,
    previousBestE1RM: 95, results: [{ lift: 'Squat', oneRMToday: 150, previousBest1RM: 90, previousBestE1RM: 95 }] } };
const history = ['Squat','Bench'].map(lift => ({ lift, cycle: 1, workoutNumber: 1, workoutSnapshot: original }));
function sheetProps({ key, ...props }) {
  return { ...props, slot: key };
}

const params = { history, original, key: '1:1', notes: {}, prs: { Squat: 150, Bench: 70 }, oneRMs: { Squat: 150, Bench: 65 } };

test('record correction restores subsequent records and keeps all copies coherent on reload', async () => {
  const later = { ...history[0], workoutNumber: 2, workoutSnapshot: { ...original, number: 2,
    lifts: [{ lift: 'Squat', sets: [{ ...set, weight: 120 }] }],
    completedSummary: { lift: 'Squat', oneRMToday: 120, previousBest1RM: 150, best1RM: 150 } } };
  const blocks = [{ lift: 'Squat', sets: [{ ...set, weight: 100, reps: 3 }] }, original.lifts[1]];
  const result = await correctWorkout({ ...params, history: [...history, later], blocks });
  expect(result.oneRMs).toEqual({ Squat: 120, Bench: 65 });
  expect(result.history[0].workoutSnapshot).toBe(result.history[1].workoutSnapshot);
  expect(result.history[0].workoutSnapshot.sets[0].weight).toBe(100);
  expect(result.history[2].workoutSnapshot.completedSummary).toMatchObject({ best1RM: 120, previousBest1RM: 100, is1RMPR: true });
  expect(calculatePrsFromHistory(JSON.parse(JSON.stringify(result.history))).Squat).toBe(120);
  expect(original.sets[0].weight).toBe(150);
});

test.each(['nl','ca','en'])('correction requires explicit save and accepts decimal weights in %s', async language => {
  const t = translations[language];
  const save = vi.fn(() => true);
  render(<WorkoutCorrectionSheet {...sheetProps(params)} t={t} unit="kg" onSave={save} label={b => b.lift} />);
  const open = screen.getByText(t.correctWorkout);
  fireEvent.click(open);
  fireEvent.change(screen.getByLabelText('Squat 1 '+t.weight), { target: { value: '90' } });
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(save).not.toHaveBeenCalled();
  fireEvent.click(open);
  fireEvent.change(screen.getByLabelText('Squat 1 '+t.weight), { target: { value: '80' } });
  expect(screen.queryByText(t.cancel)).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: t.cancel }));
  expect(save).not.toHaveBeenCalled();
  fireEvent.click(open);
  const input = screen.getByLabelText('Squat 1 '+t.weight);
  expect(input.value).toBe('150');
  fireEvent.change(input, { target: { value: '0' } });
  fireEvent.click(screen.getByText(t.save));
  expect(screen.getByRole('alert')).toHaveTextContent(t.correctionInvalid);
  fireEvent.change(input, { target: { value: '100,5' } });
  fireEvent.change(screen.getByLabelText('Squat 1 '+t.reps), { target: { value: '4' } });
  fireEvent.click(screen.getByText(t.save));
  await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
  expect(save.mock.calls[0][0].oneRMs.Squat).toBe(100.5);
});

test('Program correction persists through reload and leaves a started workout untouched', async () => {
  const { default: App, validateImportedBackup } = await import('./App');
  const { generateWorkoutsForTrainingModel } = await import('./smartTrainingEngine');
  localStorage.clear();
  localStorage.setItem('language', 'en');
  const key = 'kel-powerlifting-user-data-v1';
  const workouts = generateWorkoutsForTrainingModel('smart', {
    athleteLevel: 'beginner', currentCycle: 2, squat: 50, bench: 30, deadlift: 60, history: [],
  });
  const first = workouts[0];
  const snapshot = { ...first, completed: true, lifts: first.lifts.map(block => ({
    ...block, sets: block.sets.map(set => ({ ...set, done: true })),
  })) };
  const maxes = { Squat: 50, Bench: 30, Deadlift: 60 };
  const active = workouts.findIndex((w,i) => i > 0 && w.type === 'training');
  workouts[0] = snapshot;
  const rows = first.lifts.map(({ lift }) => ({ lift, cycle: 2, workoutNumber: 1, workoutSnapshot: snapshot }));
  for (let i=1; i<active; i++) rows.push({ cycle: 2, workoutNumber: i+1, restDay: true,
    workoutSnapshot: { ...workouts[i], completed: true } });
  for (const [lift, weight] of Object.entries(maxes)) rows.push({ cycle: 1, workoutNumber: 1, lift, seedMax: true, topWeight: weight, e1rm: weight });
  workouts[active] = generateWorkoutsForTrainingModel("smart", {
    athleteLevel: "beginner", currentCycle: 2, currentIndex: active, squat: 50, bench: 30, deadlift: 60,
    history: rows, preparationMode: "off", oneRMs: maxes,
  })[active];
  workouts[active].lifts[0].sets[0].done = true;
  localStorage.setItem(key, JSON.stringify({ version: 1, trainingModel: 'smart', currentCycle: 2,
    inProgress: { programVersion: 'kelani-program-profiles-v6', currentCycle: 2, currentIndex: active, workouts },
    showWhatsNewAfterUpdates: false, smartIdealRouteStartCycle: 1,
    bodyWeights: [{ bodyWeight: 80 }], prs: maxes, oneRMs: maxes, history: rows }));
  const view = render(<App />);
  const read = () => JSON.parse(localStorage.getItem(key));
  fireEvent.click(await screen.findByRole('button', { name: 'Program' }, { timeout: 5000 }));
  fireEvent.click(await screen.findByTestId('program-workout-1'));
  await waitFor(() => expect(read().inProgress.workouts[active].smartSelectable).toBe(true));
  const before = read().inProgress.workouts[active];
  expect(before.lifts[0].sets[0].done).toBe(true);
  const correct = await screen.findByText(translations.en.correctWorkout);
  expect(correct.closest('.workout-completion-slot')).toHaveTextContent(translations.en.workoutCompleted);
  const review = screen.getByRole('button', { name: translations.en.viewTrainingResult });
  expect(correct.closest('button').parentElement).toBe(review.parentElement);
  fireEvent.click(review);
  const dialog = screen.getByRole('dialog', { name: translations.en.viewTrainingResult });
  expect(dialog).toBeVisible();
  const t = translations.en;
  const volume = within(dialog).getByRole('table', { name: t.statsVolume });
  const share = within(dialog).getByRole('button', { name: t.shareWorkout });
  expect(volume).not.toContainElement(share);
  expect(share.nextElementSibling).toBe(within(dialog).getByRole('button', { name: t.close }));
  expect(share).toHaveTextContent(/^$/);
  const renderCard = vi.spyOn(await import('./achievementShare'), 'renderAchievementCard').mockResolvedValue('data:image/png;base64,YWJj');
  const download = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  try {
    for (const action of ['Escape', 'android', 'close']) {
      if (action !== 'Escape') fireEvent.click(review);
      const result = screen.getByRole('dialog', { name: t.viewTrainingResult });
      const direct = within(result).getByRole('button', { name: t.shareWorkout });
      fireEvent.click(direct);
      await waitFor(() => expect(direct).toBeEnabled());
      expect(screen.getAllByRole('dialog')).toHaveLength(1);
      expect(result).toBeVisible();
      if (action === 'Escape') fireEvent.keyDown(window, { key: 'Escape' });
      else if (action === 'android') fireEvent(window, new Event('kelani-data-back', { cancelable: true }));
      else fireEvent.click(within(result).getByRole('button', { name: t.close }));
      expect(result).not.toBeInTheDocument();
    }
    expect(download).toHaveBeenCalledTimes(3);
  } finally { renderCard.mockRestore(); download.mockRestore(); }
  expect(read().inProgress.workouts[active]).toEqual(before);
  fireEvent.click(correct);
  fireEvent.click(screen.getByText(t.restYesterday));
  fireEvent.change(screen.getAllByLabelText(/1 Weight/)[0], { target: { value: '75' } });
  fireEvent.click(screen.getByText(translations.en.save));
  await waitFor(() => expect(read().history[0].workoutSnapshot.lifts[0].sets[0].weight).toBe(75));
  expect(read().inProgress.workouts[active]).toEqual(before);
  const yesterday = addLocalDays(localDateKey(), -1);
  expect(localDateKey(read().inProgress.workouts[0].completedAt)).toBe(yesterday);
  expect(validateImportedBackup({ storageKey: key, data: read() })).toBeTruthy();
  view.unmount();
  render(<App />);
  await screen.findByRole('button', { name: 'Program' }, { timeout: 5000 });
  expect(localDateKey(read().history[0].workoutSnapshot.completedAt)).toBe(yesterday);
  expect(read().oneRMs[first.lifts[0].lift]).toBe(75);
  localStorage.clear();
}, 20000);

function restParams() {
  const snapshot = { number: 2, type: 'rest', completed: true, completedAt: new Date().toISOString() };
  const row = { cycle: 1, workoutNumber: 2, restDay: true, completionOnly: true,
    date: new Date().toLocaleDateString('nl-NL'), workoutSnapshot: snapshot };
  return { ...params, original: snapshot, history: [...history, row], key: '1:2' };
}

test.each(['en','nl','ca'])('rest correction requires explicit save (%s)', language => {
  const data = restParams(), t = translations[language], save = vi.fn(() => true);
  render(<WorkoutCorrectionSheet rest {...sheetProps(data)} t={t} language={language} onSave={save} />);
  const open = screen.getByText(t.correctRestDay);
  fireEvent.click(open);
  expect(screen.getByText(t.save)).toBeDisabled();
  fireEvent.click(screen.getByText(t.restOtherDate));
  expect(screen.getByLabelText(t.restOtherDate).max).toBe(localDateKey());
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(save).not.toHaveBeenCalled();
  fireEvent.click(open);
  fireEvent.click(screen.getByText(t.restYesterday));
  fireEvent.click(screen.getByText(t.save));
  return waitFor(() => expect(save.mock.calls[0][0].dateCorrection.dateKey).toBe(addLocalDays(localDateKey(), -1)));
});

test('moving a rest day preserves other sessions and makes the next day available today', async () => {
  const data = restParams(), today = localDateKey(), dateKey = addLocalDays(today, -1);
  data.history[0] = { ...data.history[0], date: dateKey };
  const result = await correctRestDay({ ...data, dateKey });
  expect(result.history[0]).toBe(data.history[0]);
  expect(result.prs).toBe(data.prs);
  const rest = result.history[2].workoutSnapshot;
  const workouts = [rest, { number: 3, type: 'training' }];
  const scheduleDateKeys = buildWorkoutScheduleDateKeys({ workouts, currentIndex: 1, history: result.history });
  expect(scheduleDateKeys).toEqual([dateKey, today]);
  const events = getFutureCalendarWorkouts({ workouts, scheduleDateKeys, currentIndex: 1 });
  expect(events.map(event => [event.workout.number, event.dateKey])).toEqual([[3, today]]);
  for (const invalid of ['2025-02-29', addLocalDays(today, 1)]) {
    await expect(correctRestDay({ ...data, dateKey:invalid })).rejects.toThrow();
  }
  await expect(correctRestDay({ ...data, original, dateKey })).rejects.toThrow();
});

test('date-only edits move every lift without changing records or sets', async () => {
  const input = { ...params, blocks: original.lifts, dateKey: '2025-03-30' };
  const saved = await correctWorkout(input);
  expect(saved.prs).toEqual(params.prs);
  expect(saved.oneRMs).toEqual(params.oneRMs);
  expect(saved.history).toHaveLength(2);
  for (const row of saved.history) {
    expect(row.date).toBe('30-3-2025');
    const { completedAt, ...snapshot } = row.workoutSnapshot;
    expect(localDateKey(completedAt)).toBe(input.dateKey);
    expect(snapshot).toEqual(original);
  }
  await expect(correctWorkout({ ...input, dateKey: addLocalDays(localDateKey(), 1) })).rejects.toThrow();
});

test.each(['en','nl','ca'])('date preview shows only changed streaks before saving in %s', language => {
  const t = translations[language];
  const save = vi.fn();
  const rows = [...history.map(item => ({ ...item, date: '2025-03-31' })),
    { ...history[0], workoutNumber: 2, date: '2025-03-23' },
    { ...history[0], workoutNumber: 3, date: '2025-03-31' }];
  const untouched = JSON.stringify(rows);
  vi.setSystemTime(new Date(2025, 2, 31, 12));
  try {
    render(<WorkoutCorrectionSheet {...sheetProps(params)} history={rows} t={t} language={language}
      unit="kg" onSave={save} label={block => block.lift} />);
    fireEvent.click(screen.getByText(t.correctWorkout));
    expect(screen.queryByText(t.streakAfterSave)).toBeNull();
    fireEvent.click(screen.getByText(t.restYesterday));
    const status = screen.getByRole('status');
    expect(status).toHaveTextContent(t.streakAfterSave);
    expect(within(status).getAllByText('1 → 3')).toHaveLength(2);
    fireEvent.click(screen.getByText(t.restOtherDate));
    const choose = value => fireEvent.change(screen.getByLabelText(t.restOtherDate), { target: { value } });
    choose('2025-03-22');
    expect(screen.queryByText(t.streakAfterSave)).toBeNull();
    choose('2025-03-16');
    expect(status).toHaveTextContent(t.longestWeeks);
    expect(status).toHaveTextContent('1 → 2');
    expect(status).not.toHaveTextContent(t.trainingWeeks);
    choose('2025-04-01');
    expect(screen.queryByText(t.streakAfterSave)).toBeNull();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(save).not.toHaveBeenCalled();
    expect(JSON.stringify(rows)).toBe(untouched);
  } finally { vi.useRealTimers(); }
});

test.each([[110, 120, false], [125, 115, true]])(
  'correcting an earlier triple from %i to %i updates the later recap and share after reload',
  async (before, after, earned) => {
    const block = weight => ({ lift: 'Squat', sets: [{ ...set, reps: 3, weight }] });
    const entry = (number, weight) => ({
      ...history[0], workoutNumber: number,
      workoutSnapshot: { ...original, number, ...block(weight), lifts: [block(weight)] }
    });
    const rows = [entry(1, before), entry(2, 120)];
    const check = (entries, expected) => {
      const workout = entries[1].workoutSnapshot;
      const recap = workoutRecapStats(workout, entries, 1);
      expect(recap.lifts[0].repRecords.map(r => r.weight)).toEqual(expected ? [120] : []);
      const card = buildAchievementCard({ kind: 'recap', workout, history: entries, cycle: 1,
        t: translations.en, stats: { session: { lifts: 360, accessories: 0, total: 360 } } });
      expect(card.rows[0].value.includes(translations.en.repRecordWon)).toBe(expected);
    };
    check(rows, !earned);
    const result = await correctWorkout({ ...params, original: rows[0].workoutSnapshot,
      history: rows, blocks: [block(after)] });
    check(JSON.parse(JSON.stringify(result.history)), earned);
  }
);

test('retyping the displayed pounds while correcting reps keeps the original kilograms', async () => {
  const t = translations.en;
  const save = vi.fn(() => true);
  render(<WorkoutCorrectionSheet {...sheetProps(params)} t={t} unit="lb" onSave={save} label={b => b.lift} />);
  fireEvent.click(screen.getByText(t.correctWorkout));
  const input = screen.getByLabelText('Squat 1 ' + t.weight);
  expect(input.value).toBe('330.69');
  fireEvent.change(input, { target: { value: '330,69' } });
  fireEvent.change(screen.getByLabelText('Squat 1 ' + t.reps), { target: { value: '3' } });
  fireEvent.click(screen.getByText(t.save));
  await waitFor(() => expect(save).toHaveBeenCalledOnce());
  const result = save.mock.calls[0][0];
  expect(result.oneRMs.Squat).toBe(150);
  expect(result.history[0].workoutSnapshot.lifts[0].sets[0]).toMatchObject({ weight: 150, reps: 3 });
});

test.each([80, 160])('correcting to %i kg updates records and sharing without counting failed sets', async weight => {
  const blocks = [{ lift: 'Squat', sets: [{ ...set, weight }, original.lifts[0].sets[1]] }, original.lifts[1]];
  // History-only statistics need the baseline as a row, not just a recap field.
  const seed = { seedMax: true, lift: 'Squat', cycle: 1, workoutNumber: 0, topWeight: 90, e1rm: 95 };
  const result = await correctWorkout({ ...params, history: [seed, ...history], blocks });
  const entries = JSON.parse(JSON.stringify(result.history));
  const workout = entries.find(row => !row.seedMax).workoutSnapshot;
  expect(result.oneRMs.Squat).toBe(Math.max(90, weight));
  expect(result.prs.Squat).toBe(Math.max(95, weight));
  expect(calculatePrsFromHistory(entries).Squat).toBe(result.prs.Squat);
  const recap = workoutRecapStats(workout, entries, 1);
  expect(recap.lifts[0]).toMatchObject({ count: 1, one: weight > 90, estimated: weight > 95 });
  const card = buildAchievementCard({ kind: 'recap', workout, history: entries, cycle: 1,
    t: translations.en, stats: { session: { lifts: weight + 60, accessories: 0, total: weight + 60 } } });
  expect(card.rows[0].value).toContain(weight + ' kg');
  expect(card.rows[0].value).not.toContain('200 kg');
  expect(card.rows[0].value.includes('★')).toBe(weight > 95);
});

test.each(['en', 'nl', 'ca'])('workout and rest edits are discarded on every dismissal in %s', language => {
  const t = translations[language];
  for (const rest of [false, true]) {
    const data = rest ? restParams() : params;
    const save = vi.fn();
    const view = render(<WorkoutCorrectionSheet {...sheetProps(data)} rest={rest} language={language}
      label={b => b.lift} unit="kg" onSave={save} t={t} />);
    const open = screen.getByText(rest ? t.correctRestDay : t.correctWorkout);
    for (const close of ['x', 'escape', 'android', 'outside']) {
      fireEvent.click(open);
      const button = screen.getByRole('button', { name: t.save });
      expect(button).toBeDisabled();
      if (!rest) {
        const input = screen.getByLabelText('Squat 1 ' + t.weight);
        expect(input.value).toBe('150');
        fireEvent.change(input, { target: { value: '125' } });
        expect(button).toBeEnabled();
        fireEvent.change(input, { target: { value: '150,0' } });
        expect(button).toBeDisabled();
        const note = screen.getAllByLabelText(t.exerciseNote)[0];
        expect(note.value).toBe('');
        fireEvent.change(note, { target: { value: 'Test' } });
        expect(button).toBeEnabled();
        fireEvent.change(note, { target: { value: '' } });
        expect(button).toBeDisabled();
        fireEvent.change(input, { target: { value: '125' } });
        fireEvent.change(note, { target: { value: 'Discard' } });
      }
      fireEvent.click(screen.getByText(t.restYesterday));
      expect(button).toBeEnabled();
      if (close === 'x') fireEvent.click(screen.getByRole('button', { name: t.cancel }));
      if (close === 'escape') fireEvent.keyDown(document, { key: 'Escape' });
      if (close === 'android') fireEvent(window, new Event('kelani-data-back', { cancelable: true }));
      if (close === 'outside') fireEvent.click(screen.getByRole('dialog'), { clientY: -10 });
      expect(screen.queryByRole('dialog')).toBeNull();
      expect(save).not.toHaveBeenCalled();
    }
    view.unmount();
  }
});

test.each([[109.99, true], [110, false], [110.01, false]])(
  'correcting an earlier single to %s keeps a later triple consistent after backup restore and sharing',
  async (weight, earned) => {
    const triple = { lift: 'Squat', sets: [{ ...set, weight: 100, reps: 3 }] };
    const prior = { lift: 'Squat', previousBest1RM: 150, previousBestE1RM: 150, isE1RMPR: false };
    const later = { ...history[0], workoutNumber: 2, workoutSnapshot: {
      ...original, number: 2, ...triple, lifts: [triple], completedSummary: { ...prior, results: [prior] },
    } };
    const blocks = [{ lift: 'Squat', sets: [{ ...set, weight }] }, original.lifts[1]];
    const result = await correctWorkout({ ...params, history: [...history, later], blocks });
    const { buildBackupPayload, validateImportedBackup, storeImportedBackup } = await import('./App');
    const data = { version: 1, currentCycle: 1, history: result.history,
      prs: { ...result.prs, Deadlift: 180 }, oneRMs: { ...result.oneRMs, Deadlift: 180 } };
    const backup = JSON.parse(JSON.stringify(buildBackupPayload(data)));
    expect(validateImportedBackup(backup)).toBe(true);
    const values = new Map();
    storeImportedBackup({
      setItem: (key, value) => values.set(key, value),
      removeItem: key => values.delete(key),
    }, backup.data);
    const restored = JSON.parse(values.get(backup.storageKey));
    expect(restored.prs.Squat).toBeCloseTo(Math.max(weight, 110), 9);
    for (const rows of [result.history, restored.history]) {
      const workout = rows[2].workoutSnapshot;
      expect(calculatePrsFromHistory(rows).Squat).toBeCloseTo(Math.max(weight, 110), 9);
      expect(workout.completedSummary.results[0]).toMatchObject({
        previousBestE1RM: weight, isE1RMPR: earned, is1RMPR: false,
      });
      const recap = workoutRecapStats(workout, rows, 1);
      expect(recap.records).toBe(Number(earned));
      const card = buildAchievementCard({ kind: 'recap', workout, history: rows, cycle: 1,
        t: translations.en, stats: { session: { lifts: 300, accessories: 0, total: 300 } } });
      expect(card.rows[0].value.includes('★')).toBe(earned);
    }
  }
);
