import { applyWorkoutWeightLimits } from './weightLimits';
import { bestGuideSets, guideSessions, repOpportunity } from './repRecords';
import { workoutRecapStats } from './workoutRecapStats';
import { buildAchievementCard } from './achievementShare';
import { WorkoutShareButton } from './CompletionVolume';
import { previousLiftSessions } from './LiftRepRecords';
import { mergeWorkoutPrepItems } from "./workoutStateMerge";
import { cycleWorkoutSetReps, toggleChecklistItem } from "./workoutSetActions";
import { fireEvent, render, screen, within, waitFor } from '@testing-library/react';
import {
  AccessoryGroup,
  FAILED_SET_COLOR,
  SetRow,
  BackoffGroup,
  CurrentWorkout,
  WorkoutActions,
  WorkoutEffortSheet,
  resolveWorkoutEffortForCompletion,
  WarmupGrid,
  WorkoutCompletionButton,
} from './App';
import { translations } from './translations';
import {
  generatePrepItems,
  generateSmartWorkoutPrepItems,
} from './warmupAndPrepGeneration';
import { generateWorkoutsForTrainingModel } from './smartTrainingEngine';
import { generateAccessoriesForWorkout } from './accessoryGeneration';
import { displayWeightToKg, formatWeightFromKg } from './workoutUnits';

const preparationContexts = ['nl', 'en', 'ca'].flatMap(language =>
  ['training', 'meet'].map(type => ({ language, type }))
);

beforeAll(() => {
  Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
    value: jest.fn(),
    writable: true,
  });
});

function expectLastAutoScrollTarget(target) {
  const scrollMock = HTMLElement.prototype.scrollIntoView;
  const lastCallIndex = scrollMock.mock.calls.length - 1;

  expect(lastCallIndex).toBeGreaterThanOrEqual(0);
  expect(scrollMock.mock.contexts[lastCallIndex]).toBe(target);
  expect(scrollMock).toHaveBeenLastCalledWith({
    behavior: 'smooth',
    block: 'center',
    inline: 'nearest',
  });
}

test('dynamic focus scrolls each active warm-up and grouped work set into the centre', () => {
  const scrollMock = HTMLElement.prototype.scrollIntoView;
  scrollMock.mockClear();

  const warmups = [
    { weight: 20, reps: 5, done: false },
    { weight: 60, reps: 3, done: false },
  ];
  const warmupProps = {
    warmups,
    referenceSets: [{ weight: 100, pct: 1 }],
    isReadOnly: false,
    onToggle: jest.fn(),
    renderTimer: () => null,
    t: translations.en,
    lift: 'Squat',
  };
  const warmupRender = render(
    <WarmupGrid {...warmupProps} activeIndex={0} />
  );

  expectLastAutoScrollTarget(screen.getByTestId('warmup-row-0'));

  warmupRender.rerender(
    <WarmupGrid {...warmupProps} activeIndex={1} />
  );
  expectLastAutoScrollTarget(screen.getByTestId('warmup-row-1'));
  warmupRender.unmount();

  scrollMock.mockClear();
  const entries = [
    { index: 2, set: { weight: 70, pct: 0.7, reps: 4, done: false } },
    { index: 3, set: { weight: 70, pct: 0.7, reps: 4, done: false } },
  ];
  const groupProps = {
    entries,
    isReadOnly: false,
    onToggle: jest.fn(),
    onEditAll: jest.fn(),
    onRestoreAll: jest.fn(),
    onMarkFailed: jest.fn(),
    renderTimer: () => null,
    t: translations.en,
    lift: 'Squat',
  };
  const groupRender = render(
    <BackoffGroup {...groupProps} activeIndex={2} />
  );

  expectLastAutoScrollTarget(screen.getByTestId('workout-set-group-item-2'));

  groupRender.rerender(
    <BackoffGroup {...groupProps} activeIndex={3} />
  );
  expectLastAutoScrollTarget(screen.getByTestId('workout-set-group-item-3'));
});

test('multi-lift focus scrolls from each lift preparation to its own warm-up and then the next lift preparation', () => {
  HTMLElement.prototype.scrollIntoView.mockClear();
  const setup = {
    preparation: { enabled: true, byLift: {
      Squat: [{ key: 'prepHipOpeners', sets: 2, reps: 10 }],
      Bench: [{ key: 'prepBandPullApart', sets: 2, reps: 20 }],
      Deadlift: [],
    } },
    accessories: { enabled: false, byLift: {} },
  };
  const props = {
    trainingModel: 'smart',
    currentCycle: 1,
    totalWorkouts: 1,
    workoutSetup: setup,
    isReadOnly: false,
    t: translations.en,
    onComplete: jest.fn(),
  };
  const makeWorkout = ({ squatPrep = false, benchPrep = false, squatWarmup = false, squatSet = false } = {}) => ({
    number: 1,
    type: 'training',
    prepItems: [
      { labelKey: 'prepHipOpeners', prescription: '2×10', done: squatPrep },
      { labelKey: 'prepBandPullApart', prescription: '2×20', done: benchPrep },
    ],
    lifts: [
      { lift: 'Squat', warmups: [{ weight: 20, reps: 5, done: squatWarmup }], sets: [{ weight: 40, reps: 5, done: squatSet }] },
      { lift: 'Bench', warmups: [{ weight: 20, reps: 5, done: false }], sets: [{ weight: 30, reps: 5, done: false }] },
    ],
  });
  const view = render(<CurrentWorkout {...props} workout={makeWorkout()} />);
  expectLastAutoScrollTarget(screen.getByRole('button', { name: translations.en.prepHipOpeners }).closest('[data-workout-circle-item]'));
  expect(screen.queryByTestId('workout-set-action-grid')).toBeNull();

  view.rerender(<CurrentWorkout {...props} workout={makeWorkout({ squatPrep: true })} />);
  expectLastAutoScrollTarget(within(screen.getByTestId('workout-lift-Squat')).getByTestId('warmup-row-0'));

  view.rerender(<CurrentWorkout {...props} workout={makeWorkout({ squatPrep: true, squatWarmup: true })} />);
  expectLastAutoScrollTarget(within(screen.getByTestId('workout-lift-Squat')).getByTestId('workout-set-circle-item'));

  view.rerender(<CurrentWorkout {...props} workout={makeWorkout({ squatPrep: true, squatWarmup: true, squatSet: true })} />);
  expectLastAutoScrollTarget(screen.getByRole('button', { name: translations.en.prepBandPullApart }).closest('[data-workout-circle-item]'));
  expect(screen.queryByTestId('workout-set-action-grid')).toBeNull();

  view.rerender(<CurrentWorkout {...props} workout={makeWorkout({ squatPrep: true, benchPrep: true, squatWarmup: true, squatSet: true })} />);
  expectLastAutoScrollTarget(within(screen.getByTestId('workout-lift-Bench')).getByTestId('warmup-row-0'));
  const bench = within(screen.getByTestId('workout-lift-Bench'));
  fireEvent.click(bench.getByRole('button', { name: translations.en.edit }));
  expect(bench.getByRole('textbox')).toHaveValue('20');
});

test('the completion action scrolls into the centre when it receives dynamic focus', () => {
  const scrollMock = HTMLElement.prototype.scrollIntoView;
  scrollMock.mockClear();

  const completionRender = render(
    <WorkoutCompletionButton active={false}>Complete workout</WorkoutCompletionButton>
  );
  expect(scrollMock).not.toHaveBeenCalled();

  completionRender.rerender(
    <WorkoutCompletionButton active>Complete workout</WorkoutCompletionButton>
  );
  expectLastAutoScrollTarget(screen.getByRole('button', { name: 'Complete workout' }));
});

function renderCurrentWorkout(workout, { t = translations.en, isReadOnly = false } = {}) {
  const handlers = {
    onTogglePrepItem: jest.fn(),
    onToggleWarmup: jest.fn(),
    onToggleSet: jest.fn(),
    onMarkSetFailed: jest.fn(),
    onRestoreSetWeight: jest.fn(),
    onToggleAccessorySet: jest.fn(),
    onMarkAccessorySetFailed: jest.fn(),
    onRestoreAccessoryWeight: jest.fn(),
    onToggleCooldownItem: jest.fn(),
    onToggleMeetWarmup: jest.fn(),
    onToggleMeetSet: jest.fn(),
    onMarkLiftBlockSetFailed: jest.fn(),
    onRestoreLiftBlockSetWeight: jest.fn(),
    onLiftBlockWeightChange: jest.fn(),
    onWeightChange: jest.fn(),
    onAccessoryWeightChange: jest.fn(),
    onComplete: jest.fn(),
    onActivateWorkout: jest.fn(),
    setTimer: jest.fn(),
    startTimer: jest.fn(),
  };

  const renderWorkout = nextWorkout => (
    <CurrentWorkout
      trainingModel="smart"
      workout={nextWorkout}
      currentCycle={1}
      totalWorkouts={1}
      isReadOnly={isReadOnly}
      t={t}
      weightUnit="kg"
      timer={null}
      athleteLevel="beginner"
      eStrengthRatio={2}
      eStrengthMax={2}
      latestBodyWeight={70}
      currentE1RMs={{ Squat: 100, Bench: 70, Deadlift: 120 }}
      {...handlers}
    />
  );
  const view = render(renderWorkout(workout));

  return {
    ...handlers,
    rerenderWorkout: nextWorkout => view.rerender(renderWorkout(nextWorkout)),
  };
}

test.each([false, true])('keeps missed set labels red regardless of weight adjustment and omits the generic message (adjusted: %s)', adjusted => {
  const missedBackoff = {
    labelKey: 'backoff',
    weight: 80,
    originalWeight: adjusted ? 85 : 80,
    weightLimitPrescription: adjusted,
    pct: 0.7,
    originalPct: 0.7,
    reps: 5,
    done: false,
    failed: true,
    skipped: true,
  };
  const nextSet = {
    labelKey: 'topTriple',
    weight: 90,
    originalWeight: 90,
    pct: 0.8,
    originalPct: 0.8,
    reps: 3,
    done: false,
    failed: false,
    skipped: false,
  };
  const workout = {
    number: 1,
    type: 'training',
    lift: 'Squat',
    prepItems: [],
    warmups: [],
    sets: [missedBackoff, nextSet],
    accessories: [],
    cooldownItems: [],
  };
  renderCurrentWorkout(workout);

  expect(screen.queryByText('Set missed. Continue with the next set.')).not.toBeInTheDocument();
  expect(screen.getByText('80 kg').closest('[data-workout-circle-item]').firstElementChild).toHaveStyle({
    color: FAILED_SET_COLOR,
  });
  expect(Boolean(screen.queryByLabelText(translations.en.weightLimitAdjusted))).toBe(adjusted);
});

test.each([false, true])('no redundant main-set notice before or after an accessory is completed (missed: %s)', failed => {
  const missed = { labelKey: 'backoff', weight: 60, pct: 0.7, reps: 4, done: true, failed: true, skipped: true };
  const accessory = { name: 'Row', sets: 2, reps: 10, weight: 20, done: [false, false] };
  const workout = { number: 1, type: 'training', lift: 'Bench', sets: [missed, { ...missed }],
    prepItems: [], warmups: [], accessories: [accessory] };
  const view = renderCurrentWorkout(workout);
  expect(screen.queryByText('Set missed.')).not.toBeInTheDocument();
  view.rerenderWorkout({ ...workout, accessories: [{ ...accessory, done: [true, false], failed: [failed, false], skipped: [failed, false] }] });
  expect(screen.queryByText('Set missed.')).not.toBeInTheDocument();
});

test('meet day labels every warm-up and each attempt in the workout grid', () => {
  renderCurrentWorkout({
    type: 'meet',
    number: 28,
    lifts: [{
      lift: 'Squat',
      warmups: [
        { weight: 20, reps: 5, done: false },
        { weight: 60, reps: 3, done: false },
      ],
      sets: [
        { labelKey: 'opener', weight: 90, reps: 1, pct: 0.9, done: false },
        { labelKey: 'secondAttempt', weight: 97.5, reps: 1, pct: 0.975, done: false },
        { labelKey: 'thirdAttempt', weight: 102.5, reps: 1, pct: 1.025, done: false },
      ],
    }],
  });

  const grid = screen.getByTestId('workout-lift-grid-0');
  expect(Array.from(grid.querySelectorAll('[data-testid="workout-phase-tag"]')).map(tag => tag.textContent))
    .toEqual(['WU', 'WU', '1st', '2nd', '3rd']);
});

test.each(preparationContexts)('each lift has its own preparation before its warm-ups in $language ($type)', ({ language, type }) => {
  const t = translations[language];
  const lifts = ['Squat', 'Bench', 'Deadlift'];
  const workout = {
    number: 1,
    type,
    prepItems: generateSmartWorkoutPrepItems(lifts).map((item, index) => ({
      ...item,
      done: index === 0,
    })),
    lifts: lifts.map(lift => ({
      lift,
      prepItems: [],
      warmups: [{ weight: 20, reps: 5, done: false }],
      sets: [{ weight: 60, reps: 5, done: false }],
    })),
  };
  const handlers = renderCurrentWorkout(workout, { t });

  const selectLift = lift => {
    const section = screen.getByTestId('workout-lift-' + lift);
    if (type === 'training' && section.querySelector('section.workout-card').dataset.active !== 'true') {
      fireEvent.click(section.querySelector('button[aria-expanded]'));
    }
    expect(within(section).getByRole('region', { name: t.prepTitle })).toBeVisible();
    return section;
  };
  expect(screen.queryByText(t.prepTitle)).toBeNull();
  const owners = ['Squat', 'Bench', 'Deadlift', 'Squat'];
  workout.prepItems.forEach((item, itemIndex) => {
    const section = selectLift(owners[itemIndex]);
    const button = screen.getByRole('button', { name: t[item.labelKey], exact: true });
    expect(button).toHaveTextContent(item.prescription);
    expect(button).toBeEnabled();
    expect(section).toContainElement(button);
    const warmup = within(section).getByTestId('warmup-row-0');
    expect(button.compareDocumentPosition(warmup) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    fireEvent.click(button);
    expect(handlers.onTogglePrepItem).toHaveBeenLastCalledWith(itemIndex);
  });
  expect(screen.getByRole('button', { name: t.prepBodyweightSquats, exact: true }).style.animation)
    .toContain('kelaniActiveWorkoutCirclePulse');
  for (const [lift, name] of [['Bench', t.prepBandPullApart], ['Deadlift', t.prepHipHinges]]) {
    selectLift(lift);
    const animation = screen.getByRole('button', { name, exact: true }).style.animation;
    expect(animation.includes('kelaniActiveWorkoutCirclePulse')).toBe(type === 'training');
  }
});

test.each(preparationContexts)('preparation off adds no controls or completion steps in $language ($type)', ({ language, type }) => {
  const t = translations[language];
  const generated = generateWorkoutsForTrainingModel('smart', {
    programProfile: 'kelaniSbd',
    squat: 100,
    bench: 70,
    deadlift: 120,
    history: [],
    currentIndex: 0,
    currentCycle: 1,
    preparationMode: 'off',
    accessoryMode: 'off',
    cooldownMode: 'off',
    skipMeetProjectionSimulation: true,
  }).find(workout => workout.type === type);
  expect(generated).toBeTruthy();
  expect(generated.lifts.length).toBeGreaterThan(1);

  const completedSets = {
    ...generated,
    lifts: generated.lifts.map(block => ({
      ...block,
      warmups: block.warmups.map(set => ({ ...set, done: true })),
      sets: block.sets.map(set => ({ ...set, done: true })),
    })),
  };
  const handlers = renderCurrentWorkout(completedSets, { t });

  generated.lifts.forEach(block => {
    expect(block.prepItems).toEqual([]);
    generatePrepItems(block.lift).forEach(item => {
      expect(screen.queryByRole('button', {
        name: t[item.labelKey], exact: true,
      })).not.toBeInTheDocument();
    });
  });
  const completeButton = screen.getByRole('button', {
    name: t.completeWorkout, exact: true,
  });
  expect(completeButton).toBeEnabled();
  expect(completeButton).toHaveAttribute('data-dynamic-focus', 'true');
  fireEvent.click(completeButton);
  expect(handlers.onComplete).toHaveBeenCalledTimes(1);
  expect(handlers.onTogglePrepItem).not.toHaveBeenCalled();
});

test('preparation remains read-only for a completed or future workout', () => {
  const handlers = renderCurrentWorkout({
    number: 2,
    type: 'meet',
    prepItems: generateSmartWorkoutPrepItems(['Squat', 'Bench', 'Deadlift']),
    lifts: ['Squat', 'Bench', 'Deadlift'].map(lift => ({
      lift,
      prepItems: [],
      warmups: [],
      sets: [{ labelKey: 'opener', weight: 60, reps: 1, done: false }],
    })),
  }, { isReadOnly: true });

  const button = screen.getByRole('button', { name: translations.en.prepHipHinges, exact: true });
  expect(button).toBeDisabled();
  fireEvent.click(button);
  expect(handlers.onTogglePrepItem).not.toHaveBeenCalled();
});

function useThreeSetActions({ onRestore, onMissed, onEdit }) {
  fireEvent.click(screen.getByRole('button', {
    name: translations.en.restoreOriginalWeight,
  }));
  expect(onRestore).toHaveBeenCalledTimes(1);

  fireEvent.click(screen.getByRole('button', {
    name: translations.en.markSetFailed,
  }));
  expect(onMissed).toHaveBeenCalledTimes(1);

  fireEvent.click(screen.getByRole('button', { name: translations.en.edit }));
  const input = screen.getByRole('textbox');
  fireEvent.change(input, { target: { value: '105' } });
  fireEvent.keyDown(input, { key: 'Enter' });
  expect(onEdit).toHaveBeenCalledTimes(1);
}

test('all three actions are usable on an ordinary flat workout set', () => {
  const handlers = renderCurrentWorkout({
    number: 1,
    type: 'training',
    lift: 'Squat',
    prepItems: [],
    warmups: [],
    sets: [{
      weight: 100,
      originalWeight: 100,
      pct: 0.75,
      originalPct: 0.75,
      reps: 3,
      done: false,
      failed: false,
      skipped: false,
    }],
    accessories: [],
    cooldownItems: [],
  });

  useThreeSetActions({
    onRestore: handlers.onRestoreSetWeight,
    onMissed: handlers.onMarkSetFailed,
    onEdit: handlers.onWeightChange,
  });
  expect(handlers.onRestoreSetWeight).toHaveBeenCalledWith(0);
  expect(handlers.onMarkSetFailed).toHaveBeenCalledWith(0);
  expect(handlers.onWeightChange).toHaveBeenCalledWith('set', 0, 105);
});

test.each([
  ['ordinary Smart Training', 'training'],
  ['meet day', 'meet'],
])('all three actions are usable on the active set during %s', (_, type) => {
  const handlers = renderCurrentWorkout({
    number: 1,
    type,
    smartDayType: type === 'meet' ? 'meet' : 'training',
    lifts: [{
      lift: 'Squat',
      prepItems: [],
      warmups: [{ weight: 20, reps: 5, done: true }],
      sets: [{
        labelKey: type === 'meet' ? 'opener' : 'topTriple',
        weight: 100,
        originalWeight: 100,
        pct: type === 'meet' ? 0.9 : 0.75,
        originalPct: type === 'meet' ? 0.9 : 0.75,
        reps: type === 'meet' ? 1 : 3,
        done: false,
        failed: false,
        skipped: false,
      }],
    }],
    accessories: [],
    cooldownItems: [],
  });

  useThreeSetActions({
    onRestore: handlers.onRestoreLiftBlockSetWeight,
    onMissed: handlers.onMarkLiftBlockSetFailed,
    onEdit: handlers.onLiftBlockWeightChange,
  });
  expect(handlers.onRestoreLiftBlockSetWeight).toHaveBeenCalledWith(0, 0);
  expect(handlers.onMarkLiftBlockSetFailed).toHaveBeenCalledWith(0, 0);
  expect(handlers.onLiftBlockWeightChange).toHaveBeenCalledWith(0, 0, 105);
});

test('all three actions are usable on a weighted accessory set', () => {
  const handlers = renderCurrentWorkout({
    number: 1,
    type: 'training',
    lift: 'Bench',
    prepItems: [],
    warmups: [],
    sets: [{ weight: 70, reps: 3, done: true, skipped: false }],
    accessories: [{
      name: 'Row',
      reps: 10,
      weights: [40],
      originalWeights: [40],
      done: [false],
      failed: [false],
      skipped: [false],
    }],
    cooldownItems: [],
  });

  fireEvent.click(screen.getByRole('button', {
    name: translations.en.restoreOriginalWeight,
  }));
  expect(handlers.onRestoreAccessoryWeight).toHaveBeenCalledWith(0, 0);

  fireEvent.click(screen.getByRole('button', {
    name: translations.en.markSetFailed,
  }));
  expect(handlers.onMarkAccessorySetFailed).toHaveBeenCalledWith(0, 0);

  fireEvent.click(screen.getByRole('button', { name: translations.en.edit }));
  const input = screen.getByRole('spinbutton');
  fireEvent.change(input, { target: { value: '35' } });
  fireEvent.keyDown(input, { key: 'Enter' });
  expect(handlers.onAccessoryWeightChange).toHaveBeenCalledWith(0, 0, 35);
});

const rowContexts = ['nl', 'en', 'ca'].flatMap(language =>
  ['kg', 'lb'].flatMap(weightUnit =>
    ['normal', 'light'].map(accessoryIntensity => ({ language, weightUnit, accessoryIntensity }))
  )
);

test.each(rowContexts)(
  'generated $accessoryIntensity Row has four translated sets and usable actions ($language, $weightUnit)',
  ({ language, weightUnit, accessoryIntensity }) => {
    const t = translations[language];
    const row = generateAccessoriesForWorkout({
      type: 'training', lift: 'Bench', accessoryIntensity,
    }, {
      accessoryMode: 'standard', oneRMs: { Squat: 100, Bench: 70, Deadlift: 120 }, smart: true,
    }).find(item => item.key === 'row');
    const onToggle = jest.fn();
    const onEditAll = jest.fn();
    const onRestoreAll = jest.fn();
    const onMarkFailed = jest.fn();
    render(
      <AccessoryGroup
        acc={row}
        accIndex={0}
        isActiveGroup
        isReadOnly={false}
        hasMoreAccessoryWork={false}
        onToggle={onToggle}
        onEditAll={onEditAll}
        onRestoreAll={onRestoreAll}
        onMarkFailed={onMarkFailed}
        renderTimer={() => null}
        t={t}
        weightUnit={weightUnit}
      />
    );

    expect(screen.getByTestId('workout-accessory-label')).toHaveTextContent(t.accessoryRow);
    const items = screen.getAllByTestId(/workout-accessory-set-item-/);
    expect(items).toHaveLength(4);
    items.forEach((item, index) => {
      expect(within(item).getByText(formatWeightFromKg(row.weights[index], weightUnit))).toBeInTheDocument();
      expect(within(item).getByText(String(row.reps))).toBeInTheDocument();
      fireEvent.click(within(item).getByRole('button'));
      expect(onToggle).toHaveBeenLastCalledWith(index);
    });
    fireEvent.click(screen.getByRole('button', { name: t.restoreOriginalWeight }));
    expect(onRestoreAll).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: t.markSetFailed }));
    expect(onMarkFailed).toHaveBeenCalledWith(0);
    fireEvent.click(screen.getByRole('button', { name: t.edit }));
    const input = screen.getByRole('spinbutton');
    fireEvent.change(input, { target: { value: '25' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onEditAll).toHaveBeenCalledWith(displayWeightToKg(25, weightUnit));
  }
);

test('group editing starts from the current open work-set weight', () => {
  const onEditAll = jest.fn();
  render(
    <BackoffGroup
      entries={[
        { index: 0, set: { weight: 100, originalWeight: 100, reps: 4, done: true } },
        { index: 1, set: { weight: 90.5, originalWeight: 100, reps: 4, done: false } },
      ]}
      activeIndex={1}
      isReadOnly={false}
      onToggle={jest.fn()}
      onEditAll={onEditAll}
      onRestoreAll={jest.fn()}
      onMarkFailed={jest.fn()}
      renderTimer={() => null}
      t={translations.en}
      lift="Squat"
    />
  );

  fireEvent.click(screen.getByRole('button', { name: translations.en.edit }));
  const input = screen.getByRole('spinbutton');
  expect(input).toHaveAttribute('step', '0.5');
  expect(input).toHaveValue(90.5);
  fireEvent.change(input, { target: { value: '85.5' } });
  fireEvent.keyDown(input, { key: 'Enter' });
  expect(onEditAll).toHaveBeenCalledWith(85.5);
});

test('accessory editing starts from the current open accessory-set weight', () => {
  const onEditAll = jest.fn();
  render(
    <AccessoryGroup
      acc={{
        name: 'Row',
        reps: 10,
        weights: [40, 35.5],
        originalWeights: [40, 40],
        done: [true, false],
        failed: [false, false],
        skipped: [false, false],
      }}
      accIndex={0}
      isActiveGroup
      isReadOnly={false}
      hasMoreAccessoryWork
      onToggle={jest.fn()}
      onEditAll={onEditAll}
      onRestoreAll={jest.fn()}
      onMarkFailed={jest.fn()}
      renderTimer={() => null}
      t={translations.en}
    />
  );

  fireEvent.click(screen.getByRole('button', { name: translations.en.edit }));
  const input = screen.getByRole('spinbutton');
  expect(input).toHaveAttribute('step', '0.5');
  expect(input).toHaveValue(35.5);
  fireEvent.change(input, { target: { value: '30.5' } });
  fireEvent.keyDown(input, { key: 'Enter' });
  expect(onEditAll).toHaveBeenCalledWith(30.5);
});

test('a set editor accepts a decimal comma and reopens a half-kilogram load accurately', () => {
  const onWeightChange = jest.fn();
  render(<SetRow set={{ weight: 104, reps: 1 }} index={0} isActive
    onWeightChange={onWeightChange} t={translations.nl} lift="Bench" />);
  expect(screen.getByText(/104 kg/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: translations.nl.edit }));
  const input = screen.getByRole('textbox');
  expect(input).toHaveValue('104');
  fireEvent.change(input, { target: { value: '104,5' } });
  fireEvent.keyDown(input, { key: 'Enter' });
  expect(onWeightChange).toHaveBeenCalledWith(104.5);
});

test('adjusted sets use orange labels and circles with black reps when completed', () => {
  const view = renderCurrentWorkout({
    number: 1, type: 'training', lift: 'Squat',
    sets: [
      { labelKey: 'topSet', weight: 100, originalWeight: 95, pct: 0.9, reps: 5, done: true },
      { labelKey: 'topSet', weight: 90, pct: 0.8, reps: 4, plannedReps: 5, done: true },
      { labelKey: 'backoff', weight: 80, weightLimitPrescription: { weight: 85, reps: 5 }, pct: 0.7, reps: 6, done: false },
    ],
    warmups: [], prepItems: [],
    accessories: [{ name: 'Row', sets: 2, reps: 10, weights: [20, 25], originalWeights: [20, 30], done: [true, false], completedReps: [9, null] }],
  });
  fireEvent.click(screen.getByRole('button', { name: 'Row' }));
  const valueForCount = count => screen.getAllByTestId('workout-circle-reps')
    .find(element => element.firstChild.textContent === count);
  const buttonForCount = count => valueForCount(count).closest('button');
  for (const count of ['4', '9']) {
    expect(buttonForCount(count)).toHaveStyle({ color: '#000', background: '#f39c12' });
    const arrow = within(buttonForCount(count)).getByRole('img', { name: translations.en.workoutRepsAdjusted });
    expect(arrow).toHaveTextContent('↓');
    expect(arrow.style.fontSize).toBe('1.2em');
    expect(arrow).toHaveStyle('font-weight: 900');
  }
  expect(screen.getAllByRole('img', { name: translations.en.workoutWeightAdjusted }).map(marker => marker.textContent))
    .toEqual(['↑', '↓']);
  for (const weight of ['100 kg', '90 kg', '80 kg']) {
    expect(screen.getByText(weight).closest('[data-workout-circle-item]').firstElementChild).toHaveStyle({ color: '#f39c12' });
  }
  expect(screen.getByText('20 kg').closest('[data-workout-circle-item]').firstElementChild).toHaveStyle({ color: '#f39c12' });
  const limitArrow = screen.getByRole('img', { name: translations.en.weightLimitAdjusted });
  expect(limitArrow).toHaveTextContent('↓');
  expect(limitArrow.style.fontSize).toBe('1.2em');
  expect(limitArrow).toHaveStyle('font-weight: 900');
  expect(within(buttonForCount('4')).getByTestId('workout-circle-status')).toHaveTextContent('✓');
  expect(within(buttonForCount('9')).getByTestId('workout-circle-status')).toHaveTextContent('✓');
  view.rerenderWorkout({
    number: 1, type: 'training', lift: 'Squat', warmups: [], prepItems: [], accessories: [],
    sets: [{ labelKey: 'topSet', weight: 100, pct: 0.9, reps: 0, plannedReps: 5, done: true, failed: true, skipped: true }],
  });
  expect(buttonForCount('0')).toHaveStyle({ background: FAILED_SET_COLOR });
  expect(within(buttonForCount('0')).getByTestId('workout-circle-status')).toHaveTextContent('✕');
});

test.each(['nl', 'en', 'ca'])('warm-up uses the work-set editor and matching action circles in %s', language => {
  const t = translations[language];
  const onWarmupWeight = vi.fn();
  const onSkip = vi.fn();
  render(<WarmupGrid warmups={[{ weight: 20, reps: 5 }]} referenceSets={[{ weight: 100 }]}
    lift="Squat" activeIndex={0} t={t} onWarmupWeight={onWarmupWeight} onSkip={onSkip} />);
  const circle = screen.getByTestId('workout-circle-reps').closest('button');
  for (const caption of [t.actionEdit, t.actionRestore, t.actionSkip]) {
    const button = screen.getByText(caption).parentElement.querySelector('button');
    expect(button.style.width).toBe(circle.style.width);
    expect(button.style.height).toBe(circle.style.height);
    expect(button.style.borderRadius).toBe(circle.style.borderRadius);
  }
  fireEvent.click(screen.getByRole('button', { name: t.edit }));
  const input = screen.getByRole('textbox');
  fireEvent.change(input, { target: { value: '32,5' } });
  fireEvent.keyDown(input, { key: 'Enter' });
  expect(onWarmupWeight).toHaveBeenCalledWith(0, 32.5);
  fireEvent.click(screen.getByRole('button', { name: t.restoreOriginalWeight }));
  expect(onWarmupWeight).toHaveBeenLastCalledWith(0, null);
  fireEvent.click(screen.getByRole('button', { name: t.skipWarmup }));
  expect(onSkip).toHaveBeenCalledWith(0);
});

test('four squat preparations stay together and two bench preparations share the warm-up row', () => {
  const block = (lift, count) => ({
    lift, warmups: Array.from({ length: count }, () => ({ done: lift === 'Squat', weight: 20, reps: 5 })),
    sets: Array.from({ length: 4 }, () => ({ done: lift === 'Squat', weight: 70, reps: 5 })),
  });
  const prep = (lift, names) => names.map(labelKey => ({ lift, labelKey, done: true, prescription: '2×5' }));
  renderCurrentWorkout({
    type: 'training', number: 1, lifts: [block('Squat', 4), block('Bench', 2)],
    prepItems: [...prep('Squat', ['catCamel', 'birdDog', 'prepGluteBridges', 'prepBodyweightSquats']),
      ...prep('Bench', ['prepBandPullApart', 'prepBandExternalRotation'])],
  }, { t: translations.nl });
  fireEvent.click(screen.getByTestId('workout-lift-Squat').querySelector('button[aria-expanded]'));
  const [squat, bench] = screen.getAllByRole('region', { name: translations.nl.prepTitle });
  expect(squat.querySelectorAll('[data-workout-circle-item]')).toHaveLength(4);
  expect(squat.closest('.mixed-preparation')).toBeNull();
  const row = bench.closest('.mixed-preparation');
  expect(row.querySelectorAll('[data-workout-circle-item]')).toHaveLength(4);
  expect(within(row).getByTestId('warmup-row-1')).toBeInTheDocument();
  const actions = within(screen.getByTestId('workout-lift-grid-1')).getByTestId('workout-set-action-grid');
  expect(row).not.toContainElement(actions);
  expect(actions.style.order).toBe('1');
});

test('skip targets the current preparation or cooldown and preserves effort and undo', () => {
  const t = translations.nl;
  const prep = { lift: 'Bench', labelKey: 'prepBandPullApart', prescription: '2×20' };
  const walk = { labelKey: 'walk', prescription: '1×300', durationSeconds: 300 };
  const workout = {
    type: 'training', number: 1, prepItems: [{ ...prep, labelKey: 'birdDog', done: true }, prep],
    lifts: [{ lift: 'Bench', warmups: [{ weight: 20, reps: 5 }], sets: [{ weight: 70, reps: 5 }] }],
    cooldownItems: [walk],
  };
  const view = renderCurrentWorkout(workout, { t });
  const skip = () => fireEvent.click(screen.getByRole('button', { name: t.actionSkip }));
  skip();
  expect(view.onTogglePrepItem).toHaveBeenCalledWith(1, true);
  const skipped = toggleChecklistItem(prep, true);
  const next = { ...workout, prepItems: [workout.prepItems[0], skipped],
    lifts: [{ lift: 'Bench', warmups: [{ weight: 20, reps: 5, done: true }], sets: [{ weight: 70, reps: 5, done: true }] }] };
  expect(mergeWorkoutPrepItems(JSON.parse(JSON.stringify(next)), workout)[1]).toMatchObject({ done: true, skipped: true });
  view.rerenderWorkout(next);
  skip();
  expect(view.onToggleCooldownItem).toHaveBeenCalledWith(0, true);
  const finished = { ...next, cooldownItems: [toggleChecklistItem(walk, true)] };
  view.rerenderWorkout(finished);
  expect(resolveWorkoutEffortForCompletion(finished, 'good')).toBe('good');
  expect(screen.queryByRole('button', { name: t.actionSkip })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: t.cooldownTitle }));
  fireEvent.click(screen.getByRole('button', { name: t.walk }));
  expect(view.onToggleCooldownItem).toHaveBeenLastCalledWith(0);
  expect(toggleChecklistItem(skipped)).toMatchObject({ done: false, skipped: false });
  expect(toggleChecklistItem(toggleChecklistItem(prep))).toMatchObject({ done: false, skipped: false });
});

test.each(['nl', 'en', 'ca'])('restart requires explicit confirmation in %s', language => {
  const t = translations[language];
  const restart = jest.fn();
  const renderActions = readOnly => <WorkoutActions workout={{ sets: [{ done: true }] }}
    t={t} isReadOnly={readOnly} onRestart={restart}><button>{t.completeWorkout}</button></WorkoutActions>;
  const view = render(renderActions(false));
  const row = screen.getByTestId('workout-actions');
  expect(row).toHaveClass('kelani-button-grid');
  const open = () => fireEvent.click(within(row).getByRole('button', { name: t.restartWorkout }));
  open();
  const dialog = screen.getByRole('alertdialog');
  expect(dialog).toHaveTextContent(t.restartWarning);
  const actions = within(dialog).getAllByRole('button');
  expect(actions.map(action => action.textContent)).toEqual([t.cancel, t.confirmRestart]);
  expect(actions[0]).toHaveFocus();
  fireEvent(window, new Event('kelani-data-back', { cancelable: true }));
  expect(screen.queryByRole('alertdialog')).toBeNull();
  expect(restart).not.toHaveBeenCalled();
  open();
  fireEvent.click(screen.getByText(t.cancel));
  open();
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(screen.queryByRole('alertdialog')).toBeNull();
  expect(restart).not.toHaveBeenCalled();
  open();
  fireEvent.click(within(screen.getByRole('alertdialog')).getByText(t.confirmRestart));
  expect(restart).toHaveBeenCalledTimes(1);
  view.rerender(renderActions(true));
  expect(screen.queryByRole('button', { name: t.restartWorkout })).toBeNull();
});

test('editing the third warm-up keeps both fields open and saves weight and reps together', () => {
  const t = translations.nl;
  const onWarmupWeight = vi.fn();
  render(<WarmupGrid warmups={[{ weight: 20, reps: 5, done: true }, { weight: 60, reps: 5, done: true },
    { weight: 100, reps: 3 }]} referenceSets={[{ weight: 140 }]} lift="Squat"
    activeIndex={2} t={t} onWarmupWeight={onWarmupWeight} onSkip={vi.fn()} />);
  fireEvent.click(screen.getByRole('button', { name: t.edit }));
  const weight = screen.getByRole('textbox');
  fireEvent.change(weight, { target: { value: '85,5' } });
  fireEvent.blur(weight);
  expect(onWarmupWeight).not.toHaveBeenCalled();
  const reps = screen.getByLabelText(t.reps);
  expect(reps).toHaveValue(3);
  for (const value of ['0', '-1', '1.5', '']) {
    fireEvent.change(reps, { target: { value } });
    expect(screen.getByText(t.save)).toBeDisabled();
  }
  fireEvent.change(reps, { target: { value: '4' } });
  fireEvent.click(screen.getByText(t.save));
  expect(onWarmupWeight).toHaveBeenCalledWith(2, 85.5, 4);
  expect(onWarmupWeight).toHaveBeenCalledTimes(1);
});

test('editing only the current accessory reps leaves the remaining weights untouched', () => {
  const t = translations.en;
  const handlers = renderCurrentWorkout({
    type: 'training', number: 1, lift: 'Squat', warmups: [], sets: [{ done: true, reps: 3, weight: 100 }],
    accessories: [{ key: 'row', name: 'Row', weights: [30, 35, 40], reps: 10, done: [true, false, false] }],
    cooldownItems: [],
  });
  fireEvent.click(screen.getByRole('button', { name: t.edit }));
  fireEvent.change(screen.getByLabelText(t.reps), { target: { value: '12' } });
  fireEvent.click(screen.getByText(t.save));
  expect(handlers.onAccessoryWeightChange).toHaveBeenCalledTimes(1);
  expect(handlers.onAccessoryWeightChange).toHaveBeenCalledWith(0, 1, 35, 12);
});

test.each(['en', 'nl', 'ca'])('completion stays first as the workout progresses in %s', language => {
  const t = translations[language];
  const actions = done => <WorkoutActions workout={{ type: 'training', lifts: [
    { lift: 'Squat', warmups: [{ done: true }], sets: [{ done }] },
  ] }} t={t} smartModel canChangeReturnTraining onChooseReturnTraining={vi.fn()}
    onRestart={vi.fn()} onSaveSetup={vi.fn()}><WorkoutCompletionButton>{t.completeWorkout}</WorkoutCompletionButton></WorkoutActions>;
  const view = render(actions(false));
  const row = screen.getByTestId('workout-actions');
  expect(within(row).getAllByRole('button').map(button => button.textContent))
    .toEqual([t.footerComplete, t.footerLoad, t.footerOptions]);
  view.rerender(actions(true));
  expect(within(row).getAllByRole('button').map(button => button.textContent))
    .toEqual([t.footerComplete, t.footerOptions]);
  expect(within(row).getByRole('button', { name: t.completeWorkout }).querySelector('svg')).toBeTruthy();
});

test.each([true, false])('Smart accessories can alternate after main work (multiple lifts: %s)', multi => {
  const onToggleAccessorySet = jest.fn();
  const onMarkAccessorySetFailed = jest.fn();
  const view = (done, second = [false, false], isReadOnly = false, trainingModel = 'smart') => {
    const block = { lift: 'Squat', warmups: [], sets: [{ labelKey: 'topSet', weight: 100, reps: 5, done }] };
    const workout = {
      number: 1, type: 'training', ...(multi ? { lifts: [block] } : block),
      accessories: ['Row', 'Curl'].map((name, i) => ({
        name, key: name, sets: 2, reps: 8, weights: [20, 20], done: i ? second : [false, false],
      })),
    };
    return <CurrentWorkout {...{ trainingModel, workout, isReadOnly, onToggleAccessorySet, onMarkAccessorySetFailed }}
      currentCycle={1} totalWorkouts={1} t={translations.en} />;
  };
  const { rerender } = render(view(false));
  const circle = (name, n) => screen.getByRole('button', { name: new RegExp('^' + name + ' ' + n + ':') });
  const curl = () => screen.getByRole('button', { name: 'Curl' });
  expect(curl()).toHaveAttribute('aria-expanded', 'false');
  fireEvent.click(curl());
  expect(circle('Curl', 1)).toBeDisabled();
  rerender(view(true));
  expect(circle('Curl', 2)).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Curl' }));
  expect(onToggleAccessorySet).not.toHaveBeenCalled();
  expect(screen.getByRole('button', { name: 'Curl' })).toHaveAttribute('aria-pressed', 'true');
  fireEvent.click(circle('Curl', 1));
  expect(onToggleAccessorySet).toHaveBeenCalledWith(1, 0);
  rerender(view(true, [true, false]));
  expect(circle('Curl', 2)).toBeEnabled();
  fireEvent.click(screen.getByRole('button', { name: 'Row' }));
  fireEvent.click(circle('Row', 1));
  expect(onToggleAccessorySet).toHaveBeenLastCalledWith(0, 0);
  rerender(view(true, [false, false], true));
  fireEvent.click(curl());
  expect(circle('Curl', 1)).toBeDisabled();
  rerender(view(true, [false, false], false, 'classic'));
  expect(circle('Curl', 1)).toBeDisabled();
});

test('Smart cards follow the active lift and allow inspecting future sets without logging them', () => {
  const workout = done => ({
    number: 1, type: 'training',
    lifts: ['Squat', 'Bench'].map((lift, i) => ({
      lift, warmups: [], sets: [{ reps: 5, weight: 60, done: !i && done }],
    })),
  });
  const view = renderCurrentWorkout(workout(false));
  const card = lift => screen.getByTestId('workout-lift-' + lift).querySelector('button[aria-expanded]');
  expect(card('Squat')).toHaveAttribute('aria-expanded', 'true');
  expect(card('Bench')).toHaveAttribute('aria-expanded', 'false');
  expect(screen.getByTestId('workout-lift-Bench')).toHaveTextContent('1×5×60 kg');
  fireEvent.click(card('Bench'));
  expect(card('Bench')).toHaveAttribute('aria-expanded', 'true');
  expect(view.onToggleMeetSet).not.toHaveBeenCalled();
  fireEvent.click(card('Bench'));
  view.rerenderWorkout(workout(true));
  expect(card('Squat')).toHaveAttribute('aria-expanded', 'false');
  expect(card('Squat')).toHaveTextContent('1/1');
  expect(card('Bench')).toHaveAttribute('aria-expanded', 'true');
});

test('a rest timer stays visible during the handoff between Smart cards', () => {
  const workout = { type: 'training', number: 1, lifts: ['Squat', 'Bench'].map((lift, index) => ({
    lift, warmups: [], sets: [{ labelKey: 'topSet', reps: 5, weight: 60, done: index === 0 }],
  })) };
  const timer = { id: 1, seconds: 60, endTime: Date.now() + 60000,
    placement: { workoutNumber: 1, type: 'meetSet', liftIndex: 0, index: 0 } };
  const skipRest = vi.fn();
  const logSet = vi.fn();
  const view = current => <CurrentWorkout onSkipTimer={skipRest} onToggleMeetSet={logSet} trainingModel="smart" workout={workout} t={translations.en}
    currentCycle={1} totalWorkouts={1} timer={current} setTimer={vi.fn()} />;
  const { rerender } = render(view(timer));
  const card = lift => screen.getByTestId('workout-lift-' + lift).querySelector('button[aria-expanded]');
  expect(card('Bench')).toHaveAttribute('aria-expanded', 'true');
  expect(screen.getByText(/^(1:00|0:59)$/)).toBeVisible();
  const bar = screen.getByRole('progressbar');
  const list = screen.getByTestId('screen-scroll-content');
  const countdown = screen.getByRole('button', { name: translations.en.pauseRest }).parentElement;
  expect(countdown.nextElementSibling).toBe(bar);
  expect(list).not.toContainElement(countdown);
  fireEvent.scroll(list, { target: { scrollTop: 400 } });
  expect(countdown).toBeVisible();
  const skip = screen.getByRole('button', { name: translations.en.skipRest });
  expect(skip.previousElementSibling).toHaveAccessibleName(translations.en.pauseRest);
  expect(skip.nextElementSibling).toHaveAccessibleName(translations.en.extendRest);
  fireEvent.click(skip);
  expect(skipRest).toHaveBeenCalledOnce();
  expect(logSet).not.toHaveBeenCalled();
  expect(workout.lifts[1].sets[0].done).toBe(false);
  rerender(view({ ...timer, placement: { ...timer.placement, workoutNumber: 2 } }));
  expect(screen.queryByRole('button', { name: translations.en.pauseRest })).toBeNull();
  rerender(view(null));
  expect(card('Squat')).toHaveAttribute('aria-expanded', 'false');
  expect(card('Bench')).toHaveAttribute('aria-expanded', 'true');
});

test.each([true, false])('Smart card counts every circle once, including skips (multi: %s)', multi => {
  const workout = count => {
    const squat = { lift: 'Squat',
      warmups: [{ weight: 20, reps: 5, done: count >= 5 }],
      sets: [1, 3].map((reps, i) => ({ weight: 40, reps, done: count >= 6 + i })),
    };
    const prepItems = ['catCamel', 'birdDog', 'prepGluteBridges', 'prepBodyweightSquats']
      .map((labelKey, i) => ({ labelKey, lift: 'Squat', prescription: '2×5', done: i < count, skipped: i === 1 && count > 1 }));
    if (multi) prepItems.push({ lift: 'Bench', labelKey: 'prepBandPullApart', prescription: '2×10', done: false });
    return { number: 1, type: 'training', prepItems, ...(multi ? { lifts: [squat, {
      lift: 'Bench', warmups: [{ weight: 20, reps: 5 }], sets: [{ weight: 30, reps: 5 }],
    }] } : squat) };
  };
  const view = renderCurrentWorkout(workout(0));
  for (const count of [0, 1, 2, 4, 5, 6, 7, 6]) {
    view.rerenderWorkout(workout(count));
    expect(screen.getByRole('button', { name: 'Squat', expanded: count < 7 })).toHaveTextContent(count + '/7');
    if (multi) expect(screen.getByTestId('workout-lift-Bench')).toHaveTextContent('0/3');
  }
});

test('Smart lift selection can resume a partial lift without moving its running timer', () => {
  const day = { type: 'training', number: 1, lifts: ['Squat', 'Bench', 'Deadlift'].map((lift, i) => ({
    lift, warmups: [], sets: [0, 1].map(j => ({ labelKey: 'workSets', reps: 5, weight: 60, done: !i && !j })),
  })) };
  const timer = { id: 2, seconds: 60, endTime: Date.now() + 60000,
    placement: { workoutNumber: 1, type: 'meetSet', liftIndex: 0, index: 0 } };
  const props = { trainingModel: 'smart', workout: day, t: translations.en, timer, setTimer: vi.fn(),
    currentCycle: 1, totalWorkouts: 3, onToggleMeetSet: vi.fn() };
  const view = render(<CurrentWorkout {...props} />);
  const section = lift => within(screen.getByTestId('workout-lift-' + lift));
  const select = lift => fireEvent.click(section(lift).getByRole('button', { name: lift }));
  const circle = (lift, index) => section(lift).getAllByTestId('workout-circle-reps')[index].closest('button');
  select('Bench');
  expect(props.onToggleMeetSet).not.toHaveBeenCalled();
  expect(circle('Bench', 0)).toBeEnabled();
  expect(circle('Bench', 1)).toBeDisabled();
  expect(circle('Squat', 1)).toBeDisabled();
  const clock = screen.getByText(/^(1:00|0:59)$/);
  expect(screen.getByRole('progressbar').parentElement).toContainElement(clock);
  fireEvent.click(circle('Bench', 0));
  expect(props.onToggleMeetSet).toHaveBeenLastCalledWith(1, 0);
  day.lifts[1].sets[0].done = true;
  view.rerender(<CurrentWorkout {...props} />);
  select('Squat');
  expect(circle('Squat', 1)).toBeEnabled();
  select('Bench');
  expect(circle('Bench', 1)).toBeEnabled();
  day.lifts[1].sets[1].done = true;
  view.rerender(<CurrentWorkout {...props} />);
  expect(circle('Squat', 1)).toBeEnabled();
  expect(screen.getByText(/^(1:00|0:59)$/)).toBe(clock);
  expect(props.setTimer).not.toHaveBeenCalled();
  expect(screen.getByRole('button', { name: translations.en.completeWorkout })).toBeDisabled();
});

test('accessory rest stays above the list when its exercise changes position', () => {
  const timer = { id: 17, seconds: 60, endTime: Date.now() + 60000,
    placement: { workoutNumber: 1, type: 'accessory', accIndex: 0, accessoryKey: 'Row', index: 1 } };
  const view = names => <CurrentWorkout trainingModel="smart" currentCycle={1} totalWorkouts={1}
    t={translations.en} timer={timer} setTimer={vi.fn()} workout={{
      number: 1, type: 'training', lifts: [{ lift: 'Squat', warmups: [], sets: [{ reps: 1, weight: 60, done: true }] }],
      accessories: names.map(name => ({ name, key: name, reps: 8, weights: [20, 20], done: [name === 'Row', name === 'Row'] })),
    }} />;
  const { rerender } = render(view(['Row', 'Curl']));
  const clock = screen.getByText(/^(1:00|0:59)$/);
  expect(screen.getByRole('progressbar').parentElement).toContainElement(clock);
  const row = () => screen.getByRole('button', { name: 'Row' });
  expect(row()).toHaveAttribute('aria-expanded', 'true');
  rerender(view(['Curl', 'Row']));
  expect(row()).toHaveAttribute('aria-expanded', 'true');
  fireEvent.click(row());
  expect(row()).toHaveAttribute('aria-expanded', 'false');
  expect(screen.getByText(/^(1:00|0:59)$/)).toBe(clock);
  expect(screen.getByTestId('screen-scroll-content')).not.toContainElement(clock);
});

test.each(['nl', 'en', 'ca'])('Deadlift preparation uses the library names on circles and in help (%s)', language => {
  const t = translations[language];
  const keys = ['prepBracingBreaths', 'prepHipHinges'];
  renderCurrentWorkout({
    type: 'training', number: 1,
    lifts: [{ lift: 'Deadlift', warmups: [{ weight: 20, reps: 5 }], sets: [{ weight: 60, reps: 5 }] }],
    prepItems: keys.map(labelKey => ({ labelKey, prescription: '1×10', done: false })),
  }, { t });
  for (const key of keys) {
    const info = screen.getByRole('button', { name: t[key] + ' · ' + t.exerciseInfo });
    const label = info.cloneNode(true);
    label.querySelector('[aria-hidden=true]').remove();
    expect(label.textContent.trim()).toBe(t[key]);
    fireEvent.click(info);
    expect(screen.getByRole('heading', { name: t[key] })).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: t.close }));
  }
});

test('switching from Deadlift to Squat follows the Squat order and logs original preparation indices', () => {
  const t = translations.nl;
  const entries = keys => keys.map(key => ({ key, sets: 1, reps: 8 }));
  const byLift = {
    Deadlift: entries(['birdDog', 'prepBracingBreaths', 'catCamel']),
    Squat: entries(['prepGluteBridges', 'catCamel', 'prepBodyweightSquats', 'birdDog']),
  };
  const workoutSetup = { preparation: { enabled: true, byLift } };
  const lifts = ['Deadlift', 'Squat'].map(lift => ({
    lift, warmups: [{ weight: 20, reps: 5 }], sets: [{ weight: 60, reps: 5 }],
  }));
  const prepItems = generateSmartWorkoutPrepItems(lifts, 'basicFirst', workoutSetup);
  const onTogglePrepItem = vi.fn();
  const view = () => <CurrentWorkout trainingModel="smart" workoutSetup={workoutSetup} t={t}
    currentCycle={1} totalWorkouts={1} onTogglePrepItem={onTogglePrepItem}
    workout={{ type: 'training', number: 1, lifts, prepItems }} />;
  const { rerender } = render(view());
  const choose = lift => fireEvent.click(screen.getByTestId('workout-lift-' + lift).querySelector('button[aria-expanded]'));
  function verify(lift, firstOpen) {
    const region = within(screen.getByTestId('workout-lift-' + lift)).getByRole('region', { name: t.prepTitle });
    const circles = byLift[lift].map(({ key }) => within(region).getByRole('button', { name: t[key] }));
    circles.slice(1).forEach((circle, i) => {
      expect(circles[i].compareDocumentPosition(circle) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });
    expect(circles[firstOpen].style.animation).toContain('kelaniActiveWorkoutCirclePulse');
    return circles;
  }
  verify('Deadlift', 0);
  choose('Squat');
  verify('Squat', 0);
  choose('Deadlift');
  verify('Deadlift', 0);
  choose('Squat');
  prepItems.find(item => item.labelKey === 'prepGluteBridges').done = true;
  rerender(view());
  fireEvent.click(verify('Squat', 1)[1]);
  expect(onTogglePrepItem).toHaveBeenCalledWith(2, false, 'Squat');
});

test.each([true, false])('read-only training cards expand without selecting a lift (completed: %s)', completed => {
  const handlers = renderCurrentWorkout({
    number: 2, type: 'training', completed,
    lifts: ['Squat', 'Bench'].map(lift => ({
      lift, warmups: [], sets: [{ labelKey: 'topSet', weight: 60, reps: 3, done: completed }],
    })),
    cooldownItems: [{ labelKey: 'walking', done: completed }],
  }, { isReadOnly: true });
  const cards = document.querySelectorAll('section.workout-card');
  expect(cards).toHaveLength(3);
  for (const card of cards) {
    const toggle = card.querySelector('.workout-card-toggle');
    expect(toggle).not.toHaveAttribute('aria-pressed');
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
  }
  expect(handlers.onToggleMeetSet).not.toHaveBeenCalled();
});

test.each(['en', 'nl', 'ca'])('lift guide separates records and recent successful work in %s', language => {
  const t = translations[language];
  const set = { weight: 80, reps: 4, done: true };
  const block = { lift: 'Bench', sets: [set], warmups: [] };
  const entry = (number, variant = 'standard') => ({
    cycle: 2, workoutNumber: number, lift: 'Bench',
    workoutSnapshot: { completed: true, lifts: [{ ...block, benchPressVariant: variant,
      sets: [set, set, ...['failed', 'skipped', 'isWarmup'].map(flag => ({ ...set, weight: 95, [flag]: true }))] }] },
  });
  render(<CurrentWorkout t={t} currentCycle={2} totalWorkouts={12} trainingModel="smart"
    workout={{ type: 'training', number: 10, lifts: [block] }} isReadOnly
    history={[entry(2), entry(8), entry(8), entry(9, 'machineAlternative')]}
    liftRecords={{ Bench: { oneRM: 100, e1RM: 110 } }} />);
  fireEvent.click(screen.getByRole('button', { name: new RegExp(t.exerciseGuide + '$') }));
  expect(screen.getByText(t.howToPerform)).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: t.liftRecords }));
  expect(screen.getByText('100 kg')).toBeVisible();
  expect(screen.getByText('110 kg')).toBeVisible();
  expect(screen.getByText(t.guideRepBests)).toBeVisible();
  expect(screen.getByText('4 × 80 kg').parentElement).toHaveTextContent(t.workout + ' 8');
  expect(screen.queryByText(/95 kg/)).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: t.guideRecent }));
  expect(screen.getAllByText('2 × 4 × 80 kg')).toHaveLength(2);
  expect(screen.getAllByRole('listitem')[0]).toHaveTextContent(t.workout + ' 8');
  expect(screen.queryByText(/95 kg/)).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: t.exerciseGuide }));
  expect(screen.getByText(t.howToPerform)).toBeVisible();
});

test('rep records include older bests outside the five recent workouts', () => {
  const t = translations.en;
  const block = { lift: 'Bench', warmups: [], sets: [{ weight: 80, reps: 3, done: true }] };
  const history = Array.from({ length: 6 }, (_, index) => ({
    cycle: 1, workoutNumber: index + 1, lift: 'Bench',
    workoutSnapshot: { completed: true, lifts: [{ ...block, sets: [
      { weight: index === 0 ? 90 : 80, reps: 3, done: true },
      { weight: 75, reps: 5, done: true },
      { weight: 105, reps: 3, done: false },
    ] }] },
  }));
  render(<CurrentWorkout t={t} currentCycle={1} totalWorkouts={12} trainingModel="smart"
    workout={{ type: 'training', number: 7, lifts: [block] }} isReadOnly history={history} />);
  fireEvent.click(screen.getByRole('button', { name: new RegExp(t.exerciseGuide + '$') }));
  fireEvent.click(screen.getByRole('button', { name: t.liftRecords }));
  expect(screen.getByText('3 × 90 kg').parentElement).toHaveTextContent(t.workout + ' 1');
  expect(screen.getByText('5 × 75 kg').parentElement).toHaveTextContent(t.workout + ' 6');
  fireEvent.click(screen.getByRole('button', { name: t.guideRecent }));
  expect(screen.getAllByRole('listitem')).toHaveLength(5);
  expect(screen.queryByText(/90 kg/)).toBeNull();
});

test.each(['en', 'nl', 'ca'])('rep PR preview follows the next editable work set in %s', language => {
  const t = translations[language];
  const set = { reps: 3, weight: 85, done: false };
  const block = { lift: 'Bench', warmups: [], sets: [{ ...set, done: true, weight: 80 }] };
  const history = [{ cycle: 1, workoutNumber: 1, lift: 'Bench', workoutSnapshot: { completed: true, lifts: [block] } }];
  const view = (sets, isReadOnly = false) => <CurrentWorkout t={t} currentCycle={1} totalWorkouts={12}
    trainingModel="smart" workout={{ type: 'training', number: 2, lifts: [{ ...block, sets }] }}
    isReadOnly={isReadOnly} history={history} />;
  const { rerender } = render(view([set]));
  expect(screen.getByText(t.repRecordChance)).toBeVisible();
  const panel = screen.getByRole('dialog', { name: t.repRecordChance });
  expect(panel).toHaveTextContent('3 × 85 kg');
  expect(panel).toHaveTextContent('80 kg');
  expect(within(panel).queryByRole('button', { name: t.shareAction })).toBeNull();
  fireEvent.keyDown(window, { key: 'Escape' });
  expect(screen.queryByRole('dialog')).toBeNull();
  for (const change of [{ weight: 80 }, { weight: 75 }, { reps: 5 }, { skipped: true }, { failed: true }, { done: true }]) {
    rerender(view([{ ...set, ...change }]));
    expect(screen.queryByText(t.repRecordChance)).toBeNull();
  }
  rerender(view([{ ...set, done: true }, { ...set, weight: 90 }]));
  expect(screen.getByRole('dialog')).toHaveTextContent('3 × 90 kg');
  expect(screen.getByRole('dialog')).toHaveTextContent('85 kg');
  rerender(view([{ ...set, done: true }, set]));
  expect(screen.queryByText(t.repRecordChance)).toBeNull();
  rerender(view([set], true));
  expect(screen.queryByText(t.repRecordChance)).toBeNull();
});

test('rep PR sheets follow warm-up, successful logging and the next opportunity in order', () => {
  const t = translations.en;
  const sets = [{ reps: 3, weight: 85 }, { reps: 5, weight: 75 }];
  const history = [{ cycle: 1, workoutNumber: 1, lift: 'Bench', workoutSnapshot: {
    completed: true, lifts: [{ lift: 'Bench', sets: sets.map(s => ({ ...s, weight: s.weight - 5, done: true })) }],
  } }];
  const view = (warm, done, failed = false) => <CurrentWorkout t={t} currentCycle={1} totalWorkouts={12}
    trainingModel="smart" workout={{ type: 'training', number: 2, lifts: [{ lift: 'Bench',
      warmups: [{ weight: 20, reps: 8, done: warm }], sets: [{ ...sets[0], done, failed }, sets[1]] }] }}
    onToggleMeetSet={jest.fn()} isReadOnly={false} history={history} />;
  const { rerender } = render(view(false, false));
  expect(screen.queryByRole('dialog')).toBeNull();
  rerender(view(true, false));
  expect(screen.getByRole('dialog', { name: t.repRecordChance })).toHaveTextContent('3 × 85 kg');
  fireEvent(window, new Event('kelani-data-back', { cancelable: true }));
  expect(screen.queryByRole('dialog')).toBeNull();
  fireEvent.click(screen.getByText('3').closest('button'));
  expect(screen.queryByText(t.repRecordWon)).toBeNull();
  rerender(view(true, true));
  const result = screen.getByRole('dialog', { name: t.repRecordWon });
  expect(result).toHaveTextContent('+5 kg');
  expect(within(result).getByRole('button', { name: t.shareAction })).toBeVisible();
  fireEvent.click(within(result).getByRole('button', { name: t.close }));
  expect(screen.getByRole('dialog', { name: t.repRecordChance })).toHaveTextContent('5 × 75 kg');
  fireEvent.keyDown(window, { key: 'Escape' });
  rerender(view(true, false));
  fireEvent.click(screen.getByText('3').closest('button'));
  rerender(view(true, true, true));
  expect(screen.queryByText(t.repRecordWon)).toBeNull();
});

test.each(['en', 'ca', 'nl'])('first workout tips follow actual rest and completion in %s', language => {
  const t = translations[language];
  const onSkipTips = vi.fn();
  const onComplete = vi.fn();
  const view = (count, id, props = {}) => (
    <CurrentWorkout {...{ t, language, onSkipTips, onComplete }} trainingModel="smart" currentCycle={1}
      workout={{ number: 1, type: 'training', lifts: [{ lift: 'Squat',
        warmups: [20, 40].map((weight, i) => ({weight, reps: 5, done: i < count})),
        sets: [{weight: 65, reps: 5, pct: 0.75, done: count === 3}] }] }}
      timer={id && { id, seconds: 60, endTime: Date.now() + 60000,
        placement: { workoutNumber: 1, type: 'meetWarmup', liftIndex: 0, index: 1 } }}
      {...props} />
  );
  const { rerender } = render(view(0, null, {onSkipTips: undefined}));
  expect(screen.queryByText(t.firstSetTip)).toBeNull();
  rerender(view(0, null, {isReadOnly: true}));
  expect(screen.queryByText(t.firstSetTip)).toBeNull();
  rerender(view(0));
  expect(screen.getByText(t.firstSetTip)).toBeVisible();
  const initialButton = screen.getByRole('button', {name: t.completeWorkout});
  expect(initialButton).toBeDisabled();
  expect(initialButton).toHaveClass('workout-finish');
  expect(initialButton).toHaveTextContent(t.footerComplete);
  expect(initialButton.querySelector('svg')).toBeTruthy();
  rerender(view(1));
  expect(screen.queryByText(t.firstSetTip)).toBeNull();
  rerender(view(2, 42));
  expect(screen.getByText(t.firstRestTip)).toBeVisible();
  rerender(view(2, 43));
  expect(screen.queryByText(t.firstRestTip)).toBeNull();
  rerender(view(3));
  expect(screen.getByText(t.firstFinishTip.replace('{action}', t.footerComplete))).toBeVisible();
  rerender(view(3, null, {onRestart: vi.fn()}));
  expect(screen.getByText(t.firstFinishTip.replace('{action}', t.footerComplete))).toBeVisible();
  const pair = screen.getByText(t.footerComplete).closest('.workout-completion-slot');
  expect(within(pair).getByText(t.footerRestart)).toBeVisible();
  expect(pair.querySelectorAll('button svg')).toHaveLength(2);
  fireEvent.click(screen.getByRole('button', {name: t.skipWorkoutTips}));
  expect(onSkipTips).toHaveBeenCalledOnce();
  expect(onComplete).not.toHaveBeenCalled();
});

test.each(['nl','en','ca'])('last time opens only earlier matching work sets in %s', language => {
  const t = translations[language];
  const block = { lift: 'Bench', warmups: [], sets: [{ reps: 3, weight: 85 }] };
  const entry = (workoutNumber, weight, benchPressVariant = 'standard') => ({
    cycle: 2, workoutNumber, lift: 'Bench',
    workoutSnapshot: { completed: true, lifts: [{ ...block, benchPressVariant,
      sets: [{ reps: 4, weight, done: true }, { reps: 2, weight: 95, done: true, failed: true }] }] },
  });
  render(<CurrentWorkout t={t} currentCycle={2} trainingModel="smart"
    workout={{ type: 'training', number: 10, lifts: [block] }}
    history={[entry(2, 70), entry(8, 80), entry(9, 90, 'machineAlternative'), entry(10, 100)]} />);
  const button = screen.getByRole('button', { name: new RegExp(t.previousLift + '$') });
  expect(button.closest('.workout-card-head')).toBeTruthy();
  expect(button.textContent).toBe('');
  expect(button.querySelector('svg')).toBeTruthy();
  fireEvent.click(button);
  expect(screen.getAllByRole('listitem')).toHaveLength(2);
  expect(screen.getByText('1 × 4 × 70 kg')).toBeVisible();
  fireEvent.keyDown(window, { key: 'Escape' });
  expect(screen.queryByText('1 × 4 × 70 kg')).toBeNull();
});

test('previous squat sessions distinguish Zercher and belt squats', () => {
  const block = { lift: 'Squat', squatVariant: 'zercherSquat' };
  const entry = { cycle: 1, workoutNumber: 1, lift: 'Squat',
    workoutSnapshot: { completed: true, lifts: [{ ...block, sets: [{ done: true, weight: 60, reps: 5 }] }] } };
  expect(previousLiftSessions([entry], block, 'standard', 1, 2)).toHaveLength(1);
  expect(previousLiftSessions([entry], { ...block, squatVariant: 'beltSquat' }, 'standard', 1, 2)).toEqual([]);
});

test('Smart workout progress follows the dashboard count and stays hidden in previews', () => {
  const t = translations.nl;
  const block = { lift: 'Bench', warmups: [{ weight: 20, reps: 5, done: true }],
    sets: [{ weight: 80, reps: 3, done: false }] };
  const workout = { type: 'training', number: 2, lifts: [block] };
  const props = { t, currentCycle: 1, trainingModel: 'smart', workout };
  const { rerender } = render(<CurrentWorkout {...props} />);
  const bar = () => screen.getByRole('progressbar', { name: t.workout });
  const region = screen.getByTestId('screen-scroll-content');
  expect(region.previousElementSibling.lastElementChild).toBe(bar());
  expect(bar().firstElementChild).toHaveStyle({ width: '50%' });
  expect(region).toContainElement(screen.getByTestId('workout-header-secondary'));
  expect(bar()).toHaveAttribute('aria-valuetext', t.dashboardCircleProgress(1, 2));
  rerender(<CurrentWorkout {...props} workout={{ ...workout, lifts: [
    { ...block, sets: [{ ...block.sets[0], skipped: true }] },
  ] }} />);
  expect(bar()).toHaveAttribute('aria-valuenow', '2');
  expect(bar().firstElementChild).toHaveStyle({ width: '100%' });
  rerender(<CurrentWorkout {...props} isReadOnly />);
  expect(screen.queryByRole('progressbar')).toBeNull();
});

test.each(['nl','ca','en'])('completed Smart workout shows a read-only recap from the footer in %s', async language => {
  const t = translations[language];
  const set = { reps: 3, weight: 80, done: true };
  const block = { lift: 'Bench', warmups: [], sets: [set, { ...set, weight: 90, failed: true }] };
  const workout = { number: 2, completed: true, completedAt: '2026-12-10', type: 'training', lifts: [block],
    completedSummary: { results: [{ lift: 'Bench', previousBest1RM: 85, previousBestE1RM: 86 }] } };
  const history = [2,3].map(workoutNumber => ({ cycle: 1, workoutNumber, lift: 'Bench',
    workoutSnapshot: { ...workout, number: workoutNumber } }));
  const share = vi.fn();
  const complete = vi.fn();
  render(<CurrentWorkout {...{ t, language, workout, history }} trainingModel="smart" isReadOnly
    currentCycle={1} onShareWorkoutCard={share} onComplete={complete} />);
  expect(screen.queryByRole('table', { name: t.statsVolume })).toBeNull();
  expect(screen.queryByRole('button', { name: t.shareWorkout })).toBeNull();
  const button = screen.getByRole('button', { name: t.viewTrainingResult });
  expect(screen.getByTestId('workout-actions')).toContainElement(button);
  const open = () => {
    fireEvent.click(button);
    return within(screen.getByRole('dialog', { name: t.viewTrainingResult }));
  };
  const recap = open();
  expect(recap.getByText('240 kg')).toBeVisible();
  expect(recap.getByText(t.workSets).nextElementSibling).toHaveTextContent('1/2');
  expect(recap.getByText(t.liftRecords).nextElementSibling).toHaveTextContent('1');
  expect(recap.queryByText('480')).toBeNull();
  const top = recap.getByText('3 × 80 kg');
  fireEvent.click(top);
  expect(recap.getByText(t.bestE1RM)).toBeVisible();
  const renderCard = vi.spyOn(await import('./achievementShare'), 'renderAchievementCard').mockResolvedValue('data:image/png;base64,YWJj');
  const download = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  try {
    fireEvent.click(recap.getByRole('button', { name: t.shareWorkout }));
    await waitFor(() => expect(download).toHaveBeenCalledOnce());
    expect(share).not.toHaveBeenCalled();
    expect(recap.getByRole('table', { name: t.statsVolume })).toBeVisible();
    expect(renderCard.mock.calls[0][0].kind).toBe('recap');
    expect(renderCard.mock.calls[0][0].rows[0].value).toContain('1×3×80 kg');
  } finally { renderCard.mockRestore(); download.mockRestore(); }
  fireEvent.keyDown(window, { key: 'Escape' });
  expect(screen.queryByRole('dialog')).toBeNull();
  open();
  fireEvent(window, new Event('kelani-data-back', { cancelable: true }));
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(complete).not.toHaveBeenCalled();
});

test.each(['en', 'nl', 'ca'])('active workout groups four actions without enabling completion in %s', language => {
  const t = translations[language];
  const share = vi.fn();
  const complete = vi.fn();
  const actions = disabled => <WorkoutActions workout={{ type: 'training', lifts: [
    { lift: 'Squat', warmups: [], sets: [{ done: false }] },
  ] }} t={t} smartModel canChangeReturnTraining onChooseReturnTraining={vi.fn()}
    onSaveSetup={vi.fn()} planAction={<WorkoutShareButton label={t.shareWorkoutPlan} onClick={share}>
      <span>{t.shareAction}</span></WorkoutShareButton>}>
    <WorkoutCompletionButton disabled={disabled} onClick={complete}>{t.completeWorkout}</WorkoutCompletionButton>
  </WorkoutActions>;
  const view = render(actions(true));
  const row = screen.getByTestId('workout-actions');
  expect(row).toHaveAttribute('data-action-grid', 'true');
  const buttons = within(row).getAllByRole('button');
  expect(buttons.map(b => b.textContent)).toEqual([t.footerComplete, t.shareAction, t.footerLoad, t.footerOptions]);
  expect(buttons[0]).toBeDisabled();
  fireEvent.click(buttons[0]);
  expect(complete).not.toHaveBeenCalled();
  fireEvent.click(buttons[1]);
  expect(share).toHaveBeenCalledOnce();
  view.rerender(actions(false));
  fireEvent.click(within(row).getByRole('button', { name: t.completeWorkout }));
  expect(complete).toHaveBeenCalledOnce();
});

test.each(['en', 'nl', 'ca'])('effort sheet distinguishes feedback from dismissal in %s', language => {
  const t = translations[language];
  const choose = vi.fn();
  const cancel = vi.fn();
  render(<WorkoutEffortSheet t={t} onChoose={choose} onCancel={cancel} />);
  fireEvent.click(screen.getByRole('button', { name: t.cancel }));
  fireEvent.keyDown(window, { key: 'Escape' });
  fireEvent(window, new Event('kelani-data-back', { cancelable: true }));
  expect(cancel).toHaveBeenCalledTimes(3);
  expect(choose).not.toHaveBeenCalled();
  for (const name of [t.workoutEffortEasy, t.workoutEffortGood, t.workoutEffortHard]) {
    fireEvent.click(screen.getByRole('button', { name }));
  }
  expect(choose.mock.calls).toEqual([['easy'], ['good'], ['hard']]);
});

test.each(['en', 'nl', 'ca'])('workout footer keeps sharing and restart available as sets change in %s', language => {
  const t = translations[language];
  const restart = vi.fn();
  const share = vi.fn();
  const actions = count => <WorkoutActions workout={{ type: 'training', lifts: [
    { lift: 'Squat', warmups: [], sets: [1, 2].map(n => ({ done: n <= count, reps: 3, weight: 100 })) },
  ] }} t={t} smartModel canChangeReturnTraining onChooseReturnTraining={vi.fn()}
    onRestart={restart} onSaveSetup={vi.fn()}
    planAction={<WorkoutShareButton label={t.shareWorkoutPlan} onClick={share}><span>{t.shareAction}</span></WorkoutShareButton>}>
    <WorkoutCompletionButton disabled={count < 2}>{t.completeWorkout}</WorkoutCompletionButton>
  </WorkoutActions>;
  const view = render(actions(0));
  const row = screen.getByTestId('workout-actions');
  const labels = () => within(row).getAllByRole('button').map(button => button.textContent);
  const primary = [t.footerComplete, t.shareAction];
  expect(labels()).toEqual([...primary, t.footerLoad, t.footerOptions]);
  view.rerender(actions(1));
  expect(labels()).toEqual([...primary, t.footerLoad, t.footerOptions]);
  expect(within(row).getByRole('button', { name: t.completeWorkout })).toBeDisabled();
  fireEvent.click(within(row).getByRole('button', { name: t.shareWorkoutPlan }));
  expect(share).toHaveBeenCalledOnce();
  expect(restart).not.toHaveBeenCalled();
  view.rerender(actions(2));
  expect(labels()).toEqual([...primary, t.footerOptions]);
  expect(within(row).getByRole('button', { name: t.completeWorkout })).toBeEnabled();
  expect(row).toHaveAttribute('data-action-grid', 'false');
  fireEvent.click(screen.getByText(t.footerOptions));
  const openRestart = () => fireEvent.click(screen.getByRole('button', { name: t.restartWorkout }));
  openRestart();
  fireEvent.click(screen.getByText(t.cancel));
  openRestart();
  fireEvent.keyDown(document, { key: 'Escape' });
  openRestart();
  fireEvent(window, new Event('kelani-data-back', { cancelable: true }));
  expect(restart).not.toHaveBeenCalled();
  openRestart();
  fireEvent.click(screen.getByText(t.confirmRestart));
  expect(restart).toHaveBeenCalledOnce();
  expect(screen.queryByRole('alertdialog')).toBeNull();
});

test.each([
  ['corrected', 65, 5, 4, 64.5],
  ['two corrections', 65, 5, 3, 64.5],
  ['small gain', 65.01, 4, 4, 65],
  ['limited', 90, 3, 5, 84.5],
])('rep record agrees in the workout, history, recap and share card: %s', async (kind, weight, reps, actual, previous) => {
  const t = translations.en;
  const prior = [{ reps: actual, weight: previous, done: true }];
  if (kind === 'two corrections') prior.push({ reps: 4, weight: 60, done: true });
  const history = [{ cycle: 1, workoutNumber: 1, lift: 'Squat', workoutSnapshot: {
    completed: true, lifts: [{ lift: 'Squat', sets: prior }],
  } }];
  const day = { type: 'training', number: 2, lifts: [{ lift: 'Squat', warmups: [],
    sets: [{ labelKey: 'topSet', weight, reps, pct: .8, done: false }] }] };
  const workout = kind === 'limited' ? applyWorkoutWeightLimits(day, { Squat: 85 }) : day;
  const block = workout.lifts[0];
  block.warmups = block.warmups.map(set => ({ ...set, done: true }));
  const load = kind === 'limited' ? 85 : weight;
  expect(block.sets[0].reps).toBe(kind === 'limited' ? 5 : reps);
  const draw = () => <CurrentWorkout t={t} currentCycle={1} totalWorkouts={12} trainingModel="smart"
    workout={{ ...workout, lifts: [{ ...block }] }} onToggleMeetSet={vi.fn()} isReadOnly={false} history={history} />;
  const view = render(draw());
  if (screen.queryByText(t.repRecordChance)) fireEvent.keyDown(window, { key: 'Escape' });
  const taps = 1 + block.sets[0].reps - actual;
  for (let tap = 0; tap < taps; tap++) {
    fireEvent.click(screen.getAllByTestId('workout-circle-reps').at(-1).closest('button'));
    block.sets = [cycleWorkoutSetReps(block.sets[0])];
    view.rerender(draw());
    if (tap + 1 < taps) expect(screen.queryByText(t.repRecordWon)).toBeNull();
  }
  const completed = JSON.parse(JSON.stringify({ ...workout, completed: true }));
  const saved = [...history, { cycle: 1, workoutNumber: 2, lift: 'Squat', workoutSnapshot: completed }];
  expect(bestGuideSets(guideSessions(saved, 'Squat')).find(row => row.reps === actual)).toMatchObject({ weight: load });
  expect(workoutRecapStats(completed, saved).lifts[0].repRecords).toMatchObject([{ reps: actual, weight: load }]);
  const card = buildAchievementCard({ kind: 'recap', workout: completed, history: saved, t,
    stats: { session: { total: load * actual } } });
  const result = actual + ' × ' + load + ' kg';
  expect(card.rows[0].value).toContain(t.repRecordWon + ' ' + result);
  expect(await screen.findByRole('dialog', { name: t.repRecordWon })).toHaveTextContent(result);
});

test.each([65, 64.99])('a tie or lower load (%s) does not create a rep record', weight => {
  const block = { lift: 'Squat', sets: [{ weight, reps: 4 }] };
  expect(repOpportunity(block, 0, [{ reps: 4, weight: 65 }])).toBeNull();
  const history = [{ cycle: 1, workoutNumber: 1, lift: 'Squat', workoutSnapshot: {
    completed: true, lifts: [{ lift: 'Squat', sets: [{ reps: 4, weight: 65, done: true }] }],
  } }];
  block.sets[0].done = true;
  expect(workoutRecapStats({ number: 2, lifts: [block] }, history).lifts[0].repRecords).toEqual([]);
});
