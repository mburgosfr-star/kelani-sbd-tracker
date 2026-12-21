import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import StatsScreen from './StatsScreen';
import { translations } from './translations';
import { filterStatsPeriod, liftVolumes } from './statsPeriod';

const set = { weight: 80, reps: 3, done: true };
const workoutSnapshot = { lift: 'Squat', sets: [set], lifts: [
  { lift: 'Squat', sets: [{ ...set, plannedReps: 5 }, { ...set, weight: 90 },
    ...['failed','skipped','isWarmup','warmup'].map(flag => ({ ...set, [flag]: true })),
    { ...set, done: false }] },
  { lift: 'Bench', sets: [set] },
] };
const history = ['Squat','Bench'].map(lift => ({ lift, cycle: 1, workoutNumber: 1, date: '20-12-2026', workoutSnapshot }));

test('volume counts actual work once per lift, excluding attempts and baselines', () => {
  const rows = [...history, { ...history[0], seedMax: true }, { ...history[1], manualMax: true },
    { ...history[0], workoutSnapshot: { ...workoutSnapshot, type: 'meet' } }];
  const result = liftVolumes(rows, 'kg');
  expect(result.Squat.map(p => p.volume)).toEqual([510]);
  expect(result.Bench.map(p => p.volume)).toEqual([240]);
  expect(result.Deadlift).toEqual([]);
  expect(liftVolumes(history, 'lb').Bench[0].volume).toBeCloseTo(529.11, 1);
});

test('period clamps month end and retains undated points only for all time', () => {
  const points = ['28-2-2024','29-2-2024','2024-03-31','2024-04-01',null].map(date => ({ date }));
  expect(filterStatsPeriod(points, 1, new Date(2024,2,31))).toEqual(points.slice(1,3));
  expect(filterStatsPeriod(points, 0)).toEqual(points);
});

test.each(['nl','ca','en'])('stats controls in %s switch to volume and preserve period', language => {
  const t = translations[language];
  const props = { history, bodyWeights: [], currentCycle: 1, currentIndex: 1, t };
  const view = render(<StatsScreen {...props} />);
  fireEvent.click(screen.getByText(t.statsVolume));
  const info = screen.getByRole('button', { name: t.statsHelp });
  expect(screen.queryByText(t.statsHelpVolume)).toBeNull();
  for (const action of ['close', 'escape', 'back']) {
    fireEvent.click(info);
    expect(screen.getByRole('dialog')).toHaveTextContent(t.statsHelpVolume);
    if (action === 'close') fireEvent.click(screen.getByRole('button', { name: t.close }));
    if (action === 'escape') fireEvent.keyDown(document, { key: 'Escape' });
    if (action === 'back') fireEvent(window, new Event('kelani-data-back', { cancelable: true }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(info).toHaveFocus();
  }
  expect(screen.getByText(t.squat+' (kg)')).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText(t.statsPeriod), { target: { value: '3' } });
  view.rerender(<StatsScreen {...props} activescreen="scores" />);
  expect(screen.getByLabelText(t.statsPeriod)).toHaveValue('3');
  fireEvent.click(info);
  expect(screen.getByText(t.statsHelpScores)).toBeInTheDocument();
});
