import { readProfile } from './workoutPersistence';
import React from 'react';
import { render, fireEvent, screen, waitFor } from '@testing-library/react';
import App, { buildBackupPayload, validateImportedBackup } from './App';

const key = 'kel-powerlifting-user-data-v1';

test('legacy default remains enabled; disabling in Settings survives backup and reload', async () => {
  localStorage.clear(); localStorage.setItem('language', 'en');
  localStorage.setItem(key, JSON.stringify({ version: 1, trainingModel: 'smart', currentCycle: 1,
    showWhatsNewAfterUpdates: false, prs: { Squat: 160, Bench: 100, Deadlift: 200 }, history: [] }));
  const view = render(<App />);
  fireEvent.click(await screen.findByRole('button', { name: 'Settings' }, { timeout: 5000 }));
  fireEvent.click(screen.getByRole('button', { name: 'Workout setup' }));
  const checkbox = screen.getByRole('checkbox', { name: 'Include meet day and taper week' });
  expect(checkbox).toBeChecked();
  fireEvent.click(checkbox);
  fireEvent.click(screen.getByRole('button', { name: 'Close' }));
  await waitFor(() => expect(readProfile(localStorage).workoutSetup.meetDayEnabled).toBe(false));
  const saved = readProfile(localStorage);
  expect(saved.inProgress.workouts.some(workout => workout.type === 'meet')).toBe(false);
  expect(saved.inProgress.workouts.some(workout => workout.smartIdealRoute?.endsCycle)).toBe(true);
  const backup = buildBackupPayload(saved);
  expect(validateImportedBackup(backup)).toBe(true);
  const invalid = structuredClone(backup); invalid.data.workoutSetup.meetDayEnabled = 'false';
  expect(validateImportedBackup(invalid)).toBe(false);
  view.unmount(); render(<App />);
  fireEvent.click(await screen.findByRole('button', { name: 'Dashboard' }, { timeout: 5000 }));
  expect(screen.queryByTestId('dashboard-expected-meet-date')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
  fireEvent.click(screen.getByRole('button', { name: 'Workout setup' }));
  expect(screen.getByRole('checkbox', { name: 'Include meet day and taper week' })).not.toBeChecked();
}, 20000);

test.each([false, true])('onboarding saves the meet and taper choice (%s)', async enabled => {
  localStorage.clear(); localStorage.setItem('language', 'en');
  render(<App />);
  fireEvent.click(await screen.findByText('Get started', {}, { timeout: 5000 }));
  fireEvent.click(screen.getByRole('button', { name: 'Skip' }));
  fireEvent.change(screen.getByLabelText('Body weight'), { target: { value: '80' } });
  for (const [lift, weight] of [['Squat', '100'], ['Bench', '75'], ['Deadlift', '125']]) {
    fireEvent.change(screen.getByRole('spinbutton', { name: `${lift} Weight` }), { target: { value: weight } });
  }
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  expect(screen.getByRole('combobox', { name: 'Training approach' })).toHaveAccessibleDescription('Focus on maximum strength.');
  fireEvent.change(screen.getByRole('combobox', { name: 'Training approach' }), { target: { value: 'powerbuilding' } });
  expect(screen.getByText('Combine strength training with extra volume for muscle growth.')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Progressive SBD Route' }));
  expect(screen.queryByRole('combobox', { name: 'Training approach' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Balanced SBD Route' }));
  expect(screen.getByRole('combobox', { name: 'Training approach' })).toHaveValue('powerbuilding');
  const checkbox = screen.getByRole('checkbox', { name: 'Include meet day and taper week' });
  expect(checkbox).not.toBeChecked();
  if (enabled) fireEvent.click(checkbox);
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  expect(screen.getByText('Powerbuilding')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Start training' }));
  await waitFor(() => expect(readProfile(localStorage)?.workoutSetup.meetDayEnabled).toBe(enabled));
  expect(readProfile(localStorage).inProgress.workouts.some(workout => workout.type === 'meet')).toBe(enabled);
  expect(readProfile(localStorage).workoutSetup.trainingApproach).toBe('powerbuilding');
}, 20000);


test('Settings changes approach and retains it in backups and reload', async () => {
  localStorage.clear(); localStorage.setItem('language', 'en');
  localStorage.setItem(key, JSON.stringify({ version: 1, trainingModel: 'smart', currentCycle: 1,
    showWhatsNewAfterUpdates: false, prs: { Squat: 160, Bench: 100, Deadlift: 200 }, history: [] }));
  const view = render(<App />);
  fireEvent.click(await screen.findByRole('button', { name: 'Settings' }, { timeout: 5000 }));
  fireEvent.click(screen.getByRole('button', { name: 'Training route', description: 'Balanced SBD Route' }));
  expect(screen.getByRole('combobox', { name: 'Training approach' })).toHaveAccessibleDescription('Focus on maximum strength.');
  fireEvent.change(screen.getByRole('combobox', { name: 'Training approach' }), { target: { value: 'powerbuilding' } });
  expect(screen.getByText('Combine strength training with extra volume for muscle growth.')).toBeVisible();
  await waitFor(() => expect(readProfile(localStorage).workoutSetup.trainingApproach).toBe('powerbuilding'));
  const saved = readProfile(localStorage);
  expect(validateImportedBackup(buildBackupPayload(saved))).toBe(true);
  const invalid = buildBackupPayload(saved); invalid.data.workoutSetup.trainingApproach = 'unknown';
  expect(validateImportedBackup(invalid)).toBe(false);
  view.unmount(); render(<App />);
  fireEvent.click(await screen.findByRole('button', { name: 'Settings' }, { timeout: 5000 }));
  const adjustRoute = screen.getByRole('button', { name: 'Training route', description: 'Balanced SBD Route · Powerbuilding' });
  expect(adjustRoute).toHaveTextContent(/Training route/);
  fireEvent.click(adjustRoute);
  expect(screen.getByRole('combobox', { name: 'Training approach' })).toHaveValue('powerbuilding');
}, 20000);

test('Dashboard can open during an exercise save without replacing the history checkpoint', async () => {
  localStorage.clear();
  localStorage.setItem('language', 'en');
  localStorage.setItem(key, JSON.stringify({ version: 1, trainingModel: 'smart', currentCycle: 1,
    showWhatsNewAfterUpdates: false, prs: { Squat: 160, Bench: 100, Deadlift: 200 }, history: [] }));
  render(<App />);
  fireEvent.click(await screen.findByRole('button', { name: 'Settings' }, { timeout: 5000 }));
  fireEvent.click(screen.getByRole('button', { name: 'Workout setup' }));
  const checkpoint = localStorage.getItem(key);
  fireEvent.change(screen.getByRole('combobox', { name: /Presets/ }), { target: { value: 'core' } });
  fireEvent.click(screen.getByRole('button', { name: 'Close' }));
  fireEvent.click(screen.getByRole('button', { name: 'Dashboard' }));
  await waitFor(() => expect(readProfile(localStorage).workoutSetup?.cooldown.enabled).toBe(true));
  expect(localStorage.getItem(key) === checkpoint).toBe(true);
  const saved = readProfile(localStorage);
  expect(saved.workoutSetup.cooldown.enabled).toBe(true);
  expect(saved.inProgress.workouts[0].cooldownItems.map(item => item.labelKey)).toEqual(['walk', 'bellyBreathing']);
  expect(validateImportedBackup(buildBackupPayload(saved))).toBe(true);
}, 20000);
