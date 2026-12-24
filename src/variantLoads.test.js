import { displayWeightToKg, kgToDisplayWeight } from './workoutUnits';
import { correctWorkout } from './workoutCorrection';
import { variantsByLift, variantRecord, variantLoad } from './variantLoads';
import { calculatePrsFromHistory } from './workoutHistoryStats';

const row = (plannedLift, exerciseId, sets, workoutNumber = 1) => ({
  cycle: 1, workoutNumber, lift: plannedLift, completionOnly: true,
  workoutSnapshot: { completed: true, type: 'training', lifts: [{ plannedLift, exerciseId, lift: exerciseId, sets }] },
});
const work = { weight: 120, reps: 5, done: true };

for (const [lift, ids] of Object.entries(variantsByLift)) {
  test.each(ids)('%s uses only its own successful sets and does not increase SBD records', id => {
    const first = row(lift, id, [work, ...['failed','skipped','warmup','isWarmup'].map(flag =>
      ({ ...work, weight: 200, [flag]: true }))]);
    const later = row(lift, id, [{ ...work, weight: 100 }], 2);
    const history = JSON.parse(JSON.stringify([later, first, first]));
    const record = variantRecord(history, lift, id);
    expect(record).toMatchObject({ bestEstimate: 140, bestWeight: 120, volume: 1100, last: { weight: 100 } });
    expect(variantRecord(history, lift, ids.find(other => other !== id))).toBeNull();
    expect(calculatePrsFromHistory([{ lift, seedMax: true, topWeight: 100 }, ...history])[lift]).toBe(100);
    expect(variantLoad(record, { pct: 0.8 }, 2.5)).toBe(112.5);
    expect(variantLoad(record, { pct: 0.8 }, 0.5)).toBe(112);
    expect(variantLoad(record, { pct: 0.8 }, 2.5, 112)).toBeNull();
    expect(variantLoad(record, { pct: 0.8, warmup: true }, 2.5)).toBeNull();
  });
}

test('no automatic load from an unfinished workout or the original prescription', () => {
  const entry = row('Squat', 'exerciseFrontSquat', [work]);
  entry.workoutSnapshot.completed = false;
  const record = variantRecord([entry], 'Squat', 'exerciseFrontSquat');
  expect(record).toBeNull();
  expect(variantLoad(record, { weight: 170, pct: 0.925 }, 0.5)).toBeNull();
});

test('correcting a variant changes its next load without changing the planned lift record', async () => {
  const entry = row('Deadlift', 'exerciseTrapDead', [work]);
  const original = entry.workoutSnapshot;
  original.number = 1;
  original.completedSummary = { results: [{ lift: 'Deadlift', trackStrength: false }] };
  const maxes = { Deadlift: 100 };
  const result = await correctWorkout({ history: [entry], key: '1:1', original,
    blocks: [{ ...original.lifts[0], sets: [{ ...work, weight: 90 }] }],
    notes: {}, prs: maxes, oneRMs: maxes });
  const corrected = variantRecord(result.history, 'Deadlift', 'exerciseTrapDead');
  expect(variantLoad(corrected, { pct: 0.8 }, 0.5)).toBe(84);
  expect(result.prs.Deadlift).toBe(100);
  expect(result.oneRMs.Deadlift).toBe(100);
});

test('corrected pound loads update variant volume once across mirrored history rows', async () => {
  const kg = value => displayWeightToKg(value, 'lb');
  const lbs = value => kgToDisplayWeight(value, 'lb');
  const sets = weights => weights.map(weight => ({ weight: kg(weight), reps: 5, done: true }));
  const entry = row('Deadlift', 'exerciseTrapDead', sets([135, 140, 145]));
  const original = entry.workoutSnapshot;
  original.number = 1;
  original.lifts.push({ lift: 'Bench', sets: [{ weight: 50, done: true, reps: 1 }] });
  original.completedSummary = { results: [{ lift: 'Deadlift', trackStrength: false }, { lift: 'Bench', trackStrength: true }] };
  const history = [entry, { ...entry, lift: 'Bench', completionOnly: false }];
  const record = rows => variantRecord(rows, 'Deadlift', 'exerciseTrapDead');
  expect(lbs(record(history).volume)).toBeCloseTo(2100);
  const maxes = { Deadlift: 60, Bench: 50 };
  const result = await correctWorkout({ history, key: '1:1', original,
    blocks: [{ ...original.lifts[0], sets: sets([135, 140, 150]) }, original.lifts[1]],
    notes: {}, prs: maxes, oneRMs: maxes });
  const corrected = record(JSON.parse(JSON.stringify(result.history)));
  expect(lbs(corrected.volume)).toBeCloseTo(2125);
  expect(lbs(corrected.bestWeight)).toBeCloseTo(150);
  expect(lbs(corrected.bestEstimate)).toBeCloseTo(175);
  expect(result.prs).toEqual({ Deadlift: 60, Bench: 50 });
  expect(result.oneRMs).toEqual({ Deadlift: 60, Bench: 50 });
});
