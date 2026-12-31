import { render, screen, within } from '@testing-library/react';
import CompletionVolume, { completionVolume } from './CompletionVolume';
import { translations } from './translations';
import { displayWeightToKg } from './workoutUnits';

const set = { weight: 50, reps: 4, done: true };
const day = { type: 'training', completed: true, number: 2, completedAt: '2026-12-24T11:00:00',
  sets: [set], lifts: [{ lift: 'Bench', sets: [set, ...['failed','skipped','isWarmup','warmup'].map(k => ({ ...set, [k]: true }))] },
    { lift: 'exerciseFrontSquat', plannedLift: 'Squat', sets: [{ ...set, reps: 2 }] }],
  accessories: [{ done: [true,true,true,true,false], weights: [5,10,15,20,25], reps: 10, perSide: true,
    completedReps: [6], plannedRepsBySet: [10,4], failed: [false,false,true], skipped: [false,false,false,true] },
    { done: [true], weights: [20], bodyweight: true, reps: 2 },
    { done: [true], weights: [5], durationSeconds: 30, reps: 4 }] };
const previous = { type: 'training', completed: true, number: 1, sets: [set] };
const row = (snapshot, cycle, date) => ({ workoutSnapshot: snapshot, cycle, date, workoutNumber: snapshot.number });

test('month includes current workout once, earlier cycles and corrected sets, excluding other months', () => {
  const prior = row(previous, 3, '1-12-2026');
  const history = [row(day, 3), row(day, 3), prior, { ...prior }, row(previous, 2, '2026-12-01'),
    row(previous, 1, '30-11-2026'), row(previous, 4, '2025-12-23'),
    row({ ...previous, type: 'meet' }, 5, '2026-12-20'), row({ ...previous, completed: false }, 6, '2026-12-20')];
  expect(completionVolume(day, history, 3)).toMatchObject({
    session: { lifts: 300, accessories: 140, total: 440 },
    month: { lifts: 700, accessories: 140, total: 840 },
  });
  const corrected = { ...previous, sets: [{ ...set, reps: 3 }] };
  expect(completionVolume(day, [row(corrected, 3, prior.date)], 3).month.total).toBe(590);
});

test.each(['rest','meet'])('no training volume for %s', type => {
  expect(completionVolume({ ...day, type }, [], 3)).toBeNull();
});

test.each(['nl','ca','en'])('localized volume table in pounds for %s', language => {
  const t = translations[language];
  const workout = { ...previous, completedAt: day.completedAt, sets: [
    { ...set, weight: displayWeightToKg(100, 'lb') }] };
  render(<CompletionVolume {...{ workout, language, t }} cycle={1} history={[]} unit="lb" />);
  const table = within(screen.getByRole('table', { name: t.statsVolume }));
  expect(table.getByText(t.accessories)).toBeVisible();
  expect(table.getByText(t.total)).toBeVisible();
  expect(table.getAllByText('400')).toHaveLength(4);
});

const logged = (number, weights) => ({
  type: 'training', completed: true, number, completedAt: '2026-03-07',
  sets: weights.map(lb => ({ weight: displayWeightToKg(lb, 'lb'), reps: 5, done: true })),
});

test('two sessions on the same day count separately even with duplicate history rows', () => {
  const first = logged(1, [135, 140, 150]);
  const second = logged(2, [156]);
  const history = [row(first, 1), row(first, 1), row(second, 1)];
  for (const workout of [first, second]) {
    const { month } = completionVolume(workout, history, 1);
    expect(month.total).toBeCloseTo(displayWeightToKg(2905, 'lb'));
  }
});

test('share preview includes only displayed volume and workout identifiers', () => {
  const onShare = vi.fn();
  const t = translations.nl;
  render(<CompletionVolume workout={{ ...day, notes: 'PRIVATE' }} history={[]} cycle={3}
    unit="kg" language="nl" t={t} onShare={onShare} />);
  expect(onShare).not.toHaveBeenCalled();
  const table = screen.getByRole('table', { name: t.statsVolume });
  const button = screen.getByRole('button', { name: t.shareVolume });
  expect(table).not.toContainElement(button);
  expect(table.nextElementSibling).toContainElement(button);
  button.click();
  const card = onShare.mock.calls[0][0];
  expect(card.rows.map(r => r.value)).toEqual(['440 kg', '440 kg']);
  expect(card.rows[0].details).toEqual([[t.lifts, '300 kg'], [t.accessories, '140 kg']]);
  expect(JSON.stringify(card)).not.toMatch(/PRIVATE|2026|exerciseFrontSquat/);
});

test('switching units recalculates both share totals without changing the saved workouts', () => {
  const workout = logged(2, [156]);
  const history = [row(logged(1, [135, 140, 150]), 1), row(workout, 1)];
  const saved = JSON.stringify(history);
  const onShare = vi.fn();
  const t = translations.en;
  const props = { workout, history, cycle: 1, t, language: 'en', onShare };
  const oldLanguage = localStorage.getItem('language');
  localStorage.setItem('language', 'en');
  try {
    const view = render(<CompletionVolume {...props} unit="lb" />);
    for (const [unit, session, month] of [['lb', '780', '2,905'], ['kg', '353.8', '1,317.69'], ['lb', '780', '2,905']]) {
      view.rerender(<CompletionVolume {...props} unit={unit} />);
      expect(screen.getAllByText(session)).toHaveLength(2);
      expect(screen.getAllByText(month)).toHaveLength(2);
      screen.getByRole('button', { name: t.shareVolume }).click();
      expect(onShare.mock.lastCall[0].rows.map(r => r.value)).toEqual([session + ' ' + unit, month + ' ' + unit]);
    }
    expect(JSON.stringify(history)).toBe(saved);
  } finally {
    if (oldLanguage === null) localStorage.removeItem('language');
    else localStorage.setItem('language', oldLanguage);
  }
});

test('backdating a multi-lift workout moves its volume exactly once across months', async () => {
  const { correctWorkout } = await import('./workoutCorrection');
  const original = { ...day, completedAt: '2025-04-01T12:00:00' };
  const history = day.lifts.map(({ lift }) => ({ ...row(original, 1, '1-4-2025'), lift }));
  const result = await correctWorkout({ history, key: '1:2', original, blocks: day.lifts,
    notes: {}, prs: {}, oneRMs: {}, dateKey: '2025-03-31' });
  const session = completionVolume(original, history, 1).session;
  const report = date => completionVolume({ ...previous, number: 3, completedAt: date }, result.history, 1);
  expect(report('2025-04-01').month).toEqual(report('2025-04-01').session);
  const march = report('2025-03-31');
  expect(march.month.lifts).toBe(march.session.lifts + session.lifts);
  expect(march.month.accessories).toBe(march.session.accessories + session.accessories);
});

test.each(['en', 'nl', 'ca'])('recap and shared image use the same corrected local date (%s)', async language => {
  const { default: WorkoutRecap } = await import('./WorkoutRecap');
  const t = translations[language];
  const onShare = vi.fn();
  const props = { cycle: 3, history: [], unit: 'kg', language, t, onShare,
    accent: () => 'orange', renderSets: () => null };
  const view = render(<WorkoutRecap {...props} workout={day} />);
  const header = screen.getByTestId('completed-screen-header');
  expect(header.querySelector('time')).toHaveAttribute('datetime', '2026-12-24');
  const workout = { ...day, completedAt: '2025-03-30T12:00:00' };
  view.rerender(<WorkoutRecap {...props} workout={workout} />);
  const label = new Date(workout.completedAt).toLocaleDateString(language, { dateStyle: 'medium' });
  expect(header.querySelector('time')).toHaveTextContent(label);
  screen.getByRole('button', { name: t.shareWorkout }).click();
  expect(onShare.mock.lastCall[0].completionDate).toBe(label);
  view.rerender(<WorkoutRecap {...props} workout={{ ...day, completedAt: null }} />);
  expect(header.querySelector('time')).toBeNull();
});

test.each(['en', 'nl', 'ca'])('recap and share keep a rep record after a later improvement (%s)', async language => {
  const { default: WorkoutRecap } = await import('./WorkoutRecap');
  const t = translations[language];
  const onShare = vi.fn();
  const entry = (number, weight) => ({
    cycle: 3, workoutNumber: number, lift: 'Bench',
    workoutSnapshot: { ...day, number, accessories: [], lifts: [{ lift: 'Bench', sets: [{ ...set, weight }] }] },
  });
  const workout = entry(2, 60).workoutSnapshot;
  workout.lifts[0].sets.push({ ...set, weight: 65 }, { ...set, weight: 65 }, { ...set, weight: 70, failed: true });
  const props = { cycle: 3, unit: 'kg', language, t, workout, onShare,
    accent: () => 'orange', renderSets: () => null };
  const prior = entry(1, 55);
  const view = render(<WorkoutRecap {...props} history={[prior]} />);
  const label = t.repRecordWon + ' 4 × 65 kg';
  expect(screen.getByText(label)).toBeVisible();
  view.rerender(<WorkoutRecap {...props} history={[prior, entry(2, 65), entry(3, 80)]} />);
  expect(screen.getByText(label)).toBeVisible();
  screen.getByRole('button', { name: t.shareWorkout }).click();
  const card = onShare.mock.lastCall[0];
  expect(card.subtitle).toContain(t.liftRecords + ' 1');
  expect(card.rows[0].value).toContain(label);
  expect(card.rows[0].value).not.toContain('70 kg');
  view.rerender(<WorkoutRecap {...props} history={[entry(1, 65)]} />);
  expect(screen.queryByText(label)).toBeNull();
});
