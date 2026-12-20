import { previewBenchBlock } from './benchProgramPreview';

const profile = eStrengthMax => ({ strengthRatioMaxes: { eStrengthMax } });
test.each([
  [2.99, 'beginner', 3, 2],
  [3, 'intermediate', 4, 3],
  [6, 'advanced', 5, 3],
  [9, 'elite', 5, 3],
  [12, 'superhuman', 6, 3],
])('bench block follows the existing strength level at %s', (ratio, level, count, squats) => {
  const athlete = profile(ratio);
  const plan = previewBenchBlock(athlete);
  expect(plan.level).toBe(level);
  expect(plan.exposures.map(x => x.sessionsPerBlock)).toEqual([squats, count, 2]);
  expect(plan.sessions).toHaveLength(count);
  for (const { lift } of plan.exposures) {
    expect(plan.sessions.flatMap(x => x.lifts).filter(x => x.lift === lift && x.role === 'primary')).toHaveLength(1);
  }
  for (let days = 1; days <= 7; days++) {
    const next = previewBenchBlock({ ...athlete, experience: 'new', goal: 'competition' },
      { weeklyTrainingDays: days, completedSessions: count });
    expect(next).toMatchObject({ level, block: 2, nextSession: 1 });
    expect(next.sessions.map(s => s.lifts)).toEqual(plan.sessions.map(s => s.lifts));
    for (const { dayOffset } of next.sessions) {
      expect(next.sessions.filter(s => s.dayOffset >= dayOffset && s.dayOffset < dayOffset + 7).length).toBeLessThanOrEqual(days);
    }
  }
  expect(previewBenchBlock(athlete, { completedSessions: count - 1 })).toMatchObject({ block: 1, nextSession: count });
});
test('shows both existing bench constraints instead of overriding them', () => {
  expect(previewBenchBlock(profile(2)).exposures[1]).toEqual({
    lift: 'Bench', sessionsPerBlock: 3, weeklyLimit: 2, weeklyTarget: 2,
  });
});
test('invalid input cannot silently skip sessions', () => {
  expect(() => previewBenchBlock(profile(5), { completedSessions: -1 })).toThrow(RangeError);
  expect(() => previewBenchBlock(profile(5), { weeklyTrainingDays: 0 })).toThrow(RangeError);
});
