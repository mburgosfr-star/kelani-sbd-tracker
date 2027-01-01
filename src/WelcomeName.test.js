import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Onboarding, PlanReadyTransition } from './App';
import { translations } from './translations';

const t = translations.en;
beforeEach(() => localStorage.clear());

test.each([true,false])('nickname stays local and is optional (skip: %s)', async skip => {
  const onName = vi.fn();
  const onStart = vi.fn();
  render(<Onboarding t={t} onWelcome={vi.fn()} onName={onName} onStart={onStart} />);
  const click = name => fireEvent.click(screen.getByRole('button',{name}));
  const change = (input,value) => fireEvent.change(input,{target:{value}});
  change(screen.getByLabelText(t.nicknameLabel),'  Jo  ');
  click(t.onboardingNext);
  expect(screen.getByText('Step 2 of 4')).toBeVisible();
  expect(localStorage.getItem('kelani-device-nickname')).toBeNull();
  change(screen.getByLabelText('Body weight'),'80');
  change(screen.getByLabelText('Squat Weight'),'105');
  change(screen.getByLabelText('Squat Reps'),'4');
  fireEvent.click(screen.getByLabelText(t.onboardingBack));
  expect(screen.getByLabelText(t.nicknameLabel)).toHaveValue('  Jo  ');
  click(skip ? t.actionSkip : t.onboardingNext);
  expect(screen.getByLabelText('Squat Weight')).toHaveValue(105);
  expect(screen.getByLabelText('Squat Reps')).toHaveValue(4);
  expect(screen.getByLabelText('Body weight')).toHaveValue(80);
  expect(screen.queryByText(t.importBackupAction)).toBeNull();
  for (const [lift,weight] of [['Squat','125'],['Bench','90'],['Deadlift','165']]) {
    change(screen.getByRole('spinbutton',{name:lift+' Weight'}),weight);
  }
  click(t.onboardingNext);
  expect(screen.getByText('Step 3 of 4')).toBeVisible();
  expect(screen.getByRole('heading', { level: 1, name: t.onboardingGoalTitle })).toBeVisible();
  expect(screen.getByRole('main')).toHaveClass('welcome-auth', 'welcome-route');
  expect(screen.getByRole('img', { name: t.appName })).toBeVisible();
  change(screen.getByLabelText(t.onboardingPlannedDays), '2');
  fireEvent.click(screen.getByRole('checkbox', { name: t.includeMeetDay }));
  expect(screen.queryByText(t.meetDayOnHelp)).toBeNull();
  click(t.includeMeetDay);
  expect(screen.getByRole("dialog", { name: t.includeMeetDay })).toBeVisible();
  expect(screen.getByText(t.meetDayOnHelp)).toBeVisible();
  click(t.close);
  expect(screen.queryByRole("dialog")).toBeNull();
  if (skip) fireEvent.keyDown(document, { key: 'Escape' });
  else click(t.onboardingBack);
  expect(screen.getByText('Step 2 of 4')).toBeVisible();
  click(t.onboardingNext);
  expect(screen.getByLabelText(t.onboardingPlannedDays)).toHaveValue('2');
  expect(screen.getByRole('checkbox', { name: t.includeMeetDay })).toBeChecked();
  click(t.onboardingNext);
  expect(screen.getByText('Step 4 of 4')).toBeVisible();
  expect(screen.getByText(t.planIncluded)).toBeVisible();
  expect(screen.getByText('2', { selector: 'dd' })).toBeVisible();
  click(t.onboardingBack);
  expect(screen.getByLabelText(t.onboardingPlannedDays)).toHaveValue('2');
  click(t.onboardingNext);
  click(t.planStart);
  expect(screen.getByRole('status')).toHaveTextContent(t.programPlanningLoading);
  expect(screen.getByRole('button', { name: t.onboardingBack })).toBeDisabled();
  await waitFor(() => expect(onStart).toHaveBeenCalledOnce());
  expect(onName).toHaveBeenCalledWith(skip ? '' : 'Jo');
  expect(localStorage.getItem('kelani-device-nickname')).toBe(skip ? null : 'Jo');
  expect(onStart).toHaveBeenCalledOnce();
  expect(JSON.stringify(onStart.mock.calls)).not.toContain('Jo');
});
test.each(['nl','ca','en'])('can return to welcome without saving (%s)', language => {
  const onWelcome = vi.fn();
  render(<Onboarding t={translations[language]} onWelcome={onWelcome} />);
  fireEvent.click(screen.getByLabelText(translations[language].onboardingBack));
  expect(onWelcome).toHaveBeenCalledOnce();
  expect(localStorage.getItem('kelani-device-nickname')).toBeNull();
});

test('only Skip advances without a name, including after clearing the field', () => {
  render(<Onboarding t={t} onWelcome={vi.fn()} />);
  const input = screen.getByLabelText(t.nicknameLabel);
  const next = screen.getByRole('button', { name: t.onboardingNext });
  expect(next).toBeDisabled();
  fireEvent.change(input, { target: { value: 'Jo' } });
  expect(next).toBeEnabled();
  for (const value of ['', '   ']) {
    fireEvent.change(input, { target: { value } });
    expect(next).toBeDisabled();
    fireEvent.submit(input.form);
    expect(screen.getByText('Step 1 of 4')).toBeVisible();
  }
  fireEvent.click(screen.getByRole('button', { name: t.actionSkip }));
  expect(screen.getByText('Step 2 of 4')).toBeVisible();
});

test('the dashboard reveal waits for the full transition and clears its fallback', () => {
  vi.useFakeTimers();
  try {
    const setVisible = vi.fn();
    const view = render(<PlanReadyTransition t={translations.nl} setVisible={setVisible} />);
    const overlay = screen.getByRole('status');
    fireEvent.animationEnd(screen.getByText(translations.nl.planReady));
    expect(setVisible).not.toHaveBeenCalled();
    fireEvent.animationEnd(overlay);
    expect(setVisible).toHaveBeenCalledWith(false);
    view.unmount();
    vi.advanceTimersByTime(2000);
    expect(setVisible).toHaveBeenCalledOnce();
  } finally { vi.useRealTimers(); }
});

test('missing animation events cannot leave the dashboard blocked', () => {
  vi.useFakeTimers();
  try {
    const setVisible = vi.fn();
    render(<PlanReadyTransition t={t} setVisible={setVisible} />);
    vi.advanceTimersByTime(1600);
    expect(setVisible).toHaveBeenCalledWith(false);
  } finally { vi.useRealTimers(); }
});

test('starting strength distinguishes missing fields, invalid inputs and unknown lifts', () => {
  render(<Onboarding t={t} onWelcome={vi.fn()} />);
  const next = () => fireEvent.click(screen.getByRole('button', { name: t.onboardingNext }));
  const change = (name, value) => fireEvent.change(screen.getByLabelText(name), { target: { value } });
  fireEvent.click(screen.getByRole('button', { name: t.actionSkip }));
  next();
  expect(screen.getByRole('alert')).toHaveTextContent(t.startMissingField.replace('{field}', t.bodyweight));
  for (const name of ['Body weight', 'Squat Weight', 'Bench Weight', 'Deadlift Weight']) change(name, '0');
  next();
  expect(screen.getByRole('alert')).toHaveTextContent(t.startBodyMinimum.replace('{weight}', '1 kg'));
  change('Body weight', '70');
  change('Squat Weight', '-1');
  next();
  expect(screen.getByRole('alert')).toHaveTextContent(t.startLiftMinimum);
  change('Squat Weight', '0');
  change('Bench Reps', '1.5');
  next();
  expect(screen.getByRole('alert')).toHaveTextContent(t.startRepRange);
  change('Bench Reps', '1');
  next();
  expect(screen.getByText('Beginner')).toBeVisible();
});

test('Progressive shows the eight-day rhythm and switches to weekly limits in the plan', () => {
  render(<Onboarding t={t} onWelcome={vi.fn()} />);
  const click = name => fireEvent.click(screen.getByRole('button', { name }));
  click(t.actionSkip);
  for (const [field, value] of [['Body weight', '60'], ['Squat Weight', '300'], ['Bench Weight', '200'], ['Deadlift Weight', '320']]) {
    fireEvent.change(screen.getByLabelText(field), { target: { value } });
  }
  click(t.onboardingNext);
  click(t.progressiveSbd);
  expect(screen.getByLabelText(t.trainingDaysEight)).toHaveValue('6');
  click(t.onboardingNext);
  expect(screen.getByText(t.trainingDaysEight).nextElementSibling).toHaveTextContent('6');
  click(t.onboardingBack);
  fireEvent.change(screen.getByLabelText(t.trainingDaysEight), { target: { value: '4' } });
  expect(screen.getByLabelText(t.onboardingPlannedDays)).toHaveValue('4');
  click(t.onboardingNext);
  expect(screen.getByText(t.onboardingPlannedDays).nextElementSibling).toHaveTextContent('4');
});

test.each(['nl', 'en', 'ca'])('onboarding preserves physical weights and clears field errors in %s', async language => {
  const labels = translations[language];
  const start = vi.fn();
  render(<Onboarding t={labels} onWelcome={vi.fn()} onName={vi.fn()} onStart={start} />);
  const click = name => fireEvent.click(screen.getByRole('button', { name }));
  const change = (field, value) => fireEvent.change(field, { target: { value } });
  click(labels.actionSkip);
  const unit = screen.getByLabelText(labels.weightUnit);
  const [body, squat, reps, bench, , deadlift, deadliftReps] = screen.getAllByRole('spinbutton');
  change(body, '80');
  change(squat, '100');
  change(reps, '3');
  change(bench, '0');
  change(unit, 'lb');
  expect(body).toHaveValue(176.37);
  expect(squat).toHaveValue(220.46);
  expect(squat.validity.stepMismatch).toBe(false);
  expect(body.validity.stepMismatch).toBe(false);
  expect(reps).toHaveValue(3);
  expect(bench).toHaveValue(0);
  expect(deadlift).toHaveValue(null);
  click(labels.onboardingNext);
  expect(deadlift).toHaveAttribute('aria-invalid', 'true');
  expect(deadlift).toHaveAccessibleDescription(labels.startMissingField.replace('{field}', labels.deadlift + ' ' + labels.weight));
  change(deadlift, '250');
  expect(screen.queryByRole('alert')).toBeNull();
  change(deadliftReps, '');
  expect(deadliftReps).toHaveAttribute('aria-invalid', 'true');
  change(deadliftReps, '1');
  expect(screen.queryByRole('alert')).toBeNull();
  change(unit, 'kg');
  expect(body).toHaveValue(80);
  expect(squat).toHaveValue(100);
  expect(deadlift).toHaveValue(113.4);
  change(unit, 'lb');
  expect(deadlift).toHaveValue(250);
  click(labels.onboardingNext);
  click(labels.onboardingNext);
  click(labels.planStart);
  await waitFor(() => expect(start).toHaveBeenCalledTimes(1));
  const [, , pull, options, profile] = start.mock.calls[0];
  expect(options.weightUnit).toBe('lb');
  expect(options.startingSets.map(set => set.topWeight)).toEqual([100, 0, pull]);
  expect(pull).toBeCloseTo(113.39809, 5);
  expect(profile.bodyWeight).toBe(80);
});

test.each(['nl', 'ca', 'en'])('retry after failed plan creation retains settings (%s)', async language => {
  const labels = translations[language];
  const start = vi.fn().mockImplementationOnce(() => { throw new Error('Plan unavailable'); });
  render(<Onboarding t={labels} onWelcome={vi.fn()} onName={vi.fn()} onStart={start} />);
  const click = name => fireEvent.click(screen.getByRole('button', { name }));
  const change = (input, value) => fireEvent.change(input, { target: { value } });
  change(screen.getByLabelText(labels.nicknameLabel), '   ');
  expect(screen.getByRole('button', { name: labels.onboardingNext })).toBeDisabled();
  click(labels.actionSkip);
  const fields = screen.getAllByRole('spinbutton');
  [0, 1, 3, 5].forEach((index, i) => change(fields[index], ['80', '100', '75', '125'][i]));
  click(labels.onboardingNext);
  change(screen.getByLabelText(labels.onboardingPlannedDays), '2');
  fireEvent.click(screen.getByRole('checkbox', { name: labels.includeMeetDay }));
  click(labels.onboardingNext);
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  try {
    click(labels.planStart);
    expect(await screen.findByRole('alert')).toHaveTextContent(labels.planStartError);
  } finally {
    log.mockRestore();
  }
  fireEvent(window, new Event('kelani-data-back', { cancelable: true }));
  expect(screen.queryByRole('alert')).toBeNull();
  expect(screen.getByLabelText(labels.onboardingPlannedDays)).toHaveValue('2');
  click(labels.onboardingNext);
  expect(screen.queryByRole('alert')).toBeNull();
  click(labels.planStart);
  await waitFor(() => expect(start).toHaveBeenCalledTimes(2));
  expect(start.mock.calls[1]).toEqual(start.mock.calls[0]);
  expect(start.mock.calls[1][3]).toMatchObject({ weeklyTrainingDays: 2, meetDayEnabled: true });
});
