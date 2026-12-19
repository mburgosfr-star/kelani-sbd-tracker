import { fireEvent, render, screen } from '@testing-library/react';
import { CurrentWorkout } from './App';
import { translations } from './translations';
import { changeExtraWarmup, extraWarmupWeights } from './extraWarmups';
import { getWorkoutAdjustmentDirections } from './completionState';
import { restartWorkout } from './workoutSetActions';
import { mergeGeneratedWorkoutStructure } from './workoutStateMerge';
import { applyWorkoutWeightLimits } from './weightLimits';
import { adjustRemainingLoads } from './smartReturnTraining';

const workout = { type: 'training', number: 1, lifts: [{ lift: 'Squat',
  sets: [{ labelKey: 'topSet', weight: 80, originalWeight: 80, reps: 3 }],
  warmups: [{ weight: 20, reps: 5, done: false }] }] };
const entry = { weight: 30, reps: 4 };
const added = changeExtraWarmup(workout, 0, entry);

test('manual warm-ups survive a reload and never replace planned circles', () => {
  const [restored] = mergeGeneratedWorkoutStructure(JSON.parse(JSON.stringify([added])), [workout], [], 1);
  expect(restored.lifts[0].warmups).toEqual(added.warmups);
  expect(added.warmups).toHaveLength(2);
  expect(added.sets).toBe(workout.lifts[0].sets);
  expect(changeExtraWarmup(added, 0, null).warmups).toEqual(workout.lifts[0].warmups);
  expect(changeExtraWarmup(workout, 0, null)).toBe(workout);
  expect(restartWorkout(added).warmups).toHaveLength(1);
});

test('recorded extra warm-ups cannot be removed and do not signal effort', () => {
  const logged = structuredClone(added);
  Object.assign(logged.warmups[1], { done: true, plannedReps: 6 });
  expect(changeExtraWarmup(logged, 0, null)).toBe(logged);
  expect(getWorkoutAdjustmentDirections(logged)).toEqual({ lowered: false, raised: false });
  logged.sets[0].done = true;
  expect(changeExtraWarmup(logged, 0, entry)).toBe(logged);
});

test('weight choices respect the bar, equipment and first work set', () => {
  expect(extraWarmupWeights(workout.lifts[0], 35)).toEqual([20, 30]);
  for (const weight of [0, 10, 25, 80, 90]) expect(changeExtraWarmup(workout, 0, { weight, reps: 1 })).toBe(workout);
  expect(changeExtraWarmup(workout, 0, entry, 25)).toBe(workout);
  expect(changeExtraWarmup(workout, 0, { ...entry, reps: 0 })).toBe(workout);
  for (const field of [{ completed: true }, { type: 'meet' }]) {
    const locked = { ...workout, ...field };
    expect(changeExtraWarmup(locked, 0, entry)).toBe(locked);
  }
});

test('recalculation keeps valid manual repeats exactly once', () => {
  const limit = w => applyWorkoutWeightLimits(w, { Squat: 60 });
  const limited = limit(limit(added));
  expect(limited.warmups.filter(w => w.extraWarmup)).toEqual([added.warmups[1]]);
  expect(limit(changeExtraWarmup(workout, 0, { ...entry, weight: 70 })).warmups.some(w => w.extraWarmup)).toBe(false);
  const reduced = adjustRemainingLoads(added, { Squat: 10 });
  expect(reduced.sets[0].weight).toBeLessThan(80);
  expect(reduced.warmups.find(set => set.extraWarmup)).toMatchObject(entry);
  for (const block of [limited, reduced]) {
    const weights = block.warmups.map(set => set.weight);
    expect(weights).toEqual([...weights].sort((a, b) => a - b));
  }
});

test.each(['nl','ca','en'])('add, count and remove on the current Smart card in %s', language => {
  const t = translations[language];
  const onExtraWarmup = vi.fn();
  const props = { t, currentCycle: 1, totalWorkouts: 10, trainingModel: 'smart', onExtraWarmup };
  const view = render(<CurrentWorkout {...props} workout={workout} />);
  fireEvent.click(screen.getByText(t.addWarmup));
  fireEvent.change(screen.getByRole('combobox'), { target: { value: '30' } });
  fireEvent.change(screen.getByLabelText(t.reps), { target: { value: '4' } });
  fireEvent.click(screen.getByText(t.save));
  expect(onExtraWarmup).toHaveBeenCalledWith(0, entry);
  view.rerender(<CurrentWorkout {...props} workout={added} />);
  expect(screen.getByText('0/3')).toBeVisible();
  fireEvent.click(screen.getByLabelText(t.removeWarmup));
  expect(onExtraWarmup).toHaveBeenLastCalledWith(0, null);
  view.rerender(<CurrentWorkout {...props} workout={added} isReadOnly />);
  expect(screen.queryByText(t.addWarmup)).toBeNull();
});

test('insert before heavier warm-ups and undo by addition order, even after reload', () => {
  const block = { lift: 'Deadlift', sets: [{ weight: 170, reps: 1 }],
    warmups: [20, 70, 120, 150].map(weight => ({ weight, reps: weight === 120 ? 3 : 1 })) };
  const initial = { ...workout, lifts: [block] };
  const add = (day, weight) => changeExtraWarmup(day, 0, { weight, reps: 1 });
  const first = add(initial, 140);
  expect(first.warmups.map(set => set.weight)).toEqual([20, 70, 120, 140, 150]);
  const second = add(first, 100);
  const [restored] = mergeGeneratedWorkoutStructure(JSON.parse(JSON.stringify([second])), [initial], [], 1);
  expect(changeExtraWarmup(restored, 0, null).warmups).toEqual(first.warmups);
  expect(changeExtraWarmup(first, 0, null).warmups).toEqual(block.warmups);
  block.warmups[0].done = block.warmups[1].done = true;
  expect(add(initial, 50).warmups.map(set => set.weight)).toEqual([20, 70, 50, 120, 150]);
  expect(add(initial, 120).warmups[3].extraWarmup).toBe(true);
});

test('restore previously appended warm-ups without rewriting completed history', () => {
  const block = { lift: 'Deadlift', sets: [{ weight: 170, reps: 1 }],
    warmups: [{ weight: 120, done: true }, { weight: 150 }, { weight: 140, extraWarmup: true }] };
  const saved = { ...workout, lifts: [block] };
  const [restored] = mergeGeneratedWorkoutStructure([saved], [saved], [], 1);
  expect(restored.warmups.map(set => set.weight)).toEqual([120, 140, 150]);
  expect(restored.warmups[0]).toBe(block.warmups[0]);
  const completed = { ...saved, completed: true };
  expect(mergeGeneratedWorkoutStructure([completed], [saved], [], 1)[0]).toBe(completed);
});
