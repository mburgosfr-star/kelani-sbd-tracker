import { generateWorkoutsForTrainingModel } from './smartTrainingEngine';
import { previewBlockDays } from './smartIdealRoute';
import { progressiveSessions, resolveProgression } from './progressiveSbd';
import { normalizeWorkoutSetup, createWorkoutSetup, applyWorkoutPreset } from './workoutSetup';
import { readProfile, saveProfile } from './workoutPersistence';

const generate = (level, progression, options = {}) => generateWorkoutsForTrainingModel('smart', {
  programProfile: 'kelaniSbd', athleteLevel: level, currentCycle: 8, currentIndex: 0,
  history: [], idealRouteEnabled: true, squat: 150, bench: 100, deadlift: 180,
  accessoryMode: 'off', preparationMode: 'off', workoutSetup: { progression, meetDayEnabled: false },
  ...options,
});
const liftNames = ['Squat', 'Bench', 'Deadlift'];
test.each([
  ['beginner', 2, 3, 2], ['intermediate', 3, 4, 2], ['advanced', 3, 5, 2],
  ['elite', 4, 5, 3], ['superhuman', 5, 6, 4],
])('four blocks and priorities for %s', (level, s, b, d) => {
  for (const priority of ['none', ...liftNames]) {
    const delta = Number(priority === 'Squat') - Number(priority === 'Deadlift');
    const days = generate(level, priority);
    const length = level === 'superhuman' ? 8 : 7;
    expect(previewBlockDays({ athleteLevel: level, progression: priority })).toBe(length);
    expect(days).toHaveLength(length * 4);
    expect(days.at(-1).smartIdealRoute.endsCycle).toBe(true);
    for (let i = 0; i < 4; i++) {
      const block = days.slice(i * length, (i + 1) * length);
      const lifts = block.flatMap(w => w.lifts || []);
      expect(liftNames.map(name => lifts.filter(x => x.lift === name).length)).toEqual([s + delta, b, d - delta]);
      if (level === 'superhuman') expect(block.map(w => w.type[0]).join('')).toBe('tttrtttr');
      for (const lift of lifts) {
        expect(lift.warmups.every(x => x.weight < lift.sets[0].weight && x.weight % 10 === 0)).toBe(true);
      }
      const fours = lifts.filter(l => l.lift === 'Deadlift' && l.sets[0].reps === 4);
      expect(fours).toHaveLength(level !== 'beginner' && d - delta >= 2 ? 1 : 0);
      for (const item of fours) expect(item.sets.map(set => set.reps)).toEqual([4, 4, 4]);
      for (const item of lifts.filter(l => l.lift === 'Bench' && l.smartPrescription.progressionStage == null)) {
        const volume = item.sets[0].reps === 5;
        const top = (volume ? [80, 82.5, 85, 82.5] : [77.5, 80, 82.5, 80])[i];
        const count = volume ? (priority === 'Bench' ? 3 : 2) : 1;
        expect(item.sets.map(set => set.weight)).toEqual([top, ...Array(count).fill(top - 5)]);
      }
      const main = lifts.filter(l => l.smartPrescription.progressionStage != null);
      expect(main).toHaveLength(3);
      expect(main.find(l => l.lift === 'Bench').sets[0].weight).toBe([86, 92.5, 97.5, 92.5][i]);
      expect(main.find(l => l.lift === 'Deadlift').sets).toHaveLength(priority === 'Bench' ? 2 : 3);
    }
    expect(progressiveSessions(level, priority)).toHaveLength(b);
  }
});

test('open session locks the plan until the next block', () => {
  const prior = generate('intermediate', 'off')[0];
  prior.exerciseNotes = { Bench: 'note' };
  const changed = generate('intermediate', 'Bench', { inProgressWorkout: prior });
  expect(changed[0].exerciseNotes).toEqual(prior.exerciseNotes);
  expect(resolveProgression('Bench', 2, [prior])).toBe('off');
  expect(resolveProgression('Bench', 8, [prior])).toBe('Bench');
});

test('selection survives a checkpoint, normalization and exercise presets', () => {
  const storage = window.localStorage;
  const workoutSetup = createWorkoutSetup({ progression: 'Deadlift' });
  saveProfile(storage, { workoutSetup, history: [], inProgress: { workouts: [] } });
  const setup = normalizeWorkoutSetup(readProfile(storage).workoutSetup);
  expect(applyWorkoutPreset(setup, 'standard').progression).toBe('Deadlift');
  expect(normalizeWorkoutSetup({ progression: 'invalid' }).progression).toBeUndefined();
});

test.each(['failed', 'skipped', 'good', 'hard'])('advances each lift separately after %s', outcome => {
  const prior = generate('intermediate', 'none');
  const history = prior.slice(0, 7).map(w => {
    const snapshot = { ...w, completed: true, workoutEffort: outcome === 'hard' && w.number === 1 ? 'hard' : 'good',
      lifts: w.lifts.map(l => ({ ...l, sets: l.sets.map((set, i) => ({ ...set, done: true,
        ...(w.number === 1 && l.lift === 'Squat' && i === 1 && ['failed', 'skipped'].includes(outcome) && { [outcome]: true }),
      })) })) };
    return { cycle: 8, workoutNumber: w.number, workoutSnapshot: snapshot, restDay: w.type === 'rest' };
  });
  const result = generate('intermediate', 'Bench', { currentIndex: 7, history, squat: 160 });
  expect(result[7].smartIdealRoute.progression).toBe('Bench');
  expect(result[7].lifts[0].sets[0].weight).toBe(outcome === 'good' ? 139 : 129);
  expect(result[10].lifts.find(l => l.lift === 'Squat').sets[0].weight).toBe(outcome === 'good' ? 120 : 116.5);
  expect(result[12].lifts.find(l => l.lift === 'Squat').sets[0].weight).toBe(outcome === 'good' ? 124 : 120);
  expect(result[8].lifts[0].sets[0].weight).toBe(166.5);
});

test('keeps the existing taper and meets, and respects a reduced weekly limit', () => {
  const days = generate('superhuman', 'none', { workoutSetup: { meetDayEnabled: true, progression: 'none', weeklyTrainingDays: 3 } });
  const duration = previewBlockDays({ athleteLevel: 'superhuman', progression: 'none', weeklyTrainingDays: 3 });
  expect(duration).toBeGreaterThan(8);
  expect(duration).toBe(days.findIndex(day => day.smartIdealRoute?.workoutNumber === 8));
  expect(days.filter(x => x.type === 'meet')).toHaveLength(1);
  expect(days.some(x => x.smartIdealRoute?.stage === 'taper')).toBe(true);
  for (let i = 0; i < days.length; i++) {
    expect(days.slice(i, i + 7).filter(x => x.type !== 'rest').length).toBeLessThanOrEqual(3);
  }
});

test('Superhuman resumes after each rest without skipping sessions or restarting the cycle', () => {
  const history = [];
  for (let i = 0; i < 32; i++) {
    const w = generate('superhuman', 'none', { currentIndex: i, history })[i];
    expect(w.type).toBe(i % 4 === 3 ? 'rest' : 'training');
    const workoutSnapshot = { ...w, completed: true, workoutEffort: 'easy',
      lifts: w.lifts.map(l => ({ ...l, sets: l.sets.map(set => ({ ...set, done: true })) })) };
    if (i === 31) expect(w.smartIdealRoute.endsCycle).toBe(true);
    history.push({ cycle: 8, workoutNumber: i + 1, workoutSnapshot, restDay: w.type === 'rest' });
  }
});

test('changing programs during the closing period waits for a new cycle', () => {
  const prior = { smartIdealRoute: { workoutNumber: 21 } };
  expect(resolveProgression('Squat', 22, [prior])).toBe('off');
  expect(resolveProgression('Squat', 27, [prior])).toBe('off');
  expect(resolveProgression('Squat', 1, [])).toBe('Squat');
});

test('rounding never turns a double into two reps at the estimated max', () => {
  const days = generate('intermediate', 'none', { bench: 30, weightRounding: { training: 2.5, meet: 2.5 } });
  expect(days[17].lifts[0].sets[0]).toMatchObject({ weight: 27.5, reps: 2 });
});

test('a level increase keeps the current block and applies to the next block', () => {
  const snapshot = generate('beginner', 'none')[0];
  const history = [{ cycle: 8, workoutNumber: 1, workoutSnapshot: { ...snapshot, completed: true, workoutEffort: 'good' } }];
  const days = generate('intermediate', 'none', { history, currentIndex: 1 });
  expect(days[1].type).toBe('rest');
  expect(days[2].smartIdealRoute.athleteLevel).toBe('beginner');
  expect(days[8].smartIdealRoute.athleteLevel).toBe('intermediate');
  expect(days[8].type).toBe('training');
});

test('a synced progressive workout at the start of block two determines the next session', () => {
  const options = { trainingFocus: 'practical' };
  const history = [];
  function finish(day) {
    const snapshot = { ...day, completed: true, lifts: day.lifts.map(lift => ({
      ...lift, sets: lift.sets.map(set => ({ ...set, done: true })),
    })) };
    history.push({ cycle: 8, workoutNumber: day.number, workoutSnapshot: snapshot, restDay: day.type === 'rest' });
  }
  generate('intermediate', 'off', options).slice(0, 7).forEach(finish);
  const first = generate('intermediate', 'none', { ...options, currentIndex: 7, history })[7];
  expect(first.smartIdealRoute.progression).toBe('none');
  finish(first);
  const next = generate('intermediate', 'none', { ...options, currentIndex: 8, history: JSON.parse(JSON.stringify(history)) })[8];
  expect(next.smartIdealRoute.progression).toBe('none');
  expect(next.lifts.map(lift => lift.lift)).toEqual(['Deadlift', 'Bench']);
});
