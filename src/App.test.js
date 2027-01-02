import { vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { readProfile } from './workoutPersistence';
import { screenContentPadding } from './appChromeLayout';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { StatsScreen, capRunningBestChart, getStatsHistoricalOneRM, mergeStatsHistoricalMaxes, replaceCurrentChartEndpoint, statsScreenStyle, statsScrollableContentStyle, statsTabListStyle } from './StatsScreen';
import App, { AboutSupportModals, StartNewCycleSection, AllWorkouts, ProgramCompletedSetSummary, AppHeader, BOTTOM_NAV_ICON_SIZE, BOTTOM_NAV_SPACE, BodyDataSection, BottomNav, CompletedScreenHeader, CurrentWorkout, DashboardCycleWorkoutLabel, DataSection, FAILED_SET_COLOR, MeetDayDashboardPlan, MeetPlanContent, MeetPlanModal, MilestoneCelebrationModal, SetRow, SettingsCard, SmartWorkoutHeader, WeightUnitSection, WorkoutCompletionButton, activeWorkoutLiftBlockStyle, activeWorkoutScreenStyle, appHeaderDividerStyle, appHeaderSecondaryStyle, appViewportStyle, bottomNavButtonStyle, bottomNavDividerStyle, bottomNavLabelStyle, bottomNavStyle, buildBodyRatioRecord, buildDashboardE1RMMetrics, buildDashboardRecentPrEvents, canSwitchClassicToSmart, compactModalActionButtonStyle, compactPrepLabelStyle, compactProgramActionButtonStyle, completedWorkoutScreenStyle, countDashboardRecentPrLines, fixedChromeScreenStyle, fixedScreenHeaderStyle, formatStrengthRatioWithMax, formatWorkoutSetPercentDisplay, getDashboardE1RMValue, getDashboardMeetState, getDashboardPrimaryBlockerLift, getDisplayedSmartIntensityRole, getLatestBodyDataValues, getSmartDecisionReasonDisplayText, getSmartModalDetailRows, getSmartProgramTitle, getWorkoutSetPhaseTag, isCompletedSuccessfulThirdAttempt, meetCompletedAchievedWeightStyle, meetDayDashboardContentStyle, meetDayDashboardScreenStyle, meetPlanModalBackButtonStyle, meetWorkoutLiftBlockStyle, meetWorkoutLiftCollectionStyle, meetWorkoutScreenStyle, preparationGridStyle, programHeaderStyle, programScreenStyle, regularDashboardContentStyle, regularDashboardScreenStyle, regularSettingsClusterStyle, resolveStoredWeightUnit, resolveWorkoutEffortForCompletion, restWorkoutContentStyle, restWorkoutScreenStyle, screenContentNeedsScroll, scrollRegionNeedsScroll, scrollableScreenContentStyle, selectionModalButtonStyle, settingsContentLayoutStyle, settingsModalPanelStyle, shouldAllowAppVerticalScroll, shouldFocusWorkoutCompletion, shouldMeasureScreenMutations, shouldReserveWorkoutBottomNavSpace, shouldShowAutomaticBackupStatus, shouldShowCompletedWorkoutMetadata, shouldShowSmartDecisionReason, shouldUseCompactDashboardLayout, shouldUseExpandedDashboardLayout, shouldShowSmartReasonWithStructuredDetails, workoutCompletionButtonMargin, workoutCompletionButtonStyle, workoutSetupModalButtonStyle } from './App';
import { translations } from './translations';
import { createWorkoutSetup } from './workoutSetup';
import { localDateKey } from './workoutScheduleDates';
import { applyWorkoutWeightLimits } from './weightLimits';
import { changeOpenWorkoutSetWeight, cycleWorkoutSetReps } from './workoutSetActions';

test('a failed Squat set uses the darker SBD status color instead of the Squat lift color', () => {
  render(
    <SetRow
      set={{ weight: 100, pct: 70, reps: 5, done: true, failed: true, skipped: true }}
      index={0}
      label="Squat set 1"
      onToggle={() => {}}
      isActive={false}
      isReadOnly={false}
      t={translations.en}
      lift="Squat"
    />
  );

  const failedCircle = screen.getByRole('button', { name: 'Squat set 1' });
  expect(FAILED_SET_COLOR).toBe('#c62828');
  expect(failedCircle).toHaveStyle({
    background: FAILED_SET_COLOR,
    borderColor: FAILED_SET_COLOR,
  });
  expect(failedCircle).not.toHaveStyle({ background: '#ff5c45' });
});

test('manual and automatic hard-like outcomes resolve to the single TOO HARD value', () => {
  const accessoryFailures = {
    accessories: [{
      done: [true, true, true, true],
      failed: [false, false, true, true],
      skipped: [false, false, true, true],
    }],
  };
  expect(resolveWorkoutEffortForCompletion(accessoryFailures)).toBe('hard');
  expect(resolveWorkoutEffortForCompletion(accessoryFailures, 'easy')).toBe('hard');
  expect(resolveWorkoutEffortForCompletion({}, 'hard')).toBe('hard');
  expect(resolveWorkoutEffortForCompletion({}, 'tooMuch')).toBe('hard');
  expect(resolveWorkoutEffortForCompletion({
    lifts: [{
      lift: 'Bench',
      sets: [{ done: true, failed: true, skipped: true }],
    }],
  }, 'good')).toBe('hard');
  expect(resolveWorkoutEffortForCompletion({
    lifts: [{
      lift: 'Bench',
      sets: [{ done: true, failed: false, skipped: false, effort: 'max' }],
    }],
  }, 'good')).toBe('hard');
  expect(resolveWorkoutEffortForCompletion({}, 'good')).toBe('good');
});

test('workout feedback uses the adjusted rep target and weight after applying equipment limits', () => {
  const [limited] = applyWorkoutWeightLimits({
    type: 'training',
    lift: 'Deadlift',
    sets: [{ labelKey: 'topSet', weight: 184, originalWeight: 184, reps: 1 }],
  }, { Deadlift: 170 }).sets;
  expect(limited).toMatchObject({ weight: 170, originalWeight: 170, reps: 4 });

  const resolve = set => resolveWorkoutEffortForCompletion({
    type: 'training', sets: [set],
  });
  const logged = cycleWorkoutSetReps(limited);
  expect(resolve(logged)).toBeNull();
  expect(resolve(cycleWorkoutSetReps(logged))).toBe('hard');
  expect(resolve(cycleWorkoutSetReps(changeOpenWorkoutSetWeight(limited, 165)))).toBe('hard');
  expect(resolve({ ...limited, done: true, failed: true })).toBe('hard');
});

test('workout feedback prompts for mixed changes and honours the manual choice', () => {
  const lowerReps = { done: true, weight: 100, reps: 4, plannedReps: 5 };
  const higherWeight = { done: true, weight: 105, originalWeight: 100 };
  const workout = {
    type: 'training',
    lifts: [{ sets: [higherWeight] }, { sets: [lowerReps] }],
    workoutEffort: 'good',
  };
  expect(resolveWorkoutEffortForCompletion(workout)).toBeNull();
  for (const effort of ['easy', 'good', 'hard']) {
    expect(resolveWorkoutEffortForCompletion(workout, effort)).toBe(effort);
  }
  const failed = { ...workout, lifts: [{ sets: [higherWeight, { done: true, failed: true }] }] };
  expect(resolveWorkoutEffortForCompletion(failed)).toBeNull();
  expect(resolveWorkoutEffortForCompletion(failed, 'good')).toBe('good');
  expect(resolveWorkoutEffortForCompletion({ sets: [higherWeight] })).toBe('easy');
  expect(resolveWorkoutEffortForCompletion({
    sets: [{ done: true, weight: 95, originalWeight: 100 }],
  })).toBe('hard');
});

test('completed accessory changes count as feedback and untouched optional sets do not', () => {
  const accessory = { done: [false, true], weights: [15, 25], originalWeights: [20, 20], reps: 10 };
  const resolve = changes => resolveWorkoutEffortForCompletion({
    accessories: [{ ...accessory, ...changes }],
  });
  expect(resolve()).toBe('easy');
  expect(resolve({ done: [true, false] })).toBe('hard');
  expect(resolve({ weights: [15, 20], completedReps: [null, 8] })).toBe('hard');
  expect(resolve({ completedReps: [null, 8] })).toBeNull();
});

test('ideal-route intensity labels follow the prescribed rep role instead of upgrading every top set to heavy', () => {
  const workout = { smartIdealRoute: { version: 3, workoutNumber: 1 } };

  expect(getDisplayedSmartIntensityRole({
    workout,
    liftBlock: {
      intensityRole: 'medium',
      sets: [{ labelKey: 'topDouble', reps: 2, pct: 0.95 }],
    },
  })).toBe('medium');
  expect(getDisplayedSmartIntensityRole({
    workout,
    liftBlock: {
      intensityRole: 'light',
      sets: [{ labelKey: 'topTriple', reps: 3, pct: 0.90 }],
    },
  })).toBe('light');
  expect(getDisplayedSmartIntensityRole({
    workout,
    liftBlock: {
      intensityRole: 'heavy',
      sets: [{ labelKey: 'topSingle', reps: 1, pct: 0.90 }],
    },
  })).toBe('heavy');
});

test('dashboard metrics contain values without treating the e1RM and 1RM difference as a new PR', () => {
  const metrics = buildDashboardE1RMMetrics(
    { Squat: 145, Bench: 97.5, Deadlift: 180 },
    {
      Squat: 145,
      Bench: 101.3333333333,
      Deadlift: 181.3333333333,
    }
  );

  expect(metrics.lifts).toEqual({
    Squat: { oneRM: 145, e1RM: 145 },
    Bench: { oneRM: 97.5, e1RM: 101.3333333333 },
    Deadlift: { oneRM: 180, e1RM: 181.3333333333 },
  });
  expect(metrics.total).toEqual({
    oneRM: 422.5,
    e1RM: 427.6666666666,
  });
});

test('dashboard Strength ratios always show two decimal places', () => {
  expect(formatStrengthRatioWithMax(5.3, 5.36)).toBe('5.30 / 5.36');
  expect(formatStrengthRatioWithMax(5.3, null)).toBe('5.30 / 5.30');
  expect(formatStrengthRatioWithMax(null, 5.36)).toBeNull();
});

function dashboardPrHistory() {
  const seed = (lift, weight) => ({
    cycle: 0,
    workoutNumber: 0,
    lift,
    seedMax: true,
    topWeight: weight,
    topReps: 1,
    e1rm: weight,
  });
  const training = (workoutNumber, lift, weight, reps, e1rm) => ({
    cycle: 3,
    workoutNumber,
    lift,
    topWeight: weight,
    topReps: reps,
    e1rm,
    workoutSnapshot: {
      type: 'training',
      completed: true,
      lift,
      sets: [{ weight, reps, done: true, failed: false, skipped: false }],
    },
  });
  const meetSnapshot = {
    type: 'meet',
    completed: true,
    lifts: [
      { lift: 'Squat', sets: [{ weight: 147.5, reps: 1, done: true, failed: false, skipped: false }] },
      { lift: 'Bench', sets: [{ weight: 100, reps: 1, done: true, failed: false, skipped: false }] },
      { lift: 'Deadlift', sets: [{ weight: 175, reps: 1, done: true, failed: false, skipped: false }] },
    ],
  };

  return [
    seed('Squat', 145),
    seed('Bench', 97.5),
    seed('Deadlift', 180),
    training(39, 'Squat', 135, 2, 145),
    training(40, 'Bench', 90, 4, 102.5),
    training(41, 'Deadlift', 170, 2, 180),
    ...[
      ['Squat', 147.5],
      ['Bench', 100],
      ['Deadlift', 175],
    ].map(([lift, weight]) => ({
      cycle: 3,
      workoutNumber: 45,
      lift,
      topWeight: weight,
      topReps: 1,
      oneRMToday: weight,
      e1rm: weight,
      workoutSnapshot: meetSnapshot,
    })),
  ];
}

test('dashboard shows only PRs created by the latest strength workout', () => {
  const events = buildDashboardRecentPrEvents(dashboardPrHistory());

  expect(events.lifts).toEqual({
    Squat: { oneRMGain: 2.5, e1RMGain: 2.5 },
    Bench: { oneRMGain: 2.5, e1RMGain: 0 },
    Deadlift: { oneRMGain: 0, e1RMGain: 0 },
  });
  expect(events.total).toEqual({ oneRMGain: 5, e1RMGain: 2.5 });
});

test('dashboard cards show each gain with its metric and open the matching statistics', async () => {
  localStorage.clear();
  localStorage.setItem('language', 'en');
  localStorage.setItem('kel-powerlifting-user-data-v1', JSON.stringify({
    version: 1, trainingModel: 'classic', currentCycle: 4, showWhatsNewAfterUpdates: false,
    prs: { Squat: 147.5, Bench: 102.5, Deadlift: 180 },
    history: dashboardPrHistory(),
  }));
  render(<App />);

  fireEvent.click(await screen.findByRole('button', { name: 'Dashboard' }, { timeout: 3000 }));
  const squat = screen.getByRole('button', { name: /^Squat 1RM/ });
  expect(within(squat).getByText('New 1RM PR').parentElement).toHaveTextContent('+2.5 kg');
  expect(within(squat).getByText('New e1RM PR').parentElement).toHaveTextContent('+2.5 kg');
  expect(screen.getByRole('button', { name: /^Deadlift 1RM/ })).not.toHaveTextContent('PR');
  fireEvent.click(squat);
  expect(screen.getByRole('button', { name: 'Lifts', pressed: true })).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'Dashboard' }));
  const total = screen.getByRole('button', { name: /^Total 1RM/ });
  expect(within(total).getByText('New 1RM PR').parentElement).toHaveTextContent('+5 kg');
  fireEvent.click(total);
  expect(screen.getByRole('button', { name: 'Total', pressed: true })).toBeInTheDocument();
});

test('dashboard reports a total e1RM PR when one lift raises the e1RM total', () => {
  const historyBeforeMeet = dashboardPrHistory().filter(entry => entry.workoutNumber !== 45);
  const history = [
    ...historyBeforeMeet,
    {
      cycle: 3,
      workoutNumber: 42,
      lift: 'Squat',
      topWeight: 137.5,
      topReps: 2,
      e1rm: 147.5,
      workoutSnapshot: {
        type: 'training',
        completed: true,
        lift: 'Squat',
        sets: [{ weight: 137.5, reps: 2, done: true, failed: false, skipped: false }],
      },
    },
  ];

  expect(buildDashboardRecentPrEvents(history)).toMatchObject({
    lifts: {
      Squat: { oneRMGain: 0, e1RMGain: 1.6666666666666572 },
      Bench: { oneRMGain: 0, e1RMGain: 0 },
      Deadlift: { oneRMGain: 0, e1RMGain: 0 },
    },
    total: { oneRMGain: 0, e1RMGain: 1.6666666666666572 },
  });
});

test('dashboard reads recent Strength Max records from the latest milestone celebration', () => {
  const history = dashboardPrHistory();
  history.at(-1).workoutSnapshot.milestoneCelebration = {
    achievements: [
      { type: 'e1RM', lift: 'Squat', gain: 2.5 },
      { type: 'eStrengthMax', previous: 5.3, value: 5.33, gain: 0.03 },
    ],
  };

  expect(buildDashboardRecentPrEvents(history).ratios).toEqual({
    strengthMaxGain: 0,
    eStrengthMaxGain: 0.03,
  });

  const afterRecovery = [
    ...history,
    { cycle: 3, workoutNumber: 46, restDay: true, completionOnly: true },
  ];
  expect(buildDashboardRecentPrEvents(afterRecovery).ratios.eStrengthMaxGain).toBe(0.03);

  const afterNextStrengthWorkout = [
    ...afterRecovery,
    {
      cycle: 4,
      workoutNumber: 1,
      lift: 'Squat',
      topWeight: 100,
      topReps: 3,
      e1rm: 110,
      workoutSnapshot: {
        type: 'training',
        completed: true,
        lift: 'Squat',
        sets: [{ weight: 100, reps: 3, done: true, failed: false, skipped: false }],
      },
    },
  ];
  expect(buildDashboardRecentPrEvents(afterNextStrengthWorkout).ratios).toEqual({
    strengthMaxGain: 0,
    eStrengthMaxGain: 0,
  });
});

test('a lighter weigh-in records new Strength Maxes and a newly reached level', () => {
  const shared = {
    history: [],
    prs: { Squat: 100, Bench: 70, Deadlift: 120 },
    oneRMs: { Squat: 100, Bench: 70, Deadlift: 120 },
    strengthRatioMaxes: {},
  };

  expect(buildBodyRatioRecord({
    before: {
      ...shared,
      bodyWeights: [{ cycle: 1, workoutNumber: 1, bodyWeight: 100 }],
    },
    after: {
      ...shared,
      bodyWeights: [
        { cycle: 1, workoutNumber: 1, bodyWeight: 100 },
        { cycle: 1, workoutNumber: 2, bodyWeight: 95 },
      ],
    },
  })).toEqual({
    version: 1,
    strengthMaxGain: 290 / 95 - 290 / 100,
    eStrengthMaxGain: 290 / 95 - 290 / 100,
    levelChange: { previous: 'beginner', value: 'intermediate' },
  });
});

test('the first recorded body weight establishes a baseline without a PR label', () => {
  const shared = {
    history: [],
    prs: { Squat: 100, Bench: 70, Deadlift: 120 },
    oneRMs: { Squat: 100, Bench: 70, Deadlift: 120 },
    strengthRatioMaxes: {},
  };

  expect(buildBodyRatioRecord({
    before: { ...shared, bodyWeights: [] },
    after: {
      ...shared,
      bodyWeights: [{ cycle: 1, workoutNumber: 1, bodyWeight: 95 }],
    },
  })).toBeNull();
});

test('weigh-in Strength Max and eStrength Max records remain independent', () => {
  const shared = {
    history: [],
    prs: { Squat: 110, Bench: 75, Deadlift: 125 },
    oneRMs: { Squat: 100, Bench: 70, Deadlift: 120 },
  };
  const beforeBodyWeights = [{ cycle: 1, workoutNumber: 1, bodyWeight: 100 }];
  const afterBodyWeights = [
    ...beforeBodyWeights,
    { cycle: 1, workoutNumber: 2, bodyWeight: 95 },
  ];

  expect(buildBodyRatioRecord({
    before: {
      ...shared,
      bodyWeights: beforeBodyWeights,
      strengthRatioMaxes: { strengthMax: 2.9, eStrengthMax: 3.5 },
    },
    after: {
      ...shared,
      bodyWeights: afterBodyWeights,
      strengthRatioMaxes: { strengthMax: 2.9, eStrengthMax: 3.5 },
    },
  })).toEqual({
    version: 1,
    strengthMaxGain: 290 / 95 - 290 / 100,
    eStrengthMaxGain: 0,
    levelChange: null,
  });
});

test('dashboard keeps a weigh-in Strength Max through rest and clears it at the next strength workout', () => {
  const history = [
    ...dashboardPrHistory(),
    { cycle: 4, workoutNumber: 2, restDay: true, completionOnly: true },
  ];
  const bodyWeights = [{
    cycle: 4,
    workoutNumber: 1,
    timestamp: '2030-01-15T12:00:00.000Z',
    bodyWeight: 80,
    bodyRatioRecord: {
      version: 1,
      strengthMaxGain: 0.08,
      eStrengthMaxGain: 0.12,
      levelChange: null,
    },
  }];

  expect(buildDashboardRecentPrEvents(history, bodyWeights)).toMatchObject({
    ratios: { strengthMaxGain: 0.08, eStrengthMaxGain: 0.12 },
    ratioEvent: { source: 'bodyData', cycle: 4, workoutNumber: 1 },
  });

  const afterNextStrengthWorkout = [
    ...history,
    {
      cycle: 4,
      workoutNumber: 3,
      lift: 'Bench',
      topWeight: 60,
      topReps: 3,
      e1rm: 65,
      workoutSnapshot: {
        type: 'training',
        completed: true,
        completedAt: '2030-01-17T12:00:00.000Z',
        lift: 'Bench',
        sets: [{ weight: 60, reps: 3, done: true, failed: false, skipped: false }],
      },
    },
  ];

  expect(buildDashboardRecentPrEvents(afterNextStrengthWorkout, bodyWeights)).toMatchObject({
    ratios: { strengthMaxGain: 0, eStrengthMaxGain: 0 },
    ratioEvent: { source: 'workout' },
  });
});

test('a later weigh-in without a ratio record clears the earlier weigh-in label', () => {
  const bodyWeights = [
    {
      cycle: 4,
      workoutNumber: 1,
      timestamp: '2030-01-15T12:00:00.000Z',
      bodyWeight: 80,
      bodyRatioRecord: {
        version: 1,
        strengthMaxGain: 0.08,
        eStrengthMaxGain: 0.12,
        levelChange: null,
      },
    },
    {
      cycle: 4,
      workoutNumber: 2,
      timestamp: '2030-01-16T12:00:00.000Z',
      bodyWeight: 81,
      bodyRatioEvaluationVersion: 1,
    },
  ];

  expect(buildDashboardRecentPrEvents(dashboardPrHistory(), bodyWeights)).toMatchObject({
    ratios: { strengthMaxGain: 0, eStrengthMaxGain: 0 },
    ratioEvent: { source: 'bodyData', cycle: 4, workoutNumber: 2 },
  });
});

test('dashboard reconstructs a recent eStrength Max from a legacy export', () => {
  const completedSingle = ({ cycle, workoutNumber, lift, oneRM, e1rm, completedAt }) => ({
    cycle,
    workoutNumber,
    lift,
    topWeight: oneRM,
    topReps: 1,
    oneRMToday: oneRM,
    e1rm,
    workoutSnapshot: {
      type: 'training',
      completed: true,
      completedAt,
      lift,
      sets: [{ weight: oneRM, reps: 1, done: true, failed: false, skipped: false }],
    },
  });
  const history = [
    completedSingle({ cycle: 1, workoutNumber: 1, lift: 'Squat', oneRM: 140, e1rm: 140 }),
    completedSingle({ cycle: 1, workoutNumber: 1, lift: 'Bench', oneRM: 95, e1rm: 95 }),
    completedSingle({ cycle: 1, workoutNumber: 1, lift: 'Deadlift', oneRM: 165, e1rm: 165 }),
    completedSingle({
      cycle: 4,
      workoutNumber: 20,
      lift: 'Deadlift',
      oneRM: 180,
      e1rm: 185,
      completedAt: '2030-01-20T10:03:49.986Z',
    }),
    completedSingle({
      cycle: 4,
      workoutNumber: 20,
      lift: 'Bench',
      oneRM: 100,
      e1rm: 105,
      completedAt: '2030-01-20T10:03:49.986Z',
    }),
    completedSingle({
      cycle: 4,
      workoutNumber: 20,
      lift: 'Squat',
      oneRM: 147.5,
      e1rm: 150,
      completedAt: '2030-01-20T10:03:49.986Z',
    }),
  ];
  const bodyWeights = [
    { cycle: 1, workoutNumber: 1, bodyWeight: 75 },
    { cycle: 4, workoutNumber: 17, bodyWeight: 82.5 },
    {
      cycle: 4,
      workoutNumber: 21,
      timestamp: '2030-01-20T10:04:31.725Z',
      bodyWeight: 82,
    },
  ];

  expect(buildDashboardRecentPrEvents(history, bodyWeights, {
    prs: { Squat: 150, Bench: 105, Deadlift: 185 },
    oneRMs: { Squat: 147.5, Bench: 100, Deadlift: 180 },
  })).toMatchObject({
    ratios: { strengthMaxGain: 0, eStrengthMaxGain: 440 / 82 - 440 / 82.5 },
    ratioEvent: {
      source: 'bodyData',
      cycle: 4,
      workoutNumber: 21,
      eStrengthMaxGain: 440 / 82 - 440 / 82.5,
    },
  });
});

test('recent dashboard PRs survive recovery days and expire after the next strength workout', () => {
  const historyAfterRecovery = [
    ...dashboardPrHistory(),
    { cycle: 3, workoutNumber: 46, restDay: true, completionOnly: true },
  ];
  expect(buildDashboardRecentPrEvents(historyAfterRecovery).total.oneRMGain).toBe(5);

  const historyAfterNextTraining = [
    ...historyAfterRecovery,
    {
      cycle: 4,
      workoutNumber: 1,
      lift: 'Squat',
      topWeight: 100,
      topReps: 3,
      e1rm: 110,
      workoutSnapshot: {
        type: 'training',
        completed: true,
        lift: 'Squat',
        sets: [{ weight: 100, reps: 3, done: true, failed: false, skipped: false }],
      },
    },
  ];
  expect(buildDashboardRecentPrEvents(historyAfterNextTraining)).toMatchObject({
    lifts: {
      Squat: { oneRMGain: 0, e1RMGain: 0 },
      Bench: { oneRMGain: 0, e1RMGain: 0 },
      Deadlift: { oneRMGain: 0, e1RMGain: 0 },
    },
    total: { oneRMGain: 0, e1RMGain: 0 },
  });
});

test('dashboard hides a zero-gap fallback blocker when every meet target is ready', () => {
  expect(getDashboardPrimaryBlockerLift({
    meetPlanReady: true,
    meetPlanWeakestLift: 'Bench',
    meetPlanWeakestPhase: 'ready',
    meetPlanReadiness: {
      Squat: { currentCycleBestE1RM: 45, oneRMTargetE1RM: 42.5, ready: true },
      Bench: { currentCycleBestE1RM: 32.5, oneRMTargetE1RM: 32.5, ready: true },
      Deadlift: { currentCycleBestE1RM: 60, oneRMTargetE1RM: 60, ready: true },
    },
  })).toBeNull();
});

test('dashboard keeps legacy blocker fallback only for unfinished meet plans', () => {
  expect(getDashboardPrimaryBlockerLift({
    meetPlanReady: false,
    meetPlanWeakestLift: 'Bench',
  })).toBe('Bench');

  expect(getDashboardPrimaryBlockerLift({
    meetPlanReady: false,
    primaryBlockerLift: null,
    meetPlanWeakestLift: 'Bench',
  })).toBeNull();
});

test.each(['nl', 'en', 'ca'])('dashboard PR labels are translated in %s', language => {
  expect(translations[language]).toMatchObject({
    new1RMPR: expect.any(String),
    newE1RMPR: expect.any(String),
    newStrengthMaxPR: expect.any(String),
    newEStrengthMaxPR: expect.any(String),
  });
});

test('rest and training completion actions share the same compact button style', () => {
  expect(workoutCompletionButtonStyle()).toMatchObject({
    display: 'block',
    width: 'auto',
    maxWidth: 'calc(100% - 24px)',
    flexShrink: 0,
    minHeight: 'var(--kelani-button-height)',
    padding: '10px 28px',
    fontWeight: 700,
    borderRadius: 'var(--kelani-button-radius)',
    margin: '14px auto 0',
  });
});

test('a completed rest day reopens with its saved confirmation', () => {
  expect(translations.en.restDayCompleted).toBe('Rest day completed');

  render(
    <CurrentWorkout
      workout={{ type: 'rest', number: 1, completed: true }}
      currentCycle={1}
      totalWorkouts={1}
      isReadOnly
      onComplete={vi.fn()}
      t={translations.en}
    />
  );

  expect(screen.getByTestId('screen-scroll-content').parentElement).toHaveStyle({ display: 'flex', height: completedWorkoutScreenStyle().height });
  expect(screen.getByRole('heading', { name: translations.en.restDayCompleted })).toBeVisible();
  expect(screen.getByText(translations.en.restDayCompletedSaved)).toBeVisible();
  expect(screen.queryByTestId('complete-rest-day-button')).not.toBeInTheDocument();
});

test('workout completion becomes the final dynamic-focus action', () => {
  expect(shouldFocusWorkoutCompletion({ restDay: true })).toBe(true);
  expect(shouldFocusWorkoutCompletion({
    mainSetsDone: true,
  })).toBe(true);
  expect(shouldFocusWorkoutCompletion({
    mainSetsDone: true,
    accessoriesDone: false,
  })).toBe(false);
  expect(shouldFocusWorkoutCompletion({
    mainSetsDone: true,
    cooldownDone: false,
  })).toBe(false);
  expect(shouldFocusWorkoutCompletion({
    isReadOnly: true,
    restDay: true,
  })).toBe(false);
});

test('active completion button uses the same visible pulse concept as active sets', () => {
  render(
    <WorkoutCompletionButton active enabled>
      Complete workout
    </WorkoutCompletionButton>
  );

  const button = screen.getByRole('button', { name: 'Complete workout' });
  expect(button).toHaveAttribute('data-dynamic-focus', 'true');
  expect(button.style.animation).toContain('kelaniActiveWorkoutCompletionPulse');
});

test('active workout screen bounds scrolling between the fixed chrome', () => {
  expect(activeWorkoutScreenStyle()).toMatchObject({
    minHeight: 0,
    height: 'calc(100dvh - 78px - var(--kelani-header-space, 0px))',
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
  });
  expect(scrollableScreenContentStyle()).toMatchObject({
    flex: '1 1 auto',
    minHeight: 0,
    overflowX: 'hidden',
    overflowY: 'var(--kelani-screen-overflow-y, auto)',
    overscrollBehaviorY: 'none',
  });
  expect(fixedChromeScreenStyle()).toMatchObject({
    height: 'calc(100dvh - 78px - var(--kelani-header-space, 0px))',
    overflow: 'hidden',
  });
});

test('program screen uses the same responsive header alignment as other content screens', () => {
  for (const style of [programScreenStyle(), activeWorkoutScreenStyle(), meetWorkoutScreenStyle(),
    restWorkoutScreenStyle(), regularDashboardScreenStyle(), statsScreenStyle()]) {
    expect(style.padding).toBe(`var(--kelani-screen-padding, ${screenContentPadding()})`);
    expect(style.paddingBottom).toBeUndefined();
  }
  expect(programScreenStyle()).toMatchObject({
    width: '100%',
    maxWidth: 500,
    margin: '0 auto',
    padding: `var(--kelani-screen-padding, ${screenContentPadding()})`,
    minHeight: 0,
    boxSizing: 'border-box',
    height: 'calc(100dvh - 78px - var(--kelani-header-space, 0px))',
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
  });
});

test('smart program title reflects the selected training focus', () => {
  const t = {
    trainingFocusBalanced: 'Balanced SBD Route',
    trainingFocusPractical: 'Practical SBD Route',
    trainingFocusSquat: 'Squat Priority',
  };

  expect(getSmartProgramTitle('standard', t)).toBe('Balanced SBD Route');
  expect(getSmartProgramTitle('practical', t)).toBe('Practical SBD Route');
  expect(getSmartProgramTitle('beginnerSquat', t)).toBe('Balanced SBD Route');
  expect(getSmartProgramTitle('unknown', t)).toBe('Balanced SBD Route');
});

test('program header remains visible while the workout list scrolls', () => {
  expect(programHeaderStyle()).toMatchObject({
    position: 'relative',
    flex: '0 0 auto',
    zIndex: 1,
    background: '#000000',
    paddingBottom: 0,
  });
});

test('screen measurements skip timer digits but retain timer layout and other content changes', () => {
  const timer = document.createElement('div');
  timer.setAttribute('data-kelani-timer-tick', 'true');
  const digits = document.createTextNode('1:59');
  timer.append(digits);
  const characterData = { type: 'characterData', target: digits };
  const replacedDigits = { type: 'childList', target: timer, addedNodes: [document.createTextNode('1:58')], removedNodes: [digits] };
  const region = document.createElement('div');
  const removedTimer = { type: 'childList', target: region, addedNodes: [], removedNodes: [timer] };
  const updatedLabel = { type: 'characterData', target: document.createTextNode('Ready') };
  const changedMarkup = { type: 'childList', target: timer, addedNodes: [document.createElement('span')], removedNodes: [] };

  expect(shouldMeasureScreenMutations([characterData])).toBe(false);
  expect(shouldMeasureScreenMutations([replacedDigits])).toBe(false);
  expect(shouldMeasureScreenMutations([removedTimer])).toBe(true);
  expect(shouldMeasureScreenMutations([changedMarkup])).toBe(true);
  expect(shouldMeasureScreenMutations([updatedLabel])).toBe(true);
  expect(shouldMeasureScreenMutations([characterData, removedTimer])).toBe(true);
});

test('compact app header matches navigation height and separates branding from screen titles', () => {
  render(<AppHeader t={translations.en} currentCycle={6} workoutNumber={4} athleteLevel="intermediate" />);
  expect(screen.getByTestId('app-header')).toHaveStyle({ position: 'fixed', height: `${BOTTOM_NAV_SPACE}px` });
  expect(screen.getByRole('button', { name: translations.en.aboutAndUpdates }).querySelector('img'))
    .toHaveAttribute('src', '/kelani-wordmark.png');
  expect(screen.getByText('Intermediate')).toBeInTheDocument();
  expect(screen.getByText('Cycle 6')).toBeInTheDocument();
  expect(screen.getByText('Workout 4')).toBeInTheDocument();
  expect(screen.queryByRole('heading')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Experience level: Intermediate' }));
  expect(screen.getByText(translations.en.athleteLevelModalTitle)).toBeInTheDocument();
});

test('Workout scroll content starts below the fixed header divider', async () => {
  localStorage.clear();
  localStorage.setItem('kel-powerlifting-user-data-v1', JSON.stringify({
    version: 1,
    trainingModel: 'smart',
    currentCycle: 1,
    prs: { Squat: 100, Bench: 75, Deadlift: 125 },
    history: [],
  }));

  render(<App />);
  fireEvent.click(await screen.findByRole('button', { name: 'Workout' }, { timeout: 3000 }));

  const header = await screen.findByTestId('app-header');
  const scrollContent = screen.getByTestId('screen-scroll-content');
  const smartStatus = screen.getByTestId('workout-header-secondary');

  expect(header).not.toContainElement(scrollContent);
  expect(header).toHaveStyle({ height: `${BOTTOM_NAV_SPACE}px`, position: 'fixed' });
  expect(scrollContent).toContainElement(smartStatus);
  expect(scrollContent).toHaveStyle({
    minHeight: '0',
    overflowY: 'var(--kelani-screen-overflow-y, auto)',
  });
});

test('activeWorkoutLiftBlockStyle uses normal margins', () => {
  expect(activeWorkoutLiftBlockStyle()).toMatchObject({
    background: 'transparent',
    marginBottom: 4,
  });
});

test('meet workout keeps the standard top and lift spacing', () => {
  expect(meetWorkoutScreenStyle()).toMatchObject({
    display: 'flex',
    flexDirection: 'column',
    padding: `var(--kelani-screen-padding, ${screenContentPadding()})`,
  });
  expect(meetWorkoutScreenStyle().paddingTop).toBeUndefined();
  expect(meetWorkoutLiftBlockStyle()).toMatchObject({
    overflow: 'visible',
    marginBottom: 4,
  });
  expect(meetWorkoutLiftBlockStyle().marginTop).toBeUndefined();
  expect(workoutCompletionButtonMargin({ isMeetDay: true })).toBe('24px auto 0');
  expect(workoutCompletionButtonMargin({ isMeetDay: false })).toBe('24px auto 0');
});

test('meet workout uses spare height between lift blocks instead of below completion', () => {
  expect(meetWorkoutLiftCollectionStyle()).toEqual({
    flex: '1 0 auto',
    display: 'grid',
    alignContent: 'space-evenly',
  });
});

test('the shared viewport never scrolls behind fixed screen chrome', () => {
  expect(shouldAllowAppVerticalScroll({
    screen: 'current',
    workout: { type: 'meet' },
    measuredOverflow: false,
  })).toBe(false);
  expect(shouldAllowAppVerticalScroll({
    screen: 'current',
    workout: { type: 'training' },
    measuredOverflow: false,
  })).toBe(false);
  expect(shouldAllowAppVerticalScroll({
    screen: 'current',
    workout: { type: 'training', completed: true },
    measuredOverflow: false,
  })).toBe(false);
  expect(shouldAllowAppVerticalScroll({
    screen: 'settings',
    measuredOverflow: true,
  })).toBe(false);
  expect(shouldAllowAppVerticalScroll({
    screen: 'all',
    measuredOverflow: false,
  })).toBe(false);
  expect(shouldReserveWorkoutBottomNavSpace({
    screen: 'current',
    workout: { type: 'meet' },
    measuredNeedsClearance: false,
  })).toBe(true);
  expect(shouldReserveWorkoutBottomNavSpace({
    screen: 'current',
    workout: { type: 'training' },
    measuredNeedsClearance: false,
  })).toBe(true);
  expect(shouldReserveWorkoutBottomNavSpace({
    screen: 'current',
    workout: { type: 'training' },
    measuredNeedsClearance: true,
  })).toBe(true);
});

test('rest information sits optically above centre with its completion action below', () => {
  expect(restWorkoutScreenStyle()).toMatchObject({
    display: 'flex',
    flexDirection: 'column',
    height: 'calc(100dvh - 78px - var(--kelani-header-space, 0px))',
    overflow: 'hidden',
    padding: `var(--kelani-screen-padding, ${screenContentPadding()})`,
  });

  expect(restWorkoutContentStyle()).toMatchObject({
    display: 'grid',
    alignContent: 'center',
  });
});

test.each(['en','nl','ca'])('completed rest day keeps the rest layout and shows the recorded date (%s)', language => {
  const t = translations[language];
  const props = { language, t, currentCycle: 1, totalWorkouts: 3, scheduledDateKey: '2025-03-31',
    workout: { type: 'rest', number: 2 }, onComplete: vi.fn() };
  const view = render(<CurrentWorkout {...props} />);
  const region = () => screen.getByTestId('screen-scroll-content');
  const photo = region().querySelector('img').src;
  const rows = region().style.gridTemplateRows;
  view.rerender(<CurrentWorkout {...props} workout={{ ...props.workout, completed: true,
    completedAt: '2025-03-30T12:00:00' }} />);
  expect(region().style.gridTemplateRows).toBe(rows);
  expect(region().querySelector('img').src).toBe(photo);
  expect(screen.getByRole('heading', { level: 1, name: t.restDayCompleted }).nextElementSibling)
    .toBe(screen.getByTestId('rest-completed-date'));
  expect(region().querySelector('time')).toHaveAttribute('datetime', '2025-03-30');
  expect(region().querySelector('time')).toHaveTextContent(new Date(2025, 2, 30).toLocaleDateString(language, {dateStyle:'medium'}));
  expect(screen.queryByTestId('complete-rest-day-button')).toBeNull();
});

test('completion headers use the shared app divider without adding another line', () => {
  render(
    <CompletedScreenHeader
      title="Workout complete"
      message="Workout saved."
    />
  );

  expect(screen.queryByTestId('app-header-divider')).not.toBeInTheDocument();
});

test('completed workout content uses fixed chrome with internal scrolling', () => {
  expect(completedWorkoutScreenStyle()).toMatchObject({
    minHeight: 0,
    height: 'calc(100dvh - 78px - var(--kelani-header-space, 0px))',
    overflowX: 'hidden',
    overflow: 'hidden',
    padding: `var(--kelani-completed-screen-padding, ${screenContentPadding('clamp(10px, 3vw, 16px)')})`,
  });
});

test('all main screens suppress tiny pseudo-overflow and scroll only for hidden content', () => {
  expect(screenContentNeedsScroll({
    contentBottom: 795,
    viewportHeight: 873,
  })).toBe(false);
  expect(screenContentNeedsScroll({
    contentBottom: 797,
    viewportHeight: 873,
  })).toBe(false);
  expect(screenContentNeedsScroll({
    contentBottom: 798,
    viewportHeight: 873,
  })).toBe(true);
  expect(scrollRegionNeedsScroll({ scrollHeight: 700, clientHeight: 700 })).toBe(false);
  expect(scrollRegionNeedsScroll({ scrollHeight: 702, clientHeight: 700 })).toBe(false);
  expect(scrollRegionNeedsScroll({ scrollHeight: 703, clientHeight: 700 })).toBe(true);

  expect(appViewportStyle({ screen: 'completed', allowVerticalScroll: false })).toMatchObject({
    height: '100dvh',
    minHeight: '100dvh',
    paddingBottom: 78,
    overflowY: 'hidden',
    overscrollBehaviorY: 'none',
  });
  expect(appViewportStyle({ screen: 'settings', allowVerticalScroll: true })).toMatchObject({
    height: '100dvh',
    paddingBottom: 78,
    overflowY: 'hidden',
    '--kelani-screen-overflow-y': 'auto',
  });
  expect(appViewportStyle({ screen: 'dashboard', allowContentScroll: false }))
    .toMatchObject({ '--kelani-screen-overflow-y': 'auto' });
  expect(appViewportStyle({ screen: 'dashboard', compactToFit: true })).toMatchObject({
    '--kelani-screen-padding': screenContentPadding(),
    '--kelani-content-row-gap': 'clamp(6px, 0.8dvh, 9px)',
  });
  expect(appViewportStyle({
    screen: 'current',
    workoutNeedsNavClearance: false,
    allowVerticalScroll: false,
  }).paddingBottom).toBe(0);
});

test('meet completion keeps achieved lift weights prominent', () => {
  expect(meetCompletedAchievedWeightStyle()).toMatchObject({
    fontSize: 'clamp(18px, 2.8dvh, 22px)',
    fontWeight: 900,
    whiteSpace: 'nowrap',
  });
});

test('meet completion omits the ordinary workout metadata card', () => {
  const workout = { lifts: [{ lift: 'Squat' }] };

  expect(shouldShowCompletedWorkoutMetadata(workout, true)).toBe(false);
  expect(shouldShowCompletedWorkoutMetadata(workout, false)).toBe(true);
});

test('meet feedback highlights only successful third attempts', () => {
  expect(isCompletedSuccessfulThirdAttempt({
    labelKey: 'thirdAttempt',
    done: true,
    failed: false,
    skipped: false,
  })).toBe(true);
  expect(isCompletedSuccessfulThirdAttempt({
    labelKey: 'secondAttempt',
    done: true,
    failed: false,
    skipped: false,
  })).toBe(false);
  expect(isCompletedSuccessfulThirdAttempt({
    labelKey: 'thirdAttempt',
    done: false,
    failed: true,
    skipped: false,
  })).toBe(false);
});

test.each(['nl', 'en', 'ca'])('meet completion feedback is translated in %s', language => {
  expect(translations[language]).toMatchObject({
    meetCompleted: expect.any(String),
    meetCompletedSaved: expect.any(String),
  });
});

test('stats charts share available height with matching outer insets', () => {
  expect(statsScreenStyle()).toMatchObject({
    minHeight: 0,
    height: 'calc(100dvh - 78px - var(--kelani-header-space, 0px))',
    display: 'flex',
    flexDirection: 'column',
    padding: `var(--kelani-screen-padding, ${screenContentPadding()})`,
    overflow: 'hidden',
  });
  expect(statsScrollableContentStyle()).toMatchObject({
    flex: '1 1 auto',
    minHeight: 0,
    overflowY: 'var(--kelani-screen-overflow-y, auto)',
  });
});

test('bottom navigation combines large icons, visible labels and a subtle divider', () => {
  expect(BOTTOM_NAV_SPACE).toBe(78);
  expect(BOTTOM_NAV_ICON_SIZE).toBe(39);
  expect(bottomNavStyle()).toMatchObject({
    height: 78,
    display: 'flex',
    paddingTop: 'clamp(4px, 0.7dvh, 6px)',
    boxSizing: 'border-box',
  });
  expect(bottomNavDividerStyle()).toMatchObject({
    position: 'absolute',
    top: 'clamp(4px, 0.7dvh, 6px)',
    borderTop: '2px solid rgba(255, 244, 230, 0.34)',
  });
  expect(bottomNavButtonStyle(true)).toMatchObject({
    height: '100%',
    padding: '4px 2px',
    color: '#ff8a3d',
    background: 'none',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1,
  });
  expect(bottomNavLabelStyle(true)).toMatchObject({
    display: 'block',
    minHeight: 14,
    paddingBottom: 2,
    fontSize: 10,
    fontWeight: 800,
    lineHeight: 1.2,
    whiteSpace: 'normal',
  });
});

test('bottom navigation visibly names every screen', () => {
  render(<BottomNav screen="dashboard" onChange={() => {}} t={translations.en} />);

  ['Dashboard', 'Program', 'Workout', 'Statistics', 'Settings'].forEach(label => {
    expect(screen.getByRole('button', { name: label })).toHaveTextContent(label);
  });
});

test('settings cards fill the available space in two columns', () => {
  expect(regularSettingsClusterStyle()).toMatchObject({
    display: 'grid',
    gridTemplateColumns: 'var(--kelani-settings-columns, repeat(2, minmax(0, 1fr)))',
    alignContent: 'stretch',
    minHeight: 0,
  });
  expect(regularSettingsClusterStyle().transform).toBeUndefined();
  expect(settingsContentLayoutStyle()).toMatchObject({
    flex: 1,
    minHeight: 0,
    overflowY: 'var(--kelani-screen-overflow-y, auto)',
    gridTemplateRows: 'minmax(min-content, 1fr)',
    marginTop: 0,
    rowGap: 0,
    alignContent: 'stretch',
  });
});

test('stats tabs keep a small gap below the shared header divider', () => {
  expect(statsTabListStyle(4)).toMatchObject({
    gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
    marginTop: 0,
  });
});

test('dashboard totals exclude inherited rounded planning maxes that were never achieved', () => {
  const oneRMs = { Squat: 42.5, Bench: 32.5, Deadlift: 60 };
  const achievedE1RMs = { Squat: 45, Bench: 30, Deadlift: 55 };
  const displayedE1RMs = Object.fromEntries(
    Object.keys(oneRMs).map(lift => [
      lift,
      getDashboardE1RMValue(oneRMs[lift], achievedE1RMs[lift]),
    ])
  );
  const total1RM = Object.values(oneRMs).reduce((sum, value) => sum + value, 0);
  const totalE1RM = Object.values(displayedE1RMs).reduce((sum, value) => sum + value, 0);

  expect(displayedE1RMs).toEqual({ Squat: 45, Bench: 32.5, Deadlift: 60 });
  expect(total1RM).toBe(135);
  expect(totalE1RM).toBe(137.5);
});

test('modals use the available dynamic viewport before enabling internal scrolling', () => {
  expect(settingsModalPanelStyle()).toMatchObject({
    maxHeight: 'calc(100dvh - clamp(24px, 8vw, 40px))',
    boxSizing: 'border-box',
    overflowY: 'auto',
    overscrollBehavior: 'contain',
  });
});

test('preparation distributes the available width and aligns circles across wrapped labels', () => {
  expect(preparationGridStyle()).toMatchObject({
    display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end',
  });
  const label = compactPrepLabelStyle();
  expect(label).toMatchObject({ overflowWrap: 'normal', wordBreak: 'normal', hyphens: 'none' });
  expect(label).not.toHaveProperty('WebkitLineClamp');
  expect(label).not.toHaveProperty('height');
});

test('only the current graph endpoint adopts the rounded live e1RM', () => {
  const history = [
    { label: 'C3W39', e1rm: 176 },
    { label: 'C3W46', e1rm: 181.3333333333 },
  ];

  expect(replaceCurrentChartEndpoint(history, { e1rm: 180 })).toEqual([
    { label: 'C3W39', e1rm: 176 },
    { label: 'C3W46', e1rm: 180 },
  ]);
  expect(history[1].e1rm).toBeCloseTo(181.3333333333);
});

test('rounding the current endpoint can never lower a running-best graph', () => {
  const history = [
    { label: 'C3W33', oneRM: 97.5, e1rm: 101.3333333333 },
    { label: 'C3W46', oneRM: 97.5, e1rm: 101.3333333333 },
  ];

  expect(replaceCurrentChartEndpoint(history, {
    oneRM: 97.5,
    e1rm: 100,
  })).toEqual([
    history[0],
    { label: 'C3W46', oneRM: 97.5, e1rm: 101.3333333333 },
  ]);
});

test('the canonical current e1RM permanently caps older raw running-best points', () => {
  const history = [
    { label: 'C3W39', e1rm: 176 },
    { label: 'C3W46', e1rm: 181.3333333333 },
    { label: 'C3W48', e1rm: 181.3333333333 },
  ];

  expect(capRunningBestChart(history, 'e1rm', 180)).toEqual([
    { label: 'C3W39', e1rm: 176 },
    { label: 'C3W46', e1rm: 180 },
    { label: 'C3W48', e1rm: 180 },
  ]);
});

test('stats places established meet 1RMs in historical data instead of inventing a current jump', () => {
  const historicalWorkout = {
    lift: 'Squat',
    workoutNumber: 25,
    cycle: 2,
    topWeight: 100,
    topReps: 4,
    workoutSnapshot: {
      completedSummary: {
        results: [
          {
            lift: 'Squat',
            previousBest1RM: 145,
            best1RM: 145,
            topSet: { weight: 100, reps: 4 },
          },
          {
            lift: 'Bench',
            previousBest1RM: 97.5,
            best1RM: 100,
            topSet: { weight: 95, reps: 2 },
          },
          {
            lift: 'Deadlift',
            previousBest1RM: 180,
            best1RM: 180,
            topSet: { weight: 170, reps: 2 },
          },
        ],
      },
    },
  };

  expect(getStatsHistoricalOneRM(historicalWorkout, 100)).toBe(145);
  expect(getStatsHistoricalOneRM({ ...historicalWorkout, lift: 'Bench' }, 95)).toBe(97.5);
  expect(getStatsHistoricalOneRM({ ...historicalWorkout, lift: 'Deadlift' }, 170)).toBe(180);

  const runningSquatLine = [
    { label: 'C2W25', oneRM: getStatsHistoricalOneRM(historicalWorkout, 100) },
    { label: 'C3W43', oneRM: 145 },
  ];
  expect(replaceCurrentChartEndpoint(runningSquatLine, { oneRM: 145 }))
    .toEqual(runningSquatLine);
});

test('stats tabs keep the same chart frame size, including empty charts', () => {
  const statsTranslations = {
    stats: 'Stats', cycle: 'Cycle', workoutProgress: 'Workout',
    squat: 'Squat', bench: 'Bench', deadlift: 'Deadlift',
    statsTabLifts: 'Lifts', statsTabTotal: 'Total', statsTabBody: 'Body', statsTabHealth: 'Health',
    totalSBD: 'Total SBD', strengthTotalBodyweight: translations.en.strengthTotalBodyweight, strengthMax: 'Strength Max',
    noStatsData: 'No data', noMetricData: 'No metric data', e1RM: 'e1RM', bodyweight: 'Body weight',
  };
  const commonProps = {
    history: [], bodyWeights: [], currentCycle: 1, currentIndex: 0, totalWorkouts: 4,
    t: statsTranslations,
  };
  const view = render(<StatsScreen {...commonProps} activescreen="lifts" />);
  const liftFrames = screen.getAllByTestId('stats-chart-frame');

  expect(liftFrames).toHaveLength(3);
  expect(new Set(liftFrames.map(frame => frame.style.height))).toEqual(new Set(['100%']));
  expect(new Set(liftFrames.map(frame => frame.style.minHeight))).toEqual(new Set(['120px']));

  view.rerender(<StatsScreen {...commonProps} activescreen="totaal" />);
  const totalFrames = screen.getAllByTestId('stats-chart-frame');

  expect(totalFrames).toHaveLength(3);
  expect(screen.getByRole('heading', { name: 'Relative Strength' })).toBeInTheDocument();
  expect(totalFrames.map(frame => frame.style.height)).toEqual(liftFrames.map(frame => frame.style.height));
});

test('lift chart headers show the current recorded 1RM in the selected unit', () => {
  const props = {
    history: [{ cycle: 1, workoutNumber: 1, lift: 'Bench', seedMax: true, topWeight: 60, e1rm: 60 }],
    bodyWeights: [], currentCycle: 1, currentIndex: 0, t: translations.en,
    best1RMs: { Squat: 100 }, bestE1RMs: { Squat: 110, Deadlift: 150 },
  };
  const header = lift => screen.getByRole('heading', { name: lift }).parentElement;
  const view = render(<StatsScreen {...props} />);
  expect(header('Squat')).toHaveTextContent('1RM 100 kg');
  expect(header('Bench')).toHaveTextContent('1RM 60 kg');
  expect(header('Deadlift')).not.toHaveTextContent('1RM');
  view.rerender(<StatsScreen {...props} weightUnit="lb" />);
  expect(header('Squat')).toHaveTextContent(/1RM 220[.,]46 lb/);
});

test('stats pairs strength totals with the bodyweight recorded for that workout', () => {
  const history = [
    { cycle: 1, workoutNumber: 1, lift: 'Squat', seedMax: true, topWeight: 100, e1rm: 100 },
    { cycle: 1, workoutNumber: 1, lift: 'Bench', seedMax: true, topWeight: 60, e1rm: 60 },
    { cycle: 1, workoutNumber: 1, lift: 'Deadlift', seedMax: true, topWeight: 120, e1rm: 120 },
  ];

  render(
    <StatsScreen
      history={history}
      bodyWeights={[{ cycle: 1, workoutNumber: 1, bodyWeight: 70 }]}
      currentCycle={1}
      currentIndex={0}
      totalWorkouts={28}
      t={translations.en}
      best1RMs={{ Squat: 100, Bench: 60, Deadlift: 120 }}
      bestE1RMs={{ Squat: 100, Bench: 60, Deadlift: 120 }}
      strengthMax={4}
      eStrengthMax={4}
      activescreen="totaal"
    />
  );

  expect(screen.getByRole('button', { name: 'C1W1: Strength 4' }))
    .toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'C1W1: eStrength 4' }))
    .toBeInTheDocument();
});

test('stats labels the live endpoint with the current position after a long smart cycle', () => {
  const history = ['Squat', 'Bench', 'Deadlift'].map((lift, index) => ({
    cycle: 3,
    workoutNumber: 45,
    lift,
    seedMax: true,
    topWeight: [140, 95, 175][index],
    e1rm: [145, 100, 180][index],
  }));

  render(
    <StatsScreen
      history={history}
      bodyWeights={[]}
      currentCycle={4}
      currentIndex={15}
      totalWorkouts={28}
      t={translations.en}
      best1RMs={{ Squat: 147.5, Bench: 100, Deadlift: 180 }}
      bestE1RMs={{ Squat: 150, Bench: 105, Deadlift: 185 }}
      activescreen="lifts"
    />
  );

  expect(screen.getByRole('button', { name: 'C4W15: 1RM (kg) 147.5' }))
    .toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'C4W15: e1RM (kg) 105' }))
    .toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /C3W45: e1RM/ }))
    .not.toBeInTheDocument();
});

test('stats never plots a lift e1RM below its established 1RM', () => {
  const history = [
    { cycle: 1, workoutNumber: 1, lift: 'Squat', seedMax: true, topWeight: 145, e1rm: 142.5 },
    { cycle: 1, workoutNumber: 1, lift: 'Bench', seedMax: true, topWeight: 97.5, e1rm: 97.5 },
    { cycle: 1, workoutNumber: 1, lift: 'Deadlift', seedMax: true, topWeight: 180, e1rm: 175 },
  ];
  const props = {
    history,
    bodyWeights: [],
    currentCycle: 1,
    currentIndex: 2,
    totalWorkouts: 28,
    t: translations.en,
    best1RMs: { Squat: 145, Bench: 97.5, Deadlift: 180 },
    bestE1RMs: { Squat: 142.5, Bench: 104, Deadlift: 175 },
  };

  expect(mergeStatsHistoricalMaxes(
    { oneRM: 142.5, e1rm: 142.5 }, history[0], { oneRM: 145, e1rm: 142.5 }
  )).toEqual({ oneRM: 145, e1rm: 145 });
  expect(mergeStatsHistoricalMaxes(
    { oneRM: 175, e1rm: 175 }, history[2], { oneRM: 180, e1rm: 175 }
  )).toEqual({ oneRM: 180, e1rm: 180 });

  const view = render(<StatsScreen {...props} activescreen="lifts" />);
  expect(screen.getByRole('button', { name: 'C1W2: e1RM (kg) 145' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'C1W2: e1RM (kg) 180' })).toBeInTheDocument();

  view.rerender(<StatsScreen {...props} activescreen="totaal" />);
  expect(screen.getByRole('button', { name: 'C1W2: e1RM (kg) 429' })).toBeInTheDocument();
});

test('stats labels body data updated today with the current training position', () => {
  const now = new Date();
  const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);

  render(
    <StatsScreen
      history={[]}
      bodyWeights={[
        {
          cycle: 4,
          workoutNumber: 15,
          date: now.toLocaleDateString('nl-NL'),
          timestamp: now.toISOString(),
          bodyWeight: 82,
        },
        {
          cycle: 4,
          workoutNumber: 13,
          date: yesterday.toLocaleDateString('nl-NL'),
          timestamp: yesterday.toISOString(),
          bodyWeight: 81,
        },
      ]}
      currentCycle={4}
      currentIndex={15}
      totalWorkouts={28}
      t={translations.en}
      activescreen="lichaam"
    />
  );

  expect(screen.getByRole('button', { name: 'C4W15: Body weight (kg) 82' }))
    .toBeInTheDocument();
});

test('stats keeps body data attached to its real measurement workout', () => {
  render(
    <StatsScreen
      history={[]}
      bodyWeights={[
        {
          cycle: 4,
          workoutNumber: 13,
          timestamp: '2026-08-29T10:01:09.356Z',
          bodyWeight: 82.3,
        },
        {
          cycle: 4,
          workoutNumber: 16,
          timestamp: '2026-09-01T12:00:00.000Z',
          bodyWeight: 82.6,
        },
      ]}
      currentCycle={4}
      currentIndex={16}
      currentWorkoutNumber={17}
      totalWorkouts={28}
      t={translations.en}
      activescreen="lichaam"
    />
  );

  expect(screen.getByRole('button', { name: 'C4W16: Body weight (kg) 82.6' }))
    .toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /C4W17: Body weight/ }))
    .not.toBeInTheDocument();
});

test('settings rows use responsive text and phone-sized action targets', () => {
  render(<SettingsCard label="Profile" onAction={() => {}} />);

  const action = screen.getByRole('button', { name: 'Profile' });
  expect(action).toHaveClass('kelani-settings-card');
});

test('settings groups export, import and backup information behind one data row', () => {
  localStorage.clear();
  render(<DataSection t={translations.en} />);

  expect(screen.getByText('Data & backups')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Data & backups' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Export' })).not.toBeInTheDocument();
  expect(screen.queryByText('Manual export')).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'Data & backups' }));

  expect(screen.getByTestId('data-backup-manager')).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Data & backups' })).toBeInTheDocument();
  expect(screen.getByText('Manual export')).toBeInTheDocument();
  expect(screen.getByText('No manual export yet')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Export' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Import' })).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'Close' }));
  expect(screen.queryByTestId('data-backup-manager')).not.toBeInTheDocument();
});

test('weight unit is a direct Settings choice without a demographic profile', () => {
  const setWeightUnit = jest.fn();
  render(
    <WeightUnitSection
      weightUnit="kg"
      setWeightUnit={setWeightUnit}
      t={translations.en}
    />
  );

  fireEvent.click(screen.getByRole('button', { name: 'Weights', description: /kg ·/ }));
  expect(screen.getByRole('heading', { name: 'Weights' })).toBeInTheDocument();
  expect(screen.queryByText(/date of birth/i)).not.toBeInTheDocument();
  expect(screen.queryByText(/^sex/i)).not.toBeInTheDocument();

  const unitButtons = [
    screen.getAllByRole('button', { name: 'kg' }).at(-1),
    screen.getByRole('button', { name: 'lb' }),
  ];
  expect(unitButtons[0].parentElement.style.gridTemplateColumns)
    .toBe('repeat(2, minmax(0, 140px))');

  fireEvent.click(screen.getByRole('button', { name: 'lb' }));
  expect(setWeightUnit).toHaveBeenCalledWith('lb');
});

test('body data keeps the most recent valid value for every individual field', () => {
  const latestBodyData = getLatestBodyDataValues([
    { bodyWeight: 80, bodyFat: 20, bodyWater: 51, visceralFat: 8, physiqueRating: 4 },
    { bodyWeight: 81 },
    { bodyFat: 19, bodyWater: 53, visceralFat: 7 },
  ]);

  expect(latestBodyData).toEqual({
    bodyWeight: 81,
    bodyFat: 19,
    bodyWater: 53,
    visceralFat: 7,
    physiqueRating: 4,
  });

  render(
    <BodyDataSection
      bodyData={latestBodyData}
      onSave={() => {}}
      t={translations.en}
      weightUnit="kg"
    />
  );
  fireEvent.click(screen.getByRole('button', { name: 'Body data' }));

  const inputs = screen.getAllByRole('spinbutton');
  expect(inputs.map(input => Number(input.placeholder))).toEqual([81, 19, 53, 7, 4]);
});

test('stored weight unit prefers canonical data and still reads legacy backups', () => {
  expect(resolveStoredWeightUnit({
    weightUnit: 'lb',
    userProfile: { weightUnit: 'kg' },
  }, 'kg')).toBe('lb');
  expect(resolveStoredWeightUnit({
    userProfile: { weightUnit: 'lb' },
  }, 'kg')).toBe('lb');
  expect(resolveStoredWeightUnit({}, 'lb')).toBe('lb');
});

test('milestone celebration overlays the already-rendered completed screen and combines achievements', () => {
  const onClose = jest.fn();
  render(
    <>
      <div data-testid="underlying-completed-screen">Workout completed</div>
      <MilestoneCelebrationModal
        celebration={{
          primaryType: 'level',
          achievements: [
            { type: 'level', previous: 'beginner', value: 'intermediate' },
            { type: 'e1RM', lift: 'Squat', previous: 100, value: 105.4166666667, gain: 5.4166666667 },
            { type: 'e1RM', lift: 'Total', previous: 300, value: 305, gain: 5 },
            { type: 'eStrengthMax', previous: 3.75, value: 3.81, gain: 0.06 },
          ],
        }}
        t={translations.en}
        weightUnit="kg"
        onClose={onClose}
      />
    </>
  );

  expect(screen.getByTestId('underlying-completed-screen')).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'New level reached!' })).toBeInTheDocument();
  expect(screen.getByText('Intermediate')).toBeInTheDocument();
  expect(screen.getByText('Squat e1RM')).toBeInTheDocument();
  expect(screen.getByText('Total e1RM')).toBeInTheDocument();
  expect(screen.getByText('eStrength Max')).toBeInTheDocument();
  expect(screen.getByText('105.42 kg (+5.42 kg)')).toBeInTheDocument();
  expect(screen.getByText('3.81x (+0.06)')).toBeInTheDocument();

  const eStrengthRow = screen.getByText('eStrength Max').parentElement;
  expect(eStrengthRow.style.background).toBe('transparent');
  expect(eStrengthRow.style.borderStyle).toBe('none');

  const modalOverlay = screen.getByRole('heading', { name: 'New level reached!' })
    .closest('.sheet-overlay');
  expect(modalOverlay.style.position).toBe('fixed');
  expect(modalOverlay.style.zIndex).toBe('650');

  expect(screen.queryByRole('button', { name: 'Support' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Share usage data' })).not.toBeInTheDocument();
  const share = within(modalOverlay).getByRole('button', { name: 'Share milestone' });
  expect(share).toHaveTextContent(/^$/);
  const milestoneClose = within(modalOverlay).getByRole('button', { name: 'Close' });
  expect(share.nextElementSibling).toBe(milestoneClose);
  expect(milestoneClose.parentElement.style.gridColumn).toBe('');
  expect(milestoneClose.parentElement.style.justifySelf).toBe('');

  fireEvent.click(milestoneClose);
  expect(onClose).toHaveBeenCalledTimes(1);
});

test('the destructive settings action stays concise in every language', () => {
  expect(translations.nl.deleteAllData).toBe('Alle gegevens wissen');
  expect(translations.en.deleteAllData).toBe('Delete all data');
  expect(translations.ca.deleteAllData).toBe('Esborra totes les dades');
});

test('automatic emergency-backup status is shown only in the native app', () => {
  expect(shouldShowAutomaticBackupStatus(true)).toBe(true);
  expect(shouldShowAutomaticBackupStatus(false)).toBe(false);
});

test('meet day focuses the dashboard and hides route to meet', () => {
  expect(getDashboardMeetState({ type: 'meet', smartDayType: 'meet' })).toEqual({
    isMeetDay: true,
    hideRouteToMeet: true,
  });
});

test('meet-day dashboard keeps the cycle, workout and Smart level label', () => {
  render(
    <DashboardCycleWorkoutLabel
      t={translations.nl}
      currentCycle={3}
      workoutNumber={45}
      totalWorkouts={45}
      smartModel
      athleteLevel="intermediate"
      eStrengthRatio={5}
      eStrengthMax={5.1}
      latestBodyWeight={80}
    />
  );

  expect(screen.getByText(/Cyclus 3 · Workout 45/)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /Ervaringsniveau: Gemiddeld/i }))
    .toBeInTheDocument();
});

test('the level modal explains recent eStrength Max progress from a weigh-in', () => {
  render(
    <DashboardCycleWorkoutLabel
      t={translations.en}
      currentCycle={4}
      workoutNumber={18}
      totalWorkouts={45}
      smartModel
      athleteLevel="intermediate"
      eStrengthRatio={5.1}
      eStrengthMax={5.2}
      latestBodyWeight={80}
      recentBodyRatioEvent={{
        source: 'bodyData',
        eStrengthMaxGain: 0.2,
        levelChange: null,
      }}
    />
  );

  fireEvent.click(screen.getByRole('button', {
    name: /Experience level: Intermediate/i,
  }));

  const progress = screen.getByText('Latest weigh-in: +0.20x closer to Advanced.');
  expect(progress).toBeInTheDocument();
  expect(progress.style.overflowWrap).toBe('anywhere');
  expect(progress.style.whiteSpace).toBe('');
});

test.each(['en', 'nl', 'ca'])('the level modal shows small workout record gains in %s', language => {
  const t = translations[language];
  render(<DashboardCycleWorkoutLabel
    t={t} currentCycle={2} workoutNumber={4} totalWorkouts={28}
    smartModel athleteLevel="beginner" eStrengthRatio={2.6} eStrengthMax={2.6}
    recentBodyRatioEvent={{ source: 'workout', eStrengthMaxGain: 0.01 }}
  />);
  fireEvent.click(screen.getByRole('button'));
  expect(screen.getByText(t.athleteLevelRecentWorkoutProgress
    .replace('{gain}', '0.01').replace('{level}', t.athleteLevelIntermediate)))
    .toBeInTheDocument();
  const close = screen.getByRole('button', { name: t.close });
  const overlay = close.closest('.sheet-overlay');
  expect(overlay.parentElement).toBe(document.body);
  expect(Number(overlay.style.zIndex)).toBeGreaterThan(bottomNavStyle().zIndex);
  expect(close.closest('.sheet-heading')).not.toHaveAttribute('data-back');
  fireEvent.click(close);
  expect(screen.queryByText(t.athleteLevelModalTitle)).not.toBeInTheDocument();
});

test('the level modal names a level reached through the latest weigh-in', () => {
  render(
    <DashboardCycleWorkoutLabel
      t={translations.nl}
      currentCycle={2}
      workoutNumber={2}
      totalWorkouts={45}
      smartModel
      athleteLevel="intermediate"
      eStrengthRatio={3.05}
      eStrengthMax={3.05}
      latestBodyWeight={95}
      recentBodyRatioEvent={{
        source: 'bodyData',
        eStrengthMaxGain: 0.15,
        levelChange: { previous: 'beginner', value: 'intermediate' },
      }}
    />
  );

  fireEvent.click(screen.getByRole('button', {
    name: /Ervaringsniveau: Gemiddeld/i,
  }));

  expect(screen.getByText('Nieuw niveau via je laatste weging: Gemiddeld.'))
    .toBeInTheDocument();
});

test('only the meet-plan card opens the meet workout, not the level badge', () => {
  const onOpenWorkout = jest.fn();
  render(
    <>
      <DashboardCycleWorkoutLabel
        t={translations.nl}
        currentCycle={3}
        workoutNumber={45}
        totalWorkouts={45}
        smartModel
        athleteLevel="intermediate"
        eStrengthRatio={5}
        eStrengthMax={5.1}
        latestBodyWeight={80}
      />
      <MeetDayDashboardPlan
        meetPlan={[{
          lift: 'Bench',
          oneRM: 97.5,
          opener: 87.5,
          second: 95,
          third: 100,
        }]}
        meetTotals={{ opener: 87.5, second: 95, third: 100 }}
        t={translations.nl}
        onOpenWorkout={onOpenWorkout}
      />
    </>
  );

  fireEvent.click(screen.getByRole('button', {
    name: /Ervaringsniveau: Gemiddeld/i,
  }));
  expect(onOpenWorkout).not.toHaveBeenCalled();
  expect(screen.getByText(translations.nl.athleteLevelModalTitle))
    .toBeInTheDocument();
  expect(screen.getByText('0.90x → Gevorderd')).toBeInTheDocument();
  expect(screen.queryByText(/≈ .* kg → Gevorderd/)).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', {
    name: translations.nl.openWorkout || translations.nl.workout,
  }));
  expect(onOpenWorkout).toHaveBeenCalledTimes(1);
  expect(screen.getByText(translations.nl.projectedTotal).style.fontSize)
    .toBe('clamp(13px, 3.2vw, 15px)');
});

test('meet-day dashboard spreads the plan across the available vertical space', () => {
  expect(meetDayDashboardScreenStyle()).toMatchObject({
    display: 'flex',
    flexDirection: 'column',
    height: 'calc(100dvh - 78px - var(--kelani-header-space, 0px))',
    overflow: 'hidden',
    rowGap: 'clamp(9px, 1.2dvh, 12px)',
  });
  expect(meetDayDashboardContentStyle()).toMatchObject({
    minHeight: 0,
    display: 'grid',
    gridTemplateRows: 'auto auto auto minmax(min-content, 1fr) auto',
    alignContent: 'stretch',
    rowGap: 'clamp(4px, 0.8dvh, 8px)',
  });
});

test('post-meet recovery restores the dashboard but keeps route to meet hidden', () => {
  expect(getDashboardMeetState({
    type: 'rest',
    smartDayType: 'recovery',
    smartDecisionSummary: { reason: 'post-meet-recovery' },
  })).toEqual({
    isMeetDay: false,
    hideRouteToMeet: true,
  });
});

test('regular dashboards distribute spare height between their sections without extra outer gaps', () => {
  expect(regularDashboardScreenStyle()).toMatchObject({
    display: 'flex',
    flexDirection: 'column',
    height: 'calc(100dvh - 78px - var(--kelani-header-space, 0px))',
    overflow: 'hidden',
    rowGap: 'clamp(9px, 1.2dvh, 12px)',
  });
  expect(regularDashboardContentStyle({ spreadContent: true })).toMatchObject({
    display: 'grid',
    overflowY: 'var(--kelani-screen-overflow-y, auto)',
    alignContent: 'space-between',
    rowGap: 'var(--kelani-content-row-gap, clamp(8px, 1.1dvh, 12px))',
  });
  expect(regularDashboardContentStyle()).toMatchObject({
    alignContent: 'space-between',
    rowGap: 'var(--kelani-content-row-gap, clamp(8px, 1.1dvh, 12px))',
  });
  expect(regularDashboardContentStyle({ compact: true }).alignContent)
    .toBe('space-between');
});

test('three-lift and PR-rich training dashboards use tighter spacing without changing sparse dashboards', () => {
  expect(shouldUseCompactDashboardLayout({
    workout: { type: 'training', lifts: [{ lift: 'Squat' }, { lift: 'Bench' }, { lift: 'Deadlift' }] },
    meetState: { isMeetDay: false },
  })).toBe(true);
  expect(shouldUseCompactDashboardLayout({
    workout: { type: 'training', lifts: [{ lift: 'Squat' }, { lift: 'Bench' }] },
    meetState: { isMeetDay: false },
  })).toBe(false);
  const recentPrEvents = {
    lifts: {
      Squat: { oneRMGain: 2.5, e1RMGain: 0 },
      Bench: { oneRMGain: 2.5, e1RMGain: 2.5 },
      Deadlift: { oneRMGain: 2.5, e1RMGain: 2.5 },
    },
    total: { oneRMGain: 7.5, e1RMGain: 5 },
    ratios: { strengthMaxGain: 0.1, eStrengthMaxGain: 0.01 },
  };

  expect(countDashboardRecentPrLines(recentPrEvents)).toBe(9);
  expect(shouldUseCompactDashboardLayout({
    workout: { type: 'training' },
    meetState: { isMeetDay: false },
    recentPrEvents,
  })).toBe(true);
  expect(regularDashboardScreenStyle({ compact: true }).rowGap)
    .toBe('clamp(9px, 1.2dvh, 12px)');
  expect(regularDashboardContentStyle({ compact: true }).rowGap)
    .toBe('var(--kelani-content-row-gap, clamp(8px, 1.1dvh, 12px))');

  expect(shouldUseCompactDashboardLayout({
    workout: { type: 'training' },
    meetState: { isMeetDay: false },
    recentPrEvents: {
      lifts: { Squat: { oneRMGain: 0, e1RMGain: 2.5 } },
      total: { oneRMGain: 0, e1RMGain: 2.5 },
      ratios: { strengthMaxGain: 0, eStrengthMaxGain: 0 },
    },
  })).toBe(false);
});

test('sparse rest and single-lift dashboards use the expanded layout', () => {
  expect(shouldUseExpandedDashboardLayout({
    workout: { type: 'rest' },
    meetState: { isMeetDay: false, hideRouteToMeet: false },
  })).toBe(true);

  expect(shouldUseExpandedDashboardLayout({
    workout: { type: 'training' },
    meetState: { isMeetDay: false, hideRouteToMeet: false },
  })).toBe(false);

  expect(shouldUseExpandedDashboardLayout({
    workout: { type: 'training', lifts: [{ lift: 'Bench' }] },
    meetState: { isMeetDay: false, hideRouteToMeet: false },
  })).toBe(true);

  expect(shouldUseExpandedDashboardLayout({
    workout: { type: 'training', lift: 'Bench' },
    meetState: { isMeetDay: false, hideRouteToMeet: false },
  })).toBe(true);

  expect(shouldUseExpandedDashboardLayout({
    workout: { type: 'training', lifts: [{ lift: 'Squat' }, { lift: 'Bench' }] },
    meetState: { isMeetDay: false, hideRouteToMeet: false },
  })).toBe(false);

  expect(shouldUseExpandedDashboardLayout({
    workout: { type: 'training', lifts: [{ lift: 'Bench' }] },
    meetState: { isMeetDay: false, hideRouteToMeet: false },
    compact: true,
  })).toBe(false);

  expect(shouldUseExpandedDashboardLayout({
    workout: { type: 'rest' },
    meetState: { isMeetDay: true, hideRouteToMeet: false },
  })).toBe(false);
});

test('ideal-route post-meet recovery also keeps route to meet hidden', () => {
  expect(getDashboardMeetState({
    type: 'rest',
    smartDayType: 'recovery',
    smartDecisionSummary: { reason: 'ideal-route' },
    smartIdealRoute: { stage: 'post-meet' },
  })).toEqual({
    isMeetDay: false,
    hideRouteToMeet: true,
  });
});

test.each(['nl', 'en', 'ca'])('ideal-route post-meet recovery explains why the workout is rest in %s', language => {
  const t = translations[language];
  const workout = {
    type: 'rest',
    smartDayType: 'recovery',
    smartDecisionSummary: {
      reason: 'ideal-route',
      dayType: 'recovery',
    },
    smartIdealRoute: { stage: 'post-meet' },
  };

  expect(t.smartReasonIdealRoutePostMeetRecovery).toBeTruthy();
  expect(getSmartDecisionReasonDisplayText(workout.smartDecisionSummary, t, workout))
    .toBe(t.smartReasonIdealRoutePostMeetRecovery);
});

test.each(['nl', 'en', 'ca'])('TOO HARD route recovery explains the one-day adjustment without old fatigue thresholds in %s', language => {
  const t = translations[language];
  const workout = {
    type: 'rest',
    smartDayType: 'recovery',
    smartDecisionSummary: {
      reason: 'ideal-route',
      dayType: 'recovery',
      readiness: {
        recentFatigueScore: 3,
        recentFailedOrSkippedSetCount: 2,
        meetdayBlockers: ['fatigue', 'failed-skipped'],
        meetProjection: { available: true, label: 'C4W29' },
      },
    },
    smartIdealRoute: {
      stage: 'taper',
      transitionPending: true,
      adjustmentReason: 'too-hard-recovery',
    },
  };

  expect(getSmartDecisionReasonDisplayText(
    workout.smartDecisionSummary,
    t,
    workout
  )).toBe(t.smartReasonTooHardExtraRest);
  expect(getSmartModalDetailRows(workout, t)).toEqual([
    { label: t.expectedMeetWindow, value: 'C4W29' },
  ]);
});

test.each(['nl', 'en', 'ca'])('post-meet recovery includes its progress and purpose in %s', language => {
  const t = translations[language];
  const reason = getSmartDecisionReasonDisplayText({
    reason: 'post-meet-recovery',
    dayType: 'recovery',
    readiness: {
      postMeetRecoveryTarget: 3,
      postMeetRecoveryDaysCompleted: 0,
    },
  }, t);

  expect(reason).toBe(
    t.smartReasonPostMeetRecovery
      .replace('{current}', '1')
      .replace('{target}', '3')
  );
  expect(reason).not.toContain('{');
});

test.each(['nl', 'en', 'ca'])('post-meet Smart details replace obsolete meet-readiness and projection data in %s', language => {
  const t = translations[language];
  const rows = getSmartModalDetailRows({
    type: 'rest',
    smartDayType: 'recovery',
    smartDecisionSummary: {
      reason: 'post-meet-recovery',
      dayType: 'recovery',
      readiness: {
        lastMeetWorkoutNumber: 45,
        inPostMeetRecovery: true,
        postMeetRecoveryTarget: 3,
        postMeetRecoveryDaysCompleted: 0,
        lastMeetFailedOrSkippedSetCount: 1,
        meetPlanReady: true,
        meetPlanReadiness: {
          Squat: { readinessPhase: 'ready' },
        },
        meetProjection: { available: true, label: 'C3W48' },
      },
    },
  }, t);

  expect(rows).toEqual([
    { label: t.smartPostMeetStatus, value: t.smartPostMeetStatusText },
    {
      label: t.smartPostMeetRecoveryPlan,
      value: t.smartPostMeetRecoveryPlanText
        .replace('{current}', '1')
        .replace('{target}', '3'),
    },
    { label: t.smartPostMeetRecoveryReason, value: t.smartPostMeetRecoveryAfterMeet },
    { label: t.smartPostMeetNextStep, value: t.smartPostMeetNextStepText },
  ]);
  expect(rows.some(row => row.label === t.smartMeetStatus)).toBe(false);
  expect(rows.some(row => row.label === t.smartProjectedMeet)).toBe(false);
});

test.each(['nl', 'en', 'ca'])('meet-readiness labels explain the 90, 95 and 100 percent thresholds in %s', language => {
  const t = translations[language];

  expect(t.smartE1RM90Readiness).not.toBe('90% e1RM');
  expect(t.smartE1RM95Readiness).not.toBe('95% e1RM');
  expect(t.smartOneRMReadiness).toMatch(/100%/);
  expect(t.smartReadinessBasisText).toMatch(/e1RM/i);
  expect(t.smartReadinessBasisText.toLocaleLowerCase())
    .toContain(t.smartCycleEstimateShort.toLocaleLowerCase());
});

test('recovery and deload reasons stay visible beside structured Smart details', () => {
  expect(shouldShowSmartReasonWithStructuredDetails('recovery')).toBe(true);
  expect(shouldShowSmartReasonWithStructuredDetails('deload')).toBe(true);
  expect(shouldShowSmartReasonWithStructuredDetails('training')).toBe(false);
  expect(shouldShowSmartReasonWithStructuredDetails('meet')).toBe(false);
});

test('generic Ideal Route reasons are hidden for ordinary training and planned recovery', () => {
  expect(shouldShowSmartDecisionReason({
    reason: 'ideal-route',
    dayType: 'training',
  }, {
    type: 'training',
    smartIdealRoute: { stage: 'normal' },
  })).toBe(false);

  expect(shouldShowSmartDecisionReason({
    reason: 'ideal-route',
    dayType: 'recovery',
  }, {
    type: 'rest',
    smartIdealRoute: { stage: 'normal' },
  })).toBe(false);
});

test('informative Ideal Route adjustments and other Smart reasons remain visible', () => {
  expect(shouldShowSmartDecisionReason({
    reason: 'ideal-route',
    dayType: 'recovery',
  }, {
    type: 'rest',
    smartIdealRoute: {
      stage: 'normal',
      adjustmentReason: 'too-hard-recovery',
    },
  })).toBe(true);

  expect(shouldShowSmartDecisionReason({
    reason: 'ideal-route',
    dayType: 'recovery',
  }, {
    type: 'rest',
    smartIdealRoute: { stage: 'post-meet' },
  })).toBe(true);

  expect(shouldShowSmartDecisionReason({
    reason: 'fatigue-recovery',
    dayType: 'recovery',
  })).toBe(true);
});

test.each(['nl', 'en', 'ca'])('Smart workout titles are static and routine training needs no explanation in %s', language => {
  const t = translations[language];
  render(<SmartWorkoutHeader contentTitle="SBD" workout={{
    type: 'training', smartDayType: 'training',
    smartIdealRoute: { stage: 'normal' },
    smartDecisionSummary: { reason: 'ideal-route', dayType: 'training' },
  }} t={t} />);
  expect(screen.getByRole('heading', { level: 1, name: 'SBD' })).toHaveAttribute('data-testid', 'screen-title');
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(screen.queryByTestId('smart-workout-explanation')).not.toBeInTheDocument();
});

test.each(['nl', 'en', 'ca'])('extra recovery has a brief visible explanation without readiness claims in %s', language => {
  const t = translations[language];
  const workout = {
    type: 'rest', smartDayType: 'recovery',
    smartIdealRoute: { stage: 'normal', adjustmentReason: 'too-hard-recovery' },
    smartDecisionSummary: { reason: 'ideal-route', dayType: 'recovery' },
  };
  const { rerender } = render(<SmartWorkoutHeader workout={workout} meetDayEnabled={false} t={t} />);
  expect(screen.getByTestId('smart-workout-explanation')).toHaveTextContent(t.smartReasonTooHardExtraRest);
  rerender(<SmartWorkoutHeader workout={workout} meetDayEnabled t={t} />);
  expect(screen.getByTestId('smart-workout-explanation')).toHaveTextContent(t.smartReasonIdealRouteTooHardRecovery);
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
});

test.each(['nl', 'en', 'ca'])('fatigue details consistently show score, threshold and reason in %s', language => {
  const t = translations[language];
  const summary = {
    reason: 'fatigue-recovery',
    dayType: 'recovery',
    readiness: {
      recentFatigueScore: 2,
      recentFailedOrSkippedSetCount: 0,
    },
  };

  expect(getSmartModalDetailRows({ smartDecisionSummary: summary }, t))
    .toContainEqual({
      label: t.smartBlockerFatigue,
      value: t.smartFatigueRecoveryThresholdReached
        .replace('{current}', '2')
        .replaceAll('{target}', '2'),
    });
  expect(getSmartDecisionReasonDisplayText(summary, t))
    .toBe(t.smartReasonFatigueRecovery);
  expect(t.smartReasonFatigueRecovery).not.toContain('{details}');
});

test('post-meet recovery explains its purpose directly on the Workout screen', () => {
  render(<SmartWorkoutHeader workout={{
    type: 'rest', smartDayType: 'recovery',
    smartDecisionSummary: { reason: 'post-meet-recovery', dayType: 'recovery' },
  }} t={translations.en} />);
  expect(screen.getByTestId('smart-workout-explanation')).toHaveTextContent(translations.en.smartPostMeetStatusText);
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

test('a normal workout in the new cycle restores route to meet', () => {
  expect(getDashboardMeetState({
    type: 'training',
    smartDayType: 'training',
  })).toEqual({
    isMeetDay: false,
    hideRouteToMeet: false,
  });
});

test('meet attempts show their exact percentages instead of rounded duplicate 100% labels', () => {
  expect(formatWorkoutSetPercentDisplay({ labelKey: 'opener', pct: 0.9 })).toBe('90');
  expect(formatWorkoutSetPercentDisplay({ labelKey: 'secondAttempt', pct: 0.975 })).toBe('97.5');
  expect(formatWorkoutSetPercentDisplay({ labelKey: 'thirdAttempt', pct: 1.025 })).toBe('102.5');
});

test('ideal-route taper singles show their prescribed 90 percent until the weight is adjusted', () => {
  expect(formatWorkoutSetPercentDisplay({
    labelKey: 'topSingle',
    pct: 0.925,
    prescribedPct: 0.9,
  })).toBe('90');
  expect(formatWorkoutSetPercentDisplay({
    labelKey: 'topSingle',
    pct: 0.925,
    prescribedPct: 0.9,
    adjustedFromOriginal: true,
  })).toBe('92.5');
});

test('meet planner shows the weight unit inside the attempt value only', () => {
  render(
    <MeetPlanContent
      meetPlan={[{
        lift: 'Squat',
        oneRM: 145,
        opener: 130,
        second: 140,
        third: 150,
      }]}
      meetTotals={{ opener: 130, second: 140, third: 150 }}
      t={translations.nl}
      weightUnit="kg"
    />
  );

  expect(screen.getAllByText('130 kg').length).toBeGreaterThan(0);
  expect(screen.queryByText('kg')).not.toBeInTheDocument();
});

test('meet planner Back action keeps a compact centered button shape', () => {
  expect(meetPlanModalBackButtonStyle()).toMatchObject({
    display: 'block',
    width: 'min(160px, 100%)',
    margin: '16px auto 0',
    borderRadius: 'var(--kelani-button-radius)',
  });
});

test('Workout setup actions use compact centered button shapes', () => {
  expect(workoutSetupModalButtonStyle()).toMatchObject({
    display: 'block',
    width: 'fit-content',
    minWidth: 128,
    maxWidth: '100%',
    margin: '0 auto 10px',
    borderRadius: 'var(--kelani-button-radius)',
  });
  expect(workoutSetupModalButtonStyle('#fff', '14px auto 0').margin)
    .toBe('14px auto 0');
});

test('standalone modal, program and selection actions use compact centered button shapes', () => {
  expect(compactModalActionButtonStyle()).toMatchObject({
    display: 'block',
    width: 'fit-content',
    minWidth: 128,
    maxWidth: '100%',
    margin: '14px auto 0',
  });
  expect(compactProgramActionButtonStyle()).toMatchObject({
    display: 'block',
    width: 'fit-content',
    minWidth: 128,
    maxWidth: '100%',
    margin: '0 auto',
  });
  expect(selectionModalButtonStyle()).toMatchObject({
    display: 'block',
    width: 'fit-content',
    minWidth: 128,
    maxWidth: '100%',
    margin: '0 auto 6px',
  });
});

beforeAll(() => {
  Object.defineProperty(window, 'scrollTo', {
    value: jest.fn(),
    writable: true,
  });
});

test('renders the Kelani splash screen', () => {
  render(<App />);
  expect(screen.getByRole('img', { name: translations.en.appName })).toHaveAttribute('src', '/kelani-wordmark.png');
  expect(screen.queryByRole('heading', { name: translations.en.appName })).not.toBeInTheDocument();
});

test('offers backup import directly from the compact setup actions', async () => {
  localStorage.clear();
  render(<App />);

  expect(await screen.findByRole(
    'button',
    { name: 'Import backup' },
    { timeout: 3000 }
  )).toBeInTheDocument();
});

test('onboarding uses the full viewport without reserving absent navigation', async () => {
  localStorage.clear();
  render(<App />);

  const start = await screen.findByRole('button', { name: 'Get started' }, { timeout: 5000 });
  const welcomeStyles = readFileSync('src/WelcomeCarousel.css', 'utf8');
  for (const stage of ['welcome', 'welcome-auth']) {
    const content = screen.getByRole('main');
    expect(content).toHaveClass(stage);
    const rule = welcomeStyles.split('.' + stage + ' {')[1].split('}')[0];
    expect(rule).toMatch(/\bheight:\s*100dvh;/);
    expect(screen.queryByRole('button', { name: 'Dashboard' })).not.toBeInTheDocument();
    if (stage === 'welcome') fireEvent.click(start);
  }
});

test('new setup offers Smart directly without a Classic model choice', async () => {
  localStorage.clear();
  render(<App />);

  fireEvent.click(await screen.findByText('Get started', {}, { timeout: 5000 }));
  fireEvent.click(screen.getByRole('button', { name: 'Skip' }));
  expect(screen.queryByText('Kelani SBD Classic')).not.toBeInTheDocument();
  expect(screen.queryByText('Choose training model')).not.toBeInTheDocument();
  expect(screen.getByLabelText('Body weight')).toBeInTheDocument();
  expect(screen.getByRole('spinbutton', { name: 'Squat Weight' })).toBeInTheDocument();
  expect(screen.getByRole('spinbutton', { name: 'Bench Weight' })).toBeInTheDocument();
  expect(screen.getByRole('spinbutton', { name: 'Deadlift Weight' })).toBeInTheDocument();
  expect(screen.queryByText('Profile')).not.toBeInTheDocument();
  expect(screen.queryByText('Body data')).not.toBeInTheDocument();
});

test.each([
  ['Progressive SBD Route', 'standard', null],
  ['Practical SBD Route', 'practical', ['Squat', 'Bench']],
  ['Squat Priority', 'squatPriority', ['Deadlift', 'Squat']],
])('four-step onboarding persists %s and previews calculated training days', async (title, focus, lifts) => {
  localStorage.clear();
  render(<App />);

  fireEvent.click(await screen.findByText('Get started', {}, { timeout: 5000 }));
  fireEvent.click(screen.getByRole('button', { name: 'Skip' }));
  expect(screen.getByText('Step 2 of 4')).toBeVisible();
  fireEvent.change(screen.getByLabelText('Body weight'), { target: { value: '55' } });
  fireEvent.change(screen.getByRole('spinbutton', { name: 'Squat Weight' }), { target: { value: '45' } });
  fireEvent.change(screen.getByRole('spinbutton', { name: 'Bench Weight' }), { target: { value: '35' } });
  fireEvent.change(screen.getByRole('spinbutton', { name: 'Deadlift Weight' }), { target: { value: '62.5' } });
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));

  expect(screen.getByRole('heading', { level: 1, name: 'Choose Your Training Route' })).toBeVisible();
  expect(screen.getByText('Step 3 of 4')).toBeInTheDocument();
  expect(screen.getByText('Calculated starting level')).toBeInTheDocument();
  expect(screen.getByText('Beginner')).toBeInTheDocument();
  expect(screen.getByText('3 / 7')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: new RegExp(title) }));
  const explanation = title === 'Progressive SBD Route' ? translations.en.trainingFocusProgressiveExplanation
    : focus === 'practical' ? translations.en.trainingFocusPracticalExplanation : translations.en.trainingFocusBalancedExplanation;
  expect(screen.getByText(explanation)).toBeVisible();
  if (title === 'Progressive SBD Route') {
    expect(screen.queryByRole('combobox', { name: 'Training approach' })).not.toBeInTheDocument();
    expect(screen.getByText(translations.en.progressiveApproachHelp)).toBeVisible();
    const preview = screen.getByText('Per block · 7 days').parentElement;
    fireEvent.click(screen.getByRole('button', { name: 'Bench Priority' }));
    expect(preview).toHaveTextContent(translations.en.progressiveBench);
    expect(preview).toHaveTextContent('3×Bench');
    fireEvent.click(screen.getByRole('button', { name: 'Deadlift Priority' }));
    expect(preview).not.toHaveTextContent(translations.en.progressiveBench);
    expect(preview).toHaveTextContent('1×−1Squat');
    expect(preview).toHaveTextContent('3×+1Deadlift');
    fireEvent.click(screen.getByRole('button', { name: 'Standard' }));
  } else if (focus === 'squatPriority') {
    const preview = screen.getByText('Per block · 7 days').parentElement;
    expect(preview).toHaveTextContent('3×+1Squat');
    expect(preview).toHaveTextContent('1×−1Deadlift');
  }
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));

  expect(screen.getByRole('heading', { level: 1, name: translations.en.planSummaryTitle })).toBeVisible();
  expect(screen.getByText(title)).toBeVisible();
  expect(screen.getByText('Lift Priority')).toBeVisible();
  if (focus === 'squatPriority') expect(screen.getByText('Balanced SBD Route')).toBeVisible();
  expect(screen.getByText('Step 4 of 4')).toBeInTheDocument();
  expect(screen.getByText(translations.en.planProgress)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Back' }));
  expect(screen.getByRole('button', { name: new RegExp(title) })).toHaveAttribute('aria-pressed', 'true');
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  fireEvent.click(screen.getByRole('button', { name: 'Start training' }));

  await waitFor(() => {
    const saved = readProfile(localStorage);
    if (!lifts) {
      expect(saved.workoutSetup.progression).toBe('none');
      expect(saved.inProgress.workouts[0].smartIdealRoute.progression).toBeTruthy();
      return;
    }
    expect(saved.trainingFocus).toBe(focus);
    expect(saved.inProgress.workouts[2].lifts.map(block => block.lift))
      .toEqual(lifts);
  });
});

test('onboarding does not promise beginner-only squat focus at a higher starting level', async () => {
  localStorage.clear();
  render(<App />);

  fireEvent.click(await screen.findByText('Get started', {}, { timeout: 5000 }));
  fireEvent.click(screen.getByRole('button', { name: 'Skip' }));
  fireEvent.change(screen.getByLabelText('Body weight'), { target: { value: '80' } });
  fireEvent.change(screen.getByRole('spinbutton', { name: 'Squat Weight' }), { target: { value: '150' } });
  fireEvent.change(screen.getByRole('spinbutton', { name: 'Bench Weight' }), { target: { value: '100' } });
  fireEvent.change(screen.getByRole('spinbutton', { name: 'Deadlift Weight' }), { target: { value: '180' } });
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));

  expect(screen.getByText('Intermediate')).toBeInTheDocument();
  const days = screen.getByRole('combobox', { name: 'Training days per week' });
  expect(days).toHaveValue('4');
  expect(days.options).toHaveLength(4);
  fireEvent.change(days, { target: { value: '3' } });
  expect(screen.queryByRole('button', { name: /Squat and legs focus/ })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /Practical SBD Route/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  fireEvent.click(screen.getByRole('button', { name: 'Start training' }));

  await waitFor(() => {
    const saved = readProfile(localStorage);
    expect(saved.trainingFocus).toBe('practical');
    expect(saved.workoutSetup.weeklyTrainingDays).toBe(3);
    expect(saved.inProgress.workouts[1].type).toBe('rest');
    expect(saved.inProgress.workouts[0].lifts.map(block => block.lift))
      .toEqual(['Squat', 'Bench', 'Deadlift']);
  });
});

test('Classic can switch only before the current workout has user progress', () => {
  expect(canSwitchClassicToSmart('classic', {
    sets: [{ reps: 5, weight: 100, originalWeight: 100, done: false }],
  })).toBe(true);
  expect(canSwitchClassicToSmart('classic', {
    sets: [{ reps: 5, weight: 100, originalWeight: 100, done: true }],
  })).toBe(false);
  expect(canSwitchClassicToSmart('classic', {
    prepItems: [{ key: 'brace', done: true }],
  })).toBe(false);
  expect(canSwitchClassicToSmart('classic', {
    accessories: [{ done: [false, true] }],
  })).toBe(false);
  expect(canSwitchClassicToSmart('classic', {
    cooldownItems: [{ key: 'walk', done: true }],
  })).toBe(false);
  expect(canSwitchClassicToSmart('smart', {})).toBe(false);
});

test.each([100, 40])('finishing the compact setup keeps five reps at %i kg separate from the estimate', async weight => {
  localStorage.clear();
  const view = render(<App />);

  fireEvent.click(await screen.findByText('Get started', {}, { timeout: 5000 }));
  fireEvent.click(screen.getByRole('button', { name: 'Skip' }));
  fireEvent.change(screen.getByLabelText('Body weight'), {
    target: { value: '80' },
  });
  fireEvent.change(screen.getByRole('spinbutton', { name: 'Squat Weight' }), {
    target: { value: String(weight) },
  });
  fireEvent.change(screen.getByRole('spinbutton', { name: 'Squat Reps' }), {
    target: { value: '5' },
  });
  fireEvent.change(screen.getByRole('spinbutton', { name: 'Bench Weight' }), {
    target: { value: '75' },
  });
  fireEvent.change(screen.getByRole('spinbutton', { name: 'Deadlift Weight' }), {
    target: { value: '125' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  fireEvent.click(screen.getByRole('button', { name: 'Start training' }));

  await waitFor(() => {
    const saved = readProfile(localStorage);
    expect(saved.trainingModel).toBe('smart');
    expect(saved.weightUnit).toBe('kg');
    expect(saved.userProfile).toBeUndefined();
    expect(saved.prs.Squat).toBeCloseTo(weight * (1 + 5 / 30));
    expect(saved.cycleE1RMs).toBeUndefined();
    expect(saved.oneRMs).toEqual({
      Squat: weight,
      Bench: 75,
      Deadlift: 125,
    });
    expect(saved.smartIdealRouteStartCycle).toBe(1);
    expect(saved.inProgress.workouts[0].smartIdealRoute).toMatchObject({
      workoutNumber: 1,
      stage: 'normal',
      phase: 'triple',
    });
    expect(saved.bodyWeights[0].bodyWeight).toBe(80);
  });
  const saved = readProfile(localStorage);
  expect(saved.history).toContainEqual(expect.objectContaining({
    lift: 'Squat', seedMax: true, topWeight: weight, topReps: 5, e1rm: saved.prs.Squat,
  }));
  expect(saved.history).toContainEqual(expect.objectContaining({
    lift: 'Bench', topWeight: 75, topReps: 1, e1rm: 75,
  }));
  view.unmount();
  render(<App />);
  await screen.findByTestId('app-header', {}, { timeout: 3500 });
  const restored = readProfile(localStorage);
  expect(restored.history).toEqual(saved.history);
  expect(restored.oneRMs).toEqual(saved.oneRMs);
  expect(restored.prs).toEqual(saved.prs);
}, 12000);

test('every Smart set has a phase label without breaking the five-column grid', async () => {
  localStorage.clear();
  render(<App />);

  fireEvent.click(await screen.findByText('Get started', {}, { timeout: 5000 }));
  fireEvent.click(screen.getByRole('button', { name: 'Skip' }));
  fireEvent.change(screen.getByLabelText('Body weight'), { target: { value: '60' } });
  fireEvent.change(screen.getByRole('spinbutton', { name: 'Squat Weight' }), { target: { value: '50' } });
  fireEvent.change(screen.getByRole('spinbutton', { name: 'Bench Weight' }), { target: { value: '30' } });
  fireEvent.change(screen.getByRole('spinbutton', { name: 'Deadlift Weight' }), { target: { value: '65' } });
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  fireEvent.click(screen.getByRole('button', { name: 'Start training' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Workout' }));

  const squatGrid = await screen.findByTestId('workout-lift-grid-0');
  expect(squatGrid).toHaveStyle({ gridTemplateColumns: 'repeat(60, minmax(0, 1fr))' });
  expect(squatGrid.querySelectorAll('[data-workout-circle-item="true"]')).toHaveLength(3);
  expect(squatGrid.children[0]).toHaveStyle({ display: 'contents' });
  expect(squatGrid.children[1]).toHaveAttribute('data-testid', 'workout-set-group');
  expect(Array.from(squatGrid.querySelectorAll('[data-testid="workout-phase-tag"]')).map(tag => tag.textContent))
    .toEqual(['WU', 'TOP', 'BO']);
  const benchGrid = screen.getByTestId('workout-lift-grid-1');
  expect(Array.from(benchGrid.querySelectorAll('[data-testid="workout-phase-tag"]')).map(tag => tag.textContent))
    .toEqual(['TOP', 'BO', 'BO']);
  const [warmup, top, backoff] = squatGrid.querySelectorAll('[data-workout-circle-item="true"]');
  expect(warmup).toHaveStyle({ gridColumn: '1 / span 20', gridRow: '1' });
  expect(top).toHaveStyle({ gridColumn: '21 / span 20', gridRow: '1' });
  expect(backoff).toHaveStyle({ gridColumn: '41 / span 20', gridRow: '1' });
  expect(screen.queryByTestId('workout-warmup-label-0')).not.toBeInTheDocument();
  expect(screen.queryByTestId('workout-work-sets-label-0')).not.toBeInTheDocument();
});

test('opening Stats after Smart setup renders the screen and all tabs', async () => {
  localStorage.clear();
  render(<App />);

  fireEvent.click(await screen.findByText('Get started', {}, { timeout: 5000 }));
  fireEvent.click(screen.getByRole('button', { name: 'Skip' }));
  fireEvent.change(screen.getByLabelText('Body weight'), { target: { value: '60' } });
  fireEvent.change(screen.getByRole('spinbutton', { name: 'Squat Weight' }), { target: { value: '50' } });
  fireEvent.change(screen.getByRole('spinbutton', { name: 'Bench Weight' }), { target: { value: '30' } });
  fireEvent.change(screen.getByRole('spinbutton', { name: 'Deadlift Weight' }), { target: { value: '65' } });
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  fireEvent.click(screen.getByRole('button', { name: 'Start training' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Statistics' }));

  expect(await screen.findByTestId('stats-screen')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Lifts' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Total' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Body' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Health' })).toBeInTheDocument();
  for (const tab of ['Total', 'Body', 'Health', 'Lifts']) {
    fireEvent.click(screen.getByRole('button', { name: tab }));
    expect(screen.getByTestId('stats-screen')).toBeInTheDocument();
  }
});

test('set phase labels distinguish top sets, back-offs, work and meet attempts', () => {
  expect(['topTriple', 'topDouble', 'topSingle', 'heavySingle', 'backoff', 'workSets', 'opener', 'secondAttempt', 'thirdAttempt']
    .map(labelKey => getWorkoutSetPhaseTag({ labelKey }, translations.en)))
    .toEqual(['TOP', 'TOP', 'TOP', 'TOP', 'BO', 'WORK', '1st', '2nd', '3rd']);
  expect(['opener', 'secondAttempt', 'thirdAttempt']
    .map(labelKey => getWorkoutSetPhaseTag({ labelKey }, translations.nl)))
    .toEqual(['1e', '2e', '3e']);
});

test('a legacy Smart save ignores and removes its frozen cycle e1RM load basis', async () => {
  localStorage.clear();
  localStorage.setItem('kel-powerlifting-user-data-v1', JSON.stringify({
    version: 1,
    trainingModel: 'smart',
    currentCycle: 1,
    prs: { Squat: 112.5, Bench: 75, Deadlift: 125 },
    oneRMs: { Squat: 100, Bench: 75, Deadlift: 125 },
    oneRMStateVersion: 2,
    cycleE1RMs: { Squat: 150, Bench: 150, Deadlift: 200 },
    history: [
      { workoutNumber: 0, cycle: 0, seedMax: true, lift: 'Squat', topWeight: 100, topReps: 1, e1rm: 100 },
      { workoutNumber: 0, cycle: 0, seedMax: true, lift: 'Bench', topWeight: 75, topReps: 1, e1rm: 75 },
      { workoutNumber: 0, cycle: 0, seedMax: true, lift: 'Deadlift', topWeight: 125, topReps: 1, e1rm: 125 },
      {
        workoutNumber: 1,
        cycle: 1,
        lift: 'Squat',
        topWeight: 90,
        topReps: 5,
        e1rm: 105,
        workoutEffort: 'good',
        workoutSnapshot: {
          number: 1,
          type: 'training',
          lifts: [{
            lift: 'Squat',
            sets: [{ weight: 90, reps: 5, done: true, failed: false, skipped: false }],
          }],
        },
      },
    ],
  }));

  render(<App />);

  await waitFor(() => {
    const saved = readProfile(localStorage);
    expect(saved.prs.Squat).toBe(112.5);
    expect(saved.oneRMs).toEqual({ Squat: 100, Bench: 75, Deadlift: 125 });
    expect(saved.cycleE1RMs).toBeUndefined();
    expect(saved.smartIdealRouteStartCycle).toBe(1);
    expect(saved.inProgress.workouts[1]).toMatchObject({
      number: 2,
      smartIdealRoute: {
        workoutNumber: 3,
        stage: 'normal',
        phase: 'triple',
      },
    });
    expect(saved.inProgress.workouts[1].lifts.find(block => block.lift === 'Deadlift').sets[0])
      .toMatchObject({ weight: 115.5, reps: 1, pct: 0.925 });
  });
});

test('an existing Classic user keeps Classic and can make the one-way switch to Smart', async () => {
  localStorage.clear();
  localStorage.setItem('kel-powerlifting-user-data-v1', JSON.stringify({
    version: 1,
    trainingModel: 'classic',
    currentCycle: 1,
    prs: { Squat: 100, Bench: 75, Deadlift: 125 },
    history: [
      { workoutNumber: 0, cycle: 0, seedMax: true, lift: 'Squat', topWeight: 100, topReps: 1, e1rm: 100 },
      { workoutNumber: 0, cycle: 0, seedMax: true, lift: 'Bench', topWeight: 75, topReps: 1, e1rm: 75 },
      { workoutNumber: 0, cycle: 0, seedMax: true, lift: 'Deadlift', topWeight: 125, topReps: 1, e1rm: 125 },
    ],
  }));
  render(<App />);

  fireEvent.click(await screen.findByRole(
    'button',
    { name: 'Settings' },
    { timeout: 3000 }
  ));
  expect(screen.getByText('Model')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Model' }));
  expect(screen.getByText('Switch to Smart Training')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Switch permanently to Smart' }));

  await waitFor(() => {
    expect(screen.queryByText('Model')).not.toBeInTheDocument();
    const saved = readProfile(localStorage);
    expect(saved.trainingModel).toBe('smart');
  });
});

test('beginner explicitly opts into squat priority from a legacy profile', async () => {
  localStorage.clear();
  localStorage.setItem('kel-powerlifting-user-data-v1', JSON.stringify({
    version: 1, trainingModel: 'smart', trainingFocus: 'beginnerSquat', currentCycle: 1,
    prs: { Squat: 45, Bench: 35, Deadlift: 62.5 }, history: [],
  }));
  render(<App />);
  fireEvent.click(await screen.findByRole('button', { name: 'Settings' }, { timeout: 3000 }));
  fireEvent.click(screen.getByRole('button', { name: 'Training route', description: 'Balanced SBD Route' }));
  fireEvent.click(screen.getByRole('button', { name: 'Squat Priority' }));
  await waitFor(() => {
    const saved = readProfile(localStorage);
    expect(saved.trainingFocus).toBe('squatPriority');
    expect(saved.inProgress.workouts[4].lifts.map(block => block.lift)).toEqual(['Bench', 'Squat']);
  });
});

test('Beginner can select the practical route and revisit its settings', async () => {
  localStorage.clear();
  localStorage.setItem('kel-powerlifting-user-data-v1', JSON.stringify({
    version: 1,
    trainingModel: 'smart',
    currentCycle: 1,
    prs: { Squat: 45, Bench: 35, Deadlift: 62.5 },
    history: [],
  }));
  render(<App />);

  fireEvent.click(await screen.findByRole('button', { name: 'Settings' }, { timeout: 3000 }));
  expect(screen.getByText('Cycle 1')).toBeInTheDocument();
  expect(screen.getByText('Workout 1')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Experience level: Beginner' })).toBeInTheDocument();
  expect(screen.getByTestId('app-header')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Training route', description: 'Balanced SBD Route' }));
  expect(screen.getByText('Spread heavy sets across different workouts.')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Squat Priority' })).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Practical SBD Route' }));

  await waitFor(() => {
    const saved = readProfile(localStorage);
    expect(saved.trainingFocus).toBe('practical');
    expect(saved.inProgress.workouts[2].lifts.map(block => block.lift))
      .toEqual(['Squat', 'Bench']);
  });
  expect(screen.getByRole('button', { name: 'Practical SBD Route' })).toHaveAttribute('aria-pressed', 'true');
  const sheet = screen.getByRole('dialog', { name: 'Training route' });
  expect(within(sheet).getAllByRole('button', { name: 'Close' })).toHaveLength(1);
  fireEvent.click(within(sheet).getByRole('button', { name: 'Close' }));
  expect(sheet).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Training route', description: 'Practical SBD Route' })).toBeInTheDocument();
});

test('Smart workout dates appear on Dashboard and in the Program completion-label space', async () => {
  localStorage.clear();
  localStorage.setItem('language', 'en');
  localStorage.setItem('kel-powerlifting-user-data-v1', JSON.stringify({
    version: 1,
    trainingModel: 'smart',
    currentCycle: 1,
    prs: { Squat: 100, Bench: 75, Deadlift: 125 },
    history: [],
  }));

  render(<App />);

  fireEvent.click(await screen.findByRole('button', { name: 'Dashboard' }, { timeout: 3000 }));
  expect(screen.getByTestId('dashboard-workout-schedule-date'))
    .toHaveTextContent(/^TODAY$/);
  expect(screen.getByTestId('dashboard-expected-meet-date'))
    .toHaveTextContent(/^Expected meet: .+ · C\d+W\d+$/);
  expect(screen.getByTestId('dashboard-expected-meet-date')).toHaveStyle({
    overflowWrap: 'anywhere',
  });

  fireEvent.click(screen.getByRole('button', { name: 'Program' }));
  for (const [number, date] of [[1, 'Today'], [2, 'Tomorrow']]) {
    const card = await screen.findByTestId(`program-workout-${number}`);
    const badge = within(card).getByTestId(`program-workout-schedule-date-${number}`);
    expect(badge.textContent).toBe(date);
    expect(badge.tagName).toBe('SPAN');
    expect(badge).toHaveStyle({ textTransform: 'uppercase' });
    expect(badge.previousElementSibling).toHaveTextContent(/\S/);
  }
  expect(screen.getByTestId('program-workout-1')).toHaveAttribute('aria-current', 'step');
  expect(screen.getByTestId('program-workout-2')).not.toHaveAttribute('aria-current');
  expect(screen.queryByText(translations.en.programNext)).not.toBeInTheDocument();
});

test('the Dashboard shows only the Tomorrow badge for the next rest day after training today', async () => {
  localStorage.clear();
  localStorage.setItem('language', 'en');
  const { generateWorkoutsForTrainingModel } = await import('./smartTrainingEngine');
  const prs = { Squat: 160, Bench: 100, Deadlift: 200 };
  const workoutSetup = createWorkoutSetup({ meetDayEnabled: false });
  const plan = generateWorkoutsForTrainingModel('smart', {
    squat: prs.Squat, bench: prs.Bench, deadlift: prs.Deadlift,
    athleteLevel: 'intermediate', currentCycle: 1, history: [], workoutSetup,
  });
  const restIndex = plan.findIndex(workout => workout.type === 'rest');
  const history = plan.slice(0, restIndex).map(workout => ({
    cycle: 1, workoutNumber: workout.number, date: localDateKey(),
    workoutSnapshot: { ...workout, completed: true, workoutEffort: 'good' },
  }));
  localStorage.setItem('kel-powerlifting-user-data-v1', JSON.stringify({
    version: 1, trainingModel: 'smart', currentCycle: 1, prs, oneRMs: prs,
    bodyWeights: [{ bodyWeight: 100 }], history, workoutSetup,
  }));

  render(<App />);
  const badge = await screen.findByTestId('dashboard-workout-schedule-date', {}, { timeout: 3000 });
  expect(badge).toHaveTextContent(/^TOMORROW$/);
  expect(badge.querySelector('span')).toHaveStyle({ textTransform: 'uppercase' });
  expect(screen.getByText(translations.en.restAndRecovery)).toBeVisible();
});

test.each(['en', 'nl', 'ca'])('meet Dashboard distinguishes relative badges and full dates in %s', language => {
  const t = translations[language];
  const props = { t, meetPlan: [], meetTotals: {} };
  const renderCard = (scheduleDateLabel, relativeDate) => (
    <div style={{ width: 280 }}>
      <MeetDayDashboardPlan {...props} scheduleDateLabel={scheduleDateLabel} relativeDate={relativeDate} />
    </div>
  );
  const view = render(renderCard(t.today, true));
  const schedule = () => screen.getByTestId('dashboard-workout-schedule-date');
  expect(schedule().textContent).toBe(t.today);
  expect(schedule().querySelector('span')).toHaveStyle({ textTransform: 'uppercase' });

  const longLabel = `${t.tomorrow} ${t.sbdMeetDay || t.meetDay} ${t.restAndRecovery}`;
  view.rerender(renderCard(longLabel, true));
  expect(schedule().textContent).toBe(longLabel);
  expect(schedule().querySelector('span')).toHaveStyle({
    maxWidth: '100%', boxSizing: 'border-box', overflowWrap: 'anywhere',
  });
  view.rerender(renderCard(longLabel, false));
  expect(schedule().textContent).toBe(longLabel);
  expect(schedule().querySelector('span')).toBeNull();
});

test('the plate calculator shows the current weight-limit note every time it opens', async () => {
  localStorage.clear();
  localStorage.setItem('language', 'en');
  const t = translations.en;
  const prs = { Squat: 160, Bench: 100, Deadlift: 200 };
  localStorage.setItem('kel-powerlifting-user-data-v1', JSON.stringify({
    version: 1, trainingModel: 'smart', currentCycle: 1, prs, oneRMs: prs,
    bodyWeights: [{ bodyWeight: 100 }], history: [], weightLimits: { Squat: 70 },
    workoutSetup: createWorkoutSetup({ preparationMode: 'off' }),
  }));
  render(<App />);
  fireEvent.click(await screen.findByRole('button', { name: t.workout }, { timeout: 3000 }));
  const adjustedWeight = screen.getAllByRole('button', {
    name: `${t.plateCalculatorTitle}: 70 kg. ${t.weightLimitAdjusted}`,
  })[0];
  const ordinaryWeight = screen.getAllByRole('button', { name: `${t.plateCalculatorTitle}: 20 kg` })[0];
  const openCalculator = async weight => {
    fireEvent.click(weight);
    await screen.findByRole('heading', { name: t.plateCalculatorTitle });
  };
  const closeCalculator = () => {
    const panel = screen.getByRole('heading', { name: t.plateCalculatorTitle }).parentElement;
    fireEvent.click(within(panel).getByRole('button', { name: t.plateCalculatorClose }));
  };

  await openCalculator(adjustedWeight);
  expect(screen.getByText(/Your weight limit reduces this set from .* to 70 kg\./)).toBeVisible();
  closeCalculator();
  expect(screen.queryByText(/Your weight limit reduces this set/)).not.toBeInTheDocument();
  await openCalculator(ordinaryWeight);
  expect(screen.queryByText(/Your weight limit reduces this set/)).not.toBeInTheDocument();
  closeCalculator();
  await openCalculator(adjustedWeight);
  expect(screen.getByText(/Your weight limit reduces this set from .* to 70 kg\./)).toBeVisible();
});

test('Smart practical route is available above beginner and immediately replaces an untouched workout', async () => {
  localStorage.clear();
  localStorage.setItem('kel-powerlifting-user-data-v1', JSON.stringify({
    version: 1,
    trainingModel: 'smart',
    currentCycle: 1,
    prs: { Squat: 150, Bench: 100, Deadlift: 180 },
    bodyWeights: [{ bodyWeight: 80 }],
    history: [],
  }));
  render(<App />);

  fireEvent.click(await screen.findByRole('button', { name: 'Settings' }, { timeout: 3000 }));
  fireEvent.click(screen.getByRole('button', { name: 'Training route', description: 'Balanced SBD Route' }));
  expect(screen.getByText(/Spread heavy sets across different workouts/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Practical SBD Route' }));

  await waitFor(() => {
    const saved = readProfile(localStorage);
    expect(saved.trainingFocus).toBe('practical');
    expect(saved.inProgress.workouts[0].lifts.map(block => [
      block.lift,
      block.intensityRole,
    ])).toEqual([
      ['Squat', 'heavy'],
      ['Bench', 'heavy'],
      ['Deadlift', 'heavy'],
    ]);
  });

  expect(screen.getByRole('button', { name: 'Practical SBD Route' })).toHaveAttribute('aria-pressed', 'true');
  const sheet = screen.getByRole('dialog', { name: 'Training route' });
  expect(within(sheet).getAllByRole('button', { name: 'Close' })).toHaveLength(1);
  fireEvent.click(within(sheet).getByRole('button', { name: 'Close' }));
  expect(sheet).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Training route', description: 'Practical SBD Route' })).toBeInTheDocument();
});

test('Smart priority is available above beginner without activating a stale focus', async () => {
  localStorage.clear();
  localStorage.setItem('kel-powerlifting-user-data-v1', JSON.stringify({
    version: 1,
    trainingModel: 'smart',
    trainingFocus: 'beginnerSquat',
    currentCycle: 1,
    prs: { Squat: 150, Bench: 100, Deadlift: 180 },
    bodyWeights: [{ bodyWeight: 80 }],
    history: [],
  }));
  render(<App />);

  fireEvent.click(await screen.findByRole('button', { name: 'Settings' }, { timeout: 3000 }));
  fireEvent.click(screen.getByRole('button', { name: 'Training route', description: 'Balanced SBD Route' }));
  expect(screen.getByText('Spread heavy sets across different workouts.')).toBeInTheDocument();
  expect(screen.queryByText('Squat priority currently applies only at beginner level. Higher levels keep the balanced route.')).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: /Squat Priority/ })).toHaveAttribute('aria-pressed', 'false');
  await waitFor(() => {
    expect(readProfile(localStorage).trainingFocus).toBe('standard');
  });
});

test('settings combines About and Updates in one modal', async () => {
  localStorage.clear();
  localStorage.setItem('kel-powerlifting-user-data-v1', JSON.stringify({
    version: 1,
    trainingModel: 'classic',
    currentCycle: 1,
    prs: { Squat: 100, Bench: 75, Deadlift: 125 },
    history: [
      { workoutNumber: 0, cycle: 0, seedMax: true, lift: 'Squat', topWeight: 100, topReps: 1, e1rm: 100 },
      { workoutNumber: 0, cycle: 0, seedMax: true, lift: 'Bench', topWeight: 75, topReps: 1, e1rm: 75 },
      { workoutNumber: 0, cycle: 0, seedMax: true, lift: 'Deadlift', topWeight: 125, topReps: 1, e1rm: 125 },
    ],
  }));
  localStorage.setItem('kelani-whats-new-last-seen-version', import.meta.env.VITE_APP_VERSION || 'dev');
  render(<App />);

  fireEvent.click(await screen.findByRole(
    'button',
    { name: 'Settings' },
    { timeout: 3000 }
  ));

  // The identity facts must not sit directly on the settings screen -
  // only a compact row with a button that opens them in a modal.
  expect(screen.queryByText(/com\.kelani\.sbdtracker/)).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Support' })).not.toBeInTheDocument();
  expect(screen.getByText('About & Updates')).toBeInTheDocument();
  expect(screen.queryByText('Updates')).not.toBeInTheDocument();

  fireEvent.click(within(screen.getByTestId('regular-settings-cluster')).getByRole('button', { name: 'About & Updates' }));

  expect(screen.getByRole('heading', { name: translations.en.appName })).toBeInTheDocument();
  expect(screen.getByLabelText('Automatically check for updates')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Check now' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Support' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Share usage data' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'GitHub repo' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'IzzyOnDroid (NeoStore)' })).not.toBeInTheDocument();
  const mainActionButtons = ['Share Kelani', 'Contact',
    'Support Kelani', 'About Kelani']
    .map(name => screen.getByRole('button', { name }));
  expect(screen.queryByRole('button', { name: 'Feedback' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Share your experience' })).not.toBeInTheDocument();
  const actions = mainActionButtons[0].parentElement;
  expect(actions).toHaveClass('kelani-button-grid', 'about-actions');
  expect(actions.children).toHaveLength(4);
  mainActionButtons.forEach(button => expect(button.parentElement).toBe(actions));
  const openSpy = jest.spyOn(window, 'open').mockImplementation(() => {});
  fireEvent.click(screen.getByRole('button', { name: 'Contact' }));
  expect(openSpy).toHaveBeenCalledWith('mailto:mburgosfr@gmail.com?subject=Kelani', '_blank', 'noopener,noreferrer');
  fireEvent.click(screen.getByRole('button', { name: 'Support Kelani' }));
  expect(openSpy).toHaveBeenCalledWith('https://github.com/sponsors/mburgosfr-star?frequency=one-time', '_blank', 'noopener,noreferrer');

  const projectButton = screen.getByRole('button', { name: 'About Kelani' });
  fireEvent.click(projectButton);
  expect(screen.getByRole('heading', { name: 'About Kelani' })).toBeInTheDocument();
  const backgroundModal = screen.getByRole('heading', {
    name: translations.en.appName, hidden: true,
  }).closest('.sheet-overlay');
  expect(backgroundModal).toHaveAttribute('inert');
  expect(backgroundModal.style.zIndex).toBe('650');
  expect(screen.getByRole('heading', { name: 'About Kelani' })
    .closest('.sheet-overlay').style.zIndex).toBe('660');
  expect(screen.queryByRole('button', { name: 'Support' })).not.toBeInTheDocument();
  const details = screen.getByText(translations.en.aboutTechnical);
  expect(details.closest('details').open).toBe(false);
  fireEvent.click(details);
  expect(details.closest('details').open).toBe(true);
  expect(screen.getByRole('button', { name: 'GitHub repo' })).toBeInTheDocument();
  expect(screen.queryByText('IzzyOnDroid (NeoStore)')).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Verify release' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Back' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Close' })).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Back' }).closest('.sheet-heading'))
    .toHaveAttribute('data-back', 'true');
  expect(screen.getByRole('button', { name: 'Verify release' }).parentElement)
    .toBe(screen.getByRole('button', { name: 'GitHub repo' }).parentElement);
  const packageValue = screen.getByText(/com\.kelani\.sbdtracker/);
  expect(packageValue).toBeInTheDocument();
  expect(packageValue.style.overflowWrap).toBe('anywhere');
  expect(screen.getByText(
    /15d23f2e5ee95ebc2a530b48be6f27dad7a568f722bc819f4571b3470a2ff39d/
  ).style.overflowWrap).toBe('anywhere');

  const projectActionButtons = [
    'Verify release',
    'GitHub repo',
  ].map(name => screen.getByRole('button', { name }));
  expect(new Set(projectActionButtons.map(button => button.style.minHeight)))
    .toEqual(new Set(['var(--kelani-button-height)']));
  fireEvent.click(screen.getByRole('button', { name: 'Verify release' }));
  expect(openSpy).toHaveBeenCalledWith(
    'https://github.com/mburgosfr-star/kelani-sbd-tracker/blob/main/VERIFY.md',
    '_blank',
    'noopener,noreferrer'
  );
  openSpy.mockRestore();

  fireEvent.click(screen.getByRole('button', { name: 'Back' }));
  expect(screen.getByRole('heading', { name: translations.en.appName })).toBeInTheDocument();
  expect(screen.getByLabelText('Automatically check for updates')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'GitHub repo' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'IzzyOnDroid (NeoStore)' })).not.toBeInTheDocument();
  const updatesRow = screen.getByRole('button', { name: translations.en.whatsNewView }).parentElement;
  expect(updatesRow).toHaveClass('about-version');
  expect(updatesRow).toHaveTextContent(translations.en.versionLabel);
  fireEvent.click(within(updatesRow).getByRole('button'));
  expect(screen.queryByRole('button', { name: 'Close' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Back' }));
  expect(screen.getByRole('heading', { name: translations.en.appName })).toBeInTheDocument();
  const checkRow = screen.getByRole('button', { name: 'Check now' }).parentElement;
  expect(checkRow).toHaveClass('kelani-button-grid');
  expect(screen.getByRole('button', { name: 'Close' }).closest('.sheet-heading')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Close' }));
  expect(screen.queryByText(/com\.kelani\.sbdtracker/)).not.toBeInTheDocument();
});


test.each(['training', 'rest', 'meet'])(
  'future Smart %s opens read-only from Program without advancing or changing training',
  async type => {
    localStorage.clear();
    localStorage.setItem('language', 'en');
    localStorage.setItem('kel-powerlifting-user-data-v1', JSON.stringify({
      version: 1, trainingModel: 'smart', currentCycle: 1,
      prs: { Squat: 150, Bench: 100, Deadlift: 180 }, history: [],
    }));
    const view = render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: 'Program' }, { timeout: 3000 }));
    const before = readProfile(localStorage);
    const index = before.inProgress.workouts.findIndex((workout, i) =>
      i > before.inProgress.currentIndex && workout.type === type && workout.smartVisible !== false
    );
    expect(index).toBeGreaterThan(0);
    const card = await screen.findByTestId(`program-workout-${before.inProgress.workouts[index].number}`);
    expect(card).toHaveAttribute('aria-disabled', 'false');
    if (type === 'rest') fireEvent.keyDown(card, { key: 'Enter' });
    else fireEvent.click(card);

    expect(await screen.findAllByText(translations.en.preview)).toHaveLength(1);
    const completion = screen.getByRole('button', { name: translations.en.previewNotCompletable });
    expect(completion).toBeDisabled();
    expect(screen.queryByRole('button', { name: translations.en.activateWorkout })).not.toBeInTheDocument();
    screen.queryAllByTestId('workout-circle-reps').forEach(reps => {
      expect(reps.closest('button')).toBeDisabled();
      fireEvent.click(reps.closest('button'));
    });
    fireEvent.click(completion);
    await waitFor(() => {
      const saved = readProfile(localStorage);
      expect(saved.inProgress.selectedIndex).toBe(index);
      expect(saved.inProgress.currentIndex).toBe(before.inProgress.currentIndex);
      expect(saved.inProgress.workouts).toEqual(before.inProgress.workouts);
      expect(saved.history).toEqual(before.history);
    });
    fireEvent.click(screen.getByRole('button', { name: 'Workout', exact: true }));
    await waitFor(() => expect(screen.queryAllByText(translations.en.preview)).toHaveLength(0));
    expect(readProfile(localStorage).inProgress.selectedIndex)
      .toBe(before.inProgress.currentIndex);
    view.unmount();
  }
);

test.each([['en', 'Intermediate'], ['nl', 'Gemiddeld'], ['ca', 'Intermedi']])(
  'the header shows the localized level, cycle and workout in %s', (language, level) => {
    const t = translations[language];
    render(<AppHeader t={t} currentCycle={12} workoutNumber={30} athleteLevel="intermediate" />);
    const header = screen.getByTestId('app-header');
    expect(header).toHaveStyle({ height: `${BOTTOM_NAV_SPACE}px`, boxSizing: 'border-box' });
    expect(screen.getByRole('button', { name: t.aboutAndUpdates }).querySelector('img'))
    .toHaveAttribute('src', '/kelani-wordmark.png');
    const lines = within(header).getByTestId('header-context-lines');
    const [levelLine, cycleLine, workoutLine] = lines.children;
    expect(levelLine).toHaveTextContent(level);
    expect(cycleLine.firstElementChild).toHaveTextContent('i');
    expect(cycleLine.lastElementChild).toHaveTextContent(`${t.cycle} 12`);
    expect(workoutLine).toHaveTextContent(`${t.workout} 30`);
    const info = within(header).getByRole('button', { name: `${t.athleteLevelBadgeLabel}: ${level}` });
    expect(info).toHaveStyle({ minHeight: '60px' });
    fireEvent.click(info);
    expect(screen.getByText(t.athleteLevelModalTitle)).toBeInTheDocument();
  }
);

test('all main screens keep accessible names but only Workout retains its visible title', async () => {
  localStorage.clear();
  localStorage.setItem('kel-powerlifting-user-data-v1', JSON.stringify({
    version: 1, trainingModel: 'smart', currentCycle: 1,
    prs: { Squat: 100, Bench: 75, Deadlift: 125 }, history: [],
    showWhatsNewAfterUpdates: false,
  }));
  render(<App />);
  await screen.findByRole('button', { name: 'Workout' }, { timeout: 3000 });
  for (const label of ['Dashboard', 'Program', 'Workout', 'Statistics', 'Settings']) {
    fireEvent.click(screen.getByRole('button', { name: label }));
    expect(screen.getAllByTestId('app-header')).toHaveLength(1);
    const header = screen.getByTestId('app-header');
    expect(header).toHaveStyle({ height: `${BOTTOM_NAV_SPACE}px` });
    expect(header.querySelector('[role="heading"], h1, h2')).toBeNull();
    expect(screen.getByTestId('app-viewport')).toHaveStyle({ paddingTop: `${BOTTOM_NAV_SPACE}px` });
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    if (label === 'Workout') {
      expect(screen.getByTestId('screen-title')).toBeInTheDocument();
      expect(screen.queryByTestId('screen-label')).not.toBeInTheDocument();
    } else {
      expect(screen.queryByTestId('screen-title')).not.toBeInTheDocument();
      expect(screen.getByTestId('screen-label')).toHaveStyle({
        position: 'absolute', width: '1px', height: '1px', margin: '-1px',
      });
    }
  }
});

test('Program opens the whole timeline around the current workout and lets the user scroll away', () => {
  let resize;
  vi.stubGlobal('ResizeObserver', class {
    constructor(callback) { resize = callback; }
    observe() {}
    disconnect() {}
  });
  try {
    const workouts = Array.from({ length: 12 }, (_, i) => ({ number: i + 1, type: 'rest' }));
    const program = currentIndex => <AllWorkouts workouts={workouts}
      currentIndex={currentIndex} trainingModel="smart" t={translations.en} />;
    const view = render(program(4));
    const list = screen.getByTestId('screen-scroll-content');
    const calendar = screen.getByRole('group', { name: translations.en.programCalendar });
    expect(calendar.previousElementSibling).toBe(screen.getByRole('heading', { level: 1 }));
    expect(list.previousElementSibling).toBe(calendar);
    expect(within(list).getAllByRole('button')).toHaveLength(12);
    expect(screen.queryByRole('button', { name: /Show (all|fewer) workouts/i })).not.toBeInTheDocument();

    Object.defineProperty(list, 'clientHeight', { configurable: true, value: 600 });
    list.firstElementChild.getBoundingClientRect = () => ({ top: 50, height: 1000 });
    const card = number => screen.getByTestId(`program-workout-${number}`);
    card(5).getBoundingClientRect = () => ({ top: 450, height: 100 });
    card(1).getBoundingClientRect = () => ({ top: 50, height: 80 });
    card(3).getBoundingClientRect = () => ({ top: 220, height: 80 });
    card(12).getBoundingClientRect = () => ({ top: 910, height: 140 });

    // Even an already visible card moves to the middle when layout becomes available.
    resize();
    expect(list.scrollTop).toBe(158);
    expect(list.parentElement.scrollTop).toBe(0);
    list.scrollTop = 48;
    fireEvent.scroll(list);
    view.rerender(program(4));
    resize();
    expect(list.scrollTop).toBe(48);

    view.rerender(program(0));
    expect(list.style.paddingBlock).toBe('8px 8px');
    expect(list.scrollTop).toBe(0);
    view.rerender(program(2));
    expect(list.style.paddingBlock).toBe('8px 8px');
    expect(list.scrollTop).toBe(0);
    expect(card(3)).toHaveAttribute('aria-current', 'step');
    view.rerender(program(11));
    expect(list.style.paddingBlock).toBe('8px 230px');
    expect(list.scrollTop).toBe(638);
    expect(card(12)).toHaveAttribute('aria-current', 'step');
    view.unmount();
  } finally {
    vi.unstubAllGlobals();
  }
});

test('a long Program opens around the current workout and loads details on scroll or focus', () => {
  let notify;
  const disconnect = vi.fn();
  vi.stubGlobal('IntersectionObserver', class {
    constructor(callback) { notify = callback; }
    observe() {}
    disconnect() { disconnect(); }
  });
  try {
    const workouts = Array.from({ length: 240 }, (_, index) => ({ number: index + 1, type: 'rest' }));
    const onSelect = vi.fn();
    const renderProgram = entries => <AllWorkouts workouts={entries} currentIndex={210}
      trainingModel="smart" onSelect={onSelect} t={translations.en} />;
    const view = render(renderProgram(workouts.slice(0, 211)));
    const region = screen.getByTestId('screen-scroll-content');
    const card = n => within(region).getByTestId(`program-workout-${n}`);
    const detailCount = () => region.querySelectorAll('.kelani-program-card-header').length;
    expect(card(211)).toHaveAttribute('aria-current', 'step');
    expect(card(211)).toHaveTextContent(translations.en.restAndRecovery);
    expect(detailCount()).toBe(5);

    // The forecast arriving must not replace the active workout or mount every detail.
    const current = card(211);
    view.rerender(renderProgram(workouts));
    expect(card(211)).toBe(current);
    expect(detailCount()).toBe(9);
    expect(card(1)).toHaveAttribute('data-deferred');
    const intersect = (target, isIntersecting) => act(() =>
      notify([{ target, isIntersecting, boundingClientRect: { height: 75 } }]));
    intersect(card(1), true);
    expect(card(1)).toHaveTextContent(translations.en.restAndRecovery);
    intersect(card(1), false);
    expect(card(1)).toHaveAttribute('data-deferred');
    expect(card(1)).toHaveStyle({ blockSize: '75px' });

    fireEvent.focus(card(240));
    expect(card(240)).toHaveTextContent(translations.en.restAndRecovery);
    fireEvent.keyDown(card(240), { key: 'Enter' });
    expect(onSelect).toHaveBeenCalledWith(239);
    fireEvent.blur(card(240));
    expect(card(240)).toHaveAttribute('data-deferred');
    view.unmount();
    expect(disconnect).toHaveBeenCalled();
  } finally {
    vi.unstubAllGlobals();
  }
});

test('Settings replaces the reset row with New cycle without adding rows', async () => {
  localStorage.clear();
  localStorage.setItem('kel-powerlifting-user-data-v1', JSON.stringify({
    version: 1, trainingModel: 'smart', currentCycle: 1,
    prs: { Squat: 100, Bench: 75, Deadlift: 125 }, history: [], showWhatsNewAfterUpdates: false,
  }));
  render(<App />);
  fireEvent.click(await screen.findByRole('button', { name: 'Settings' }, { timeout: 3000 }));
  const cluster = screen.getByTestId('regular-settings-cluster');
  const restart = screen.getByTestId('new-cycle-settings-row');
  expect(restart.parentElement).toBe(cluster);
  expect(cluster.lastElementChild).toBe(restart);
  expect(within(cluster).getAllByRole('button')).toHaveLength(10);
  expect(screen.queryByTestId('start-over-settings-row')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: translations.en.deleteAllData })).not.toBeInTheDocument();
  expect(screen.getByTestId('screen-scroll-content')).toHaveStyle({ '--kelani-settings-row-padding': '3px 0' });
});

test('the sync action occupies the middle header column and keeps its accessible name', () => {
  const onOpenSync = vi.fn();
  render(<AppHeader t={translations.nl} syncStatus="merge-conflict" onOpenSync={onOpenSync} />);
  const header = screen.getByTestId('app-header');
  expect(header).toHaveStyle('grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr)');
  const sync = within(header).getByRole('button', { name: 'Bekijk verschillen' });
  expect(sync).toHaveTextContent('Sync');
  fireEvent.click(sync);
  expect(onOpenSync).toHaveBeenCalledOnce();
});

test('the sync action distinguishes an error from a successful sync', () => {
  const { rerender } = render(<AppHeader syncStatus="error" />);
  expect(screen.getByRole('button', { name: translations.en.profileSyncError })).toHaveAttribute('data-error');

  rerender(<AppHeader syncStatus="synced" />);
  const synced = screen.getByRole('button', { name: translations.en.profileSyncHealthy });
  expect(synced).toHaveAttribute('data-success');
  expect(synced).not.toHaveAttribute('data-error');
});


test.each(['en', 'nl', 'ca'])('completed Program results group actual sets without mixing outcomes in %s', language => {
  const t = translations[language];
  const workout = { number: 1, lifts: [
    { lift: 'Squat', warmups: [{ weight: 20, reps: 5, done: true }], sets: [
      { weight: 100, reps: 3, done: true },
      { weight: 100, reps: 3, done: true },
      { weight: 100, reps: 3, done: true, failed: true },
      { weight: 90, reps: 5, done: true },
    ] },
    { lift: 'Bench', sets: [
      { weight: 70, reps: 1, skipped: true },
      { weight: 60, reps: 3 },
    ] },
  ] };
  const before = JSON.stringify(workout);
  render(<ProgramCompletedSetSummary workout={workout} t={t} />);
  const results = screen.getByTestId('program-workout-results-1');
  expect(results).toHaveAccessibleName(t.programSetResults);
  expect(results).toHaveTextContent('✓ 2×3×100 kg');
  expect(results).toHaveTextContent('✕ 1×3×100 kg');
  expect(results).toHaveTextContent('✓ 1×5×90 kg');
  expect(results).toHaveTextContent('✕ 1×1×70 kg');
  expect(results).toHaveTextContent('? 1×3×60 kg');
  expect(within(results).getAllByLabelText(t.programSetsSucceeded)).toHaveLength(2);
  expect(within(results).getAllByLabelText(t.programSetsMissed)).toHaveLength(2);
  expect(results).not.toHaveTextContent('20 kg');
  expect(results).not.toHaveTextContent('%');
  expect(JSON.stringify(workout)).toBe(before);
});

test('completed Program results support legacy single lifts, pounds, Meet Day and rest days', () => {
  const { rerender, container } = render(<ProgramCompletedSetSummary
    workout={{ number: 2, lift: 'Deadlift', sets: [{ weight: 100, reps: 1, done: true }] }}
    t={translations.en} weightUnit="lb" />);
  expect(screen.getByTestId('program-workout-results-2')).toHaveTextContent('✓ 1×1×220.46 lb');
  rerender(<ProgramCompletedSetSummary workout={{ number: 3, type: 'meet', lifts: [
    { lift: 'Squat', sets: [{ weight: 150, reps: 1, done: true }, { weight: 160, reps: 1, failed: true }] },
  ] }} t={translations.en} />);
  expect(screen.getByTestId('program-workout-results-3')).toHaveTextContent('✕ 1×1×160 kg');
  rerender(<ProgramCompletedSetSummary workout={{ type: 'rest', sets: [{ weight: 100, reps: 1 }] }} t={translations.en} />);
  expect(container).toBeEmptyDOMElement();
});

test('Program replaces only completed cards with results and keeps the next prescription', () => {
  const completed = { number: 1, type: 'training', lift: 'Squat', completed: true,
    sets: [{ weight: 100, reps: 3, pct: 0.8, done: true }, { weight: 100, reps: 3, pct: 0.8, failed: true }] };
  render(<AllWorkouts workouts={[completed,
    { number: 2, type: 'training', lift: 'Bench', sets: [{ weight: 60, reps: 5, pct: 0.7 }] },
  ]} currentIndex={1} currentCycle={1} trainingModel="smart" t={translations.en}
    onSelect={() => {}} />);
  const finished = screen.getByTestId('program-workout-1');
  expect(within(finished).getByTestId('program-workout-results-1')).toHaveTextContent('✕ 1×3×100 kg');
  const squatResults = within(finished).getByRole('group', { name: 'Squat' });
  expect(squatResults).toHaveTextContent('✓ 1×3×100 kg (80%)');
  expect(squatResults).toHaveTextContent('✕ 1×3×100 kg (80%)');
  expect(within(finished).getByLabelText(translations.en.programSetsSucceeded)).toHaveStyle({ color: '#2ecc71' });
  expect(within(finished).getByLabelText(translations.en.programSetsMissed)).toHaveStyle({ color: '#ff5c45' });
  const planned = screen.getByTestId('program-workout-2');
  expect(within(planned).getByRole('group', { name: 'Bench' })).toHaveTextContent('1×5×60 kg (70%)');
  expect(planned).not.toHaveTextContent('Bench ·');
  expect(within(planned).queryByTestId('program-workout-results-2')).not.toBeInTheDocument();
});


test('completed Program groups preserve different recorded percentages instead of recalculating them', () => {
  localStorage.setItem('language', 'en');
  render(<ProgramCompletedSetSummary workout={{ number: 1, lift: 'Bench', sets: [
    { weight: 60, reps: 3, pct: 0.8, done: true },
    { weight: 60, reps: 3, pct: 0.75, done: true },
    { weight: 60, reps: 3, done: true },
  ] }} t={translations.en} />);
  const results = screen.getByTestId('program-workout-results-1');
  const bench = within(results).getByRole('group', { name: 'Bench' });
  expect(bench).toHaveTextContent('✓ 1×3×60 kg (80%)');
  expect(bench).toHaveTextContent('✓ 1×3×60 kg (75%)');
  expect(within(results).getAllByLabelText(translations.en.programSetsSucceeded)).toHaveLength(3);
  expect(results).not.toHaveTextContent('undefined');
  expect(results).not.toHaveTextContent('(0%)');
});


test.each(['nl', 'en', 'ca'])('new-cycle confirmation explains unfinished progress and cancels safely in %s', language => {
  const t = translations[language];
  const start = jest.fn();
  const close = jest.fn();
  render(<StartNewCycleSection t={t} hasProgress isOpen onOpen={jest.fn()} onClose={close} onStartNewCycle={start} />);
  const dialog = screen.getByRole('dialog', { name: t.startNewCycleConfirmTitle });
  expect(within(dialog).getByText(t.startNewCycleConfirmText)).toBeVisible();
  expect(within(dialog).getByText(t.startNewCycleProgressWarning)).toBeVisible();
  expect(within(dialog).getByRole('button', { name: t.cancel })).toHaveFocus();
  fireEvent.keyDown(dialog, { key: 'Escape' });
  expect(close).toHaveBeenCalledTimes(1);
  expect(start).not.toHaveBeenCalled();
});

test.each(['smart', 'classic'])('manual %s cycle start preserves saved data and restores Workout 1 after reload', async trainingModel => {
  localStorage.clear();
  localStorage.setItem('language', 'en');
  const key = 'kel-powerlifting-user-data-v1';
  localStorage.setItem(key, JSON.stringify({
    version: 1, trainingModel, currentCycle: 4, showWhatsNewAfterUpdates: false,
    prs: { Squat: 100, Bench: 75, Deadlift: 125 },
    oneRMs: { Squat: 100, Bench: 75, Deadlift: 125 },
    history: [{ cycle: 3, workoutNumber: 1, lift: 'Squat', topWeight: 100, topReps: 1, e1rm: 100,
      workoutSnapshot: { number: 1, completed: true, type: 'training', lifts: [{ lift: 'Squat', sets: [{ reps: 1, weight: 100, done: true }] }] } }],
    bodyWeights: [{ cycle: 3, workoutNumber: 1, bodyWeight: 80, date: '1-1-2030' }],
    weightUnit: 'lb', preparationMode: 'basicFirst',
    meetPlannerAttempts: { Squat: { opener: 95 } }, meetPrepChecklist: { packed: true },
  }));
  // Advance only the first launch splash. Exercise the reload with real timers.
  vi.useFakeTimers();
  let view;
  try {
    view = render(<App />);
    await act(async () => { await vi.advanceTimersByTimeAsync(2100); });
  } finally {
    vi.useRealTimers();
  }
  fireEvent.click(await screen.findByRole('button', { name: 'Settings' }, { timeout: 3000 }));
  const before = JSON.parse(localStorage.getItem(key));
  fireEvent.click(within(screen.getByTestId('new-cycle-settings-row')).getByRole('button', { name: 'New cycle' }));
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(JSON.parse(localStorage.getItem(key))).toEqual(before);
  fireEvent.click(within(screen.getByTestId('new-cycle-settings-row')).getByRole('button', { name: 'New cycle' }));
  fireEvent.click(screen.getByRole('button', { name: 'Start new cycle' }));
  await waitFor(() => expect(JSON.parse(localStorage.getItem(key)).currentCycle).toBe(5));
  const saved = JSON.parse(localStorage.getItem(key));
  for (const field of ['history', 'prs', 'oneRMs', 'bodyWeights', 'trainingModel', 'weightUnit', 'workoutSetup', 'trainingFocus', 'programProfile']) {
    expect(saved[field]).toEqual(before[field]);
  }
  expect(saved.meetPlannerAttempts).toEqual({});
  expect(saved.meetPrepChecklist).toEqual({});
  expect(saved.inProgress).toMatchObject({ currentCycle: 5, currentIndex: 0, selectedIndex: 0 });
  expect(saved.inProgress.workouts[0].number).toBe(1);
  view.unmount();
  render(<App />);
  await screen.findByRole('button', { name: 'Settings' }, { timeout: 3000 });
  await waitFor(() => expect(JSON.parse(localStorage.getItem(key)).inProgress.currentIndex).toBe(0));
  const restored = JSON.parse(localStorage.getItem(key));
  expect(restored.currentCycle).toBe(5);
  expect(restored.history).toEqual(saved.history);
  expect(restored.inProgress.workouts).toEqual(saved.inProgress.workouts);
});

test('full reset is available only through Data and still requires a separate destructive confirmation', async () => {
  localStorage.clear();
  localStorage.setItem('language', 'en');
  const key = 'kel-powerlifting-user-data-v1';
  localStorage.setItem(key, JSON.stringify({ version: 1, trainingModel: 'smart', currentCycle: 2,
    prs: { Squat: 100, Bench: 75, Deadlift: 125 }, history: [], showWhatsNewAfterUpdates: false }));
  render(<App />);
  fireEvent.click(await screen.findByRole('button', { name: 'Settings' }, { timeout: 3000 }));
  expect(screen.queryByRole('button', { name: 'Delete all data' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Data & backups' }));
  const before = localStorage.getItem(key);
  const deleteButton = screen.getByRole('button', { name: 'Delete all data' });
  const closeButton = screen.getByRole('button', { name: 'Close' });
  const exportButton = screen.getByRole('button', { name: 'Export' });
  const importButton = screen.getByRole('button', { name: 'Import' });
  expect(exportButton.parentElement).toBe(importButton.parentElement);
  expect(deleteButton.parentElement).not.toBe(closeButton.parentElement);
  expect(deleteButton.parentElement).not.toBe(exportButton.parentElement);
  expect(closeButton.parentElement).not.toBe(exportButton.parentElement);
  expect(deleteButton.parentElement).toHaveClass('kelani-button-grid');
  fireEvent.click(deleteButton);
  expect(screen.queryByTestId('data-backup-manager')).not.toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Delete All Data?' })).toBeInTheDocument();
  expect(localStorage.getItem(key)).toBe(before);
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(localStorage.getItem(key)).toBe(before);
  fireEvent.click(screen.getByRole('button', { name: 'Data & backups' }));
  fireEvent.click(screen.getByRole('button', { name: 'Delete all data' }));
  fireEvent.click(screen.getByRole('button', { name: 'Yes, delete everything' }));
  expect(localStorage.getItem(key)).toBeNull();
  expect(await screen.findByText('Get started')).toBeInTheDocument();
});

test('the header mark opens About without changing workout data', async () => {
  localStorage.clear();
  localStorage.setItem('language', 'en');
  localStorage.setItem('kel-powerlifting-user-data-v1', JSON.stringify({ version: 1, trainingModel: 'smart', currentCycle: 2, prs: { Squat: 100, Bench: 75, Deadlift: 125 }, history: [] }));
  localStorage.setItem('kelani-whats-new-last-seen-version', import.meta.env.VITE_APP_VERSION || 'dev');
  render(<App />);
  const logo = await screen.findByRole('button', { name: translations.en.aboutAndUpdates }, { timeout: 3000 });
  expect(logo).toHaveAttribute('data-kelani-button-size', 'contextual');
  expect(logo).toHaveStyle('width: min(84px, 100%); min-width: 0px');
  expect(logo.querySelector('img')).toHaveAttribute('src', '/kelani-wordmark.png');
  expect(logo).toHaveTextContent(import.meta.env.VITE_APP_VERSION ? `v${import.meta.env.VITE_APP_VERSION}` : 'dev');
  expect(logo.querySelector('[aria-hidden="true"]')).toHaveTextContent('i');
  const dashboard = screen.getByRole('heading', { name: translations.en.dashboard });
  fireEvent.click(logo);
  expect(screen.getByRole('heading', { name: translations.en.appName })).toBeInTheDocument();
  expect(dashboard).toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: translations.en.settings })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: translations.en.close }));
  expect(dashboard).toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: translations.en.appName })).not.toBeInTheDocument();
  const saved = readProfile(localStorage);
  expect(saved.currentCycle).toBe(2);
  expect(saved.prs).toEqual({ Squat: 100, Bench: 75, Deadlift: 125 });
});


test('loading a Smart calendar of a different length preserves an already started workout', async () => {
  localStorage.clear();
  const { generateWorkoutsForTrainingModel } = await import('./smartTrainingEngine');
  const plan = generateWorkoutsForTrainingModel('smart', {
    programProfile: 'kelaniSbd', athleteLevel: 'beginner', squat: 40, bench: 30, deadlift: 50,
    preparationMode: 'off', accessoryMode: 'off', history: [], currentCycle: 1, currentIndex: 0,
  });
  plan[0].lifts[0].sets[0].done = true;
  plan[0].lifts[0].sets[0].weight = 32.5;
  const expectedLength = plan.length;
  plan.push({ number: expectedLength + 1, type: 'rest' }, { number: expectedLength + 2, type: 'rest' });
  localStorage.setItem('kel-powerlifting-user-data-v1', JSON.stringify({
    version: 1, trainingModel: 'smart', programProfile: 'kelaniSbd', currentCycle: 1,
    prs: { Squat: 40, Bench: 30, Deadlift: 50 }, history: [], preparationMode: 'off', accessoryMode: 'off',
    inProgress: { programVersion: 'kelani-program-profiles-v6', currentCycle: 1, currentIndex: 0, workouts: plan },
  }));
  render(<App />);
  await screen.findByTestId('app-header', {}, { timeout: 3000 });
  await waitFor(() => {
    const saved = readProfile(localStorage);
    expect(saved.inProgress.workouts).toHaveLength(expectedLength);
    expect(saved.inProgress.workouts[0].lifts[0].sets[0]).toMatchObject({ done: true, weight: 32.5 });
  });
});

test('reloading a legacy light week preserves started work and upgrades untouched workouts', async () => {
  localStorage.clear();
  localStorage.setItem('language', 'en');
  const { generateWorkoutsForTrainingModel } = await import('./smartTrainingEngine');
  const prs = { Squat: 160, Bench: 100, Deadlift: 200 };
  const workoutSetup = createWorkoutSetup({
    preparationMode: 'off', accessoryMode: 'standard', meetDayEnabled: false,
  });
  const plan = generateWorkoutsForTrainingModel('smart', {
    squat: prs.Squat, bench: prs.Bench, deadlift: prs.Deadlift,
    athleteLevel: 'intermediate', currentCycle: 1, history: [],
    preparationMode: 'off', accessoryMode: 'standard', workoutSetup,
  });
  const [startedIndex, untouchedIndex] = plan.map((workout, index) =>
    workout.type === 'training' && workout.smartIdealRoute?.phase === 'transitionWeek' ? index : -1
  ).filter(index => index >= 0);
  const history = plan.slice(0, startedIndex).map(workout => ({
    cycle: 1, workoutNumber: workout.number,
    workoutSnapshot: { ...workout, completed: true, workoutEffort: 'good' },
  }));
  const savedWorkouts = structuredClone(plan);
  const started = savedWorkouts[startedIndex];
  const untouched = savedWorkouts[untouchedIndex];
  started.smartIdealRoute.phase = 'lightWeek';
  untouched.smartIdealRoute.phase = 'lightWeek';
  const lift = started.lifts[0];
  lift.warmups[0].done = true;
  lift.sets[0].done = true;
  lift.sets[1].weight -= 2.5;
  lift.sets[1].adjustedFromOriginal = true;
  const accessory = started.accessories[0];
  accessory.done[0] = true;
  untouched.lifts[0].sets[0].weight -= 2.5;
  untouched.lifts[0].sets[0].originalWeight = untouched.lifts[0].sets[0].weight;

  localStorage.setItem('kel-powerlifting-user-data-v1', JSON.stringify({
    version: 1, programProfile: 'kelaniSbd', trainingModel: 'smart', currentCycle: 1,
    prs, oneRMs: prs, history, bodyWeights: [{ bodyWeight: 100 }],
    preparationMode: 'off', accessoryMode: 'standard', workoutSetup,
    showWhatsNewAfterUpdates: false,
    inProgress: {
      programVersion: 'kelani-program-profiles-v6', currentCycle: 1,
      currentIndex: startedIndex, selectedIndex: startedIndex, workouts: savedWorkouts,
    },
  }));

  const expectSavedProgress = () => {
    const { currentIndex, workouts } = readProfile(localStorage).inProgress;
    expect(currentIndex).toBe(startedIndex);
    const restored = workouts[startedIndex];
    expect(restored.smartIdealRoute.phase).toBe('lightWeek');
    expect(restored.lifts[0].warmups).toEqual(lift.warmups);
    expect(restored.lifts[0].sets).toEqual(lift.sets);
    expect(restored.accessories).toEqual(started.accessories);
    expect(workouts[untouchedIndex].smartIdealRoute.phase).toBe('transitionWeek');
    expect(workouts[untouchedIndex].lifts[0].sets[0].weight)
      .toBe(plan[untouchedIndex].lifts[0].sets[0].weight);
  };
  const view = render(<App />);
  await screen.findByTestId('app-header', {}, { timeout: 3000 });
  await waitFor(expectSavedProgress);
  view.unmount();

  render(<App />);
  await screen.findByTestId('app-header', {}, { timeout: 3000 });
  await waitFor(expectSavedProgress);
});


test.each([
  [3.5, undefined, 'intermediate'],
  [7, undefined, 'advanced'],
  [3.5, { athleteLevelThresholdVersion: 2, athleteLevelFloor: 'beginner' }, 'intermediate'],
  [7, { athleteLevelThresholdVersion: 2, athleteLevelFloor: 'elite' }, 'advanced'],
])('level policy migrates and reloads a profile at %s without resetting started work', async (ratio, policy, level) => {
  localStorage.clear();
  const storageKey = 'kel-powerlifting-user-data-v1';
  const started = {
    number: 1, type: 'training', lift: 'Squat',
    sets: [{ labelKey: 'topSingle', weight: 90, originalWeight: 90, reps: 1, done: true, failed: true }],
    warmups: [],
  };
  localStorage.setItem(storageKey, JSON.stringify({
    version: 1, showWhatsNewAfterUpdates: false,
    trainingModel: 'smart', currentCycle: 1,
    prs: { Squat: 100, Bench: 75, Deadlift: 125 }, history: [],
    bodyWeights: [{ cycle: 1, workoutNumber: 0, bodyWeight: 100 }],
    strengthRatioMaxes: { eStrengthMax: ratio, ...policy },
    inProgress: {
      programVersion: 'kelani-program-profiles-v6', currentCycle: 1,
      currentIndex: 0, selectedIndex: 0, workouts: [started],
    },
  }));
  let view = render(<App />);
  const expected = translations.en[`athleteLevel${level[0].toUpperCase()}${level.slice(1)}`];
  await screen.findByRole('button', { name: `${translations.en.athleteLevelBadgeLabel}: ${expected}` }, { timeout: 3000 });
  await waitFor(() => {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    expect(saved.strengthRatioMaxes.athleteLevelThresholdVersion).toBe(3);
    expect(saved.strengthRatioMaxes.eStrengthMax).toBe(ratio);
    expect(saved.inProgress.workouts[0].sets).toEqual(started.sets);
  });
  const beforeReload = JSON.parse(localStorage.getItem(storageKey));
  view.unmount();
  view = render(<App />);
  await screen.findByRole('button', { name: `${translations.en.athleteLevelBadgeLabel}: ${expected}` }, { timeout: 3000 });
  await waitFor(() => expect(JSON.parse(localStorage.getItem(storageKey)).strengthRatioMaxes)
    .toEqual(beforeReload.strengthRatioMaxes));
  view.unmount();
  localStorage.clear();
});

test.each(['en', 'nl', 'ca'])('the level modal explains a retained old level in %s', language => {
  const t = translations[language];
  render(<AppHeader t={t} currentCycle={1} workoutNumber={1}
    athleteLevel="intermediate" eStrengthRatio={2.99} eStrengthMax={2.99} />);
  fireEvent.click(screen.getByRole('button', {
    name: `${t.athleteLevelBadgeLabel}: ${t.athleteLevelIntermediate}`,
  }));
  expect(screen.getByText(t.athleteLevelRetainedExplanation)).toBeInTheDocument();
  expect(screen.getByText('3x - 6x')).toBeInTheDocument();
});


test('legacy rounded estimates are repaired before saving and reloading a profile', async () => {
  localStorage.clear();
  const key = 'kel-powerlifting-user-data-v1';
  const seeds = Object.entries({ Squat: 120, Bench: 82.5, Deadlift: 150 }).map(([lift, weight]) => ({
    lift, cycle: 0, workoutNumber: 0, seedMax: true, topWeight: weight, topReps: 1, e1rm: weight,
  }));
  localStorage.setItem(key, JSON.stringify({ version: 1, trainingModel: 'smart', showWhatsNewAfterUpdates: false,
    currentCycle: 1, prs: { Squat: 120, Bench: 85, Deadlift: 150 },
    oneRMs: { Squat: 120, Bench: 82.5, Deadlift: 150 }, oneRMStateVersion: 2,
    bodyWeights: [{ cycle: 1, workoutNumber: 0, bodyWeight: 80 }],
    history: [...seeds, { cycle: 1, workoutNumber: 1, lift: 'Bench', topWeight: 77.5, topReps: 3, e1rm: 85,
      workoutSnapshot: { number: 1, type: 'training', completed: true,
        lifts: [{ lift: 'Bench', sets: [{ weight: 77.5, reps: 3, done: true }] }] } }],
  }));
  let view = render(<App />);
  await screen.findByRole('button', { name: 'Settings' }, { timeout: 3000 });
  await waitFor(() => {
    const saved = JSON.parse(localStorage.getItem(key));
    expect(saved.prs.Bench).toBe(77.5 * (1 + 3 / 30));
    expect(saved.history.at(-1).e1rm).toBe(saved.prs.Bench);
    expect(saved.strengthPrecisionVersion).toBe(1);
    expect(saved.oneRMs.Bench).toBe(82.5);
  });
  const before = JSON.parse(localStorage.getItem(key));
  view.unmount();
  view = render(<App />);
  await screen.findByRole('button', { name: 'Settings' }, { timeout: 3000 });
  await waitFor(() => expect(JSON.parse(localStorage.getItem(key)).prs).toEqual(before.prs));
  view.unmount();
  localStorage.clear();
});

test.each(['nl', 'en', 'ca'])('Smart meet details show e1RM percentages and the locked-plan explanation in %s', language => {
  const t = translations[language];
  const plan = [{ lift: 'Bench', basis: 'e1rm', oneRM: 100, e1RM: 104,
    opener: 92.5, second: 100, third: 105 }];
  const props = { meetPlan: plan, meetTotals: { third: 105 }, t };
  const { rerender } = render(<MeetPlanContent {...props} />);
  expect(screen.getByText(t.basedOnBestE1RM)).toBeInTheDocument();
  expect(screen.getByText('95%')).toBeInTheDocument();
  expect(screen.getByText('100%')).toBeInTheDocument();
  expect(screen.queryByText('97.5%')).not.toBeInTheDocument();
  rerender(<MeetPlanContent {...props} meetPlan={[{ ...plan[0], frozen: true }]} />);
  expect(screen.getByText(t.meetPlanLocked)).toBeInTheDocument();
  expect(screen.queryByText('95%')).not.toBeInTheDocument();
});


test('Classic Program factors stay accessible after removing the visible route title', () => {
  const t = translations.en;
  render(<AllWorkouts workouts={[{ number: 1, type: 'rest' }]} currentIndex={0}
    currentCycle={1} onSelect={() => {}} programProfile="kelaniSbd" t={t} />);
  expect(screen.queryByTestId('screen-title')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: t.programTrainingFactors }));
  expect(screen.getByRole('heading', { level: 3, name: 'Kelani SBD' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: t.close }));
  expect(screen.queryByRole('heading', { level: 3 })).not.toBeInTheDocument();
});

test.each(['en', 'nl', 'ca'])('rest day uses its real scheduled day and keeps the full action inside padded space (%s)', language => {
  const t = translations[language];
  const onComplete = vi.fn();
  const props = { workout: { type: 'rest', number: 4 }, trainingModel: 'smart', currentCycle: 1,
    totalWorkouts: 28, isReadOnly: false, onComplete, t, language, scheduleToday: '2026-11-17' };
  const view = render(<CurrentWorkout {...props} scheduledDateKey="2026-11-18" />);
  const badge = screen.getByTestId('rest-workout-schedule-badge');
  expect(screen.getAllByRole('heading')).toHaveLength(1);
  expect(screen.getByRole('heading', { level: 1 }).nextElementSibling).toBe(badge);
  expect(badge.textContent.toLocaleLowerCase()).toBe(t.tomorrow.toLocaleLowerCase());
  expect(badge).toHaveStyle({ textTransform: 'uppercase' });
  expect(screen.queryByText(t.programNext)).not.toBeInTheDocument();
  expect(screen.getByText(t.restDayNoLifting + ' ' + t.restReadyNextWorkout)).toBeInTheDocument();
  const action = screen.getByTestId('rest-workout-actions');
  expect(action).toHaveStyle({ padding: '8px 0', minHeight: 'calc(var(--kelani-button-height) + 16px)', flexShrink: 0 });
  expect(screen.getByTestId('screen-scroll-content')).toHaveStyle({ gridTemplateRows: 'auto minmax(min-content, 1fr) auto' });
  const button = screen.getByTestId('complete-rest-day-button');
  expect(action).toContainElement(button);
  expect(button).toHaveStyle({ margin: '0 auto' });
  fireEvent.click(button);
  expect(onComplete).toHaveBeenCalledExactlyOnceWith('easy');
  view.rerender(<CurrentWorkout {...props} scheduledDateKey="2026-11-17" />);
  expect(screen.getByTestId('rest-workout-schedule-badge').textContent.toLocaleLowerCase()).toBe(t.today.toLocaleLowerCase());
  view.rerender(<CurrentWorkout {...props} scheduledDateKey="" />);
  expect(screen.queryByTestId('rest-workout-schedule-badge')).not.toBeInTheDocument();
  view.rerender(<CurrentWorkout {...props} scheduledDateKey="2026-11-18" isReadOnly />);
  expect(screen.getByTestId('complete-rest-day-button')).toBeDisabled();
  expect(screen.queryByTestId('rest-workout-schedule-badge')).not.toBeInTheDocument();
  const activate = vi.fn();
  view.rerender(<CurrentWorkout {...props} isReadOnly onActivateWorkout={activate} />);
  const start = () => fireEvent.click(screen.getByRole('button', { name: t.activateWorkout }));
  start();
  fireEvent.click(screen.getByRole('button', { name: t.cancel }));
  expect(activate).not.toHaveBeenCalled();
  start();
  start();
  expect(activate).toHaveBeenCalledOnce();
  view.rerender(<CurrentWorkout {...props} workout={{ ...props.workout, completed: true }} isReadOnly />);
  expect(screen.getByRole('heading', { name: t.restDayCompleted })).toBeVisible();
  expect(screen.queryByTestId('rest-workout-actions')).toBeNull();
});

test.each(['en', 'nl', 'ca'])('body data keeps units inside a separate centered field column and saves decimal values (%s)', language => {
  const t = translations[language];
  const onSave = vi.fn();
  render(<BodyDataSection t={t} bodyData={{ bodyWeight: 84.9, bodyFat: 17.4, bodyWater: 55.3, visceralFat: 7.5, physiqueRating: 6 }} onSave={onSave} weightUnit="kg" />);
  fireEvent.click(screen.getByRole('button', { name: t.updateBodyData }));
  expect(screen.queryByRole('button', { name: t.cancel })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: t.save })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: t.close }));
  expect(onSave).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: t.updateBodyData }));
  const weight = screen.getByRole('spinbutton', { name: t.bodyweight });
  const fat = screen.getByRole('spinbutton', { name: t.bodyFatPercent });
  const water = screen.getByRole('spinbutton', { name: t.bodyWaterPercent });
  expect(weight).toHaveAccessibleDescription('kg');
  expect(fat).toHaveAccessibleDescription('%');
  for (const [key, input] of [['bodyWeight', weight], ['bodyFat', fat], ['bodyWater', water]]) {
    const field = screen.getByTestId(`body-data-field-${key}`);
    expect(field).toContainElement(input);
    expect(field).toHaveStyle({ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', alignItems: 'center', padding: '0 10px' });
    expect(field.querySelector('span').style.position).toBe('');
  }
  fireEvent.change(weight, { target: { value: '85.4' } });
  fireEvent.change(fat, { target: { value: '17.2' } });
  fireEvent.click(screen.getByRole('button', { name: t.close }));
  expect(onSave).toHaveBeenCalledExactlyOnceWith({ bodyWeight: 85.4, bodyFat: 17.2, bodyWater: 55.3, visceralFat: 7.5, physiqueRating: 6, leanMass: 70.7112 });
  expect(screen.queryByRole('spinbutton')).not.toBeInTheDocument();
});

test('Program opens earlier and next-cycle workouts read-only without replacing active progress', async () => {
  localStorage.clear(); localStorage.setItem('language', 'en');
  const key = 'kel-powerlifting-user-data-v1';
  const { generateWorkoutsForTrainingModel } = await import('./smartTrainingEngine');
  const workouts = generateWorkoutsForTrainingModel('smart', {
    athleteLevel: 'beginner', currentCycle: 2, squat: 50, bench: 30, deadlift: 60, history: [],
  });
  const currentHistory = workouts.slice(0, 3).flatMap(workout => {
    const workoutSnapshot = { ...workout, completed: true, workoutEffort: 'good' };
    const entry = { cycle: 2, workoutNumber: workout.number, workoutSnapshot };
    return workout.type === 'rest' ? [{ ...entry, restDay: true }]
      : workout.lifts.map(({ lift }) => ({ ...entry, lift }));
  });
  localStorage.setItem(key, JSON.stringify({ version: 1, trainingModel: 'smart', currentCycle: 2,
    inProgress: { programVersion: 'kelani-program-profiles-v6', currentCycle: 2, currentIndex: 3, workouts },
    showWhatsNewAfterUpdates: false, smartIdealRouteStartCycle: 1,
    bodyWeights: [{ bodyWeight: 80 }], prs: { Squat: 50, Bench: 30, Deadlift: 60 },
    oneRMs: { Squat: 50, Bench: 30, Deadlift: 60 }, history: [{ cycle: 1, workoutNumber: 1, restDay: true,
      workoutSnapshot: { number: 1, type: 'rest', completed: true } }, ...currentHistory] }));
  render(<App />);
  fireEvent.click(await screen.findByRole('button', { name: 'Program' }, { timeout: 5000 }));
  const before = JSON.parse(localStorage.getItem(key));
  expect(screen.getByText('C1W1')).toBeInTheDocument();
  fireEvent.click(await screen.findByTestId('program-workout-C3W1'));
  expect(screen.getByTestId('app-header')).toHaveTextContent('Cycle 3');
  expect(screen.getByRole('button', { name: translations.en.previewNotCompletable })).toBeDisabled();
  const after = JSON.parse(localStorage.getItem(key));
  expect(after.currentCycle).toBe(before.currentCycle);
  expect(after.inProgress.currentIndex).toBe(before.inProgress.currentIndex);
  expect(after.inProgress.workouts).toEqual(before.inProgress.workouts);
  expect(after.history).toEqual(before.history);
  expect(after.prs).toEqual(before.prs);
  fireEvent.click(screen.getByRole('button', { name: 'Workout' }));
  expect(screen.getByTestId('app-header')).toHaveTextContent('Cycle 2');
  fireEvent.click(screen.getByRole('button', { name: 'Program' }));
  fireEvent.click(screen.getByTestId('program-workout-C1W1'));
  expect(screen.getByTestId('app-header')).toHaveTextContent('Cycle 1');
  expect(screen.getByRole('heading', { name: translations.en.restDayCompleted })).toBeVisible();
  expect(screen.queryByTestId('complete-rest-day-button')).not.toBeInTheDocument();
  expect(JSON.parse(localStorage.getItem(key)).history).toEqual(before.history);
  fireEvent.click(screen.getByText(translations.en.correctRestDay));
  fireEvent.click(screen.getByText(translations.en.restOtherDate));
  fireEvent.change(screen.getByLabelText(translations.en.restOtherDate), { target: { value: '2025-03-30' } });
  fireEvent.click(screen.getByText(translations.en.save));
  const readProfile = () => JSON.parse(localStorage.getItem(key));
  await waitFor(() => expect(readProfile().history[0].date).toBe('30-3-2025'));
  expect(screen.getByTestId('rest-completed-date').querySelector('time')).toHaveAttribute('datetime', '2025-03-30');
  expect(readProfile().history.slice(1)).toEqual(before.history.slice(1));
  expect(readProfile().inProgress).toEqual(before.inProgress);
  expect(readProfile().prs).toEqual(before.prs);
}, 15000);

test.each([[1, [1, 31]], [2, [1, 21, 41]], [3, [1, 16, 31, 46]], [4, [1, 13, 25, 37, 49]]])(
  '%i warmups and the top set share a centered row above five backoffs', (count, columns) => {
  const block = {
    lift: 'Bench',
    warmups: Array.from({ length: count }, () => ({ weight: 20, reps: 5 })),
    sets: [
      { labelKey: 'topSet', weight: 40, reps: 5 },
      ...Array.from({ length: 5 }, () => ({ labelKey: 'backoff', weight: 30, reps: 10 })),
    ],
  };
  render(<CurrentWorkout workout={{ number: 1, type: 'training', lifts: [block] }}
    trainingModel="smart" currentCycle={1} totalWorkouts={28} isReadOnly t={translations.en} />);
  const cells = screen.getByTestId('workout-lift-grid-0').querySelectorAll('[data-workout-circle-item="true"]');
  expect(Array.from(cells, cell => [cell.style.gridRow, cell.style.gridColumn])).toEqual([
    ...columns.map(column => ['1', column + ' / span ' + 60 / columns.length]),
    ...[1, 13, 25, 37, 49].map(column => ['2', column + ' / span 12']),
  ]);
});

test('Powerbuilding requires an explicit result for each backoff', () => {
  const block = lift => ({
    lift,
    sets: [
      { labelKey: 'topSet', weight: 80, reps: 5, done: true },
      ...Array.from({ length: 5 }, (_, i) => ({ labelKey: 'backoff', weight: 70, reps: 8, done: i < 3 })),
    ],
  });
  const workout = { number: 1, type: 'training', trainingApproach: 'powerbuilding',
    lifts: [block('Squat'), block('Bench')] };
  const props = { currentCycle: 1, totalWorkouts: 28, trainingModel: 'smart', onComplete: vi.fn(), t: translations.en };
  const view = render(<CurrentWorkout workout={workout} {...props} />);
  const finish = () => screen.getByRole('button', { name: translations.en.completeWorkout });
  expect(finish()).toBeDisabled();
  for (const lift of workout.lifts) {
    for (const set of lift.sets.filter(set => !set.done)) Object.assign(set, { done: true, skipped: true, failed: true });
  }
  view.rerender(<CurrentWorkout workout={workout} {...props} />);
  fireEvent.click(finish());
  expect(props.onComplete).toHaveBeenCalledOnce();
  expect(resolveWorkoutEffortForCompletion(workout)).toBe('hard');
  expect(finish()).toBeEnabled();
  workout.lifts[1].sets[0].done = false;
  view.rerender(<CurrentWorkout workout={workout} {...props} />);
  expect(finish()).toBeDisabled();
});

test('training locks later circles, keeps corrections and ignores warm-up skips for feedback', () => {
  const t = translations.en;
  const workout = { type: 'training', number: 1, prepItems: [], lifts: [
    { lift: 'Squat', warmups: [{ weight: 20, reps: 5, done: false }], sets: [
      { labelKey: 'topSet', weight: 100, reps: 3, done: false },
      { labelKey: 'backoff', weight: 80, reps: 5, done: false },
    ] },
  ], accessories: [{ name: 'Row', weights: [20, 20], reps: 8, done: [false, false] }] };
  const props = { workout, t, currentCycle: 1, totalWorkouts: 28, onToggleMeetWarmup: vi.fn(), trainingModel: 'smart' };
  const view = render(<CurrentWorkout {...props} />);
  const refresh = () => view.rerender(<CurrentWorkout {...props} workout={{ ...workout }} />);
  const finish = () => screen.getByRole('button', { name: t.completeWorkout });
  const circles = () => screen.getAllByTestId('workout-circle-reps').map(item => item.closest('button'));
  const states = () => circles().map(b => !b.disabled);
  expect(states()).toEqual([true, false, false, false, false]);
  fireEvent.click(screen.getByRole('button', { name: t.skipWarmup }));
  expect(props.onToggleMeetWarmup).toHaveBeenCalledWith(0, 0, true);
  const { warmups, sets } = workout.lifts[0];
  Object.assign(warmups[0], { done: true, skipped: true });
  refresh();
  expect(resolveWorkoutEffortForCompletion(workout)).toBeNull();
  expect(states()).toEqual([true, true, false, false, false]);
  sets[0].done = true;
  sets[1].done = true;
  refresh();
  expect(states()).toEqual([true, true, true, true, false]);
  expect(finish()).toBeDisabled();
  workout.accessories[0].done = [true, true];
  refresh();
  expect(finish()).toBeEnabled();
  sets[0].done = false;
  refresh();
  expect(finish()).toBeDisabled();
  expect(circles()[1]).toBeEnabled();
});

test('single lift: reopening a set returns focus without clearing later results', () => {
  const t = translations.nl;
  const workout = { type: 'training', number: 1, lift: 'Squat', prepItems: [], accessories: [],
    warmups: [{ weight: 20, reps: 5, done: true, skipped: true }],
    sets: [{ labelKey: 'topSet', weight: 100, reps: 1, done: true },
      { labelKey: 'backoff', weight: 80, reps: 5, done: true },
      { labelKey: 'backoff', weight: 80, reps: 5, done: false }] };
  const props = { t, currentCycle: 1, totalWorkouts: 28, onToggleSet: vi.fn(), onToggleWarmup: vi.fn() };
  const view = render(<CurrentWorkout {...props} workout={workout} />);
  const circles = () => screen.getAllByTestId('workout-circle-reps').map(item => item.closest('button'));
  expect(circles()[3]).toBeEnabled();
  fireEvent.click(circles()[1]);
  expect(props.onToggleSet).toHaveBeenCalledWith(0);
  workout.sets[0] = cycleWorkoutSetReps(cycleWorkoutSetReps(workout.sets[0]));
  view.rerender(<CurrentWorkout {...props} workout={{ ...workout }} />);
  expect(circles()[1].style.animation).toContain('kelaniActiveWorkoutCirclePulse');
  expect(circles()[2]).toBeEnabled();
  expect(circles()[2]).toHaveTextContent('✓');
  expect(circles()[3]).toBeDisabled();
  fireEvent.click(circles()[3]);
  expect(props.onToggleSet).toHaveBeenCalledTimes(1);
  fireEvent.click(circles()[0]);
  expect(props.onToggleWarmup).toHaveBeenCalledWith(0);
});

test('Smart work sets show the actual bar load against the lift max', () => {
  const display = (weight, max) => formatWorkoutSetPercentDisplay({ weight, pct: 0.825 }, max);
  expect(display(77.5, 95)).toBe('81.6');
  expect(display(75, 95)).toBe('78.9');
  expect(display(120, 150)).toBe('80');
  expect(display(117.5, 150)).toBe('78.3');
  expect(display(75, undefined)).toBe('82.5');
  expect(display(0, 95)).toBeNull();
});

test('Workout renders distinct effective intensities on both lifts when only squat is capped', async () => {
  const { generateWorkoutsForTrainingModel } = await import('./smartTrainingEngine');
  const [workout] = generateWorkoutsForTrainingModel('smart', {
    squat: 150, bench: 95, deadlift: 180, athleteLevel: 'intermediate',
    trainingFocus: 'standard', idealRouteEnabled: true, currentCycle: 1, currentIndex: 0,
    history: [], skipMeetProjectionSimulation: true, weightRounding: { training: 2.5, meet: 2.5 },
    weightLimits: { Squat: 120 },
  });
  const { container } = render(<CurrentWorkout workout={workout} currentCycle={1}
    totalWorkouts={1} t={translations.en} onComplete={vi.fn()} />);
  for (const percent of ['13.3%', '46.7%', '66.7%', '21.1%', '63.2%', '80%', '78.3%', '81.6%', '78.9%']) {
    expect(container).toHaveTextContent(percent);
  }
  expect(container).not.toHaveTextContent('82.5%');
});

test('zero starting strengths survive profile storage and reload without invented records', async () => {
  localStorage.clear();
  const view = render(<App />);
  fireEvent.click(await screen.findByText('Get started', {}, { timeout: 5000 }));
  fireEvent.click(screen.getByRole('button', { name: 'Skip' }));
  for (const name of ['Body weight', 'Squat Weight', 'Bench Weight', 'Deadlift Weight']) {
    fireEvent.change(screen.getByLabelText(name), { target: { value: name === 'Body weight' ? '70' : '0' } });
  }
  for (const name of ['Next', 'Next', 'Start training']) fireEvent.click(screen.getByRole('button', { name }));
  const zero = { Squat: 0, Bench: 0, Deadlift: 0 };
  await waitFor(() => expect(readProfile(localStorage)?.prs).toEqual(zero));
  const saved = readProfile(localStorage);
  expect(saved.oneRMs).toEqual(zero);
  expect(saved.history).toEqual([]);
  expect(saved.inProgress.workouts[0].lifts[0].sets[0].weight).toBe(2.5);
  view.unmount();
  render(<App />);
  await screen.findByTestId('app-header', {}, { timeout: 3500 });
  expect(readProfile(localStorage).prs).toEqual(zero);
}, 12000);

test('practical route retains bench priority across reload and supports explicit reset', async () => {
  localStorage.clear();
  localStorage.setItem('kel-powerlifting-user-data-v1', JSON.stringify({
    version: 1, trainingModel: 'smart', trainingFocus: 'practical', currentCycle: 1,
    prs: { Squat: 45, Bench: 35, Deadlift: 62.5 }, history: [],
  }));
  async function openRoute() {
    fireEvent.click(await screen.findByRole('button', { name: 'Settings' }, { timeout: 3000 }));
    fireEvent.click(screen.getByRole('button', { name: 'Training route' }));
  }
  const first = render(<App />);
  await openRoute();
  fireEvent.click(screen.getByRole('button', { name: 'Bench Priority' }));
  await waitFor(() => expect(readProfile(localStorage)).toMatchObject({ trainingFocus: 'practical', liftPriority: 'Bench' }));
  first.unmount();
  render(<App />);
  await openRoute();
  expect(screen.getByRole('button', { name: 'Bench Priority' })).toHaveAttribute('aria-pressed', 'true');
  fireEvent.click(screen.getByRole('button', { name: 'Equal Frequency' }));
  await waitFor(() => expect(readProfile(localStorage)).toMatchObject({ trainingFocus: 'practical', liftPriority: 'none' }));
});

test('Progressive SBD Route persists independently of the original lift priority', async () => {
  localStorage.clear();
  localStorage.setItem('kel-powerlifting-user-data-v1', JSON.stringify({
    version: 1, trainingModel: 'smart', trainingFocus: 'standard', currentCycle: 1,
    prs: { Squat: 45, Bench: 35, Deadlift: 62.5 }, history: [],
  }));
  render(<App />);
  fireEvent.click(await screen.findByRole('button', { name: 'Settings' }, { timeout: 3000 }));
  fireEvent.click(screen.getByRole('button', { name: 'Training route' }));
  fireEvent.click(screen.getByRole('button', { name: 'Progressive SBD Route' }));
  fireEvent.click(screen.getByRole('button', { name: 'Squat Priority' }));
  await waitFor(() => {
    const saved = readProfile(localStorage);
    expect(saved.workoutSetup.progression).toBe('Squat');
    expect(saved.inProgress.workouts[0].smartIdealRoute.progression).toBe('Squat');
    expect(saved.inProgress.workouts[2].lifts.map(x => x.lift)).toEqual(['Deadlift', 'Bench', 'Squat']);
  });
  fireEvent.click(screen.getByRole('button', { name: 'Balanced SBD Route' }));
  await waitFor(() => expect(readProfile(localStorage).workoutSetup.progression).toBe('off'));
});

test.each(['en', 'nl', 'ca'])('Play review link is exclusive to Play installations (%s)', lang => {
  const t = translations[lang];
  const open = vi.spyOn(window, 'open').mockImplementation(() => {});
  try {
    const menu = channel => <AboutSupportModals isOpen t={t} currentVersion="2.13.0"
      updateChannel={channel} onClose={() => {}} />;
    const { rerender } = render(menu('direct'));
    expect(screen.queryByRole('button', { name: t.rateKelani })).not.toBeInTheDocument();
    rerender(menu('play'));
    fireEvent.click(screen.getByRole('button', { name: t.rateKelani }));
    expect(open).toHaveBeenCalledWith('https://play.google.com/store/apps/details?id=com.kelani.sbdtracker',
      '_blank', 'noopener,noreferrer');
  } finally {
    open.mockRestore();
  }
});

test.each(['en', 'nl', 'ca'])('Share Kelani opens web sharing with only the link (%s)', async lang => {
  const t = translations[lang];
  const share = vi.fn().mockResolvedValue(undefined);
  const old = Object.getOwnPropertyDescriptor(navigator, 'share');
  Object.defineProperty(navigator, 'share', { configurable: true, value: share });
  try {
    render(<AboutSupportModals isOpen t={t} currentVersion="2.15.0" onClose={() => {}} />);
    const button = screen.getByRole('button', { name: t.shareKelani });
    fireEvent.click(button);
    await waitFor(() => expect(button).toBeEnabled());
    expect(share.mock.calls).toEqual([[{ url: 'https://kelani.app/' }]]);
  } finally {
    if (old) Object.defineProperty(navigator, 'share', old);
    else delete navigator.share;
  }
});

test.each(['en', 'nl', 'ca'])('meet planner closes directly from the dashboard in %s', language => {
  const t = translations[language];
  const onClose = vi.fn();
  render(<MeetPlanModal t={t} meetPlan={[]} meetTotals={{}} onClose={onClose} />);
  const close = screen.getByRole('button', { name: t.close });
  expect(close.closest('.sheet-heading')).not.toHaveAttribute('data-back');
  fireEvent.click(close);
  expect(onClose).toHaveBeenCalledTimes(1);
});

test.each(['en', 'nl', 'ca'])('Classic Program navigation preserves the draft until cancellation in %s', language => {
  const t = translations[language];
  const apply = vi.fn();
  render(<AllWorkouts workouts={[{ number: 1, type: 'rest' }]} currentIndex={0}
    currentCycle={1} onSelect={() => {}} programProfile="kelaniSbd" t={t} onApplyProgramSettings={apply} />);
  fireEvent.click(screen.getByRole('button', { name: t.adjustProgram }));
  const choose = () => fireEvent.click(screen.getByText(t.programFocusLower));
  choose();
  const back = screen.getByRole('button', { name: t.back });
  expect(back.closest('.sheet-heading')).toHaveAttribute('data-back', 'true');
  fireEvent.click(back);
  expect(screen.getByText(t.programFocusLower).closest('button')).toHaveAttribute('aria-pressed', 'true');
  choose();
  fireEvent(window, new Event('kelani-data-back', { cancelable: true }));
  expect(screen.getByRole('heading', { name: t.programStepFocusTitle })).toBeVisible();
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(screen.queryByText(t.programStepFocusTitle)).toBeNull();
  expect(apply).not.toHaveBeenCalled();
});
