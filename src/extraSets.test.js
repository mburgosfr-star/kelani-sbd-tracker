import { fireEvent, render, screen } from '@testing-library/react';
import { CurrentWorkout, ProgramCompletedSetSummary } from './App';
import { translations } from './translations';
import { buildSmartLiftPrescription, buildSmartLiftState } from './smartPrescriptionEngine';
import { cycleWorkoutSetReps, markOpenWorkoutSetFailed, restartWorkout, updateExtraSets } from './workoutSetActions';
import { getHistoryMaxCandidates } from './workoutHistoryStats';
import { mergeGeneratedWorkoutStructure } from './workoutStateMerge';
import { adjustRemainingLoads } from './smartReturnTraining';
import { getActiveMultiLiftStep } from './workoutFocusSequence';

const block = { lift: 'Squat', warmups: [], sets: [{ labelKey: 'topSet', done: true, weight: 80, reps: 3 }] };
const workout = { type: 'training', number: 1, lifts: [block] };
const entry = { weight: 120, reps: 4 };
const updated = updateExtraSets(workout, 0, entry);
const maxes = workoutSnapshot => getHistoryMaxCandidates({ lift: 'Squat', workoutSnapshot });

function finishLast(day, action = cycleWorkoutSetReps) {
  const result = structuredClone(day);
  const sets = result.lifts[0].sets;
  sets[sets.length - 1] = action(sets.at(-1));
  return result;
}

test('new work is pending until tapped, survives reload and counts once toward strength and volume', () => {
  const [restored] = mergeGeneratedWorkoutStructure(JSON.parse(JSON.stringify([updated])), [workout], [], 1);
  expect(restored.lifts[0].sets[1]).toMatchObject({ ...entry, extraWorkSet: true, done: false });
  expect(getActiveMultiLiftStep(restored)).toEqual({ type: 'set', liftIndex: 0, index: 1 });
  expect(maxes(restored)).toEqual(maxes(workout));
  const result = finishLast(restored);
  expect(maxes(result)).toEqual({ oneRM: 120, e1rm: 136 });
  expect(updateExtraSets(result, 0, null)).toBe(result);
  expect(updateExtraSets(restored, 0, null).sets).toEqual(block.sets);
  const state = buildSmartLiftState({ lift: 'Squat', trainingMax: 160, history: [
    { workoutNumber: 1, cycle: 1, lift: 'Squat', workoutSnapshot: result },
  ] });
  expect(state.exposureCount).toBe(1);
  expect(state.lastSuccessfulVolume).toMatchObject({ weight: 120, reps: 4, setCount: 1 });
  expect(restartWorkout(result).lifts[0].sets).toHaveLength(1);
  expect(block.sets).toHaveLength(1);
});

test('add before training, keep on reload and respect limits and locked workouts', () => {
  const fresh = { ...workout, lifts: [{ ...block, sets: [{ ...block.sets[0], done: false }] }] };
  const day = updateExtraSets(fresh, 0, entry);
  expect(mergeGeneratedWorkoutStructure([day], [fresh], [], 1)[0].lifts[0].sets).toHaveLength(2);
  expect(getActiveMultiLiftStep(day).index).toBe(0);
  for (const fields of [{ completed: true }, { type: 'meet' }]) {
    const locked = { ...workout, ...fields };
    expect(updateExtraSets(locked, 0, entry)).toBe(locked);
  }
  expect(updateExtraSets(workout, 0, entry, 100)).toBe(workout);
  for (const invalid of [{ weight: 0 }, { reps: 0 }, { reps: 2.5 }, { weight: Infinity }]) {
    expect(updateExtraSets(workout, 0, { ...entry, ...invalid })).toBe(workout);
  }
  const lowered = adjustRemainingLoads(fresh, { Squat: 10 });
  const added = updateExtraSets(lowered, 0, entry);
  expect(adjustRemainingLoads(added, { Squat: 0 }).sets).toHaveLength(2);
  expect(adjustRemainingLoads(updateExtraSets(added, 0, null), { Squat: 0 }).sets).toHaveLength(1);
});

test.each(['en', 'ca', 'nl'])('add an open circle, remove or complete it in %s', language => {
  const t = translations[language];
  const onExtraSet = vi.fn();
  const onToggleMeetSet = vi.fn();
  const props = { currentCycle: 1, totalWorkouts: 10, t, trainingModel: 'smart', onExtraSet, onToggleMeetSet };
  const view = render(<CurrentWorkout {...props} workout={workout} />);
  fireEvent.click(screen.getByRole('button', { name: 'Squat' }));
  fireEvent.click(screen.getByText(t.addWorkSet));
  fireEvent.change(screen.getByRole('textbox'), { target: { value: '120' } });
  fireEvent.change(screen.getByLabelText(t.reps), { target: { value: '4' } });
  fireEvent.click(screen.getByText(t.save));
  expect(onExtraSet).toHaveBeenCalledWith(0, entry);
  view.rerender(<CurrentWorkout {...props} workout={updated} />);
  expect(screen.getByText('1/2')).toBeVisible();
  expect(screen.getByRole('button', { name: t.completeWorkout })).toBeDisabled();
  fireEvent.click(screen.getByLabelText(t.removeExtraSet));
  expect(onExtraSet).toHaveBeenLastCalledWith(0, null);
  const circles = screen.getAllByTestId('workout-circle-reps');
  expect(circles).toHaveLength(2);
  fireEvent.click(circles[1].closest('button'));
  expect(onToggleMeetSet).toHaveBeenCalledWith(0, 1);
  const result = finishLast(updated);
  view.rerender(<CurrentWorkout {...props} workout={result} />);
  expect(screen.getByText('2/2')).toBeVisible();
  expect(screen.queryByLabelText(t.removeExtraSet)).toBeNull();
  expect(screen.getByRole('button', { name: t.completeWorkout })).toBeEnabled();
  view.rerender(<CurrentWorkout {...props} workout={result} isReadOnly />);
  expect(screen.queryByText(t.addWorkSet)).toBeNull();
  view.rerender(<ProgramCompletedSetSummary workout={result} t={t} />);
  expect(screen.getByText(/1×4×120/)).toHaveTextContent(t.extraSet);
});

test('lighter completed volume influences the next prescription without lowering a record', () => {
  const withExtra = updateExtraSets({ ...workout, smartLoadMaxes: { Squat: 100 } }, 0, { weight: 65, reps: 5 });
  const plan = workoutSnapshot => buildSmartLiftPrescription({ role: 'secondary',
    state: buildSmartLiftState({ lift: 'Squat', trainingMax: 100, history: [
      { cycle: 1, workoutNumber: 1, lift: 'Squat', workoutSnapshot },
    ] }),
  });
  expect(maxes(finishLast(withExtra)).oneRM).toBe(80);
  expect(withExtra.sets[1].pct).toBe(0.65);
  expect(plan(finishLast(withExtra)).sets[0].reps).toBe(5);
  expect(plan(withExtra).sets[0].reps).toBe(4);
});

test.each([
  ['failed', markOpenWorkoutSetFailed],
  ['skipped', set => ({ ...set, done: true, skipped: true })],
])('%s extras cannot inflate either record before or after reload', (flag, action) => {
  const result = finishLast(updated, action);
  const expected = { oneRM: 80, e1rm: 88 };
  expect(maxes(result)).toEqual(expected);
  const [restored] = mergeGeneratedWorkoutStructure(JSON.parse(JSON.stringify([result])), [workout], [], 1);
  expect(restored.lifts[0].sets[1]).toMatchObject({ weight: 120, [flag]: true });
  expect(maxes(restored)).toEqual(expected);
});

test('matching backoffs count as volume once and appear only once in the finished view', () => {
  const planned = { labelKey: 'backoff', weight: 65, reps: 5, done: true };
  const day = { ...workout, lifts: [{ ...block, sets: [...block.sets, planned] }] };
  const result = finishLast(updateExtraSets(day, 0, planned));
  const state = buildSmartLiftState({ lift: 'Squat', trainingMax: 100, history: [
    { workoutNumber: 1, cycle: 1, lift: 'Squat', workoutSnapshot: result },
  ] });
  expect(state.lastSuccessfulVolume.setCount).toBe(2);
  render(<CurrentWorkout workout={{ ...result, completed: true }} isReadOnly t={translations.en}
    currentCycle={1} totalWorkouts={10} trainingModel="smart" />);
  expect(screen.getAllByTestId('workout-circle-reps')).toHaveLength(3);
});

test('both controls are available before the first set and secondary work has its own active circle', () => {
  const t = translations.nl;
  const bench = { lift: 'Bench', warmups: [], sets: [block.sets[0], block.sets[0]] };
  const draft = { ...workout, lifts: [{ ...block, sets: [{ ...block.sets[0], done: false }] }, bench] };
  const props = { t, currentCycle: 1, totalWorkouts: 3, trainingModel: 'smart',
    onExtraWarmup: vi.fn(), onExtraSet: vi.fn(), onToggleMeetSet: vi.fn() };
  const view = render(<CurrentWorkout {...props} workout={draft} />);
  expect(screen.getByText(t.addWarmup)).toBeVisible();
  expect(screen.getAllByText(t.addWorkSet)[0]).toBeVisible();
  const next = updateExtraSets({ ...workout, lifts: [block, bench] }, 1, entry);
  view.rerender(<CurrentWorkout {...props} workout={next} />);
  const circles = screen.getAllByTestId('workout-circle-reps');
  expect(circles).toHaveLength(4);
  fireEvent.click(circles.at(-1).closest('button'));
  expect(props.onToggleMeetSet).toHaveBeenCalledWith(1, 2);
});

test('legacy draft entries return as open circles, leaving completed history intact', () => {
  const draft = { ...workout, lifts: [{ ...block, extraSets: [entry] }] };
  const [day] = mergeGeneratedWorkoutStructure([draft], [workout], [], 1);
  expect(day.lifts[0].sets[1]).toMatchObject({ ...entry, done: false });
  expect(day.lifts[0].extraSets).toBeUndefined();
  const completed = { ...draft, completed: true };
  expect(mergeGeneratedWorkoutStructure([completed], [workout], [], 1)[0]).toBe(completed);
});
