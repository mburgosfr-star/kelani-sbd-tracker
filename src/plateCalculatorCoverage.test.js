import { displayWeightToKg } from './workoutUnits';
import fs from 'fs';
import path from 'path';
import { fireEvent, render, screen } from '@testing-library/react';
import { FAILED_SET_COLOR, AccessoryGroup, BackoffGroup, SetRow, WarmupGrid } from './App';
import PlateCalculator from './PlateCalculator';
import { translations } from './translations';

const appSource = fs.readFileSync(
  path.join(__dirname, 'App.js'),
  'utf8'
);

const t = {
  bodyweight: 'Body weight',
  edit: 'Edit',
  markSetFailed: 'Fail',
  perSideSuffix: '/ side',
  plateCalculatorTitle: 'Plate calculator',
  restoreOriginalWeight: 'Restore',
  set: 'Set',
};

const noop = () => {};

test('manual and limited backoffs share the arrow and explain the cause', () => {
  const t = translations.en;
  const onShowPlateCalculator = jest.fn();
  const backoff = { labelKey: 'backoff', weight: 80, reps: 5, pct: 0.8 };

  render(
    <BackoffGroup
      compactGrid
      entries={[
        { index: 0, set: { ...backoff, weightLimitPrescription: { weight: 90, reps: 3 } } },
        { index: 1, set: { ...backoff, originalWeight: 75, adjustedFromOriginal: true } },
        { index: 2, set: backoff },
      ]}
      activeIndex={-1}
      isReadOnly={false}
      onToggle={noop}
      onShowPlateCalculator={onShowPlateCalculator}
      t={t}
      lift="Squat"
    />
  );

  const baseLabel = `${t.plateCalculatorTitle}: 80 kg`;
  const limited = screen.getByRole('button', { name: `${baseLabel}. ${t.weightLimitAdjusted}` });
  expect(limited).toHaveTextContent('↓');
  const manual = screen.getByRole('button', { name: `${baseLabel}. ${t.workoutWeightAdjusted}` });
  expect(manual).toHaveTextContent('↑');
  const ordinary = screen.getByRole('button', { name: baseLabel });
  expect(ordinary).not.toHaveTextContent(/[↑↓]/);
  fireEvent.click(limited);
  const [weightKg, adjustmentNote] = onShowPlateCalculator.mock.calls[0];
  expect(weightKg).toBe(80);
  render(<PlateCalculator weightKg={weightKg} adjustmentNote={adjustmentNote} t={t} theme={{}} />);
  expect(screen.getByText(/reduces this set from 90 kg to 80 kg/)).toHaveTextContent(
    'raises the target from 3 to 5 reps to compensate for the lighter load'
  );
});

function componentBlock(startMarker, endMarker) {
  const start = appSource.indexOf(startMarker);
  const end = appSource.indexOf(endMarker, start + startMarker.length);

  expect(start).toBeGreaterThanOrEqual(0);
  expect(end).toBeGreaterThan(start);

  return appSource.slice(start, end);
}

test.each([
  [{}, '#fff'],
  [{ done: true, reps: 2, plannedReps: 3 }, '#f39c12'],
  [{ done: true, failed: true, skipped: true }, FAILED_SET_COLOR],
])('the plate indicator follows the label color for %j', (state, color) => {
  render(<SetRow set={{ weight: 100, reps: 3, pct: 0.8, ...state }} lift="Squat"
    index={0} label="Squat" onShowPlateCalculator={noop} t={translations.nl} />);
  const icon = screen.getByTestId('workout-weight-plate-icon');
  expect(icon.closest('[data-workout-circle-item]').firstElementChild).toHaveStyle({ color });
  expect(icon.querySelector('circle')).toHaveAttribute('stroke', 'currentColor');
});

test('the complete weight label opens the plate calculator without taking extra grid width', () => {
  window.HTMLElement.prototype.scrollIntoView = jest.fn();
  const onShowPlateCalculator = jest.fn();

  render(
    <SetRow
      set={{ reps: 3, weight: 225, pct: 0.9, done: false, skipped: false }}
      index={0}
      label="Main set"
      isActive
      isReadOnly={false}
      onToggle={noop}
      onWeightChange={noop}
      onMarkFailed={noop}
      onRestoreWeight={noop}
      onShowPlateCalculator={onShowPlateCalculator}
      t={t}
      weightUnit="lb"
      lift="Squat"
    />
  );

  const weightTrigger = screen.getByTestId('workout-weight-calculator-trigger');
  expect(weightTrigger).toHaveTextContent('496.04 lb90%');
  expect(weightTrigger.style.width).toBe('100%');
  expect(weightTrigger.style.borderStyle).toBe('none');
  expect(screen.getByTestId('workout-weight-plate-icon')).toBeInTheDocument();

  fireEvent.click(weightTrigger);
  expect(onShowPlateCalculator).toHaveBeenLastCalledWith(225);
  expect(onShowPlateCalculator).toHaveBeenCalledTimes(1);
});

test('each clickable weight keeps its small plate icon beside the percentage', () => {
  const onShowPlateCalculator = jest.fn();
  const warmups = [
    { reps: 5, weight: 20, done: true },
    { reps: 3, weight: 60, done: false },
  ];
  const referenceSets = [{ reps: 3, weight: 100, pct: 0.9 }];

  const view = render(
    <WarmupGrid
      warmups={warmups}
      referenceSets={referenceSets}
      isReadOnly={false}
      activeIndex={1}
      onToggle={noop}
      renderTimer={() => null}
      onShowPlateCalculator={onShowPlateCalculator}
      t={t}
      lift="Bench"
    />
  );

  expect(screen.getAllByTestId('workout-weight-calculator-trigger')).toHaveLength(2);
  expect(screen.getAllByTestId('workout-weight-plate-icon')).toHaveLength(2);
  expect(screen.queryByTestId('active-set-plate-calculator')).not.toBeInTheDocument();

  view.rerender(
    <WarmupGrid
      warmups={warmups}
      referenceSets={referenceSets}
      isReadOnly={false}
      activeIndex={-1}
      onToggle={noop}
      renderTimer={() => null}
      onShowPlateCalculator={onShowPlateCalculator}
      t={t}
      lift="Bench"
    />
  );

  expect(screen.getAllByTestId('workout-weight-calculator-trigger')).toHaveLength(2);
  expect(screen.getAllByTestId('workout-weight-plate-icon')).toHaveLength(2);
});

test('accessory weights use the same trigger and still exclude bodyweight and per-side work', () => {
  const onShowPlateCalculator = jest.fn();
  const commonProps = {
    accIndex: 0,
    isActiveGroup: true,
    isReadOnly: false,
    hasMoreAccessoryWork: false,
    onToggle: noop,
    onEditAll: noop,
    onRestoreAll: noop,
    onMarkFailed: noop,
    renderTimer: () => null,
    onShowPlateCalculator,
    t,
  };

  const view = render(
    <AccessoryGroup
      {...commonProps}
      acc={{ name: 'Row', reps: 10, weights: [40], done: [false] }}
    />
  );

  expect(screen.getByTestId('workout-weight-calculator-trigger')).toBeInTheDocument();
  expect(screen.getByTestId('workout-weight-plate-icon')).toBeInTheDocument();

  view.rerender(
    <AccessoryGroup
      {...commonProps}
      acc={{ name: 'Row', reps: 10, weights: [40], done: [false], perSide: true }}
    />
  );

  expect(screen.queryByTestId('workout-weight-calculator-trigger')).not.toBeInTheDocument();
  expect(screen.queryByTestId('workout-weight-plate-icon')).not.toBeInTheDocument();

  view.rerender(
    <AccessoryGroup
      {...commonProps}
      acc={{ name: 'Push-up', reps: 10, weights: [0], done: [false], bodyweight: true }}
    />
  );

  expect(screen.queryByTestId('workout-weight-calculator-trigger')).not.toBeInTheDocument();
  expect(screen.queryByTestId('workout-weight-plate-icon')).not.toBeInTheDocument();
});

test('all workout weight paths use the shared full-label trigger and inline icon', () => {
  const triggerBlock = componentBlock(
    'function WorkoutWeightCalculatorTrigger',
    'function formatWarmupPercentDisplay'
  );
  const circleBlock = componentBlock('function WorkoutCircle', 'function WorkoutWeightPercentLabel');
  const labelBlock = componentBlock(
    'function WorkoutWeightPercentLabel',
    'function WorkoutWeightCalculatorTrigger'
  );
  const componentRanges = [
    ['export function WarmupGrid', 'function CooldownBlock'],
    ['export function SetRow', 'export function BackoffGroup'],
    ['export function BackoffGroup', 'export function AccessoryGroup'],
    ['export function AccessoryGroup', 'function getExerciseGuide'],
  ];

  expect(triggerBlock).toContain("width: '100%'");
  expect(triggerBlock).toContain("border: 'none'");
  expect(triggerBlock).not.toContain('PlateIcon');
  expect(circleBlock).not.toContain('active-set-plate-calculator');
  expect(labelBlock).toContain('showPlateCalculatorIcon');
  expect(labelBlock).toContain('workout-weight-plate-icon');

  componentRanges.forEach(([start, end], index) => {
    const block = componentBlock(start, end);
    expect(block).toContain('<WorkoutWeightCalculatorTrigger');
    if (index < 3) {
      expect(block).toContain('showPlateCalculatorIcon={');
    } else {
      expect(block).toContain('workout-weight-plate-icon');
    }
  });

  const warmupCalls = (
    appSource.match(
      /<WarmupGrid[\s\S]*?onShowPlateCalculator=\{onShowPlateCalculator\}[\s\S]*?\/>/g
    ) || []
  ).length;
  const accessoryCalls = (
    appSource.match(
      /<AccessoryGroup[\s\S]*?onShowPlateCalculator=\{onShowPlateCalculator\}[\s\S]*?\/>/g
    ) || []
  ).length;

  expect(warmupCalls).toBe(2);
  expect(accessoryCalls).toBe(2);
});

test('the calculator uses one 20 kg bar and shows the microplates without bar-selection buttons', async () => {
  const { default: PlateCalculator } = await import('./PlateCalculator');
  render(<PlateCalculator weightKg={83} onClose={noop} theme={{}} t={translations.en} />);
  expect(screen.getAllByRole('button')).toHaveLength(1);
  expect(screen.getByRole('button', { name: 'Close' })).toBeInTheDocument();
  expect(screen.getByText('20 kg')).toBeInTheDocument();
  expect(screen.getByText('1.25 kg')).toBeInTheDocument();
  expect(screen.getByText('0.25 kg')).toBeInTheDocument();
  expect(screen.queryByText('15 kg bar')).not.toBeInTheDocument();
});

test('the calculator distinguishes the equipment target from the additional load reduction', () => {
  const show = vi.fn();
  const set = { labelKey: 'backoff', weight: 100, reps: 12, pct: 0.5, originalWeight: 100,
    returnOriginalWeight: 125, weightLimitPrescription: { weight: 160, reps: 3 } };
  render(<BackoffGroup compactGrid entries={[{ index: 0, set }]} activeIndex={0} isReadOnly={false}
    onToggle={noop} onShowPlateCalculator={show} t={translations.nl} lift="Deadlift" />);
  fireEvent.click(screen.getByRole('button', { name: /Schijf.*100 kg/ }));
  expect(show.mock.calls[0][1]).toBe('Met limiet: 12 × 125 kg. Belasting verlaagd van 125 kg naar 100 kg.');
});

test('a low starting load cannot be achieved with the empty bar', () => {
  render(<PlateCalculator weightKg={2.5} onClose={noop} theme={{}} t={translations.nl} />);
  expect(screen.getByText(translations.nl.plateCalculatorBelowBar)).toBeVisible();
  expect(screen.queryByText(translations.nl.plateCalculatorBarOnly)).toBeNull();
});

test.each([['en', 'much easier'], ['nl', 'veel lichter'], ['ca', 'molt més fàcil']])('explains the uncapped estimate in %s', (lang, effort) => {
  const show = jest.fn();
  const set = { weight: 100, reps: 12, pct: 0.543, weightLimitRepCapped: true,
    weightLimitPrescription: { weight: 170, reps: 3 } };
  render(<SetRow set={set} index={0} label="Deadlift" lift="Deadlift" isActive
    onShowPlateCalculator={show} t={translations[lang]} />);
  fireEvent.click(screen.getByTestId('workout-weight-plate-icon'));
  const note = show.mock.calls[0][1];
  expect(note).toMatch(/170 kg.*100 kg.*3.*26.*12/);
  expect(note).toContain(effort);
});

test('re-entering the displayed pounds loads the original plates even after switching units', () => {
  const props = { weightKg: displayWeightToKg(264.55, 'lb'), incrementKg: 2.5, onClose: noop, theme: {}, t: translations.en };
  const { rerender } = render(<PlateCalculator {...props} weightUnit="lb" />);
  expect(screen.getByText('264.55 lb (120 kg)')).toBeVisible();
  expect(screen.getByText('× 2')).toBeVisible();
  expect(screen.queryByText('0.25 kg')).toBeNull();
  rerender(<PlateCalculator {...props} weightUnit="kg" />);
  expect(screen.getByText('120 kg')).toBeVisible();
  expect(screen.getByText('× 2')).toBeVisible();
});

test.each(['en', 'nl', 'ca'])('manual half-kilo loads show all plate counts in standard mode (%s)', language => {
  render(<PlateCalculator weightKg={134.5} incrementKg={2.5} onClose={noop} theme={{}} t={translations[language]} />);
  const counts = screen.getAllByText(/^× \d+$/);
  expect(counts.map(node => node.parentElement.textContent)).toEqual([
    '25 kg× 2', '5 kg× 1', '1.25 kg× 1', '1 kg× 1',
  ]);
});
