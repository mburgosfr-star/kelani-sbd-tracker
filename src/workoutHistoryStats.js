import { formatDecimalDisplay } from './workoutUnits';

export const LIFT_ORDER = ['Squat', 'Bench', 'Deadlift'];

const COOLDOWN_MODES = ['off', 'upperBackFriendly'];
export const ACCESSORY_MODES = ['off', 'standard', 'upperBackFriendly', 'lowerBodyFriendly'];
export const REST_TIME_OPTIONS = [90, 180, 300, 480];
export const DEFAULT_REST_TIME_SECONDS = 300;

export function toOptionalNumber(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

export function calculateLeanMassEstimate(bodyWeight, bodyFat) {
  if (!bodyWeight || !bodyFat) return null;

  const leanMass = bodyWeight * (1 - (bodyFat / 100));

  return leanMass;
}

export function normalizeCooldownMode(value) {
  if (value === true) return 'upperBackFriendly';
  if (value === false) return 'off';
  return COOLDOWN_MODES.includes(value) ? value : 'off';
}

export function normalizeAccessoryMode(value) {
  if (value === 'basic' || value === 'full') return 'standard';
  return ACCESSORY_MODES.includes(value) ? value : 'off';
}

export function normalizeRestTimeSeconds(value) {
  return REST_TIME_OPTIONS.includes(Number(value)) ? Number(value) : DEFAULT_REST_TIME_SECONDS;
}

// Equivalent Epley estimates can differ by a few floating-point steps.
// Compare at machine precision without rounding the stored estimate or prescription.
export function isNewE1RM(value, previous) {
  const best = Number(previous);
  const kg = Number(value);
  return kg > 0 && kg - best > 4 * Number.EPSILON * Math.max(kg, best);
}

export function epley(weight, reps) {
  const w = Number(weight) || 0;
  const r = Number(reps) || 0;

  if (w <= 0 || r <= 0) return 0;
  if (r <= 1) return w;

  return w * (1 + r / 30);
}

// e1RM is a calculation, not a load to put on the bar. Preserve the full
// finite result for storage and comparisons; only prescriptions are rounded
// to loadable weights. Keep this helper for existing call sites/backups.
export function roundE1RM(value) {
  const numeric = Number(value);
  return Number.isFinite(numeric) && numeric > 0 ? numeric : 0;
}

// Set-label classification. Small and dependency-free, but needed both here
// (getRecommendedRestTimeSeconds) and by later modules (warmup/prep
// generation, the smart engine) - kept here so nothing needs to import back
// into a "later" module and create a cycle.
export function isTopSetLabel(labelKey) {
  return ['heavySingle', 'topSingle', 'topDouble', 'topTriple', 'topSet'].includes(labelKey);
}

export function isMainOrAttemptLabelKey(labelKey) {
  return [
    'heavySingle',
    'topSingle',
    'topDouble',
    'topTriple', 'topSet',
    'opener',
    'secondAttempt',
    'thirdAttempt',
  ].includes(labelKey);
}

export function isAttemptSetLabel(labelKey) {
  return ['opener', 'secondAttempt', 'thirdAttempt'].includes(labelKey);
}

export const REST_DURATION_DEFAULTS = {
  beforeFirst: 300, afterTop: 300, work: 180, failed: 300, accessory: 90, attempt: 480,
};
export const REST_DURATION_CHOICES = Array.from({ length: 30 }, (_, i) => (i + 1) * 30);
export function normalizeRestDurations(values) {
  return Object.fromEntries(Object.keys(REST_DURATION_DEFAULTS)
    .filter(key => REST_DURATION_CHOICES.includes(values?.[key])).map(key => [key, values[key]]));
}

export function getRecommendedRestTimeSeconds({ workouts = [], placement = null, fallbackSeconds = 180, durations = {} } = {}) {
  if (!placement) return fallbackSeconds;

  const workout = (workouts || []).find(item =>
    Number(item?.number) === Number(placement.workoutNumber)
  );

  let set = null;

  if (placement.type === 'main') {
    set = workout?.sets?.[placement.index];
  }

  if (placement.type === 'meetSet') {
    set = workout?.lifts?.[placement.liftIndex]?.sets?.[placement.index];
  }

  const labelKey = set?.labelKey;
  const isRealMeetDay = workout?.type === 'meet';

  const overrides = normalizeRestDurations(durations);
  const policy = { ...REST_DURATION_DEFAULTS, ...overrides };
  // Real meet day and real attempt labels need long attempt-style rest.
  if (isRealMeetDay || isAttemptSetLabel(labelKey)) return policy.attempt;

  // Accessories stay short, successful or failed.
  if (placement.type === 'accessory') return policy.accessory;

  if (placement.type === 'warmup' || placement.type === 'meetWarmup') {
    const block = placement.type === 'meetWarmup'
      ? workout?.lifts?.[placement.liftIndex]
      : workout;
    const warmups = block?.warmups || [];
    const currentWarmup = warmups[placement.index];
    const hasLaterWarmup = warmups.some((warmup, index) =>
      index > placement.index && !warmup.done
    );
    const nextSet = (block?.sets || []).find(item => !item.done && !item.skipped);

    // Recovery before the first main effort belongs to that upcoming set,
    // even though the timer is started by completing a warm-up.
    if (currentWarmup && !hasLaterWarmup) {
      if (isAttemptSetLabel(nextSet?.labelKey)) return policy.attempt;
      if (nextSet) return policy.beforeFirst;
    }
  }

  if (placement.type === 'warmup') return 90;
  if (placement.type === 'cooldown') return 90;

  // Failed training work needs extra recovery, but not attempt-level rest.
  if (placement.failed) return policy.failed;

  if (isTopSetLabel(labelKey)) return policy.afterTop;

  if (labelKey === 'backoff' || labelKey === 'workSets') return policy.work;

  // Multi-lift secondary/light training sets often have no labelKey.
  // They are training work, not meet attempts.
  if (placement.type === 'main' || placement.type === 'meetSet') return policy.work;

  return fallbackSeconds;
}

// Reads the lift block (or flat sets) for a given lift out of a workout
// snapshot. Zero dependencies of its own - kept here as the foundational
// "read a snapshot" utility so both history-stats math and (later) the smart
// engine can use it without a circular import.
export function getSmartLiftSetsFromSnapshot(snapshot = {}, lift = null) {
  if (!lift) return [];

  const liftBlock = (snapshot?.lifts || []).find(block => block?.lift === lift);

  if (liftBlock) return liftBlock.sets || [];
  if (snapshot?.lift === lift) return snapshot?.sets || [];

  return [];
}

// Some generators (the Smart ideal route) mirror the primary lift onto the
// flat workout.lift/workout.sets fields for backward compatibility, even
// though workout.lifts already fully describes the day. A completion
// handler must only treat a workout as flat-legacy when workout.lifts is
// genuinely empty - otherwise a legacy single-lift completion path can run
// after the multi-lift one and silently overwrite its result with a single
// (primary-only) lift.
export function isFlatLegacyTrainingWorkout(workout = {}) {
  return workout?.type === 'training' && (workout?.lifts || []).length === 0;
}

export function getActualOneRMFromSets(sets = []) {
  return Math.max(
    0,
    ...(Array.isArray(sets) ? sets : [])
      .filter(set => (
        set?.done !== false &&
        !set?.failed &&
        !set?.skipped &&
        !set?.warmup &&
        !set?.isWarmup &&
        Number(set?.reps) > 0 &&
        Number(set?.weight) > 0
      ))
      .map(set => Number(set.weight) || 0)
  );
}

// A successful multi-rep work set also proves that its weight can be lifted
// for at least one rep. It therefore establishes the same real-1RM floor as a
// successful single. Warm-ups, failed sets and skipped sets never do.
export function getTopWeightFromSets(sets = []) {
  const weights = (Array.isArray(sets) ? sets : []).map(set => Number(set?.weight) || 0);
  return weights.length ? Math.max(...weights) : 0;
}

// The workout-complete screen shows one 1RM/e1RM section per trackable lift
// of the day, not only the primary one - a workout can mix intensities
// across its lifts, so every trackable lift needs its own real numbers.
export function buildCompletedWorkoutLiftSummaries({
  completedSummary,
  completedWorkout,
  best1RMs = {},
  bestE1RMs = {},
  prs = {},
} = {}) {
  const getSetsForLift = (lift) => {
    const liftBlock = (completedWorkout?.lifts || []).find(block => block?.lift === lift);
    const rawSets = liftBlock
      ? liftBlock.sets
      : completedWorkout?.lift === lift
        ? completedWorkout?.sets
        : [];

    return (rawSets || []).filter(set => (
      set?.done && !set.failed && !set.skipped && !set.warmup && !set.isWarmup
    ));
  };

  const trackableResults = (completedSummary?.results || []).filter(
    result => result.trackStrength !== false
  );

  return trackableResults.map(result => {
    const sets = getSetsForLift(result.lift);

    const calculatedOneRMToday = getTopWeightFromSets(sets);
    const calculatedE1RMToday = sets.length
      ? roundE1RM(Math.max(...sets.map(set => epley(Number(set.weight) || 0, Number(set.reps) || 0))))
      : 0;

    const oneRMToday = result?.oneRMToday ?? calculatedOneRMToday;
    // Completed snapshots retain the successful sets. Recalculate from those
    // whenever possible: older completedSummary fields may be barbell-rounded.
    const e1RMToday = sets.length ? calculatedE1RMToday : (result?.e1RMToday ?? 0);

    const previousBest1RM = Number(best1RMs?.[result.lift]) || 0;
    const previousBestE1RM = Number(bestE1RMs?.[result.lift]) || Number(prs?.[result.lift]) || 0;
    const prBaselineE1RM = result?.previousBestE1RM != null
      ? Number(result.previousBestE1RM)
      : previousBestE1RM;

    const best1RM = Math.max(previousBest1RM, oneRMToday || 0);
    const bestE1RM = Math.max(previousBestE1RM, e1RMToday || 0);

    return {
      lift: result.lift,
      oneRMToday,
      e1RMToday,
      best1RM,
      bestE1RM,
      is1RMPR: oneRMToday > previousBest1RM && oneRMToday > 0,
      isE1RMPR: isNewE1RM(e1RMToday, prBaselineE1RM),
    };
  });
}

// Legacy completed summaries retain the real 1RM that was already
// established before that workout. The previous value is the stable
// historical baseline and lets
// migrations and running-best charts place an older meet result at an older
// history point instead of inventing a jump at today's endpoint.
export function getEstablishedOneRMFromHistoryEntry(entry, lift = entry?.lift) {
  if (!LIFT_ORDER.includes(lift)) return 0;

  const summary = entry?.workoutSnapshot?.completedSummary;
  const summaryResults = Array.isArray(summary?.results)
    ? summary.results
    : summary?.lift
      ? [summary]
      : [];

  return Math.max(
    entry?.lift === lift ? Number(entry.previousBest1RM) || 0 : 0,
    ...summaryResults
      .filter(summaryResult => summaryResult?.lift === lift)
      .map(summaryResult => Number(summaryResult.previousBest1RM) || 0)
  );
}

export function getHistoryMaxCandidates(entry) {
  if (!entry || !LIFT_ORDER.includes(entry.lift)) {
    return { oneRM: 0, e1rm: 0 };
  }

  if (entry.manualMax || entry.seedMax) {
    const manualOneRM = Number(entry.topWeight) || Number(entry.oneRMToday) || 0;
    const manualE1RM = Number(entry.e1rm) || Number(entry.e1RMToday) || manualOneRM;

    // A seed/manual max is a real lifted baseline, not a formula estimate.
    // Preserve the actual baseline so estimated PR gains are measured against
    // the weight demonstrated, not a rounded planning value.
    return { oneRM: manualOneRM, e1rm: manualE1RM };
  }

  const snapshot = entry.workoutSnapshot || entry;
  const snapshotSets = getSmartLiftSetsFromSnapshot(snapshot, entry.lift);
  const successfulSnapshotSets = snapshotSets.filter(set => (
    set?.done !== false &&
    !set?.failed &&
    !set?.skipped &&
    !set?.warmup &&
    !set?.isWarmup &&
    Number(set?.weight) > 0 &&
    Number(set?.reps) > 0
  ));
  const hasStructuredSetEvidence = snapshotSets.length > 0;
  const legacyTopWeight = !hasStructuredSetEvidence
    ? Number(entry.topWeight) || Number(entry.oneRMToday) || 0
    : 0;
  const oneRMCandidates = [
    getActualOneRMFromSets(successfulSnapshotSets),
    legacyTopWeight,
  ];

  // Older exports stored an estimate rounded to a barbell increment. When a
  // completed snapshot has the original successful sets, recover its exact
  // calculated value rather than perpetuating the rounded summary field.
  const e1RMCandidates = hasStructuredSetEvidence
    ? successfulSnapshotSets.map(set =>
        epley(Number(set.weight) || 0, Number(set.reps) || 0)
      )
    : [
        Number(entry.e1rm) || 0,
        Number(entry.e1RMToday) || 0,
        Number(entry.bestE1RM) || 0,
        Number(entry.previousBestE1RM) || 0,
      ];

  const summary = snapshot?.completedSummary;
  const summaryResults = Array.isArray(summary?.results)
    ? summary.results
    : summary?.lift
      ? [summary]
      : [];

  summaryResults
    .filter(result => result?.lift === entry.lift)
    .forEach(result => {
      oneRMCandidates.push(
        Number(result.oneRMToday) || 0
      );
      if (!hasStructuredSetEvidence) {
        e1RMCandidates.push(
          Number(result.e1RMToday) || 0,
          Number(result.bestE1RM) || 0,
          Number(result.previousBestE1RM) || 0
        );
      }
    });

  return {
    oneRM: Math.max(0, ...oneRMCandidates),
    // Preserve calculated precision when set evidence is available. Legacy
    // entries without sets retain their stored estimate unchanged.
    e1rm: Math.max(0, ...e1RMCandidates),
  };
}

export function calculateBestMaxesFromHistory(history = []) {
  const best = LIFT_ORDER.reduce((acc, lift) => ({
    ...acc,
    [lift]: { oneRM: 0, e1rm: 0 },
  }), {});

  (history || []).forEach(entry => {
    if (!entry || !LIFT_ORDER.includes(entry.lift)) return;

    const candidates = getHistoryMaxCandidates(entry);

    best[entry.lift] = entry.manualMax
      ? {
          oneRM: candidates.oneRM,
          e1rm: candidates.e1rm,
        }
      : {
          oneRM: Math.max(best[entry.lift].oneRM, candidates.oneRM),
          e1rm: Math.max(best[entry.lift].e1rm, candidates.e1rm),
        };
  });

  return best;
}

export function getAchievedHistoryMaxCandidates(entry = {}) {
  if (
    !entry ||
    !LIFT_ORDER.includes(entry.lift) ||
    entry.manualMax ||
    entry.seedMax ||
    entry.completionOnly ||
    entry.restDay
  ) {
    return { oneRM: 0, e1rm: 0 };
  }

  const snapshot = entry.workoutSnapshot || entry;
  const snapshotType = String(
    snapshot?.smartDayType || snapshot?.type || ''
  ).trim().toLowerCase();

  if (['rest', 'recovery', 'deload'].includes(snapshotType)) {
    return { oneRM: 0, e1rm: 0 };
  }

  const snapshotSets = getSmartLiftSetsFromSnapshot(snapshot, entry.lift);
  const successfulSets = snapshotSets.filter(set =>
    set?.done === true &&
    !set?.failed &&
    !set?.skipped &&
    !set?.warmup &&
    !set?.isWarmup &&
    Number(set?.weight) > 0 &&
    Number(set?.reps) > 0
  );

  const summary = snapshot?.completedSummary;
  const summaryResults = Array.isArray(summary?.results)
    ? summary.results
    : summary?.lift
      ? [summary]
      : [];
  const matchingSummaryResults = summaryResults.filter(
    result => result?.lift === entry.lift
  );

  const oneRMCandidates = [
    getActualOneRMFromSets(successfulSets),
    ...matchingSummaryResults.map(result => Number(result.oneRMToday) || 0),
  ];

  const e1RMCandidates = snapshotSets.length > 0
    ? successfulSets.map(set =>
        epley(Number(set.weight) || 0, Number(set.reps) || 0)
      )
    : [
        Number(entry.e1rm) || 0,
        Number(entry.e1RMToday) || 0,
        ...matchingSummaryResults.map(
          result => Number(result.e1RMToday) || 0
        ),
      ];

  return {
    oneRM: Math.max(0, ...oneRMCandidates),
    e1rm: Math.max(0, ...e1RMCandidates),
  };
}

export function calculateAchievedMaxesFromHistory(history = []) {
  const best = LIFT_ORDER.reduce((acc, lift) => ({
    ...acc,
    [lift]: { oneRM: 0, e1rm: 0 },
  }), {});

  (history || []).forEach(entry => {
    if (!entry || !LIFT_ORDER.includes(entry.lift)) return;

    const candidates = getAchievedHistoryMaxCandidates(entry);

    best[entry.lift] = {
      oneRM: Math.max(best[entry.lift].oneRM, candidates.oneRM),
      e1rm: Math.max(best[entry.lift].e1rm, candidates.e1rm),
    };
  });

  return best;
}

// The same current-cycle filter buildSmartMeetPlanReadiness uses internally
// to decide meet-plan blockers. Exported so any live UI (the dashboard, the
// Smart modal) can compute the identical cycle-scoped best e1RM directly
// from history instead of a workout snapshot, which can go stale for days
// and - critically - must never be substituted with an all-time best, or a
// past cycle's PR can make this cycle look "blocker-free" while the
// blocker list (computed from this same scoped value) still lists it.
export function getCurrentCycleBestMaxes(history = [], currentCycle) {
  const currentCycleEntries = (history || []).filter(entry =>
    Number(entry?.cycle) === Number(currentCycle) &&
    Number(entry?.workoutNumber) > 0 &&
    !entry?.manualMax &&
    !entry?.seedMax
  );

  return calculateAchievedMaxesFromHistory(currentCycleEntries);
}

export function calculatePrsFromHistory(history = []) {
  const best = calculateBestMaxesFromHistory(history);

  return {
    Squat: best.Squat.e1rm || 0,
    Bench: best.Bench.e1rm || 0,
    Deadlift: best.Deadlift.e1rm || 0,
  };
}

export function mergeHigherPrs(current = {}, candidate = {}) {
  return LIFT_ORDER.reduce((next, lift) => {
    next[lift] = roundE1RM(Math.max(
      Number(current?.[lift]) || 0,
      Number(candidate?.[lift]) || 0
    ));

    return next;
  }, { ...(current || {}) });
}

export function getEntryCycle(entry) {
  return Number(entry.cycle) || 1;
}

export function getEntryWorkoutNumber(entry) {
  const workoutNumber = Number(entry.workoutNumber);
  return Number.isFinite(workoutNumber) ? workoutNumber : 0;
}

export function getAbsoluteWorkoutIndex(entry) {
  // Smart cycles can legitimately continue far beyond Workout 28. Keep each
  // cycle in its own wide chronological range so a late workout in an older
  // cycle can never sort after a newer cycle (for example C3W45 vs C4W15).
  return ((getEntryCycle(entry) - 1) * 1_000_000) + getEntryWorkoutNumber(entry);
}

export function getWorkoutLabel(entry) {
  return `C${getEntryCycle(entry)}W${getEntryWorkoutNumber(entry)}`;
}

export function formatWorkoutProgressLabel({ t, workoutNumber, totalWorkouts = null, smartModel = false }) {
  const safeWorkoutNumber = Math.max(Number(workoutNumber) || 1, 1);

  if (smartModel) {
    return `${t.workoutProgress} ${safeWorkoutNumber}`;
  }

  const safeTotalWorkouts = Math.max(Number(totalWorkouts) || safeWorkoutNumber, safeWorkoutNumber);

  return `${t.workoutProgress} ${Math.min(safeWorkoutNumber, safeTotalWorkouts)} / ${safeTotalWorkouts}`;
}

export function formatCycleWorkoutSubtitle({ t, currentCycle, workoutNumber, totalWorkouts = null, smartModel = false, suffix = '' }) {
  return `${t.cycle} ${currentCycle} · ${formatWorkoutProgressLabel({
    t,
    workoutNumber,
    totalWorkouts,
    smartModel,
  })}${suffix}`;
}

// Practical relative-strength bands, not validated training-experience
// cutoffs. The same lifetime eStrength Max thresholds apply to everyone.
export const ATHLETE_LEVEL_THRESHOLDS = Object.freeze({
  beginner: { min: 0, max: 3 },
  intermediate: { min: 3, max: 6 },
  advanced: { min: 6, max: 9 },
  elite: { min: 9, max: 12 },
  superhuman: { min: 12, max: Infinity },
});

const ATHLETE_LEVEL_ORDER = ['beginner', 'intermediate', 'advanced', 'elite', 'superhuman'];
const ATHLETE_LEVEL_THRESHOLD_VERSION = 3;

// Only persisted profiles go through legacy migration. Fresh profiles must be
// marked with the current policy before their first save, including profiles
// that have not yet completed a workout. Never inflate the actual ratio record.
export function initializeAthleteLevelPolicy(records = {}, { legacy = false } = {}) {
  const normalized = mergeStrengthRatioMaxes(records);
  if (normalized.athleteLevelThresholdVersion >= ATHLETE_LEVEL_THRESHOLD_VERSION) {
    return normalized;
  }
  const ratio = Number(normalized.eStrengthMax) || 0;
  const oldLevel = ratio >= 9 ? 'elite'
    : ratio >= 6 ? 'advanced'
      : ratio >= 3 ? 'intermediate' : 'beginner';
  return {
    ...normalized,
    athleteLevelThresholdVersion: ATHLETE_LEVEL_THRESHOLD_VERSION,
    athleteLevelFloor: legacy ? oldLevel : 'beginner',
  };
}

export function classifyAthleteLevel(eStrengthRatio) {
  const ratio = Number(eStrengthRatio) || 0;

  if (ratio >= ATHLETE_LEVEL_THRESHOLDS.superhuman.min) return 'superhuman';
  if (ratio >= ATHLETE_LEVEL_THRESHOLDS.elite.min) return 'elite';
  if (ratio >= ATHLETE_LEVEL_THRESHOLDS.advanced.min) return 'advanced';
  if (ratio >= ATHLETE_LEVEL_THRESHOLDS.intermediate.min) return 'intermediate';
  return 'beginner';
}

// Same total-e1RM-to-bodyweight ratio shown on the Dashboard/Stats screens
// (formerly computed inline in App.js) - factored out here so it can be
// derived from either live component state or freshly-loaded/restored data
// (e.g. right after a backup restore, before that data has reached state).
export function calculateEStrengthRatio({ prs = {}, history = [], bodyWeights = [] } = {}) {
  const bestMaxes = calculateBestMaxesFromHistory(history);
  const totalE1RM = LIFT_ORDER.reduce((sum, lift) => (
    sum + Math.max(Number(prs?.[lift]) || 0, Number(bestMaxes?.[lift]?.e1rm) || 0)
  ), 0);
  const latestBodyWeightEntry = [...(Array.isArray(bodyWeights) ? bodyWeights : [])]
    .filter(entry => entry?.bodyWeight)
    .slice(-1)[0];
  const latestBodyWeight = latestBodyWeightEntry?.bodyWeight || null;

  if (!latestBodyWeight) return null;

  return totalE1RM / latestBodyWeight;
}

// Strength maxima are lifetime records of a *validly paired* strength total
// and bodyweight. A later PR must never be retroactively combined with an
// older, lighter weigh-in. This lets Smart Training use a stable experience
// tier while the ordinary current Strength/eStrength values may still move
// with today's bodyweight.
export function calculateStrengthRatioMaxes({
  prs = {},
  oneRMs = {},
  history = [],
  bodyWeights = [],
} = {}) {
  const sortedHistory = [...(Array.isArray(history) ? history : [])]
    .filter(entry => entry?.lift && LIFT_ORDER.includes(entry.lift))
    .sort((a, b) => getAbsoluteWorkoutIndex(a) - getAbsoluteWorkoutIndex(b));
  const sortedBodyWeights = [...(Array.isArray(bodyWeights) ? bodyWeights : [])]
    .filter(entry => Number(entry?.bodyWeight) > 0)
    .sort((a, b) => getAbsoluteWorkoutIndex(a) - getAbsoluteWorkoutIndex(b));
  const runningBest = Object.fromEntries(
    LIFT_ORDER.map(lift => [lift, { oneRM: 0, e1rm: 0 }])
  );
  let bodyIndex = 0;
  let activeBodyWeight = null;
  let strengthMax = 0;
  let eStrengthMax = 0;
  let historyIndex = 0;

  const recordRatios = bodyWeight => {
    if (!(Number(bodyWeight) > 0)) return;
    const hasCompleteOneRMTotal = LIFT_ORDER.every(lift => runningBest[lift].oneRM > 0);
    const hasCompleteE1RMTotal = LIFT_ORDER.every(lift => (
      Math.max(runningBest[lift].oneRM, runningBest[lift].e1rm) > 0
    ));

    if (hasCompleteOneRMTotal) {
      const totalOneRM = LIFT_ORDER.reduce(
        (sum, lift) => sum + runningBest[lift].oneRM,
        0
      );
      strengthMax = Math.max(strengthMax, totalOneRM / bodyWeight);
    }

    if (hasCompleteE1RMTotal) {
      const totalE1RM = LIFT_ORDER.reduce(
        (sum, lift) => sum + Math.max(runningBest[lift].oneRM, runningBest[lift].e1rm),
        0
      );
      eStrengthMax = Math.max(eStrengthMax, totalE1RM / bodyWeight);
    }
  };

  const applyHistoryEntry = entry => {
    if (entry.completionOnly) return;

    const candidates = getHistoryMaxCandidates(entry);
    const establishedOneRM = entry.manualMax
      ? 0
      : getEstablishedOneRMFromHistoryEntry(entry, entry.lift);
    if (
      Math.max(candidates.oneRM, establishedOneRM) <= 0 &&
      candidates.e1rm <= 0
    ) return;

    runningBest[entry.lift] = entry.manualMax
      ? { oneRM: candidates.oneRM, e1rm: candidates.e1rm }
      : {
          oneRM: Math.max(
            runningBest[entry.lift].oneRM,
            candidates.oneRM,
            establishedOneRM
          ),
          e1rm: Math.max(runningBest[entry.lift].e1rm, candidates.e1rm),
        };
  };

  // Merge the two already-sorted timelines once. The former implementation
  // filtered and rescanned the complete history for every body-data entry,
  // which made workout completion progressively slower as both histories
  // grew. Body data at the same workout applies to that workout, and every
  // weigh-in is still evaluated separately so a legitimate lighter value can
  // establish a ratio record even when no lift was completed that day.
  while (
    historyIndex < sortedHistory.length ||
    bodyIndex < sortedBodyWeights.length
  ) {
    const nextHistoryAbsoluteIndex = historyIndex < sortedHistory.length
      ? getAbsoluteWorkoutIndex(sortedHistory[historyIndex])
      : Infinity;
    const nextBodyAbsoluteIndex = bodyIndex < sortedBodyWeights.length
      ? getAbsoluteWorkoutIndex(sortedBodyWeights[bodyIndex])
      : Infinity;
    const absoluteWorkoutIndex = Math.min(
      nextHistoryAbsoluteIndex,
      nextBodyAbsoluteIndex
    );
    const bodyWeightsAtIndex = [];

    while (
      bodyIndex < sortedBodyWeights.length &&
      getAbsoluteWorkoutIndex(sortedBodyWeights[bodyIndex]) === absoluteWorkoutIndex
    ) {
      const bodyWeight = Number(sortedBodyWeights[bodyIndex].bodyWeight) || 0;
      bodyWeightsAtIndex.push(bodyWeight);
      activeBodyWeight = bodyWeight || activeBodyWeight;
      bodyIndex += 1;
    }

    while (
      historyIndex < sortedHistory.length &&
      getAbsoluteWorkoutIndex(sortedHistory[historyIndex]) === absoluteWorkoutIndex
    ) {
      applyHistoryEntry(sortedHistory[historyIndex]);
      recordRatios(activeBodyWeight);
      historyIndex += 1;
    }

    bodyWeightsAtIndex.forEach(recordRatios);
  }

  const bestMaxes = calculateBestMaxesFromHistory(history);
  const hasExplicitOneRMs = LIFT_ORDER.every(lift => Number(oneRMs?.[lift]) > 0);
  const hasRecordedOneRMs = LIFT_ORDER.every(lift => Number(bestMaxes?.[lift]?.oneRM) > 0);
  const currentOneRMs = Object.fromEntries(LIFT_ORDER.map(lift => [
    lift,
    hasExplicitOneRMs
      ? Math.max(Number(oneRMs?.[lift]) || 0, Number(bestMaxes?.[lift]?.oneRM) || 0)
      : hasRecordedOneRMs
        ? Number(bestMaxes?.[lift]?.oneRM) || 0
        : 0,
  ]));
  const currentE1RMs = Object.fromEntries(LIFT_ORDER.map(lift => [
    lift,
    Math.max(
      Number(currentOneRMs[lift]) || 0,
      Number(prs?.[lift]) || 0,
      Number(bestMaxes?.[lift]?.e1rm) || 0
    ),
  ]));
  const hasCurrentOneRMTotal = LIFT_ORDER.every(lift => currentOneRMs[lift] > 0);
  const hasCurrentE1RMTotal = LIFT_ORDER.every(lift => currentE1RMs[lift] > 0);
  const latestBodyWeight = Number(
    [...(Array.isArray(bodyWeights) ? bodyWeights : [])]
      .filter(entry => Number(entry?.bodyWeight) > 0)
      .at(-1)?.bodyWeight
  ) || 0;

  if (latestBodyWeight > 0) {
    if (hasCurrentOneRMTotal) {
      const totalOneRM = LIFT_ORDER.reduce(
        (sum, lift) => sum + currentOneRMs[lift],
        0
      );
      strengthMax = Math.max(strengthMax, totalOneRM / latestBodyWeight);
    }

    if (hasCurrentE1RMTotal) {
      const totalE1RM = LIFT_ORDER.reduce(
        (sum, lift) => sum + currentE1RMs[lift],
        0
      );
      eStrengthMax = Math.max(eStrengthMax, totalE1RM / latestBodyWeight);
    }
  }

  return {
    strengthMax: strengthMax > 0 ? strengthMax : null,
    eStrengthMax: eStrengthMax > 0 ? eStrengthMax : null,
  };
}

export function mergeStrengthRatioMaxes(...sources) {
  const normalized = sources.reduce((result, source) => ({
    strengthMax: Math.max(
      result.strengthMax,
      Number(source?.strengthMax) > 0 ? Number(source.strengthMax) : 0
    ),
    eStrengthMax: Math.max(
      result.eStrengthMax,
      Number(source?.eStrengthMax) > 0 ? Number(source.eStrengthMax) : 0
    ),
  }), { strengthMax: 0, eStrengthMax: 0 });
  const merged = {
    strengthMax: normalized.strengthMax > 0
      ? normalized.strengthMax
      : null,
    eStrengthMax: normalized.eStrengthMax > 0
      ? normalized.eStrengthMax
      : null,
  };
  // Carry the migration floor through record updates, exports and restores.
  const policies = sources.filter(source => (
    Number.isInteger(source?.athleteLevelThresholdVersion) &&
    source.athleteLevelThresholdVersion >= 2 &&
    ATHLETE_LEVEL_ORDER.includes(source.athleteLevelFloor)
  ));
  if (policies.length) {
    merged.athleteLevelThresholdVersion = Math.max(
      ATHLETE_LEVEL_THRESHOLD_VERSION,
      ...policies.map(source => source.athleteLevelThresholdVersion)
    );
    merged.athleteLevelFloor = ATHLETE_LEVEL_ORDER[Math.max(
      ...policies.map(source => {
        const floor = ATHLETE_LEVEL_ORDER.indexOf(source.athleteLevelFloor);
        // Rebase floors from the previous bands. Current-policy precision
        // protection remains valid even when its ratio was corrected down.
        return source.athleteLevelThresholdVersion === 2
          ? Math.min(floor, ATHLETE_LEVEL_ORDER.indexOf(classifyAthleteLevel(source.eStrengthMax)))
          : floor;
      })
    )];
  }
  const first = sources[0];

  if (
    first &&
    typeof first === 'object' &&
    !Array.isArray(first) &&
    (Number(first.strengthMax) || null) === merged.strengthMax &&
    (Number(first.eStrengthMax) || null) === merged.eStrengthMax &&
    first.athleteLevelThresholdVersion === merged.athleteLevelThresholdVersion &&
    first.athleteLevelFloor === merged.athleteLevelFloor
  ) {
    return first;
  }

  return merged;
}

// Older installs did not persist the ratio records separately. Recover any
// value that was already celebrated so upgrading cannot silently forget an
// achievement that is still present in workout history.
export function getCelebratedStrengthRatioMaxes(history = []) {
  const recovered = { strengthMax: null, eStrengthMax: null };

  (Array.isArray(history) ? history : []).forEach(entry => {
    const achievements = entry?.workoutSnapshot?.milestoneCelebration?.achievements;
    if (!Array.isArray(achievements)) return;

    achievements.forEach(achievement => {
      if (!['strengthMax', 'eStrengthMax'].includes(achievement?.type)) return;

      const value = Math.max(
        Number(achievement.value) || 0,
        Number(achievement.previous) || 0
      );
      if (value <= 0) return;

      recovered[achievement.type] = Math.max(
        Number(recovered[achievement.type]) || 0,
        value
      );
    });
  });

  return mergeStrengthRatioMaxes(recovered);
}

export function getAthleteLevel({
  prs,
  history,
  bodyWeights,
  strengthRatioMaxes,
} = {}) {
  const lifetimeRatioMaxes = mergeStrengthRatioMaxes(
    strengthRatioMaxes,
    calculateStrengthRatioMaxes({ prs, history, bodyWeights })
  );

  const calculated = classifyAthleteLevel(lifetimeRatioMaxes.eStrengthMax);
  const floorIndex = ATHLETE_LEVEL_ORDER.indexOf(lifetimeRatioMaxes.athleteLevelFloor);
  return ATHLETE_LEVEL_ORDER[Math.max(
    ATHLETE_LEVEL_ORDER.indexOf(calculated), floorIndex
  )];
}

export function workoutSetRatio(set, trainingMax) {
  const isAdjusted = Boolean(
    set.weightLimitPrescription ||
    set.adjustedFromFailedSet ||
    set.adjustedFromOriginal ||
    set.failed
  );
  if (!isAdjusted && Number(set.prescribedPct) > 0) return Number(set.prescribedPct);
  if (Number.isFinite(trainingMax) && trainingMax > 0 && !isAttemptSetLabel(set.labelKey) && set.weight != null) {
    return Number(set.weight) / trainingMax;
  }
  return Number(set.pct ?? set.originalPct ?? set.precisePct) || 0;
}

export function formatSetPercentDisplay(pct) {
  const value = Number(pct);

  if (!Number.isFinite(value) || value <= 0) return null;

  // Round only the final label, never the programmed intensity or bar load.
  return formatDecimalDisplay(value * 100, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 1,
  });
}

// A history entry is "completed" once it has a valid workout number and
// either a full snapshot or a recorded lift - used to decide whether a
// workout slot has actually been trained, not just planned.
export function isCompletedHistoryEntry(entry) {
  if (!entry) return false;

  const hasWorkoutNumber =
    Number.isFinite(Number(entry.workoutNumber)) &&
    Number(entry.workoutNumber) > 0;

  if (entry.workoutSnapshot) {
    return hasWorkoutNumber;
  }

  return Boolean(hasWorkoutNumber && entry.lift);
}

export function getCompletedWorkoutCount(history, currentCycle) {
  return getCompletedWorkoutNumbers(history, currentCycle).size;
}

export function getCompletedWorkoutNumbers(history, currentCycle) {
  return new Set(
    (history || [])
      .filter(entry => Number(entry.cycle) === Number(currentCycle))
      .filter(isCompletedHistoryEntry)
      .map(entry => Number(entry.workoutNumber))
      .filter(number => Number.isFinite(number))
  );
}

export function getRestorableSelectedIndex(inProgress, currentCycle, totalWorkouts) {
  const selectedIndex = Number(inProgress?.selectedIndex);

  if (
    !inProgress ||
    inProgress.currentCycle !== currentCycle ||
    !Number.isFinite(selectedIndex) ||
    totalWorkouts <= 0
  ) {
    return null;
  }

  return Math.max(0, Math.min(selectedIndex, totalWorkouts - 1));
}

function normalizeBodyRatioRecord(record) {
  if (!record || typeof record !== 'object' || Array.isArray(record)) return null;

  const normalizedGain = value => {
    const gain = Number(value);
    return Number.isFinite(gain) && gain > 0
      ? gain
      : 0;
  };
  const strengthMaxGain = normalizedGain(record.strengthMaxGain);
  const eStrengthMaxGain = normalizedGain(record.eStrengthMaxGain);
  if (!(strengthMaxGain > 0 || eStrengthMaxGain > 0)) return null;

  const validLevels = new Set(['beginner', 'intermediate', 'advanced', 'elite', 'superhuman']);
  const previousLevel = validLevels.has(record.levelChange?.previous)
    ? record.levelChange.previous
    : null;
  const nextLevel = validLevels.has(record.levelChange?.value)
    ? record.levelChange.value
    : null;
  const levelChange = previousLevel && nextLevel && previousLevel !== nextLevel
    ? { previous: previousLevel, value: nextLevel }
    : null;

  return {
    version: 1,
    strengthMaxGain,
    eStrengthMaxGain,
    levelChange,
  };
}

export function normalizeBodyWeights(data) {
  const entriesByIdentity = new Map();
  let sourceOrder = 0;
  const bodyDataFields = [
    'bodyWeight',
    'bodyFat',
    'bodyWater',
    'visceralFat',
    'leanMass',
    'physiqueRating',
  ];

  function normalizedBodyEntry(
    entry,
    fallbackWorkoutNumber = 0,
    { allowWeightAlias = false } = {}
  ) {
    const bodyRatioRecord = normalizeBodyRatioRecord(entry.bodyRatioRecord);
    const bodyRatioEvaluationVersion = Number.isInteger(
      Number(entry.bodyRatioEvaluationVersion)
    ) && Number(entry.bodyRatioEvaluationVersion) > 0
      ? Number(entry.bodyRatioEvaluationVersion)
      : null;
    const bodyData = {
      bodyWeight: toOptionalNumber(
        entry.bodyWeight ||
        entry.bodyWeightToday ||
        (allowWeightAlias ? entry.weight : null)
      ),
      bodyFat: toOptionalNumber(entry.bodyFat),
      bodyWater: toOptionalNumber(entry.bodyWater),
      visceralFat: toOptionalNumber(entry.visceralFat),
      leanMass: toOptionalNumber(entry.leanMass),
      physiqueRating: toOptionalNumber(entry.physiqueRating),
    };

    const hasAnyBodyData = Object.values(bodyData).some(value => value !== null);
    if (!hasAnyBodyData) return null;

    return {
      workoutNumber: Number.isFinite(Number(entry.workoutNumber))
        ? Number(entry.workoutNumber)
        : fallbackWorkoutNumber,
      cycle: getEntryCycle(entry),
      date: entry.date || null,
      timestamp: entry.timestamp || null,
      ...bodyData,
      ...(bodyRatioEvaluationVersion
        ? { bodyRatioEvaluationVersion }
        : {}),
      ...(bodyRatioRecord ? { bodyRatioRecord } : {}),
    };
  }

  function addBodyEntry(entry, fallbackWorkoutNumber = 0, options = {}) {
    const normalized = normalizedBodyEntry(entry, fallbackWorkoutNumber, options);
    if (!normalized) return;

    // Body data is entered once per calendar day. The workout position is a
    // chart anchor, not its identity: several daily updates can legitimately
    // happen while the user remains on the same workout.
    const identity = normalized.date
      ? `date:${normalized.date}`
      : `workout:${normalized.cycle}-${normalized.workoutNumber}`;
    const existing = entriesByIdentity.get(identity);
    const merged = existing ? { ...existing.entry } : { ...normalized };

    bodyDataFields.forEach(field => {
      if (normalized[field] !== null) merged[field] = normalized[field];
    });
    ['workoutNumber', 'cycle', 'date', 'timestamp'].forEach(field => {
      if (normalized[field] !== null && normalized[field] !== undefined) {
        merged[field] = normalized[field];
      }
    });
    if (normalized.bodyRatioRecord) {
      merged.bodyRatioRecord = normalized.bodyRatioRecord;
    } else {
      delete merged.bodyRatioRecord;
    }
    if (normalized.bodyRatioEvaluationVersion) {
      merged.bodyRatioEvaluationVersion = normalized.bodyRatioEvaluationVersion;
    } else {
      delete merged.bodyRatioEvaluationVersion;
    }

    entriesByIdentity.set(identity, {
      entry: merged,
      order: sourceOrder,
    });
    sourceOrder += 1;
  }

  // Process compatibility sources first. The dedicated bodyWeights array is
  // the canonical store and must always win when an older history field or
  // bodyWeightToday value describes the same day/workout.
  if (data.bodyWeightToday) {
    const completedWorkouts = (data.history || []).filter(
      h => h.lift && h.workoutNumber > 0
    ).length;

    addBodyEntry({
      workoutNumber: completedWorkouts,
      bodyWeight: data.bodyWeightToday,
    }, completedWorkouts);
  }

  (data.history || []).forEach(entry => {
    addBodyEntry(entry, 0);
  });

  (data.bodyWeights || []).forEach((entry, index) => {
    addBodyEntry(entry, index, { allowWeightAlias: true });
  });

  return [...entriesByIdentity.values()]
    .sort((a, b) => a.order - b.order)
    .map(record => record.entry);
}
