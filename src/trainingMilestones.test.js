import React from 'react';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { medalTargets, trainingMilestones } from './trainingMilestones';
import { buildAchievementCard } from './achievementShare';
import StatsScreen from './StatsScreen';
import { translations } from './translations';

const row = (workoutNumber, date, extra = {}) => ({
  cycle: 1, workoutNumber, date, lift: 'Squat',
  workoutSnapshot: { type: 'training', completed: true, lift: 'Squat', sets: [{ weight: 80, reps: 3, done: true }] },
  ...extra,
});
const history = [row(1,'28-12-2025'), row(1,'28-12-2025',{ lift:'Bench' }), row(2,'2025-12-29'),
  row(3,'1-1-2026'), row(1,'05-01-2026',{ cycle:2 })];

test('one session per slot across cycles, Monday boundary and full missed week', () => {
  expect(trainingMilestones(history,new Date(2026,0,18))).toEqual({count:4,longest:3,current:3});
  expect(trainingMilestones(history,new Date(2026,0,19))).toEqual({count:4,longest:3,current:0});
  expect(trainingMilestones([...history,row(4,'19-1-2026')],new Date(2026,0,19))).toEqual({count:5,longest:3,current:1});
  expect(medalTargets(false,100).at(-1)).toBe(200);
  expect(medalTargets(true,52).at(-1)).toBe(78);
});

test('two workouts on the same day add one week, even with multiple lift records', () => {
  const date = '2026-03-07';
  const sessions = [row(1, date), row(1, date, { lift: 'Bench' }), row(2, date)];
  expect(trainingMilestones(sessions, new Date(2026, 2, 7))).toEqual({ count: 2, current: 1, longest: 1 });
});

test('excluded days and duplicate lifts never unlock a medal', () => {
  const snapshot = row(1).workoutSnapshot;
  const rows = [{seedMax:true},{manualMax:true},{restDay:true}, ...[{type:'rest'},{type:'meet'},{completed:false},
    {sets:[{done:true,skipped:true},{done:true,warmup:true},{done:false}]}].map(props =>
    ({workoutSnapshot:{ ...snapshot,...props }}))].map((props,i)=>row(i+1,'1-1-2026',props));
  expect(trainingMilestones([...rows,row(8,'2026-02-01')],new Date(2026,0,1))).toEqual({count:0,current:0,longest:0});
  expect(trainingMilestones([row(1,null), row(2,'2026-01-01',{workoutSnapshot:null,topWeight:50})],new Date(2026,0,1)))
    .toEqual({count:2,current:1,longest:1});
});

test.each(['nl','en','ca'])('achievements and sharing in %s', language => {
  const t = translations[language];
  const props = { history, bodyWeights: [], currentCycle: 2, currentIndex: 1, t, onChangeTab: vi.fn(), onShareAchievements: vi.fn() };
  const view = render(<StatsScreen {...props}/>);
  fireEvent.click(screen.getByRole('button',{name:t.trainingAchievements}));
  expect(props.onChangeTab).toHaveBeenCalledWith('achievements');
  view.rerender(<StatsScreen {...props} activescreen="achievements"/>);
  const bars = screen.getAllByRole('progressbar');
  expect(bars.map(bar => bar.max)).toEqual([10,4]);
  expect(screen.getAllByRole('img', { name: new RegExp(t.nextMedal + '$') })).toHaveLength(2);
  expect(screen.getByRole('img', { name: '25 · ' + t.medalLocked })).toBeVisible();
  expect(bars[0].value).toBe(4);
  expect(screen.getByRole('table')).toHaveTextContent(t.squat);
  const openLift = lift => fireEvent.click(screen.getByRole('button', { name: lift + ' · ' + t.guideRepBests }));
  openLift(t.squat);
  const panel = within(screen.getByRole('dialog'));
  expect(panel.getByRole('button', { name: t.squat, pressed: true })).toBeVisible();
  expect(panel.getByText('3 × 80 kg').parentElement).toHaveTextContent(t.cycle + ' 2');
  fireEvent.click(panel.getByRole('button', { name: t.bench }));
  expect(panel.getByText(t.guideNoSets)).toBeVisible();
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(screen.getByRole('button', { name: t.squat + ' · ' + t.guideRepBests })).toHaveFocus();
  openLift(t.deadlift);
  expect(screen.getByRole('button', { name: t.deadlift, pressed: true })).toBeVisible();
  fireEvent(window, new Event('kelani-data-back', { cancelable: true }));
  expect(screen.queryByRole('dialog')).toBeNull();
  openLift(t.bench);
  fireEvent.click(screen.getByRole('button', { name: t.close }));
  fireEvent.click(screen.getByRole('button', { name: t.trainingAchievements, expanded: false }));
  expect(screen.getByRole('dialog')).toHaveTextContent(t.medalExplanation);
  fireEvent.click(screen.getByRole('button', { name: t.close }));
  fireEvent.click(screen.getByRole('button', { name: t.shareConsistency }));
  const stats = props.onShareAchievements.mock.calls[0][0];
  const card = buildAchievementCard({kind:'consistency',stats:{...stats,notes:'private'},history,t});
  expect(card.context).toEqual([]);
  expect(card.rows.map(r=>r.value)).toEqual(['4',String(stats.current),'3']);
  expect(JSON.stringify(card)).not.toMatch(/private|2025|80 kg/);
});

test('correcting a Monday session to Sunday fills a missed week in statistics, medals and sharing', async () => {
  const { correctWorkout, correctRestDay } = await import('./workoutCorrection');
  const t = translations.en;
  const monday = '2025-03-31';
  const sunday = '2025-03-30';
  const rest = { type: 'rest', number: 2, completed: true, completedAt: monday };
  const rows = [row(1, '2025-03-23'), row(2, monday, { restDay: true, workoutSnapshot: rest }),
    row(3, monday), row(3, monday, { lift: 'Bench' }), row(4, monday)];
  const props = { bodyWeights: [], currentCycle: 1, currentIndex: 4, t,
    activescreen: 'achievements', onShareAchievements: vi.fn() };
  const medal = [t.viewMedal, t.trainingWeeks, 3].join(' · ');
  const inspect = expected => {
    fireEvent.click(screen.getByRole('button', { name: t.shareConsistency }));
    expect(props.onShareAchievements).toHaveBeenLastCalledWith({ count: 3, current: expected, longest: expected });
    expect(screen.getAllByRole('progressbar').map(bar => bar.value)).toEqual([3, expected]);
  };
  vi.setSystemTime(new Date(2025, 2, 31, 14));
  try {
    const view = render(<StatsScreen {...props} history={rows} />);
    inspect(1);
    const params = { prs: {}, oneRMs: {}, dateKey: sunday };
    const rested = await correctRestDay({ ...params, history: rows, key: '1:2', original: rest });
    view.rerender(<StatsScreen {...props} history={rested.history} />);
    inspect(1);
    expect(screen.queryByRole('button', { name: medal })).toBeNull();
    const move = (history, dateKey) => {
      const original = history.find(item => item.workoutNumber === 3).workoutSnapshot;
      return correctWorkout({ ...params, history, original, key: '1:3', blocks: [original], notes: {}, dateKey });
    };
    const corrected = await move(rested.history, sunday);
    view.rerender(<StatsScreen {...props} history={corrected.history} />);
    inspect(3);
    expect(screen.getByRole('button', { name: medal })).toBeVisible();
    const reverted = await move(corrected.history, monday);
    view.rerender(<StatsScreen {...props} history={reverted.history} />);
    inspect(1);
    expect(screen.queryByRole('button', { name: medal })).toBeNull();
  } finally { vi.useRealTimers(); }
});

test.each(['nl','en','ca'])('records and share cards agree across unit switches (%s)', language => {
  const previous = localStorage.getItem('language');
  localStorage.setItem('language', language);
  try {
    const t = translations[language];
    const best1RMs = { Squat: 120, Bench: 90, Deadlift: 160 };
    const bestE1RMs = { Squat: 125.554, Bench: 95.25, Deadlift: 169 };
    const dashboard = {
      lifts: Object.fromEntries(Object.keys(best1RMs).map(lift =>
        [lift, { oneRM: best1RMs[lift], e1RM: bestE1RMs[lift] }])),
      total: { oneRM: 370, e1RM: 389.804 },
    };
    const stats = weightUnit => <StatsScreen {...{ history, best1RMs, bestE1RMs, t, weightUnit }}
      bodyWeights={[]} currentCycle={2} currentIndex={1} activescreen="achievements" />;
    const view = render(stats('kg'));
    for (const weightUnit of ['kg', 'lb', 'kg']) {
      view.rerender(stats(weightUnit));
      const local = n => language === 'en' ? n : n.replace('.', ',');
      const numbers = (weightUnit === 'kg'
        ? ['120','125.55','90','95.25','160','169','370','389.8']
        : ['264.55','276.8','198.42','209.99','352.74','372.58','815.71','859.37']).map(local);
      const expected = numbers.map(n => n + ' ' + weightUnit);
      const cells = within(screen.getByRole('table')).getAllByRole('cell');
      expect(cells.map(cell => cell.textContent)).toEqual(expected);
      const card = buildAchievementCard({ t, weightUnit, dashboard });
      expect(card.dashboardSummary.tiles.flatMap(tile => tile.values)).toEqual(expected);
      const table = buildAchievementCard({ t, weightUnit, kind: 'repTable',
        repTable: { rows: [{ reps: 1, ...best1RMs, Total: 370 }] } });
      expect(table.rows[0].values).toEqual(numbers.filter((_, i) => i % 2 === 0));
      const pr = buildAchievementCard({ t, weightUnit, kind: 'repRecord',
        repRecord: { lift: 'Squat', weight: 120, benchmark: 117.5, reps: 3 } });
      expect(pr.rows[0].value).toBe('3 × ' + expected[0]);
      expect(pr.rows[0].gain).toBe('+' + local(weightUnit === 'kg' ? '2.5' : '5.51') + ' ' + weightUnit);
    }
  } finally {
    if (previous == null) localStorage.removeItem('language');
    else localStorage.setItem('language', previous);
  }
});
