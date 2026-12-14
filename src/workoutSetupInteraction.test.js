import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { vi } from 'vitest';
import { ExerciseCircle, WorkoutSetupSection } from './App';
import { translations } from './translations';
import { applyWorkoutPreset, createWorkoutSetup } from './workoutSetup';
import { refreshSmartExercises, generateWorkoutsForTrainingModel } from './smartTrainingEngine';

test.each(['en', 'nl', 'ca'])('save core stability and generate a Smart workout in %s', language => {
  const t = translations[language];
  const save = vi.fn();
  const { rerender } = render(<WorkoutSetupSection workoutSetup={createWorkoutSetup()} t={t} onSave={save} />);
  fireEvent.click(screen.getByText(t.workoutSetup));
  fireEvent.change(screen.getByRole('combobox'), { target: { value: 'core' } });
  fireEvent.click(screen.getByText(t.save));
  rerender(<WorkoutSetupSection workoutSetup={save.mock.calls[0][0]} t={t} onSave={save} />);
  fireEvent.click(screen.getByText(t.workoutSetup));
  expect(screen.getByRole('combobox').value).toBe('core');
  save.mockClear();
  expect(screen.queryByText(t.birdDog)).toBeNull();
  fireEvent.click(screen.getByText(t.editExercises));
  fireEvent.click(screen.getByLabelText(t.nextExercises));
  fireEvent.click(screen.getByLabelText(t.previousExercises));
  fireEvent.change(screen.getByLabelText(t.exerciseGroup), { target: { value: '6' } });
  fireEvent.click(screen.getByLabelText(t.nextExercises));
  const info = screen.getByLabelText(t.cooldownMassage + ' · ' + t.exerciseInfo);
  fireEvent.click(info);
  expect(screen.getByText(t.cooldownMassageGuide)).toBeTruthy();
  fireEvent.click(screen.getByText(t.close));
  fireEvent.click(screen.getByLabelText(t.previousExercises));
  const duration = screen.getByLabelText(t.seconds + ' ' + t.walk);
  fireEvent.change(duration, { target: { value: '180' } });

  fireEvent.click(screen.getByText(t.back));
  fireEvent.click(screen.getByText(t.save));
  rerender(<WorkoutSetupSection workoutSetup={save.mock.calls[0][0]} t={t} onSave={save} />);
  fireEvent.click(screen.getByText(t.workoutSetup));
  expect(screen.getByRole('combobox').value).toBe('custom');
  const workouts = generateWorkoutsForTrainingModel('smart', {
    workoutSetup: save.mock.calls[0][0], squat: 100, bench: 70, deadlift: 140,
  });
  const day = workouts.find(w => w.type === 'training' && w.lifts.some(l => l.lift !== 'Bench'));
  expect(day.cooldownItems[0].durationSeconds).toBe(180);
  expect(day.cooldownItems.map(item => item.labelKey)).toEqual(['walk', 'bellyBreathing']);
  expect(day.prepItems.some(item => item.labelKey === 'birdDog')).toBe(true);
  expect(day.accessories.some(item => item.key === 'sidePlank')).toBe(true);
  expect(workouts.filter(w => w.type === 'rest').every(w => !w.cooldownItems?.length)).toBe(true);
});

test('a timed side plank can run both sides with explicit confirmation', () => {
  vi.useFakeTimers();
  try {
    const t = translations.nl;
    const finish = vi.fn();
    render(<ExerciseCircle seconds={20} perSide t={t} label={t.sidePlank} onClick={finish} />);
    fireEvent.click(screen.getByRole('button', { name: t.sidePlank }));
    act(() => vi.advanceTimersByTime(20000));
    fireEvent.click(screen.getByText(t.startNext));
    expect(finish).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(20000));
    fireEvent.click(screen.getByText(t.finishExercise));
    expect(finish).toHaveBeenCalledOnce();
  } finally {
    vi.useRealTimers();
  }
});

test('changing exercises preserves started workouts and the main sets on untouched days', () => {
  const options = { squat: 150, bench: 100, deadlift: 180, currentIndex: 0,
    workoutSetup: createWorkoutSetup(), history: [] };
  const plan = generateWorkoutsForTrainingModel('smart', options);
  const started = { ...plan[0], prepItems: [{ done: true }] };
  const next = refreshSmartExercises([started, ...plan.slice(1)], {
    ...options, workoutSetup: applyWorkoutPreset(options.workoutSetup, 'core'),
  }, new Set());
  expect(next[0]).toBe(started);
  const index = plan.findIndex((w, i) => i > 0 && w.type === 'training');
  expect(next[index].lifts).toBe(plan[index].lifts);
  expect(next[index].cooldownItems.map(item => item.labelKey)).toEqual(['walk', 'bellyBreathing']);
});

test.each([false, true])('finish a running exercise early (per side %s)', perSide => {
  const t = translations.nl;
  const finish = vi.fn();
  render(<ExerciseCircle seconds={20} perSide={perSide} t={t} label={t.sidePlank} onClick={finish} />);
  fireEvent.click(screen.getByRole('button', { name: t.sidePlank }));
  expect(screen.getByRole('timer')).toHaveTextContent('0:20');
  fireEvent.click(screen.getByText(t.finishExercise));
  expect(finish).toHaveBeenCalledOnce();
  expect(screen.queryByRole('timer')).toBeNull();
});
