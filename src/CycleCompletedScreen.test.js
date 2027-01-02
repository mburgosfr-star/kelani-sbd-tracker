import { addLocalDays, localDateKey } from './workoutScheduleDates';
import App from './App';
import { createWorkoutSetup } from './workoutSetup';
import { generateWorkoutsForTrainingModel } from './smartTrainingEngine';
import React from 'react';
import { readProfile } from './workoutPersistence';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { vi } from 'vitest';
import CycleCompletedScreen from './CycleCompletedScreen';
import { translations } from './translations';

const theme = { red: '#ff5c45', primary: '#ff8a3d', yellow: '#ffd166', green: '#5f5', muted: '#aaa', border: '#555', text: '#fff' };

test.each(['en', 'nl', 'ca'])('cycle review in %s offers sharing without a separate next-cycle action', language => {
  const t = translations[language];
  const onShare = vi.fn();
  render(<CycleCompletedScreen history={[]} currentCycle={2} t={t} weightUnit="kg" theme={theme}
    header={<h2>{t.cycleCompleted}</h2>}
    onShare={onShare} />);
  expect(screen.getByRole('heading', { name: t.cycleCompleted })).toBeInTheDocument();
  expect(screen.queryByText(t.restDayCompletedSaved)).not.toBeInTheDocument();
  expect(screen.getAllByRole('button')).toHaveLength(1);
  fireEvent.click(screen.getByRole('button', { name: t.shareCycle }));
  expect(onShare).toHaveBeenCalledOnce();
  expect(screen.queryByRole('button', { name: t.startNewCycle })).not.toBeInTheDocument();
});

test.each(['en', 'nl', 'ca'])('cycle and meet sharing are separate actions in %s', language => {
  const t = translations[language];
  const cycle = vi.fn();
  const meet = vi.fn();
  render(<CycleCompletedScreen history={[]} currentCycle={2} t={t} weightUnit="kg" theme={theme}
    onShare={cycle} onShareMeet={meet} />);
  fireEvent.click(screen.getByRole('button', { name: t.shareMeetResults }));
  expect(meet).toHaveBeenCalledOnce();
  expect(cycle).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: t.shareCycle }));
  expect(cycle).toHaveBeenCalledOnce();
  expect(meet).toHaveBeenCalledOnce();
});

async function finishRestDay(last, weeklyTrainingDays) {
  localStorage.clear();
  localStorage.setItem('language', 'en');
  const prs = { Squat: 160, Bench: 100, Deadlift: 200 };
  const workoutSetup = createWorkoutSetup({ meetDayEnabled: false, weeklyTrainingDays });
  const plan = generateWorkoutsForTrainingModel('smart', {
    squat: prs.Squat, bench: prs.Bench, deadlift: prs.Deadlift,
    athleteLevel: 'intermediate', currentCycle: 1, history: [], workoutSetup,
  });
  const end = plan.findIndex(day => last ? day.smartIdealRoute?.endsCycle : day.type === 'rest');
  expect(end).toBeGreaterThan(0);
  const history = plan.slice(0, end).flatMap(workout => {
    const lifts = (workout.lifts || []).map(block => ({ ...block,
      sets: block.sets.map(set => ({ ...set, done: true })),
      warmups: (block.warmups || []).map(set => ({ ...set, done: true })),
    }));
    const entry = { cycle: 1, workoutNumber: workout.number, restDay: workout.type === 'rest',
      workoutSnapshot: { ...workout, lifts, completed: true, workoutEffort: 'good' } };
    return lifts.length ? lifts.map(block => ({ ...entry, lift: block.lift })) : [entry];
  });
  localStorage.setItem('kel-powerlifting-user-data-v1', JSON.stringify({
    version: 1, trainingModel: 'smart', currentCycle: 1, prs, oneRMs: prs,
    bodyWeights: [{ bodyWeight: 100 }], history, workoutSetup, showWhatsNewAfterUpdates: false,
  }));
  render(<App />);
  fireEvent.click(await screen.findByRole('button', { name: 'Workout' }, { timeout: 3000 }));
  const finish = screen.getByTestId('complete-rest-day-button');
  const before = readProfile(localStorage).history.length;
  act(() => { finish.click(); finish.click(); });
  const saved = readProfile(localStorage).history;
  expect(saved).toHaveLength(before + 1);
  expect(saved.at(-1)).toMatchObject({ restDay: true, workoutNumber: plan[end].number });
}

test('completed rest day shows the saved date and updates directly after correction', async () => {
  await finishRestDay(false);
  const date = () => screen.getByTestId('rest-completed-date').querySelector('time').dateTime;
  const today = localDateKey();
  expect(date()).toBe(today);
  const t = translations.en;
  fireEvent.click(screen.getByText(t.correctRestDay));
  fireEvent.click(screen.getByText(t.restYesterday));
  fireEvent.click(screen.getByText(t.save));
  await waitFor(() => expect(date()).toBe(addLocalDays(today, -1)));
  expect(screen.queryByTestId('complete-rest-day-button')).toBeNull();
});

test('finishing the last day without a meet opens the cycle review directly', async () => {
  await finishRestDay(true);
  expect(await screen.findByTestId('cycle-completed-screen')).toHaveTextContent('Cycle 1');
  expect(screen.getByRole('button', { name: translations.en.shareCycle })).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: translations.en.stats }));
  expect(screen.queryByTestId('cycle-completed-screen')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /view cycle/i })).not.toBeInTheDocument();
});

test('a double tap completes one rest day and still allows the next on the same date', async () => {
  await finishRestDay(false, 1);
  const first = readProfile(localStorage).history;
  fireEvent.click(screen.getByRole('button', { name: 'Workout' }));
  const next = await screen.findByTestId('complete-rest-day-button');
  expect(next).toBeEnabled();
  act(() => { next.click(); next.click(); });
  const saved = readProfile(localStorage).history;
  expect(saved).toHaveLength(first.length + 1);
  expect(saved.at(-2)).toEqual(first.at(-1));
  expect(saved.at(-1)).toMatchObject({
    restDay: true, workoutNumber: first.at(-1).workoutNumber + 1, date: first.at(-1).date,
  });
}, 15000);
