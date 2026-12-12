import { render } from '@testing-library/react';
import { BackoffGroup, SetRow, FAILED_SET_COLOR } from './App';
import { cycleWorkoutSetReps, markOpenWorkoutSetFailed } from './workoutSetActions';

beforeAll(() => {
  Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
    value: jest.fn(),
    writable: true,
  });
});

const t = {
  edit: 'Edit', restoreOriginalWeight: 'Restore', markSetFailed: 'Fail',
  set: 'Set', perSideSuffix: '/ side', setEffortHard: 'Hard',
  lastSetSkipped: 'Set skipped.',
};

test('keeps reps visible inside a completed set circle', () => {
  const view = render(
    <SetRow
      set={{ labelKey: 'topDouble', reps: 2, weight: 140, pct: 0.775,
        effort: 'hard', done: true, skipped: false }}
      index={0} label="Top double" onToggle={() => {}}
      onWeightChange={() => {}} onMarkFailed={() => {}}
      onRestoreWeight={() => {}} isActive={false} isReadOnly={false}
      t={t} lift="Deadlift"
    />
  );

  const item = view.getByTestId('workout-set-circle-item');
  expect(item.firstElementChild).toHaveTextContent('140 kg77.5%');
  expect(view.getByTestId('workout-circle-reps')).toHaveTextContent('2');
  expect(view.getByTestId('workout-circle-status')).toHaveTextContent('✓');
  expect(view.getByTestId('workout-set-effort-label')).toHaveTextContent('Hard');
  expect(view.queryByText('2 × 140 kg (77.5%)')).toBeNull();
});

test('gives every grouped set its own weight label and reps value', () => {
  const view = render(
    <BackoffGroup
      entries={[
        { index: 1, set: { reps: 3, weight: 125, pct: 0.7, done: false, skipped: false } },
        { index: 2, set: { reps: 3, weight: 125, pct: 0.7, done: true, skipped: false } },
      ]}
      activeIndex={1} isReadOnly={false} onToggle={() => {}}
      onEditAll={() => {}} onRestoreAll={() => {}} onMarkFailed={() => {}}
      renderTimer={() => null} t={t} lift="Deadlift"
    />
  );

  const groupedItems = view.getAllByTestId(/workout-set-group-item-/);
  expect(groupedItems).toHaveLength(2);

  groupedItems.forEach(item => {
    expect(item.firstElementChild).toHaveTextContent('125 kg70%');
  });
  const reps = view.getAllByTestId('workout-circle-reps');
  expect(reps.map(node => node.textContent)).toEqual(['3', '3']);
  expect(view.queryByText('3 × 125 kg (70%)')).toBeNull();
  expect(view.getByTestId('workout-set-group-action-grid').style.columnGap)
    .toBe('0px');
  expect(view.getByTestId('workout-set-group-action-grid').style.gridTemplateColumns)
    .toBe('repeat(3, clamp(50px, 12vw, 58px))');
  expect(view.getByTestId('workout-set-group-action-grid').style.justifyContent)
    .toBe('space-evenly');
  expect(view.getByTestId('workout-circle-status')).toHaveTextContent('✓');
});

test('never tells the athlete to "continue with the next set" when the skipped set is the very last one of the workout', () => {
  const entries = [
    { index: 0, set: { reps: 3, weight: 125, pct: 0.7, done: true, skipped: false } },
    { index: 1, set: { reps: 3, weight: 125, pct: 0.7, done: false, skipped: true } },
  ];

  const midWorkout = render(
    <BackoffGroup
      entries={entries}
      activeIndex={-1} isReadOnly={false} onToggle={() => {}}
      onEditAll={() => {}} onRestoreAll={() => {}} onMarkFailed={() => {}}
      renderTimer={() => null} t={t} lift="Deadlift"
    />
  );

  expect(midWorkout.queryByText('Set skipped. Continue with the next set.')).toBeNull();
  midWorkout.unmount();

  const lastOfWorkout = render(
    <BackoffGroup
      entries={entries}
      activeIndex={-1} isReadOnly={false} onToggle={() => {}}
      onEditAll={() => {}} onRestoreAll={() => {}} onMarkFailed={() => {}}
      renderTimer={() => null} t={t} lift="Deadlift"
      isLastGroupOfWorkout
    />
  );

  expect(lastOfWorkout.queryByText('Set skipped. Continue with the next set.')).toBeNull();
  expect(lastOfWorkout.getByText('Set skipped.')).toBeTruthy();
});

test('hides temporary skipped-set feedback after workout completion', () => {
  const view = render(
    <BackoffGroup
      entries={[{ index: 0, set: { reps: 4, weight: 100, done: true, failed: true, skipped: true } }]}
      activeIndex={-1} isReadOnly onToggle={() => {}}
      onEditAll={() => {}} onRestoreAll={() => {}} onMarkFailed={() => {}}
      renderTimer={() => null} t={t} lift="Deadlift"
      workoutCompleted
    />
  );

  expect(view.getByTestId('workout-circle-reps').textContent).toBe('0');
  expect(view.queryByText('Set skipped.')).toBeNull();
  expect(view.queryByText('Set skipped. Continue with the next set.')).toBeNull();
});

test('shows zero for either failure route and the target again after reset', () => {
  const planned = { reps: 1, weight: 150, labelKey: 'topSingle' };
  const row = set => <SetRow set={set} index={0} label="Top single" phaseTag="TOP" t={t} lift="Deadlift" />;
  const view = render(row(planned));
  const tapped = cycleWorkoutSetReps(cycleWorkoutSetReps(planned));
  for (const failed of [markOpenWorkoutSetFailed(planned), tapped]) {
    view.rerender(row(failed));
    expect(view.getByTestId('workout-circle-reps').textContent).toBe('0');
    const phase = view.getByTestId('workout-phase-tag');
    expect(phase.closest('[data-workout-circle-item]').firstElementChild).toHaveStyle({ color: FAILED_SET_COLOR });
    expect(view.getByTestId('workout-circle-reps').closest('button')).toHaveStyle({ color: '#000' });
    view.rerender(row(cycleWorkoutSetReps(failed)));
    expect(view.getByTestId('workout-circle-reps').textContent).toBe('1');
  }
});

test('shows increased reps in orange on an open capped set, including preview', () => {
  const view = render(<SetRow set={{ reps: 2, weight: 170, weightLimitPrescription: { reps: 1, weight: 175 } }}
    label="Top" index={0} lift="Deadlift" isReadOnly t={{ ...t, workoutRepsIncreased: 'Reps increased' }} />);
  const reps = view.getByTestId('workout-circle-reps');
  expect(reps.textContent).toBe('2↑');
  expect(reps.closest('button')).toHaveStyle({ color: '#f39c12', opacity: '1' });
});
