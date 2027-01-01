import { repOpportunity } from './repRecords';
import { Trophy } from './TrainingAchievements';
import WorkoutRecap from './WorkoutRecap';
import LiftRepRecords, { bestGuideSets, guideSessions, previousLiftSessions, isExerciseGuideAvailableForLiftBlock } from './LiftRepRecords';
import CompletionVolume, { WorkoutShareButton, completionDateLabel, buildVolumeCard } from './CompletionVolume';
import { finishVariants } from './variantSnapshot';
import VariantPicker from './VariantPicker';
import { canReplaceLift, replaceLift } from './variantLoads';
import { progressiveSessions, validProgression } from './progressiveSbd';
import WorkoutCorrectionSheet, { liftNoteId } from './WorkoutCorrectionSheet';
import HelpSheet, { AppSheet } from './HelpSheet';
import ProgramCalendar from './ProgramCalendar';
import SheetHeader, { SheetOverlay } from './SheetHeader';
import { splitFocus, combineFocus, readFocus, storeFocus, activePriority } from './smartLiftPriority';
import { PROGRAM_VERSION, checkDraft } from './openWorkoutSync';
import CombinedExercises from './CombinedExercises';
import { ExerciseOrder, moveExercise } from './ExerciseOrder';
import { searchExercises } from './exerciseLibrary';
import { changeExtraWarmup, extraWarmupWeights, lastOpenExtraIndex, positionExtraWarmups } from './extraWarmups';
import WelcomeCarousel from './WelcomeCarousel';
import { armActivityFallback, beginActivity, useAppActivity } from './AppActivity';
import { createPortal } from 'react-dom';
import restDayImage from './assets/rest-day.webp';
import WeightLimitsEditor from './WeightLimitsEditor';
import { applyWorkoutWeightLimits, createWorkoutWeightLimiter, EMPTY_WEIGHT_LIMITS, latestLimitBodyWeight,
  estimateCompensatedReps, getLiftWeightLimit, normalizeWeightLimits, isValidWeightLimits, setWorkoutWeightLimitDisabled } from './weightLimits';
import { createProgramForecast } from './programForecast';
import { buildProgramTimeline, getProgramForecastWindow } from './programTimeline';
import AdaptiveDialogPanel from './AdaptiveDialogPanel';
import { DEFAULT_WEIGHT_ROUNDING, normalizeWeightRounding, uniformWeightRounding, resolveStoredWeightRounding, isValidWeightRounding } from './weightRounding';
import { adaptiveFontSize, fitScreenContent, screenFontCandidates, scrollRegionsFit } from './adaptiveScreenLayout';
import { createBackupHistory, backupDay } from './backupHistory';
import { getBackupHistoryIO, writeVerifiedNativeBackup } from './backupHistoryStorage';
import BackupHistoryModal from './BackupHistoryModal';
import ProfileSyncSection from './ProfileSyncSection';
import { browserCredentialStore } from './browserSyncCredential';
import { PROFILE_SYNC_PREFERENCE_KEY, readProfileSyncPreference, watchRememberedProfile, temporarySyncFailure, refreshProfileSyncSession } from './profileSyncSession';
import { getProfileSyncErrorKey, PROFILE_SYNC_RECOVERY_KEY, synchronizeInitialProfile } from './initialProfileSync';
import { responsiveFontSize } from './responsiveTypography';
import { getDesktopBridge, isDesktopRuntime, DESKTOP_AUTOMATIC_BACKUP_PATH } from './desktopRuntime';
import { BOTTOM_NAV_SPACE, APP_HEADER_SPACE, NAV_DIVIDER_INSET, SCREEN_HORIZONTAL_INSET, SCREEN_VERTICAL_INSET, screenContentPadding } from './appChromeLayout';
import { WORKOUT_GRID_COLUMNS } from './workoutGridPolicy';
import CycleCompletedScreen, { ResultShareActions } from './CycleCompletedScreen';
import { RepCelebration, exportCelebration } from './RepCelebration';
import AchievementShareModal, { DownloadNotice, shareAppLink, shareCancelled, useDirectShare, useResultShare } from './AchievementShareModal';
import { buildAchievementCard, KELANI_DOWNLOAD_URL } from './achievementShare';
import { getSmartIntensityRole, roundBarbellWeight } from './smartFrequencyPolicy';
import {
  TRAINING_MODELS,
  SMART_DAY_TYPES,
  SMART_DECISION_REASONS,
  SMART_THRESHOLDS,
} from './smartTrainingConstants';
import {
  WEIGHT_UNITS,
  normalizeWeightUnit,
  kgToDisplayWeight,
  displayWeightToKg,
  decimalLocale,
  formatWeightValue,
  formatDecimalDisplay,
  formatWeightFromKg,
  formatEstimatedWeightFromKg,
} from './workoutUnits';
import {
  LIFT_ORDER,
  DEFAULT_REST_TIME_SECONDS,
  toOptionalNumber,
  calculateLeanMassEstimate,
  normalizeCooldownMode,
  normalizeAccessoryMode,
  normalizeRestTimeSeconds,
  epley,
  roundE1RM,
  getActualOneRMFromSets,
  getTopWeightFromSets,
  buildCompletedWorkoutLiftSummaries,
  isFlatLegacyTrainingWorkout,
  getRecommendedRestTimeSeconds, REST_DURATION_DEFAULTS, REST_DURATION_CHOICES, normalizeRestDurations,
  isTopSetLabel,
  isAttemptSetLabel,
  getHistoryMaxCandidates,
  calculateBestMaxesFromHistory,
  calculateAchievedMaxesFromHistory,
  getCurrentCycleBestMaxes,
  calculatePrsFromHistory,
  calculateStrengthRatioMaxes,
  mergeHigherPrs,
  getEntryCycle,
  getEntryWorkoutNumber,
  getAbsoluteWorkoutIndex,
  formatCycleWorkoutSubtitle,
  formatSetPercentDisplay,
  workoutSetRatio,
  isCompletedHistoryEntry,
  getCompletedWorkoutCount,
  getCompletedWorkoutNumbers,
  getRestorableSelectedIndex,
  normalizeBodyWeights,
  mergeStrengthRatioMaxes,
  initializeAthleteLevelPolicy,
  ATHLETE_LEVEL_THRESHOLDS,
  getAthleteLevel,
} from './workoutHistoryStats';
import {
  liftLabel,
  normalizeBenchPressVariant,
  normalizeSquatVariant,
  normalizeDeadliftVariant,
  normalizeProgramProfile,
  settingsForProgramProfile,
  normalizeTrainingModel,
  getNewUserTrainingModel,
  isSmartTrainingModel,
  getProgramProfileTitle,
  getProgramProfileDescription,
  summarizeProgramWorkouts,
  detectProgramProfile,
  workoutLiftLabel,
  workoutLiftBlockLabel,
  workoutDisplayWeightKg,
  workoutInputWeightKg,
  formatWorkoutWeightFromKg,
  shouldTrackWorkoutStrength,
  shouldTrackLiftBlockStrength,
  normalizePreparationMode,
} from './programProfiles';
import {
  mergeGeneratedWorkoutStructure,
  hydrateWorkoutsWithHistory,
  workoutHasUserProgress,
} from './workoutStateMerge';
import {
  removeDeprecatedPrepItemsFromWorkouts,
  getSetPctForWeight,
  isGroupedWorkoutSet,
  getWorkoutSetGroupEntries,
  getWorkoutSetGroupLabel,
} from './warmupAndPrepGeneration';
import {
  lastOpenExtraSet, updateExtraSets,
  changeOpenAccessorySetWeight,
  changeOpenMeetAttemptWeights,
  changeOpenWorkoutSetWeight,
  cycleAccessorySetReps,
  toggleChecklistItem,
  restartWorkout,
  cycleWorkoutSetReps,
  markOpenAccessorySetFailed,
  markOpenWorkoutSetFailed,
  restoreOpenAccessorySetWeight,
  restoreOpenMeetAttemptWeights,
  restoreOpenWorkoutSetWeight,
} from './workoutSetActions';
import { applyAccessoryPlanToWorkouts } from './accessoryGeneration';
import {
  adjustRemainingLoads, hasOpenLoad, buildReducedWorkout, LOAD_REDUCTIONS, normalizeLiftReductions,
  getDaysSinceLastCompletedWorkout,
  restoreSmartReturnTraining,
} from './smartReturnTraining';
import { getActiveMultiLiftStep, preparationIndices, preparationOwners } from './workoutFocusSequence';
import {
  ACCESSORY_CATALOG,
  doseSource,
  BIG_LIFTS,
  COOLDOWN_CATALOG,
  applyWorkoutPreset, identifyWorkoutPreset,
  PREPARATION_CATALOG,
  createWorkoutSetup,
  normalizeWorkoutSetup,
} from './workoutSetup';
import {
  buildMeetAttemptsFromOneRM,
  buildMeetAttemptsFromE1RM,
  ensureStrictMeetAttempts as ensureStrictMeetAttemptKeys,
} from './meetAttemptPlanning';
import { generateCooldownItems } from './classicProgramTemplates';
import {
  regenerateSmartWorkoutsAfterCompletion,
  generateWorkoutsForTrainingModel, refreshSmartExercises,
  isSmartMeetdayReady,
  getSmartMeetCompletedTrainingDays,
  isSmartCycleCompleteAfterHistory,
  countFailedOrSkippedSetsFromSnapshot,
  hasAutomaticTooHardWorkoutOutcome,
} from './smartTrainingEngine';
import { buildAutomaticNextSmartCycle, buildNextTrainingCycle, shouldAutomaticallyStartNextSmartCycle } from './smartCycleTransition';
import {
  getSmartIdealNormalTrainingDays,
  isSmartIdealRouteEnabled,
  resolveSmartIdealRouteStartCycle,
  SMART_TRAINING_FOCUSES,
  normalizeSmartTrainingFocus, summarizeSmartIdealFrequency, previewBlockDays,
} from './smartIdealRoute';
import {
  calculateActualOneRMsFromHistory,
  deriveOneRMs,
  mergeHigherOneRMs,
  normalizeOneRMs,
  resolveEstimatedOneRMs,
  ONE_RM_STATE_VERSION,
} from './oneRMState';
import { buildMilestoneCelebration } from './milestoneAchievements';
import { normalizeStrengthPrecision, STRENGTH_PRECISION_VERSION } from './strengthPrecision';
import {
  getWorkoutAdjustmentDirections,
  matchesCompletedSmartGeneration,
  mergeAccessoryPrsFromWorkout,
} from './completionState';
import {
  LATEST_WHATS_NEW_VERSION,
  WHATS_NEW_LAST_SEEN_KEY,
  shouldAutoShowWhatsNew,
} from './whatsNew';
import {
  GITHUB_RELEASES_URL,
  UPDATE_CHECK_CACHE_KEY,
  UPDATE_DISMISSED_VERSION_KEY,
  isFreshUpdateCheck,
  isNewerReleaseVersion,
  readUpdateCheckCache,
  shouldShowUpdateNotice, displayVersion,
} from './appUpdates';
import { usePlayUpdates } from './usePlayUpdates';
import { usePlayReview } from './usePlayReview';
import { GOOGLE_PLAY_URL, initialUpdateChannel, resolveUpdateChannel, canCheckGitHubUpdates, fetchChannelReleaseVersion } from './updateChannel';
import {
  addLocalDays,
  parseWorkoutDateKey,
  workoutScheduleLocale,
  buildWorkoutScheduleDateKeys,
  formatWorkoutScheduleDateRange,
  formatWorkoutScheduleDate,
  getMeetProjectionDateKeys,
  localDateKey,
} from './workoutScheduleDates';
import {
  buildTimelineCalendarEventSpecs,
  LEGACY_CALENDAR_TITLE_TEMPLATES,
  getCompletedCalendarWorkoutKeys,
  createCalendarIntegrationSettings,
  normalizeCalendarIntegrationSettings,
} from './calendarIntegration';
import { syncWorkoutCalendar } from './calendarSync';
import {
  deleteDeviceWorkoutEvent,
  ensureDeviceWorkoutEventReminder,
  getCalendarPermissionState,
  getWritableDeviceCalendars,
  getManagedDeviceWorkoutEvents,
  isNativeCalendarAvailable,
  requestCalendarPermission,
  upsertDeviceWorkoutEvent,
} from './calendarNative';
import React, { useState, useEffect, useLayoutEffect, useRef, useCallback, useMemo } from 'react';
import { translations } from './translations';
import { App as CapacitorApp } from '@capacitor/app';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { LocalNotifications } from '@capacitor/local-notifications';
import StatsScreen from './StatsScreen';

const PlateCalculator = React.lazy(() => import('./PlateCalculator'));

import { PROFILE_KEY as STORAGE_KEY, PROFILE_SYNC_BASE_KEY, readProfile, replaceProfile, saveProfile, clearProfile } from './workoutPersistence';
const WORKOUT_EFFORT_OPTIONS = ['easy', 'good', 'hard'];
export const AUTO_BACKUP_PATH = 'Kelani SBD Tracker/Automatic Backups/kelani-sbd-tracker-v2-autosave.json';
const AUTO_BACKUP_STATUS_KEY = 'kelani-sbd-tracker-auto-backup-status';
const MANUAL_BACKUP_STATUS_KEY = 'kelani-sbd-tracker-manual-backup-status';
const LEGACY_BROWSER_AUTO_BACKUP_KEY = 'kelani-sbd-tracker-autosave';
const REST_TIMER_NOTIFICATION_ID = 1208;
const REST_TIMER_TEST_NOTIFICATION_ID = 1209;
const REST_TIMER_NOTIFICATION_CHANNEL_ID = 'kelani_rest_timer_v5';
const REST_TIMER_TEST_DELAY_MS = 15_000;
const REST_TIMER_TEST_GRACE_MS = 5_000;
const REST_TIMER_STATE_KEY = 'kelani-sbd-tracker-active-rest-timer';
const REST_TIMER_NOTIFICATION_STATUS_KEY = 'kelani-sbd-tracker-rest-timer-notification-status';
const APP_NAVIGATION_STATE_KEY = 'kelani-sbd-tracker-navigation-state';
const CALENDAR_SYNC_CONSENT_KEY = 'kelani-calendar-sync-consent-v1';
const RESTORABLE_APP_SCREENS = new Set(['dashboard', 'all', 'current', 'stats', 'settings']);
const DeviceAlertStatus = registerPlugin('DeviceAlertStatus');
const RestTimerAlarm = registerPlugin('RestTimerAlarm');
const BackupDocument = registerPlugin('BackupDocument');
const ProfileSyncCredential = registerPlugin('ProfileSyncCredential');

export function normalizePersistedRestTimerState(value, now = Date.now()) {
  let parsed = value;

  if (typeof value === 'string') {
    try {
      parsed = JSON.parse(value);
    } catch (error) {
      return null;
    }
  }

  const seconds = Number(parsed?.seconds);
  const pausedMs = parsed?.pausedMs;
  const paused = pausedMs !== undefined;
  const endTime = Number(parsed?.endTime);
  const id = Number(parsed?.id);

  if (
    !Number.isFinite(seconds) || seconds <= 0 ||
    (paused ? !Number.isFinite(pausedMs) || pausedMs <= 0 || pausedMs > seconds * 1000 || parsed.endTime != null
      : !Number.isFinite(endTime) || endTime <= Number(now)) ||
    !Number.isFinite(id)
  ) {
    return null;
  }

  return {
    id,
    seconds,
    ...(paused ? { pausedMs } : { endTime }),
    placement: parsed?.placement && typeof parsed.placement === 'object'
      ? parsed.placement
      : null,
  };
}

function readPersistedRestTimerState(now = Date.now()) {
  if (typeof localStorage === 'undefined') return null;

  const restored = normalizePersistedRestTimerState(
    localStorage.getItem(REST_TIMER_STATE_KEY),
    now
  );

  if (!restored) {
    localStorage.removeItem(REST_TIMER_STATE_KEY);
  }

  return restored;
}

function persistRestTimerState(timer) {
  if (typeof localStorage === 'undefined') return;

  const normalized = normalizePersistedRestTimerState(timer);
  if (!normalized) {
    localStorage.removeItem(REST_TIMER_STATE_KEY);
    return;
  }

  localStorage.setItem(REST_TIMER_STATE_KEY, JSON.stringify(normalized));
}

function clearPersistedRestTimerState() {
  if (typeof localStorage === 'undefined') return;
  localStorage.removeItem(REST_TIMER_STATE_KEY);
}

export function normalizePersistedNavigationState(value, workoutCount = 0) {
  let parsed = value;

  if (typeof value === 'string') {
    try {
      parsed = JSON.parse(value);
    } catch (error) {
      parsed = null;
    }
  }

  const screen = RESTORABLE_APP_SCREENS.has(parsed?.screen)
    ? parsed.screen
    : 'dashboard';
  const maxIndex = Math.max(0, Number(workoutCount) - 1);
  const requestedIndex = Number(parsed?.selectedIndex);
  const selectedIndex = Number.isInteger(requestedIndex)
    ? Math.min(Math.max(0, requestedIndex), maxIndex)
    : 0;

  return { screen, selectedIndex };
}

export function resolveRestoredNavigationState({
  navigation,
  activeTimer,
  workouts = [],
  fallbackSelectedIndex = 0,
} = {}) {
  const workoutCount = workouts.length;
  const fallback = normalizePersistedNavigationState({
    screen: navigation?.screen,
    selectedIndex: Number.isInteger(Number(navigation?.selectedIndex))
      ? Number(navigation.selectedIndex)
      : fallbackSelectedIndex,
  }, workoutCount);
  const timerWorkoutNumber = Number(activeTimer?.placement?.workoutNumber);
  const timerWorkoutIndex = Number.isFinite(timerWorkoutNumber)
    ? workouts.findIndex(workout => Number(workout?.number) === timerWorkoutNumber)
    : -1;

  if (activeTimer && timerWorkoutIndex >= 0) {
    return {
      screen: 'current',
      selectedIndex: timerWorkoutIndex,
    };
  }

  return fallback;
}

function readPersistedNavigationState(workoutCount) {
  if (typeof localStorage === 'undefined') return null;

  const stored = localStorage.getItem(APP_NAVIGATION_STATE_KEY);
  if (!stored) return null;

  return normalizePersistedNavigationState(
    stored,
    workoutCount
  );
}

function persistNavigationState(screen, selectedIndex) {
  if (typeof localStorage === 'undefined' || !RESTORABLE_APP_SCREENS.has(screen)) return;

  localStorage.setItem(APP_NAVIGATION_STATE_KEY, JSON.stringify({
    screen,
    selectedIndex,
  }));
}

function recordRestTimerNotificationStatus(status, details = {}) {
  if (typeof localStorage === 'undefined') return;

  localStorage.setItem(REST_TIMER_NOTIFICATION_STATUS_KEY, JSON.stringify({
    status,
    checkedAt: new Date().toISOString(),
    ...details,
  }));
}

export function buildBackupSummary(data) {
  const currentCycle = data?.currentCycle || 1;
  const totalWorkouts = data?.inProgress?.workouts?.length || 28;
  const selectedIndex = data?.inProgress?.selectedIndex;
  const completedWorkoutCount = getCompletedWorkoutCount(data?.history || [], currentCycle);
  const currentWorkout = Math.min((selectedIndex ?? completedWorkoutCount) + 1, totalWorkouts);
  const bodyWeights = Array.isArray(data?.bodyWeights) ? data.bodyWeights : [];
  const latestBodyDataEntry = bodyWeights.at(-1) || null;

  return {
    backupVersion: 1,
    programVersion: data?.inProgress?.programVersion || null,
    currentCycle,
    currentWorkout,
    totalWorkouts,
    historyEntries: Array.isArray(data?.history) ? data.history.length : 0,
    bodyDataEntries: bodyWeights.length,
    latestBodyDataTimestamp: latestBodyDataEntry?.timestamp || null,
    latestBodyDataCycle: latestBodyDataEntry
      ? getEntryCycle(latestBodyDataEntry)
      : null,
    latestBodyDataWorkout: latestBodyDataEntry
      ? getEntryWorkoutNumber(latestBodyDataEntry)
      : null,
  };
}

export function roundDashboardWeightKg(value) {
  return roundE1RM(value);
}

export function buildDashboardE1RMMetrics(oneRMs = {}, e1RMs = {}) {
  const lifts = Object.fromEntries(LIFT_ORDER.map(lift => {
    const oneRM = roundDashboardWeightKg(oneRMs[lift]);
    const e1RM = Math.max(
      oneRM,
      Number(e1RMs[lift]) || 0
    );

    return [lift, {
      oneRM,
      e1RM,
    }];
  }));
  const total = LIFT_ORDER.reduce((result, lift) => ({
    oneRM: result.oneRM + lifts[lift].oneRM,
    e1RM: result.e1RM + lifts[lift].e1RM,
  }), { oneRM: 0, e1RM: 0 });

  return { lifts, total };
}

// Use the canonical precise estimate, with the demonstrated weight as a
// lower bound. Legacy rounded caches are repaired at the load boundary.
export function getDashboardE1RMValue(oneRM, achievedE1RM) {
  return Math.max(Number(oneRM) || 0, Number(achievedE1RM) || 0);
}

export function formatStrengthRatioWithMax(currentRatio, maximumRatio) {
  const current = Number(currentRatio);
  if (!Number.isFinite(current) || current <= 0) return null;

  const maximum = Number(maximumRatio) > 0 ? Number(maximumRatio) : current;
  const format = { minimumFractionDigits: 2, maximumFractionDigits: 2 };

  return `${formatDecimalDisplay(current, format)} / ${formatDecimalDisplay(maximum, format)}`;
}

export function resolveStoredWeightUnit(data = {}, fallbackUnit = null) {
  return normalizeWeightUnit(
    data?.weightUnit ?? data?.userProfile?.weightUnit ?? fallbackUnit
  );
}

const BODY_DATA_VALUE_FIELDS = [
  'bodyWeight',
  'bodyFat',
  'bodyWater',
  'visceralFat',
  'leanMass',
  'physiqueRating',
];

export function getLatestBodyDataValues(entries = []) {
  const latest = {};

  (entries || []).forEach(entry => {
    BODY_DATA_VALUE_FIELDS.forEach(field => {
      const value = toOptionalNumber(entry?.[field]);
      if (value !== null) latest[field] = value;
    });
  });

  return Object.keys(latest).length ? latest : null;
}

function getRatioAchievementGain(achievements = [], type) {
  return Math.max(
    0,
    ...(Array.isArray(achievements) ? achievements : [])
      .filter(achievement => achievement?.type === type)
      .map(achievement => Number(achievement.gain) || 0)
  );
}

function getRelevantEventTimestamp(entry, source) {
  const value = source === 'bodyData'
    ? entry?.timestamp
    : entry?.workoutSnapshot?.completedAt || entry?.completedAt || entry?.timestamp;
  const timestamp = Date.parse(value || '');

  return Number.isFinite(timestamp) ? timestamp : null;
}

function bodyDataEventIsLatest(bodyEntry, strengthEntry) {
  if (!bodyEntry) return false;
  if (!strengthEntry) return true;

  const bodyWorkoutIndex = getAbsoluteWorkoutIndex(bodyEntry);
  const strengthWorkoutIndex = getAbsoluteWorkoutIndex(strengthEntry);
  if (bodyWorkoutIndex !== strengthWorkoutIndex) {
    return bodyWorkoutIndex > strengthWorkoutIndex;
  }

  const bodyTimestamp = getRelevantEventTimestamp(bodyEntry, 'bodyData');
  const strengthTimestamp = getRelevantEventTimestamp(strengthEntry, 'workout');
  if (bodyTimestamp !== null && strengthTimestamp !== null) {
    return bodyTimestamp >= strengthTimestamp;
  }
  if (bodyTimestamp !== null) return true;
  if (strengthTimestamp !== null) return false;

  // A body entry without legacy timestamps is still an explicit later local
  // update when both records share the current workout position.
  return true;
}

function inferLegacyBodyRatioRecord({
  history = [],
  prs = {},
  oneRMs = {},
  bodyWeights = [],
  latestBodyEntry = null,
} = {}) {
  if (!latestBodyEntry) return null;

  const latestBodyIndex = bodyWeights.lastIndexOf(latestBodyEntry);
  if (latestBodyIndex < 0) return null;

  const previousBodyWeights = bodyWeights.filter((entry, index) => (
    index !== latestBodyIndex && Number(entry?.bodyWeight) > 0
  ));
  if (!previousBodyWeights.length) return null;

  // Older exports cannot contain a bodyRatioRecord. Rebuild only the change
  // caused by the final weigh-in, without feeding the already-updated stored
  // ratio maxima back into the "before" side of the comparison.
  return buildBodyRatioRecord({
    before: {
      history,
      prs,
      oneRMs,
      bodyWeights: previousBodyWeights,
      strengthRatioMaxes: {},
    },
    after: {
      history,
      prs,
      oneRMs,
      bodyWeights,
      strengthRatioMaxes: {},
    },
  });
}

function buildDashboardRatioEvent(
  latestStrengthEntry,
  bodyWeights = [],
  { history = [], prs = {}, oneRMs = {} } = {}
) {
  const normalizedBodyWeights = Array.isArray(bodyWeights) ? bodyWeights : [];
  const latestBodyEntry = [...normalizedBodyWeights]
    .reverse()
    .find(entry => Number(entry?.bodyWeight) > 0) || null;
  const useBodyDataEvent = bodyDataEventIsLatest(latestBodyEntry, latestStrengthEntry);

  if (useBodyDataEvent) {
    const record = latestBodyEntry?.bodyRatioRecord || (
      Number(latestBodyEntry?.bodyRatioEvaluationVersion) > 0
        ? null
        : inferLegacyBodyRatioRecord({
            history,
            prs,
            oneRMs,
            bodyWeights: normalizedBodyWeights,
            latestBodyEntry,
          })
    ) || {};

    return {
      source: 'bodyData',
      strengthMaxGain: Math.max(Number(record.strengthMaxGain) || 0, 0),
      eStrengthMaxGain: Math.max(Number(record.eStrengthMaxGain) || 0, 0),
      levelChange: record.levelChange || null,
      cycle: Number(latestBodyEntry?.cycle) || 1,
      workoutNumber: Number(latestBodyEntry?.workoutNumber) || 0,
      timestamp: latestBodyEntry?.timestamp || null,
    };
  }

  if (!latestStrengthEntry) {
    return {
      source: null,
      strengthMaxGain: 0,
      eStrengthMaxGain: 0,
      levelChange: null,
    };
  }

  const achievements = Array.isArray(
    latestStrengthEntry?.workoutSnapshot?.milestoneCelebration?.achievements
  )
    ? latestStrengthEntry.workoutSnapshot.milestoneCelebration.achievements
    : [];

  return {
    source: 'workout',
    strengthMaxGain: getRatioAchievementGain(achievements, 'strengthMax'),
    eStrengthMaxGain: getRatioAchievementGain(achievements, 'eStrengthMax'),
    levelChange: null,
    cycle: Number(latestStrengthEntry?.cycle) || 1,
    workoutNumber: Number(latestStrengthEntry?.workoutNumber) || 0,
    timestamp: getRelevantEventTimestamp(latestStrengthEntry, 'workout'),
  };
}

// A rounded seed/max estimate is not a new training PR. The dashboard may
// still show the all-time best e1RM, but the PR badge requires an achieved
// training estimate to exceed the real 1RM basis. Ratio records can come
// from that workout or from a later weigh-in, so those two event streams are
// compared separately while recovery days remain deliberately irrelevant.
export function buildDashboardRecentPrEvents(
  history = [],
  bodyWeights = [],
  ratioContext = {}
) {
  const entries = Array.isArray(history) ? history : [];
  const latestStrengthEntry = [...entries].reverse().find(entry => (
    LIFT_ORDER.includes(entry?.lift) &&
    !entry?.seedMax &&
    !entry?.manualMax &&
    !entry?.completionOnly &&
    !entry?.restDay
  ));

  const emptyLifts = Object.fromEntries(
    LIFT_ORDER.map(lift => [lift, { oneRMGain: 0, e1RMGain: 0 }])
  );
  const ratioEvent = buildDashboardRatioEvent(latestStrengthEntry, bodyWeights, {
    ...ratioContext,
    history: entries,
  });

  if (!latestStrengthEntry) {
    return {
      lifts: emptyLifts,
      total: { oneRMGain: 0, e1RMGain: 0 },
      ratios: {
        strengthMaxGain: ratioEvent.strengthMaxGain,
        eStrengthMaxGain: ratioEvent.eStrengthMaxGain,
      },
      ratioEvent,
    };
  }

  const latestCycle = Number(latestStrengthEntry.cycle) || 1;
  const latestWorkoutNumber = Number(latestStrengthEntry.workoutNumber) || 0;
  const historyBeforeLatestStrengthWorkout = entries.filter(entry => !(
    Number(entry?.cycle || 1) === latestCycle &&
    Number(entry?.workoutNumber || 0) === latestWorkoutNumber
  ));

  const previousOneRMs = calculateActualOneRMsFromHistory(historyBeforeLatestStrengthWorkout);
  const currentOneRMs = calculateActualOneRMsFromHistory(entries);
  const previousAchievedMaxes = calculateAchievedMaxesFromHistory(historyBeforeLatestStrengthWorkout);
  const currentAchievedMaxes = calculateAchievedMaxesFromHistory(entries);
  const lifts = Object.fromEntries(LIFT_ORDER.map(lift => {
    const previousOneRM = roundDashboardWeightKg(previousOneRMs[lift]);
    const currentOneRM = roundDashboardWeightKg(currentOneRMs[lift]);
    const previousE1RM = Math.max(
      previousOneRM,
      Number(previousAchievedMaxes?.[lift]?.e1rm) || 0
    );
    const currentE1RM = Math.max(
      currentOneRM,
      Number(currentAchievedMaxes?.[lift]?.e1rm) || 0
    );

    return [lift, {
      oneRMGain: Math.max(0, currentOneRM - previousOneRM),
      e1RMGain: Math.max(0, currentE1RM - previousE1RM),
    }];
  }));

  return {
    lifts,
    total: {
      oneRMGain: LIFT_ORDER.reduce(
        (gain, lift) => gain + lifts[lift].oneRMGain,
        0
      ),
      e1RMGain: LIFT_ORDER.reduce(
        (gain, lift) => gain + lifts[lift].e1RMGain,
        0
      ),
    },
    ratios: {
      strengthMaxGain: ratioEvent.strengthMaxGain,
      eStrengthMaxGain: ratioEvent.eStrengthMaxGain,
    },
    ratioEvent,
    cycle: latestCycle,
    workoutNumber: latestWorkoutNumber,
  };
}

export function shouldShowAutomaticBackupStatus(isNativePlatform) {
  return Boolean(isNativePlatform || isDesktopRuntime());
}

export function removeLegacyBrowserAutomaticBackup(
  storage,
  isNativePlatform = Capacitor.isNativePlatform()
) {
  if (isNativePlatform || isDesktopRuntime() || !storage) return false;
  const hasMirror = storage.getItem(LEGACY_BROWSER_AUTO_BACKUP_KEY) !== null;
  const hasObsoleteStatus = storage.getItem(AUTO_BACKUP_STATUS_KEY) !== null;
  if (!hasMirror && !hasObsoleteStatus) return false;

  storage.removeItem(LEGACY_BROWSER_AUTO_BACKUP_KEY);
  storage.removeItem(AUTO_BACKUP_STATUS_KEY);
  return true;
}

export function formatLocalIsoTimestamp(value = new Date()) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;

  const pad = (number, length = 2) => String(number).padStart(length, '0');
  const offsetMinutes = -date.getTimezoneOffset();
  const offsetSign = offsetMinutes >= 0 ? '+' : '-';
  const offsetHours = Math.floor(Math.abs(offsetMinutes) / 60);
  const offsetRemainder = Math.abs(offsetMinutes) % 60;

  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
    `T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}` +
    `.${pad(date.getMilliseconds(), 3)}${offsetSign}${pad(offsetHours)}:${pad(offsetRemainder)}`
  );
}

function downloadJson(filename, json) {
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');

  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();

  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function buildManualBackupFilename(value = new Date()) {
  const localTimestamp = formatLocalIsoTimestamp(value);
  if (!localTimestamp) return null;

  const timestamp = localTimestamp.slice(0, 16).replace('T', '-').replace(':', '');
  return `kelani-sbd-tracker-backup-${timestamp}.json`;
}

export function buildBackupPayload(data, {
  now = new Date(),
  appName = 'Kelani',
  appVersion = import.meta.env.VITE_APP_VERSION ?? 'dev',
} = {}) {
  const exportedAt = now.toISOString();

  return {
    app: appName,
    backupVersion: 1,
    appVersion,
    exportedAt,
    exportedAtLocal: formatLocalIsoTimestamp(now),
    storageKey: STORAGE_KEY,
    summary: buildBackupSummary(data),
    data,
  };
}

async function cancelRestTimerNotification() {
  if (isDesktopRuntime()) {
    try { await getDesktopBridge().cancelTimer(); }
    catch (error) { console.error('Could not cancel desktop rest timer', error); }
    return;
  }
  if (!Capacitor.isNativePlatform()) return;

  try {
    await RestTimerAlarm.cancel({ id: REST_TIMER_NOTIFICATION_ID });
  } catch (error) {
    console.error('Could not cancel native rest timer alarm', error);
  }
}

async function ensureRestTimerNotificationChannel() {
  if (!Capacitor.isNativePlatform()) return false;

  try {
    return await RestTimerAlarm.ensureChannel();
  } catch (error) {
    console.error('Could not create rest timer notification channel', error);
    return false;
  }
}

export async function scheduleNativeRestTimerAlarmWithPermissions({
  nativeRequest,
  scheduleAlarm = request => RestTimerAlarm.schedule(request),
  requestNotificationPermission = () => LocalNotifications.requestPermissions(),
  requestExactAlarmPermission = () =>
    RestTimerAlarm.requestExactAlarmPermission(),
} = {}) {
  let notificationPermissionRequested = false;
  let exactAlarmPermissionRequested = false;

  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      // This is intentionally the first operation. The native method checks,
      // replaces and schedules the alarm atomically, so backgrounding the
      // WebView cannot pause the operation halfway through.
      return await scheduleAlarm(nativeRequest);
    } catch (nativeError) {
      if (
        nativeError?.code === 'NOTIFICATION_PERMISSION_REQUIRED' &&
        !notificationPermissionRequested
      ) {
        notificationPermissionRequested = true;
        const requested = await requestNotificationPermission();
        if (requested?.display !== 'granted') throw nativeError;
        continue;
      }

      if (
        nativeError?.code === 'EXACT_ALARM_PERMISSION_REQUIRED' &&
        !exactAlarmPermissionRequested &&
        typeof requestExactAlarmPermission === 'function'
      ) {
        exactAlarmPermissionRequested = true;
        const status = await requestExactAlarmPermission();
        if (status?.exact_alarm === 'unavailable') throw nativeError;
        continue;
      }

      throw nativeError;
    }
  }

  throw new Error('Native rest timer alarm could not be scheduled after permission checks');
}

export function classifyRestTimerTestStatus(
  status,
  now = Date.now(),
  graceMs = REST_TIMER_TEST_GRACE_MS
) {
  const id = Number(status?.id);
  const targetAt = Number(status?.targetAt || status?.at);
  const scheduledAt = Number(status?.scheduledAt);
  const deliveredAt = Number(status?.deliveredAt);

  if (id !== REST_TIMER_TEST_NOTIFICATION_ID || !Number.isFinite(scheduledAt) || scheduledAt <= 0) {
    return 'idle';
  }

  if (
    status?.delivered === true &&
    Number.isFinite(deliveredAt) &&
    deliveredAt >= scheduledAt
  ) {
    return 'delivered';
  }

  if (status?.pending === true) {
    return 'scheduled';
  }

  if (Number.isFinite(targetAt) && targetAt > 0 && Number(now) <= targetAt + Number(graceMs)) {
    return 'scheduled';
  }

  return 'not-delivered';
}

export function getRestTimerNotificationChannelStatus(channels = [], channelId = REST_TIMER_NOTIFICATION_CHANNEL_ID) {
  const channel = Array.isArray(channels)
    ? channels.find(item => item?.id === channelId)
    : null;

  if (!channel) {
    return {
      found: false,
      soundEnabled: null,
      vibrationEnabled: null,
      importance: null,
      importanceSufficient: null,
    };
  }

  const importance = Number(channel.importance);

  return {
    found: true,
    soundEnabled: Boolean(channel.sound),
    vibrationEnabled: channel.vibration === true,
    importance: Number.isFinite(importance) ? importance : null,
    importanceSufficient: Number.isFinite(importance)
      ? importance >= 3
      : null,
  };
}

export function normalizeRestTimerDoNotDisturbStatus(status) {
  const filter = ['all', 'priority', 'alarms', 'none', 'unknown'].includes(
    status?.interruptionFilter
  )
    ? status.interruptionFilter
    : 'unknown';
  const available = status?.available === true;

  return {
    available,
    filter,
    active: available && filter !== 'unknown'
      ? filter !== 'all'
      : null,
    channelCanBypassDoNotDisturb:
      typeof status?.channelCanBypassDoNotDisturb === 'boolean'
        ? status.channelCanBypassDoNotDisturb
        : null,
  };
}

async function checkRestTimerAlertReadiness(t = translations.en) {
  if (!Capacitor.isNativePlatform()) {
    return {
      native: false,
      display: 'web',
      exactAlarm: 'web',
      message: t.restTimerWebOnly,
    };
  }

  try {
    let permissions = await LocalNotifications.checkPermissions();

    if (permissions.display !== 'granted') {
      permissions = await LocalNotifications.requestPermissions();
    }

    let exactAlarm = 'unknown';

    if (typeof LocalNotifications.checkExactNotificationSetting === 'function') {
      try {
        const exactStatus = await LocalNotifications.checkExactNotificationSetting();
        exactAlarm = exactStatus?.exact_alarm || exactStatus?.exactAlarm || 'unknown';

        if (exactAlarm !== 'granted') {
          const changedStatus = await RestTimerAlarm.requestExactAlarmPermission();
          exactAlarm = changedStatus?.exact_alarm || changedStatus?.exactAlarm || exactAlarm;
        }
      } catch (e) {
        exactAlarm = 'unknown';
      }
    }

    let channel = null;

    if (typeof LocalNotifications.listChannels === 'function') {
      try {
        const activeChannel = await ensureRestTimerNotificationChannel();
        const channelResult = await LocalNotifications.listChannels();
        channel = getRestTimerNotificationChannelStatus(channelResult?.channels, activeChannel?.channelId);
      } catch (e) {
        channel = null;
      }
    }

    let doNotDisturb = null;

    try {
      const deviceAlertStatus = await DeviceAlertStatus.getStatus();
      doNotDisturb = normalizeRestTimerDoNotDisturbStatus(deviceAlertStatus);
    } catch (e) {
      doNotDisturb = normalizeRestTimerDoNotDisturbStatus(null);
    }

    return {
      native: true,
      display: permissions.display,
      exactAlarm,
      channel,
      doNotDisturb,
      message: permissions.display === 'granted'
        ? (t.restTimerPermissionAllowed)
        : (t.restTimerPermissionBlocked),
    };
  } catch (e) {
    return {
      native: true,
      display: 'unknown',
      exactAlarm: 'unknown',
      message: t.restTimerCheckFailed,
    };
  }
}

async function scheduleRestTimerNotification(
  endTime,
  doneTitle,
  doneText
) {
  if (isDesktopRuntime()) {
    if (!endTime || Number(endTime) <= Date.now()) return false;
    try {
      const result = await getDesktopBridge().scheduleTimer({ id: REST_TIMER_NOTIFICATION_ID, at: Number(endTime), title: doneTitle, body: doneText });
      return result?.scheduled === true;
    } catch (error) {
      recordRestTimerNotificationStatus('failed', { reason: error?.message || 'desktop-alarm-failed', endTime });
      return false;
    }
  }
  if (!Capacitor.isNativePlatform() || !endTime || Number(endTime) <= Date.now()) {
    return false;
  }

  try {
    const nativeRequest = {
      id: REST_TIMER_NOTIFICATION_ID,
      at: Number(endTime),
      title: doneTitle,
      body: doneText,
    };
    const result = await scheduleNativeRestTimerAlarmWithPermissions({
      nativeRequest,
    });

    const scheduled = result?.scheduled === true &&
      Number(result?.id) === REST_TIMER_NOTIFICATION_ID &&
      Number(result?.at) === Number(endTime);

    recordRestTimerNotificationStatus(scheduled ? 'scheduled' : 'failed', {
      reason: scheduled ? null : 'native-alarm-result-mismatch',
      endTime,
      method: result?.method || null,
    });

    return scheduled;
  } catch (error) {
    console.error('Could not schedule rest timer notification', error);
    recordRestTimerNotificationStatus('failed', {
      reason: error?.code || error?.message || 'schedule-error',
      endTime,
    });
    return false;
  }
}

export function hasPendingNativeRestTimerAlarm(result, endTime = null) {
  if (result?.pending !== true || Number(result?.id) !== REST_TIMER_NOTIFICATION_ID) {
    return false;
  }

  return endTime === null || Number(result?.at) === Number(endTime);
}

async function ensurePendingRestTimerNotification(
  timer,
  doneTitle,
  doneText
) {
  if (timer?.pausedMs != null) return cancelRestTimerNotification();
  if (isDesktopRuntime()) {
    const active = normalizePersistedRestTimerState(timer);
    if (!active) return false;
    try {
      const pending = await getDesktopBridge().getPendingTimer();
      if (hasPendingNativeRestTimerAlarm(pending, active.endTime)) return true;
      return scheduleRestTimerNotification(active.endTime, doneTitle, doneText);
    } catch (error) {
      console.error('Could not verify desktop rest timer', error);
      recordRestTimerNotificationStatus('failed', { reason: error?.message || 'desktop-alarm-failed', endTime: active.endTime });
      return false;
    }
  }
  if (!Capacitor.isNativePlatform()) return false;

  const activeTimer = normalizePersistedRestTimerState(timer);
  if (!activeTimer) return false;

  try {
    const pending = await RestTimerAlarm.getPending();
    if (hasPendingNativeRestTimerAlarm(pending, activeTimer.endTime)) {
      recordRestTimerNotificationStatus('verified', {
        endTime: activeTimer.endTime,
        method: 'alarmClock',
      });
      return true;
    }
  } catch (error) {
    console.error('Could not verify pending rest timer notification', error);
  }

  const scheduled = await scheduleRestTimerNotification(
    activeTimer.endTime,
    doneTitle,
    doneText
  );

  if (!scheduled) return false;

  try {
    const pending = await RestTimerAlarm.getPending();
    const verified = hasPendingNativeRestTimerAlarm(pending, activeTimer.endTime);
    recordRestTimerNotificationStatus(verified ? 'verified' : 'failed', {
      reason: verified ? null : 'notification-not-pending-after-schedule',
      endTime: activeTimer.endTime,
    });
    return verified;
  } catch (error) {
    console.error('Could not confirm scheduled rest timer notification', error);
    recordRestTimerNotificationStatus('scheduled-unverified', {
      reason: error?.code || error?.message || 'pending-check-error',
      endTime: activeTimer.endTime,
    });
    return true;
  }
}

export function shouldPlayRestTimerInAppAlert({
  isNativePlatform = Capacitor.isNativePlatform(),
  isDocumentHidden = typeof document !== 'undefined' && document.hidden,
} = {}) {
  // Android already owns the reliable exact-alarm notification, including
  // while the WebView is visible. Playing Web Audio at the same deadline
  // races that notification and intermittently produces two different
  // sounds. Keep Web Audio as the browser-only alert source.
  return !isNativePlatform && !isDesktopRuntime() && !isDocumentHidden;
}

export function shouldTriggerRestTimerWebAlert({
  timer,
  alertedTimerId = null,
  now = Date.now(),
  isNativePlatform = Capacitor.isNativePlatform(),
  isDocumentHidden = typeof document !== 'undefined' && document.hidden,
} = {}) {
  const timerId = Number(timer?.id);
  const endTime = Number(timer?.endTime);

  return (
    timer?.pausedMs == null && Number.isFinite(timerId) &&
    Number.isFinite(endTime) &&
    endTime <= Number(now) &&
    timerId !== Number(alertedTimerId) &&
    shouldPlayRestTimerInAppAlert({ isNativePlatform, isDocumentHidden })
  );
}

function playRestTimerWebAlert() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;

    const ctx = new AudioCtx();
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.9, ctx.currentTime);
    master.connect(ctx.destination);

    const beep = (delay, frequency, duration = 0.22) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'square';
      osc.frequency.setValueAtTime(frequency, ctx.currentTime + delay);

      gain.gain.setValueAtTime(0.001, ctx.currentTime + delay);
      gain.gain.exponentialRampToValueAtTime(0.85, ctx.currentTime + delay + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + delay + duration);

      osc.connect(gain);
      gain.connect(master);

      osc.start(ctx.currentTime + delay);
      osc.stop(ctx.currentTime + delay + duration);
    };

    [
      [0, 1200],
      [0.22, 1600],
      [0.55, 1200],
      [0.77, 1600],
      [1.1, 1800],
    ].forEach(([delay, frequency]) => beep(delay, frequency));

    if (ctx.state === 'suspended') {
      ctx.resume().catch(error => {
        console.error('Could not resume rest timer web audio', error);
      });
    }

    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 1800);

    return true;
  } catch (error) {
    console.error('Could not play rest timer web audio', error);
    return false;
  }
}

export function createRestTimerNotificationQueue() {
  let pending = Promise.resolve();

  return task => {
    const next = pending
      .catch(() => undefined)
      .then(task);
    pending = next;
    return next;
  };
}

export function hasMoreMeetSets(workout, liftIndex, setIndex) {
  const liftBlock = workout?.lifts?.[liftIndex];
  if (!liftBlock) return false;

  return (liftBlock.sets || []).some((set, index) =>
    index > setIndex && !set.done && !set.skipped
  );
}

export function hasMoreWorkAfterMainSet(workout, setIndex) {
  return (workout?.sets || []).some((set, index) =>
    index > setIndex && !set.done && !set.skipped
  );
}

export function validateBackupPayload(backup, expectedData) {
  if (!backup || backup.storageKey !== STORAGE_KEY) return false;
  if (!backup.data || typeof backup.data !== 'object') return false;
  if (!backup.summary || typeof backup.summary !== 'object') return false;

  return (
    JSON.stringify(backup.data) === JSON.stringify(expectedData) &&
    JSON.stringify(backup.summary) === JSON.stringify(buildBackupSummary(expectedData))
  );
}

// Zero means the lifter has no established max. Missing fields are not zero.
function hasStartingStrength(values) {
  return LIFT_ORDER.every(lift => {
    const value = values?.[lift];
    return (typeof value === 'number' || (typeof value === 'string' && value.trim() !== '')) &&
      Number.isFinite(Number(value)) && Number(value) >= 0;
  });
}

export function validateImportedBackup(backup) {
  if (!backup || typeof backup !== 'object' || Array.isArray(backup)) return false;
  if (backup.storageKey !== STORAGE_KEY) return false;

  const data = backup.data;
  if (!data || typeof data !== 'object' || Array.isArray(data)) return false;
  if (!data.prs || typeof data.prs !== 'object' || Array.isArray(data.prs)) return false;
  if (!Array.isArray(data.history)) return false;

  if (!hasStartingStrength(data.prs)) return false;
  // `cycleE1RMs` was a frozen load basis in older backups. It is deliberately
  // ignored now, including when incomplete, so every legacy backup remains
  // importable without letting that obsolete value affect new workouts.
  if (data.oneRMs !== undefined) {
    if (
      !data.oneRMs ||
      typeof data.oneRMs !== 'object' ||
      Array.isArray(data.oneRMs)
    ) return false;

    if (!hasStartingStrength(data.oneRMs)) return false;
  }
  if (data.oneRMStateVersion !== undefined) {
    const version = Number(data.oneRMStateVersion);
    if (!Number.isInteger(version) || version < 1) return false;
  }
  if (data.workoutSetup?.progression !== undefined && !validProgression(data.workoutSetup.progression)) return false;
  if (data.workoutSetup?.trainingApproach !== undefined && !['powerlifting', 'powerbuilding'].includes(data.workoutSetup.trainingApproach)) return false;
  const weeklyDays = data.workoutSetup?.weeklyTrainingDays;
  if (weeklyDays !== undefined && (!Number.isInteger(weeklyDays) || weeklyDays < 1 || weeklyDays > 5)) return false;
  if (data.workoutSetup?.meetDayEnabled !== undefined && typeof data.workoutSetup.meetDayEnabled !== 'boolean') return false;
  if (data.weightLimits !== undefined && !isValidWeightLimits(data.weightLimits)) return false;
  if (data.weightRounding !== undefined && !isValidWeightRounding(data.weightRounding)) return false;
  if (data.bodyWeights !== undefined && !Array.isArray(data.bodyWeights)) return false;
  if (data.strengthRatioMaxes !== undefined) {
    if (
      !data.strengthRatioMaxes ||
      typeof data.strengthRatioMaxes !== 'object' ||
      Array.isArray(data.strengthRatioMaxes)
    ) return false;

    const hasInvalidRatioRecord = ['strengthMax', 'eStrengthMax'].some(key => {
      const value = data.strengthRatioMaxes[key];
      return value !== undefined && value !== null && (
        !Number.isFinite(Number(value)) || Number(value) <= 0
      );
    });
    if (hasInvalidRatioRecord) return false;
    const { athleteLevelThresholdVersion, athleteLevelFloor } = data.strengthRatioMaxes;
    if (athleteLevelThresholdVersion !== undefined || athleteLevelFloor !== undefined) {
      if (!Number.isInteger(athleteLevelThresholdVersion) || athleteLevelThresholdVersion < 2 ||
        !['beginner', 'intermediate', 'advanced', 'elite', 'superhuman'].includes(athleteLevelFloor)) return false;
    }
  }
  if (data.strengthPrecisionVersion !== undefined && (
    !Number.isInteger(data.strengthPrecisionVersion) || data.strengthPrecisionVersion < 1
  )) return false;

  if (data.openWorkout != null) {
    try { checkDraft(data); } catch { return false; }
  }
  if (data.inProgress !== undefined && data.inProgress !== null) {
    if (typeof data.inProgress !== 'object' || Array.isArray(data.inProgress)) return false;
    if (!Array.isArray(data.inProgress.workouts)) return false;
  }

  if (data.currentCycle !== undefined) {
    const currentCycle = Number(data.currentCycle);
    if (!Number.isInteger(currentCycle) || currentCycle < 1) return false;
  }
  if (data.smartIdealRouteStartCycle !== undefined) {
    const startCycle = Number(data.smartIdealRouteStartCycle);
    if (!Number.isInteger(startCycle) || startCycle < 1) return false;
  }
  if (data.liftPriority !== undefined && !['none', 'Squat', 'Bench', 'Deadlift'].includes(data.liftPriority)) return false;
  if (data.trainingFocus !== undefined &&
    !Object.values(SMART_TRAINING_FOCUSES).includes(data.trainingFocus)) return false;
  if (data.showWhatsNewAfterUpdates !== undefined &&
    typeof data.showWhatsNewAfterUpdates !== 'boolean') return false;
  if (data.checkForUpdatesAutomatically !== undefined &&
    typeof data.checkForUpdatesAutomatically !== 'boolean') return false;
  if (data.calendarIntegration !== undefined && (
    !data.calendarIntegration ||
    typeof data.calendarIntegration !== 'object' ||
    Array.isArray(data.calendarIntegration)
  )) return false;

  return true;
}

export function isVerifiedAutomaticBackupStatus(status) {
  return Boolean(
    status?.ok === true &&
    status?.source === 'automatic' &&
    status?.verified === true &&
    status?.exportedAt
  );
}

export function isVerifiedManualBackupStatus(status) {
  return Boolean(
    status?.ok === true &&
    status?.source === 'manual' &&
    status?.verified === true &&
    status?.exportedAt
  );
}

export function storeImportedBackup(storage, data) {
  storage.removeItem(PROFILE_SYNC_BASE_KEY);
  replaceProfile(storage, data);
  storage.removeItem(NICKNAME_KEY);
  storage.removeItem(FIRST_TIPS_KEY);
  storage.removeItem(AUTO_BACKUP_STATUS_KEY);
}

export function shouldRetryAutomaticBackup(
  status,
  expectedPath = AUTO_BACKUP_PATH,
  expectedSummary = null
) {
  if (!isVerifiedAutomaticBackupStatus(status) || status?.path !== expectedPath) {
    return true;
  }

  if (!expectedSummary) return false;

  const summaryFields = [
    'backupVersion',
    'programVersion',
    'currentCycle',
    'currentWorkout',
    'totalWorkouts',
    'historyEntries',
    'bodyDataEntries',
    'latestBodyDataTimestamp',
    'latestBodyDataCycle',
    'latestBodyDataWorkout',
  ];

  return summaryFields.some(field => (
    (status?.summary?.[field] ?? null) !== (expectedSummary?.[field] ?? null)
  ));
}

export function workoutHasAnyUserProgress(workout) {
  const liftBlocks = Array.isArray(workout?.lifts) && workout.lifts.length > 0
    ? workout.lifts
    : [workout];
  const anyDone = items => (items || []).some(item => item?.done === true);
  const anyAccessoryDone = (workout?.accessories || []).some(accessory =>
    (accessory?.done || []).some(Boolean)
  );

  return Boolean(
    workoutHasUserProgress(workout) ||
    liftBlocks.some(block => anyDone(block?.prepItems)) ||
    anyDone(workout?.prepItems) ||
    anyAccessoryDone ||
    anyDone(workout?.cooldownItems) ||
    anyDone(workout?.meetPrepItems)
  );
}

export function canSwitchClassicToSmart(trainingModel, currentWorkout) {
  return (
    !isSmartTrainingModel(trainingModel) &&
    !workoutHasAnyUserProgress(currentWorkout)
  );
}

export function formatAutomaticBackupTimestamp(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;

  const pad = number => String(number).padStart(2, '0');

  return `${pad(date.getDate())}-${pad(date.getMonth() + 1)} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function createBodyDataEntry({
  data,
  currentCycle,
  workoutNumber,
  now = new Date(),
}) {
  const bodyData = {
    bodyWeight: data?.bodyWeight || null,
    bodyFat: data?.bodyFat || null,
    bodyWater: data?.bodyWater || null,
    visceralFat: data?.visceralFat || null,
    leanMass: data?.leanMass || null,
    physiqueRating: data?.physiqueRating || null,
  };

  if (!Object.values(bodyData).some(value => value !== null)) return null;

  return {
    workoutNumber: Math.max(Number(workoutNumber) || 1, 1),
    cycle: Math.max(Number(currentCycle) || 1, 1),
    date: now.toLocaleDateString('nl-NL'),
    timestamp: now.toISOString(),
    ...bodyData,
  };
}

export function buildBodyRatioRecord({ before = {}, after = {} } = {}) {
  const hasPreviousBodyWeight = (Array.isArray(before?.bodyWeights)
    ? before.bodyWeights
    : []
  ).some(entry => Number(entry?.bodyWeight) > 0);
  if (!hasPreviousBodyWeight) return null;

  const celebration = buildMilestoneCelebration({ before, after });
  const achievements = celebration?.achievements || [];
  const strengthMaxGain = getRatioAchievementGain(achievements, 'strengthMax');
  const eStrengthMaxGain = getRatioAchievementGain(achievements, 'eStrengthMax');
  const levelAchievement = achievements.find(achievement => achievement?.type === 'level');

  if (!(strengthMaxGain > 0 || eStrengthMaxGain > 0)) return null;

  return {
    version: 1,
    strengthMaxGain,
    eStrengthMaxGain,
    levelChange: levelAchievement ? {
      previous: levelAchievement.previous,
      value: levelAchievement.value,
    } : null,
  };
}

export function replaceBodyDataEntryForDay(bodyWeights = [], entry) {
  if (!entry) return bodyWeights;

  return [
    ...bodyWeights.filter(existing => existing.date !== entry.date),
    entry,
  ];
}

function recordAutomaticBackupFailure(error) {
  const attemptedAt = new Date().toISOString();
  let previousStatus = null;

  try {
    previousStatus = JSON.parse(localStorage.getItem(AUTO_BACKUP_STATUS_KEY) || 'null');
  } catch (e) {}

  const lastSuccessfulAt = isVerifiedAutomaticBackupStatus(previousStatus)
    ? previousStatus.exportedAt
    : previousStatus?.lastSuccessfulAt || null;

  localStorage.setItem(AUTO_BACKUP_STATUS_KEY, JSON.stringify({
    ok: false,
    source: 'automatic',
    verified: false,
    attemptedAt,
    lastSuccessfulAt,
    error: error?.message || String(error || 'Automatic backup failed'),
  }));
}

let automaticBackupQueue = Promise.resolve();
function queueBackupOperation(action) {
  const next = automaticBackupQueue.catch(() => {}).then(action);
  automaticBackupQueue = next;
  return next;
}
function getBackupHistory() {
  const validate = backup => validateImportedBackup(backup) && validateBackupPayload(backup, backup.data) &&
    typeof backup.exportedAt === 'string' && Number.isFinite(Date.parse(backup.exportedAt));
  const io = getBackupHistoryIO(validate);
  return io ? createBackupHistory({ io, storage: localStorage, validate }) : null;
}

export function writeAutomaticBackup(data) {
  return queueBackupOperation(() => performAutomaticBackup(data));
}
async function performAutomaticBackup(data) {
  const backup = buildBackupPayload(data);
  const json = JSON.stringify(backup);

  try {
    let storedJson = null;
    let uri = null;
    const history = getBackupHistory();
    if (history) {
      // Preserve an older latest copy on upgrade before replacing it. Missing
      // or invalid older data cannot become a trusted recovery point.
      const previous = (await history.list({ latestOnly: true })).find(entry => entry.name === 'latest')?.backup;
      if (previous && backupDay(previous.exportedAt) !== backupDay(backup.exportedAt)) {
        await history.record(previous, { prune: false });
      }
    }

    if (isDesktopRuntime()) {
      const result = await getDesktopBridge().writeBackup(json);
      storedJson = result.data;
      uri = result.path;
    } else if (Capacitor.isNativePlatform()) {
      const readResult = await writeVerifiedNativeBackup(AUTO_BACKUP_PATH, json);
      uri = (await Filesystem.getUri({ path: AUTO_BACKUP_PATH, directory: Directory.Documents })).uri;

      storedJson = typeof readResult?.data === 'string'
        ? readResult.data
        : String(readResult?.data || '');
    } else {
      localStorage.setItem(LEGACY_BROWSER_AUTO_BACKUP_KEY, json);
      storedJson = localStorage.getItem(LEGACY_BROWSER_AUTO_BACKUP_KEY);
    }

    const verifiedBackup = JSON.parse(storedJson || 'null');

    if (!validateBackupPayload(verifiedBackup, data)) {
      throw new Error('Automatic backup verification failed');
    }
    if (history) await history.record(verifiedBackup);

    localStorage.setItem(AUTO_BACKUP_STATUS_KEY, JSON.stringify({
      ok: true,
      source: 'automatic',
      verified: true,
      exportedAt: verifiedBackup.exportedAt,
      path: isDesktopRuntime() ? DESKTOP_AUTOMATIC_BACKUP_PATH : AUTO_BACKUP_PATH,
      uri,
      summary: verifiedBackup.summary,
    }));

    return verifiedBackup;
  } catch (error) {
    recordAutomaticBackupFailure(error);
    throw error;
  }
}


const THEME = {
  bg: '#000000',
  card: '#101010',
  border: '#3a1f1f',
  text: '#fff4e6',
  muted: '#fff4e6',

  primary: '#ff8a3d',
  red: '#ff5c45',
  yellow: '#ffd166',
  meet: '#c62828',
  green: '#2ecc71',
  brown: '#a67c52'

};

const SUBTLE_DIVIDER = '2px solid rgba(255, 244, 230, 0.34)';
const HEADER_CONTENT_GAP = 'clamp(9px, 1.2dvh, 12px)';
const BOTTOM_NAV_DIVIDER_OFFSET = NAV_DIVIDER_INSET;
const RESPONSIVE_SCREEN_PADDING = screenContentPadding();
// Compact content keeps the same header position as every other screen.
const COMPACT_SCREEN_PADDING = RESPONSIVE_SCREEN_PADDING;
const COMPACT_CONTENT_ROW_GAP = 'clamp(6px, 0.8dvh, 9px)';

export const FAILED_SET_COLOR = THEME.meet;
const ADJUSTED_SET_COLOR = '#f39c12';
const FAILED_SET_BACKGROUND = 'rgba(198, 40, 40, 0.22)';

export { BOTTOM_NAV_SPACE } from './appChromeLayout';

export const BOTTOM_NAV_ICON_SIZE = 39;
export const SCREEN_OVERFLOW_TOLERANCE_PX = 2;

export function screenContentNeedsScroll(
  {
    contentBottom = 0,
    viewportHeight = 0,
    bottomInset = BOTTOM_NAV_SPACE,
  } = {},
  tolerance = SCREEN_OVERFLOW_TOLERANCE_PX
) {
  const measuredContentBottom = Number(contentBottom);
  const measuredViewportHeight = Number(viewportHeight);
  const measuredBottomInset = Math.max(0, Number(bottomInset) || 0);
  const measuredTolerance = Math.max(0, Number(tolerance) || 0);

  if (!Number.isFinite(measuredContentBottom) || !Number.isFinite(measuredViewportHeight)) {
    return false;
  }

  const visibleContentBottom = Math.max(0, measuredViewportHeight - measuredBottomInset);
  return measuredContentBottom - visibleContentBottom > measuredTolerance;
}

export function scrollRegionNeedsScroll(
  {
    scrollHeight = 0,
    clientHeight = 0,
  } = {},
  tolerance = SCREEN_OVERFLOW_TOLERANCE_PX
) {
  const measuredScrollHeight = Number(scrollHeight);
  const measuredClientHeight = Number(clientHeight);
  const measuredTolerance = Math.max(0, Number(tolerance) || 0);

  if (!Number.isFinite(measuredScrollHeight) || !Number.isFinite(measuredClientHeight)) {
    return false;
  }

  return measuredScrollHeight - measuredClientHeight > measuredTolerance;
}

export function shouldMeasureScreenMutations(mutations = []) {
  return mutations.some(mutation => {
    const element = mutation.target?.nodeType === 1
      ? mutation.target
      : mutation.target?.parentElement;
    const timerTick = element?.closest?.('[data-kelani-timer-tick]');
    if (!timerTick) return true;
    if (mutation.type === 'characterData') return false;
    // A timer digit can be replaced rather than edited. Ignore only text
    // updates; timer insertion, removal and completion still need layout.
    return mutation.type !== 'childList' ||
      [...mutation.addedNodes, ...mutation.removedNodes].some(node => node.nodeType !== 3);
  });
}

function getActiveScreenFlowRoot(viewport) {
  return Array.from(viewport.children).find(child => {
    const style = window.getComputedStyle(child);
    const rect = child.getBoundingClientRect();
    return !child.hasAttribute('data-kelani-app-header') && style.display !== 'none' &&
      style.visibility !== 'hidden' &&
      style.position !== 'fixed' &&
      rect.width > 0 &&
      rect.height > 0;
  }) || null;
}

export function appViewportStyle({
  screen,
  workoutNeedsNavClearance = false,
  compactToFit = false,
  allowContentScroll = true,
} = {}) {
  return {
    paddingTop: APP_HEADER_SPACE,
    '--kelani-header-space': `${APP_HEADER_SPACE}px`,
    paddingBottom: screen === 'current' && !workoutNeedsNavClearance
      ? 0
      : BOTTOM_NAV_SPACE,
    boxSizing: 'border-box',
    background: THEME.bg,
    width: '100%',
    minHeight: '100dvh',
    height: '100dvh',
    color: THEME.text,
    fontSize: adaptiveFontSize('clamp(16px, 4.0712vw, 20px)'),
    overflowX: 'hidden',
    // Every main screen owns a bounded middle scroll region. Letting this
    // outer viewport scroll would allow content to travel behind the fixed
    // header and outside the two divider lines.
    overflowY: 'hidden',
    overscrollBehaviorY: 'none',
    // Workout rows can contain preparation and accessory grids whose
    // intrinsic height is not reflected reliably by the overflow probe.
    // `auto` still has no scroll range when the complete workout fits.
    '--kelani-screen-overflow-y': 'auto',
    ...(compactToFit ? {
      '--kelani-screen-padding': COMPACT_SCREEN_PADDING,
      '--kelani-completed-screen-padding': screenContentPadding('clamp(10px, 3vw, 16px)'),
      '--kelani-content-row-gap': COMPACT_CONTENT_ROW_GAP,
      '--kelani-stats-card-gap': '1px',
      '--kelani-stats-tab-gap': 'clamp(3px, 1vw, 5px)',
    } : {}),
  };
}

export function shouldAllowAppVerticalScroll() {
  return false;
}

export function shouldReserveWorkoutBottomNavSpace({
  screen,
  workout,
  measuredNeedsClearance = false,
} = {}) {
  return Boolean(
    measuredNeedsClearance ||
    screen === 'current'
  );
}

function balancedVerticalScreenStyle(bottomOffset = BOTTOM_NAV_SPACE) {
  return {
    minHeight: bottomOffset
      ? `calc(100dvh - ${bottomOffset}px)`
      : '100dvh',
    display: 'grid',
    alignContent: 'space-between',
    boxSizing: 'border-box',
  };
}

const RESPONSIVE_CONTENT_UI = Object.freeze({
  screenPadding: `var(--kelani-screen-padding, ${RESPONSIVE_SCREEN_PADDING})`,
  headerTitleFontSize: 'clamp(30px, 7vw, 36px)',
  headerSubtitleFontSize: 'clamp(15px, 3.4vw, 17px)',
  bodyFontSize: adaptiveFontSize('clamp(14px, 3.4vw, 17px)'),
  compactFontSize: adaptiveFontSize('clamp(11px, 2.7vw, 14px)'),
});

const RESPONSIVE_SETTINGS_UI = Object.freeze({
  rowGap: 'clamp(8px, 2vw, 12px)',
  rowPadding: 'var(--kelani-settings-row-padding, clamp(3px, 0.55dvh, 6px) 0)',
  labelFontSize: adaptiveFontSize('clamp(16px, 4vw, 20px)'),
  descriptionFontSize: adaptiveFontSize('clamp(13px, 3.2vw, 16px)'),
  valueFontSize: adaptiveFontSize('clamp(15px, 3.7vw, 18px)'),
  buttonFontSize: adaptiveFontSize('clamp(15px, 3.7vw, 18px)'),
  buttonMinHeight: 'var(--kelani-button-height)',
  modalTitleFontSize: 'clamp(20px, 4.8vw, 24px)',
  modalBodyFontSize: 'clamp(15px, 3.6vw, 18px)',
});


function responsiveContentScreenStyle(bottomOffset = BOTTOM_NAV_SPACE) {
  return {
    ...balancedVerticalScreenStyle(bottomOffset),
    width: '100%',
    maxWidth: 500,
    margin: '0 auto',
    padding: RESPONSIVE_CONTENT_UI.screenPadding,
    boxSizing: 'border-box',
    fontFamily: 'sans-serif',
  };
}

export function fixedChromeScreenStyle(baseStyle = {}) {
  return {
    ...baseStyle,
    minHeight: 0,
    height: `calc(100dvh - ${BOTTOM_NAV_SPACE}px - var(--kelani-header-space, 0px))`,
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
  };
}

export function scrollableScreenContentStyle(style = {}) {
  return {
    flex: '1 1 auto',
    minHeight: 0,
    overflowX: 'hidden',
    overflowY: 'var(--kelani-screen-overflow-y, auto)',
    overscrollBehaviorY: 'none',
    ...style,
  };
}

export function meetDayDashboardScreenStyle() {
  return fixedChromeScreenStyle({
    ...responsiveContentScreenStyle(),
    rowGap: HEADER_CONTENT_GAP,
  });
}

export function regularDashboardScreenStyle({ compact = false } = {}) {
  return fixedChromeScreenStyle({
    ...responsiveContentScreenStyle(),
    rowGap: HEADER_CONTENT_GAP,
  });
}

export function regularDashboardContentStyle() {
  return {
    ...scrollableScreenContentStyle(),
    minHeight: 0,
    display: 'grid',
    alignContent: 'space-between',
    rowGap: 'var(--kelani-content-row-gap, clamp(8px, 1.1dvh, 12px))',
  };
}

function liftCircleProgress(block, preparation) {
  return [...preparation, ...(block.warmups || []), ...(block.sets || [])]
    .map(item => item.done || item.skipped || item.failed || item.failedAttempts > 0);
}

function sessionCircleProgress(workout) {
  const blocks = workout.lifts?.length ? workout.lifts : [workout];
  const prep = workout.prepItems?.length ? workout.prepItems : blocks.flatMap(block => block.prepItems || []);
  const circles = [
    ...prep.map(item => item.done || item.skipped),
    ...blocks.flatMap(block => liftCircleProgress(block, [])),
    ...(workout.accessories || []).flatMap(item => (item.done || []).map((done, i) =>
      done || item.skipped?.[i] || item.failed?.[i])),
    ...(workout.cooldownItems || []).map(item => item.done || item.skipped),
  ];
  return circles.length ? { count: circles.filter(Boolean).length, total: circles.length } : null;
}

function WorkoutProgress({ workout, t }) {
  const progress = sessionCircleProgress(workout);
  if (!progress) return null;
  const { count, total } = progress;
  return (
    <div className="workout-progress" role="progressbar" aria-label={t.workout}
      aria-valuemin={0} aria-valuemax={total} aria-valuenow={count}
      aria-valuetext={t.dashboardCircleProgress(count, total)}>
      <span style={{ width: `${100 * count / total}%` }} />
    </div>
  );
}

export function DashboardWorkoutAction({ workout, t, onOpen, preview = false }) {
  if (!workout || workout.completed || workout.type === 'meet') return null;
  const activity = !preview && workout.type !== 'rest' ? sessionCircleProgress(workout) : null;
  const resume = Boolean(activity?.count);
  const progress = resume ? activity : null;
  const label = preview ? t.dashboardBackToCurrent : workout.type === 'rest' ? t.dashboardOpenRest
    : resume ? t.dashboardResumeWorkout : t.dashboardStartWorkout;
  return (
    <button type="button" className="dashboard-workout-action" data-kelani-button-size="contextual"
      aria-description={progress ? t.dashboardCircleProgress(progress.count, progress.total) : undefined}
      onClick={onOpen}>
      {progress ? <span className="dashboard-resume">
        <span>{label}</span>
        <span aria-hidden="true" className="dashboard-resume-count">{progress.count}/{progress.total}</span>
        <span aria-hidden="true" className="dashboard-resume-track">
          <span style={{ width: `${100 * progress.count / progress.total}%` }} />
        </span>
      </span> : label}
      <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24">
        <path transform={preview ? "rotate(180 12 12)" : undefined} d="M9 5l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="2.5"
          strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
  );
}

export function DashboardFocus({ workout, t, weightUnit, benchPressVariant, dateLabel }) {
  if (!workout || workout.type === 'meet' || workout.completed) return null;

  const route = workout.smartIdealRoute;
  const blocks = workout.lifts || [];
  const cues = { heavy: t.dashboardFocusHeavy, medium: t.dashboardFocusMedium, light: t.dashboardFocusLight };
  const roles = Object.keys(cues).filter(role => blocks.some(block => block.intensityRole === role));
  let note;
  if (workout.type === 'rest') {
    if (route?.adjustmentReason === 'too-hard-recovery') note = t.dashboardFocusExtraRest;
    else if (route?.stage === 'post-meet') note = t.smartPostMeetRecoveryAfterMeet;
    else note = t.dashboardFocusRest;
  } else if (route?.stage === 'taper') {
    note = t.dashboardFocusTaper;
  } else if (!roles.length && !(route?.progression && blocks.length)) {
    note = t.dashboardFocusGeneral;
  }
  const workSets = blocks.length ? blocks.flatMap(block => block.sets || []) : workout.sets || [];
  const inProgress = workSets.some(set => !set.done && !set.skipped) &&
    (workSets.some(set => set.done) || blocks.some(block => block.warmups?.some(set => set.done)));

  return (
    <HelpSheet t={t} title={t.dashboardFocusTitle} moreLabel={t.dashboardFocusReadMore}>
      {dateLabel && <div className="focus-date">{dateLabel}</div>}
      {inProgress && workout.type !== 'rest' && <p>{t.dashboardFocusProgress}</p>}
      {note ? <p>{note}</p> : route?.progression ? blocks.map(block => {
        const first = block.sets?.[0];
        const main = block.smartPrescription?.progressionStage != null;
        const cue = main ? t.dashboardFocusMain
          : first?.reps >= 5 ? t.dashboardFocusVolume : t.dashboardFocusTechnique;
        return (
          <section key={block.lift}>
            <h3>
              <span style={{ color: getLiftThemeColor(block.lift) }}>
                {workoutLiftBlockLabel(block, t, benchPressVariant)}
              </span>
              {first?.weight > 0 && first.reps > 0 && !first.weightLimitUnavailable &&
                <span>{first.reps} × {formatWorkoutWeightFromKg(first.weight, weightUnit, t,
                  block.lift, block.benchPressVariant || benchPressVariant)}</span>}
            </h3>
            <p>{cue}</p>
          </section>
        );
      }) : roles.map(role => (
        <section key={role}>
          <h3>{blocks.filter(block => block.intensityRole === role).map(block => (
            <span key={block.lift} style={{ color: getLiftThemeColor(block.lift) }}>
              {workoutLiftBlockLabel(block, t, benchPressVariant)}
            </span>
          ))}</h3>
          <p>{cues[role]}</p>
        </section>
      ))}
    </HelpSheet>
  );
}

function DashboardRecordGain({ label, gain }) {
  return (
    <span className="kelani-dashboard-record">
      <span>{label}</span>{' '}<strong>+{gain}</strong>
    </span>
  );
}

function DashboardMaxMetric({ label, weight, unit, gain, recordLabel }) {
  return (
    <span className="kelani-dashboard-metric">
      <span className="kelani-dashboard-weight-row">
        <span>{label}</span>{' '}
        <strong>{weight ? formatEstimatedWeightFromKg(weight, unit) : '-'}</strong>
      </span>{' '}
      {gain > 0 && <DashboardRecordGain label={recordLabel} gain={formatEstimatedWeightFromKg(gain, unit)} />}
    </span>
  );
}

export function shouldUseExpandedDashboardLayout({ workout, meetState, compact = false } = {}) {
  const liftCount = Array.isArray(workout?.lifts)
    ? workout.lifts.length
    : workout?.lift
      ? 1
      : 0;
  const isSparseSingleLiftDay = workout?.type === 'training' && liftCount === 1 && !compact;

  return Boolean(
    workout &&
    !meetState?.isMeetDay &&
    (workout.type === 'rest' || meetState?.hideRouteToMeet || isSparseSingleLiftDay)
  );
}

export function countDashboardRecentPrLines(recentPrEvents = {}) {
  const liftEvents = Object.values(recentPrEvents?.lifts || {});
  const metricEvents = [...liftEvents, recentPrEvents?.total || {}];
  const liftAndTotalLines = metricEvents.reduce((count, event) => (
    count +
    (Number(event?.oneRMGain) > 0 ? 1 : 0) +
    (Number(event?.e1RMGain) > 0 ? 1 : 0)
  ), 0);
  const ratioLines =
    (Number(recentPrEvents?.ratios?.strengthMaxGain) > 0 ? 1 : 0) +
    (Number(recentPrEvents?.ratios?.eStrengthMaxGain) > 0 ? 1 : 0);

  return liftAndTotalLines + ratioLines;
}

export function shouldUseCompactDashboardLayout({ workout, meetState, recentPrEvents } = {}) {
  return Boolean(
    workout &&
    workout.type !== 'rest' &&
    !meetState?.isMeetDay &&
    // Three lifts add six prescription lines before the strength/body metrics.
    // Reduce spacing for these dense days as well as PR-rich dashboards.
    ((workout.lifts || []).length >= 3 || countDashboardRecentPrLines(recentPrEvents) >= 6)
  );
}

export function programScreenStyle() {
  // Reset the old viewport-sized minimum as well as the height. Otherwise the
  // inherited minimum pushes the last rows beneath the fixed navigation.
  return fixedChromeScreenStyle({
    '--program-divider': SUBTLE_DIVIDER,
    '--program-gutter': SCREEN_HORIZONTAL_INSET,
    '--program-inset': SCREEN_VERTICAL_INSET,
    ...responsiveContentScreenStyle(),
  });
}

export function programHeaderStyle() {
  return {
    position: 'relative',
    flex: '0 0 auto',
    zIndex: 1,
    background: THEME.bg,
    paddingBottom: 0,
  };
}

export function meetDayDashboardContentStyle() {
  return {
    minHeight: 0,
    display: 'grid',
    // Title and date share one row. Spare height belongs to the lift collection.
    gridTemplateRows: 'auto auto auto minmax(min-content, 1fr) auto',
    alignContent: 'stretch',
    rowGap: 'clamp(4px, 0.8dvh, 8px)',
    padding: 'clamp(2px, 0.4dvh, 4px) 4px clamp(4px, 0.8dvh, 8px)',
  };
}

function workoutDateColor(workout) {
  if (workout.type === 'meet') return THEME.meet;
  if (workout.type === 'rest') return THEME.primary;
  return getLiftThemeColor(workout.lift);
}

function WorkoutDateBadge({ color, children, testId, compact = false }) {
  return <span data-testid={testId} style={{
    fontSize: compact ? RESPONSIVE_CONTENT_UI.compactFontSize : 'clamp(1.0625rem, 4.6vw, 1.25rem)',
    fontWeight: compact ? 700 : 800,
    lineHeight: 1.3,
    background: color,
    color: '#000000',
    padding: compact ? '1px 6px' : '4px 12px',
    borderRadius: compact ? 3 : 5,
    marginTop: compact ? 3 : 0,
    display: 'inline-block',
    boxSizing: 'border-box',
    maxWidth: '100%',
    overflowWrap: 'anywhere',
    textTransform: 'uppercase',
  }}>{children}</span>;
}

export function MeetDayDashboardPlan({
  greeting,
  meetPlan,
  meetTotals,
  t,
  weightUnit = WEIGHT_UNITS.KG,
  onOpenWorkout,
  scheduleDateLabel = '',
  relativeDate = false,
}) {
  return (
    <div
      data-testid="screen-scroll-content"
      role="button"
      tabIndex={0}
      aria-label={t.openWorkout || t.workout}
      onClick={onOpenWorkout}
      onKeyDown={event => {
        if (event.key === 'Enter' || event.key === ' ') onOpenWorkout?.();
      }}
      style={{
        ...scrollableScreenContentStyle(),
        ...meetDayDashboardContentStyle(),
        cursor: 'pointer',
      }}
    >
      <div style={{ textAlign: 'center' }}>
        <HiddenScreenTitle title={t.dashboard} />
        {greeting}
        {scheduleDateLabel && (
          <div
            data-testid="dashboard-workout-schedule-date"
            style={{
              color: THEME.muted,
              fontSize: adaptiveFontSize('clamp(13px, 3.2vw, 16px)'),
              fontWeight: 800,
              lineHeight: 1.3,
              textAlign: 'center',
              marginBottom: 4,
            }}
          >
            {relativeDate ? <WorkoutDateBadge color={THEME.meet}>{scheduleDateLabel}</WorkoutDateBadge> : scheduleDateLabel}
          </div>
        )}
        <h3 style={{
          color: THEME.meet,
          fontSize: adaptiveFontSize('clamp(24px, 6vw, 30px)'),
          fontWeight: 900,
          lineHeight: 1.2,
          margin: 0,
        }}>
          {t.sbdMeetDay || t.meetDay}
        </h3>
      </div>
      <MeetPlanContent
        meetPlan={meetPlan}
        meetTotals={meetTotals}
        t={t}
        weightUnit={weightUnit}
        dashboardLayout
      />
    </div>
  );
}

export function activeWorkoutScreenStyle() {
  return fixedChromeScreenStyle(responsiveContentScreenStyle());
}

export function meetWorkoutScreenStyle() {
  return fixedChromeScreenStyle({
    ...responsiveContentScreenStyle(),
    // A meet contains three full lift blocks plus the completion action.
    // The lift collection may absorb genuinely free viewport height, while
    // its intrinsic height still makes smaller screens scroll naturally.
  });
}

export function meetWorkoutLiftCollectionStyle() {
  return {
    flex: '1 0 auto',
    display: 'grid',
    alignContent: 'space-evenly',
  };
}

export function meetWorkoutLiftBlockStyle() {
  return {
    background: 'transparent',
    border: 'none',
    borderRadius: 8,
    overflow: 'visible',
    marginBottom: 4,
  };
}

export function activeWorkoutLiftBlockStyle() {
  return {
    background: 'transparent',
    border: 'none',
    borderRadius: 8,
    overflow: 'hidden',
    marginBottom: 4,
  };
}

export function restWorkoutScreenStyle() {
  return fixedChromeScreenStyle({
    ...responsiveContentScreenStyle(),
  });
}

export function restWorkoutContentStyle() {
  return {
    minHeight: 0,
    display: 'grid',
    alignContent: 'center',
  };
}

function RestDayScreen({ title, badge, message, activation, completed, children }) {
  return <div style={restWorkoutScreenStyle()}>
    <div data-testid="screen-scroll-content" style={scrollableScreenContentStyle({
      display: 'grid', gridTemplateRows: 'auto minmax(min-content, 1fr) auto', alignContent: 'stretch',
    })}>
      <div data-testid={completed ? 'completed-screen-header' : 'workout-header-secondary'} style={{ textAlign: 'center' }}>
        <ScreenTitle fontSize="clamp(26px, 7vw, 34px)" title={title} />
        {badge && <WorkoutDateBadge testId={completed ? 'rest-completed-date' : 'rest-workout-schedule-badge'}
          color={THEME.primary}>{badge}</WorkoutDateBadge>}
      </div>
      <div style={restWorkoutContentStyle()}>
        {activation}
        <div className="rest-day-content">
          <img src={restDayImage} alt="" width="760" height="380" />
          {message && <p>{message}</p>}
        </div>
      </div>
      <div className="workout-actions" data-testid={completed ? 'rest-completed-actions' : 'rest-workout-actions'} style={{
        display: 'flex', justifyContent: 'center', flexShrink: 0, width: '100%',
        margin: '14px auto 0', padding: '8px 0', minHeight: 'calc(var(--kelani-button-height) + 16px)',
      }}>{children}</div>
    </div>
  </div>;
}

function CompletedRestDay({ workout, cycle, history = [], language, t, correction, saveFailed }) {
  const row = history.find(item => getEntryCycle(item) === cycle && getEntryWorkoutNumber(item) === workout.number);
  const date = parseWorkoutDateKey(row?.completedAt || row?.workoutSnapshot?.completedAt || workout.completedAt ||
    row?.timestamp || row?.date || row?.completedDate || workout.completedDate || workout.date);
  const slot = cycle + ':' + workout.number;
  return <RestDayScreen completed title={t.restDayCompleted} message={!saveFailed && t.restDayCompletedSaved}
    badge={date && <time dateTime={date}>{completionDateLabel(date, language)}</time>}>
    {correction && !saveFailed && <div className="workout-completion-slot">
      <WorkoutCorrectionSheet key={slot} rest {...correction} {...{ slot, history, language, t }} />
    </div>}
  </RestDayScreen>;
}

export function CompletedScreenHeader({ title, message, greeting }) {
  return (
    <div
      data-testid="completed-screen-header"
      style={fixedScreenHeaderStyle()}
    >
      <div style={{ fontSize: responsiveFontSize(40), marginBottom: 6, textAlign: 'center' }}>🎉</div>

      <h2 style={{ margin: '0 0 6px', color: THEME.brown, textAlign: 'center' }}>
        {title}
      </h2>

      <p style={{
        color: THEME.muted,
        lineHeight: 1.3,
        margin: '0 0 8px',
        padding: '0 2px',
        textAlign: 'center',
      }}>
        {greeting && <strong style={{ display: 'block', overflowWrap: 'anywhere' }}>{greeting}</strong>}
        {message}
      </p>

    </div>
  );
}

export function completedWorkoutScreenStyle() {
  return fixedChromeScreenStyle({
    width: '100%',
    maxWidth: 500,
    margin: '0 auto',
    padding: `var(--kelani-completed-screen-padding, ${screenContentPadding('clamp(10px, 3vw, 16px)')})`,
    boxSizing: 'border-box',
    background: THEME.bg,
    color: THEME.text,
    fontFamily: 'sans-serif',
    fontSize: responsiveFontSize(16),
    overflowX: 'hidden',
  });
}

export function meetCompletedAchievedWeightStyle() {
  return {
    color: '#ffffff',
    fontSize: 'clamp(18px, 2.8dvh, 22px)',
    fontWeight: 900,
    lineHeight: 1.1,
    whiteSpace: 'nowrap',
  };
}

export function isCompletedSuccessfulThirdAttempt(set) {
  return Boolean(
    set?.done &&
    !set?.failed &&
    !set?.skipped &&
    set?.labelKey === 'thirdAttempt'
  );
}

export function shouldShowCompletedWorkoutMetadata(workout, isMeet = false) {
  return !isMeet && (workout?.lifts || []).length > 0;
}


export function workoutCompletionButtonStyle({ enabled = true, active = false } = {}) {
  const isActive = enabled && active;

  return {
    display: 'block',
    width: 'auto',
    maxWidth: 'calc(100% - 24px)',
    flexShrink: 0,
    minHeight: 'var(--kelani-button-height)',
    padding: '10px 28px',
    fontSize: RESPONSIVE_WORKOUT_UI.textFontSize,
    fontWeight: 700,
    ...(isActive ? actionButtonColors('primary') : {}),
    borderRadius: 'var(--kelani-button-radius)',
    cursor: enabled ? 'pointer' : 'not-allowed',
    margin: '14px auto 0',
    opacity: 1,
    boxShadow: isActive ? '0 0 0 3px rgba(255, 138, 61, 0.30)' : undefined,
    animation: isActive
      ? 'kelaniActiveWorkoutCompletionPulse 1.05s ease-in-out infinite'
      : 'none',
    transformOrigin: 'center',
  };
}

export function shouldFocusWorkoutCompletion({
  isReadOnly = false,
  restDay = false,
  prepDone = true,
  warmupsDone = true,
  mainSetsDone = false,
  accessoriesDone = true,
  cooldownDone = true,
} = {}) {
  if (isReadOnly) return false;
  if (restDay) return true;

  return Boolean(
    prepDone &&
    warmupsDone &&
    mainSetsDone &&
    accessoriesDone &&
    cooldownDone
  );
}

export function WorkoutCompletionButton({
  active = false,
  enabled = true,
  disabled = false,
  style = null,
  children,
  ...buttonProps
}) {
  const hasDynamicFocus = active && enabled && !disabled;
  const buttonRef = useActiveWorkoutAutoScroll(hasDynamicFocus);

  return (
    <>
      {hasDynamicFocus && (
        <style>{`
          @keyframes kelaniActiveWorkoutCompletionPulse {
            0% {
              transform: scale(1);
            }
            50% {
              transform: scale(1.035);
            }
            100% {
              transform: scale(1);
            }
          }
        `}</style>
      )}

      <button
        {...buttonProps}
        ref={buttonRef}
        type="button"
        disabled={disabled}
        data-dynamic-focus={hasDynamicFocus ? 'true' : 'false'}
        data-workout-completion-action="true"
        style={{
          ...workoutCompletionButtonStyle({
            enabled: enabled && !disabled,
            active: hasDynamicFocus,
          }),
          ...(style || {}),
        }}
      >
        {children}
      </button>
    </>
  );
}

export function workoutCompletionButtonMargin() {
  return '24px auto 0';
}

// // const APP_TOP_BAR_HEIGHT = 50; // unused // unused after local black statusbar patch


const WORKOUT_WORK_ROW_PADDING_X = 12;
const WORKOUT_CIRCLE_ITEM_GRID_TEMPLATE = `repeat(${WORKOUT_GRID_COLUMNS}, minmax(0, 1fr))`;
const WORKOUT_CIRCLE_SIZE = 'clamp(44px, 10.5vw, 52px)';

export function preparationGridStyle(rowGap = 6) {
  return {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'flex-end',
    justifyContent: 'center',
    columnGap: 8,
    rowGap: rowGap + 6,
    padding: `0 ${RESPONSIVE_WORKOUT_UI.rowPaddingX}`,
  };
}

export function workoutActionGridStyle(columnCount = 3, compactGrid = false) {
  const isSingleAction = columnCount === 1;

  return {
    display: 'grid',
    gridTemplateColumns: isSingleAction ? 'auto' : `repeat(${columnCount}, minmax(0, 1fr))`,
    alignItems: 'center',
    justifyItems: 'center',
    justifyContent: isSingleAction ? 'center' : 'space-evenly',
    columnGap: 0,
    width: isSingleAction ? 'fit-content' : '100%',
    maxWidth: '100%',
    margin: compactGrid ? '0 auto 12px' : '8px auto 0',
    ...(compactGrid && { gridColumn: '1 / -1', order: 1 }),
  };
}

function WorkoutActionIcon({ type }) {
  const commonProps = {
    width: 'clamp(26px, 6.8vw, 32px)',
    height: 'clamp(26px, 6.8vw, 32px)',
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2.25,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': true,
  };

  if (type === 'edit') {
    return (
      <svg {...commonProps}>
        <path d="M4 20h4l11-11a2.8 2.8 0 0 0-4-4L4 16v4Z" />
        <path d="m13.5 6.5 4 4" />
      </svg>
    );
  }

  if (type === 'restore') {
    return (
      <svg {...commonProps}>
        <path d="M4 7v5h5" />
        <path d="M5.6 16.5a8 8 0 1 0 .2-9.2L4 9" />
      </svg>
    );
  }

  return (
    <svg {...commonProps}>
      <path d="m6.5 6.5 11 11" />
      <path d="m17.5 6.5-11 11" />
    </svg>
  );
}

const RESPONSIVE_WORKOUT_UI = Object.freeze({
  circleSize: WORKOUT_CIRCLE_SIZE,
  circleFontSize: 'clamp(18px, 4.4vw, 22px)',
  sectionTitleFontSize: 'clamp(18px, 4.2vw, 21px)',
  textFontSize: 'clamp(15px, 3.5vw, 18px)',
  compactTextFontSize: 'clamp(13px, 3vw, 16px)',
  smallTextFontSize: 'clamp(12px, 2.8vw, 14px)',
  smartHeaderFontSize: 'clamp(17px, 4.2vw, 21px)',
  liftHeaderFontSize: 'clamp(23px, 5.5vw, 28px)',
  infoIconSize: 'clamp(18px, 4.5vw, 22px)',
  infoIconFontSize: 'clamp(10px, 2.5vw, 12px)',
  circleGap: 'clamp(8px, 2vw, 10px)',
  circleColumnGap: 'clamp(4px, 1vw, 8px)',
  labelCircleGap: 'clamp(6px, 0.8dvh, 9px)',
  rowPaddingX: 'clamp(4px, 1vw, 8px)',
  sectionGap: 4,
});












export function toggleRestPause(timer, now = Date.now()) {
  if (!timer) return timer;
  const { pausedMs, endTime, ...base } = timer;
  if (pausedMs > 0) return { ...base, endTime: now + pausedMs };
  return endTime > now ? { ...base, pausedMs: endTime - now } : timer;
}

export function adjustRestTimer(timer, delta, now = Date.now()) {
  if (timer?.pausedMs != null) {
    const pausedMs = timer.pausedMs + delta * 1000;
    return [10, -10].includes(delta) && pausedMs > 0
      ? { ...timer, seconds: timer.seconds + delta, pausedMs } : timer;
  }
  if (!timer || ![10, -10].includes(delta) || timer.endTime <= now) return timer;
  const endTime = timer.endTime + delta * 1000;
  const seconds = timer.seconds + delta;
  if (endTime <= now || seconds <= 0) return timer;
  return { ...timer, endTime, seconds };
}

const restRing = { cx: 27, cy: 27, r: 24, strokeWidth: 5 };

export function RestTimer({ pinned = false, seconds, endTime, pausedMs, onPause, onAdjust, onSkip, t, hint }) {
  const paused = pausedMs != null;
  const [ticking, setRemaining] = useState(() => Math.max(0, Math.ceil(((endTime || Date.now() + seconds * 1000) - Date.now()) / 1000)));
  const intervalRef = useRef(null);
  const timeoutRef = useRef(null);
  useEffect(() => {
    if (pausedMs != null) return;
    const clearTick = () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };

    const clearFinishTimeout = () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
      }
    };

    const finishTimer = () => {
      clearTick();
      setRemaining(0);
    };

    const updateRemaining = () => {
      const nextRemaining = Math.max(0, Math.ceil((endTime - Date.now()) / 1000));
      setRemaining(nextRemaining);

      if (nextRemaining <= 0) {
        finishTimer();
      }
    };

    const startVisibleTick = () => {
      clearTick();

      updateRemaining();

      if (!document.hidden && Date.now() < endTime) {
        intervalRef.current = setInterval(updateRemaining, 1000);
      }
    };

    setRemaining(seconds);

    clearFinishTimeout();
    timeoutRef.current = setTimeout(
      finishTimer,
      Math.max(Number(endTime) - Date.now(), 0)
    );


    startVisibleTick();
    document.addEventListener('visibilitychange', startVisibleTick);

    return () => {
      clearTick();
      clearFinishTimeout();
      document.removeEventListener('visibilitychange', startVisibleTick);
    };
  }, [
    seconds,
    endTime,
    pausedMs,
  ]);

  const remaining = paused ? Math.ceil(pausedMs / 1000) : ticking;
  const mins = Math.floor(remaining / 60);
  const secs = remaining % 60;
  const pct = remaining / seconds;
  const isDone = remaining <= 0;

  if (isDone && pinned) return null;

  if (isDone) {
    return (
      <div style={{
        background: 'transparent',
        padding: '16px',
        textAlign: 'center',
        color: THEME.primary,
        fontSize: 20,
        fontWeight: 800
      }}>
        {t.readyNextSet}
      </div>
    );
  }

  function adjustment(delta, label) {
    return (
      <button type="button" className="rest-adjust" data-kelani-button-size="contextual"
        aria-label={label} disabled={remaining + delta <= 0}
        onClick={() => onAdjust(delta)}>
        {pinned ? <>
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18" fill="none"
            stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
            <path d={delta < 0 ? 'M3 9h12' : 'M3 9h12M9 3v12'} />
          </svg>
          <span>10<small> s</small></span>
        </> : (delta < 0 ? '−10 s' : '+10 s')}
      </button>
    );
  }

  return (
    <>
    <div className="rest-countdown">
      {adjustment(-10, t.shortenRest)}
      <button type="button" className="rest-toggle" data-kelani-button-size="contextual"
        disabled={!onPause} onClick={onPause} data-paused={paused}
        aria-label={paused ? t.resumeRest : t.pauseRest}>
      <svg aria-hidden="true" width="54" height="54" viewBox="0 0 54 54">
        <circle {...restRing} fill="none" stroke={THEME.border} />
        <circle transform="rotate(-90 27 27)"
          {...restRing}
          fill="none"
          stroke={THEME.primary}
          strokeDasharray={`${2 * Math.PI * 24} ${2 * Math.PI * 24}`}
          strokeDashoffset={(2 * Math.PI * 24) * (1 - pct)}
          style={{ transition: 'stroke-dashoffset 1s linear' }}
        />
        <path fill="#ffad68" d={paused
          ? 'M21 16.5Q21 15 22.5 16L38 26Q39.5 27 38 28L22.5 38Q21 39 21 37.5Z'
          : 'M18 17h6v20h-6zM30 17h6v20h-6z'} />
      </svg>

        <span data-kelani-timer-tick="true" style={{
          fontWeight: 700,
          color: '#ffffff',
          whiteSpace: 'nowrap',
          fontVariantNumeric: 'tabular-nums',
          fontFamily: 'monospace'
        }}>
          {mins}:{String(secs).padStart(2, '0')}
        </span>
      </button>
      {onSkip && <button type="button" className="rest-skip" data-kelani-button-size="contextual"
        aria-label={t.skipRest} title={t.skipRest} onClick={onSkip}>
        <svg aria-hidden="true" width="54" height="54" viewBox="0 0 54 54" fill="currentColor">
          <circle {...restRing} fill="#271312" stroke="#e13b36" />
          <g transform="translate(13 13) scale(1.166667)">
            <path d="M5 5.5a1 1 0 0 1 1.55-.83l9 6.5a1 1 0 0 1 0 1.66l-9 6.5A1 1 0 0 1 5 18.5Z"/>
            <rect x="17" y="4.5" width="2.5" height="15" rx="1.25"/>
          </g>
        </svg>
      </button>}
      {adjustment(10, t.extendRest)}
    </div>
    {hint}
    </>
  );
}

function formatPrepPrescription(item, t) {
  return item.perSide ? `${item.prescription} / ${t.side}` : item.prescription;
}

function WorkoutValueAdjustment({ label, increase = false }) {
  if (!label) return null;
  return <span role="img" aria-label={label} style={{ marginInlineStart: 2, fontSize: '1.2em', fontWeight: 900, lineHeight: 0.8 }}>
    {increase ? '↑' : '↓'}
  </span>;
}

function WorkoutCircle({
  done = false,
  active = false,
  skipped = false,
  disabled = false,
  onClick,
  label,
  accentColor = THEME.primary,
  reps = null,
  displayValue = null,
  description,
  repsAdjustment = null,
}) {
  const isActiveOpen = active && !done && !skipped;
  const isOpen = !done && !skipped;
  const numericReps = Number(reps);
  const hasReps = Number.isFinite(numericReps) && numericReps > 0;
  const circleValue = displayValue ?? (hasReps ? numericReps : null);

  const borderColor = skipped ? FAILED_SET_COLOR : accentColor;
  const background = skipped
    ? FAILED_SET_COLOR
    : done
      ? accentColor
      : `${accentColor}14`;
  const color = isOpen ? (accentColor === ADJUSTED_SET_COLOR ? accentColor : '#fff') : '#000';

  return (
    <>
      {isActiveOpen && (
        <style>{`
          @keyframes kelaniActiveWorkoutCirclePulse {
            0% {
              transform: scale(1);
            }
            50% {
              transform: scale(1.12);
            }
            100% {
              transform: scale(1);
            }
          }
        `}</style>
      )}

      <button
        type="button"
        aria-description={description}
        aria-label={repsAdjustment ? `${label}. ${repsAdjustment.label}: ${circleValue}` : label}
        data-kelani-button-size="contextual"
        title={label}
        onClick={event => {
          event.stopPropagation();
          if (!disabled && onClick) onClick(event);
        }}
        disabled={disabled}
        style={{
          position: 'relative',
          width: RESPONSIVE_WORKOUT_UI.circleSize,
          height: RESPONSIVE_WORKOUT_UI.circleSize,
          minWidth: RESPONSIVE_WORKOUT_UI.circleSize,
          flex: `0 0 ${RESPONSIVE_WORKOUT_UI.circleSize}`,
          borderRadius: '50%',
          border: `${isActiveOpen ? 4 : 3}px solid ${borderColor}`,
          background,
          color,
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: disabled ? 'not-allowed' : 'pointer',
          fontWeight: 900,
          fontSize: RESPONSIVE_WORKOUT_UI.circleFontSize,
          lineHeight: 1,
          padding: 0,
          opacity: 1,
          boxShadow: isActiveOpen
            ? '0 0 0 4px rgba(255, 138, 61, 0.30)'
            : isOpen
              ? '0 0 0 1px rgba(255, 138, 61, 0.08)'
              : 'none',
          animation: isActiveOpen ? 'kelaniActiveWorkoutCirclePulse 1.05s ease-in-out infinite' : 'none',
        }}
      >
        {circleValue != null ? (
          <>
            <span data-testid="workout-circle-reps" style={repsAdjustment ? {
              fontSize: circleValue >= 100 ? '0.72em' : undefined,
              whiteSpace: 'nowrap',
            } : undefined}>
              {circleValue}
              <WorkoutValueAdjustment label={repsAdjustment?.label} increase={repsAdjustment?.increase} />
            </span>
            {(done || skipped) && (
              <span
                data-testid="workout-circle-status"
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  top: -5,
                  right: -5,
                  width: 16,
                  height: 16,
                  borderRadius: '50%',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxSizing: 'border-box',
                  border: `3px solid ${borderColor}`,
                  background: THEME.bg,
                  color: borderColor,
                  fontSize: 10,
                  fontWeight: 900,
                  lineHeight: 1,
                  pointerEvents: 'none',
                }}
              >
                {skipped ? '✕' : '✓'}
              </span>
            )}
          </>
        ) : (
          skipped ? '✕' : done ? '✓' : ''
        )}
      </button>
    </>
  );
}


function WorkoutWeightPercentLabel({
  weightText,
  percentText = null,
  showPlateCalculatorIcon = false,
  phaseTag = null,
  adjustment = null,
}) {
  return (
    <span
      style={{
        display: 'inline-flex',
        position: 'relative',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        lineHeight: 'var(--workout-weight-label-line-height, 1.08)',
        whiteSpace: 'nowrap',
      }}
    >
      {phaseTag ? (
        <span
          data-testid="workout-phase-tag"
          style={{
            position: 'absolute',
            bottom: '100%',
            left: '50%',
            transform: 'translateX(-50%)',
            color: 'inherit',
            fontSize: '0.66em',
            fontWeight: 800,
            lineHeight: 1,
            letterSpacing: '0.02em',
          }}
        >
          {phaseTag}
        </span>
      ) : null}
      <span className="workout-load" data-long={weightText?.length >= 8 || undefined}>
        {weightText}
        <WorkoutValueAdjustment {...adjustment} />
      </span>
      {(percentText || showPlateCalculatorIcon) ? (
        <span
          style={{
            marginTop: 'var(--workout-weight-percent-margin-top, 2px)',
            fontSize: '0.82em',
            fontWeight: 700,
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 2,
          }}
        >
          {percentText ? `${percentText}%` : null}
          {showPlateCalculatorIcon ? (
            <span
              data-testid="workout-weight-plate-icon"
              aria-hidden="true"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: 15,
                height: 15,
                boxSizing: 'border-box',
                borderRadius: '50%',
                background: '#ffffff20',
                flex: '0 0 15px',
              }}
            >
              <PlateIcon size={11} />
            </span>
          ) : null}
        </span>
      ) : null}
    </span>
  );
}

export function getWorkoutSetPhaseTag(set, t) {
  if (set?.extraWorkSet) return t.extraSetShort;
  if (isTopSetLabel(set?.labelKey)) return t.topSetShort;
  if (set?.labelKey === 'backoff') return t.backoffShort;
  if (set?.labelKey === 'opener') return t.openerShort;
  if (set?.labelKey === 'secondAttempt') return t.secondAttemptShort;
  if (set?.labelKey === 'thirdAttempt') return t.thirdAttemptShort;
  return t.workSetsShort;
}

function WorkoutWeightCalculatorTrigger({
  children,
  onShowPlateCalculator,
  weightKg,
  adjustmentNote,
  onToggleWeightLimit,
  weightLimitDisabled = false,
  label,
}) {
  if (!onShowPlateCalculator) return children;

  return (
    <button
      type="button"
      data-testid="workout-weight-calculator-trigger"
      data-kelani-button-size="contextual"
      title={label}
      aria-label={label}
      onClick={event => {
        event.stopPropagation();
        if (onToggleWeightLimit) onShowPlateCalculator(weightKg, adjustmentNote, onToggleWeightLimit, weightLimitDisabled);
        else if (adjustmentNote) onShowPlateCalculator(weightKg, adjustmentNote);
        else onShowPlateCalculator(weightKg);
      }}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: '100%',
        minWidth: 0,
        minHeight: 28,
        boxSizing: 'border-box',
        border: 'none',
        background: 'transparent',
        color: 'inherit',
        font: 'inherit',
        lineHeight: 'inherit',
        padding: 0,
        margin: 0,
        cursor: 'pointer',
      }}
    >
      {children}
    </button>
  );
}

export function scrollActiveWorkoutTarget(target) {
  const region = target?.closest?.('[data-testid="screen-scroll-content"]');
  const targetRect = target?.getBoundingClientRect?.();
  const regionRect = region?.getBoundingClientRect?.();

  if (!targetRect?.height || !regionRect?.height || typeof region?.scrollTo !== 'function') {
    target?.scrollIntoView?.({ behavior: 'smooth', block: 'center', inline: 'nearest' });
    return;
  }

  let focusRect = targetRect;
  const lift = target.closest('[data-workout-focus-section]');
  const liftRect = lift?.getBoundingClientRect();
  const availableHeight = region.clientHeight || regionRect.height;
  const margin = 8;

  if (liftRect?.height && liftRect.height <= availableHeight - 2 * margin) {
    focusRect = liftRect;
  }
  if (lift?.dataset.workoutFocusEnd === 'true') {
    const completion = region.querySelector('[data-workout-completion-action]');
    const completionRect = completion?.getBoundingClientRect();
    const bottom = Math.max(liftRect?.bottom || targetRect.bottom, completionRect?.bottom || 0);
    // Include the completion action with the last lift on ordinary days too.
    // If the full lift is too tall, include its active tail when that fits.
    if (bottom - focusRect.top <= availableHeight - 2 * margin) {
      focusRect = { top: focusRect.top, height: bottom - focusRect.top };
    }
  }

  // Scroll only the bounded workout region, never the fixed header or page.
  const top = region.scrollTop + focusRect.top - regionRect.top +
    (focusRect.height - availableHeight) / 2;
  const maxTop = Math.max(0, region.scrollHeight - availableHeight);
  // Avoid animated repositioning of tap targets in the iOS workout WebView.
  const behavior = Capacitor.getPlatform() === 'ios' ? 'instant' : 'smooth';
  region.scrollTo({ top: Math.min(maxTop, Math.max(0, top)), behavior });
}

function useActiveWorkoutAutoScroll(isActive) {
  const targetRef = useRef(null);

  useEffect(() => {
    if (!isActive || !targetRef.current) return undefined;

    const target = targetRef.current;
    const region = target.closest?.('[data-testid="screen-scroll-content"]');
    // Wait for the new active-set controls and rest timer to receive layout
    // before measuring their position in the Android WebView or browser.
    if (region?.getBoundingClientRect().height && typeof window.requestAnimationFrame === 'function') {
      let frame;
      const schedule = () => {
        window.cancelAnimationFrame(frame);
        frame = window.requestAnimationFrame(() => scrollActiveWorkoutTarget(target));
      };
      schedule();
      // Timer/action insertion and adaptive text layout may settle after the
      // first frame. Follow actual size changes, without polling every tick.
      const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(schedule) : null;
      observer?.observe(region);
      observer?.observe(target.closest('[data-workout-focus-section]') || target);
      return () => { window.cancelAnimationFrame(frame); observer?.disconnect(); };
    }

    scrollActiveWorkoutTarget(target);
    return undefined;
  }, [isActive]);

  return targetRef;
}

function formatWarmupPercentDisplay(warmupWeight, referenceSets = [], trainingMax) {
  if (Number.isFinite(trainingMax) && trainingMax > 0) {
    return formatSetPercentDisplay(warmupWeight / trainingMax);
  }
  // Older workouts may only carry a reference load and its percentage.
  const referenceSet = (referenceSets || [])
    .filter(set =>
      Number.isFinite(Number(set?.weight)) &&
      Number(set.weight) > 0 &&
      Number.isFinite(Number(set?.pct)) &&
      Number(set.pct) > 0
    )
    .sort((a, b) =>
      (Number(b.pct) - Number(a.pct)) ||
      (Number(b.weight) - Number(a.weight))
    )[0];

  if (!referenceSet) return null;

  const estimatedMax = Number(referenceSet.weight) / Number(referenceSet.pct);
  return formatSetPercentDisplay(warmupWeight / estimatedMax);
}


function WorkoutCircleItem({
  label,
  labelColor = '#fff',
  children,
  footer = null,
  testId,
  fullWidth = false,
  gridSpan = null,
  autoScrollActive = false,
  gridPosition = null,
}) {
  const containerRef = useActiveWorkoutAutoScroll(autoScrollActive);

  return (
    <div
      ref={containerRef}
      data-testid={testId}
      data-workout-circle-item="true"
      style={{
        display: 'grid',
        gridTemplateRows: 'auto auto auto',
        justifyItems: 'center',
        alignContent: 'start',
        rowGap: 'var(--workout-circle-item-row-gap, clamp(6px, 0.8dvh, 9px))',
        minWidth: 0,
        gridColumn: fullWidth
          ? '1 / -1'
          : gridSpan
            ? `span ${gridSpan}`
            : undefined,
        ...gridPosition,
      }}
    >
      <div style={{
        width: '100%',
        minWidth: 0,
        color: labelColor,
        fontSize: RESPONSIVE_WORKOUT_UI.textFontSize,
        fontWeight: 800,
        lineHeight: 1.15,
        textAlign: 'center',
      }}>
        {label}
      </div>

      {children}
      {footer}
    </div>
  );
}

export function compactPrepLabelStyle() {
  return {
    fontSize: 'clamp(12px, 3vw, 14px)',
    lineHeight: 1.2,
    overflowWrap: 'normal',
    wordBreak: 'normal',
    hyphens: 'none',
    textWrap: 'balance',
  };
}

function ExerciseInfo({ name, t, showName = false, detail }) {
  const displayName = t[name];
  const [open, setOpen] = useState(false);
  const help = t[`${name}Guide`];
  if (!help) return showName ? <>{displayName}{detail && <span className="prep-detail">{detail}</span>}</> : null;
  const lastWord = showName ? displayName.lastIndexOf(' ') + 1 : 0;
  return <>
    <button type="button" data-kelani-button-size="contextual" className="exercise-info" aria-label={`${t[name]} · ${t.exerciseInfo}`} onClick={() => setOpen(true)}
      style={{ background: 'transparent', border: 0, padding: 4, minWidth: 36, minHeight: 36, color: THEME.primary }}>
      {showName ? <>
        {displayName.slice(0, lastWord)}<span className="prep-word">
          <span>{displayName.slice(lastWord)}</span>
          <TapInfoIcon size={13} color="var(--lift-accent)" />
        </span>
        {detail && <span className="prep-detail">{detail}</span>}
      </> : <TapInfoIcon size={16} />}
    </button>
    {open && <SettingsModal closeLabel={t.close} title={t[name]} onClose={() => setOpen(false)} nested zIndex={700}>
      <p>{help}</p>
    </SettingsModal>}
  </>;
}

export function ExerciseCircle({ seconds, rounds = 1, perSide, t, ...circle }) {
  const [end, setEnd] = useState(null);
  const [round, setRound] = useState(1);
  const [remaining, setRemaining] = useState(0);
  const count = rounds * (perSide ? 2 : 1);
  useEffect(() => {
    if (!end) return undefined;
    const tick = () => {
      const left = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      setRemaining(left);
      if (!left) clearInterval(interval);
    };
    const interval = setInterval(tick, 250);
    tick();
    return () => clearInterval(interval);
  }, [end]);
  if (!seconds || circle.done || circle.skipped || circle.disabled) return <WorkoutCircle {...circle} />;
  function start(next) {
    setRound(next);
    setRemaining(seconds);
    setEnd(Date.now() + seconds * 1000);
  }
  const cancel = () => setEnd(null);
  return <>
    <WorkoutCircle {...circle} onClick={() => start(1)} />
    {end && <SettingsModal title={circle.label} onClose={cancel}>
      <div style={{ textAlign: 'center' }}>
        {round} / {count} {perSide && (round % 2 ? t.firstSide : t.secondSide)}
        <div role="timer" style={{ fontSize: 40, fontWeight: 800, margin: 16 }}>
          {Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, '0')}
        </div>
      </div>
      <div className="kelani-button-grid">
        {round < count && (
          <button type="button" style={compactModalActionButtonStyle('primary')}
            onClick={() => start(round + 1)}>{t.startNext}</button>
        )}
        <button type="button" style={compactModalActionButtonStyle(round < count ? 'secondary' : 'primary')}
          onClick={() => { cancel(); circle.onClick(); }}>{t.finishExercise}</button>
        <button type="button" style={compactModalActionButtonStyle('secondary')} onClick={cancel}>{t.cancel}</button>
      </div>
    </SettingsModal>}
  </>;
}

function SkipExerciseAction({ t, onSkip, testId, compactGrid = false }) {
  return (
    <div data-testid={testId} style={workoutActionGridStyle(1, compactGrid)}>
      <SetActionButton caption={t.actionSkip} title={t.actionSkip} borderColor={FAILED_SET_COLOR}
        onClick={event => { event.stopPropagation(); onSkip(); }}>
        <WorkoutActionIcon type="failed" />
      </SetActionButton>
    </div>
  );
}

function PrepRow({ item, lift, isActive, isReadOnly, onToggle, t, compact = false }) {
  const label = t[item.labelKey];
  const prescription = formatPrepPrescription(item, t);
  const inCircle = compact && /^\d×\d{1,2}$/.test(item.prescription);
  const detail = inCircle ? (item.perSide ? t.perSide : null) : prescription;
  return (
    <WorkoutCircleItem
      autoScrollActive={isActive}
      gridPosition={lift ? { rowGap: 4 }
        : compact ? { flex: '1 0 17%', minWidth: 'min-content' } : null}
      label={lift ? (
        <div className="lift-prep-name">
          <ExerciseInfo name={item.labelKey} t={t} showName detail={detail} />
        </div>
      ) : (
        <div style={{ ...compactPrepLabelStyle(), ...(!compact && { fontSize: 'clamp(14px, 3.3vw, 17px)' }) }}>
          <div>{label} <ExerciseInfo name={item.labelKey} t={t} /></div>
          {detail && <div style={{ fontWeight: 700, marginTop: 1 }}>{detail}</div>}
        </div>
      )}
    >
      <ExerciseCircle accentColor={lift ? getLiftThemeColor(lift) : undefined} seconds={item.durationSeconds} rounds={item.sets} perSide={item.perSide} t={t}
        done={item.done}
        skipped={Boolean(item.done && item.skipped)}
        active={isActive}
        disabled={isReadOnly}
        onClick={onToggle}
        label={label}
        description={prescription}
        displayValue={item.done && item.skipped ? 0 : item.durationSeconds ? <small>{item.durationSeconds}s</small> : inCircle ? <span style={{ display: 'block', fontSize: 'clamp(12px, 3vw, 14px)', whiteSpace: 'nowrap' }}>{item.prescription}</span> : null}
      />
    </WorkoutCircleItem>
  );
}


// 60 divides evenly by every row size from one to five. Rows can share
// one grid (and full-width timers) without reserving space for missing sets.
const WORKOUT_ROW_TRACKS = 60;
export function centeredMeetItemStyle(count, index, firstRow = 1) {
  const row = Math.floor(index / WORKOUT_GRID_COLUMNS);
  const rowCount = Math.min(count - row * WORKOUT_GRID_COLUMNS, WORKOUT_GRID_COLUMNS);
  const span = WORKOUT_ROW_TRACKS / rowCount;
  const column = 1 + (index % WORKOUT_GRID_COLUMNS) * span;
  return { gridColumn: `${column} / span ${span}`, gridRow: firstRow + row };
}

export function WorkoutLiftGrid({
  children,
  testId = 'workout-lift-grid',
  columnCount = WORKOUT_GRID_COLUMNS,
}) {
  return (
    <div
      data-testid={testId}
      style={{
        display: 'grid',
        gridTemplateColumns: `repeat(${columnCount}, minmax(0, 1fr))`,
        justifyContent: 'start',
        columnGap: columnCount === WORKOUT_ROW_TRACKS ? 0 : RESPONSIVE_WORKOUT_UI.circleColumnGap,
        rowGap: RESPONSIVE_WORKOUT_UI.circleGap,
        padding: `12px ${RESPONSIVE_WORKOUT_UI.rowPaddingX} 0`,
        marginBottom: RESPONSIVE_WORKOUT_UI.sectionGap,
        '--workout-circle-item-row-gap': RESPONSIVE_WORKOUT_UI.labelCircleGap,
        '--workout-weight-label-line-height': 1.08,
        '--workout-weight-percent-margin-top': '2px',
      }}
    >
      {children}
    </div>
  );
}

export function WarmupGrid({ trainingMax, mixedPreparation, warmups = [], referenceSets = [], isReadOnly, activeIndex, onToggle, onSkip, onWarmupWeight, maximum = Infinity, preparing = false, renderTimer, followsPrep = false, compactGrid = false, showPhaseTags = false, gridSpan = null, centeredMeetRow = false, rowItemCount = warmups.length, t, weightUnit = WEIGHT_UNITS.KG, lift, benchPressVariant = 'standard', onShowPlateCalculator }) {
  if (!warmups.length) return null;

  function renderControls(warmup, index) {
    const timer = renderTimer?.(index);
    return (
      <React.Fragment key={index}>
        {timer && (
          <div style={{
            gridColumn: '1 / -1',
            order: compactGrid ? 1 : undefined,
          }}>
            {timer}
          </div>
        )}
        {!preparing && index === activeIndex && onSkip && !isReadOnly && (
          <SetActions
            weights={warmup.extraWarmup ? extraWarmupWeights({ sets: referenceSets }, maximum) : undefined}
            set={warmup} compactGrid t={t} weightUnit={weightUnit}
            lift={lift} benchPressVariant={benchPressVariant}
            onWeightChange={(value, ...args) => onWarmupWeight(index, Math.min(value, maximum), ...args)}
            onRestoreWeight={() => onWarmupWeight(index, null)}
            failTitle={t.skipWarmup}
            onMarkFailed={() => onSkip(index)}
          />
        )}
      </React.Fragment>
    );
  }

  const circles = warmups.map((warmup, index) => {
    const warmupPct = formatWarmupPercentDisplay(warmup.weight, referenceSets, trainingMax);
    const warmupWeight = formatWorkoutWeightFromKg(
      warmup.weight,
      weightUnit,
      t,
      lift,
      benchPressVariant
    );
    const skipped = warmup.done && warmup.skipped;
    const weightAdjustment = getWorkoutWeightAdjustment(warmup, t);
    const repsAdjustment = getWorkoutRepsAdjustment(warmup, t);
    const labelColor = getWorkoutSetStatusColor(warmup, weightAdjustment || repsAdjustment || warmup.weightLimitWarmupWeight);
    const warmupColor = labelColor ?? getLiftThemeColor(lift);
    const warmupAriaLabel = `${warmup.reps} × ${warmupWeight}${warmupPct ? `, ${warmupPct}%` : ''}`;
    const plateCalculatorLabel = `${t.plateCalculatorTitle}: ${warmupWeight}`;
    const warmupDescription = (
      <WorkoutWeightCalculatorTrigger
        onShowPlateCalculator={onShowPlateCalculator}
        weightKg={warmup.weight}
        adjustmentNote={warmup.weightLimitWarmupWeight && t.weightLimitAdjusted}
        label={plateCalculatorLabel}
      >
        <WorkoutWeightPercentLabel
          adjustment={weightAdjustment}
          weightText={warmupWeight}
          percentText={warmupPct}
          showPlateCalculatorIcon={Boolean(onShowPlateCalculator)}
          phaseTag={showPhaseTags ? t.warmupShort : null}
        />
      </WorkoutWeightCalculatorTrigger>
    );
    const isActive = index === activeIndex;
    const isDone = !!warmup.done;

    return (
      <React.Fragment key={index}>
        <WorkoutCircleItem
          testId={`warmup-row-${index}`}
          autoScrollActive={isActive && !preparing}
          label={warmupDescription}
          labelColor={labelColor}
          gridSpan={gridSpan}
          gridPosition={centeredMeetRow ? centeredMeetItemStyle(rowItemCount, index) : null}
        >
          <WorkoutCircle
            done={isDone}
            active={isActive && !preparing}
            disabled={isReadOnly || (warmup.weightLimitUnavailable && !isDone) || (onSkip && !isActive && !isDone)}
            skipped={skipped}
            displayValue={skipped ? 0 : null}
            onClick={() => onToggle(index)}
            label={skipped ? `0 × ${warmupWeight}` : warmupAriaLabel}
            accentColor={warmupColor}
            repsAdjustment={repsAdjustment}
            reps={warmup.reps}
          />
        </WorkoutCircleItem>

        {!mixedPreparation && renderControls(warmup, index)}
      </React.Fragment>
    );
  });

  return (
    <div
      data-testid="workout-warmup-grid"
      style={compactGrid ? {
        display: 'contents',
      } : {
        display: 'grid',
        gridTemplateColumns: WORKOUT_CIRCLE_ITEM_GRID_TEMPLATE,
        justifyContent: 'start',
        columnGap: RESPONSIVE_WORKOUT_UI.circleColumnGap,
        rowGap: RESPONSIVE_WORKOUT_UI.circleGap,
        padding: `0 ${RESPONSIVE_WORKOUT_UI.rowPaddingX}`,
      }}
    >
      {mixedPreparation ? (
        <>
          <div className="lift-preparation mixed-preparation" style={{ '--lift-accent': getLiftThemeColor(lift) }}>
            {mixedPreparation}
            {circles}
          </div>
          {warmups.map(renderControls)}
        </>
      ) : circles}
    </div>
  );
}

function exerciseNoteText(workout, id) {
  const value = workout?.exerciseNotes?.[id];
  return typeof value === 'string' ? value : '';
}

function previousExerciseNotes(history) {
  const notes = new Map();
  for (const row of history) {
    const snapshot = row.workoutSnapshot;
    if (!snapshot?.completed || !snapshot.exerciseNotes) continue;
    const cycle = Number(getEntryCycle(row));
    const number = Number(row.workoutNumber);
    for (const id of Object.keys(snapshot.exerciseNotes)) {
      const text = exerciseNoteText(snapshot, id);
      const last = notes.get(id);
      if (text.trim() && (!last || cycle > last.cycle || (cycle === last.cycle && number > last.number))) {
        notes.set(id, { cycle, number, text });
      }
    }
  }
  return notes;
}

function ExerciseNote({ subpanel, title, text, previous, onChange, t }) {
  if (!onChange) return text.trim() ? <p className="exercise-note-text">{text}</p> : null;
  const hasText = Boolean(text.trim());
  return (
    <HelpSheet t={t} subpanel={subpanel} title={`${title} · ${t.exerciseNote}`} icon={
      <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor"
        strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"
        className={hasText || previous ? 'has-note' : undefined}>
        <path d="M14 4H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-8M10 14l1-4 8-8 3 3-8 8z" />
        {hasText && <path d="M7 17h9" />}
      </svg>
    }>
      {previous && <>
        <h3>{t.previousExerciseNote}</h3>
        <p className="exercise-note-text">{previous.text}</p>
      </>}
      <div className="exercise-note-editor">
        <textarea aria-label={t.exerciseNote} placeholder={t.exerciseNotePlaceholder} rows={3} maxLength={500} value={text} onChange={event => onChange(event.target.value)} />
      </div>
      <small>{t.exerciseNoteStorage}</small>
    </HelpSheet>
  );
}

function WorkoutCard({ enabled, active, title, accent = THEME.primary, summary, progress, info, recentAction, note, onSelect, timerVisible, resting = false, children }) {
  const panel = React.useId();
  const [override, setOverride] = useState(null);
  // A new active exercise takes precedence over a previous manual toggle.
  const selectable = Boolean(onSelect);
  if (override && (override.active !== active || (override.selectable && !selectable))) setOverride(null);
  const lockedOpen = timerVisible && (active || !selectable);
  if (!enabled) return note ? <>{children}{note}</> : children;
  const expanded = timerVisible || (override?.active === active ? override.open : active || resting);
  const count = progress.filter(Boolean).length;
  return (
    <section className="workout-card" data-active={active} style={{ '--card-accent': accent }}>
      <div className="workout-card-head">
        <button type="button" className="workout-card-toggle" data-kelani-button-size="contextual"
          aria-expanded={!!expanded} aria-controls={panel} aria-label={title}
          aria-pressed={onSelect ? active : undefined} aria-disabled={lockedOpen || undefined}
          onClick={() => {
            if (lockedOpen) return;
            if (onSelect && !active) return onSelect();
            setOverride({ active, selectable, open: !expanded });
          }}>
          <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true">
            <path d="m5 7 5 5 5-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
          <strong>{title}</strong>
          <span className="workout-card-progress">{count}/{progress.length}</span>
        </button>
        {note}
        {recentAction}
        {info}
      </div>
      {!expanded && <div className="workout-card-summary">{summary}</div>}
      <div id={panel} hidden={!expanded}>{children}</div>
    </section>
  );
}

function liftCardProps(workout, block, t, weightUnit, variant, preparation) {
  return {
    title: workoutLiftBlockLabel(block, t, variant),
    accent: getLiftThemeColor(block.plannedLift || block.lift),
    progress: liftCircleProgress(block, preparation),
    summary: getWorkoutPlanLines({ ...workout, lifts: [block] }, t, weightUnit, variant)
      .map((line, i) => <span key={i}>{line}</span>),
  };
}

function CooldownBlock({ cards, note, items = [], onToggleItem = () => {}, t, isReadOnly = false, activeEnabled = true }) {
  const cooldownItems = items.length > 0 ? items : generateCooldownItems('upperBackFriendly');
  const firstIncompleteIndex = cooldownItems.findIndex(item => !item.done);

  return (
    <WorkoutCard enabled={cards} note={note} title={t.cooldownTitle} active={!isReadOnly && activeEnabled && firstIncompleteIndex >= 0}
      progress={cooldownItems.map(item => item.done)}
      summary={cooldownItems.map(item => t[item.labelKey] || item.name).filter(Boolean).join(' · ')}>
    <div style={{
      background: 'transparent',
      border: 'none',
      borderRadius: 8,
      overflow: 'hidden',
      marginBottom: 10
    }}>
      {!cards && <div style={{
        padding: '5px 10px',
        fontSize: RESPONSIVE_WORKOUT_UI.sectionTitleFontSize,
        fontWeight: 900,
        color: THEME.meet,
        textAlign: 'center',
      }}>
        {t.cooldownTitle}
      </div>}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
        // Anchor each pair by its circles, even when only one name wraps.
        alignItems: 'end',
        gap: 10,
        padding: '6px 10px'
      }}>
        {cooldownItems.map((item, index) => (
          <div key={index} style={{
            minWidth: 0,
            gridColumn: index % 2 === 0 && index === cooldownItems.length - 1 ? '1 / -1' : undefined,
          }}>
            <PrepRow
              item={item}
              isActive={!isReadOnly && activeEnabled && index === firstIncompleteIndex}
              isReadOnly={isReadOnly}
              onToggle={() => onToggleItem(index)}
              t={t}
            />
          </div>
        ))}
      </div>
      {!isReadOnly && activeEnabled && firstIncompleteIndex >= 0 && (
        <SkipExerciseAction t={t} onSkip={() => onToggleItem(firstIncompleteIndex, true)} />
      )}
    </div>
    </WorkoutCard>
  );
}

function getFailedSetFeedbackMessage(set, t) {
  if (!set?.failed && !set?.skipped) return null;

  if (isAttemptSetLabel(set?.labelKey)) {
    if (set.labelKey === 'opener') {
      return t.failedOpenerFeedback;
    }

    if (set.labelKey === 'secondAttempt') {
      return t.failedSecondAttemptFeedback;
    }

    if (set.labelKey === 'thirdAttempt') {
      return t.failedThirdAttemptFeedback;
    }
  }

  if (set.skipped) {
    return t.failedSetSkippedFeedback;
  }

  return t.failedSetFeedback;
}

function getSetEffortLabel(effort, t) {
  if (!effort) return null;

  return {
    easy: t.setEffortEasy,
    good: t.setEffortGood,
    hard: t.setEffortHard,
    max: t.setEffortMax,
    tooMuch: t.setEffortMax,
    veryhard: t.setEffortMax,
  }[effort] || null;
}

function getWorkoutEffortLabel(effort, t) {
  if (!effort) return null;

  return {
    easy: t.workoutEffortEasy,
    good: t.workoutEffortGood,
    hard: t.workoutEffortHard,
    tooMuch: t.workoutEffortHard,
    veryhard: t.workoutEffortHard,
    max: t.workoutEffortHard,
  }[effort] || null;
}

function getWorkoutEffortText(effort, t) {
  const label = getWorkoutEffortLabel(effort, t);
  if (!label) return null;

  return t.workoutEffortFelt
    ? t.workoutEffortFelt.replace('{effort}', label)
    : label;
}

export function resolveWorkoutEffortForCompletion(
  workout = {},
  workoutEffortOverride = null
) {
  const canRateAdjustments = workout && (!workout.type || workout.type === 'training');
  const { lowered, raised } = canRateAdjustments
    ? getWorkoutAdjustmentDirections(workout)
    : { lowered: false, raised: false };
  const hard = lowered || hasAutomaticTooHardWorkoutOutcome(workout);
  const mixed = hard && raised;

  if (!mixed && (hard || raised)) return hard ? 'hard' : 'easy';

  const effort = String(
    workoutEffortOverride ?? (mixed ? '' : workout?.workoutEffort) ?? ''
  ).trim().toLowerCase();
  return ['toomuch', 'veryhard', 'max'].includes(effort)
    ? 'hard'
    : effort || null;
}

function SetActionButton({ caption, title, onClick, borderColor, disabled = false, children }) {
  return (
    <div style={{ display: 'grid', justifyItems: 'center', alignSelf: 'end', gap: 5 }}>
      <span aria-hidden="true" style={{ fontSize: RESPONSIVE_WORKOUT_UI.smallTextFontSize,
        lineHeight: 1.2, fontWeight: 700, color: '#fff', whiteSpace: 'nowrap' }}>{caption || title}</span>
    <button
      type="button"
      title={title}
      data-kelani-button-size="contextual"
      aria-label={title}
      disabled={disabled}
      onClick={onClick}
      style={{
        boxSizing: 'border-box',
        width: WORKOUT_CIRCLE_SIZE,
        height: WORKOUT_CIRCLE_SIZE,
        minWidth: WORKOUT_CIRCLE_SIZE,
        borderRadius: '50%',
        border: `3px solid ${borderColor}`,
        background: `${borderColor}18`,
        color: '#ffffff',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: RESPONSIVE_WORKOUT_UI.circleFontSize,
        fontWeight: 900,
        lineHeight: 1,
        padding: 0,
        cursor: disabled ? 'not-allowed' : 'pointer',
        opacity: disabled ? 0.45 : 1,
        flexShrink: 0,
        boxShadow: `0 0 0 1px ${borderColor}18, 0 5px 14px rgba(0, 0, 0, 0.28)`,
      }}
    >
      {children}
    </button>
    </div>
  );
}

export function formatWorkoutSetPercentDisplay(set = {}, trainingMax) {
  return formatSetPercentDisplay(workoutSetRatio(set, trainingMax));
}

function ExtraSetControls({ block, maximum, weightUnit, benchPressVariant, onWarmup, onWork, t }) {
  const [editing, setEditing] = useState(null);
  const weights = extraWarmupWeights(block, maximum);
  const warmup = editing === 'warmup';
  const last = warmup ? block.warmups?.at(-1) : block.sets?.at(-1);
  const canWarmup = onWarmup && weights.length > 0;
  const canWork = onWork && maximum > 0 && block.sets?.length && !block.sets.at(-1).weightLimitUnavailable;
  const removeWork = onWork && lastOpenExtraSet(block.sets) >= 0;
  if (!canWarmup && !canWork && !removeWork) return null;
  if (editing && (warmup ? canWarmup : canWork)) {
    const weight = warmup ? (weights.includes(last?.weight) ? last.weight : weights[0])
      : Math.min(last.weight || last.originalWeight, maximum);
    const reps = last?.reps || last?.plannedReps || 5;
    return <SetEditor {...{ weight, reps, weightUnit, benchPressVariant, t, maximum }}
      weights={warmup ? weights : undefined} lift={block.lift} close={() => setEditing(null)}
      onChange={(kg, count) => (warmup ? onWarmup : onWork)({ weight: kg, reps: count ?? reps })} />;
  }
  return <div className="extra-set-controls">
    {canWarmup && <div className="extra-warmup-controls">
      <button type="button" data-kelani-button-size="contextual" onClick={() => setEditing('warmup')}>
        <span aria-hidden="true">+</span> {t.addWarmup}
      </button>
      {lastOpenExtraIndex(block.warmups) >= 0 &&
        <button type="button" data-kelani-button-size="contextual" aria-label={t.removeWarmup}
          title={t.removeWarmup} onClick={() => onWarmup(null)}>−</button>}
    </div>}
    {(canWork || removeWork) && <div className="extra-warmup-controls">
      {canWork && <button type="button" data-kelani-button-size="contextual" onClick={() => setEditing('work')}>
        <span aria-hidden="true">+</span> {t.addWorkSet}
      </button>}
      {removeWork && <button type="button" data-kelani-button-size="contextual" aria-label={t.removeExtraSet}
        title={t.removeExtraSet} onClick={() => onWork(null)}>−</button>}
    </div>}
  </div>;
}

function SetEditor({ weight, reps, weights, maximum = Infinity, weightUnit, lift, benchPressVariant, compactGrid, group = false,
  accessory = false, onChange, close, t }) {
  const displayKg = accessory ? weight : workoutDisplayWeightKg(weight, lift, benchPressVariant);
  const initial = formatWeightValue(kgToDisplayWeight(displayKg, weightUnit), weightUnit);
  const [load, setLoad] = useState(String(weights ? weight : initial));
  const [count, setCount] = useState(String(reps ?? ''));
  const value = Number(load.replace(',', '.'));
  const weightChanged = value !== Number(String(initial).replace(',', '.'));
  const kg = weights ? value : !weightChanged ? weight : accessory ? displayWeightToKg(value, weightUnit)
    : workoutInputWeightKg(value, weightUnit, lift, benchPressVariant);
  const valid = Number.isFinite(value) && value > 0 && kg <= maximum &&
    (reps == null || (/^\d+$/.test(count) && Number.isSafeInteger(Number(count)) && Number(count) > 0));
  function save() {
    if (!valid) return;
    if (reps != null && Number(count) !== Number(reps)) onChange(kg, Number(count), weightChanged);
    else onChange(kg);
    close();
  }
  useEffect(() => {
    const dismiss = event => { event.preventDefault(); close(); };
    window.addEventListener('kelani-data-back', dismiss);
    return () => window.removeEventListener('kelani-data-back', dismiss);
  }, [close]);
  return <div className="workout-set-editor" style={compactGrid ? { gridColumn: '1 / -1', order: 1 } : undefined}
    onKeyDown={event => {
      if (event.key === 'Escape') close();
      if (event.key === 'Enter' && event.target.tagName === 'INPUT') { event.preventDefault(); save(); }
    }}>
    <div className="set-editor-inputs">
      <label>{t.weight} ({normalizeWeightUnit(weightUnit)})
        {kg > maximum && <span>≤ {formatWorkoutWeightFromKg(maximum, weightUnit, t, lift, benchPressVariant)}</span>}
        {weights ? <select autoFocus value={load} onChange={event => setLoad(event.target.value)}>
          {weights.map(kg => <option key={kg} value={kg}>
            {formatWeightValue(kgToDisplayWeight(workoutDisplayWeightKg(kg, lift, benchPressVariant), weightUnit), weightUnit)}
          </option>)}
        </select> : <input type={group ? "number" : "text"} step="0.5" inputMode="decimal" autoFocus
          value={load} onChange={event => setLoad(event.target.value)} />}
      </label>
      {reps != null && <label>{t.reps}
        <input type={group ? 'text' : 'number'} inputMode="numeric" min="1" step="1"
          value={count} onChange={event => setCount(event.target.value)} />
      </label>}
    </div>
    <div className="kelani-button-grid">
      <button type="button" style={compactModalActionButtonStyle('secondary')} onClick={close}>{t.cancel}</button>
      <button type="button" style={compactModalActionButtonStyle('primary')} disabled={!valid} onClick={save}>{t.save}</button>
    </div>
  </div>;
}

function SetActions({ set, weights, allowReps = true, compactGrid, weightUnit, lift, benchPressVariant, t,
  onWeightChange, onRestoreWeight, onMarkFailed, failTitle = t.markSetFailed }) {
  const [editing, setEditing] = useState(false);
  function handleEditClick(event) {
    event.stopPropagation();
    setEditing(true);
  }

  return editing ? (
    <SetEditor weights={weights} weight={set.weight} reps={allowReps ? set.reps : null} compactGrid={compactGrid}
      {...{ weightUnit, lift, benchPressVariant, t }} close={() => setEditing(false)}
      onChange={(kg, reps) => reps == null ? onWeightChange(kg) : onWeightChange(kg, reps)} />
  ) : (
    <div
      data-testid="workout-set-action-grid"
      style={workoutActionGridStyle(3, compactGrid)}
    >
      {!set.weightLimitUnavailable && (
        <SetActionButton
          caption={t.actionEdit} title={t.edit}
          borderColor={THEME.primary}
          onClick={handleEditClick}
        >
          <WorkoutActionIcon type="edit" />
        </SetActionButton>
      )}

      {onRestoreWeight && !set.weightLimitUnavailable && (
        <SetActionButton
          caption={t.actionRestore} title={t.restoreOriginalWeight}
          borderColor="#f39c12"
          onClick={(e) => {
            e.stopPropagation();
            onRestoreWeight();
          }}
        >
          <WorkoutActionIcon type="restore" />
        </SetActionButton>
      )}

      {onMarkFailed && !set.done && (
        <SetActionButton
          caption={t.actionSkip} title={failTitle}
          borderColor={FAILED_SET_COLOR}
          onClick={(e) => {
            e.stopPropagation();
            onMarkFailed();
          }}
        >
          <WorkoutActionIcon type="failed" />
        </SetActionButton>
      )}
    </div>
  );
}

export function SetRow({ trainingMax, allowReps = true, sequential = false, set, index, label, isWarmup = false, compactGrid = false, gridSpan = null, gridPosition = null, phaseTag = null, onToggle, onWeightChange, onMarkFailed, onRestoreWeight, isActive, isReadOnly, t, weightUnit = WEIGHT_UNITS.KG, lift, benchPressVariant = 'standard' , onShowPlateCalculator, onToggleWeightLimit }) {
  const weightAdjustment = getWorkoutWeightAdjustment(set, t);
  const repsAdjustment = getWorkoutRepsAdjustment(set, t);
  const labelColor = getWorkoutSetStatusColor(set, weightAdjustment || repsAdjustment);
  const circleColor = labelColor ?? getLiftThemeColor(lift);
  const displayPct = formatWorkoutSetPercentDisplay(set, trainingMax);
  const effortLabel = getSetEffortLabel(set.effort, t);
  const isSetComplete = !!set.done || !!set.skipped;
  const setWeightText = `${formatWorkoutWeightFromKg(
    set.weight,
    weightUnit,
    t,
    lift,
    benchPressVariant
  )}${set.perSide ? ` ${t.perSideSuffix}` : ''}`;
  const canShowPlateCalculator = Boolean(onShowPlateCalculator && !set.perSide && !set.weightLimitUnavailable);
  const plateCalculatorLabel = `${t.plateCalculatorTitle}: ${setWeightText}${weightAdjustment ? `. ${weightAdjustment.label}` : ''}`;

  const detail = (
    <WorkoutWeightCalculatorTrigger
      onShowPlateCalculator={canShowPlateCalculator ? onShowPlateCalculator : null}
      weightKg={set.weight}
      adjustmentNote={getPlateCalculatorWeightLimitNote(set, t, weightUnit)}
      onToggleWeightLimit={(!sequential || isActive) && (set.weightLimitPrescription || set.weightLimitDisabled) ? onToggleWeightLimit : null}
      weightLimitDisabled={Boolean(set.weightLimitDisabled)}
      label={plateCalculatorLabel}
    >
      <WorkoutWeightPercentLabel
        weightText={set.weightLimitUnavailable ? '-' : setWeightText}
        percentText={displayPct}
        showPlateCalculatorIcon={canShowPlateCalculator}
        phaseTag={phaseTag}
        adjustment={weightAdjustment}
      />
    </WorkoutWeightCalculatorTrigger>
  );

  const meta = effortLabel ? (
    <div style={{
      display: 'inline-flex',
      marginTop: 0,
      padding: '2px 7px',
      borderRadius: 999,
      border: `2px solid ${THEME.primary}`,
      color: THEME.primary,
      fontSize: RESPONSIVE_WORKOUT_UI.compactTextFontSize,
      fontWeight: 800,
      lineHeight: 1.15,
    }}>
      {effortLabel}
    </div>
  ) : null;

  const actions = isActive && !isWarmup && !isSetComplete && !isReadOnly && (
    <SetActions {...{ set, allowReps, compactGrid, weightUnit, lift, benchPressVariant, t, onWeightChange, onRestoreWeight, onMarkFailed }} />
  );

  const circleLabel = detail;

  return (
    <div
      data-testid="workout-set-row"
      style={compactGrid ? {
        display: 'contents',
      } : {
        padding: `4px ${RESPONSIVE_WORKOUT_UI.rowPaddingX}`,
        marginBottom: 4,
      }}
    >
      <div
        data-testid="workout-set-row-grid"
        style={compactGrid ? {
          display: 'contents',
        } : {
          display: 'grid',
          gridTemplateColumns: WORKOUT_CIRCLE_ITEM_GRID_TEMPLATE,
          columnGap: RESPONSIVE_WORKOUT_UI.circleColumnGap,
          rowGap: RESPONSIVE_WORKOUT_UI.circleGap,
        }}
      >
        <WorkoutCircleItem
          testId="workout-set-circle-item"
          autoScrollActive={isActive}
          label={circleLabel}
          labelColor={labelColor}
          fullWidth={!compactGrid}
          gridSpan={gridSpan}
          gridPosition={gridPosition}
          footer={meta ? (
            <div
              data-testid="workout-set-effort-label"
              style={{
                width: RESPONSIVE_WORKOUT_UI.circleSize,
                display: 'flex',
                justifyContent: 'center',
              }}
            >
              {meta}
            </div>
          ) : null}
        >
          <WorkoutCircle
            done={set.done}
            active={isActive}
            skipped={set.skipped}
            disabled={isReadOnly || set.weightLimitUnavailable || (sequential && !(isActive || isSetComplete))}
            onClick={onToggle}
            label={`${label}${set.weightLimitUnavailable ? `. ${t.weightLimitUnavailable}` : set.weightLimitPrescription ? `. ${t.weightLimitAdjusted}` : ''}`}
            accentColor={circleColor}
            reps={set.reps}
            repsAdjustment={repsAdjustment}
            displayValue={set.failed && (set.done || set.skipped) ? 0 : null}
          />
        </WorkoutCircleItem>
      </div>

      {actions}
    </div>
  );
}

export function SettingsCard({ label, detail, onAction, tone, wide = false, buttonRef }) {
  const titleId = React.useId();
  const detailId = React.useId();
  return (
    <button
      type="button"
      ref={buttonRef}
      aria-haspopup={buttonRef ? 'dialog' : undefined}
      className="kelani-settings-card"
      data-kelani-button-layout="selection"
      data-tone={tone}
      data-wide={wide || undefined}
      aria-labelledby={titleId}
      aria-describedby={detail ? detailId : undefined}
      onClick={onAction}
    >
      <span className="kelani-settings-card-copy">
        <strong id={titleId}>{label}</strong>
        {detail && <span id={detailId}>{detail}</span>}
      </span>
    </button>
  );
}

export function settingsModalPanelStyle() {
  return {
    background: '#191817',
    border: '1px solid #49433e',
    borderRadius: 20,
    boxShadow: '0 16px 48px rgb(0 0 0 / 45%)',
    padding: 'clamp(16px, 4vw, 22px)',
    maxWidth: 440,
    width: '100%',
    // Use every pixel that remains inside the overlay padding. The previous
    // fixed 88vh cap created a small, unnecessary scroll range on phones
    // where the content itself still fitted comfortably in the viewport.
    maxHeight: 'calc(100dvh - clamp(24px, 8vw, 40px))',
    boxSizing: 'border-box',
    overflowY: 'auto',
    overscrollBehavior: 'contain',
    color: THEME.text,
    fontSize: responsiveFontSize(16),
  };
}

export function regularSettingsClusterStyle() {
  return {
    display: 'grid',
    gridTemplateColumns: 'var(--kelani-settings-columns, repeat(2, minmax(0, 1fr)))',
    gap: 'clamp(7px, 1.8vw, 12px)',
    alignContent: 'stretch',
    minHeight: 0,
  };
}

export function settingsContentLayoutStyle() {
  return {
    ...scrollableScreenContentStyle(),
    background: 'transparent',
    border: 'none',
    borderRadius: 8,
    padding: '0 clamp(2px, 1.5vw, 8px)',
    '--kelani-settings-row-padding': '3px 0',
    marginTop: 0,
    marginBottom: 0,
    flex: 1,
    minHeight: 0,
    display: 'grid',
    gridTemplateRows: 'minmax(min-content, 1fr)',
    rowGap: 0,
    alignContent: 'stretch',
  };
}

export function WorkoutEffortSheet({ t, onChoose, onCancel }) {
  return <SettingsModal title={t.workoutEffortQuestion} closeLabel={t.cancel} onClose={onCancel}>
    <p className="workout-effort-hint">{t.workoutEffortRequired}</p>
    <div className="workout-effort-actions">
      {WORKOUT_EFFORT_OPTIONS.map((option, level) => (
        <button key={option} type="button" data-kelani-button-size="contextual"
          onClick={() => onChoose(option)}>
          <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
            {[7, 13, 19].map((height, index) => (
              <rect key={height} x={3 + index * 7} y={22 - height} width="4" height={height}
                rx="2" opacity={index <= level ? 1 : 0.25} />
            ))}
          </svg>
          <span>{getWorkoutEffortLabel(option, t)}</span>
        </button>
      ))}
    </div>
  </SettingsModal>;
}

function SettingsModal({ back, action, title, closeLabel, onClose, children, zIndex, inactive, nested }) {
  return <SheetOverlay {...{ zIndex, inactive, nested }}>
    <AdaptiveDialogPanel style={settingsModalPanelStyle()}>
      {title && <SheetHeader action={action} back={back} title={title} closeLabel={closeLabel} onClose={onClose} />}
      {children}
    </AdaptiveDialogPanel>
  </SheetOverlay>;
}

export function CalendarSettingsModal({ t, classic = false, settings, onChange, onSync, syncStatus, syncing, pickerOpen, onPickerOpenChange, onClose }) {
  const [permission, setPermission] = useState('checking');
  const [calendars, setCalendars] = useState([]);
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [restoreMissingEvents, setRestoreMissingEvents] = useState(false);
  const nativeAvailable = isNativeCalendarAvailable();
  const normalized = normalizeCalendarIntegrationSettings(settings);

  useEffect(() => {
    if (!nativeAvailable) {
      setPermission('unavailable');
      return;
    }

    let active = true;
    async function loadCalendars() {
      try {
        const state = await getCalendarPermissionState();
        if (!active) return;
        if (state === 'granted') {
          const available = await getWritableDeviceCalendars();
          if (active) setCalendars(available);
        }
        if (active) setPermission(state);
      } catch (cause) {
        if (active) {
          setPermission('error');
          setError(true);
        }
      }
    }
    loadCalendars();
    return () => { active = false; };
  }, [nativeAvailable]);

  async function allowCalendarAccess() {
    setBusy(true);
    setError(false);
    try {
      const state = await requestCalendarPermission();
      if (state === 'granted') {
        setCalendars(await getWritableDeviceCalendars());
      }
      setPermission(state);
    } catch (cause) {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  const selectedCalendar = calendars.find(calendar =>
    String(calendar.id) === normalized.calendarId &&
    calendar.name === normalized.calendarName &&
    String(calendar.accountName || '') === normalized.calendarAccountName &&
    String(calendar.accountType || '') === normalized.calendarAccountType
  );
  const selectedCalendarAvailable = Boolean(selectedCalendar);
  const calendarLabel = calendar => calendar.accountName && calendar.accountName !== calendar.name
    ? `${calendar.name} (${calendar.accountName})`
    : calendar.name;

  if (pickerOpen) {
    return (
      <SettingsModal back closeLabel={t.back} title={t.calendarChoosePlaceholder} onClose={() => onPickerOpenChange(false)}>
        <div style={{ display: 'grid', gap: 8 }}>
          {calendars.map(calendar => (
            <button
              key={calendar.id}
              data-kelani-button-layout="selection"
              type="button"
              aria-pressed={selectedCalendar?.id === calendar.id}
              onClick={() => {
                onChange({
                  ...normalized,
                  calendarId: String(calendar.id),
                  calendarName: calendar.name || '',
                  calendarAccountName: calendar.accountName || '',
                  calendarAccountType: calendar.accountType || '',
                  enabled: true,
                });
                onPickerOpenChange(false);
              }}
              style={{ ...modalActionButtonStyle(), textAlign: 'left', overflowWrap: 'anywhere' }}
            >
              {calendarLabel(calendar)}{selectedCalendar?.id === calendar.id ? ' ✓' : ''}
            </button>
          ))}
        </div>
      </SettingsModal>
    );
  }

  const disclosure = (
    <div style={{ color: THEME.text, fontSize: 13, lineHeight: 1.4, marginBottom: 12 }}>
      {[t.calendarSettingsIntro, t.calendarSyncPrivacy, t.calendarLocalPrivacy].map(text => (
        <p key={text} style={{ margin: '0 0 8px' }}>{text}</p>
      ))}
    </div>
  );

  return (
    <SettingsModal closeLabel={t.close} title={t.calendarTitle} onClose={onClose}>
      {permission === 'granted' ? (
        <details style={{ marginBottom: 8 }}>
          <summary style={{ cursor: 'pointer', lineHeight: '44px', color: THEME.text }}>{t.calendarPrivacyTitle}</summary>
          {disclosure}
        </details>
      ) : disclosure}
      {!nativeAvailable ? (
        <p style={{ color: THEME.muted, fontSize: 13 }}>{t.calendarAndroidOnly}</p>
      ) : (
        <>
          {permission === 'checking' && <p role="status">{t.calendarLoading}</p>}
          {permission !== 'checking' && permission !== 'granted' && (
            <button type="button" onClick={allowCalendarAccess} disabled={busy} style={compactModalActionButtonStyle('primary', '0 auto 14px')}>
              {t.calendarAllowAccess}
            </button>
          )}
          {permission === 'granted' && (
            <>
              <div data-dialog-body-text="true" style={{ display: 'grid', gap: 6, color: THEME.text, fontSize: 13, fontWeight: 800 }}>
                <div>{t.calendarChoose}</div>
                <button
                  type="button"
                  data-kelani-button-layout="selection"
                  aria-haspopup="dialog"
                  aria-expanded={false}
                  disabled={syncing || calendars.length === 0}
                  onClick={() => onPickerOpenChange(true)}
                  style={{ ...modalInputStyle(), textAlign: 'left', cursor: 'pointer', overflowWrap: 'anywhere' }}
                >
                  {selectedCalendar ? calendarLabel(selectedCalendar) : t.calendarChoosePlaceholder}
                </button>
              </div>
              {calendars.length === 0 && <p style={{ color: THEME.muted, fontSize: 13 }}>{t.calendarNoneWritable}</p>}
              {normalized.calendarId && !selectedCalendarAvailable && (
                <p style={{ color: THEME.muted, fontSize: 13 }}>{t.calendarSavedUnavailable}</p>
              )}
              <label style={{ display: 'flex', alignItems: 'center', gap: 10, color: THEME.text, fontSize: 13, fontWeight: 800, margin: '14px 0' }}>
                <input
                  type="checkbox"
                  checked={normalized.enabled && selectedCalendarAvailable}
                  disabled={!selectedCalendarAvailable || syncing}
                  onChange={event => onChange({ ...normalized, enabled: event.target.checked })}
                  style={{ width: 20, height: 20, accentColor: THEME.primary }}
                />
                {t.calendarEnable}
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 10, color: THEME.text, fontSize: 13, fontWeight: 800, margin: '14px 0', minHeight: 44 }}>
                <input
                  type="checkbox"
                  checked={normalized.deleteCompletedWorkouts}
                  disabled={syncing}
                  onChange={event => onChange({ ...normalized, deleteCompletedWorkouts: event.target.checked })}
                  style={{ width: 20, height: 20, flexShrink: 0, accentColor: THEME.primary }}
                />
                {t.calendarDeleteCompleted}
              </label>
              <label style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 6, color: THEME.text, fontSize: 13, fontWeight: 800 }}>
                {t.calendarStartTime}
                <input
                  type="time"
                  value={normalized.defaultStartTime}
                  disabled={syncing}
                  onChange={event => onChange({ ...normalized, defaultStartTime: event.target.value })}
                  style={{ ...modalInputStyle(), width: 'auto', minWidth: 0, justifySelf: 'stretch', WebkitAppearance: 'none', appearance: 'none' }}
                />
              </label>
              <p style={{ color: THEME.muted, fontSize: 12, lineHeight: 1.35, margin: '14px 0 8px' }}>
                {classic ? t.calendarClassicHint : t.calendarSyncHint}
              </p>
              {normalized.eventMappings.some(mapping => mapping.deletedExternally) && (
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                  <input type="checkbox" checked={restoreMissingEvents} disabled={syncing}
                    onChange={event => setRestoreMissingEvents(event.target.checked)} />
                  {t.calendarRestoreMissingEvents}
                </label>
              )}
              {syncStatus === 'classic' && <p role="status" style={{ color: THEME.text, fontSize: 13, textAlign: 'center' }}>{t.calendarClassicResult}</p>}
              {syncStatus === 'success' && <p role="status" style={{ color: THEME.green, fontSize: 13, textAlign: 'center' }}>{t.calendarSyncSuccess}</p>}
              {syncStatus === 'error' && <p role="alert" style={{ color: THEME.red, fontSize: 13, textAlign: 'center' }}>{t.calendarSyncError}</p>}
            </>
          )}
          {error && <p role="alert" style={{ color: THEME.red, fontSize: 13 }}>{t.calendarLoadError}</p>}
        </>
      )}
      <div className="kelani-button-grid">
        {nativeAvailable && permission === 'granted' && (
          <button
            type="button"
            onClick={() => {
              onSync(restoreMissingEvents);
              setRestoreMissingEvents(false);
            }}
            disabled={syncing || (
              (!normalized.enabled || !selectedCalendarAvailable) && normalized.eventMappings.length === 0
            )}
            style={{ ...compactModalActionButtonStyle('primary', '0'), flex: '0 1 auto', minWidth: 0, whiteSpace: 'normal', overflowWrap: 'anywhere', opacity: syncing ? 0.65 : 1 }}
          >
            {t.calendarSyncNow}
          </button>
        )}
      </div>
    </SettingsModal>
  );
}

export function WhatsNewModal({
  nested = false,
  t,
  version,
  showAfterUpdates,
  onShowAfterUpdatesChange,
  onClose,
}) {
  const items = [
    t.whatsNewAutoReconnectItem,
    t.whatsNewPlayCheckItem,
    t.whatsNewStartingWeightsItem,
    t.whatsNewPlateLoadItem,
    t.whatsNewSoundControlsItem,
    t.whatsNewCorrectionWeightItem,
  ];

  return (
    <SettingsModal back={nested} nested={nested} closeLabel={nested ? t.back : t.close} title={t.whatsNewTitle} onClose={onClose}>
      <div data-dialog-body-text="true" style={{
        color: THEME.primary,
        fontSize: 13,
        fontWeight: 900,
        textAlign: 'center',
        margin: '-6px 0 12px',
      }}>
        v{version}
      </div>

      <ul style={{
        color: THEME.text,
        fontSize: 14,
        fontWeight: 700,
        lineHeight: 1.4,
        margin: '0 0 16px',
        paddingLeft: 22,
      }}>
        {items.map(item => (
          <li key={item} style={{ marginBottom: 8 }}>{item}</li>
        ))}
      </ul>

      <label style={{
        display: 'flex',
        alignItems: 'center',
        gap: 10,
        color: THEME.text,
        fontSize: 13,
        fontWeight: 800,
        lineHeight: 1.3,
        marginBottom: 14,
        cursor: 'pointer',
      }}>
        <input
          type="checkbox"
          checked={showAfterUpdates}
          onChange={event => onShowAfterUpdatesChange(event.target.checked)}
          style={{ width: 20, height: 20, flex: '0 0 auto', accentColor: THEME.primary }}
        />
        <span>{t.whatsNewShowAutomatically}</span>
      </label>

    </SettingsModal>
  );
}

export function UpdatesSettingsModal({
  t,
  title,
  children,
  currentVersion,
  latestVersion,
  checkStatus,
  checkAutomatically,
  onCheckAutomaticallyChange,
  onCheck,
  onOpenWhatsNew,
  onOpenLink,
  onClose,
  inactive = false,
  updateChannel = 'direct',
}) {
  const desktop = isDesktopRuntime();
  const directUpdates = !desktop && canCheckGitHubUpdates(updateChannel);
  const play = updateChannel === 'play';
  const canCheck = directUpdates || play;
  const disabled = updateChannel === 'pending' || (canCheck && checkStatus === 'checking');
  const statusText = play && checkStatus === 'playAvailable' ? t.updateAvailableTitle
    : play && checkStatus === 'checking' ? t.updateChecking
    : play && checkStatus === 'error' ? t.updateCheckFailed
    : play && checkStatus === 'upToDate' ? t.updateUpToDate
    : !directUpdates
    ? (updateChannel === 'pending' ? null : updateChannel === 'play' ? t.updateViaGooglePlay : t.updateChannelUnknown)
    : checkStatus === 'checking'
    ? null
    : checkStatus === 'available'
      ? t.updateAvailableStatus.replace('{version}', latestVersion || '')
      : checkStatus === 'upToDate'
        ? t.updateUpToDate
        : checkStatus === 'error'
          ? t.updateCheckFailed
          : t.updateNotChecked;

  return (
    <SettingsModal closeLabel={t.close} title={title || t.updatesTitle} onClose={onClose} inactive={inactive}>
      <div className="about-version">
        <span>{t.versionLabel} <strong>{currentVersion}</strong></span>
        <button type="button" data-kelani-button-size="contextual" onClick={onOpenWhatsNew}>
          {t.whatsNewView}<span aria-hidden="true">›</span>
        </button>
      </div>
      {children}
      <h4 className="about-updates">{t.updatesTitle}</h4>
      {desktop ? (
        <>
          <p style={{ textAlign: 'center', lineHeight: 1.4 }}>{t.desktopUpdateInfo}</p>
          <div className="kelani-button-grid">
            <button type="button" style={compactModalActionButtonStyle()} onClick={() => onOpenLink('https://github.com/mburgosfr-star/kelani-sbd-tracker/blob/main/docs/user-guide.md#support-and-desktop-downloads')}>
              {t.desktopOpenGuide}
            </button>
          </div>
        </>
      ) : (
        <>
          {canCheck && <label style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            color: THEME.text,
            fontSize: 13,
            fontWeight: 800,
            lineHeight: 1.3,
            marginBottom: 12,
            cursor: 'pointer',
          }}>
            <input
              type="checkbox"
              checked={checkAutomatically}
              onChange={event => onCheckAutomaticallyChange(event.target.checked)}
              style={{ width: 20, height: 20, flex: '0 0 auto', accentColor: THEME.primary }}
            />
            <span>{t.updateCheckAutomatically}</span>
          </label>}

          {statusText && <p style={{
            margin: '0 0 12px',
            color: checkStatus === 'available' || checkStatus === 'playAvailable' ? THEME.green : THEME.text,
            fontSize: 13,
            fontWeight: 700,
            lineHeight: 1.3,
            textAlign: 'center',
          }}>
            {statusText}
          </p>}

          {directUpdates && checkStatus === 'available' && (
            <div className="kelani-button-grid" style={{ marginTop: 14 }}>
              <button type="button" onClick={() => onOpenLink(GITHUB_RELEASES_URL)} style={modalActionButtonStyle()}>
                {t.updateDownloadGitHub}
              </button>
            </div>
          )}

          <div className="kelani-button-grid" style={{ marginTop: 14 }}>
            {play && (checkStatus === 'playAvailable' || checkStatus === 'error') && (
              <button type="button" onClick={() => onOpenLink(GOOGLE_PLAY_URL)} style={modalActionButtonStyle('primary')}>
                {checkStatus === 'error' ? t.updateOpenGooglePlay : t.playUpdateAction}
              </button>
            )}
            <button
              type="button"
              onClick={canCheck ? onCheck : () => onOpenLink(GOOGLE_PLAY_URL)}
              disabled={disabled}
              style={{ ...modalActionButtonStyle(play && checkStatus === 'playAvailable' ? undefined : 'primary'),
                opacity: disabled ? 0.65 : 1 }}
            >
              {updateChannel === 'pending' || canCheck ? t.updateCheckNow : t.updateOpenGooglePlay}
            </button>
          </div>
        </>
      )}
    </SettingsModal>
  );
}

export function PlayUpdateNotice({ t, dismiss, later = dismiss, openStore }) {
  const trigger = useRef(document.activeElement);
  const panelId = React.useId();
  return <AppSheet t={t} title={t.updateAvailableTitle} trigger={trigger} panelId={panelId} setOpen={dismiss}>
    <div className="play-update-message">
      <span aria-hidden="true">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 3v12m-5-5 5 5 5-5M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" />
        </svg>
      </span>
      <p>{t.playUpdateMessage}</p>
    </div>
    <div className="kelani-button-grid play-update-actions">
      <button type="button" data-kelani-button-size="contextual" onClick={later}>{t.later}</button>
      <button type="button" data-kelani-button-size="contextual"
        onClick={() => { dismiss(); openStore(GOOGLE_PLAY_URL); }}>{t.playUpdateAction}</button>
    </div>
  </AppSheet>;
}

export function UpdateAvailableModal({
  t,
  currentVersion,
  latestVersion,
  checkAutomatically,
  onCheckAutomaticallyChange,
  onOpenLink,
  onClose,
  updateChannel = 'direct',
}) {
  if (!canCheckGitHubUpdates(updateChannel)) return null;
  return (
    <SettingsModal title={t.updateAvailableTitle} onClose={onClose}>
      <p style={{
        margin: '0 0 14px',
        color: THEME.text,
        fontSize: 14,
        fontWeight: 700,
        lineHeight: 1.4,
        textAlign: 'center',
      }}>
        {t.updateAvailableIntro}
      </p>

      <div data-dialog-body-text="true" style={{ display: 'grid', gap: 6, marginBottom: 14, fontSize: 13 }}>
        {[
          [t.installedVersion, currentVersion],
          [t.availableVersion, latestVersion],
        ].map(([label, value]) => (
          <div key={label} style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', gap: 10 }}>
            <span style={{ color: THEME.text, fontWeight: 700 }}>{label}</span>
            <strong style={{ color: THEME.green }}>{value}</strong>
          </div>
        ))}
      </div>

      <label style={{
        display: 'flex',
        alignItems: 'center',
        gap: 10,
        color: THEME.text,
        fontSize: 13,
        fontWeight: 800,
        lineHeight: 1.3,
        marginBottom: 14,
        cursor: 'pointer',
      }}>
        <input
          type="checkbox"
          checked={checkAutomatically}
          onChange={event => onCheckAutomaticallyChange(event.target.checked)}
          style={{ width: 20, height: 20, flex: '0 0 auto', accentColor: THEME.primary }}
        />
        <span>{t.updateCheckAutomatically}</span>
      </label>

      <div className="kelani-button-grid" style={{ marginTop: 14 }}>
        <button type="button" onClick={() => onOpenLink(GITHUB_RELEASES_URL)} style={modalActionButtonStyle('primary')}>
          {t.updateDownloadGitHub}
        </button>
        <button type="button" onClick={onClose} style={compactModalActionButtonStyle('secondary', '0')}>
          {t.later}
        </button>
      </div>
    </SettingsModal>
  );
}

function modalInputStyle() {
  return {
    width: '100%',
    minHeight: RESPONSIVE_SETTINGS_UI.buttonMinHeight,
    padding: 10,
    fontSize: RESPONSIVE_SETTINGS_UI.modalBodyFontSize,
    borderRadius: 4,
    background: THEME.bg,
    color: THEME.text,
    border: `2px solid ${THEME.primary}`,
    boxSizing: 'border-box'
  };
}

function actionButtonColors(variant) {
  if (variant === 'secondary') return {};
  return {
    '--kelani-action-fill': `var(--kelani-${variant}-fill)`,
    '--kelani-action-ink': `var(--kelani-${variant}-ink)`,
    '--kelani-action-edge': `var(--kelani-${variant}-edge)`,
  };
}

function modalActionButtonStyle(variant = 'secondary') {
  return {
    width: '100%',
    minHeight: RESPONSIVE_SETTINGS_UI.buttonMinHeight,
    padding: '10px 12px',
    fontSize: RESPONSIVE_SETTINGS_UI.buttonFontSize,
    fontWeight: 800,
    ...actionButtonColors(variant),
    borderRadius: 'var(--kelani-button-radius)',
    cursor: 'pointer',
    boxSizing: 'border-box'
  };
}

export function compactModalActionButtonStyle(
  variant = 'secondary',
  margin = '14px auto 0',
  minWidth = 128
) {
  return {
    ...modalActionButtonStyle(variant),
    display: 'block',
    width: 'fit-content',
    minWidth,
    maxWidth: '100%',
    margin,
  };
}

function Toast({ message }) {
  if (!message) return null;

  return (
    <div style={{
      position: 'fixed',
      top: 18,
      left: '50%',
      transform: 'translateX(-50%)',
      zIndex: 700,
      background: THEME.card,
      border: `2px solid ${THEME.primary}`,
      borderRadius: 999,
      padding: '10px 16px',
      color: THEME.text,
      fontWeight: 800,
      boxShadow: '0 8px 24px rgba(0,0,0,0.35)'
    }}>
      {message}
    </div>
  );
}


export function DataSection({ t, importOnly = false, triggerOnly = false, welcomeLink = false, onReset, profileForExport }) {
  const [notice, setNotice] = useState('');
  const [canShareSavedBackup, setCanShareSavedBackup] = useState(false);
  const [pendingImport, setPendingImport] = useState(null);
  const [showDataManager, setShowDataManager] = useState(false);
  const [showBackupHistory, setShowBackupHistory] = useState(false);
  const [restoringBackup, setRestoringBackup] = useState(false);
  const [restoreError, setRestoreError] = useState('');
  const exportingRef = useRef(false);
  const importInputRef = useRef(null);
  useEffect(() => {
    if (!showDataManager && !showBackupHistory && !pendingImport) return;
    const dismiss = event => {
      if (event.type === 'keydown' && event.key !== 'Escape') return;
      event.preventDefault();
      if (restoringBackup) return;
      if (pendingImport) setPendingImport(null);
      else if (showBackupHistory) setShowBackupHistory(false);
      else setShowDataManager(false);
    };
    window.addEventListener('kelani-data-back', dismiss);
    document.addEventListener('keydown', dismiss);
    return () => {
      window.removeEventListener('kelani-data-back', dismiss);
      document.removeEventListener('keydown', dismiss);
    };
  }, [showDataManager, showBackupHistory, pendingImport, restoringBackup]);


  const buildDataSectionBackupSummary = data => {
    const currentCycle = data?.currentCycle || 1;
    const totalWorkouts = data?.inProgress?.workouts?.length || 28;
    const selectedIndex = data?.inProgress?.selectedIndex;
    const completedWorkoutCount = getCompletedWorkoutCount(data?.history || [], currentCycle);
    const currentWorkout = Math.min((selectedIndex ?? completedWorkoutCount) + 1, totalWorkouts);

    return {
      backupVersion: 1,
      programVersion: data?.inProgress?.programVersion || null,
      currentCycle,
      currentWorkout,
      totalWorkouts,
      historyEntries: Array.isArray(data?.history) ? data.history.length : 0,
      bodyDataEntries: Array.isArray(data?.bodyWeights) ? data.bodyWeights.length : 0,
    };
  };

  const exportData = async () => {
    if (exportingRef.current) return;
    exportingRef.current = true;
    setNotice('');
    let stagedName;

    try {
      const data = profileForExport ?? readProfile(localStorage);

      if (!data) {
        setNotice(t.exportDataNoData);
        return;
      }

      const exportedAtDate = new Date();
      const filename = buildManualBackupFilename(exportedAtDate);
      const backup = buildBackupPayload(data, {
        now: exportedAtDate,
        appName: t.appName,
      });
      const json = JSON.stringify(backup, null, 2);

      if (!filename || !validateBackupPayload(backup, data)) {
        throw new Error('Manual backup verification failed');
      }

      if (isDesktopRuntime()) {
        const result = await getDesktopBridge().exportBackup({ filename, json, title: t.exportData });
        if (!result.saved) return;
      } else if (Capacitor.isNativePlatform()) {
        stagedName = `kelani-export-${crypto.randomUUID()}.json`;
        await Filesystem.writeFile({
          path: stagedName,
          data: json,
          directory: Directory.Cache,
          encoding: Encoding.UTF8,
        });

        const readResult = await Filesystem.readFile({
          path: stagedName,
          directory: Directory.Cache,
          encoding: Encoding.UTF8,
        });
        const storedJson = typeof readResult?.data === 'string'
          ? readResult.data
          : String(readResult?.data || '');
        const verifiedBackup = JSON.parse(storedJson || 'null');

        if (!validateBackupPayload(verifiedBackup, data)) {
          throw new Error('Manual backup verification failed');
        }

        const result = await BackupDocument.save({ filename, stagedName });
        if (!result.saved) return;
        setCanShareSavedBackup(true);
      } else {
        downloadJson(filename, json);
      }

      localStorage.setItem(MANUAL_BACKUP_STATUS_KEY, JSON.stringify({
        ok: true,
        source: 'manual',
        verified: true,
        exportedAt: backup.exportedAt,
        exportedAtLocal: backup.exportedAtLocal,
        filename,
        summary: backup.summary,
      }));
      setNotice(t.exportDataSuccess);
    } catch {
      setNotice(t.exportDataError);
    } finally {
      if (stagedName) {
        try { await Filesystem.deleteFile({ path: stagedName, directory: Directory.Cache }); }
        catch (error) { console.warn('Could not remove staged export', error); }
      }
      exportingRef.current = false;
    }
  };

  const shareSavedBackup = async () => {
    try { await BackupDocument.share({ title: t.shareAction }); }
    catch { setNotice(t.shareError); }
  };

  const importData = async event => {
    try {
      const file = event.target.files?.[0];
      event.target.value = '';

      if (!file) return;

      const text = await file.text();
      const backup = JSON.parse(text);

      if (!validateImportedBackup(backup)) {
        setNotice(t.importDataInvalid);
        return;
      }

      setPendingImport({
        data: backup.data,
        appVersion: typeof backup.appVersion === 'string' ? backup.appVersion : '-',
        exportedAt: typeof backup.exportedAt === 'string'
          ? backup.exportedAt
          : typeof backup.exportedAtLocal === 'string'
            ? backup.exportedAtLocal
            : '-',
        summary: buildDataSectionBackupSummary(backup.data),
      });
    } catch (e) {
      setNotice(t.importDataError);
    }
  };

  const confirmImport = async () => {
    if (!pendingImport || restoringBackup) return;
    setRestoringBackup(true);
    setRestoreError('');
    try {
      if (pendingImport.fromHistory) {
        await queueBackupOperation(async () => {
          const current = readProfile(localStorage);
          const history = getBackupHistory();
          if (!history || !current) throw new Error('Safety backup unavailable');
          await history.saveSafety(buildBackupPayload(current));
        });
      }
      storeImportedBackup(localStorage, pendingImport.data);
      setNotice(t.importDataSuccess);
      setPendingImport(null);
      window.window.location.reload();
    } catch (error) { setRestoreError(t.backupHistoryRestoreError); }
    finally { setRestoringBackup(false); }
  };

  const importSummary = pendingImport?.summary;

  const manualBackupStatus = (() => {
    try {
      return JSON.parse(localStorage.getItem(MANUAL_BACKUP_STATUS_KEY) || 'null');
    } catch {
      return null;
    }
  })();

  const manualBackupVerified = isVerifiedManualBackupStatus(manualBackupStatus);
  const manualBackupDate = manualBackupVerified
    ? formatAutomaticBackupTimestamp(manualBackupStatus.exportedAt)
    : null;
  const manualBackupDisplayVerified = manualBackupVerified && Boolean(manualBackupDate);
  const manualBackupValue = manualBackupDisplayVerified
    ? `✓ ${manualBackupDate}`
    : t.noManualExportYet;

  const autoBackupStatus = (() => {
    try {
      return JSON.parse(localStorage.getItem(AUTO_BACKUP_STATUS_KEY) || 'null');
    } catch {
      return null;
    }
  })();

  const autoBackupVerified = isVerifiedAutomaticBackupStatus(autoBackupStatus);
  const autoBackupFailed = autoBackupStatus?.source === 'automatic' && autoBackupStatus?.ok === false;
  const autoBackupDate = autoBackupVerified
    ? formatAutomaticBackupTimestamp(autoBackupStatus.exportedAt)
    : null;
  const autoBackupFailureDate = autoBackupFailed && autoBackupStatus?.attemptedAt
    ? formatAutomaticBackupTimestamp(autoBackupStatus.attemptedAt)
    : null;
  const autoBackupProgress = autoBackupVerified && autoBackupStatus?.summary
    ? `C${autoBackupStatus.summary.currentCycle || 1}W${autoBackupStatus.summary.currentWorkout || 1}`
    : null;
  const autoBackupDisplayVerified = autoBackupVerified && Boolean(autoBackupDate);
  const autoBackupValue = autoBackupDisplayVerified
    ? `${autoBackupDate}${autoBackupProgress ? ` · ${autoBackupProgress}` : ''}`
    : autoBackupFailed
      ? `✕ ${autoBackupFailureDate || t.exportDataError}`
      : t.noAutomaticBackupYet;

  return (
    <>
      {welcomeLink ? (
        <button type="button" className="welcome-import" data-kelani-button-size="contextual"
          onClick={() => importInputRef.current?.click()}>{t.importBackupAction}</button>
      ) : triggerOnly ? (
        <button
          type="button"
          onClick={() => importInputRef.current?.click()}
          style={{
            width: 'var(--kelani-button-width)',
            padding: '11px 8px',
            fontSize: 14,
            fontWeight: 800,
            borderRadius: 'var(--kelani-button-radius)',
            cursor: 'pointer',
            whiteSpace: 'normal',
            overflowWrap: 'anywhere',
            boxSizing: 'border-box',
          }}
        >
          {t.importBackupAction}
        </button>
      ) : importOnly ? (
        <SettingsCard label={t.migrationImportBackup} onAction={() => importInputRef.current?.click()} />
      ) : (
        <SettingsCard
          label={t.dataManagement} tone="data"
          onAction={() => {
            setNotice('');
            setShowDataManager(true);
          }}
        />
      )}

      <input
        ref={importInputRef}
        type="file"
        accept="application/json,.json"
        onChange={importData}
        style={{ display: 'none' }}
      />

      {notice && (importOnly || triggerOnly) && (
        <div style={{
          padding: '7px 0',
          color: THEME.primary,
          fontSize: 13,
          fontWeight: 700,
          textAlign: 'center',
        }}>
          {notice}
        </div>
      )}

      {showDataManager && !importOnly && !triggerOnly && (
        <SettingsModal closeLabel={t.close}
          title={t.dataManagement}
          inactive={showBackupHistory || Boolean(pendingImport)}
          onClose={() => setShowDataManager(false)}
        >
          <div data-testid="data-backup-manager" style={{ display: 'grid', gap: 14 }}>
            <p style={{
              margin: 0,
              color: THEME.muted,
              fontSize: RESPONSIVE_SETTINGS_UI.modalBodyFontSize,
              lineHeight: 1.4,
              textAlign: 'center',
            }}>
              {t.dataManagementDescription}
            </p>

            <div style={{ display: 'grid', gap: 12 }}>
              <div>
                <div style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  gap: 12,
                  alignItems: 'baseline',
                }}>
                  <strong>{t.lastManualExport}</strong>
                  <span style={{
                    color: manualBackupDisplayVerified ? THEME.primary : THEME.muted,
                    fontWeight: 800,
                    textAlign: 'right',
                  }}>
                    {manualBackupValue}
                  </span>
                </div>
                <div style={{
                  marginTop: 4,
                  color: THEME.muted,
                  fontSize: RESPONSIVE_SETTINGS_UI.descriptionFontSize,
                  lineHeight: 1.35,
                }}>
                  {t.manualBackupDescription}
                </div>
              </div>

              {shouldShowAutomaticBackupStatus(Capacitor.isNativePlatform()) && (
                <div>
                  <div style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    gap: 12,
                    alignItems: 'baseline',
                  }}>
                    <strong>{t.lastAutomaticBackup}</strong>
                    <span style={{
                      color: autoBackupDisplayVerified
                        ? THEME.primary
                        : autoBackupFailed
                          ? THEME.red
                          : THEME.muted,
                      fontWeight: 800,
                      textAlign: 'right',
                    }}>
                      {autoBackupValue}
                    </span>
                  </div>
                  <div style={{
                    marginTop: 4,
                    color: THEME.muted,
                    fontSize: RESPONSIVE_SETTINGS_UI.descriptionFontSize,
                    lineHeight: 1.35,
                  }}>
                    {t.automaticBackupDescription}
                  </div>
                </div>
              )}
            </div>

            {notice && (
              <div style={{
                color: THEME.primary,
                fontSize: RESPONSIVE_SETTINGS_UI.descriptionFontSize,
                fontWeight: 700,
                textAlign: 'center',
              }}>
                {notice}
              </div>
            )}

            <div className="kelani-button-grid backup-actions">
              <button type="button" onClick={exportData} style={modalActionButtonStyle('primary')}>
                {Capacitor.isNativePlatform() && !isDesktopRuntime() ? t.save : (t.exportDataShort || t.exportData)}
              </button>
              <button type="button" onClick={() => importInputRef.current?.click()} style={modalActionButtonStyle()}>
                {t.importDataShort || t.importData}
              </button>
              <button type="button" onClick={() => setShowBackupHistory(true)} style={modalActionButtonStyle()}>
                {t.backupHistoryTitle}
              </button>
              {canShareSavedBackup && (
                <button type="button" onClick={shareSavedBackup} style={modalActionButtonStyle()}>
                  {t.shareAction}
                </button>
              )}
            </div>
            <div className="backup-footer">
              {onReset && <div className="kelani-button-grid backup-actions">
                <button type="button" onClick={() => {
                  setShowDataManager(false);
                  onReset();
                }} style={modalActionButtonStyle('danger')}>{t.deleteAllData}</button>
              </div>}

            </div>
          </div>
        </SettingsModal>
      )}

      {showBackupHistory && <BackupHistoryModal t={t} Modal={SettingsModal}
        buttonStyle={compactModalActionButtonStyle} getHistory={getBackupHistory}
        onClose={() => setShowBackupHistory(false)}
        onRestore={backup => {
          setRestoreError('');
          setShowBackupHistory(false);
          setPendingImport({ data: backup.data, appVersion: backup.appVersion || '-',
            exportedAt: backup.exportedAt, summary: buildDataSectionBackupSummary(backup.data), fromHistory: true });
        }} />}
      {pendingImport && (
        <SettingsModal
          title={pendingImport.fromHistory ? t.backupHistoryRestore : t.importData}
          onClose={() => { if (!restoringBackup) setPendingImport(null); }}
        >
          <ConfirmationMessage>
            {pendingImport.fromHistory ? t.backupHistoryRestoreWarning : t.importDataConfirm}
          </ConfirmationMessage>

          <div data-dialog-body-text="true" data-dialog-summary="true" style={{
            border: `2px solid ${THEME.border}`,
            borderRadius: 8,
            padding: 12,
            marginBottom: 14,
            display: 'grid',
            gap: 8,
            fontSize: 13
          }}>
            <h4 style={{
              margin: '0 0 4px',
              color: THEME.text,
              fontSize: 14,
              textAlign: 'center'
            }}>
              {t.importPreviewTitle}
            </h4>

            {[
              [t.importPreviewVersion, pendingImport.appVersion],
              [
                t.importPreviewExportedAt,
                pendingImport.exportedAt && pendingImport.exportedAt !== '-'
                  ? new Date(pendingImport.exportedAt).toLocaleString()
                  : '-'
              ],
              [
                t.importPreviewProgress,
                `${t.cycle} ${importSummary?.currentCycle || 1} · ${t.workoutProgress} ${importSummary?.currentWorkout || 1} / ${importSummary?.totalWorkouts || 28}`
              ],
              [t.importPreviewBodyData, importSummary?.bodyDataEntries ?? 0],
            ].map(([label, value]) => (
              <div key={label} style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                <span style={{ color: THEME.muted, fontWeight: 700 }}>{label}</span>
                <strong style={{ color: THEME.text, textAlign: 'right' }}>{value}</strong>
              </div>
            ))}
          </div>

          {restoreError && <p role="alert">{restoreError}</p>}
          <ConfirmationActions t={t} disabled={restoringBackup}
            onCancel={() => setPendingImport(null)} onConfirm={confirmImport}
            label={pendingImport.fromHistory ? t.backupHistoryRestore : t.importData} />
        </SettingsModal>
      )}
    </>
  );
}

function SupportActionButton({ children, onClick, compact = false }) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        padding: '9px 11px',
        fontSize: RESPONSIVE_SETTINGS_UI.buttonFontSize,
        fontWeight: 800,
        borderRadius: 'var(--kelani-button-radius)',
        cursor: 'pointer',
        minHeight: RESPONSIVE_SETTINGS_UI.buttonMinHeight,
        width: compact ? 'fit-content' : '100%',
        minWidth: compact ? 128 : undefined,
        maxWidth: '100%',
        margin: compact ? '0 auto' : undefined,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        whiteSpace: 'normal',
        overflowWrap: 'anywhere',
        lineHeight: 1.15,
      }}
    >
      {children}
    </button>
  );
}

export function MilestoneCelebrationModal({
  celebration,
  onShare,
  shareOpen = false,
  sharing = false,
  shareFailed = false, download,
  t,
  weightUnit = WEIGHT_UNITS.KG,
  onClose,
}) {
  if (!celebration?.achievements?.length) return null;

  const hasLevelMilestone = celebration.achievements.some(item => item.type === 'level');
  const liftLabels = {
    Squat: t.squat,
    Bench: t.bench,
    Deadlift: t.deadlift,
    Total: t.total,
  };
  const levelLabels = {
    beginner: t.athleteLevelBeginner,
    intermediate: t.athleteLevelIntermediate,
    advanced: t.athleteLevelAdvanced,
    superhuman: t.athleteLevelSuperhuman, elite: t.athleteLevelElite,
  };

  function achievementLabel(achievement) {
    if (achievement.type === 'level') {
      return t.milestoneNewLevel;
    }
    if (achievement.type === 'strengthMax') return t.strengthMax;
    if (achievement.type === 'eStrengthMax') return t.eStrengthMax;

    return `${liftLabels[achievement.lift] || achievement.lift} ${achievement.type}`;
  }

  function achievementValue(achievement) {
    if (achievement.type === 'level') {
      return levelLabels[achievement.value] || achievement.value;
    }
    if (achievement.type === 'strengthMax' || achievement.type === 'eStrengthMax') {
      const ratioFormat = { minimumFractionDigits: 2, maximumFractionDigits: 2 };
      return `${formatDecimalDisplay(achievement.value, ratioFormat)}x (+${formatDecimalDisplay(achievement.gain, ratioFormat)})`;
    }

    const formatAchievementWeight = formatEstimatedWeightFromKg;
    return `${formatAchievementWeight(achievement.value, weightUnit)} (+${formatAchievementWeight(achievement.gain, weightUnit)})`;
  }

  return (
    <SettingsModal closeLabel={t.close}
      action={<WorkoutShareButton label={t.shareMilestone} disabled={sharing} onClick={onShare} />}
      title={hasLevelMilestone
        ? (t.milestoneLevelTitle)
        : (t.milestoneStrengthTitle)}
      inactive={shareOpen}
      onClose={onClose}
    >
      <DownloadNotice t={t} name={download} />
      {shareFailed && <p role="alert">{t.shareError}</p>}
      <div style={{ fontSize: responsiveFontSize(38), textAlign: 'center', margin: '-4px 0 8px' }}>🎉</div>

      <p style={{
        margin: '0 0 14px',
        color: THEME.text,
        fontSize: responsiveFontSize(14),
        fontWeight: 800,
        lineHeight: 1.4,
        textAlign: 'center',
      }}>
        {t.milestoneIntro}
      </p>

      <div style={{
        display: 'grid',
        gap: 6,
        marginBottom: 14,
      }}>
        {celebration.achievements.map((achievement, index) => (
          <div
            key={`${achievement.type}:${achievement.lift || achievement.value}:${index}`}
            style={{
              display: 'grid',
              gridTemplateColumns: 'minmax(0, 1fr) auto',
              alignItems: 'center',
              gap: 10,
              padding: '5px 2px',
              background: 'transparent',
              border: 'none',
            }}
          >
            <span style={{ color: THEME.text, fontSize: responsiveFontSize(13), fontWeight: 800 }}>
              {achievementLabel(achievement)}
            </span>
            <strong style={{
              color: achievement.type === 'level' ? THEME.yellow : THEME.green,
              fontSize: responsiveFontSize(13),
              textAlign: 'right',
              whiteSpace: 'nowrap',
            }}>
              {achievementValue(achievement)}
            </strong>
          </div>
        ))}
      </div>

    </SettingsModal>
  );
}

export function AboutSupportModals({
  newsOpen,
  t, shareOpen = false, currentVersion, latestVersion, checkStatus,
  checkAutomatically, onCheckAutomaticallyChange, onCheck, onOpenWhatsNew,
  onOpenUpdateLink, isOpen, onClose,
  projectOpen, onProjectOpen, onProjectBack, updateChannel = 'direct',
}) {

  function openLink(url) {
    window.open(url, '_blank', 'noopener,noreferrer');
  }

  const desktop = isDesktopRuntime();
  const facts = desktop ? [] : [
    [t.aboutPackage, 'com.kelani.sbdtracker'],
    [t.aboutSigningSha256, '15d23f2e5ee95ebc2a530b48be6f27dad7a568f722bc819f4571b3470a2ff39d'],
  ];
  const [linkStatus, setLinkStatus] = useState('');
  useEffect(() => { if (!isOpen) setLinkStatus(''); }, [isOpen]);
  async function shareLink() {
    setLinkStatus('busy');
    try {
      setLinkStatus(await shareAppLink());
    } catch (error) {
      setLinkStatus(shareCancelled(error) ? '' : 'error');
    }
  }
  const actions = [
    { label: t.shareKelani, onClick: shareLink, disabled: linkStatus === 'busy' },
    { label: t.emailKelani, onClick: () => openLink('mailto:mburgosfr@gmail.com?subject=Kelani') },
  ];
  const projectLinks = [
    { label: t.githubRepository, onClick: () => openLink('https://github.com/mburgosfr-star/kelani-sbd-tracker') },
    !desktop && {
      label: t.verifyRelease,
      onClick: () => openLink('https://github.com/mburgosfr-star/kelani-sbd-tracker/blob/main/VERIFY.md'),
    },
  ].filter(Boolean);

  return (
    <>
      {isOpen && projectOpen && (
        <SettingsModal back closeLabel={t.back} title={t.projectAndVerification} onClose={onProjectBack} zIndex={660} nested>
          <div style={{ display: 'grid', gap: 14 }}>
            <p style={{ margin: 0 }}>{t.shareCardFooter}</p>
            <p style={{ margin: 0, color: THEME.muted }}>{t.desktopProfileInfo}</p>
            <details className="about-technical">
              <summary>{t.aboutTechnical}</summary>
              <div style={{ display: 'grid', gap: 14 }}>
                {facts.map(([label, value]) => (
                  <div key={label}>
                    <div style={{ color: THEME.muted, fontSize: responsiveFontSize(11), fontWeight: 800, textTransform: 'uppercase' }}>
                      {label}
                    </div>
                    <div style={{
                      color: THEME.text,
                      fontSize: responsiveFontSize(12),
                      fontWeight: 700,
                      lineHeight: 1.4,
                      overflowWrap: 'anywhere',
                      marginTop: 3,
                    }}>{value}</div>
                  </div>
                ))}
                <div className="kelani-button-grid">
                  {projectLinks.map(item => (
                    <SupportActionButton key={item.label} onClick={item.onClick}>
                      {item.label}
                    </SupportActionButton>
                  ))}
                </div>
              </div>
            </details>
          </div>
        </SettingsModal>
      )}

      {isOpen && (
        <UpdatesSettingsModal
          t={t}
          title={t.appName}
          updateChannel={updateChannel}
          currentVersion={currentVersion}
          latestVersion={latestVersion}
          checkStatus={checkStatus}
          checkAutomatically={checkAutomatically}
          onCheckAutomaticallyChange={onCheckAutomaticallyChange}
          onCheck={onCheck}
          onOpenWhatsNew={onOpenWhatsNew}
          onOpenLink={onOpenUpdateLink}
          onClose={onClose}
          inactive={projectOpen || shareOpen || newsOpen}
        >
          <div className="kelani-button-grid about-actions">
            <button type="button" data-kelani-button-size="contextual" onClick={onProjectOpen}>
              {t.projectAndVerification}
            </button>
            {actions.map(item => (
              <button key={item.label} type="button" data-kelani-button-size="contextual" disabled={item.disabled} onClick={item.onClick}>
                {item.label}
              </button>
            ))}
            <button type="button" className="support-kelani" data-kelani-button-size="contextual" onClick={() => openLink('https://github.com/sponsors/mburgosfr-star?frequency=one-time')}>
              {t.supportKelani}
            </button>
            {updateChannel === 'play' && (
              <button type="button" className="rate-kelani" data-kelani-button-size="contextual"
                onClick={() => openLink(GOOGLE_PLAY_URL)}>
                {t.rateKelani}
              </button>
            )}
          </div>
          {linkStatus === 'copied' && <p role="status">{t.appLinkCopied}</p>}
          {linkStatus === 'error' && <p role="alert">{t.shareError} <a href={KELANI_DOWNLOAD_URL} target="_blank" rel="noopener noreferrer">{KELANI_DOWNLOAD_URL}</a></p>}
        </UpdatesSettingsModal>
      )}
    </>
  );
}

export function WeightUnitSection({ weightUnit, setWeightUnit, weightRounding, setWeightRounding, weightLimits, setWeightLimits, bodyWeight, t }) {
  const [isEditing, setIsEditing] = useState(false);
  const [editingLimits, setEditingLimits] = useState(false);
  const normalizedWeightUnit = normalizeWeightUnit(weightUnit);
  const rounding = normalizeWeightRounding(weightRounding);
  const roundingLabel = rounding.training === rounding.meet
    ? formatDecimalDisplay(rounding.training)
    : `${formatDecimalDisplay(rounding.training)} / ${formatDecimalDisplay(rounding.meet)}`;
  const unitLabel = normalizedWeightUnit === WEIGHT_UNITS.LB
    ? t.weightUnitLb
    : t.weightUnitKg;

  return (
    <>
      <SettingsCard
        label={t.weightsSettingsTitle} tone="training"
        detail={`${unitLabel} · ${roundingLabel}`}
        onAction={() => setIsEditing(true)}
      />

      {isEditing && (
        <SettingsModal closeLabel={t.close}
          inactive={editingLimits} title={t.weightsSettingsTitle}
          onClose={() => setIsEditing(false)}
        >
          <h4 style={{ margin: '0 0 10px' }}>{t.weightUnit}</h4>
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(2, minmax(0, 140px))',
            justifyContent: 'center',
            gap: 10,
          }}>
            {[WEIGHT_UNITS.KG, WEIGHT_UNITS.LB].map(unit => (
              <button
                type="button"
                key={unit}
                aria-pressed={normalizedWeightUnit === unit}
                data-kelani-button-layout="selection"
                onClick={() => {
                  setWeightUnit(unit);
                }}
                style={{
                  ...selectionModalButtonStyle(),
                  margin: '0 auto',
                  width: '100%', minWidth: 0, boxSizing: 'border-box',
                }}
              >
                {unit === WEIGHT_UNITS.KG ? t.weightUnitKg : t.weightUnitLb}
              </button>
            ))}
          </div>
          <h4 style={{ margin: '20px 0 10px' }}>{t.automaticWeightRounding}</h4>
          {rounding.training !== rounding.meet && <p style={{ margin: '0 0 10px' }}>
            {t.weightRoundingExisting.replace('{training}', formatDecimalDisplay(rounding.training)).replace('{meet}', formatDecimalDisplay(rounding.meet))}
          </p>}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 140px))', gap: 10, justifyContent: 'center' }}>
            {[0.5, 2.5].map(step => <button key={step} type="button" data-kelani-button-layout="selection"
              aria-pressed={rounding.training === step && rounding.meet === step}
              style={{ ...selectionModalButtonStyle(),
                width: '100%', minWidth: 0, boxSizing: 'border-box', margin: '0 auto' }}
              onClick={() => setWeightRounding?.(uniformWeightRounding(step))}>
              {formatDecimalDisplay(step)} kg
            </button>)}
          </div>
          <p style={{ lineHeight: 1.4 }}>{t.weightRoundingHelp}</p>
          <div className="kelani-button-grid" style={{ marginTop: 14 }}>
            <button type="button" style={{ ...selectionModalButtonStyle(), width: '100%', minWidth: 0, boxSizing: 'border-box', margin: 0 }}
              onClick={() => { setEditingLimits(true); }}>{t.weightLimitsAction}</button>
          </div>
        </SettingsModal>
      )}
      {editingLimits && <SettingsModal nested zIndex={660}>
        <WeightLimitsEditor value={weightLimits} onSave={setWeightLimits} onClose={() => setEditingLimits(false)}
          bodyWeight={bodyWeight} weightUnit={normalizedWeightUnit} t={t} buttonStyle={compactModalActionButtonStyle} />
      </SettingsModal>}
    </>
  );
}





export function BodyDataSection({ bodyData, onSave, t, weightUnit = WEIGHT_UNITS.KG }) {
  const inputs = useRef({});
  const previous = bodyData || {};
  const [isEditing, setIsEditing] = useState(false);
  const [saveNotice, setSaveNotice] = useState(null);
  const [form, setForm] = useState({
    bodyWeight: '',
    bodyFat: '',
    bodyWater: '',
    visceralFat: '',
    physiqueRating: '',
  });

  useEffect(() => {
    if (!saveNotice) return;
    const id = window.setTimeout(() => setSaveNotice(null), 1800);
    return () => window.clearTimeout(id);
  }, [saveNotice]);

  function openEdit() {
    setForm({
      bodyWeight: '',
      bodyFat: '',
      bodyWater: '',
      visceralFat: '',
      physiqueRating: '',
      boneMass: '',
    });
    setIsEditing(true);
  }

  function updateField(field, value) {
    setForm(prev => ({ ...prev, [field]: value }));
  }

  function isWeightMassField(field) {
    return field === 'bodyWeight';
  }

  function enteredValue(field) {
    const entered = toOptionalNumber(form[field]);
    if (entered === null) return null;

    return isWeightMassField(field)
      ? displayWeightToKg(entered, weightUnit)
      : entered;
  }

  function placeholderValue(field) {
    const previousValue = previous[field];
    if (!previousValue) return '';

    return isWeightMassField(field)
      ? formatWeightValue(kgToDisplayWeight(previousValue, weightUnit), weightUnit, { body: true })
      : String(previousValue);
  }

  function finalValue(field) {
    const entered = enteredValue(field);
    if (entered !== null) return entered;
    return previous[field] || null;
  }

  function handleSave() {
    if (Object.values(inputs.current).some(input => input && !input.reportValidity())) return;
    if (!Object.values(form).some(Boolean)) {
      setIsEditing(false);
      return;
    }
    const bodyWeight = finalValue('bodyWeight');
    const bodyFat = finalValue('bodyFat');
    const leanMass = calculateLeanMassEstimate(bodyWeight, bodyFat) || previous.leanMass || null;

    const nextData = {
      bodyWeight,
      bodyFat,
      bodyWater: finalValue('bodyWater'),
      visceralFat: finalValue('visceralFat'),
      leanMass,
      physiqueRating: finalValue('physiqueRating'),
    };

    const hasAnyValue = Object.values(nextData).some(value => value !== null);
    if (!hasAnyValue) return;

    onSave(nextData);
    setIsEditing(false);
    setSaveNotice(t.bodyDataUpdated);
  }

  const fields = [
    { key: 'bodyWeight', label: t.bodyweight, unit: normalizeWeightUnit(weightUnit) },
    { key: 'bodyFat', label: t.bodyFatPercent, unit: '%' },
    { key: 'bodyWater', label: t.bodyWaterPercent, unit: '%' },
    { key: 'visceralFat', label: t.visceralFatRating },
    { key: 'physiqueRating', label: t.physiqueRating },
  ];

  return (
    <>
      <Toast message={saveNotice} />

      <SettingsCard label={t.updateBodyData} tone="data" onAction={openEdit} />

      {isEditing && (
        <SettingsModal
          title={t.updateBodyData}
          closeLabel={t.close}
          onClose={handleSave}
        >
          {fields.map(field => (
            <div className="body-data-row" key={field.key}>
              <label htmlFor={`body-data-${field.key}`}>
                {field.label}
              </label>

              <div className="kelani-body-data-field" data-testid={`body-data-field-${field.key}`} style={{
                '--kelani-field-focus-color': THEME.primary,
                display: 'grid', gridTemplateColumns: field.unit ? 'minmax(0, 1fr) auto' : 'minmax(0, 1fr)',
                alignItems: 'center', gap: 8, padding: '0 10px', minWidth: 0, fontSize: 'inherit',
              }}>
                <input
                  id={`body-data-${field.key}`}
                  ref={input => { inputs.current[field.key] = input; }}
                  min="0.000001" max={field.unit === '%' ? 100 : undefined}
                  type="number" inputMode="decimal" step="any"
                  aria-describedby={field.unit ? `body-data-unit-${field.key}` : undefined}
                  value={form[field.key]}
                  onChange={e => updateField(field.key, e.target.value)}
                  placeholder={placeholderValue(field.key)}
                />
                {field.unit && (
                  <span id={`body-data-unit-${field.key}`} style={{
                    color: THEME.text, lineHeight: 1.2, whiteSpace: 'nowrap', pointerEvents: 'none',
                  }}>
                    {field.unit}
                  </span>
                )}
              </div>
            </div>
          ))}
        </SettingsModal>
      )}
    </>
  );
}

export function RestSoundOutput({ t, plugin = RestTimerAlarm }) {
  const [output, setOutput] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  useEffect(() => {
    let active = true;
    plugin.ensureChannel().then(result => {
      if (!active) return;
      if (result?.output === 'media' || result?.output === 'alarm') setOutput(result.output);
      else setError(true);
    }).catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, [plugin]);

  async function changeOutput(value) {
    setSaving(true);
    setError(false);
    try {
      await plugin.setSoundOutput({ output: value });
      setOutput(value);
    } catch {
      setError(true);
    } finally {
      setSaving(false);
    }
  }

  const hintId = React.useId();
  return <div style={{ marginBottom: 14 }}>
    <h4>{t.restSoundOutput}</h4>
    <div className="route-options" role="group" aria-label={t.restSoundOutput}>
      {['alarm', 'media'].map(value => (
        <button key={value} type="button" data-kelani-button-size="contextual"
          style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 7 }}
          aria-pressed={output === value} disabled={!output || saving}
          aria-describedby={output === value ? hintId : undefined}
          onClick={() => { if (output !== value) changeOutput(value); }}>
          <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor"
            strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            {value === 'alarm'
              ? <path d="M6 9a6 6 0 0 1 12 0c0 5 2 6 2 8H4c0-2 2-3 2-8M10 20q2 3 4 0" />
              : <path d="M3 16v-4a9 9 0 0 1 18 0v4M3 14h4v7H5a2 2 0 0 1-2-2zM21 14h-4v7h2a2 2 0 0 0 2-2z" />}
          </svg>
          {value === 'alarm' ? t.restSoundAlarm : t.restSoundMedia}
        </button>
      ))}
    </div>
    <div id={hintId} aria-live="polite" style={{ color: THEME.muted, fontSize: 14, marginTop: 6 }}>
      {output && (output === 'media' ? t.restSoundMediaHint : t.restSoundAlarmHint)}
    </div>
    {error && <div role="alert">{t.restSoundError}</div>}
  </div>;
}

export function RestDurationSection({ t, values, onChange,
  soundPlugin = Capacitor.getPlatform() === 'android' ? RestTimerAlarm : null }) {
  const [open, setOpen] = useState(false);
  return <>
    <SettingsCard label={t.restTimerSettings} onAction={() => setOpen(true)} />
    {open && <SettingsModal closeLabel={t.close} title={t.restTimerSettings} onClose={() => setOpen(false)}>
      {soundPlugin && <RestSoundOutput t={t} plugin={soundPlugin} />}
      <h4>{t.restDurationTitle}</h4>
      {Object.keys(REST_DURATION_DEFAULTS).map(key => <label key={key} style={{display:'flex', alignItems:'center', justifyContent:'space-between', gap:8, marginBottom:6}}>
        {t['restDuration_' + key]}
        <select className="rest-duration-select" value={values[key] ?? REST_DURATION_DEFAULTS[key]} onChange={event => {
          const value = Number(event.target.value);
          onChange(previous => normalizeRestDurations({...previous, [key]:value}));
        }}>
          {REST_DURATION_CHOICES.map(n => <option value={n} key={n}>{Math.floor(n / 60)}:{String(n % 60).padStart(2, '0')}</option>)}
        </select>
      </label>)}
      <RestTimeSection t={t} />
    </SettingsModal>}
  </>;
}

function RestAlertsButton({ t, onClick }) {
  return <button type="button" className="settings-panel-link" aria-haspopup="dialog" onClick={onClick}>
    <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinejoin="round" strokeLinecap="round">
      <path d="M6 9a6 6 0 0 1 12 0c0 5 2 6 2 8H4c0-2 2-3 2-8M10 20q2 3 4 0" />
    </svg>
    <span>{t.restTimerAlerts}</span>
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m9 6 6 6-6 6" /></svg>
  </button>;
}

function RestTimeSection({ t }) {
  return isDesktopRuntime() ? <DesktopRestTimeSection t={t} /> : <MobileRestTimeSection t={t} />;
}

export function DesktopRestTimeSection({ t }) {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState('');
  async function testAlert() {
    try {
      await getDesktopBridge().testNotification({ title: t.restTimerDone, body: t.restTimerDoneMessage });
      setStatus(t.desktopNotificationSent);
    } catch {
      setStatus(t.restTimerTestFailedToSchedule);
    }
  }
  return (
    <>
      <RestAlertsButton t={t} onClick={() => setOpen(true)} />
      {open && <SettingsModal back closeLabel={t.back} zIndex={660} title={t.restTimerAlerts} onClose={() => setOpen(false)}>
        <p style={{ textAlign: 'center', lineHeight: 1.4 }}>{t.desktopTimerHelp}</p>
        <p role="status" style={{ textAlign: 'center' }}>{status}</p>
        <div className="kelani-button-grid">
          <button type="button" style={{ ...compactModalActionButtonStyle('primary', '0'), flex: '0 1 auto', minWidth: 0, whiteSpace: 'normal', overflowWrap: 'anywhere' }} onClick={testAlert}>{t.desktopTestNotification}</button>
        </div>
      </SettingsModal>}
    </>
  );
}

function MobileRestTimeSection({ t }) {
  const [showAlertHelp, setShowAlertHelp] = useState(false);
  const [alertStatus, setAlertStatus] = useState(null);
  const [alertTestStatus, setAlertTestStatus] = useState(null);
  const [alertTestNow, setAlertTestNow] = useState(Date.now());

  async function handleCheckAlerts() {
    const status = await checkRestTimerAlertReadiness(t);
    setAlertStatus(status);
    setShowAlertHelp(true);
  }

  async function handleOpenDoNotDisturbSettings() {
    try {
      await DeviceAlertStatus.openDoNotDisturbSettings();
    } catch (e) {}
  }

  const refreshAlertTestStatus = useCallback(async () => {
    if (!Capacitor.isNativePlatform()) return;

    try {
      setAlertTestStatus(await RestTimerAlarm.getTestStatus());
      setAlertTestNow(Date.now());
    } catch (error) {
      console.error('Could not read rest timer test status', error);
    }
  }, []);

  async function handleTestAlert() {
    const targetAt = Date.now() + REST_TIMER_TEST_DELAY_MS;

    try {
      await scheduleNativeRestTimerAlarmWithPermissions({
        nativeRequest: {
          id: REST_TIMER_TEST_NOTIFICATION_ID,
          at: targetAt,
          title: t.restTimerTestNotificationTitle,
          body: t.restTimerTestNotificationBody,
        },
        scheduleAlarm: request => RestTimerAlarm.scheduleTest(request),
      });
      await refreshAlertTestStatus();
    } catch (error) {
      console.error('Could not schedule rest timer test', error);
      setAlertTestStatus({ error: true });
    }
  }

  useEffect(() => {
    if (!showAlertHelp || !Capacitor.isNativePlatform()) return undefined;

    const refresh = () => {
      refreshAlertTestStatus();
    };
    const refreshWhenVisible = () => {
      if (!document.hidden) refresh();
    };

    refresh();
    const intervalId = window.setInterval(refresh, 1000);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refreshWhenVisible);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refreshWhenVisible);
    };
  }, [showAlertHelp, refreshAlertTestStatus]);

  const channelStatus = alertStatus?.channel || null;
  const doNotDisturbStatus = alertStatus?.doNotDisturb || null;
  const onOffStatus = value => value === true
    ? (t.restTimerStatusOn)
    : value === false
      ? (t.restTimerStatusOff)
      : (t.restTimerStatusUnknown);
  const permissionStatusLabel = value => value === 'granted'
    ? (t.restTimerStatusAllowed)
    : ['denied', 'prompt', 'prompt-with-rationale'].includes(value)
      ? (t.restTimerStatusBlocked)
      : (t.restTimerStatusUnknown);
  const diagnosticStatusColor = value => value === true
    ? THEME.primary
    : value === false
      ? THEME.red
      : THEME.muted;
  const doNotDisturbLabel = {
    all: t.restTimerDndOff,
    priority: t.restTimerDndPriority,
    alarms: t.restTimerDndAlarms,
    none: t.restTimerDndNone,
    unknown: t.restTimerStatusUnknown,
  }[doNotDisturbStatus?.filter || 'unknown'];
  const alertTestKind = alertTestStatus?.error === true
    ? 'error'
    : classifyRestTimerTestStatus(alertTestStatus);
  const alertTestSecondsRemaining = Math.max(
    0,
    Math.ceil((Number(alertTestStatus?.targetAt || alertTestStatus?.at) - alertTestNow) / 1000)
  );
  const alertTestMessage = {
    scheduled: t.restTimerTestScheduled
      .replace('{seconds}', alertTestSecondsRemaining),
    delivered: t.restTimerTestDelivered,
    'not-delivered': t.restTimerTestNotDelivered,
    error: t.restTimerTestFailedToSchedule,
  }[alertTestKind];

  return (
    <>
      <RestAlertsButton t={t} onClick={handleCheckAlerts} />

      {showAlertHelp && (
        <SettingsModal back closeLabel={t.back}
          zIndex={660}
          title={t.restTimerAlerts}
          onClose={() => setShowAlertHelp(false)}
        >
          <div data-dialog-body-text="true" style={{
            color: THEME.text,
            fontSize: 13,
            fontWeight: 700,
            lineHeight: 1.35,
            marginBottom: 4
          }}>
            {t.restTimerHelp}
          </div>

          <div data-dialog-body-text="true" style={{
            color: THEME.muted,
            fontSize: 12,
            fontWeight: 700,
            lineHeight: 1.3,
            marginBottom: alertStatus ? 10 : 12
          }}>
            {t.restTimerXiaomiHelp}
          </div>

          {alertStatus?.native === true && (
            <div data-dialog-body-text="true" style={{
              display: 'grid',
              gridTemplateColumns: '1fr auto',
              gap: '4px 10px',
              color: THEME.muted,
              fontSize: 12,
              fontWeight: 800,
              marginBottom: 12
            }}>
              <span>{t.restTimerNotificationsLabel}</span>
              <strong style={{ color: alertStatus.display === 'granted' ? THEME.primary : THEME.red }}>
                {permissionStatusLabel(alertStatus.display)}
              </strong>
              <span>{t.restTimerExactAlarmsLabel}</span>
              <strong style={{ color: alertStatus.exactAlarm === 'granted' ? THEME.primary : THEME.muted }}>
                {permissionStatusLabel(alertStatus.exactAlarm)}
              </strong>
              <span>{t.restTimerChannelLabel}</span>
              <strong style={{ color: diagnosticStatusColor(channelStatus?.found) }}>
                {channelStatus?.found === true
                  ? (t.restTimerStatusOn)
                  : channelStatus?.found === false
                    ? (t.restTimerStatusMissing)
                    : (t.restTimerStatusUnknown)}
              </strong>
              <span>{t.restTimerSoundLabel}</span>
              <strong style={{ color: diagnosticStatusColor(channelStatus?.soundEnabled) }}>
                {onOffStatus(channelStatus?.soundEnabled)}
              </strong>
              <span>{t.restTimerVibrationLabel}</span>
              <strong style={{ color: diagnosticStatusColor(channelStatus?.vibrationEnabled) }}>
                {onOffStatus(channelStatus?.vibrationEnabled)}
              </strong>
              <span>{t.restTimerImportanceLabel}</span>
              <strong style={{ color: diagnosticStatusColor(channelStatus?.importanceSufficient) }}>
                {channelStatus?.importance ?? (t.restTimerStatusUnknown)}
              </strong>
              <span>{t.restTimerDndLabel}</span>
              <strong style={{ color: doNotDisturbStatus?.active === true ? THEME.red : doNotDisturbStatus?.active === false ? THEME.primary : THEME.muted }}>
                {doNotDisturbLabel}
              </strong>
            </div>
          )}

          {doNotDisturbStatus?.active === true && (
            <div data-dialog-body-text="true" style={{
              padding: 8,
              borderRadius: 8,
              border: `2px solid ${THEME.red}`,
              color: THEME.red,
              fontSize: 12,
              fontWeight: 800,
              lineHeight: 1.3,
              marginBottom: 12
            }}>
              {t.restTimerDndWarning}
            </div>
          )}

          {alertStatus?.native === false && (
            <div data-dialog-body-text="true" style={{
              padding: 8,
              borderRadius: 8,
              border: `2px solid ${THEME.border}`,
              color: THEME.muted,
              fontSize: 12,
              fontWeight: 800,
              lineHeight: 1.3,
              marginBottom: 12
            }}>
              {t.restTimerOpenAndroidApp}
            </div>
          )}

          {alertTestMessage && (
            <div data-dialog-body-text="true" style={{
              color: alertTestKind === 'delivered'
                ? THEME.primary
                : alertTestKind === 'scheduled'
                  ? THEME.text
                  : THEME.red,
              fontSize: 12,
              fontWeight: 800,
              lineHeight: 1.3,
              textAlign: 'center',
              marginBottom: 12
            }}>
              {alertTestMessage}
            </div>
          )}

          <div className="kelani-button-grid">
            {alertStatus?.native === true && doNotDisturbStatus?.available === true && (
              <button
                onClick={handleOpenDoNotDisturbSettings}
                style={{
                  ...compactModalActionButtonStyle('primary', '0 auto'),
                  justifySelf: 'center',
                }}
              >
                {t.restTimerOpenDndSettings}
              </button>
            )}
            {alertStatus?.native === true && (
              <button
                onClick={handleTestAlert}
                disabled={alertTestKind === 'scheduled'}
                style={{
                  ...compactModalActionButtonStyle('primary', '0 auto'),
                  justifySelf: 'center',
                  cursor: alertTestKind === 'scheduled' ? 'default' : 'pointer'
                }}
              >
                {t.restTimerTestAlert}
              </button>
            )}
            <button
              onClick={handleCheckAlerts}
              style={{
                width: '100%',
                padding: 10,
                fontSize: 14,
                fontWeight: 800,
                borderRadius: 'var(--kelani-button-radius)',
                cursor: 'pointer'
              }}
            >
              {t.check}
            </button>

          </div>
        </SettingsModal>
      )}
    </>
  );
}



export function selectionModalButtonStyle() {
  return {
    display: 'block',
    width: 'fit-content',
    minWidth: 128,
    maxWidth: '100%',
    minHeight: RESPONSIVE_SETTINGS_UI.buttonMinHeight,
    padding: 12,
    fontSize: RESPONSIVE_SETTINGS_UI.buttonFontSize,
    fontWeight: 700,
    cursor: 'pointer',
    margin: '0 auto 6px'
  };
}

function LanguageSection({ language, setLanguage, t }) {
  const [isEditing, setIsEditing] = useState(false);

  const languageNames = {
    nl: t.languageDutch,
    en: t.languageEnglish,
    ca: t.languageCatalan,
  };

  return (
    <>
      <SettingsCard
        label={t.language}
        detail={languageNames[language]}
        onAction={() => setIsEditing(true)}
      />

      {isEditing && (
        <SettingsModal closeLabel={t.close}
          title={t.changeLanguage}
          onClose={() => setIsEditing(false)}
        >
          <div className="kelani-button-grid">
            {['ca', 'en', 'nl'].map(l => (
              <button
                type="button"
                key={l}
                aria-pressed={language === l}
                onClick={() => {
                  setLanguage(l);
                  setIsEditing(false);
                }}
                style={selectionModalButtonStyle()}
              >
                {languageNames[l]}
              </button>
            ))}
          </div>
        </SettingsModal>
      )}
    </>
  );
}

function getTrainingModelShortLabel(model) {
  return isSmartTrainingModel(model) ? 'Smart' : 'Classic';
}

function ModelSection({ trainingModel, switchToSmart, switchBlocked, t }) {
  const [isEditing, setIsEditing] = useState(false);
  const currentModel = normalizeTrainingModel(trainingModel);

  if (isSmartTrainingModel(currentModel)) return null;

  return (
    <>
      <SettingsCard
        label={t.trainingModelLabel} tone="training" wide
        detail={getTrainingModelShortLabel(currentModel)}
        onAction={() => setIsEditing(true)}
      />

      {isEditing && (
        <SettingsModal closeLabel={t.close}
          title={t.switchToSmartTitle}
          onClose={() => setIsEditing(false)}
        >
          <p style={{ margin: '0 0 14px', color: THEME.text, lineHeight: 1.45, textAlign: 'center' }}>
            {t.switchToSmartText}
          </p>
          {switchBlocked && (
            <p style={{ margin: '0 0 14px', color: THEME.red, fontWeight: 800, lineHeight: 1.4, textAlign: 'center' }}>
              {t.switchToSmartBlocked}
            </p>
          )}
          <button
            type="button"
            disabled={switchBlocked}
            onClick={() => {
              if (switchBlocked) return;
              switchToSmart();
              setIsEditing(false);
            }}
            style={{
              ...compactModalActionButtonStyle('primary', '0 auto'),
              opacity: switchBlocked ? 0.45 : 1,
              cursor: switchBlocked ? 'not-allowed' : 'pointer',
            }}
          >
            {t.switchToSmartAction}
          </button>
        </SettingsModal>
      )}
    </>
  );
}

function NewCycleModal({ prs, onStart, t, weightUnit = WEIGHT_UNITS.KG }) {
  return (
    <SettingsModal zIndex={200} title={t.cycleCompleted}>
        <p style={{ color: THEME.muted, fontSize: 14, margin: '0 0 20px', textAlign: 'center' }}>
          {t.newCycleWeights}
        </p>
        <div style={{
          background: THEME.card,
          border: `2px solid ${THEME.border}`,
          color: THEME.text,
          borderRadius: 8,
          padding: 12,
          marginBottom: 20
        }}>
          {LIFT_ORDER.map(lift => (
            <div
              key={lift}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                padding: '4px 0',
                fontSize: 14
              }}
            >
              <span style={{ color: THEME.text, fontWeight: 700 }}>
                {liftLabel(lift, t)} {t.e1RM}
              </span>
              <span style={{ fontWeight: 700 }}>{prs[lift] ? formatEstimatedWeightFromKg(prs[lift], weightUnit) : '-'}</span>
            </div>
          ))}
        </div>

        <div className="kelani-button-grid">
          <button type="button" onClick={onStart} style={actionButtonColors('primary')}>{t.startNewCycle}</button>
        </div>
    </SettingsModal>
  );
}

function getWorkoutWeightAdjustment(set, t) {
  if (set.weightLimitUnavailable) return null;
  const weight = Number(set.weight);
  if (set.weightLimitPrescription) {
    return { label: t.weightLimitAdjusted, increase: weight > Number(set.weightLimitPrescription.weight) };
  }
  const originalWeight = Number(set.originalWeight ?? weight);
  if (set.adjustedFromFailedSet || set.adjustedFromOriginal || weight !== originalWeight) {
    return { label: t.workoutWeightAdjusted, increase: weight > originalWeight };
  }
  if (set.returnOriginalWeight > weight) return { label: t.liftLoadTitle, increase: false };
  return null;
}

function getPlateCalculatorWeightLimitNote(set, t, weightUnit) {
  const original = set.weightLimitPrescription;
  if (set.weightLimitUnavailable) return null;
  if (set.returnOriginalWeight > set.originalWeight) {
    const load = t.plateCalculatorLoadChange
      .replace('{original}', formatWeightFromKg(set.returnOriginalWeight, weightUnit))
      .replace('{adjusted}', formatWeightFromKg(set.originalWeight, weightUnit));
    if (!original) return load;
    const limit = t.plateCalculatorCappedPlan
      .replace('{weight}', formatWeightFromKg(set.returnOriginalWeight, weightUnit))
      .replace('{reps}', set.plannedReps ?? set.reps);
    return limit + ' ' + load;
  }
  if (!original) return null;
  if (!(original.weight > set.weight) || !t.plateCalculatorLimitWeightChange) return t.weightLimitAdjusted;

  const weightChange = t.plateCalculatorLimitWeightChange
    .replace('{original}', formatWeightFromKg(original.weight, weightUnit))
    .replace('{adjusted}', formatWeightFromKg(set.weight, weightUnit));
  const targetReps = set.plannedReps ?? set.reps;
  if (!(original.reps > 0 && targetReps > original.reps) || set.failed || set.skipped) return weightChange;

  if (set.weightLimitRepCapped && set.weight > 0) {
    const estimate = estimateCompensatedReps(original, set.weight);
    if (estimate > targetReps) {
      return weightChange + ' ' + t.plateCalculatorRepCap
        .replace('{original}', original.reps)
        .replace('{estimate}', estimate)
        .replace('{limit}', targetReps);
    }
  }
  const repsChange = t.plateCalculatorLimitRepsChange
    .replace('{original}', original.reps)
    .replace('{adjusted}', targetReps);
  return `${weightChange} ${repsChange}`;
}

function getWorkoutRepsAdjustment(set, t) {
  if (set.failed || set.skipped || !(set.reps > 0)) return null;
  if (set.reps > set.plannedReps) return { label: t.workoutRepsIncreased, increase: true };
  if (set.reps < set.plannedReps) return { label: t.workoutRepsAdjusted, increase: false };
  if (set.reps > set.weightLimitPrescription?.reps) return { label: t.workoutRepsIncreased, increase: true };
  return null;
}

function getWorkoutSetStatusColor(set, adjustment) {
  if (set.skipped || (set.done && set.failed)) return FAILED_SET_COLOR;
  return adjustment ? ADJUSTED_SET_COLOR : undefined;
}

function getSkippedSetMessage(set, t) {
  if (set?.labelKey === 'opener') {
    return t.openerSkippedWithLoweredPlan;
  }

  if (set?.labelKey === 'secondAttempt') {
    return t.secondAttemptSkippedWithLoweredPlan;
  }

  if (set?.labelKey === 'thirdAttempt') {
    return t.thirdAttemptSkipped;
  }

  return null;
}

function hasActionAfterMainLift(workout, liftIndex) {
  const hasAction = set => set.done || set.failed || set.skipped;
  return (workout.lifts || []).some((block, index) => index > liftIndex &&
    [...(block.warmups || []), ...(block.sets || [])].some(hasAction)) ||
    (workout.accessories || []).some(accessory =>
      ['done', 'failed', 'skipped'].some(key => (accessory[key] || []).some(Boolean)));
}

function editOpenGroup(entries, change, kg, reps, weightChanged = true) {
  const open = entries.filter(({ set }) => !set.done && !set.skipped);
  open.forEach(({ index }, position) => {
    if (position === 0 && reps != null) change(index, kg, reps);
    else if (weightChanged) change(index, kg);
  });
}

export function BackoffGroup({ trainingMax, allowReps = true, sequential = false, entries, workSetPosition, activeIndex, isReadOnly, compactGrid = false, showPhaseTags = false, onToggle, onEditAll, onRestoreAll, onMarkFailed, renderTimer, t, weightUnit = WEIGHT_UNITS.KG, lift, benchPressVariant = 'standard' , onShowPlateCalculator, onToggleWeightLimit, workoutCompleted = false, hasLaterSetAction = false }) {
  const [editing, setEditing] = useState(false);
  const firstSet = entries?.[0]?.set || {};
  const firstOpenEntry = entries.find(({ set }) => !set.done && !set.skipped) || entries[0];
  const editableSet = firstOpenEntry?.set || firstSet;
  const latestActionEntry = [...(entries || [])]
    .reverse()
    .find(({ set }) => set.done || set.failed || set.skipped);
  const failedEntry = latestActionEntry?.set?.failed || latestActionEntry?.set?.skipped
    ? latestActionEntry
    : null;
  if (!entries?.length) return null;
  function handleEditClick(event) {
    event.stopPropagation();
    setEditing(true);
  }

  const timerNode = entries
    .map(({ index }) => renderTimer?.(index))
    .find(Boolean);

  const isGroupComplete = entries.every(({ set }) => set.done || set.skipped);
  const isActiveGroup = activeIndex >= 0;

  const actions = !isActiveGroup || isGroupComplete || isReadOnly ? null : editing ? (
    <SetEditor group weight={editableSet.weight} reps={allowReps ? editableSet.reps : null}
      {...{ compactGrid, weightUnit, lift, benchPressVariant, t }} close={() => setEditing(false)} onChange={onEditAll} />
  ) : (
    <div
      data-testid="workout-set-group-action-grid"
      style={workoutActionGridStyle(3, compactGrid)}
    >
      <SetActionButton
        caption={t.actionEdit} title={t.edit}
        disabled={isReadOnly}
        borderColor={THEME.primary}
        onClick={handleEditClick}
      >
        <WorkoutActionIcon type="edit" />
      </SetActionButton>

      <SetActionButton
        caption={t.actionRestore} title={t.restoreOriginalWeight}
        disabled={isReadOnly}
        borderColor="#f39c12"
        onClick={e => {
          e.stopPropagation();
          onRestoreAll();
        }}
      >
        <WorkoutActionIcon type="restore" />
      </SetActionButton>

      <SetActionButton
        caption={t.actionSkip} title={t.markSetFailed}
        disabled={isReadOnly}
        borderColor={FAILED_SET_COLOR}
        onClick={e => {
          e.stopPropagation();
          if (firstOpenEntry) onMarkFailed(firstOpenEntry.index);
        }}
      >
        <WorkoutActionIcon type="failed" />
      </SetActionButton>
    </div>
  );

  const feedbackMessage = failedEntry && (
    failedEntry.set.skipped
      ? getSkippedSetMessage(failedEntry.set, t)
      : getFailedSetFeedbackMessage(failedEntry.set, t) || t.failedSetSkippedFeedback
  );
  const feedback = feedbackMessage && !workoutCompleted && !hasLaterSetAction ? (
    <div style={{
      marginTop: 8,
      padding: '7px 9px',
      gridColumn: compactGrid ? '1 / -1' : undefined,
      order: compactGrid ? 1 : undefined,
      border: `2px solid ${FAILED_SET_COLOR}`,
      borderRadius: 8,
      color: '#ffffff',
      background: FAILED_SET_BACKGROUND,
      fontSize: 12,
      fontWeight: 800,
      lineHeight: 1.3,
      textAlign: 'center',
    }}>
      {feedbackMessage}
    </div>
  ) : null;

  return (
    <div
      data-testid="workout-set-group"
      style={compactGrid ? {
        display: 'contents',
      } : {
        padding: `4px ${RESPONSIVE_WORKOUT_UI.rowPaddingX}`,
        marginBottom: 4,
      }}
    >
      <div
        data-testid="workout-set-group-grid"
        style={compactGrid ? {
          display: 'contents',
        } : {
          display: 'grid',
          gridTemplateColumns: WORKOUT_CIRCLE_ITEM_GRID_TEMPLATE,
          columnGap: RESPONSIVE_WORKOUT_UI.circleColumnGap,
          rowGap: RESPONSIVE_WORKOUT_UI.circleGap,
          marginTop: 0,
        }}
      >
        {entries.map(({ set, index }) => {
          const setDisplayPct = formatWorkoutSetPercentDisplay(set, trainingMax);
          const setWeightText = `${formatWorkoutWeightFromKg(
            set.weight,
            weightUnit,
            t,
            lift,
            benchPressVariant
          )}${set.perSide ? ` ${t.perSideSuffix}` : ''}`;
          const canShowPlateCalculator = Boolean(onShowPlateCalculator && !set.perSide && !set.weightLimitUnavailable);
          const weightLimitNote = getPlateCalculatorWeightLimitNote(set, t, weightUnit);
          const weightAdjustment = getWorkoutWeightAdjustment(set, t);
          const repsAdjustment = getWorkoutRepsAdjustment(set, t);
          const plateCalculatorLabel = `${t.plateCalculatorTitle}: ${setWeightText}${weightAdjustment ? `. ${weightAdjustment.label}` : ''}`;
          const toggleWeightLimit = (!sequential || index === activeIndex) && (set.weightLimitPrescription || set.weightLimitDisabled) && !isReadOnly
            ? onToggleWeightLimit ? () => onToggleWeightLimit(index) : null : null;
          const labelColor = getWorkoutSetStatusColor(set, weightAdjustment || repsAdjustment);
          const circleColor = labelColor ?? getLiftThemeColor(lift);
          const setDescription = (
            <WorkoutWeightCalculatorTrigger
              onShowPlateCalculator={canShowPlateCalculator ? onShowPlateCalculator : null}
              weightKg={set.weight}
              adjustmentNote={weightLimitNote}
              onToggleWeightLimit={toggleWeightLimit}
              weightLimitDisabled={Boolean(set.weightLimitDisabled)}
              label={plateCalculatorLabel}
            >
              <WorkoutWeightPercentLabel
                weightText={set.weightLimitUnavailable ? '-' : setWeightText}
                percentText={setDisplayPct}
                showPlateCalculatorIcon={canShowPlateCalculator}
                phaseTag={showPhaseTags ? getWorkoutSetPhaseTag(set, t) : null}
                adjustment={weightAdjustment}
              />
            </WorkoutWeightCalculatorTrigger>
          );

          return (
            <WorkoutCircleItem
              key={index}
              testId={`workout-set-group-item-${index}`}
              gridPosition={workSetPosition?.(index)}
              autoScrollActive={index === activeIndex}
              label={setDescription}
              labelColor={labelColor}
            >
              <WorkoutCircle
                done={set.done}
                active={index === activeIndex}
                skipped={set.skipped}
                disabled={isReadOnly || set.weightLimitUnavailable || (sequential && !(index === activeIndex || set.done || set.skipped))}
                onClick={() => onToggle(index)}
                label={`${t.set} ${index + 1}`}
                accentColor={circleColor}
                reps={set.reps}
                repsAdjustment={repsAdjustment}
                displayValue={set.failed && (set.done || set.skipped) ? 0 : null}
              />
            </WorkoutCircleItem>
          );
        })}
      </div>

      {compactGrid && timerNode ? (
        <div style={{ gridColumn: '1 / -1', order: 1 }}>
          {timerNode}
        </div>
      ) : timerNode}
      {actions}
      {feedback}
    </div>
  );
}

function accessoryPlan(acc, unit) {
  const groups = [];
  (acc.done || []).forEach((_, index) => {
    const seconds = acc.durationSecondsBySet?.[index] ?? acc.durationSeconds;
    const weight = acc.weights?.[index] ?? acc.weights?.[0];
    const reps = seconds ? `${seconds}s` : acc.plannedRepsBySet?.[index] ?? acc.reps;
    const label = weight && !acc.bodyweight ? `${reps}×${formatWeightFromKg(weight, unit)}` : reps;
    const last = groups.at(-1);
    if (last && last.label === label) last.count++;
    else groups.push({ label, count: 1 });
  });
  return groups.map(({ count, label }) => `${count}×${label}`).join(' · ');
}

export function AccessoryGroup({ cards, resting, note, workoutSetup, onSaveSetup, liftOrder = [], sequential = false, acc, accIndex, isActiveGroup, isReadOnly, onSelectGroup, onToggle, onEditAll, onRestoreAll, onMarkFailed, renderTimer, t, weightUnit = WEIGHT_UNITS.KG, onShowPlateCalculator }) {
  const [editing, setEditing] = useState(false);
  const firstWeight = acc.weights?.[0] || 0;
  const firstOpenIndex = (acc.done || []).findIndex(done => !done);
  const editableWeight = Number(acc.weights?.[firstOpenIndex] ?? firstWeight) || 0;
  const isBodyweight = Boolean(acc.bodyweight);

  function handleEditClick(event) {
    event.stopPropagation();
    setEditing(true);
  }

  const timerNode = (acc.done || [])
    .map((_, index) => renderTimer?.(index))
    .find(Boolean);

  const accessoryLabel = acc.nameKey ? t[acc.nameKey] : acc.name;
  const isAccessoryComplete = (acc.done || []).length > 0 && (acc.done || []).every(Boolean);

  const actions = !isActiveGroup || isAccessoryComplete || isReadOnly ? null : isBodyweight ? (
    <ExerciseSetupActions section="accessories" item={acc} workoutSetup={workoutSetup}
      lift={doseSource(workoutSetup, 'accessories', liftOrder, acc.key)}
      onSave={onSaveSetup} t={t} onSkip={() => onMarkFailed(firstOpenIndex)} />
  ) : editing ? (
    <SetEditor group accessory weight={editableWeight} weightUnit={weightUnit} t={t}
      reps={acc.durationSeconds ? null : acc.completedReps?.[firstOpenIndex] ?? acc.reps}
      close={() => setEditing(false)} onChange={onEditAll} />
  ) : (
    <div
      data-testid="workout-accessory-action-grid"
      style={workoutActionGridStyle()}
    >
      <SetActionButton caption={t.actionEdit} title={t.edit} disabled={isReadOnly} borderColor={THEME.primary} onClick={handleEditClick}><WorkoutActionIcon type="edit" /></SetActionButton>
      <SetActionButton caption={t.actionRestore} title={t.restoreOriginalWeight} disabled={isReadOnly} borderColor="#f39c12" onClick={e => { e.stopPropagation(); onRestoreAll(); }}><WorkoutActionIcon type="restore" /></SetActionButton>
      <SetActionButton caption={t.actionSkip} title={t.markSetFailed} disabled={isReadOnly || firstOpenIndex === -1} borderColor={FAILED_SET_COLOR} onClick={e => { e.stopPropagation(); if (firstOpenIndex !== -1) onMarkFailed(firstOpenIndex); }}><WorkoutActionIcon type="failed" /></SetActionButton>
    </div>
  );

  return (
    <div
      data-testid="workout-accessory-group"
      style={{
        padding: `4px ${RESPONSIVE_WORKOUT_UI.rowPaddingX}`,
        marginBottom: 8,
      }}
    >
      <WorkoutCard enabled={cards} resting={resting} note={note} active={isActiveGroup} onSelect={onSelectGroup}
        title={[accessoryLabel, acc.perSide && t.perSide].filter(Boolean).join(' ')}
        info={<ExerciseInfo name={acc.nameKey} t={t} />} timerVisible={Boolean(timerNode)}
        progress={acc.done || []}
        summary={accessoryPlan(acc, weightUnit)}>
      {!cards && <div
        data-testid="workout-accessory-label"
        style={{
          color: THEME.text,
          fontSize: RESPONSIVE_WORKOUT_UI.textFontSize,
          fontWeight: 800,
          lineHeight: 1.25,
          textAlign: 'center',
          marginBottom: 0,
        }}
      >
        {onSelectGroup ? (
          <button type="button" data-kelani-button-size="contextual" aria-pressed={isActiveGroup}
            style={{ background: 'none', border: 0, color: 'inherit', font: 'inherit', padding: 0, minHeight: 44 }}
            onClick={onSelectGroup}>
            {accessoryLabel} {acc.perSide && t.perSide}
          </button>
        ) : <>{accessoryLabel} {acc.perSide && t.perSide}</>} <ExerciseInfo name={acc.nameKey} t={t} />
      </div>}
      <div
        data-testid="workout-accessory-group-grid"
        style={{
          display: 'grid',
          gridTemplateColumns: `repeat(${WORKOUT_ROW_TRACKS}, minmax(0, 1fr))`,
          justifyItems: 'stretch',
          columnGap: 0,
          rowGap: RESPONSIVE_WORKOUT_UI.circleGap,
          marginTop: RESPONSIVE_WORKOUT_UI.labelCircleGap,
        }}
      >
        {(acc.done || []).map((done, index) => {
          const durationSeconds = Number(acc.durationSecondsBySet?.[index] ?? acc.durationSeconds) || 0;
          const plannedReps = acc.plannedRepsBySet?.[index] ?? acc.reps;
          const setWeight =
            Number(acc.weights?.[index] ?? firstWeight) || 0;
          const originalWeight =
            Number(acc.originalWeights?.[index] ?? setWeight) ||
            setWeight;
          const weightState = {
            weight: setWeight,
            done,
            originalWeight,
            adjustedFromFailedSet: acc.adjustedFromFailedSet?.[index],
            adjustedFromOriginal: acc.adjustedFromOriginal?.[index],
            failed: acc.failed?.[index],
            skipped: acc.skipped?.[index],
          };
          const weightAdjustment = getWorkoutWeightAdjustment(weightState, t);
          const weightText = isBodyweight
            ? (t.bodyweight)
            : `${formatWeightFromKg(setWeight, weightUnit)}` +
              `${acc.perSide ? ` ${t.perSideSuffix}` : ''}`;
          const completedReps = weightState.failed && (done || weightState.skipped)
            ? 0
            : acc.completedReps?.[index] ?? plannedReps;
          const repsAdjustment = getWorkoutRepsAdjustment({
            ...weightState, done, reps: completedReps, plannedReps,
          }, t);
          const labelColor = getWorkoutSetStatusColor(weightState, weightAdjustment || repsAdjustment);
          const circleColor = labelColor ?? THEME.primary;
          const setTargetText = durationSeconds > 0
            ? `${durationSeconds} s`
            : `${completedReps} reps`;
          const canShowPlateCalculator = Boolean(
            onShowPlateCalculator && !isBodyweight && !acc.perSide
          );
          const plateCalculatorLabel = `${t.plateCalculatorTitle}: ${weightText}${weightAdjustment ? `. ${weightAdjustment.label}` : ''}`;

          return (
            <WorkoutCircleItem
              key={index}
              testId={`workout-accessory-set-item-${index}`}
              labelColor={labelColor}
              gridPosition={centeredMeetItemStyle(acc.done.length, index)}
              autoScrollActive={isActiveGroup && index === firstOpenIndex}
              label={(
                <WorkoutWeightCalculatorTrigger
                  onShowPlateCalculator={canShowPlateCalculator ? onShowPlateCalculator : null}
                  weightKg={setWeight}
                  label={plateCalculatorLabel}
                >
                  <span
                    style={{
                      fontSize: RESPONSIVE_WORKOUT_UI.textFontSize,
                      fontWeight: 800,
                    }}
                  >
                    {weightText}
                    <WorkoutValueAdjustment {...weightAdjustment} />
                  </span>
                  {canShowPlateCalculator ? (
                    <span
                      data-testid="workout-weight-plate-icon"
                      aria-hidden="true"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        width: 15,
                        height: 15,
                        boxSizing: 'border-box',
                        borderRadius: '50%',
                        background: '#ffffff20',
                        flex: '0 0 15px',
                        marginLeft: 2,
                      }}
                    >
                      <PlateIcon size={11} />
                    </span>
                  ) : null}
                </WorkoutWeightCalculatorTrigger>
              )}
            >
              <ExerciseCircle seconds={durationSeconds} perSide={acc.perSide} t={t}
                done={done}
                active={isActiveGroup && index === firstOpenIndex}
                skipped={!!acc.skipped?.[index]}
                disabled={isReadOnly || (sequential && !done && (index !== firstOpenIndex || !(isActiveGroup || onSelectGroup)))}
                onClick={() => {
                  if (!done) onSelectGroup?.();
                  onToggle(index);
                }}
                label={`${accessoryLabel} ${index + 1}: ${weightText}, ${setTargetText}`}
                accentColor={circleColor}
                reps={completedReps}
                repsAdjustment={repsAdjustment}
                displayValue={isBodyweight && acc.skipped?.[index] ? 0 : durationSeconds > 0 ? `${durationSeconds}s` : completedReps === 0 ? 0 : null}
              />
            </WorkoutCircleItem>
          );
        })}
      </div>

      {timerNode}
      {actions}
      </WorkoutCard>
    </div>
  );
}

function getExerciseGuide(lift, t) {
  const guides = {
    Squat: {
      title: t.squat,
      videoSrc: `${import.meta.env.BASE_URL}videos/squat.mp4`,
      steps: [
        t.squatGuideStep1,
        t.squatGuideStep2,
        t.squatGuideStep3,
        t.squatGuideStep4,
      ],
      safety: [
        t.squatGuideSafety1,
        t.squatGuideSafety2,
      ],
    },
    Bench: {
      title: t.bench,
      videoSrc: `${import.meta.env.BASE_URL}videos/bench.mp4`,
      steps: [
        t.benchGuideStep1,
        t.benchGuideStep2,
        t.benchGuideStep3,
        t.benchGuideStep4,
      ],
      safety: [
        t.benchGuideSafety1,
        t.benchGuideSafety2,
      ],
    },
    Deadlift: {
      title: t.deadlift,
      videoSrc: `${import.meta.env.BASE_URL}videos/deadlift.mp4`,
      steps: [
        t.deadliftGuideStep1,
        t.deadliftGuideStep2,
        t.deadliftGuideStep3,
        t.deadliftGuideStep4,
      ],
      safety: [
        t.deadliftGuideSafety1,
        t.deadliftGuideSafety2,
      ],
    },
  };

  return guides[lift] || null;
}

function RepRecordSheet({ block, index, logged, history, weightUnit, t, clearLogged }) {
  const lift = block?.lift;
  const best = useMemo(() => lift ? bestGuideSets(guideSessions(history, lift)) : [], [history, lift]);
  const next = repOpportunity(block, index, best);
  const [dismissed, setDismissed] = useState(null);
  const key = next && JSON.stringify([lift, index, next.reps, next.weight, next.benchmark]);
  const artwork = useRef(null);
  const { shareDirect, resetShare, sharing, failed, download } = useDirectShare();
  useEffect(() => { resetShare(); }, [logged, resetShare]);
  function shareWon() {
    const card = buildAchievementCard({ kind: 'repRecord', repRecord: logged, t, weightUnit });
    return shareDirect(card, () => exportCelebration(artwork.current));
  }
  const won = Boolean(logged);
  const record = logged || (key !== dismissed && next);
  if (!record) return null;
  const { reps, weight, benchmark } = record;
  return (
    <SheetOverlay zIndex={950}>
      <AdaptiveDialogPanel key={won ? 'won' : key} role="dialog" aria-modal="true"
        aria-labelledby="rep-record-heading" style={settingsModalPanelStyle()}>
        <SheetHeader action={won && <WorkoutShareButton label={t.shareAction} disabled={sharing} onClick={shareWon} />}
          headingId="rep-record-heading" title={won ? t.repRecordWon : t.repRecordChance}
          closeLabel={t.close} onClose={won ? () => { resetShare(); clearLogged(); } : () => setDismissed(key)} />
        {won ? <RepCelebration artwork={artwork} lift={workoutLiftBlockLabel({ lift: record.lift }, t)}
          result={reps + ' × ' + formatWeightFromKg(weight, weightUnit)}
          previous={t.repPrevious + ' ' + formatWeightFromKg(benchmark, weightUnit)}
          gain={'+' + formatWeightFromKg(weight - benchmark, weightUnit)} />
          : <div className="rep-moment">
          <div className="rep-emblem" aria-hidden="true">
            <svg viewBox="0 0 32 32" width="36" height="36" fill="none" stroke="currentColor"
              strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 23l8-8 5 5L28 8M18 8h10v10" />
            </svg>
          </div>
          <strong>{workoutLiftBlockLabel({ lift: record.lift }, t)}</strong>
          <div className="rep-result">{reps} × {formatWeightFromKg(weight, weightUnit)}</div>
          <div className="rep-comparison">
            <span>{t.repPrevious} <b>{formatWeightFromKg(benchmark, weightUnit)}</b></span>
            <strong>+{formatWeightFromKg(weight - benchmark, weightUnit)}</strong>
          </div>
        </div>}
        <DownloadNotice t={t} name={download} />
        {won && failed && <p role="alert">{t.shareError}</p>}
      </AdaptiveDialogPanel>
    </SheetOverlay>
  );
}

function RecentLiftList({ recent, t, weightUnit }) {
  return <ol className="lift-guide-recent">
          {recent.map(({ entry, groups, index }) => (
            <li key={index}>
              <strong>{t.cycle} {getEntryCycle(entry)} · {t.workout} {getEntryWorkoutNumber(entry)}</strong>
              {groups.map((group, i) => <div key={i}>
                {group.count} × {group.reps} × {formatWeightFromKg(group.weight, weightUnit)}
              </div>)}
            </li>
          ))}
        </ol>;
}

function PreviousLift({ block, history, variant, cycle, number, t, weightUnit }) {
  const [open, setOpen] = useState(false);
  const recent = useMemo(() => previousLiftSessions(history, block, variant, cycle, number),
    [history, block, variant, cycle, number]);
  if (!recent.length) return null;
  return <>
    <button className="workout-card-info previous-lift" type="button" data-kelani-button-size="contextual"
      aria-label={workoutLiftBlockLabel(block, t, variant) + ': ' + t.previousLift}
      aria-haspopup="dialog" onClick={() => setOpen(true)}>
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor"
        strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M3 11a9 9 0 1 1 2.4 7M3 5v6h6M12 7v5l3 2" />
      </svg>
    </button>
    {open && <SheetOverlay zIndex={950}>
      <AdaptiveDialogPanel role="dialog" aria-modal="true" aria-labelledby="previous-lift-heading"
        style={{ width: '100%', maxWidth: 420, background: THEME.card, padding: 18, color: THEME.text }}>
        <SheetHeader headingId="previous-lift-heading" title={workoutLiftBlockLabel(block, t, variant) + ' · ' + t.guideRecent}
          closeLabel={t.close} onClose={() => setOpen(false)} />
        <RecentLiftList {...{ recent, t, weightUnit }} />
      </AdaptiveDialogPanel>
    </SheetOverlay>}
  </>;
}

function ExerciseGuideModal({ lift, t, onClose, isMeetDay, history, records, weightUnit }) {
  const [page, setPage] = useState('guide');
  const showHistory = page !== 'guide';
  const sessions = useMemo(() => showHistory ? guideSessions(history, lift) : [], [showHistory, history, lift]);
  const recent = sessions.slice(0, 5);
  const best = useMemo(() => bestGuideSets(sessions), [sessions]);
  const guide = getExerciseGuide(lift, t);
  if (!guide) return null;

  return (
    <SheetOverlay zIndex={950}>
      <AdaptiveDialogPanel style={{
        background: THEME.card,
        border: `2px solid ${THEME.primary}`,
        borderRadius: 14,
        padding: 18,
        maxWidth: 420,
        width: '100%',
        color: THEME.text
      }}>
        <SheetHeader title={guide.title} closeLabel={t.close} onClose={onClose} />

        <div className="stats-tabs lift-guide-tabs">
          {[['guide', t.exerciseGuide], ['records', t.liftRecords], ['recent', t.guideRecent]].map(([key, label]) => (
            <button type="button" key={key} data-kelani-button-size="contextual"
              aria-pressed={page === key} onClick={() => setPage(key)}>{label}</button>
          ))}
        </div>
        {page === 'records' && <dl className="lift-guide-records">
          {['oneRM', 'e1RM'].map(key => (
            <div key={key}>
              <dt>{t[key]}</dt>
              <dd>{records?.[key] > 0 ? formatEstimatedWeightFromKg(records[key], weightUnit) : '−'}</dd>
            </div>
          ))}
        </dl>}
        {page === 'records' && best.length > 0 && <LiftRepRecords best={best} t={t} weightUnit={weightUnit} />}
        {page === 'recent' && (recent.length ? <RecentLiftList {...{ recent, t, weightUnit }} /> : <p>{t.guideNoSets}</p>)}
        {page === 'guide' && <>
        {!isMeetDay && t.setSequenceHelp && <p>{t.setSequenceHelp}</p>}
        {guide.videoSrc ? (
          <div style={{
            position: 'relative',
            width: '100%',
            aspectRatio: '16 / 9',
            marginBottom: 14,
            borderRadius: 10,
            overflow: 'hidden',
            border: `2px solid ${THEME.primary}`,
            background: '#000'
          }}>
            <video
              src={guide.videoSrc}
              controls
              autoPlay
              muted
              loop
              playsInline
              preload="metadata"
              style={{
                display: 'block',
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                background: '#000'
              }}
            />
          </div>
        ) : (
          <div style={{
            padding: 11,
            marginBottom: 14,
            borderRadius: 8,
            border: `2px solid ${THEME.primary}`,
            color: THEME.muted,
            textAlign: 'center',
            fontSize: 13,
            fontWeight: 800
          }}>
            {t.videoComingSoon}
          </div>
        )}

        <div style={{ marginBottom: 14 }}>
          <div style={{ color: THEME.primary, fontWeight: 900, marginBottom: 8 }}>
            {t.howToPerform}
          </div>
          <ol style={{ margin: 0, paddingLeft: 20, color: THEME.text, lineHeight: 1.45, fontSize: 14 }}>
            {guide.steps.map((step, index) => (
              <li key={`step-${index}`} style={{ marginBottom: 6 }}>{step}</li>
            ))}
          </ol>
        </div>

        <div style={{ marginBottom: 16 }}>
          <div style={{ color: THEME.primary, fontWeight: 900, marginBottom: 8 }}>
            {t.safetyNotes}
          </div>
          <ul style={{ margin: 0, paddingLeft: 20, color: THEME.muted, lineHeight: 1.45, fontSize: 14 }}>
            {guide.safety.map((note, index) => (
              <li key={`safety-${index}`} style={{ marginBottom: 6 }}>{note}</li>
            ))}
          </ul>
        </div>

        </>}
      </AdaptiveDialogPanel>
    </SheetOverlay>
  );
}

function getSmartDayTypeDisplayLabel(dayType, t = translations.en) {
  t = completeUiTranslations(t);
  if (dayType === SMART_DAY_TYPES.DELOAD) return t.deload;
  if (dayType === SMART_DAY_TYPES.RECOVERY) return t.restAndRecovery;
  if (dayType === SMART_DAY_TYPES.MEET) return t.sbdMeetDay || t.meetDay;
  if (dayType === SMART_DAY_TYPES.TRAINING) return t.training;
  return null;
}

export function getSmartMeetdayBlockerDisplayLabels(blockers = [], t = translations.en, readiness = {}) {
  t = completeUiTranslations(t);
  const fatigueScore = Number(readiness.recentFatigueScore) || 0;
  const lastEffort = String(readiness.lastWorkoutEffort || '').trim();
  const fatigueCause = lastEffort
    ? formatTranslatedText(t.smartPreviousWorkoutEffort, {
      effort: getWorkoutEffortLabel(lastEffort, t) || lastEffort,
    })
    : null;
  const fatigueLabel = fatigueScore > 0
    ? `${formatTranslatedText(t.smartFatigueProgress, {
      current: fatigueScore,
      target: SMART_THRESHOLDS.FATIGUE_RECOVERY_SCORE,
    })}${fatigueCause ? ` (${fatigueCause})` : ''}`
    : (t.smartBlockerFatigue);

  const labels = {
    'active-block-too-short': t.smartBlockerActiveBlock,
    fatigue: fatigueLabel,
    'failed-skipped': t.smartBlockerFailedSkipped,
    'missing-lift-exposure': t.smartBlockerMissingLiftExposure,
    'opener-readiness': t.smartBlockerOpenerReadiness,
    'second-attempt-readiness':
      t.smartBlockerSecondAttemptReadiness,
    'one-rm-readiness':
      t.smartBlockerOneRMReadiness,
    'deadlift-taper-recovery':
      t.smartBlockerDeadliftTaperRecovery,
    'meet-plan-not-ready': t.smartBlockerMeetPlanNotReady,
    'last-workout-hard': t.smartBlockerLastWorkoutHard,
    'after-recovery-intervention': t.smartBlockerAfterRecovery,
    'post-meet-training-cooldown': t.smartBlockerPostMeetCooldown,
    'post-failed-meet-training-cooldown': t.smartBlockerPostFailedMeetCooldown,
  };

  return (blockers || [])
    .map(blocker => labels[blocker] || blocker)
    .filter(Boolean);
}

export function getSmartAttemptPhaseLabel(phase, t = translations.en) {
  t = completeUiTranslations(t);
  if (phase === 'third-attempt') {
    return t.smartAttemptPhaseThird;
  }
  if (phase === 'second-attempt') {
    return t.smartAttemptPhaseSecond;
  }
  return t.smartAttemptPhaseOpener;
}

function canMentionSmartMeetPlanReady(readiness = {}) {
  const blockers = Array.isArray(readiness.meetdayBlockers) ? readiness.meetdayBlockers : [];
  return Boolean(readiness.meetPlanReady)
    && isSmartMeetdayReady(readiness)
    && blockers.length === 0;
}

function hasSmartFatigueEvidence(readiness = {}) {
  const explicitEvidenceCount = [
    readiness.recentFeedbackCount,
    readiness.recentWorkoutFeedbackCount,
    readiness.recentWorkoutEffortCount,
    readiness.recentRatedWorkoutCount,
    readiness.fatigueEvidenceCount,
  ]
    .map(Number)
    .find(value => Number.isFinite(value));

  if (explicitEvidenceCount !== undefined) return explicitEvidenceCount > 0;
  if (readiness.hasRecentFatigueData === true) return true;
  if (readiness.hasRecentWorkoutFeedback === true) return true;
  if (readiness.lastWorkoutEffort) return true;

  return Number(readiness.recentFailedOrSkippedSetCount) > 0 || Number(readiness.recentFatigueScore) > 0;
}

function formatTranslatedText(template, values = {}) {
  return Object.entries(values).reduce(
    (text, [key, value]) => text.split(`{${key}}`).join(String(value)),
    String(template || '')
  );
}

function completeUiTranslations(t) {
  if (!t || t === translations.en) return translations.en;
  return { ...translations.en, ...t };
}

function getSmartFatigueFailedDisplayText(readiness = {}, t = translations.en) {
  const failedCount = Number(readiness.recentFailedOrSkippedSetCount) || 0;
  const failedText = formatTranslatedText(
    t.smartFailedSkippedCount,
    {
      current: failedCount,
      target: SMART_THRESHOLDS.FAILED_SET_DELOAD_COUNT,
    }
  );
  if (!hasSmartFatigueEvidence(readiness)) return failedText;
  const fatigueScore = Number(readiness.recentFatigueScore) || 0;
  return formatTranslatedText(
    t.smartFatigueAndFailedCount,
    {
      fatigue: fatigueScore,
      fatigueTarget: SMART_THRESHOLDS.FATIGUE_RECOVERY_SCORE,
      failed: failedText,
    }
  );
}

function getKelaniTrainingStructureIssues(workout = {}) {
  if (!workout || workout.type !== 'training') return [];
  const liftBlocks = (workout.lifts || []).length > 0
    ? workout.lifts
    : [{ lift: workout.lift, sets: workout.sets || [] }];

  return liftBlocks.flatMap(liftBlock => {
    const sets = liftBlock.sets || [];
    const hasTopSingle = sets.some(set => isTopSetLabel(set.labelKey) && Number(set.reps) === 1);
    const hasBackoffOrWorkSets = sets.some(set => ['backoff', 'workSets'].includes(set.labelKey) || set.groupKey);
    if (hasTopSingle && !hasBackoffOrWorkSets) {
      return [`${liftBlock.lift || 'lift'} top-single-only`];
    }
    return [];
  });
}

function getKelaniWarmupJumpIssues(workout = {}) {
  const liftBlocks = (workout.lifts || []).length > 0
    ? workout.lifts
    : [{ lift: workout.lift, warmups: workout.warmups || [], sets: workout.sets || [] }];

  return liftBlocks.flatMap(liftBlock => {
    if (!['Squat', 'Deadlift'].includes(liftBlock.lift)) return [];
    const warmups = liftBlock.warmups || [];
    const firstWorkWeight = (liftBlock.sets || [])
      .map(set => Number(set.weight) || 0)
      .filter(Boolean)
      .sort((a, b) => a - b)[0];
    const weights = [
      ...warmups.map(warmup => Number(warmup.weight) || 0),
      firstWorkWeight || 0,
    ].filter(Boolean);

    return weights
      .slice(1)
      .map((weight, index) => ({ from: weights[index], to: weight, jump: weight - weights[index] }))
      .filter(step => step.jump > 50)
      .map(step => `${liftBlock.lift} ${step.from}->${step.to}kg`);
  });
}

export function getSmartDecisionReasonDisplayText(summary, t = translations.en, workout = {}, meetDayEnabled = false) {
  t = completeUiTranslations(t);
  if (workout?.liftReductions) return reducedLoadSummary(workout, t);
  if (workout?.smartReturnTraining) return t.smartReturnTrainingDetails;
  if (!summary?.reason) return null;

  const readiness = summary.readiness || {};
  const activeBlockCount = Number(readiness.activeBlockCompletedCount) || 0;
  const meetReadyDays = Math.min(
    getSmartMeetCompletedTrainingDays(readiness),
    SMART_THRESHOLDS.MEETDAY_MIN_ACTIVE_BLOCK_DAYS
  );

  if (summary.reason === SMART_DECISION_REASONS.FAILED_SET_DELOAD) {
    const failedByLift = readiness.recentFailedOrSkippedSetCountsByLift || {};
    const failedLiftText = LIFT_ORDER
      .filter(lift => Number(failedByLift[lift]) > 0)
      .map(lift => `${liftLabel(lift, t)} ${Number(failedByLift[lift])}`)
      .join(', ');

    if (failedLiftText) {
      return formatTranslatedText(
        t.smartReasonFailedSetDeload,
        {
          details: formatTranslatedText(
            t.smartFailedLiftCounts,
            { lifts: failedLiftText }
          ),
        }
      );
    }

    return formatTranslatedText(
      t.smartReasonFailedSetDeload,
      { details: getSmartFatigueFailedDisplayText(readiness, t) }
    );
  }

  if (summary.reason === SMART_DECISION_REASONS.IDEAL_ROUTE) {
    if (summary.dayType === SMART_DAY_TYPES.MEET) {
      return t.smartReasonIdealRouteMeet;
    }

    if (summary.dayType === SMART_DAY_TYPES.RECOVERY) {
      if (workout?.smartIdealRoute?.stage === 'post-meet') {
        return t.smartReasonIdealRoutePostMeetRecovery;
      }

      if (
        workout?.smartIdealRoute?.adjustmentReason ===
        'too-hard-recovery'
      ) {
        return meetDayEnabled ? t.smartReasonIdealRouteTooHardRecovery : t.smartReasonTooHardExtraRest;
      }

      return t.smartReasonIdealRouteRecovery;
    }

    return t.smartReasonIdealRouteTraining;
  }

  if (summary.reason === SMART_DECISION_REASONS.DEADLIFT_TAPER_RECOVERY) {
    return t.smartReasonDeadliftTaperRecovery;
  }

  if (summary.reason === SMART_DECISION_REASONS.FATIGUE_RECOVERY) {
    const key = canMentionSmartMeetPlanReady(readiness)
      ? 'smartReasonFatigueRecoveryMeetReady'
      : 'smartReasonFatigueRecovery';
    return t[key];
  }

  if (summary.reason === SMART_DECISION_REASONS.FREQUENCY_RECOVERY) {
    return t.smartReasonFrequencyRecovery;
  }

  if (summary.reason === SMART_DECISION_REASONS.TRAINING_STREAK_RECOVERY) {
    const completedTrainingWorkouts = Math.min(
      activeBlockCount,
      SMART_THRESHOLDS.TRAINING_STREAK_RECOVERY_DAYS
    );

    return formatTranslatedText(
      t.smartReasonTrainingStreakRecovery,
      {
        current: completedTrainingWorkouts,
        target: SMART_THRESHOLDS.TRAINING_STREAK_RECOVERY_DAYS,
      }
    );
  }

  if (summary.reason === SMART_DECISION_REASONS.TRAINING_FALLBACK) {
    if (activeBlockCount === 0 && Number(readiness.completedCount) === 0) {
      return t.smartReasonTrainingFallbackNewCycle;
    }

    if (readiness.lastWasRecoveryIntervention) {
      if (canMentionSmartMeetPlanReady(readiness)) {
        return t.smartReasonTrainingFallbackMeetReadyAfterRecovery;
      }

      return formatTranslatedText(
        t.smartReasonTrainingFallbackAfterRecovery,
        { details: getSmartFatigueFailedDisplayText(readiness, t) }
      );
    }

    const blockers = getSmartMeetdayBlockerDisplayLabels(
      readiness.meetdayBlockers || [],
      t,
      readiness
    ).slice(0, 3);

    if (blockers.length > 0) {
      if (canMentionSmartMeetPlanReady(readiness)) {
        return formatTranslatedText(
          t.smartReasonTrainingFallbackMeetReadyBlocked,
          { blockers: blockers.slice(0, 3).join(', ') }
        );
      }

      const weakestLift = readiness.meetPlanWeakestLift;
      const weakestBest = Number(readiness.meetPlanWeakestBestE1RM) || 0;
      const weakestTarget = Number(readiness.meetPlanWeakestTarget) || 0;
      const weakestText = weakestLift && weakestBest > 0 && weakestTarget > 0
        ? formatTranslatedText(
          t.smartWeakestE1RMTarget,
          {
            lift: liftLabel(weakestLift, t),
            current: formatDecimalDisplay(weakestBest, { maximumFractionDigits: 2 }),
            target: formatDecimalDisplay(weakestTarget, { maximumFractionDigits: 2 }),
          }
        )
        : null;

      return formatTranslatedText(
        t.smartReasonTrainingFallbackBlocked,
        {
          details: [weakestText, ...blockers]
            .filter(Boolean)
            .slice(0, 3)
            .join(', '),
        }
      );
    }

    return formatTranslatedText(
      t.smartReasonTrainingFallbackReadiness,
      {
        current: meetReadyDays,
        target: SMART_THRESHOLDS.MEETDAY_MIN_ACTIVE_BLOCK_DAYS,
        details: getSmartFatigueFailedDisplayText(readiness, t),
      }
    );
  }

  if (summary.reason === SMART_DECISION_REASONS.MEETDAY_READY) {
    if (canMentionSmartMeetPlanReady(readiness) && readiness.lastWasRecoveryIntervention) {
      return t.smartReasonMeetdayReadyAfterRecovery;
    }

    if (canMentionSmartMeetPlanReady(readiness)) {
      return formatTranslatedText(
        t.smartReasonMeetdayReady,
        { details: getSmartFatigueFailedDisplayText(readiness, t) }
      );
    }

    return formatTranslatedText(
      t.smartReasonMeetdayReadyByReadiness,
      {
        current: SMART_THRESHOLDS.MEETDAY_MIN_ACTIVE_BLOCK_DAYS,
        target: SMART_THRESHOLDS.MEETDAY_MIN_ACTIVE_BLOCK_DAYS,
        details: getSmartFatigueFailedDisplayText(readiness, t),
      }
    );
  }

  if (summary.reason === SMART_DECISION_REASONS.POST_MEET_RECOVERY) {
    const target = Number(readiness.postMeetRecoveryTarget) || 0;
    const completed = Number(readiness.postMeetRecoveryDaysCompleted) || 0;
    if (target > 0) {
      return (t.smartReasonPostMeetRecovery)
        .replace('{current}', Math.min(completed + 1, target))
        .replace('{target}', target);
    }

    return t.smartReasonIdealRoutePostMeetRecovery;
  }

  return null;
}

export function shouldShowSmartReasonWithStructuredDetails(dayType) {
  return [SMART_DAY_TYPES.RECOVERY, SMART_DAY_TYPES.DELOAD].includes(dayType);
}

export function shouldShowSmartDecisionReason(summary = {}, workout = {}) {
  if (!summary?.reason) return false;
  if (summary.reason !== SMART_DECISION_REASONS.IDEAL_ROUTE) return true;

  if (
    workout?.smartIdealRoute?.stage === 'post-meet' ||
    workout?.smartIdealRoute?.adjustmentReason === 'too-hard-recovery'
  ) {
    return true;
  }

  const dayType = summary.dayType || workout?.smartDayType || workout?.type;
  return ![
    SMART_DAY_TYPES.TRAINING,
    SMART_DAY_TYPES.RECOVERY,
  ].includes(dayType);
}

function getSmartTrainingSelectionDisplayText(workout, t = translations.en) {
  // Strength comparisons belong on the Dashboard, not in the workout explanation.
  return null;
}

function getSmartSetDisplayLabel(set = {}, t = translations.en) {
  const labelKey = String(set?.labelKey || '').trim();
  const fallbackLabels = {
    topTriple: 'Top triple',
    topSet: t.topSet,
    topDouble: 'Top double',
    topSingle: 'Top single',
    heavySingle: 'Heavy single',
    opener: 'Opener',
    workSets: 'Work sets',
    backoff: 'Backoff',
  };

  return t[labelKey] || fallbackLabels[labelKey] || labelKey || 'Top set';
}

function formatSmartPrescriptionPercent(pct) {
  const formatted = formatSetPercentDisplay(pct);
  return formatted ? `${formatted}%` : null;
}

function getSmartLiftPrescriptionPlan(
  liftBlock = {},
  trainingMax,
  t = translations.en,
  isSingleLiftWorkout = false,
) {
  const prescription = liftBlock?.smartPrescription || null;
  if (!prescription) return null;

  const sets = (liftBlock.sets || []).filter(
    set => !set?.warmup && !set?.isWarmup
  );
  if (!sets.length) return null;

  const volumeSets = sets.filter(set =>
    ['backoff', 'workSets'].includes(set?.labelKey)
  );
  const topSet = sets.find(set =>
    isTopSetLabel(set?.labelKey)
  ) || sets.find(set =>
    !['backoff', 'workSets'].includes(set?.labelKey)
  ) || null;
  const parts = [];

  if (topSet) {
    const currentPct = workoutSetRatio(topSet, trainingMax);
    const previousPct = Number(prescription.topSetAnchorPct || prescription.progressionAnchorPct) || 0;
    const currentText = formatSmartPrescriptionPercent(currentPct);
    const previousText = formatSmartPrescriptionPercent(previousPct);
    const topLabel = getSmartSetDisplayLabel(topSet, t);
    if (previousText && currentText) {
      parts.push(`${topLabel}: ${previousText} to ${currentText}`);
    } else if (currentText) {
      parts.push(`${topLabel}: ${currentText}`);
    }
  }

  if (volumeSets.length > 0) {
    const grouped = [];
    volumeSets.forEach(set => {
      const pct = workoutSetRatio(set, trainingMax);
      const reps = Number(set?.reps) || 0;
      const key = `${reps}:${pct}`;
      const existing = grouped.find(item => item.key === key);

      if (existing) {
        existing.count += 1;
      } else {
        grouped.push({ key, count: 1, reps, pct });
      }
    });

    parts.push(grouped.map(group => {
      const pctText = formatSmartPrescriptionPercent(group.pct) || '-';
      return `${group.count}×${group.reps}×${pctText}`;
    }).join(' + '));
  }

  const reasonParts = [];
  if (prescription.regressionReason) {
    reasonParts.push(
      prescription.regressionReason === 'ready-taper'
        ? (t.smartTaperReason)
        : (t.smartRegressionReason)
    );
  } else if (prescription.repeatVariationApplied) {
    reasonParts.push(
      t.smartEquivalentStimulusProgressed
    );
  } else if (
    ['secondary', 'tertiary'].includes(prescription.role || liftBlock.role) &&
    isSingleLiftWorkout
  ) {
    // A single-lift day can still carry a non-primary role when it was
    // forced light because this lift's heavy weekly slot is already used
    // (see the forced-secondary retry in generateSmartWorkouts) - there is
    // no other lift in the workout to be "secondary" to, so the normal
    // two-lift-day copy below would be misleading here.
    if (getSmartIntensityRole(liftBlock) === 'medium') {
      reasonParts.push(
        t.smartFrequencyMediumSoloReason
      );
    }
  } else if (
    !['secondary', 'tertiary'].includes(prescription.role || liftBlock.role) &&
    topSet &&
    Number(topSet.precisePct ?? topSet.pct ?? topSet.originalPct) >
      Number(
        prescription.topSetAnchorPct ||
        prescription.progressionAnchorPct
      )
  ) {
    reasonParts.push(
      t.smartSafeProgressionReason
    );
  }

  if (reasonParts.length > 0) {
    parts.push(reasonParts.join(' '));
  }

  return {
    label: `${liftBlock.lift} (${t.smartPrescriptionPlan})`,
    value: parts.join(' · '),
    kind: 'prescription',
  };
}

function getFrequencySupplementedLiftPrescriptionPlan(
  liftBlock = {},
  trainingMax,
  t = translations.en,
) {
  const prescription = liftBlock?.smartPrescription || {};

  const sets = Array.isArray(liftBlock.sets) ? liftBlock.sets : [];
  const topSingle = sets.find(set => (
    Number(set?.reps) === 1
    && Number(set?.pct) > 0
  ));
  const volumeSets = sets.filter(set => (
    set !== topSingle
    && Number(set?.reps) >= 4
    && Number(set?.pct) > 0
  ));

  if (!topSingle || volumeSets.length === 0) {
    return null;
  }

  const formatPct = pct => `${formatSetPercentDisplay(pct) || 0}%`;
  const volumeReps = Number(volumeSets[0]?.reps) || 0;
  const volumePct = Number(
    workoutSetRatio(volumeSets[0], trainingMax)
    || prescription.plannedVolumePct
    || prescription.volumeAnchorPct
  ) || 0;
  const planParts = [
    `${t.smartTopSingle}: ${formatPct(workoutSetRatio(topSingle, trainingMax))}`,
    `${volumeSets.length}×${volumeReps}×${formatPct(volumePct)}`,
  ];

  return {
    label: `${liftBlock.lift} (${t.smartPrescriptionPlan})`,
    value: planParts.join(' · '),
    kind: 'prescription',
  };
}

export function getSmartPrescriptionDetailRows(workout = {}, t = translations.en) {
  t = completeUiTranslations(t);
  if (
    workout?.smartDayType !== SMART_DAY_TYPES.TRAINING &&
    workout?.smartDecisionSummary?.dayType !== SMART_DAY_TYPES.TRAINING
  ) {
    return [];
  }

  const isSingleLiftWorkout = (workout.lifts || []).length === 1;

  return (workout.lifts || [])
    .map(liftBlock => (
      getFrequencySupplementedLiftPrescriptionPlan(liftBlock, workout.smartLoadMaxes?.[liftBlock.lift], t)
      || getSmartLiftPrescriptionPlan(liftBlock, workout.smartLoadMaxes?.[liftBlock.lift], t, isSingleLiftWorkout)
    ))
    .filter(row => row?.value);
}

export function buildSmartDiagnosticText(workout = {}, t = translations.en, currentE1RMs = {}) {
  t = completeUiTranslations(t);
  const summary = workout?.smartDecisionSummary || {};
  const readiness = summary.readiness || {};
  const selection = workout?.smartTrainingSelectionSummary || {};
  const cycle = Number(workout?.smartCurrentCycle) || 1;
  const workoutNumber = Number(workout?.number) || 1;
  const dayLabel = getSmartDayTypeDisplayLabel(
    workout?.smartDayType || summary.dayType,
    t
  ) || summary.dayType || 'Unknown';
  const detailRows = getSmartModalDetailRows(workout, t, currentE1RMs);
  const lines = [
    'Kelani SBD Smart diagnosis',
    `App version: ${visibleVersion}`,
    `Prescription version: ${Number(workout?.smartGeneratedPrescriptionVersion) || 0}`,
    `Workout: C${cycle}W${workoutNumber}`,
    `Decision: ${dayLabel}`,
  ];

  detailRows.forEach(row => {
    lines.push(`${row.label}: ${row.value}`);
  });

  const selectedLiftByRole = (workout.lifts || []).reduce((result, liftBlock) => {
    const role = String(
      liftBlock?.smartPrescription?.role || liftBlock?.role || ''
    ).toLowerCase();
    if (['primary', 'secondary', 'tertiary'].includes(role) && !result[role]) {
      result[role] = liftBlock.lift;
    }
    return result;
  }, {});
  const selectedPrimaryLift = selection.primaryLift || selectedLiftByRole.primary;
  const selectedSecondaryLift = selection.secondaryLift || selectedLiftByRole.secondary;
  const selectedTertiaryLift = selection.tertiaryLift || selectedLiftByRole.tertiary;

  if (selectedPrimaryLift || selectedSecondaryLift || selectedTertiaryLift) {
    lines.push(
      `Selection: primary=${selectedPrimaryLift || 'none'}, ` +
      `secondary=${selectedSecondaryLift || 'none'}` +
      (selectedTertiaryLift ? `, tertiary=${selectedTertiaryLift}` : '')
    );
  }

  if (Array.isArray(selection.reasonFlags) && selection.reasonFlags.length) {
    lines.push(`Reason flags: ${selection.reasonFlags.join(', ')}`);
  }

  const exposureCounts =
    selection.frequencyExposureCounts ||
    selection.frequencyWeightedExposureCounts ||
    null;
  if (exposureCounts) {
    lines.push(
      `Recent frequency: ${LIFT_ORDER.map(lift =>
        `${lift}=${Number(exposureCounts[lift]) || 0}`
      ).join(', ')}`
    );
  }

  if (
    !workout?.smartIdealRoute &&
    Array.isArray(readiness.meetdayBlockers) &&
    readiness.meetdayBlockers.length
  ) {
    lines.push(`Meet blockers: ${readiness.meetdayBlockers.join(', ')}`);
  }

  const formatDiagnosisPct = value => `${formatSetPercentDisplay(value) || 0}%`;

  (workout.lifts || []).forEach(liftBlock => {
    const prescription = liftBlock?.smartPrescription || {};
    const displayedIntensity = getDisplayedSmartIntensityRole({
      liftBlock,
      workout,
    });
    const percentageDetails = [
      ['topAnchor', prescription.topSetAnchorPct],
      ['volumeAnchor', prescription.volumeAnchorPct],
      ['plannedVolume', prescription.plannedVolumePct],
    ]
      .filter(([, value]) => Number(value) > 0)
      .map(([label, value]) => `${label}=${formatDiagnosisPct(value)}`);
    const technicalDetails = [
      `role=${prescription.role || liftBlock.role || 'unknown'}`,
      `intensity=${displayedIntensity}`,
      ...percentageDetails,
      `repeatVariation=${Boolean(prescription.repeatVariationApplied)}`,
      `regression=${prescription.regressionReason || 'none'}`,
      `gridItems=${Number(prescription.gridItemCount) || 0}`,
    ];
    lines.push(
      `${liftBlock.lift} technical: ${technicalDetails.join(', ')}`
    );
  });

  return lines.join('\n');
}

async function copySmartDiagnosticText(text = '') {
  const value = String(text || '');
  if (!value) throw new Error('Smart diagnosis is empty.');

  if (
    typeof navigator !== 'undefined' &&
    navigator.clipboard?.writeText
  ) {
    await navigator.clipboard.writeText(value);
    return;
  }

  if (typeof document === 'undefined') {
    throw new Error('Clipboard is unavailable.');
  }

  const textarea = document.createElement('textarea');
  textarea.value = value;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();
  const copied = document.execCommand?.('copy');
  document.body.removeChild(textarea);

  if (!copied) throw new Error('Clipboard copy failed.');
}

export function getSmartModalDetailRows(
  workout = {},
  t = translations.en,
  currentE1RMs = {},
  meetProjectionDateLabel = ''
) {
  t = completeUiTranslations(t);
  const summary = workout?.smartDecisionSummary || {};
  const readiness = summary.readiness || {};
  const rows = [];
  const isMeetDay = workout?.type === 'meet' || summary.dayType === SMART_DAY_TYPES.MEET;
  const isPostMeetRecovery = Boolean(
    summary.reason === SMART_DECISION_REASONS.POST_MEET_RECOVERY ||
    workout?.smartIdealRoute?.stage === 'post-meet' ||
    (
      Number(readiness.lastMeetWorkoutNumber) > 0 &&
      readiness.inPostMeetRecovery
    )
  );
  const isTooHardRouteRecovery = Boolean(
    summary.dayType === SMART_DAY_TYPES.RECOVERY &&
    workout?.smartIdealRoute?.adjustmentReason === 'too-hard-recovery'
  );
  const followsIdealRoute = Boolean(workout?.smartIdealRoute);

  if (isMeetDay) {
    return [
      {
        label: t.smartMeetDayExecutionLabel,
        value: t.smartMeetDayReadyText,
        kind: 'meet-day',
      },
      {
        label: t.smartMeetDayStrategyLabel,
        value: t.smartMeetDayStrategyText,
        kind: 'meet-day',
      },
    ];
  }

  if (isPostMeetRecovery) {
    const recoveryTarget = Number(readiness.postMeetRecoveryTarget) ||
      Number(workout?.smartIdealRoute?.postMeetRecoveryTarget) || 0;
    const completedRecoveryDays = Number(readiness.postMeetRecoveryDaysCompleted) || 0;
    const recoveryDay = recoveryTarget > 0
      ? Math.min(completedRecoveryDays + 1, recoveryTarget)
      : 0;
    const recoveryPlanText = recoveryTarget > 0
      ? (t.smartPostMeetRecoveryPlanText)
        .replace('{current}', recoveryDay)
        .replace('{target}', recoveryTarget)
      : (t.smartPostMeetRecoveryPlanFallback);

    return [
      {
        label: t.smartPostMeetStatus,
        value: t.smartPostMeetStatusText,
      },
      {
        label: t.smartPostMeetRecoveryPlan,
        value: recoveryPlanText,
      },
      {
        label: t.smartPostMeetRecoveryReason,
        value: t.smartPostMeetRecoveryAfterMeet,
      },
      {
        label: t.smartPostMeetNextStep,
        value: t.smartPostMeetNextStepText,
      },
    ];
  }

  const isFatigueRecovery =
    summary.dayType === SMART_DAY_TYPES.RECOVERY &&
    summary.reason === SMART_DECISION_REASONS.FATIGUE_RECOVERY;
  rows.push(...getSmartPrescriptionDetailRows(workout, t));

  const meetProjection = readiness.meetProjection || null;
  if (
    meetProjection &&
    summary.dayType !== SMART_DAY_TYPES.MEET
  ) {
    rows.push({
      label: followsIdealRoute ? t.expectedMeetWindow : t.smartProjectedMeet,
      value: meetProjection.available
        ? [meetProjection.label, meetProjectionDateLabel].filter(Boolean).join(' · ')
        : (t.smartProjectionUnavailable),
    });

  }

  // A zero fatigue score and zero missed sets add no decision information.
  // Omitting those two all-clear rows keeps the phone modal focused; any
  // actual fatigue, failure, recovery decision, or blocker stays visible.
  const fatigueScore = Number(readiness.recentFatigueScore) || 0;
  const fatigueThreshold = SMART_THRESHOLDS.FATIGUE_RECOVERY_SCORE;
  const failedCount = Number(readiness.recentFailedOrSkippedSetCount) || 0;
  const meetdayBlockers = readiness.meetdayBlockers || [];
  const showFatigueDetail =
    !isTooHardRouteRecovery && (
      isFatigueRecovery ||
      fatigueScore > 0 ||
      meetdayBlockers.includes('fatigue')
    );
  const showFailureDetail =
    !isTooHardRouteRecovery && (
      failedCount > 0 ||
      meetdayBlockers.includes('failed-skipped')
    );

  if (showFatigueDetail) {
    rows.push({
      label: t.smartBlockerFatigue,
      value: formatTranslatedText(
        fatigueScore >= fatigueThreshold
          ? t.smartFatigueRecoveryThresholdReached
          : t.smartFatigueBelowRecoveryThreshold,
        {
          current: fatigueScore,
          target: fatigueThreshold,
        }
      ),
    });

  }

  if (showFailureDetail) {
    const failedThresholdStatus = failedCount >= SMART_THRESHOLDS.FAILED_SET_DELOAD_COUNT
      ? summary.dayType === SMART_DAY_TYPES.RECOVERY
        ? (t.smartRecoverySelected)
        : summary.dayType === SMART_DAY_TYPES.DELOAD
          ? (t.smartDeloadSelected)
          : (t.smartDeloadRequired)
      : (t.smartBelowDeloadThreshold);

    rows.push({
      label: t.smartBlockerFailed,
      value: `${failedCount}/${SMART_THRESHOLDS.FAILED_SET_DELOAD_COUNT} (${failedThresholdStatus})`,
    });
  }

  return rows;
}

export function getSmartWorkoutExplanation(workout = {}, t = translations.en, meetDayEnabled = false) {
  t = completeUiTranslations(t);
  if (workout?.liftReductions) return reducedLoadSummary(workout, t);
  if (workout.smartReturnTraining) return t.smartReturnTrainingShort;
  const summary = workout.smartDecisionSummary || {};
  if (workout.smartIdealRoute?.adjustmentReason === 'too-hard-recovery') {
    return meetDayEnabled ? t.smartReasonIdealRouteTooHardRecovery : t.smartReasonTooHardExtraRest;
  }
  if (workout.smartIdealRoute?.stage === 'post-meet' ||
      summary.reason === SMART_DECISION_REASONS.POST_MEET_RECOVERY) {
    return t.smartPostMeetStatusText;
  }
  if (summary.reason === SMART_DECISION_REASONS.FATIGUE_RECOVERY) {
    return t.smartReasonFatigueRecovery;
  }
  if ([SMART_DECISION_REASONS.FAILED_SET_DELOAD,
    SMART_DECISION_REASONS.DEADLIFT_TAPER_RECOVERY,
    SMART_DECISION_REASONS.FREQUENCY_RECOVERY].includes(summary.reason)) {
    return getSmartDecisionReasonDisplayText(summary, t, workout, meetDayEnabled);
  }
  return null;
}

export function SmartWorkoutHeader({ contentTitle, workout, t = translations.en, meetDayEnabled = false }) {
  const explanation = getSmartWorkoutExplanation(workout, t, meetDayEnabled);
  return (
    <div>
      <ScreenTitle title={contentTitle || getSmartDayTypeDisplayLabel(workout?.smartDayType, t)} />
      {explanation && (
        <p data-testid="smart-workout-explanation" style={{
          margin: '0 auto 8px', maxWidth: 420, textAlign: 'center',
          color: THEME.muted, fontSize: RESPONSIVE_CONTENT_UI.bodyFontSize,
          lineHeight: 1.4,
        }}>{explanation}</p>
      )}
    </div>
  );
}

function LiftLoadDialog({ workout, t, close, save }) {
  const openLifts = workout.lifts.filter(hasOpenLoad);
  const [values, setValues] = useState(() => Object.fromEntries(openLifts.map(({ lift }) =>
    [lift, workout.liftReductions?.[lift] || 0])));
  const [ongoing, setOngoing] = useState(Boolean(workout.ongoingReduction));
  useEffect(() => {
    const dismiss = event => {
      if (event.type === 'keydown' && event.key !== 'Escape') return;
      event.preventDefault();
      close();
    };
    document.addEventListener('keydown', dismiss);
    window.addEventListener('kelani-data-back', dismiss);
    return () => {
      document.removeEventListener('keydown', dismiss);
      window.removeEventListener('kelani-data-back', dismiss);
    };
  }, [close]);
  const row = { display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 6 };
  return <SettingsModal title={t.liftLoadTitle} onClose={close}>
    {workoutHasUserProgress(workout) && <p style={{ marginTop: 0 }}>{t.remainingLoadHint}</p>}
    {openLifts.map(block => <fieldset key={block.lift} style={{ border: 0, padding: 0, margin: '0 0 16px', minWidth: 0 }}>
      <legend style={{ margin: '0 auto 6px', fontWeight: 'bold' }}>{workoutLiftBlockLabel(block, t)}</legend>
      <div style={row}>
        {LOAD_REDUCTIONS.map(amount => {
          const selected = values[block.lift] === amount;
          return <button type="button" data-kelani-button-layout="selection" key={amount} aria-pressed={selected}
            style={{ ...compactModalActionButtonStyle(selected ? 'primary' : 'secondary', '0', 48),
              flex: '1 0 auto', padding: '8px 5px', minHeight: 44, fontSize: '0.9rem' }}
            onClick={() => setValues(prev => ({ ...prev, [block.lift]: amount }))}>
            {amount ? `−${amount}%` : t.liftLoadNormal}
          </button>;
        })}
      </div>
    </fieldset>)}
    {[false, true].map(keep => <label key={String(keep)} style={{ display: 'flex', alignItems: 'center', gap: 8, minHeight: 44 }}>
      <input type="radio" name="load-duration" checked={ongoing === keep} onChange={() => setOngoing(keep)} />
      {keep ? t.liftLoadOngoing : t.liftLoadToday}
    </label>)}
    <div style={{ ...row, marginTop: 12 }}>
      <button type="button" style={compactModalActionButtonStyle('primary', '0', 100)}
        onClick={() => { save(values, ongoing); close(); }}>{t.save}</button>
      <button type="button" style={compactModalActionButtonStyle('secondary', '0', 100)} onClick={close}>{t.cancel}</button>
    </div>
  </SettingsModal>;
}

function reducedLoadSummary(workout, t) {
  return workout.lifts.filter(block => workout.liftReductions[block.lift])
    .map(block => `${workoutLiftBlockLabel(block, t)} −${workout.liftReductions[block.lift]}%`).join(' · ') || null;
}

function FooterIcon({ name }) {
  const paths = {
    warning: 'M12 3 2 21h20L12 3zM12 10v4m0 3v.1',
    cancel: 'M5 5l14 14M19 5L5 19',
    activate: 'M6 4l13 8-13 8z',
    view: 'M2 12Q12 -3 22 12Q12 27 2 12 M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
    combinations: 'M3 6h4c5 0 5 12 10 12h4m-3-3 3 3-3 3M3 18h4c1.5 0 2.5-1 3.5-2.5m3-7C14.5 7 15.5 6 17 6h4m-3-3 3 3-3 3',
    editExercises: 'M4 16 16 4a2.8 2.8 0 0 1 4 4L8 20l-5 1zM14 6l4 4',
    restart: 'M3 4v6h6 M3 10a9 9 0 1 1 2 8',
    complete: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M8 12l3 3 5-6',
    load: 'M2 12h20 M3 9v6 M6 6v12 M18 6v12 M21 9v6',
    setup: 'M3 7h3m4 0h11M3 17h11m4 0h3 M10 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0 M18 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  };
  return <svg width="22" height="22" viewBox="0 0 24 24" stroke="currentColor" fill="none"
    strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]} /></svg>;
}

function ConfirmationMessage({ id, icon = 'warning', children }) {
  return <div className="confirmation-message">
    <FooterIcon name={icon} />
    <p id={id}>{children}</p>
  </div>;
}

function ConfirmationActions({ t, onCancel, onConfirm, label, disabled = false, cancelLabel = t.cancel, variant = 'primary' }) {
  return <div className="kelani-button-grid confirmation-actions">
    <button type="button" autoFocus disabled={disabled} onClick={onCancel}>{cancelLabel}</button>
    <button type="button" disabled={disabled} onClick={onConfirm} style={actionButtonColors(variant)}>{label}</button>
  </div>;
}

function RestartWorkoutButton({ t, onRestart, onConfirming }) {
  const [confirming, setConfirming] = useState(false);
  const close = () => { setConfirming(false); onConfirming?.(false); };
  useEffect(() => {
    if (!confirming) return undefined;
    const dismiss = event => {
      if (event.type === 'keydown' && event.key !== 'Escape') return;
      event.preventDefault();
      close();
    };
    document.addEventListener('keydown', dismiss);
    window.addEventListener('kelani-data-back', dismiss);
    return () => {
      document.removeEventListener('keydown', dismiss);
      window.removeEventListener('kelani-data-back', dismiss);
    };
  }, [confirming, onConfirming]);
  return <>
    <button type="button" data-kelani-button-size={onConfirming ? 'contextual' : undefined}
      style={onConfirming ? undefined : compactModalActionButtonStyle('secondary', 0)}
      aria-label={t.restartWorkout} onClick={() => { setConfirming(true); onConfirming?.(true); }}><FooterIcon name="restart" /><span>{onConfirming ? t.restartWorkout : t.footerRestart}</span></button>
    {confirming && <SettingsModal zIndex={700} title={t.restartWorkout} onClose={close}>
      <div role="alertdialog" aria-modal="true" aria-label={t.restartWorkout} aria-describedby="restart-warning">
        <ConfirmationMessage id="restart-warning" icon="restart">{t.restartWarning}</ConfirmationMessage>
        <ConfirmationActions t={t} onCancel={close} label={t.confirmRestart}
          onConfirm={() => { close(); onRestart(); }} />
      </div>
    </SettingsModal>}
  </>;
}

// Measure the rendered labels so translations and font changes use the same fit rule.
function observeWorkoutColumns(grid) {
  const labels = grid.querySelectorAll(':scope > button > span, :scope > .workout-completion-slot > button > span');
  if (labels.length !== 4 || typeof ResizeObserver !== 'function') return;
  const measure = () => {
    const gap = parseFloat(getComputedStyle(grid).columnGap);
    let required = 48;
    for (const label of labels) {
      const button = getComputedStyle(label.parentElement);
      const inset = parseFloat(button.paddingLeft) + parseFloat(button.paddingRight)
        + parseFloat(button.borderLeftWidth) + parseFloat(button.borderRightWidth);
      if (label.getClientRects().length === 0 || label.scrollHeight > parseFloat(button.lineHeight) + 1) {
        required = Infinity;
        break;
      }
      required = Math.max(required, Math.ceil(label.getBoundingClientRect().width + inset));
    }
    grid.toggleAttribute('data-single-row', grid.clientWidth >= 4 * required + 3 * gap);
  };
  const observer = new ResizeObserver(measure);
  observer.observe(grid);
  labels.forEach(label => observer.observe(label));
  measure();
  return () => {
    observer.disconnect();
    grid.removeAttribute('data-single-row');
  };
}

export function WorkoutActions({ review, finishTips, correctionAction, planAction, workout, workoutSetup, onSaveSetup, smartModel, isReadOnly, onRestart,
  canChangeReturnTraining, onChooseReturnTraining, t, children }) {
  const [editing, setEditing] = useState(false);
  const legacy = workout?.smartReturnTraining && !workout.liftReductions;
  const canChoose = Boolean(workout?.lifts?.length && smartModel && !isReadOnly &&
    workout?.type === 'training' && !workout.completed &&
    canChangeReturnTraining && onChooseReturnTraining && workout.lifts.some(hasOpenLoad) &&
    (!legacy || !workoutHasUserProgress(workout)));
  const hasSetup = Boolean(onSaveSetup && smartModel && !isReadOnly && workout.type === 'training' && !workout.completed);
  const canRestart = onRestart && !isReadOnly && !workout.completed && workoutHasUserProgress(workout);
  const restart = canRestart && !hasSetup
    ? <RestartWorkoutButton t={t} onRestart={onRestart} /> : null;
  const adjust = canChoose && <button type="button" aria-label={legacy ? t.smartReturnTrainingRestore : t.smartReturnTrainingChoose} onClick={() => legacy ? onChooseReturnTraining(false) : setEditing(true)}
        style={{
          ...workoutCompletionButtonStyle(), margin: 0, padding: '10px 12px',
          flex: '0 1 160px', minWidth: 0, maxWidth: 'calc(50% - 4px)',
        }}>
        <FooterIcon name="load" /><span>{legacy ? t.actionRestore : t.footerLoad}</span>
      </button>;
  const setup = hasSetup
    ? <WorkoutSetupSection inWorkout onRestart={canRestart ? onRestart : undefined} lifts={workout.lifts?.map(block => block.lift)} workoutSetup={workoutSetup} onSave={onSaveSetup} t={t} /> : null;
  const secondary = [restart, adjust, setup].filter(Boolean);
  const actionGrid = Boolean(planAction && !isReadOnly && secondary.length === 2);
  const hasRestart = Boolean(restart);

  const actionRef = useRef(null);
  useLayoutEffect(() => {
    if (actionGrid) return observeWorkoutColumns(actionRef.current);
  }, [actionGrid, hasRestart, hasSetup, t]);
  const compactCompletion = (smartModel || secondary.length || planAction) && !isReadOnly && children.props.children === t.completeWorkout;
  return (
    <div ref={actionRef} className="kelani-button-grid workout-actions" data-testid="workout-actions" data-action-grid={actionGrid} style={{
      display: actionGrid ? 'grid' : 'flex', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'stretch',
      gap: 8, margin: workoutCompletionButtonMargin(), minWidth: 0,
      flexShrink: 0, padding: '4px 0', boxSizing: 'border-box',
      minHeight: 'calc(var(--kelani-button-height) + 8px)',
    }}>
      {finishTips && <FirstWorkoutTip step="firstFinishTip" t={t} onSkip={finishTips}
        label={compactCompletion ? t.footerComplete : t.completeWorkout} />}
      <div className="workout-completion-slot">
        {review ? (
          <span className="recap-status">
            <span className="kelani-program-completed-mark" aria-hidden="true">✓</span> {t.workoutCompleted}
          </span>
        ) : React.cloneElement(children, {
          style: { ...children.props.style, margin: 0 },
          ...(compactCompletion && { 'aria-label': t.completeWorkout, className: 'workout-finish' }),
          children: <><FooterIcon name={isReadOnly && !workout.completed ? 'view' : 'complete'} />
            <span>{compactCompletion ? t.footerComplete : children.props.children}</span></>,
        })}
        {review}
        {correctionAction}
        {planAction}
        {restart}{adjust}{setup}
      </div>
      {canChoose && editing && <LiftLoadDialog workout={workout} t={t} close={() => setEditing(false)} save={onChooseReturnTraining} />}
    </div>
  );
}

function WorkoutWeightLimitNotice({ workout, t }) {
  const sets = (workout.lifts?.length ? workout.lifts : [workout]).flatMap(block => block.sets || []);
  const unavailable = sets.some(set => set.weightLimitUnavailable);
  const capped = sets.some(set => set.weightLimitRepCapped && set.weightLimitPrescription && !set.weightLimitDisabled);
  if (!unavailable && !capped) return null;
  return <p style={{ textAlign: 'center', margin: '8px 0', fontSize: 'inherit' }}>
    {unavailable && t.weightLimitUnavailable}
    {unavailable && capped && <br />}
    {capped && t.weightLimitRepCapped}
  </p>;
}

function FirstWorkoutTip({ step, t, onSkip, label }) {
  const icons = {
    firstSetTip: <><circle cx="12" cy="12" r="9" /><path d="m8 12 3 3 5-6" /></>,
    firstRestTip: <><circle cx="12" cy="14" r="8" /><path d="M10 2h4m-2 0v4m6 2 2-2m-8 4v4l3 2" /></>,
    firstFinishTip: <path d="M7 3h10v6a5 5 0 0 1-10 0Zm0 2H3q0 6 5 6m9-6h4q0 6-5 6m-4 3v6m-4 1h8" />,
  };
  return <aside className="first-workout-tip">
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{icons[step]}</svg>
    <span role="status">{label ? t[step].replace('{action}', label) : t[step]}</span>
    <button type="button" data-kelani-button-size="contextual" onClick={onSkip}
      aria-label={t.skipWorkoutTips} title={t.skipWorkoutTips}>
      <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor"
        strokeWidth="1.8" strokeLinecap="round"><path d="m5 5 10 10M15 5 5 15" /></svg>
    </button>
  </aside>;
}

function CompletedSets({ liftBlock, completedWorkoutIsMeet, weightUnit, benchPressVariant, t }) {
  const groups = [];

  (liftBlock.sets || []).forEach((set, i) => {
    const setLabel = set.labelKey ? t[set.labelKey] : set.label || `${t.set} ${i + 1}`;
    const isInvalidSet = set.failed || set.skipped || !set.done;
    const isSuccessfulThirdAttempt = completedWorkoutIsMeet && isCompletedSuccessfulThirdAttempt(set);
    const effortLabel = getSetEffortLabel(set.effort, t);
    const weightText = `${formatWorkoutWeightFromKg(
      set.weight,
      weightUnit,
      t,
      liftBlock.lift,
      liftBlock.benchPressVariant || benchPressVariant
    )}${set.perSide ? ` ${t.perSideSuffix}` : ''}`;
    const key = [
      setLabel,
      set.reps,
      weightText,
      isInvalidSet ? 'invalid' : 'done',
      isSuccessfulThirdAttempt ? 'successful-third' : '',
      effortLabel || '',
    ].join('|');

    const previous = groups[groups.length - 1];
    if (previous?.key === key) {
      previous.count += 1;
      return;
    }

    groups.push({
      key,
      label: setLabel,
      reps: set.reps,
      weightText,
      isInvalidSet,
      isSuccessfulThirdAttempt,
      effortLabel,
      count: 1,
    });
  });

  return groups.map((group, i) => (
    <div
      key={`force-${liftBlock.lift}-${i}-${group.key}`}
      style={{
        display: 'grid',
        gridTemplateColumns: '1fr auto',
        gap: 12,
        padding: '4px 0 4px 8px',
        opacity: group.isInvalidSet ? 0.75 : 1,
        borderLeft: group.isInvalidSet && completedWorkoutIsMeet
          ? `3px solid ${FAILED_SET_COLOR}`
          : group.isSuccessfulThirdAttempt
            ? `3px solid ${THEME.green}`
            : '3px solid transparent'
      }}
    >
      <div>
        <div style={{
          color: group.isSuccessfulThirdAttempt ? THEME.green : THEME.text,
          fontWeight: 800
        }}>
          {group.isInvalidSet ? '✕ ' : '✓ '}
          {group.label}
        </div>

        {group.effortLabel && (
          <div style={{
            color: THEME.muted,
            fontSize: responsiveFontSize(12),
            fontWeight: 700,
            marginTop: 2
          }}>
            {group.effortLabel}
          </div>
        )}
      </div>

      <strong style={{
        color: group.isInvalidSet
          ? FAILED_SET_COLOR
          : group.isSuccessfulThirdAttempt
            ? THEME.green
            : '#ffffff',
        whiteSpace: 'nowrap'
      }}>
        {group.count}×{group.reps}×{group.weightText}
      </strong>
    </div>
  ));
}

function TrainingResult({ workout, t, unit, variant, ...props }) {
  const count = !workout.workoutEffortManuallyChosen && ['hard', 'tooMuch', 'veryhard', 'max'].includes(workout.workoutEffort)
    ? countFailedOrSkippedSetsFromSnapshot(workout) : 0;
  return <WorkoutRecap {...props} {...{ workout, t, unit, variant }} accent={getLiftThemeColor}
    effort={getWorkoutEffortLabel(workout.workoutEffort, t)}
    effortNotice={count > 0 && (count === 1 ? t.workoutEffortAutoTooMuchOne
      : t.workoutEffortAutoTooMuch.replace('{count}', count))}
    renderSets={block => <CompletedSets liftBlock={block} weightUnit={unit} benchPressVariant={variant} t={t} />} />;
}

function ReviewTraining({ t, onShare, sharing, failed, download, resetShare, ...props }) {
  const [open, setOpen] = useState(false);
  return <>
    <button className="workout-correct-action review-training" type="button" aria-expanded={open}
      aria-haspopup="dialog" onClick={() => setOpen(true)}>
      <Trophy /><span>{t.viewTrainingResult}</span>
    </button>
    {open && <SheetOverlay>
      <AdaptiveDialogPanel role="dialog" aria-modal="true" aria-label={t.viewTrainingResult}
        style={{ width: '100%', maxWidth: 500, background: THEME.bg, padding: 14, color: THEME.text }}>
        <SheetHeader title={t.viewTrainingResult} closeLabel={t.close} onClose={() => { resetShare(); setOpen(false); }}
          action={onShare && <WorkoutShareButton label={t.shareWorkout} disabled={sharing}
            onClick={() => onShare(buildVolumeCard({ ...props, t, shareWorkout: true }))} />} />
        <DownloadNotice t={t} name={download} />
        {failed && <p role="alert">{t.shareError}</p>}
        <TrainingResult {...props} t={t} />
      </AdaptiveDialogPanel>
    </SheetOverlay>}
  </>;
}

export function CurrentWorkout({
  onSkipTips,
  onShareWorkoutCard,
  history = [], onNoteChange, correction, liftRecords, onReplaceLift, variantStep = 0.5,
  trainingModel = TRAINING_MODELS.CLASSIC, workout, currentCycle, totalWorkouts, onRestart, onSaveSetup, onTogglePrepItem, onToggleWarmup, onWarmupWeight, onExtraWarmup, onExtraSet, weightLimits, onToggleSet, onMarkSetFailed, onRestoreSetWeight, onToggleAccessorySet, onMarkAccessorySetFailed, onRestoreAccessoryWeight, onToggleCooldownItem, onToggleMeetWarmup, onToggleMeetSet, onMarkLiftBlockSetFailed, onRestoreLiftBlockSetWeight, onLiftBlockWeightChange, onWeightChange, onAccessoryWeightChange, onToggleWeightLimit, onComplete, onViewAll, onActivateWorkout, onChooseReturnTraining, daysSinceLastWorkout = null, canChangeReturnTraining = false, showNewCycle, newCyclePRs, onStartNewCycle, isReadOnly, t, weightUnit = WEIGHT_UNITS.KG, benchPressVariant = 'standard', preparationMode = 'basicFirst', workoutSetup = null, timer, onAdjustTimer, onPauseTimer, onSkipTimer, onShowPlateCalculator, athleteLevel, eStrengthRatio, eStrengthMax, latestBodyWeight, currentE1RMs = {}, meetProjectionDateLabel = '', scheduledDateKey = '', scheduleToday = new Date(), language = 'en' }) {
  const smartModel = isSmartTrainingModel(trainingModel);
  const effectiveBenchPressVariant = workout?.type === 'meet' ? 'standard' : benchPressVariant;
  const [showActivateConfirm, setShowActivateConfirm] = useState(false);
  const [selectedExerciseGuideLift, setSelectedExerciseGuideLift] = useState(null);

  const [selectedMainLift, setSelectedMainLift] = useState(null);
  const [selectedAccessory, setSelectedAccessory] = useState(null);
  const groups = workout?.accessories || [];
  const cards = smartModel && workout?.type === 'training';
  const recapShare = useDirectShare();
  const review = cards && isReadOnly && workout.completed && (
    <ReviewTraining {...{ workout, t, history, language }} cycle={currentCycle} unit={weightUnit}
      variant={effectiveBenchPressVariant} onShare={onShareWorkoutCard && recapShare.shareDirect}
      sharing={recapShare.sharing} failed={recapShare.failed} download={recapShare.download} resetShare={recapShare.resetShare} />
  );
  const { shareDirect: sharePlan, sharing: sharingPlan, failed: planFailed, download: planDownload, resetShare: resetPlan } = useDirectShare();
  useEffect(() => { resetPlan(); }, [currentCycle, workout?.number, scheduledDateKey, isReadOnly, resetPlan]);
  const editableCards = cards && !isReadOnly;
  const tips = editableCards && !workout.completed && onSkipTips;
  const [firstTimerId, setFirstTimerId] = useState(null);
  const runningId = tips && timer?.placement?.workoutNumber === workout.number ? timer.id : null;
  useEffect(() => {
    if (runningId != null) setFirstTimerId(previous => previous ?? runningId);
  }, [runningId]);
  const loggedSets = tips ? (workout.lifts || [workout]).reduce((total, block) =>
    total + (block.warmups || []).filter(set => set.done).length +
    (block.sets || []).filter(set => set.done).length, 0) : 0;
  const tip = step => tips ? <FirstWorkoutTip step={step} t={t} onSkip={onSkipTips} /> : null;
  const openLifts = editableCards ? (workout.lifts || []).filter(block =>
    block.warmups?.some(set => !set.done) || block.sets?.some(set => !set.done)) : [];
  const preferredLift = selectedMainLift && selectedMainLift.cycle === currentCycle && selectedMainLift?.number === workout?.number &&
    openLifts.some(block => block.lift === selectedMainLift.lift) ? selectedMainLift.lift : null;
  if (selectedMainLift && !preferredLift) setSelectedMainLift(null);
  const previousNotes = useMemo(() => previousExerciseNotes(history), [history]);
  function noteFor(id, title, subpanel) {
    if (!smartModel || workout.type !== 'training') return null;
    const text = exerciseNoteText(workout, id);
    if ((!editableCards || !onNoteChange) && !text.trim()) return null;
    return <ExerciseNote subpanel={subpanel} t={t} title={title} text={text} previous={previousNotes.get(id)}
      onChange={editableCards && onNoteChange ? value => onNoteChange(id, value) : null} />;
  }
  const [repAttempt, setRepAttempt] = useState(null);
  function logWorkSet(li, index) {
    const block = li == null ? workout : workout.lifts[li];
    if (editableCards && isExerciseGuideAvailableForLiftBlock(block, effectiveBenchPressVariant)) {
      const record = repOpportunity(block, index, bestGuideSets(guideSessions(history, block.lift)));
      setRepAttempt(record && { ...record, li, cycle: currentCycle, number: workout.number });
    }
    if (li == null) onToggleSet(index);
    else onToggleMeetSet(li, index);
  }
  function recordSheet(block, index) {
    if (!editableCards || workout.completed) return null;
    const target = isExerciseGuideAvailableForLiftBlock(block, effectiveBenchPressVariant) ? block : null;
    const attempted = repAttempt?.li == null ? workout : workout.lifts?.[repAttempt.li];
    const actual = attempted?.sets?.[repAttempt?.index];
    const logged = repAttempt && repAttempt.number === workout.number && repAttempt.cycle === currentCycle &&
      attempted?.lift === repAttempt.lift && actual?.done && !actual.failed && !actual.skipped &&
      Number(actual.weight) === repAttempt.weight && Number(actual.reps) === repAttempt.reps ? repAttempt : null;
    return <RepRecordSheet key={JSON.stringify([currentCycle, workout.number])} block={target}
      {...{ index, logged, history, weightUnit, t }} clearLogged={() => setRepAttempt(null)} />;
  }
  function liftNote(block) {
    const index = workout.lifts?.indexOf(block);
    const replace = editableCards && onReplaceLift && index >= 0 && canReplaceLift(workout, block) &&
      (block.lift !== 'Bench' || effectiveBenchPressVariant === 'standard');
    return noteFor(liftNoteId(block, effectiveBenchPressVariant), workoutLiftBlockLabel(block, t, effectiveBenchPressVariant),
      replace ? close => <VariantPicker {...{ workout, index, history, t }} step={variantStep} unit={weightUnit}
        maximum={getLiftWeightLimit(block.lift, weightLimits, latestBodyWeight)}
        apply={(id, weights) => { onReplaceLift(index, id, weights); close(); }} /> : null);
  }
  const canChooseAccessory = editableCards;
  const openGroup = group => group.done?.some(done => !done);
  const groupId = (group, index) => JSON.stringify([currentCycle, workout.number, group.key ?? index]);
  const selectedIndex = canChooseAccessory
    ? groups.findIndex((group, index) => openGroup(group) && groupId(group, index) === selectedAccessory)
    : -1;
  const activeAccessoryIndex = selectedIndex >= 0 ? selectedIndex : groups.findIndex(openGroup);
  const multipleOpen = canChooseAccessory && groups.filter(openGroup).length > 1;

  function accessoryFocus(group, index, ready) {
    return {
      cards,
      // Keep the just-logged set available for corrections during rest.
      // Unlike an inline timer, the pinned clock allows a manual collapse.
      resting: pinned && isTimerFor({ type: 'accessory', accIndex: index }),
      note: noteFor('accessory:' + (group.key || group.nameKey || group.name), t[group.nameKey] || group.name),
      isActiveGroup: ready && !isReadOnly && index === activeAccessoryIndex,
      onSelectGroup: ready && multipleOpen && openGroup(group)
        ? () => setSelectedAccessory(groupId(group, index)) : undefined,
    };
  }

  function isTimerFor(placement) {
    if (isReadOnly || !timer || !timer.placement) return false;
    if (timer.placement.workoutNumber !== workout.number) return false;

    return Object.keys(placement).every(key => {
      if (key === 'accIndex' && timer.placement.accessoryKey) {
        return groups[placement.accIndex]?.key === timer.placement.accessoryKey;
      }
      return timer.placement[key] === placement[key];
    });
  }

  // Keep the timer outside the scrolling list, independent of which card is open.
  const pinned = editableCards && !workout.completed;
  const workoutHeader = pinned && (
    <div className="workout-top" style={{ '--workout-circle-size': WORKOUT_CIRCLE_SIZE }}>
      {isTimerFor({}) && renderTimer()}
      <WorkoutProgress workout={workout} t={t} />
    </div>
  );

  function renderInlineTimer(placement) {
    return !pinned && isTimerFor(placement) ? renderTimer() : null;
  }

  function renderTimer() {

    return (
      <RestTimer
        key={timer.id}
        pinned={pinned}
        hint={runningId != null && (firstTimerId ?? runningId) === runningId && tip('firstRestTip')}
        seconds={timer.seconds}
        endTime={timer.endTime}
        pausedMs={timer.pausedMs}
        onSkip={onSkipTimer}
        onPause={onPauseTimer}
        onAdjust={onAdjustTimer}
        t={t}
      />
    );
  }


  function renderPlanShare() {
    if (!onShareWorkoutCard || !smartModel || workout.type !== 'training' || workout.completed) return null;
    const date = parseWorkoutDateKey(scheduledDateKey);
    if (!date) return null;
    function share() {
      const groups = getWorkoutPlanGroups(workout, t, weightUnit, effectiveBenchPressVariant);
      const accessories = (workout.accessories || []).flatMap(acc => {
        const name = t[acc.nameKey];
        const value = accessoryPlan(acc, weightUnit);
        return typeof name === 'string' && value
          ? [{ label: [name, acc.perSide && t.perSide].filter(Boolean).join(' '), value }] : [];
      });
      const dateLabel = new Intl.DateTimeFormat(workoutScheduleLocale(language), {
        weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
      }).format(new Date(date + 'T12:00:00'));
      const card = buildAchievementCard({ kind: 'plan', cycle: currentCycle, workoutNumber: workout.number,
        t, plan: { groups, accessories, dateLabel } });
      if (isReadOnly && Capacitor.getPlatform() === 'android') return sharePlan(card);
      onShareWorkoutCard(card);
    }
    return <WorkoutShareButton disabled={sharingPlan} onClick={share} label={t.shareWorkoutPlan}>
      <span>{isReadOnly ? t.shareWorkoutPlan : t.shareAction}</span>
    </WorkoutShareButton>;
  }
  function renderCorrectionAction() {
    if (isReadOnly && workout.completed && smartModel && correction && workout.type === 'training') {
      return <WorkoutCorrectionSheet key={currentCycle + ':' + workout.number}
        slot={currentCycle + ':' + workout.number} language={language} {...correction} history={history} unit={weightUnit}
        t={t} benchPressVariant={effectiveBenchPressVariant}
        label={block => workoutLiftBlockLabel(block, t, effectiveBenchPressVariant)} />;
    }
    return null;
  }

  function renderActivateWorkoutCard() {
    if (!isReadOnly || workout.completed || !onActivateWorkout) return null;

    const workoutNumber = workout?.number || '-';
    const confirmText = t.activateWorkoutConfirmText
      .replaceAll('{workout}', workoutNumber);

    return (
      <div style={{
        marginBottom: 10,
        padding: '8px 0',
        border: 'none',
        borderRadius: 0,
        background: 'transparent',
        color: THEME.muted,
        fontSize: 12,
        fontWeight: 800,
        textAlign: 'center'
      }}>
        <div>{t.preview}</div>

        {!showActivateConfirm && onActivateWorkout && (
          <div className="workout-actions" style={{ margin: '8px auto 0' }}>
            <button type="button" className="workout-activate" onClick={() => setShowActivateConfirm(true)}>
              <FooterIcon name="activate" /><span>{t.activateWorkout}</span>
            </button>
          </div>
        )}

        {showActivateConfirm && (
          <div style={{
            marginTop: 10,
            padding: 10,
            border: `2px solid ${THEME.primary}`,
            borderRadius: 8,
            background: THEME.bg,
            color: THEME.text,
            textAlign: 'left',
            lineHeight: 1.35
          }}>
            <div style={{
              color: THEME.text,
              fontSize: 14,
              fontWeight: 900,
              marginBottom: 6,
              textAlign: 'center'
            }}>
              {t.activateWorkoutConfirmTitle}
            </div>

            <div style={{
              color: THEME.muted,
              fontSize: 12,
              fontWeight: 700,
              marginBottom: 10,
              textAlign: 'center'
            }}>
              {confirmText}
            </div>

            <div className="workout-actions" style={{ display: 'flex', gap: 8, margin: '0 auto' }}>
              <button type="button" className="workout-cancel" onClick={() => setShowActivateConfirm(false)}>
                <FooterIcon name="cancel" /><span>{t.cancel}</span>
              </button>
              <button type="button" className="workout-activate" onClick={() => {
                setShowActivateConfirm(false);
                onActivateWorkout();
              }}>
                <FooterIcon name="activate" /><span>{t.activateWorkout}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (workout.type === 'rest' && workout.completed) {
    return <CompletedRestDay cycle={currentCycle} correction={smartModel && correction}
      {...{ workout, history, language, t }} />;
  }

  if (workout.type === 'rest') {
    const scheduledLabel = formatWorkoutScheduleDate(scheduledDateKey, {
      language, today: scheduleToday, todayLabel: t.today, tomorrowLabel: t.tomorrow,
      omitTodayDate: true, omitTomorrowDate: true,
    });
    const reason = smartModel && getSmartWorkoutExplanation(workout, t, workoutSetup?.meetDayEnabled === true);
    return (
      <RestDayScreen title={<WorkoutTitle workout={workout} t={t} benchPressVariant={effectiveBenchPressVariant} />}
        badge={!isReadOnly && scheduledLabel} activation={renderActivateWorkoutCard()}
        message={<>{reason || t.restDayNoLifting}{!isReadOnly && ` ${t.restReadyNextWorkout}`}</>}>
          <WorkoutCompletionButton
            onClick={() => {
              if (isReadOnly) return;
              onComplete('easy');
            }}
            data-testid="complete-rest-day-button"
            style={{ margin: '0 auto', fontSize: '1rem' }}
            disabled={isReadOnly}
            enabled={!isReadOnly}
            active={shouldFocusWorkoutCompletion({
              isReadOnly,
              restDay: true,
            })}
          >
            <FooterIcon name={isReadOnly && !workout.completed ? 'view' : 'complete'} />
            <span>{isReadOnly ? t.previewNotCompletable : t.completeRestDay}</span>
          </WorkoutCompletionButton>
      </RestDayScreen>
    );
  }

    if (workout.type === 'meet' || (workout.type === 'training' && (workout.lifts || []).length > 0)) {

    const isMeetDay = workout.type === 'meet';
    const allMeetDone = (workout.lifts || []).every(liftBlock =>
      (liftBlock.sets || []).every(s => s.done)
    );
    const allAccessoriesDone = (workout.accessories || []).every(acc =>
      (acc.done || []).every(Boolean)
    );
    const workoutPrepItems = workout.prepItems || [];
    const owners = preparationOwners(workout, workoutSetup, preparationMode, preferredLift);
    const scheduledLifts = workout.lifts.map(block => block.lift);
    function logPreparation(index, skip) {
      const key = workoutPrepItems[index].labelKey;
      const shared = editableCards && scheduledLifts.filter(lift =>
        workoutSetup?.preparation?.byLift?.[lift]?.some(item => item.key === key)).length > 1;
      if (shared) return onTogglePrepItem(index, Boolean(skip), owners[index]);
      return skip ? onTogglePrepItem(index, true) : onTogglePrepItem(index);
    }
    const activeStep = getActiveMultiLiftStep(workout, editableCards ? workoutSetup : null, preparationMode, owners, preferredLift);
    const allPrepDone = workoutPrepItems.every(item => item.done);
    const allWarmupsDone = (workout.lifts || []).every(liftBlock =>
      (liftBlock.warmups || []).every(warmup => warmup.done)
    );
    const allMainLiftSetsDone = allMeetDone && (isMeetDay || allWarmupsDone);
    const requiredSetsDone = allMainLiftSetsDone && (isMeetDay || allAccessoriesDone);
    const allCooldownDone = (workout.cooldownItems || []).every(item => item.done);
    const completionHasDynamicFocus = shouldFocusWorkoutCompletion({
      isReadOnly,
      prepDone: isMeetDay ? allPrepDone : true,
      warmupsDone: allWarmupsDone,
      mainSetsDone: allMeetDone,
      accessoriesDone: allAccessoriesDone,
      cooldownDone: allCooldownDone,
    });

    return (
      <div style={isMeetDay ? meetWorkoutScreenStyle() : activeWorkoutScreenStyle()}>
        {recordSheet(activeStep?.type === 'set' ? workout.lifts[activeStep.liftIndex] : null, activeStep?.index)}
        {selectedExerciseGuideLift && (
          <ExerciseGuideModal
            isMeetDay={isMeetDay}
            lift={selectedExerciseGuideLift}
            history={history}
            records={liftRecords?.[selectedExerciseGuideLift]}
            weightUnit={weightUnit}
            t={t}
            onClose={() => setSelectedExerciseGuideLift(null)}
          />
        )}



        {workoutHeader}
        <div
          data-testid="screen-scroll-content"
          style={scrollableScreenContentStyle(isMeetDay ? {
            display: 'flex',
            flexDirection: 'column',
          } : {
            display: 'grid',
            // Keep each preparation, lift and accessory block at its full
            // content height. Implicit auto rows may shrink overflow-hidden
            // blocks until only their headings remain visible.
            gridAutoRows: 'max-content',
            alignContent: 'space-between',
          })}
        >
        {!smartModel && <ScreenTitle title={<WorkoutTitle workout={workout} t={t} benchPressVariant={effectiveBenchPressVariant} />} />}
        {smartModel && (
          <div data-testid="workout-header-secondary" style={appHeaderSecondaryStyle()}>
            <SmartWorkoutHeader
              meetDayEnabled={workoutSetup?.meetDayEnabled === true}
              contentTitle={<WorkoutTitle workout={workout} t={t} benchPressVariant={effectiveBenchPressVariant} />}
              workout={workout}
              t={t}
            />
          </div>
        )}

        {renderActivateWorkoutCard()}
      <WorkoutWeightLimitNotice workout={workout} t={t} />

        <div style={isMeetDay
          ? meetWorkoutLiftCollectionStyle()
          : { display: 'flex', flexDirection: 'column' }}>
          {(workout.lifts || []).map((liftBlock, li) => {
          const prepIndices = preparationIndices(workout, editableCards ? workoutSetup : null, owners, liftBlock.lift);
          const firstIncompleteWarmup = (liftBlock.warmups || []).findIndex(w => !w.done);
          const firstIncompleteSet = (liftBlock.sets || []).findIndex(s => !s.done);
          const allWarmupsDone = (liftBlock.warmups || []).every(w => w.done);
          const sets = liftBlock.sets || [];
          const splitTopSet = !isMeetDay && sets.length > WORKOUT_GRID_COLUMNS &&
            isTopSetLabel(sets[0].labelKey) && sets.slice(1).every(set => set.labelKey === 'backoff');
          // Saved Smart workouts may omit the original prescription. Keep work
          // sets together even when the route metadata is unavailable.
          const separateSetRows = smartModel || splitTopSet || isMeetDay || Boolean(liftBlock.smartPrescription?.idealRouteStage);
          const warmupCount = liftBlock.warmups?.length || 0;
          const combinePrep = !isMeetDay && prepIndices.length > 0 && warmupCount > 0 &&
            prepIndices.length + warmupCount <= 4;
          const groupWarmupsAndTop = !combinePrep && splitTopSet && warmupCount < WORKOUT_GRID_COLUMNS;
          const totalSets = warmupCount + sets.length;
          const sharedRow = !combinePrep && !isMeetDay && totalSets <= WORKOUT_GRID_COLUMNS;
          const firstWorkRow = Math.ceil(warmupCount / WORKOUT_GRID_COLUMNS) + 1;
          const workSetPosition = index => {
            if (sharedRow) return centeredMeetItemStyle(totalSets, warmupCount + index);
            if (groupWarmupsAndTop) return index === 0
              ? centeredMeetItemStyle(warmupCount + 1, warmupCount)
              : centeredMeetItemStyle(sets.length - 1, index - 1, 2);
            if (combinePrep && !splitTopSet) return centeredMeetItemStyle(sets.length, index, 2);
            if (!separateSetRows) return undefined;
            if (splitTopSet) return index === 0
              ? centeredMeetItemStyle(1, 0, firstWorkRow)
              : centeredMeetItemStyle(sets.length - 1, index - 1, firstWorkRow + 1);
            return centeredMeetItemStyle(sets.length, index, firstWorkRow);
          };
          const preparation = prepIndices.length > 0 && (
            <section className={combinePrep ? 'inline-preparation' : 'lift-preparation'}
              aria-label={t.prepTitle} style={{
                '--lift-accent': getLiftThemeColor(liftBlock.plannedLift || liftBlock.lift),
                paddingInline: combinePrep ? undefined : RESPONSIVE_WORKOUT_UI.rowPaddingX,
              }}>
              {prepIndices.map(index => (
                <PrepRow key={index} item={workoutPrepItems[index]} lift={liftBlock.lift}
                  isActive={!isReadOnly && activeStep?.type === 'prep' && activeStep.index === index}
                  isReadOnly={isReadOnly} onToggle={() => handleToggle(() => logPreparation(index))}
                  t={t} compact />
              ))}
            </section>
          );
          const hasActionInLaterLift = hasActionAfterMainLift(workout, li);

          return (
            <div
            key={liftBlock.lift}
              data-testid={`workout-lift-${liftBlock.lift}`}
              data-workout-focus-section="true"
              data-workout-focus-end={li === workout.lifts.length - 1 &&
                (isMeetDay || (!(workout.accessories || []).length && !(workout.cooldownItems || []).length)) ? 'true' : undefined}
              style={isMeetDay
                ? meetWorkoutLiftBlockStyle()
                : activeWorkoutLiftBlockStyle()}
            >
              <WorkoutCard enabled={cards} note={liftNote(liftBlock)} active={!isReadOnly && activeStep?.liftIndex === li}
                recentAction={editableCards && !workout.completed && <PreviousLift block={liftBlock} history={history}
                variant={effectiveBenchPressVariant} cycle={currentCycle} number={workout.number} t={t} weightUnit={weightUnit} />}
                {...(cards && liftCardProps(workout, liftBlock, t, weightUnit, effectiveBenchPressVariant,
                  prepIndices.map(index => workoutPrepItems[index])))}
                onSelect={openLifts.length > 1 && openLifts.includes(liftBlock)
                  ? () => setSelectedMainLift({ cycle: currentCycle, number: workout.number, lift: liftBlock.lift })
                  : undefined}
                timerVisible={!pinned && isTimerFor({ liftIndex: li })}
                info={cards && isExerciseGuideAvailableForLiftBlock(liftBlock, effectiveBenchPressVariant) && (
                  <button type="button" className="workout-card-info" data-kelani-button-size="contextual"
                    aria-label={`${workoutLiftBlockLabel(liftBlock, t, effectiveBenchPressVariant)}: ${t.exerciseGuide}`}
                    onClick={() => setSelectedExerciseGuideLift(liftBlock.lift)}>
                    <span aria-hidden="true">i</span>
                  </button>
                )}>
              {activeStep?.liftIndex === li && loggedSets === 0 && tip('firstSetTip')}
              {!cards && <div style={{
                padding: '2px 10px 4px',
                textAlign: 'center',
              }}>
                {(() => {
                  const guideAvailable = isExerciseGuideAvailableForLiftBlock(liftBlock, effectiveBenchPressVariant);
                  const liftColor = ({
                    Squat: THEME.red,
                    Bench: THEME.primary,
                    Deadlift: THEME.yellow,
                  }[liftBlock.lift] || THEME.text);

                  return (
                    <button
                      type="button"
                      disabled={!guideAvailable}
                      data-kelani-button-size="contextual"
                      onClick={() => guideAvailable && setSelectedExerciseGuideLift(liftBlock.lift)}
                      title={guideAvailable ? (t.exerciseGuide) : undefined}
                      aria-label={guideAvailable
                        ? `${workoutLiftBlockLabel(liftBlock, t, effectiveBenchPressVariant)}: ${t.exerciseGuide}`
                        : workoutLiftBlockLabel(liftBlock, t, effectiveBenchPressVariant)}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 7,
                        minHeight: 'clamp(32px, 7vw, 38px)',
                        padding: '4px 12px',
                        border: 'none',
                        borderRadius: 8,
                        background: 'transparent',
                        color: liftColor,
                        fontSize: RESPONSIVE_WORKOUT_UI.liftHeaderFontSize,
                        fontWeight: 900,
                        lineHeight: 1.1,
                        cursor: guideAvailable ? 'pointer' : 'default',
                      }}
                    >
                      <span>{workoutLiftBlockLabel(liftBlock, t, effectiveBenchPressVariant)}</span>
                      {guideAvailable && (
                        <span style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          width: RESPONSIVE_WORKOUT_UI.infoIconSize,
                          height: RESPONSIVE_WORKOUT_UI.infoIconSize,
                          flex: `0 0 ${RESPONSIVE_WORKOUT_UI.infoIconSize}`,
                          borderRadius: 999,
                          background: `${liftColor}26`,
                          border: `2px solid ${liftColor}`,
                          color: liftColor,
                          fontSize: RESPONSIVE_WORKOUT_UI.infoIconFontSize,
                          fontWeight: 900,
                          lineHeight: 1,
                        }}>
                          i
                        </span>
                      )}
                    </button>
                  );
                })()}
              </div>}
              {liftBlock.plannedLift && <p style={{ textAlign: 'center' }}>{t.variantInstead} {workoutLiftBlockLabel({ lift: liftBlock.plannedLift }, t)}</p>}
              {!combinePrep && preparation}
              <WorkoutLiftGrid
                testId={`workout-lift-grid-${li}`}
                columnCount={combinePrep || sharedRow || separateSetRows ? WORKOUT_ROW_TRACKS : WORKOUT_GRID_COLUMNS}
              >
                <WarmupGrid
                  mixedPreparation={combinePrep && preparation}
                  compactGrid
                  showPhaseTags
                  warmups={liftBlock.warmups || []}
                  centeredMeetRow={!combinePrep && (sharedRow || separateSetRows)}
                  rowItemCount={sharedRow ? totalSets : groupWarmupsAndTop ? warmupCount + 1 : warmupCount}
                  gridSpan={null}
                  trainingMax={liftBlock.plannedLift ? undefined : workout.smartLoadMaxes?.[liftBlock.lift]}
                  referenceSets={liftBlock.sets || []}
                  onShowPlateCalculator={liftBlock.exerciseId === 'exerciseTrapDead' ? undefined : onShowPlateCalculator}
                isReadOnly={isReadOnly}
                preparing={activeStep?.type === 'prep'}
                activeIndex={
                  !isReadOnly &&
                  (activeStep?.type === 'warmup' || (!isMeetDay && activeStep?.type === 'prep')) &&
                  li === activeStep.liftIndex
                    ? firstIncompleteWarmup
                    : -1
                }
                onToggle={wi => handleToggle(() => onToggleMeetWarmup(li, wi))}
                maximum={getLiftWeightLimit(liftBlock.lift, weightLimits, latestBodyWeight)}
                onWarmupWeight={(index, ...args) => onWarmupWeight?.(li, index, ...args)}
                onSkip={isMeetDay ? null : wi => handleToggle(() => onToggleMeetWarmup(li, wi, true))}
                renderTimer={wi => renderInlineTimer({ type: 'meetWarmup', liftIndex: li, index: wi })}
                followsPrep={prepIndices.length > 0}
                t={t}
                weightUnit={weightUnit}
                lift={liftBlock.lift}
                  benchPressVariant={effectiveBenchPressVariant}
                />

              {(liftBlock.sets || []).map((set, si) => {
                const groupedSetEntries = getWorkoutSetGroupEntries(liftBlock.sets || [], set);
                const groupedSetLabel = getWorkoutSetGroupLabel(set, liftBlock.sets || [], t);

                const secondarySetEntries = (liftBlock.sets || [])
                  .map((secondarySet, secondaryIndex) => ({ set: secondarySet, index: secondaryIndex }))
                  .filter(entry => !entry.set.extraWorkSet);

                const isSecondaryTrainingLift =
                  !isMeetDay &&
                  li > 0 &&
                  secondarySetEntries.length > 1 &&
                  !secondarySetEntries.some(({ set }) => isGroupedWorkoutSet(set));

                if (isSecondaryTrainingLift && !set.extraWorkSet) {
                  if (si !== 0) return null;

                  const firstIncompleteSecondarySet = secondarySetEntries.find(({ set: secondarySet }) =>
                    !secondarySet.done && !secondarySet.skipped
                  )?.index ?? -1;

                  return (
                    <React.Fragment key={`secondary-set-group-${li}`}>
                      <BackoffGroup trainingMax={liftBlock.plannedLift ? undefined : workout.smartLoadMaxes?.[liftBlock.lift]} allowReps={!isMeetDay}
                        sequential={!isMeetDay}
                        compactGrid
                        showPhaseTags
                        entries={secondarySetEntries}
                        workSetPosition={workSetPosition}
                        onShowPlateCalculator={liftBlock.exerciseId === 'exerciseTrapDead' ? undefined : onShowPlateCalculator}
                        onToggleWeightLimit={index => onToggleWeightLimit?.(li, index)}
                        activeIndex={
                          !isReadOnly &&
                          activeStep?.type === 'set' &&
                          li === activeStep.liftIndex
                            ? firstIncompleteSecondarySet
                            : -1
                        }
                        isReadOnly={isReadOnly}
                        onToggle={index => handleToggle(() => logWorkSet(li, index))}
                        onEditAll={(...values) => editOpenGroup(secondarySetEntries, (index, ...args) => onLiftBlockWeightChange(li, index, ...args), ...values)}
                        onRestoreAll={() => secondarySetEntries.forEach(({ index }) => onRestoreLiftBlockSetWeight(li, index))}
                        onMarkFailed={index => handleToggle(() => onMarkLiftBlockSetFailed(li, index))}
                        renderTimer={index => renderInlineTimer({ type: 'meetSet', liftIndex: li, index })}
                        label={groupedSetLabel}
                        t={t}
                        weightUnit={weightUnit}
                        lift={liftBlock.lift}
                        benchPressVariant={effectiveBenchPressVariant}
                        workoutCompleted={Boolean(workout.completed)}
                        hasLaterSetAction={hasActionInLaterLift}
                      />
                    </React.Fragment>
                  );
                }

                if (!set.extraWorkSet && isGroupedWorkoutSet(set)) {
                  if (groupedSetEntries[0]?.index !== si) return null;

                  const firstIncompleteBackoff = groupedSetEntries.find(({ set: groupedSet }) => !groupedSet.done && !groupedSet.skipped)?.index ?? -1;
                  const groupContainsNextSet = groupedSetEntries.some(({ index }) => index === firstIncompleteSet);

                  return (
                    <React.Fragment key={`set-group-${li}-${si}`}>
                      <BackoffGroup trainingMax={liftBlock.plannedLift ? undefined : workout.smartLoadMaxes?.[liftBlock.lift]} allowReps={!isMeetDay}
                        sequential={!isMeetDay}
                        compactGrid
                        showPhaseTags
                        entries={groupedSetEntries}
                        workSetPosition={workSetPosition}
                        onShowPlateCalculator={liftBlock.exerciseId === 'exerciseTrapDead' ? undefined : onShowPlateCalculator}
                        onToggleWeightLimit={index => onToggleWeightLimit?.(li, index)}
                        activeIndex={
                          !isReadOnly &&
                          activeStep?.type === 'set' &&
                          li === activeStep.liftIndex &&
                          groupContainsNextSet
                            ? firstIncompleteBackoff
                            : -1
                        }
                        isReadOnly={isReadOnly}
                        onToggle={index => handleToggle(() => logWorkSet(li, index))}
                        onEditAll={(...values) => editOpenGroup(groupedSetEntries, (index, ...args) => onLiftBlockWeightChange(li, index, ...args), ...values)}
                        onRestoreAll={() => groupedSetEntries.forEach(({ index }) => onRestoreLiftBlockSetWeight(li, index))}
                        onMarkFailed={index => handleToggle(() => onMarkLiftBlockSetFailed(li, index))}
                        renderTimer={index => renderInlineTimer({ type: 'meetSet', liftIndex: li, index })}
                        label={groupedSetLabel}
                        t={t}
                        weightUnit={weightUnit}
                        lift={liftBlock.lift}
                        benchPressVariant={effectiveBenchPressVariant}
                        workoutCompleted={Boolean(workout.completed)}
                        hasLaterSetAction={
                          (liftBlock.sets || []).some((laterSet, laterIndex) =>
                            laterIndex > groupedSetEntries[groupedSetEntries.length - 1]?.index &&
                            (laterSet.done || laterSet.failed || laterSet.skipped)
                          ) || hasActionInLaterLift
                        }
                      />
                    </React.Fragment>
                  );
                }

                const hasLaterMeetSetAction = (liftBlock.sets || []).some((laterSet, laterIndex) =>
                  laterIndex > si && (laterSet.done || laterSet.failed || laterSet.skipped)
                );

                const hasLaterMeetLiftAction = (workout.lifts || []).some((laterLiftBlock, laterLiftIndex) =>
                  laterLiftIndex > li &&
                  (laterLiftBlock.sets || []).some(laterSet =>
                    laterSet.done || laterSet.failed || laterSet.skipped
                  )
                );

                const showMeetSetNotice =
                  (set.failed || set.skipped) &&
                  !hasLaterMeetSetAction &&
                  !hasLaterMeetLiftAction;

                return (
                <React.Fragment key={`attempt-${si}`}>
                  {false && showMeetSetNotice && (
                    <div style={{
                      margin: 0,
                      padding: `8px ${RESPONSIVE_WORKOUT_UI.rowPaddingX}`,
                      borderTop: `2px solid ${FAILED_SET_COLOR}`,
                      borderBottom: `2px solid ${FAILED_SET_COLOR}`,
                      color: '#ffffff',
                      background: FAILED_SET_BACKGROUND,
                      fontSize: 12,
                      fontWeight: 800,
                      lineHeight: 1.3,
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8
                    }}>
                      <span style={{
                        width: 20,
                        height: 20,
                        borderRadius: '50%',
                        background: FAILED_SET_COLOR,
                        color: THEME.bg,
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                        fontWeight: 900
                      }}>
                        !
                      </span>
                      <span>
                        {set.skipped
                          ? getSkippedSetMessage(set, t)
                          : getFailedSetFeedbackMessage(set, t) || t.failedSetSkippedFeedback}
                      </span>
                    </div>
                  )}

                  <SetRow trainingMax={liftBlock.plannedLift ? undefined : workout.smartLoadMaxes?.[liftBlock.lift]} allowReps={!isMeetDay}
                    sequential={!isMeetDay}
                    compactGrid
                    phaseTag={getWorkoutSetPhaseTag(set, t)}
                    gridSpan={null}
                    gridPosition={workSetPosition(si)}
                    set={set}
                    index={si}
                    label={set.extraWorkSet ? t.extraSet : set.labelKey ? t[set.labelKey] : `${t.set} ${si + 1}`}
                    isWarmup={false}
                    isActive={
                      !isReadOnly &&
                      activeStep?.type === 'set' &&
                      li === activeStep.liftIndex &&
                      si === firstIncompleteSet
                    }
                    isReadOnly={isReadOnly}
                    onToggle={() => handleToggle(() => logWorkSet(li, si))}
                    onMarkFailed={() => handleToggle(() => onMarkLiftBlockSetFailed(li, si))}
                    onRestoreWeight={() => handleToggle(() => onRestoreLiftBlockSetWeight(li, si))}
                    onWeightChange={(...args) => onLiftBlockWeightChange(li, si, ...args)}
                    onToggleWeightLimit={!isReadOnly && (set.weightLimitPrescription || set.weightLimitDisabled)
                      ? () => onToggleWeightLimit?.(li, si) : null}
                    t={t}
                    weightUnit={weightUnit}
                    lift={liftBlock.lift}
                    benchPressVariant={effectiveBenchPressVariant}

              onShowPlateCalculator={liftBlock.exerciseId === 'exerciseTrapDead' ? undefined : onShowPlateCalculator}
            />
                  {(() => {
                    const timerNode = renderInlineTimer({ type: 'meetSet', liftIndex: li, index: si });
                    return timerNode ? (
                      <div style={{ gridColumn: '1 / -1', order: 1 }}>
                        {timerNode}
                      </div>
                    ) : null;
                  })()}
                </React.Fragment>
                );
              })}
              {!isReadOnly && activeStep?.type === 'prep' && activeStep.liftIndex === li && (
                <ExerciseSetupActions section="preparation" key={workout.prepItems[activeStep.index].labelKey}
                  item={workout.prepItems[activeStep.index]}
                  lift={doseSource(workoutSetup, 'preparation', scheduledLifts, workout.prepItems[activeStep.index].labelKey) || liftBlock.lift}
                  workoutSetup={workoutSetup} t={t} onSave={smartModel && !isMeetDay ? onSaveSetup : null}
                  onSkip={() => handleToggle(() => logPreparation(activeStep.index, true))} />
              )}
              </WorkoutLiftGrid>
              {editableCards && !workout.completed && <ExtraSetControls block={liftBlock} t={t} weightUnit={weightUnit}
                benchPressVariant={effectiveBenchPressVariant}
                maximum={getLiftWeightLimit(liftBlock.lift, weightLimits, latestBodyWeight)}
                onWarmup={onExtraWarmup && (entry => onExtraWarmup(li, entry))}
                onWork={onExtraSet && (entry => onExtraSet(li, entry))} />}
              </WorkoutCard>
            </div>
          );
        })}
        </div>

        {!isMeetDay && (workout.accessories || []).length > 0 && (
          <div style={{
            background: 'transparent',
            border: 'none',
            borderRadius: 8,
            overflow: 'hidden',
            marginBottom: 10
          }}>
            <div style={{
              padding: '6px 10px',
              fontSize: RESPONSIVE_WORKOUT_UI.sectionTitleFontSize,
              fontWeight: 900,
              color: THEME.meet,
              textAlign: 'center',
              }}>
              {t.accessories}
            </div>

            {(workout.accessories || []).map((acc, ai) => {
              return (
                <AccessoryGroup
                  workoutSetup={workoutSetup} onSaveSetup={smartModel && !isMeetDay ? onSaveSetup : null}
                  liftOrder={workout.lifts.map(block => block.lift)}
                  sequential={!isMeetDay}
                  key={acc.key ?? ai}
                  acc={acc}
                  accIndex={ai}
                  onShowPlateCalculator={onShowPlateCalculator}
                  {...accessoryFocus(acc, ai, allMainLiftSetsDone)}
                  isReadOnly={isReadOnly}
                  onToggle={si => handleToggle(() => onToggleAccessorySet(ai, si))}
                  onEditAll={(...values) => editOpenGroup(acc.done.map((done, index) => ({ index, set: { done } })),
                    (index, ...args) => onAccessoryWeightChange(ai, index, ...args), ...values)}
                  onRestoreAll={() => (acc.done || []).forEach((_, si) => onRestoreAccessoryWeight(ai, si))}
                  onMarkFailed={si => handleToggle(() => onMarkAccessorySetFailed(ai, si))}
                  renderTimer={si => renderInlineTimer({ type: 'accessory', accIndex: ai, index: si })}
                  t={t}
                  weightUnit={weightUnit}
                  lift={workout.lift}
                  benchPressVariant={effectiveBenchPressVariant}
                />
              );
            })}
          </div>
        )}

        {!isMeetDay && (workout.cooldownItems || []).length > 0 && (
          <CooldownBlock cards={cards} note={noteFor('cooldown', t.cooldownTitle)}
            items={workout.cooldownItems}
            onToggleItem={(...args) => handleToggle(() => onToggleCooldownItem(...args))}
            t={t}
            isReadOnly={isReadOnly}
            activeEnabled={allMainLiftSetsDone && allAccessoriesDone}
          />
        )}

      {!smartModel && isReadOnly && workout.completed && (
        <CompletionVolume onShare={onShareWorkoutCard} workout={workout} history={history} cycle={currentCycle} unit={weightUnit} language={language} t={t} />
      )}
      <DownloadNotice t={t} name={planDownload} />
      {planFailed && <p role="alert">{t.shareError}</p>}
      <WorkoutActions review={review} finishTips={requiredSetsDone && tips} planAction={renderPlanShare()} correctionAction={renderCorrectionAction()} workoutSetup={workoutSetup} onSaveSetup={onSaveSetup} onRestart={onRestart} workout={workout} smartModel={smartModel} isReadOnly={isReadOnly}
        canChangeReturnTraining={canChangeReturnTraining}
        onChooseReturnTraining={onChooseReturnTraining} t={t}>
        <WorkoutCompletionButton
          onClick={() => {
            if (isReadOnly) return;
            onComplete();
          }}
          disabled={!requiredSetsDone || isReadOnly}
          enabled={requiredSetsDone && !isReadOnly}
          active={completionHasDynamicFocus}
          style={{ margin: workoutCompletionButtonMargin({ isMeetDay }) }}
        >
          {workout.completed ? t.workoutCompleted : isReadOnly
            ? t.previewNotCompletable
            : t.completeWorkout}
        </WorkoutCompletionButton>
      </WorkoutActions>
        </div>
      </div>
    );
  }

  const prepFocus = !isReadOnly && workout.warmups?.length &&
    !workout.warmups.some(w => w.done) && !workout.sets?.some(s => s.done)
    ? (workout.prepItems || []).findIndex(item => !item.done) : -1;
  const allDone = (workout.sets || []).every(s => s.done) && (workout.warmups || []).every(w => w.done);
  const allAccessoriesDone = (workout.accessories || []).every(acc =>
    (acc.done || []).every(Boolean)
  );

  const allWarmupsDone = (workout.warmups || []).every(warmup => warmup.done);
  const allCooldownDone = (workout.cooldownItems || []).every(item => item.done);
  const completionHasDynamicFocus = shouldFocusWorkoutCompletion({
    isReadOnly,
    prepDone: true,
    warmupsDone: allWarmupsDone,
    mainSetsDone: allDone,
    accessoriesDone: allAccessoriesDone,
    cooldownDone: allCooldownDone,
  });

  function handleToggle(fn) {
    if (isReadOnly) return;
    fn();
  }

  return (
    <div style={activeWorkoutScreenStyle()}>
      {recordSheet(allWarmupsDone && prepFocus < 0 ? workout : null, workout.sets?.findIndex(set => !set.done))}
      {workoutHeader}
      <div
        data-testid="screen-scroll-content"
          style={scrollableScreenContentStyle({
          display: 'grid',
          gridAutoRows: 'max-content',
          alignContent: 'space-between',
        })}
      >
      {!smartModel && <ScreenTitle title={<WorkoutTitle workout={workout} t={t} benchPressVariant={effectiveBenchPressVariant} />} />}
      {smartModel && (
        <div data-testid="workout-header-secondary" style={appHeaderSecondaryStyle()}>
          <SmartWorkoutHeader
            meetDayEnabled={workoutSetup?.meetDayEnabled === true}
              contentTitle={<WorkoutTitle workout={workout} t={t} benchPressVariant={effectiveBenchPressVariant} />}
            workout={workout}
            t={t}
          />
        </div>
      )}

      {renderActivateWorkoutCard()}
      <WorkoutWeightLimitNotice workout={workout} t={t} />

      <WorkoutCard enabled={cards} note={liftNote(workout)} active={!isReadOnly && !allDone}
        recentAction={editableCards && !workout.completed && <PreviousLift block={workout} history={history}
        variant={effectiveBenchPressVariant} cycle={currentCycle} number={workout.number} t={t} weightUnit={weightUnit} />}
        {...(cards && liftCardProps(workout, workout, t, weightUnit, effectiveBenchPressVariant, workout.prepItems || []))}
        timerVisible={!pinned && (isTimerFor({ type: 'warmup' }) || isTimerFor({ type: 'main' }))}>
      {loggedSets === 0 && tip('firstSetTip')}
      {(workout.prepItems || []).length > 0 && (
        <div style={{ background: 'transparent', border: 'none', borderRadius: 8, overflow: 'hidden', marginBottom: 10 }}>
          <div style={{
            padding: '6px 10px',
            fontSize: RESPONSIVE_WORKOUT_UI.sectionTitleFontSize,
            fontWeight: 900,
            color: THEME.brown,
            textAlign: 'center'
          }}>
            {t.prepTitle}
          </div>

          <div style={preparationGridStyle(4)}>
            {workout.prepItems.map((item, i) => (
              <PrepRow
                key={i}
                item={item}
                isActive={i === prepFocus}
                isReadOnly={isReadOnly}
                onToggle={() => handleToggle(() => onTogglePrepItem(i))}
                t={t}
                compact
              />
            ))}
          </div>
        </div>
      )}

      {prepFocus >= 0 && (
        <SkipExerciseAction t={t} onSkip={() => handleToggle(() => onTogglePrepItem(prepFocus, true))} />
      )}

      {(workout.warmups || []).length > 0 && (
        <div style={{
          background: 'transparent',
          border: 'none',
          borderRadius: 8,
          overflow: 'hidden',
          marginBottom: 10
        }}>
          <WarmupGrid
            warmups={workout.warmups || []}
            trainingMax={workout.smartLoadMaxes?.[workout.lift]}
            referenceSets={workout.sets || []}
            onShowPlateCalculator={onShowPlateCalculator}
            isReadOnly={isReadOnly}
            preparing={prepFocus >= 0}
            activeIndex={!isReadOnly ? workout.warmups.findIndex(wu => !wu.done) : -1}
            onToggle={i => handleToggle(() => onToggleWarmup(i))}
            maximum={getLiftWeightLimit(workout.lift, weightLimits, latestBodyWeight)}
            onWarmupWeight={(index, ...args) => onWarmupWeight?.(null, index, ...args)}
            onSkip={i => handleToggle(() => onToggleWarmup(i, true))}
            renderTimer={i => renderInlineTimer({ type: 'warmup', index: i })}
            followsPrep={(workout.prepItems || []).length > 0}
            t={t}
            weightUnit={weightUnit}
            lift={workout.lift}
            benchPressVariant={effectiveBenchPressVariant}
          />
        </div>
      )}

      <div style={{
        background: 'transparent',
        border: 'none',
        borderRadius: 8,
        overflow: 'hidden',
        marginBottom: 10
      }}>
        <div style={{
          padding: '6px 10px',
          fontSize: RESPONSIVE_WORKOUT_UI.textFontSize,
          fontWeight: 700,
          color: THEME.text,
          textAlign: 'center'
        }}>
          {workoutLiftLabel(workout.lift, t, effectiveBenchPressVariant)}
        </div>

        {workout.sets.map((set, i) => {
          const allWarmupsDone = (workout.warmups || []).every(w => w.done);
          const groupedSetEntries = getWorkoutSetGroupEntries(workout.sets || [], set);
          const groupedSetLabel = getWorkoutSetGroupLabel(set, workout.sets || [], t);
          const firstIncomplete = workout.sets.findIndex(s => !s.done);
          const hasLaterSetAction = workout.sets.some((laterSet, laterIndex) =>
            laterIndex > i && (laterSet.done || laterSet.failed || laterSet.skipped)
          );
          const showSetNotice = (set.failed || set.skipped) && !hasLaterSetAction;

          if (isGroupedWorkoutSet(set)) {
            if (groupedSetEntries[0]?.index !== i) return null;

            const firstIncompleteBackoff = groupedSetEntries.find(({ set: groupedSet }) => !groupedSet.done && !groupedSet.skipped)?.index ?? -1;
            const groupContainsNextSet = groupedSetEntries.some(({ index }) => index === firstIncomplete);

            return (
              <React.Fragment key={`set-group-${i}`}>
                <BackoffGroup trainingMax={workout.smartLoadMaxes?.[workout.lift]}
                  sequential
                  entries={groupedSetEntries}
                  onShowPlateCalculator={onShowPlateCalculator}
                  activeIndex={!isReadOnly && allWarmupsDone && groupContainsNextSet ? firstIncompleteBackoff : -1}
                  isReadOnly={isReadOnly}
                  onToggle={index => handleToggle(() => logWorkSet(null, index))}
                  onEditAll={(...values) => editOpenGroup(groupedSetEntries, (index, ...args) => onWeightChange('set', index, ...args), ...values)}
                  onRestoreAll={() => groupedSetEntries.forEach(({ index }) => onRestoreSetWeight(index))}
                  onMarkFailed={index => handleToggle(() => onMarkSetFailed(index))}
                  renderTimer={index => renderInlineTimer({ type: 'main', index })}
                  label={groupedSetLabel}
                  t={t}
                  weightUnit={weightUnit}
                  lift={workout.lift}
                  benchPressVariant={effectiveBenchPressVariant}
                  workoutCompleted={Boolean(workout.completed)}
                  hasLaterSetAction={hasActionAfterMainLift(workout, 0) || (workout.sets || []).some((laterSet, laterIndex) =>
                    laterIndex > groupedSetEntries[groupedSetEntries.length - 1]?.index &&
                    (laterSet.done || laterSet.failed || laterSet.skipped)
                  )}
                />
              </React.Fragment>
            );
          }

          return (
            <React.Fragment key={i}>
              {false && showSetNotice && (
                <div style={{
                  margin: 0,
                  padding: '10px 14px',
                  borderTop: `2px solid ${FAILED_SET_COLOR}`,
                  borderBottom: `2px solid ${FAILED_SET_COLOR}`,
                  color: '#ffffff',
                  background: FAILED_SET_BACKGROUND,
                  fontSize: 13,
                  fontWeight: 800,
                  lineHeight: 1.35,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8
                }}>
                  <span style={{
                    width: 24,
                    height: 24,
                    borderRadius: '50%',
                    background: FAILED_SET_COLOR,
                    color: THEME.bg,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                    fontWeight: 900
                  }}>
                    !
                  </span>
                  <span>
                    {set.skipped
                      ? getSkippedSetMessage(set, t)
                      : getFailedSetFeedbackMessage(set, t) || t.failedSetSkippedFeedback}
                  </span>
                </div>
              )}
              <SetRow
                set={set}
                trainingMax={workout.smartLoadMaxes?.[workout.lift]}
                sequential
                index={i}
                label={set.labelKey ? t[set.labelKey] : set.label || `${t.set} ${i + 1}`}
                isWarmup={false}
                isActive={!isReadOnly && allWarmupsDone && i === firstIncomplete}
                isReadOnly={isReadOnly}
                onToggle={() => handleToggle(() => logWorkSet(null, i))}
                onMarkFailed={() => handleToggle(() => onMarkSetFailed(i))}
                onRestoreWeight={() => handleToggle(() => onRestoreSetWeight(i))}
                onWeightChange={(...args) => onWeightChange('set', i, ...args)}
                onToggleWeightLimit={!isReadOnly && (set.weightLimitPrescription || set.weightLimitDisabled)
                  ? () => onToggleWeightLimit?.(null, i) : null}
                t={t}
                weightUnit={weightUnit}
                lift={workout.lift}
                benchPressVariant={effectiveBenchPressVariant}

              onShowPlateCalculator={onShowPlateCalculator}
            />
              {renderInlineTimer({ type: 'main', index: i })}
            </React.Fragment>
          );
        })}
      </div>

      </WorkoutCard>
      {(workout.accessories || []).length > 0 && (
        <div style={{
          background: 'transparent',
          border: 'none',
          borderRadius: 8,
          overflow: 'hidden',
          marginBottom: 10
        }}>
          <div style={{
            padding: '6px 10px',
            fontSize: RESPONSIVE_WORKOUT_UI.sectionTitleFontSize,
            fontWeight: 900,
            color: THEME.meet,
            textAlign: 'center',
          }}>
            {t.accessories}
          </div>

          {workout.accessories.map((acc, ai) => {
            const allMainSetsDone = allDone;
            return (
              <AccessoryGroup
                workoutSetup={workoutSetup} onSaveSetup={smartModel ? onSaveSetup : null} liftOrder={[workout.lift]}
                sequential
                key={acc.key ?? ai}
                acc={acc}
                accIndex={ai}
                onShowPlateCalculator={onShowPlateCalculator}
                {...accessoryFocus(acc, ai, allMainSetsDone)}
                isReadOnly={isReadOnly}
                onToggle={si => handleToggle(() => onToggleAccessorySet(ai, si))}
                onEditAll={(...values) => editOpenGroup(acc.done.map((done, index) => ({ index, set: { done } })),
                    (index, ...args) => onAccessoryWeightChange(ai, index, ...args), ...values)}
                onRestoreAll={() => (acc.done || []).forEach((_, si) => onRestoreAccessoryWeight(ai, si))}
                onMarkFailed={si => handleToggle(() => onMarkAccessorySetFailed(ai, si))}
                renderTimer={si => renderInlineTimer({ type: 'accessory', accIndex: ai, index: si })}
                t={t}
              />
            );
          })}
        </div>
      )}

      {(workout.cooldownItems || []).length > 0 && (
        <CooldownBlock cards={cards} note={noteFor('cooldown', t.cooldownTitle)}
          items={workout.cooldownItems}
          onToggleItem={(...args) => handleToggle(() => onToggleCooldownItem(...args))}
          t={t}
          isReadOnly={isReadOnly}
          activeEnabled={allDone && allAccessoriesDone}
        />
      )}


      {!smartModel && isReadOnly && workout.completed && (
        <CompletionVolume onShare={onShareWorkoutCard} workout={workout} history={history} cycle={currentCycle} unit={weightUnit} language={language} t={t} />
      )}
      <DownloadNotice t={t} name={planDownload} />
      {planFailed && <p role="alert">{t.shareError}</p>}
      <WorkoutActions review={review} finishTips={allDone && allAccessoriesDone && tips} planAction={renderPlanShare()} correctionAction={renderCorrectionAction()} workoutSetup={workoutSetup} onSaveSetup={onSaveSetup} onRestart={onRestart} workout={workout} smartModel={smartModel} isReadOnly={isReadOnly}
        canChangeReturnTraining={canChangeReturnTraining}
        onChooseReturnTraining={onChooseReturnTraining} t={t}>
      <WorkoutCompletionButton
        onClick={() => {
          if (isReadOnly) return;
          onComplete();
        }}
        data-testid="complete-workout-button"
        disabled={!allDone || !allAccessoriesDone || isReadOnly}
        enabled={allDone && allAccessoriesDone && !isReadOnly}
        active={completionHasDynamicFocus}
      >
        {workout.completed ? t.workoutCompleted : isReadOnly
            ? t.previewNotCompletable
          : t.completeWorkout}
      </WorkoutCompletionButton>
      </WorkoutActions>

      {showNewCycle && !smartModel && (
        <NewCycleModal
          prs={newCyclePRs}
          onStart={onStartNewCycle}
          t={t}
          weightUnit={weightUnit}
        />
      )}
      </div>
    </div>
  );
}

// Adjacent targets can collide after rounding. Keep attempts strictly
// increasing at the chosen automatic increment; manual values keep 0.5kg precision.
export function ensureStrictMeetAttempts(attempts, incrementKg = 2.5) {
  const strict = ensureStrictMeetAttemptKeys(attempts, incrementKg);
  return { ...attempts, opener: strict.opener, second: strict.secondAttempt, third: strict.thirdAttempt };
}

// Shared by the Dashboard and meet details. A started meet displays its
// saved attempts, even if records improve during that same meet.
export function buildSuggestedMeetPlan(bestStatsByLift = {}, {
  trainingModel = TRAINING_MODELS.SMART,
  manualAttempts = {},
  startedMeet = null,
  weightRounding = null,
} = {}) {
  const meetIncrement = normalizeWeightRounding(weightRounding).meet;
  const frozen = startedMeet?.type === 'meet' && workoutHasUserProgress(startedMeet);
  const basis = frozen
    ? startedMeet.meetAttemptBasis || 'real-1rm'
    : isSmartTrainingModel(trainingModel) ? 'e1rm' : 'real-1rm';
  const meetPlan = LIFT_ORDER.map(lift => {
    const oneRM = Number(bestStatsByLift[lift]?.oneRM) || 0;
    const e1RM = Math.max(oneRM, Number(bestStatsByLift[lift]?.e1RM) || 0);
    const attempts = basis === 'e1rm'
      ? buildMeetAttemptsFromE1RM(e1RM, meetIncrement)
      : buildMeetAttemptsFromOneRM(oneRM, meetIncrement);
    const savedSets = startedMeet?.lifts?.find(block => block.lift === lift)?.sets || [];
    const values = Object.fromEntries(['opener', 'secondAttempt', 'thirdAttempt'].map(key => {
      const saved = savedSets.find(set => set.labelKey === key);
      const manual = Number(manualAttempts?.[lift]?.[key]);
      return [key, frozen && saved ? Number(saved.weight) || 0
        : manual > 0 ? roundBarbellWeight(manual, 'nearest', 0.5) : attempts[key]];
    }));
    const row = {
      lift, oneRM, e1RM, basis, frozen,
      opener: values.opener, second: values.secondAttempt, third: values.thirdAttempt,
    };
    return frozen ? row : ensureStrictMeetAttempts(row, meetIncrement);
  });

  const meetTotals = {
    opener: meetPlan.reduce((sum, row) => sum + (Number(row.opener) || 0), 0),
    second: meetPlan.reduce((sum, row) => sum + (Number(row.second) || 0), 0),
    third: meetPlan.reduce((sum, row) => sum + (Number(row.third) || 0), 0),
  };

  return { meetPlan, meetTotals };
}

// Full per-lift meet-attempt breakdown, opened from the Dashboard's "route
// to meet" card. Relocated from the old Stats "Meet" tab (verbatim content,
// just re-homed into a modal) - the numbers themselves come from
// buildSuggestedMeetPlan so this and the Dashboard summary can never drift
// apart.
export function MeetPlanContent({
  meetPlan,
  meetTotals,
  t,
  weightUnit = WEIGHT_UNITS.KG,
  dashboardLayout = false,
}) {
  const statsWeightUnit = normalizeWeightUnit(weightUnit);
  const estimatedBasis = meetPlan.some(row => row.basis === 'e1rm');
  const frozen = meetPlan.some(row => row.frozen);
  const attemptColumns = [
    ['opener', t.opener, frozen ? '' : '90%'],
    ['second', t.secondAttempt, frozen ? '' : estimatedBasis ? '95%' : '97.5%'],
    ['third', t.thirdAttempt, frozen ? '' : estimatedBasis ? '100%' : '102.5%'],
  ];
  const attemptGridStyle = {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
    gap: 6,
  };

  function renderAttemptHeading(label, pct) {
    return (
      <>
        <div style={{
          color: THEME.text,
          fontSize: dashboardLayout ? 'clamp(12px, 3.1vw, 14px)' : 12,
          fontWeight: 800,
          lineHeight: 1.3,
        }}>{label}</div>
        <div style={{
          color: THEME.muted,
          fontSize: dashboardLayout ? 12 : 11,
          fontWeight: 700,
          margin: '2px 0 4px',
        }}>{pct}</div>
      </>
    );
  }

  return (
    <>
      <p style={{
        margin: dashboardLayout ? 0 : '0 0 14px',
        color: THEME.muted,
        fontSize: dashboardLayout ? 'clamp(14px, 3.5vw, 16px)' : 14,
        lineHeight: 1.4,
        textAlign: 'center',
      }}>
        {frozen ? t.meetPlanLocked : estimatedBasis ? t.basedOnBestE1RM : t.basedOnBest1RM}
      </p>

      <div style={{ textAlign: 'center', marginBottom: dashboardLayout ? 0 : 16 }}>
        <div style={{
          color: THEME.meet,
          fontSize: dashboardLayout ? 'clamp(13px, 3.2vw, 15px)' : 12,
          fontWeight: 800,
          marginBottom: 4,
        }}>
          {t.projectedTotal}
        </div>
        <div style={{
          color: THEME.text,
          fontSize: dashboardLayout ? 'clamp(28px, 7vw, 36px)' : 24,
          fontWeight: 900,
          lineHeight: 1,
        }}>
          {meetTotals.third ? formatWeightFromKg(meetTotals.third, statsWeightUnit) : '-'}
        </div>
        <div style={{
          color: THEME.muted,
          fontSize: dashboardLayout ? 'clamp(13px, 3.2vw, 15px)' : 13,
          lineHeight: 1.4,
          marginTop: 6,
        }}>
          {t.projectedTotalExplanation}
        </div>
      </div>

      <div style={{
        minHeight: 0,
        display: 'grid',
        gridTemplateRows: dashboardLayout
          ? `auto repeat(${meetPlan.length}, minmax(min-content, 1fr))`
          : undefined,
        gap: dashboardLayout ? 'clamp(6px, 1dvh, 10px)' : 10,
      }}>
        {dashboardLayout && (
          <div data-testid="meet-plan-attempt-headings" style={attemptGridStyle}>
            {attemptColumns.map(([key, label, pct]) => (
              <div key={key} style={{
                minWidth: 0,
                padding: '1px 3px',
                textAlign: 'center',
                display: 'grid',
                gridTemplateRows: '1fr auto',
              }}>
                {renderAttemptHeading(label, pct)}
              </div>
            ))}
          </div>
        )}
        {meetPlan.map(row => {
          const color = getLiftThemeColor(row.lift);

          return (
            <div key={row.lift} style={{
              minHeight: 0,
              display: dashboardLayout ? 'grid' : undefined,
              alignContent: dashboardLayout ? 'center' : undefined,
              padding: dashboardLayout ? 'clamp(4px, 0.7dvh, 8px) 0' : '8px 0 6px',
            }}>
              <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 12,
                marginBottom: dashboardLayout ? 'clamp(6px, 0.9dvh, 9px)' : 9,
              }}>
                <strong style={{
                  color,
                  fontSize: dashboardLayout ? 'clamp(19px, 4.8vw, 23px)' : 18,
                }}>
                  {liftLabel(row.lift, t)}
                </strong>
                <span style={{
                  color: THEME.muted,
                  fontSize: dashboardLayout ? 'clamp(13px, 3.2vw, 15px)' : 13,
                  fontWeight: 700,
                  whiteSpace: 'nowrap',
                }}>
                  {row.basis === 'e1rm' ? t.e1RM : t.oneRM} {(row.basis === 'e1rm' ? row.e1RM : row.oneRM) ? formatEstimatedWeightFromKg(row.basis === 'e1rm' ? row.e1RM : row.oneRM, statsWeightUnit) : '-'}
                </span>
              </div>

              <div style={attemptGridStyle}>
                {attemptColumns.map(([key, label, pct]) => (
                  <div key={key} style={{ padding: '1px 3px', textAlign: 'center' }}>
                    {!dashboardLayout && renderAttemptHeading(label, pct)}
                    <div style={{
                      width: '100%',
                      boxSizing: 'border-box',
                      padding: dashboardLayout ? 'clamp(6px, 0.9dvh, 9px) 4px' : '5px 4px',
                      borderRadius: 6,
                      border: `2px solid ${color}`,
                      background: `${color}12`,
                      color,
                      textAlign: 'center',
                      fontSize: dashboardLayout ? 'clamp(17px, 4.2vw, 20px)' : 15,
                      fontWeight: 800,
                    }}>
                      {row[key] ? formatWeightFromKg(row[key], statsWeightUnit) : '-'}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      <div style={{
        marginTop: dashboardLayout ? 0 : 6,
        marginBottom: dashboardLayout ? 0 : 18,
        padding: dashboardLayout ? 'clamp(4px, 0.7dvh, 8px) 0 0' : '8px 0 0',
        display: 'grid',
        gap: dashboardLayout ? 'clamp(4px, 0.6dvh, 6px)' : 4,
        fontSize: dashboardLayout ? 'clamp(14px, 3.5vw, 16px)' : 14,
      }}>
        {[
          [t.totalAfterOpener, meetTotals.opener],
          [t.totalAfterSecond, meetTotals.second],
          [t.totalAfterThird, meetTotals.third],
        ].map(([label, value]) => (
          <div key={label} style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
            <span style={{ color: THEME.meet, fontWeight: 800 }}>{label}</span>
            <strong style={{ color: THEME.text }}>{value ? formatWeightFromKg(value, statsWeightUnit) : '-'}</strong>
          </div>
        ))}
      </div>

    </>
  );
}

export function meetPlanModalBackButtonStyle() {
  return {
    ...modalActionButtonStyle('primary'),
    display: 'block',
    width: 'min(160px, 100%)',
    margin: '16px auto 0',
  };
}

function MeetPlanModal({ meetPlan, meetTotals, t, weightUnit = WEIGHT_UNITS.KG, onClose }) {
  return (
    <SettingsModal closeLabel={t.back} title={t.meetPlanner} onClose={onClose}>
      <MeetPlanContent
        meetPlan={meetPlan}
        meetTotals={meetTotals}
        t={t}
        weightUnit={weightUnit}
      />

    </SettingsModal>
  );
}


function programActionButtonStyle(accentColor = THEME.primary, margin = '0') {
  return {
    width: '100%',
    margin,
    padding: 12,
    fontSize: 14,
    fontWeight: 800,
    '--kelani-action-edge': accentColor === THEME.primary ? undefined : accentColor,
    borderRadius: 'var(--kelani-button-radius)',
    cursor: 'pointer',
  };
}

export function compactProgramActionButtonStyle(
  accentColor = THEME.primary,
  margin = '0 auto',
  minWidth = 128
) {
  return {
    ...programActionButtonStyle(accentColor, margin),
    display: 'block',
    width: 'fit-content',
    minWidth,
    maxWidth: '100%',
  };
}

export function workoutSetupModalButtonStyle(
  accentColor = THEME.primary,
  margin = '0 auto 10px'
) {
  return {
    ...compactProgramActionButtonStyle(accentColor, margin),
  };
}

function TrainingApproachChoice({ value, onChange, progressive, t }) {
  const hintId = React.useId();
  if (progressive) return <small role="status">{t.progressiveApproachHelp}</small>;
  return <div style={{ display: 'grid', gap: 4, minWidth: 0 }}>
    <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, fontWeight: 600 }}>
      <span>{t.trainingApproach}</span>
      <select aria-label={t.trainingApproach} aria-describedby={hintId} value={value || 'powerlifting'} onChange={event => onChange(event.target.value)}
        style={{ minHeight: 44, minWidth: 0, maxWidth: '58%', padding: '6px 8px', background: THEME.bg,
          color: THEME.text, border: `2px solid ${THEME.primary}`, borderRadius: 6, fontSize: 14 }}>
        <option value="powerlifting">{t.powerliftingApproach}</option>
        <option value="powerbuilding">{t.powerbuildingApproach}</option>
      </select>
    </label>
    <small id={hintId} role="status">{value === 'powerbuilding' ? t.powerbuildingApproachHelp : t.powerliftingApproachHelp}</small>
  </div>;
}

function MeetDayOption({ enabled, onChange, t }) {
  return <div style={{ margin: '10px 0' }}>
    <label style={{ display: 'flex', alignItems: 'center', gap: 10, minHeight: 44, fontWeight: 700 }}>
      <input type="checkbox" checked={enabled} aria-describedby="meet-day-help" onChange={event => onChange(event.target.checked)}
        style={{ width: 20, height: 20, accentColor: THEME.primary, flexShrink: 0 }} />
      {t.includeMeetDay}
    </label>
    <p id="meet-day-help" style={{ fontSize: 13, lineHeight: 1.35, margin: '0 0 8px' }}>
      {t.meetDayOffHelp}<br />{t.meetDayOnHelp}
    </p>
  </div>;
}

function ExerciseSetupActions({ section, item, lift, workoutSetup, onSave, onSkip, t }) {
  const preparation = section === 'preparation';
  const catalog = preparation ? PREPARATION_CATALOG : ACCESSORY_CATALOG;
  const template = catalog[lift]?.find(entry => preparation
    ? entry.labelKey === item.labelKey : entry.key === item.key);
  const entry = workoutSetup?.[section]?.byLift?.[lift]?.find(value => value.key === template?.key);
  const testId = preparation ? undefined : 'workout-accessory-action-grid';
  if (!onSave || !entry || !template) {
    return <SkipExerciseAction compactGrid={preparation} testId={testId} t={t} onSkip={onSkip} />;
  }
  return <WorkoutSetupSection inWorkout workoutSetup={workoutSetup} onSave={onSave} t={t}
    focus={{ section, lift, template, original: item.originalDose, onSkip, testId }} />;
}

export function WorkoutSetupSection({ onRestart, inWorkout = false, lifts = [], focus, workoutSetup, onSave, t, trainingModel = TRAINING_MODELS.SMART }) {
  const smart = isSmartTrainingModel(trainingModel);
  const [confirmingRestart, setConfirmingRestart] = useState(false);
  const [preset, setPreset] = useState('custom');
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(() => normalizeWorkoutSetup(workoutSetup));

  function saveAndClose() {
    const next = normalizeWorkoutSetup(draft);
    if (JSON.stringify(next) !== JSON.stringify(normalizeWorkoutSetup(workoutSetup))) onSave(next);
    setOpen(false);
  }

  function openModal() {
    setGroup(null);
    setPreset(identifyWorkoutPreset(workoutSetup));
    setDraft(normalizeWorkoutSetup(workoutSetup));
    setOpen(true);
  }

  function toggleSection(section) {
    setPreset('custom');
    setDraft(current => {
      if (section === 'cooldown') {
        const cooldown = current.cooldown ?? { enabled: false, byLift: { All: [] } };
        return { ...current, cooldown: { ...cooldown, enabled: !cooldown.enabled } };
      }
      const currentSection = current[section];
      const nextEnabled = !currentSection.enabled;
      const hasSelections = BIG_LIFTS.some(lift =>
        (currentSection.byLift?.[lift] || []).length > 0
      );
      const defaults = createWorkoutSetup({
        preparationMode: 'basicFirst',
        accessoryMode: 'standard',
      })[section];

      return {
        ...current,
        [section]: {
          ...currentSection,
          enabled: nextEnabled,
          byLift: nextEnabled && !hasSelections
            ? defaults.byLift
            : currentSection.byLift,
        },
      };
    });
  }

  function toggleItem(section, lift, template) {
    setPreset('custom');
    setDraft(current => {
      const items = current[section].byLift[lift] || [];
      const found = items.find(item => item.key === template.key);
      const nextItems = found
        ? items.filter(item => item.key !== template.key)
        : [...items, { key: template.key, sets: template.sets, reps: template.reps, durationSeconds: template.durationSeconds }];
      return { ...current, [section]: { ...current[section], byLift: { ...current[section].byLift, [lift]: nextItems } } };
    });
  }

  function updateItem(section, lift, key, field, value) {
    setPreset('custom');
    setDraft(current => ({
      ...current,
      [section]: {
        ...current[section],
        byLift: {
          ...current[section].byLift,
          [lift]: (current[section].byLift[lift] || []).map(item => item.key === key ? { ...item, [field]: value } : item),
        },
      },
    }));
  }

  const [exerciseQuery, setExerciseQuery] = useState('');
  const [group, setGroup] = useState(null);
  const [selectedOnly, setSelectedOnly] = useState(false);
  useEffect(() => {
    if (!open || confirmingRestart || (!inWorkout && group == null)) return undefined;
    const dismiss = event => {
      if (event.type === 'keydown' && event.key !== 'Escape') return;
      event.preventDefault();
      if (!focus && group != null) setGroup(null);
      else setOpen(false);
    };
    document.addEventListener('keydown', dismiss);
    window.addEventListener('kelani-data-back', dismiss);
    return () => {
      document.removeEventListener('keydown', dismiss);
      window.removeEventListener('kelani-data-back', dismiss);
    };
  }, [open, inWorkout, group, focus, confirmingRestart]);
  const sections = [
    ['preparation', t.preparation, PREPARATION_CATALOG],
    ['accessories', t.accessories, ACCESSORY_CATALOG],
    ...(smart ? [['cooldown', t.cooldownTitle, COOLDOWN_CATALOG]] : []),
  ];
  const groups = sections.filter(([key]) => draft[key]?.enabled)
    .flatMap(([section, title, catalog]) => Object.keys(catalog).map(lift => ({
      section, lift, exercises: catalog[lift],
      label: title + (lift === 'All' ? '' : ' · ' + lift) +
        ' (' + (draft[section].byLift[lift]?.length ?? 0) + ')',
    })));

  function renderEditor({ section, lift, exercises: catalog }) {
    const items = draft[section].byLift[lift] || [];
    const selected = new Map(items.map(item => [item.key, item]));
    const positions = new Map(items.map((item, index) => [item.key, index]));
    function reorder(from, to) {
      setPreset('custom');
      setDraft(current => {
        const part = current[section];
        const byLift = { ...part.byLift, [lift]: moveExercise(part.byLift[lift], from, to) };
        return { ...current, [section]: { ...part, byLift } };
      });
    }
    const locale = Object.keys(translations).find(language => translations[language] === t);
    const exercises = focus ? catalog.map(template => ({ template, name: t[template.labelKey] }))
      : searchExercises(selectedOnly ? catalog.filter(item => selected.has(item.key)) : catalog,
        exerciseQuery, t, translations.en, locale);
    if (selectedOnly) exercises.sort((a, b) => positions.get(a.template.key) - positions.get(b.template.key));
    const sortable = selectedOnly && !exerciseQuery.trim() && items.length > 1;
    return <>
      {!focus && <header className="library-controls">
        <div className="library-title">
          <button type="button" className="library-back" data-kelani-button-size="contextual"
            onClick={() => setGroup(null)}><span aria-hidden="true">‹</span>{t.back}</button>
          <h2>{t.editExercises}</h2>
        </div>
        <select className="exercise-group" aria-label={t.exerciseGroup} value={group}
          onChange={event => { setGroup(Number(event.target.value)); setExerciseQuery(''); setSelectedOnly(false); }}>
          {groups.map(({ label }, index) => <option key={index} value={index}>{label}</option>)}
        </select>
        <input type="search" className="exercise-group" value={exerciseQuery}
          aria-label={t.searchExercises} placeholder={t.searchExercises}
          onChange={event => setExerciseQuery(event.target.value)} />
        <div className="library-filter">
          <button type="button" data-kelani-button-size="contextual" aria-pressed={selectedOnly}
            onClick={() => { setSelectedOnly(value => !value); setExerciseQuery(''); }}>{t.selectedExercises} ({selected.size})</button>
          <span aria-live="polite">{exercises.length} / {catalog.length}</span>
        </div>
        {selectedOnly && items.length > 1 && <small>{sortable ? t.dragExercise : t.clearSearchToOrder}</small>}
      </header>}
      <div className={focus ? undefined : 'library-list'} key={JSON.stringify([group, exerciseQuery, selectedOnly])}>
      {!exercises.length && <p role="status">{t.noMatchingExercises}</p>}
      {exercises.map(({ template, name, match }) => {
        const item = selected.get(template.key);
        const quantity = template.durationSeconds ? 'durationSeconds' : 'reps';
        return <div key={template.key} className="exercise-option">
          <label className="exercise-choice">
            {!focus && <input aria-label={name} type="checkbox" checked={Boolean(item)} onChange={() => toggleItem(section, lift, template)} />}
            <span>{name}{match && <small className="library-match">{match}</small>}{template.perSide && <small>{t.perSide}</small>}</span>
          </label>
          <ExerciseInfo name={template.labelKey} t={t} />
          {sortable && <ExerciseOrder name={name} index={positions.get(template.key)} count={items.length}
            onMove={to => reorder(positions.get(template.key), to)} t={t} />}
          {item && <div className="exercise-dose">
            {[['sets', t.sets, 1, 12], [quantity, template.durationSeconds ? t.seconds : t.reps,
              template.durationSeconds ? 5 : 1, template.durationSeconds ? 600 : 100]].map(([field, label, min, max]) =>
              <label key={field}>{label}
                <input aria-label={`${label} ${name}`} type="number" inputMode="numeric"
                  min={min} max={max} value={item[field]}
                  onChange={event => updateItem(section, lift, template.key, field, event.target.value)} />
              </label>)}
          </div>}
        </div>;
      })}
      </div>
    </>;
  }

  if (focus) {
    const { section, lift, template, original, onSkip, testId } = focus;
    const name = t[template.labelKey];
    const close = () => setOpen(false);
    const restore = () => {
      const next = normalizeWorkoutSetup(workoutSetup);
      const entry = next[section].byLift[lift].find(value => value.key === template.key);
      Object.assign(entry, original);
      onSave(normalizeWorkoutSetup(next));
    };
    return <>
      <div data-testid={testId} style={workoutActionGridStyle(3, section === 'preparation')}>
        <SetActionButton caption={t.actionEdit} title={t.actionEdit + ' · ' + name}
          borderColor={THEME.primary} onClick={openModal}><WorkoutActionIcon type="edit" /></SetActionButton>
        <SetActionButton caption={t.actionRestore} title={t.actionRestore + ' · ' + name}
          borderColor="#f39c12" disabled={!original} onClick={restore}><WorkoutActionIcon type="restore" /></SetActionButton>
        <SetActionButton caption={t.actionSkip} title={t.actionSkip} borderColor={FAILED_SET_COLOR}
          onClick={onSkip}><WorkoutActionIcon type="failed" /></SetActionButton>
      </div>
      {open && <SettingsModal title={t.workoutSetup + ' · ' + lift} onClose={close}>
        {renderEditor({ section, lift, exercises: [template] })}
        <p>{t.openExerciseChanges}</p>
        <div className="kelani-button-grid">
          <button type="button" style={compactModalActionButtonStyle('secondary')} onClick={close}>{t.cancel}</button>
          <button type="button" style={compactModalActionButtonStyle('primary')}
            onClick={() => { onSave(normalizeWorkoutSetup(draft)); close(); }}>{t.save}</button>
        </div>
      </SettingsModal>}
    </>;
  }
  return <>
    {inWorkout ? <button type="button" style={compactModalActionButtonStyle('secondary', 0)}
      aria-label={t.workoutSetup} onClick={openModal}><FooterIcon name="setup" /><span>{t.footerOptions}</span></button>
      : <SettingsCard label={t.workoutSetup} tone="training" onAction={openModal} />}
    {open && groups[group] && createPortal(
      <div className="exercise-library" role="dialog" aria-modal="true" aria-label={t.editExercises}>
        {renderEditor(groups[group])}
      </div>, document.body)}
    {open && group === 'combined' && createPortal(
      <CombinedExercises draft={draft} lifts={lifts} t={t} onBack={() => setGroup(null)}
        onChange={next => { setPreset('custom'); setDraft(next); }} />, document.body)}
    {open && group == null && <SettingsModal inactive={confirmingRestart} closeLabel={t.close} title={t.workoutSetup} onClose={saveAndClose}>
      {inWorkout && <p className="setup-hint">{t.openExerciseChanges}</p>}
      {!inWorkout && isSmartTrainingModel(trainingModel) && <MeetDayOption enabled={draft.meetDayEnabled}
        onChange={meetDayEnabled => setDraft(current => ({ ...current, meetDayEnabled }))} t={t} />}
      {smart && <label className="setup-preset">
        {t.exercisePresets}
        <select value={preset} style={{ width: '100%', minHeight: 44, fontSize: 16 }}
          onChange={event => {
            const choice = event.target.value;
            setPreset(choice);
            const saved = normalizeWorkoutSetup(workoutSetup);
            const next = choice === 'custom' ? saved : applyWorkoutPreset(saved, choice);
            setDraft({ ...next, meetDayEnabled: draft.meetDayEnabled });
          }}>
          <option value="custom">{t.customExercises}</option>
          <option value="standard">{t.standardExercises}</option>
          <option value="core">{t.coreStability}</option>
          <option value="upperBackFriendly">{t.accessoriesUpperBackFriendly}</option>
          <option value="fullBack">{t.fullBackPreset}</option>
        </select>
      </label>}
      <div className="kelani-button-grid workout-options" style={{ marginTop: 14 }}>
        {sections.map(([section, title]) => (
          <button key={section} type="button" data-kelani-button-size="contextual"
            aria-pressed={Boolean(draft[section]?.enabled)} onClick={() => toggleSection(section)}>
            <span>{title}</span>
            <strong>{draft[section]?.enabled ? t.enabled : t.disabled}</strong>
          </button>
        ))}
      </div>
      <div className="kelani-button-grid setup-actions">
        {smart && (draft.preparation.enabled || draft.accessories.enabled) &&
          <button type="button" data-kelani-button-size="contextual"
            onClick={() => setGroup('combined')}><FooterIcon name="combinations" /><span>{t.combinedExercises}</span></button>}
        {groups.length > 0 && <button type="button" data-kelani-button-size="contextual"
          onClick={() => { setExerciseQuery(''); setSelectedOnly(false); setGroup(0); }}><FooterIcon name="editExercises" /><span>{t.editExercises}</span></button>}
      </div>
      {onRestart && <div className="kelani-button-grid setup-actions setup-restart">
        <RestartWorkoutButton t={t} onConfirming={setConfirmingRestart}
          onRestart={() => { saveAndClose(); onRestart(); }} />
      </div>}
    </SettingsModal>}
  </>;
}

function WeeklyTrainingDays({ max, value, onChange, t, eightDays = false }) {
  const selected = value && value < max ? value : max;
  const daysLabel = eightDays && selected === max ? t.trainingDaysEight : t.onboardingPlannedDays;
  return <div style={{ display: 'grid', gap: 4 }}>
    <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, fontWeight: 700 }}>
      {daysLabel}
      <select aria-label={daysLabel} value={selected}
        onChange={event => {
          const days = Number(event.target.value);
          onChange(days === max ? undefined : days);
        }}
        style={{ minHeight: 44, padding: '4px 8px', background: THEME.bg, color: THEME.primary,
          border: '2px solid currentColor', borderRadius: 6, fontSize: 16, fontWeight: 700 }}>
        {Array.from({ length: max }, (_, i) =>
          <option key={i} value={max - i}>{eightDays && !i ? '6 / 8' : (max - i) + ' / 7'}</option>)}
      </select>
    </label>
    <small style={{ lineHeight: 1.3 }}>{eightDays ? t.progressiveRhythm : t.weeklyTrainingHint.replace('{days}', max)}</small>
  </div>;
}

function trainingRouteDescription(t, progressive, practical) {
  if (progressive) return t.trainingFocusProgressiveExplanation;
  return practical ? t.trainingFocusPracticalExplanation : t.trainingFocusBalancedExplanation;
}

export function TrainingFocusSection({ progression = 'off', onProgression, activeProgram, weeklyTrainingDays, onWeeklyTrainingDays, trainingFocus, onChange, athleteLevel, t, trainingApproach, onChangeApproach }) {
  const [open, setOpen] = useState(false);
  const { route: activeFocus, priority } = splitFocus(trainingFocus);
  const progressive = progression !== 'off';
  const sessions = progressive ? progressiveSessions(athleteLevel, progression) : [];
  const title = progressive ? t.progressiveSbd : getSmartProgramTitle(trainingFocus, t, athleteLevel);
  const pending = activeProgram !== progression;
  const trigger = useRef(null);
  const panelId = React.useId();
  const practical = activeFocus === SMART_TRAINING_FOCUSES.PRACTICAL;
  return <>
    <SettingsCard
      buttonRef={trigger} label={t.trainingFocus} tone="training" wide
      detail={pending ? title + ' · ' + t.nextBlock : !progressive && trainingApproach === 'powerbuilding' ? `${title} · ${t.powerbuildingApproach}` : title}
      onAction={() => setOpen(true)}
    />
    {open && <AppSheet {...{ t, trigger, panelId, setOpen }} title={t.trainingFocus} route>
      <section>
        <div className="route-options">
          {[
            [SMART_TRAINING_FOCUSES.STANDARD, t.trainingFocusBalanced],
            [SMART_TRAINING_FOCUSES.PRACTICAL, t.trainingFocusPractical],
          ].map(([value, label]) => <button type="button" key={value}
            data-kelani-button-size="contextual" aria-pressed={!progressive && activeFocus === value}
            onClick={() => {
              if (progressive) onProgression('off');
              onChange(combineFocus(value, priority));
            }}>{label}</button>)}
          <button type="button" style={{ gridColumn: '1 / -1' }} aria-pressed={progressive}
            data-kelani-button-size="contextual"
            onClick={() => { if (!progressive) onProgression(priority); }}>{t.progressiveSbd}</button>
        </div>
        <p>{trainingRouteDescription(t, progressive, practical)}</p>
        {pending && <p role="status">{t.programQueued}</p>}
      </section>
      <section>
        <TrainingApproachChoice progressive={progressive} value={trainingApproach} onChange={onChangeApproach} t={t} />
      </section>
      <section>
        <WeeklyTrainingDays eightDays={progressive && athleteLevel === 'superhuman'} max={sessions.length || getSmartIdealNormalTrainingDays({ athleteLevel, trainingFocus: activeFocus })}
          value={weeklyTrainingDays} onChange={onWeeklyTrainingDays} t={t} />
      </section>
      <section>
        <LiftPriorityChoice {...{ weeklyTrainingDays, trainingApproach, athleteLevel, trainingFocus, onChange, t, sessions, progression, onProgression }} />
      </section>
    </AppSheet>}
  </>;
}

function ProgramProfileSection({
  programProfile,
  preparationMode = 'off',
  accessoryMode = 'off',
  cooldownMode = 'off',
  benchPressVariant = 'standard',
  deadliftVariant = 'standard',
  onChangeProgramProfile,
  onApplyProgramSettings,
  t,
}) {
  const [showProgramOptions, setShowProgramOptions] = useState(false);
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState(null);

  const normalizedProfile = normalizeProgramProfile(programProfile);
  const currentFocus =
    normalizedProfile === 'kelaniSbdUltra'
      ? 'ultra'
      : normalizedProfile === 'kelaniSbdLower' ||
        normalizedProfile === 'kelaniSbdLowerPlus' ||
        normalizeBenchPressVariant(benchPressVariant) === 'machineAlternative' ||
        normalizeDeadliftVariant(deadliftVariant) === 'hipThrust'
          ? 'lower'
          : 'sbd';

  function openWizard() {
    setDraft({
      focus: currentFocus,
      preparationMode: normalizePreparationMode(preparationMode),
      accessoryMode: normalizeAccessoryMode(accessoryMode),
      cooldownMode: normalizeCooldownMode(cooldownMode),
    });
    setStep(0);
    setShowProgramOptions(true);
  }

  function closeWizard() {
    setShowProgramOptions(false);
    setDraft(null);
    setStep(0);
  }

  function updateDraft(key, value) {
    setDraft(prev => ({ ...(prev || {}), [key]: value }));
  }

  function selectAndContinue(key, value) {
    updateDraft(key, value);

    if (step < steps.length - 1) {
      setStep(prev => prev + 1);
      return;
    }

    const nextDraft = { ...(draft || {}), [key]: value };
    const focus = nextDraft.focus || 'sbd';

    const settings = {
      programProfile: focus === 'ultra' ? 'kelaniSbdUltra' : focus === 'lower' ? 'kelaniSbdLower' : 'kelaniSbd',
      preparationMode: normalizePreparationMode(nextDraft.preparationMode),
      accessoryMode: normalizeAccessoryMode(nextDraft.accessoryMode),
      cooldownMode: normalizeCooldownMode(nextDraft.cooldownMode),
      squatVariant: 'standard',
      benchPressVariant: focus === 'lower' ? 'machineAlternative' : 'standard',
      deadliftVariant: focus === 'lower' ? 'hipThrust' : 'standard',
    };

    if (onApplyProgramSettings) {
      onApplyProgramSettings(settings);
    } else if (onChangeProgramProfile) {
      onChangeProgramProfile(settings.programProfile);
    }

    closeWizard();
  }

  function optionButton({ value, title, text, selected, onClick }) {
    const active = selected === value;

    return (
      <button
        key={value}
        data-kelani-button-layout="selection"
        type="button"
        onClick={onClick}
        autoFocus={active}
        aria-pressed={active}
        style={{
          width: '100%',
          padding: 12,
          fontSize: 15,
          fontWeight: 800,
          textAlign: 'left',
          borderRadius: 'var(--kelani-button-radius)',
          cursor: 'pointer'
        }}
      >
        <div style={{ fontWeight: 900 }}>{title}</div>
        {text && (
          <div style={{
            marginTop: 4,
            color: 'inherit',
            fontSize: 12,
            fontWeight: 700,
            lineHeight: 1.35
          }}>
            {text}
          </div>
        )}
      </button>
    );
  }

  const steps = [
    {
      title: t.programStepFocusTitle,
      key: 'focus',
      selected: draft?.focus,
      options: [
        {
          value: 'sbd',
          title: t.programFocusSbd,
          text: t.programFocusSbdText,
        },
        {
          value: 'lower',
          title: t.programFocusLower,
          text: t.programFocusLowerText,
        },
        {
          value: 'ultra',
          title: t.programFocusSbdUltra || t.programProfileKelaniSbdUltra,
          text: t.programFocusSbdUltraText || t.programProfileKelaniSbdUltraText,
        },
      ],
    },
    {
      title: t.programStepCooldownTitle,
      key: 'cooldownMode',
      selected: draft?.cooldownMode,
      options: [
        {
          value: 'off',
          title: t.programOptionOff,
          text: t.programCooldownOffText,
        },
        {
          value: 'upperBackFriendly',
          title: t.programCooldownUpperBackFriendly,
          text: t.programCooldownUpperBackFriendlyText,
        },
      ],
    },
  ];

  const currentStep = steps[step] || steps[0];

  return (
    <>
      <button
        type="button"
        onClick={openWizard}
        style={compactProgramActionButtonStyle(THEME.primary, '6px auto 0')}
      >
        {t.adjustProgram}
      </button>

      {showProgramOptions && draft && (
        <SettingsModal
          title={currentStep.title}
          onClose={closeWizard}
        >
          <div data-dialog-body-text="true" style={{
            marginBottom: 10,
            color: THEME.muted,
            fontSize: 12,
            fontWeight: 800,
            textAlign: 'center'
          }}>
            {step + 1} / {steps.length}
          </div>

          <div style={{ display: 'grid', gap: 8 }}>
            {currentStep.options.map(option => optionButton({
              ...option,
              selected: currentStep.selected,
              onClick: () => selectAndContinue(currentStep.key, option.value),
            }))}
          </div>

          <div className="kelani-button-grid" style={{ marginTop: 14 }}>
            {step > 0 && (
              <button
                type="button"
                onClick={() => setStep(prev => Math.max(0, prev - 1))}
                style={compactProgramActionButtonStyle(THEME.primary)}
              >
                {t.back}
              </button>
            )}

            <button
              type="button"
              onClick={closeWizard}
              style={compactProgramActionButtonStyle(THEME.primary)}
            >
              {t.cancel}
            </button>
          </div>

          <div data-dialog-body-text="true" style={{
            marginTop: 20,
            color: THEME.muted,
            fontSize: 12,
            fontWeight: 700,
            lineHeight: 1.35,
            textAlign: 'center'
          }}>
            {t.programProfileChangeNote}
          </div>
        </SettingsModal>
      )}
    </>
  );
}


export function StartNewCycleSection({ onStartNewCycle, t, hasProgress = false, isOpen, onOpen, onClose }) {
  const triggerRef = useRef(null);
  const close = () => {
    onClose();
    triggerRef.current?.querySelector('button')?.focus();
  };

  return (
    <>
      <div ref={triggerRef} className="kelani-settings-wide" data-testid="new-cycle-settings-row">
        <SettingsCard label={t.newCycleLabel} tone="training" onAction={onOpen} />
      </div>
      {isOpen && (
        <SettingsModal title={t.startNewCycleConfirmTitle} onClose={close}>
          <div role="dialog" aria-modal="true" aria-label={t.startNewCycleConfirmTitle}
            onKeyDown={event => {
              if (event.key === 'Escape') {
                event.stopPropagation();
                close();
              } else if (event.key === 'Tab') {
                const buttons = event.currentTarget.querySelectorAll('button');
                const first = buttons[0];
                const last = buttons[buttons.length - 1];
                if (event.shiftKey && document.activeElement === first) {
                  event.preventDefault();
                  last.focus();
                } else if (!event.shiftKey && document.activeElement === last) {
                  event.preventDefault();
                  first.focus();
                }
              }
            }}>
            <ConfirmationMessage icon="restart">
              {t.startNewCycleConfirmText}
              {hasProgress && <strong>{t.startNewCycleProgressWarning}</strong>}
            </ConfirmationMessage>
            <ConfirmationActions t={t} onCancel={close} label={t.startNewCycle}
              onConfirm={() => { onClose(); onStartNewCycle(); }} />
          </div>
        </SettingsModal>
      )}
    </>
  );
}

function getLiftThemeColor(lift) {
  return ({
    Squat: THEME.red,
    Bench: THEME.primary,
    Deadlift: THEME.yellow,
    SBD: THEME.meet,
    Meet: THEME.meet,
  }[lift] || THEME.text);
}

function CycleClosingTaperTitle({ t }) {
  const parts = t.cycleClosingTaper.split('SBD');
  return <span style={{ color: THEME.primary }}>
    {parts[0]}
    <span style={{ color: getLiftThemeColor('Squat') }}>S</span>
    <span style={{ color: getLiftThemeColor('Bench') }}>B</span>
    <span style={{ color: getLiftThemeColor('Deadlift') }}>D</span>
    {parts[1]}
  </span>;
}

function WorkoutTitle({ workout, t, benchPressVariant = 'standard' }) {
  const effectiveBenchPressVariant = workout?.type === 'meet' ? 'standard' : benchPressVariant;

  if (!workout) return t.deload;
  if (workout.cycleClosingTaper) return <CycleClosingTaperTitle t={t} />;
  if (workout.type === 'rest') return t.restAndRecovery || t.deload;
  if (workout.type === 'meet') return t.sbdMeetDay || t.meetDay;

  const liftBlocks = (workout.lifts || []).length > 0
    ? workout.lifts
    : [{ lift: workout.lift }];

  if (liftBlocks.length >= 3) {
    // Three full lift names ("Deadlift + Bench + Squat") overflow the
    // title on the Workout screen and push the Dashboard's next-workout
    // card taller than it needs to be. Powerlifters already read S/B/D
    // shorthand (SBD/DBS/BSD/...) as a standard term regardless of UI
    // language, so use it here instead of spelling out every lift name -
    // letters stay in selection order (primary first) and keep their
    // per-lift color for quick scanning.
    const letterForLift = lift => (
      { Squat: 'S', Bench: 'B', Deadlift: 'D' }[lift] || String(lift || '?').charAt(0)
    );

    return (
      <>
        {liftBlocks.map((liftBlock, index) => (
          <span
            key={`workout-title-letter-${liftBlock.lift}-${index}`}
            style={{ color: getLiftThemeColor(liftBlock.plannedLift || liftBlock.lift) }}
          >
            {letterForLift(liftBlock.plannedLift || liftBlock.lift)}
          </span>
        ))}
      </>
    );
  }

  return (
    <>
      {liftBlocks.map((liftBlock, index) => (
        <React.Fragment key={`workout-title-${liftBlock.lift}-${index}`}>
          {index > 0 && (
            <span style={{ color: THEME.text }}> + </span>
          )}
          <span style={{ color: getLiftThemeColor(liftBlock.plannedLift || liftBlock.lift) }}>
            {workoutLiftBlockLabel(liftBlock, t, effectiveBenchPressVariant)}
          </span>
        </React.Fragment>
      ))}
    </>
  );
}

export function getHistoricalSmartIntensityRole(liftBlock = {}) {
  const explicit = String(liftBlock.intensityRole || '').toLowerCase();
  if (['heavy', 'medium', 'light'].includes(explicit)) return explicit;

  const role = String(liftBlock.role || '').toLowerCase();
  if (role === 'primary') return 'heavy';
  if (role === 'tertiary') return 'light';
  if (role === 'secondary') {
    const highestPct = Math.max(
      0,
      ...(liftBlock.sets || []).map(set => Number(set?.pct) || 0)
    );
    return highestPct > 0.70 ? 'medium' : 'light';
  }
  return getSmartIntensityRole(liftBlock);
}

export function getDisplayedSmartIntensityRole({
  liftBlock = {},
  workout = {},
  preserveHistoricalIntensityLabels = false,
} = {}) {
  const explicitRole = String(liftBlock.intensityRole || '').toLowerCase();
  if (
    workout?.smartIdealRoute &&
    ['heavy', 'medium', 'light'].includes(explicitRole)
  ) {
    return explicitRole;
  }

  return preserveHistoricalIntensityLabels
    ? getHistoricalSmartIntensityRole(liftBlock)
    : getSmartIntensityRole(liftBlock);
}

function ProgramWorkoutTitleRows({
  workout,
  t,
  benchPressVariant = 'standard',
}) {
  const effectiveBenchPressVariant = workout?.type === 'meet' ? 'standard' : benchPressVariant;

  if (!workout) return t.deload;
  if (workout.cycleClosingTaper) return <CycleClosingTaperTitle t={t} />;
  if (workout.type === 'rest') return t.restAndRecovery || t.deload;
  if (workout.type === 'meet') return t.sbdMeetDay || t.meetDay;

  const liftBlocks = (workout.lifts || []).length > 0
    ? workout.lifts
    : [{ lift: workout.lift }];

  return (
    <>
      {liftBlocks.map((liftBlock, index) => (
        <React.Fragment key={`program-workout-title-${liftBlock.lift}-${index}`}>
          {index > 0 && <span className="kelani-program-plus"> + </span>}
          <span style={{ color: getLiftThemeColor(liftBlock.plannedLift || liftBlock.lift) }}>
            {workoutLiftBlockLabel(liftBlock, t, effectiveBenchPressVariant)}
          </span>
        </React.Fragment>
      ))}
    </>
  );
}

function ProgramLiftSets({ lift, label, children }) {
  return <div className="kelani-program-lift-sets" role="group" aria-label={label}>
    <span style={{ color: getLiftThemeColor(lift) }}>{label}</span>
    <div className="kelani-program-loads">{children}</div>
  </div>;
}

export function ProgramCompletedSetSummary({ workout, t, weightUnit = WEIGHT_UNITS.KG, benchPressVariant = 'standard' }) {
  if (!workout || workout.type === 'rest') return null;
  const blocks = workout.lifts?.length
    ? workout.lifts
    : [{ lift: workout.lift, sets: workout.sets || [] }];
  const rows = blocks.flatMap((block, blockIndex) => {
    const groups = [];
    (block.sets || []).forEach(set => {
      const status = set.failed || set.skipped ? 'missed' : set.done ? 'done' : 'unrecorded';
      const weightText = `${formatWorkoutWeightFromKg(
        set.weight, weightUnit, t, block.lift,
        workout.type === 'meet' ? 'standard' : block.benchPressVariant || benchPressVariant
      )}${set.perSide ? ` ${t.perSideSuffix}` : ''}`;
      const pctText = formatWorkoutSetPercentDisplay(set, workout.smartLoadMaxes?.[block.lift]);
      const key = JSON.stringify([status, set.reps, weightText, pctText, !!set.extraWorkSet]);
      const previous = groups[groups.length - 1];
      if (previous?.key === key) previous.count += 1;
      else groups.push({ key, status, reps: set.reps, weightText, pctText, count: 1, extra: set.extraWorkSet });
    });
    if (!groups.length) return [];
    return <ProgramLiftSets key={blockIndex} lift={block.lift}
      label={workoutLiftBlockLabel(block, t, workout.type === 'meet' ? 'standard' : benchPressVariant)}>
      {groups.map((group, index) => {
        const label = group.status === 'done' ? t.programSetsSucceeded
          : group.status === 'missed' ? t.programSetsMissed : t.programSetsUnrecorded;
        const color = group.status === 'missed' ? THEME.red : group.status === 'done' ? THEME.green : THEME.text;
        return (
          <div key={index} aria-label={label} title={label} style={{ color }}>
            <span aria-hidden="true">{group.status === 'done' ? '✓' : group.status === 'missed' ? '✕' : '?'}</span>{' '}
            {group.extra && t.extraSet + ' · '}{group.count}×{group.reps}×{group.weightText}{group.pctText && ` (${group.pctText}%)`}
          </div>
        );
      })}
      {(block.extraSets || []).map((set, i) => <div key={`extra-${i}`}>
        {t.extraSet} {i + 1} · {set.reps} × {formatWorkoutWeightFromKg(set.weight, weightUnit, t, block.lift, block.benchPressVariant || benchPressVariant)}
      </div>)}
    </ProgramLiftSets>;
  });
  return rows.length ? <div data-testid={`program-workout-results-${workout.number}`} aria-label={t.programSetResults}>{rows}</div> : null;
}

function getWorkoutPlanGroups(workout, t, weightUnit = WEIGHT_UNITS.KG, benchPressVariant = 'standard') {
  const effectiveBenchPressVariant = workout?.type === 'meet' ? 'standard' : benchPressVariant;
  if (!workout || workout.type === 'rest') return [];

  const liftBlocks = (workout.lifts || []).length > 0
    ? workout.lifts
    : [{ lift: workout.lift, sets: workout.sets || [] }];
  return liftBlocks.map(liftBlock => {
    const groups = [];

    (liftBlock.sets || []).forEach(set => {
      const reps = Number(set.reps) || 0;
      const weight = Number(set.weight) || 0;
      const pct = liftBlock.plannedLift ? '' : formatWorkoutSetPercentDisplay(set, workout.smartLoadMaxes?.[liftBlock.lift]);
      const last = groups[groups.length - 1];

      if (
        last &&
        last.reps === reps &&
        last.weight === weight &&
        last.pct === pct
      ) {
        last.count += 1;
        return;
      }

      groups.push({
        reps,
        weight,
        pct,
        count: 1,
      });
    });

    const liftName = workoutLiftBlockLabel(
      liftBlock,
      t,
      effectiveBenchPressVariant
    );

    const lines = groups.map(group => {
      const weightText = formatWorkoutWeightFromKg(
        group.weight,
        weightUnit,
        t,
        liftBlock.lift,
        liftBlock.benchPressVariant || effectiveBenchPressVariant
      );
      const pctText = group.pct;
      return `${group.count}×${group.reps}×${weightText}${pctText ? ` (${pctText}%)` : ''}`;
    });
    return { lift: liftBlock.lift, label: liftName, lines };
  });
}

function getWorkoutPlanLines(workout, t, weightUnit, benchPressVariant) {
  const groups = getWorkoutPlanGroups(workout, t, weightUnit, benchPressVariant);
  return groups.flatMap(({ label, lines }) => groups.length > 1
    ? lines.map(line => `${label}: ${line}`)
    : lines);
}

function isCompletedWorkoutNewCycleBoundary(workout) {
  if (!workout) return false;

  const smartDayTypes = typeof SMART_DAY_TYPES !== 'undefined' ? SMART_DAY_TYPES : {};
  const smartDecisionReasons = typeof SMART_DECISION_REASONS !== 'undefined' ? SMART_DECISION_REASONS : {};

  const meetDayType = smartDayTypes.MEET || 'meet';
  const recoveryDayType = smartDayTypes.RECOVERY || 'recovery';
  const postMeetRecoveryReason = smartDecisionReasons.POST_MEET_RECOVERY || 'postMeetRecovery';

  if (workout.type === 'meet' || workout.smartDayType === meetDayType) {
    return true;
  }

  return Boolean(
    workout.type === 'rest' &&
    workout.smartDayType === recoveryDayType &&
    (
      workout.smartDecisionSummary?.reason === postMeetRecoveryReason ||
      workout.smartIdealRoute?.stage === 'post-meet'
    )
  );
}

export function getDashboardMeetState(workout) {
  const isMeetDay = Boolean(
    workout && (
      workout.type === 'meet' ||
      workout.smartDayType === (SMART_DAY_TYPES.MEET || 'meet')
    )
  );

  return {
    isMeetDay,
    hideRouteToMeet: isCompletedWorkoutNewCycleBoundary(workout),
  };
}

export function getDashboardPrimaryBlockerLift(meetReadiness) {
  if (!meetReadiness || meetReadiness.meetPlanReady === true) {
    return null;
  }

  if (Object.prototype.hasOwnProperty.call(meetReadiness, 'primaryBlockerLift')) {
    return meetReadiness.primaryBlockerLift || null;
  }

  return meetReadiness.meetPlanWeakestLift || null;
}

export function appHeaderDividerStyle() {
  return {
    width: '100%',
    height: 0,
    flex: '0 0 auto',
    borderTop: SUBTLE_DIVIDER,
    marginTop: HEADER_CONTENT_GAP,
  };
}

export function appHeaderSecondaryStyle() {
  return {
    marginTop: 0,
  };
}

export function fixedScreenHeaderStyle() {
  return {
    // The header is a non-scrolling flex item. Its following sibling owns
    // all vertical scrolling, so content can never pass above the divider.
    position: 'relative',
    zIndex: 20,
    flex: '0 0 auto',
    background: THEME.bg,
  };
}

export function HiddenScreenTitle({ title }) {
  // Keep an accessible screen name without a visible title or layout space.
  return <h1 data-testid="screen-label" style={{
    position: 'absolute', width: 1, height: 1, padding: 0, margin: -1,
    overflow: 'hidden', clipPath: 'inset(50%)', whiteSpace: 'nowrap', border: 0,
  }}>{title}</h1>;
}

export function ScreenTitle({ title, fontSize = 'clamp(22px, 5.8vw, 26px)' }) {
  return <h1 data-testid="screen-title" style={{
    margin: '0 0 12px', padding: '4px 0', textAlign: 'center',
    color: THEME.meet, fontSize,
    fontWeight: 900, lineHeight: 1.25, flex: '0 0 auto', overflowWrap: 'anywhere',
  }}>{title}</h1>;
}

const visibleVersion = displayVersion(
  import.meta.env.VITE_APP_VERSION,
  LATEST_WHATS_NEW_VERSION,
  import.meta.env.MODE === 'development' ? import.meta.env.VITE_PREVIEW_VERSION : undefined,
);

export function AppHeader({ t = translations.en, currentCycle = 1, workoutNumber = 1,
  athleteLevel = 'beginner', eStrengthRatio, eStrengthMax, recentBodyRatioEvent, onOpenAbout,
  syncStatus, onOpenSync, activityTask }) {
  const versionLabel = `v${visibleVersion}`;
  const activity = useAppActivity(activityTask);
  const syncBusy = Boolean(activity);
  const syncSucceeded = !syncBusy && syncStatus === 'synced';
  const syncNeutral = !syncBusy && syncStatus === 'account';
  const fallbackRef = useRef(null);
  useEffect(() => {
    if (!syncBusy) return armActivityFallback(fallbackRef.current);
  }, [syncBusy]);
  const syncActivity = activity === 'profileSync' || activity === 'calendarSyncing';
  const busyLabel = syncActivity ? t.calendarSyncing : t[activity];
  const Status = syncStatus ? 'button' : 'span';
  return <header data-kelani-app-header data-testid="app-header" style={{
    position: 'fixed', top: 0, left: 0, right: 0, zIndex: 100,
    height: APP_HEADER_SPACE, boxSizing: 'border-box', background: THEME.bg,
    width: '100%', maxWidth: 500, margin: '0 auto',
    padding: '4px clamp(12px, 3.5vw, 20px)', display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) auto minmax(0, 1fr)',
    alignItems: 'center', columnGap: 6,
    borderBottom: SUBTLE_DIVIDER,
  }}>
    <button type="button" data-kelani-button-size="contextual" aria-label={t.aboutAndUpdates} onClick={onOpenAbout}
      style={{ gridColumn: 1, width: 'min(84px, 100%)', minWidth: 0, textAlign: 'center', lineHeight: 1, background: 'transparent', border: 0, padding: '4px 0', minHeight: 48, color: THEME.text, cursor: 'pointer' }}>
      <img src="/kelani-wordmark.png" alt="" width={84}
        style={{ display: 'block', maxWidth: '100%', height: 'auto', marginInline: 'auto' }} />
      <span style={{ display: 'block', textAlign: 'center', marginTop: 2, fontSize: 9,
        fontWeight: 700, color: THEME.muted }}>
        <span style={{ position: 'relative' }}>{versionLabel}<span
          style={{ position: 'absolute', left: 'calc(100% + 4px)', top: '50%', transform: 'translateY(-50%)' }}>
          <TapInfoIcon size={11} />
        </span></span>
      </span>
    </button>
    <div className="kelani-header-activity">
      {(syncStatus || syncBusy) && (
        <Status type={syncStatus ? 'button' : undefined} data-kelani-button-size="contextual"
          className="kelani-sync-status" role={syncStatus ? undefined : 'status'}
          aria-busy={syncBusy || undefined} data-success={syncSucceeded || undefined} data-neutral={syncNeutral || undefined}
          data-error={!syncBusy && syncStatus === 'error' || undefined}
          aria-label={syncBusy ? busyLabel : syncNeutral ? t.profileSyncShort : syncSucceeded ? t.profileSyncHealthy
            : syncStatus === 'error' ? t.profileSyncError
              : syncStatus === 'started-workout' ? t.profileSyncStartedWorkout : t.profileSyncReviewProfiles}
          onClick={syncStatus ? onOpenSync : undefined}>
          <span aria-hidden="true" className="kelani-sync-pill">
            <span className="kelani-sync-icon">{syncBusy ? null : syncSucceeded ? '✓' : '⇄'}</span>
            {syncBusy && !syncActivity ? t.appWorkingShort : t.profileSyncShort}
            {!syncBusy && !syncSucceeded && !syncNeutral && <span className="kelani-sync-dot" />}
          </span>
        </Status>
      )}
      {syncBusy && syncStatus && <span className="kelani-activity-announcement" role="status">{busyLabel}</span>}
      {!syncBusy && <span ref={fallbackRef} className="kelani-sync-status kelani-activity-fallback"
        aria-hidden="true">
        <span className="kelani-sync-pill"><span className="kelani-sync-icon" />{t.appWorkingShort}</span>
      </span>}
    </div>
    <div style={{ gridColumn: 3, justifySelf: 'end', minWidth: 0, maxWidth: '100%' }}>
      <AthleteLevelBadge athleteLevel={athleteLevel} eStrengthRatio={eStrengthRatio}
        eStrengthMax={eStrengthMax} recentBodyRatioEvent={recentBodyRatioEvent} t={t}
        headerDetails={<>
          <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 5 }}>
            <TapInfoIcon size={12} color={THEME.primary} />
            <span>{t.cycle} {currentCycle}</span>
          </span>
          <span>{t.workout} {workoutNumber}</span>
        </>} />
    </div>
  </header>;
}

export function DashboardCycleWorkoutLabel({
  t,
  currentCycle,
  workoutNumber,
  totalWorkouts,
  smartModel = false,
  athleteLevel,
  eStrengthRatio,
  eStrengthMax,
  latestBodyWeight,
  recentBodyRatioEvent = null,
}) {
  return (
    <>
      {formatCycleWorkoutSubtitle({
        t,
        currentCycle,
        workoutNumber,
        totalWorkouts,
        smartModel,
      })}
      {smartModel && (
        <AthleteLevelBadge
          athleteLevel={athleteLevel}
          eStrengthRatio={eStrengthRatio}
          eStrengthMax={eStrengthMax}
          latestBodyWeight={latestBodyWeight}
          recentBodyRatioEvent={recentBodyRatioEvent}
          t={t}
        />
      )}
    </>
  );
}

const ATHLETE_LEVEL_LABEL_KEYS = {
  beginner: 'athleteLevelBeginner',
  intermediate: 'athleteLevelIntermediate',
  advanced: 'athleteLevelAdvanced',
  elite: 'athleteLevelElite',
  superhuman: 'athleteLevelSuperhuman',
};

const ATHLETE_LEVEL_NEXT = {
  beginner: 'intermediate',
  intermediate: 'advanced',
  advanced: 'elite',
  elite: 'superhuman',
  superhuman: null,
};

// Small static "i" marker for text labels that open a modal with more
// detail (athlete level, route to meet). Deliberately not animated - the
// icon's own presence is the affordance; reserving animation for the one
// or two truly current/active elements per screen keeps it meaningful.
function TapInfoIcon({ color = THEME.primary, size = 13 }) {
  return (
    <span
      aria-hidden="true"
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: size,
        height: size,
        flex: `0 0 ${size}px`,
        borderRadius: 999,
        background: `${color}26`,
        border: `2px solid ${color}`,
        color,
        fontSize: Math.max(size - 6, 7),
        fontWeight: 900,
        lineHeight: 1,
        textTransform: 'none',
      }}
    >
      i
    </span>
  );
}

function AthleteLevelBadge({
  headerDetails = null,
  athleteLevel,
  eStrengthRatio,
  eStrengthMax,
  recentBodyRatioEvent = null,
  t,
}) {
  const [showModal, setShowModal] = useState(false);

  const levelLabel = t[ATHLETE_LEVEL_LABEL_KEYS[athleteLevel]] || athleteLevel;
  const tier = ATHLETE_LEVEL_THRESHOLDS[athleteLevel] || ATHLETE_LEVEL_THRESHOLDS.beginner;
  const nextLevel = ATHLETE_LEVEL_NEXT[athleteLevel];
  const nextLevelLabel = nextLevel ? (t[ATHLETE_LEVEL_LABEL_KEYS[nextLevel]] || nextLevel) : null;
  const currentRatio = Number(eStrengthRatio) || 0;
  const maxRatio = Number(eStrengthMax) || currentRatio;
  const ratioToNext = nextLevel ? Math.max(tier.max - maxRatio, 0) : 0;
  const recentWeighingGain = Math.max(Number(recentBodyRatioEvent?.eStrengthMaxGain) || 0, 0);
  const progressCopy = recentBodyRatioEvent?.source === 'workout'
    ? { level: t.athleteLevelRecentWorkoutLevel, progress: t.athleteLevelRecentWorkoutProgress, max: t.athleteLevelRecentWorkoutMax }
    : { level: t.athleteLevelRecentWeighingLevel, progress: t.athleteLevelRecentWeighingProgress, max: t.athleteLevelRecentWeighingMax };
  const recentLevelChange = recentBodyRatioEvent?.levelChange || null;
  const reachedCurrentLevel = Boolean(
    recentLevelChange?.value && recentLevelChange.value === athleteLevel
  );
  const recentWeighingMessage = recentWeighingGain > 0
    ? reachedCurrentLevel
      ? formatTranslatedText(progressCopy.level, {
          level: levelLabel,
        })
      : nextLevel
        ? formatTranslatedText(progressCopy.progress, {
            gain: recentWeighingGain.toFixed(2),
            level: nextLevelLabel,
          })
        : formatTranslatedText(progressCopy.max, {
            gain: recentWeighingGain.toFixed(2),
          })
    : null;

  const modalMutedText = 'rgba(255, 244, 230, 0.52)';
  const modalDividerStyle = { height: 1, background: 'rgba(255, 244, 230, 0.09)', margin: '14px 0' };
  const modalLabelStyle = {
    color: modalMutedText,
    fontSize: adaptiveFontSize(14),
    fontWeight: 700,
    lineHeight: 1.2,
    letterSpacing: 0.3,
    textTransform: 'uppercase',
    marginBottom: 4,
  };
  const modalValueStyle = { color: THEME.text, fontSize: adaptiveFontSize(16), fontWeight: 800, lineHeight: 1.3 };

  return (
    <>
      <button
        type="button"
        onClick={() => setShowModal(true)}
        data-kelani-button-size="contextual"
        aria-label={`${t.athleteLevelBadgeLabel}: ${levelLabel}`}
        style={{
          appearance: 'none',
          display: headerDetails ? 'inline-flex' : 'inline',
          alignItems: headerDetails ? 'center' : undefined,
          justifyContent: headerDetails ? 'flex-end' : undefined,
          textAlign: headerDetails ? 'right' : undefined,
          minHeight: headerDetails ? 60 : undefined,
          maxWidth: headerDetails ? '100%' : undefined,
          alignContent: headerDetails ? 'center' : undefined,
          marginLeft: headerDetails ? 0 : 6,
          padding: 0,
          border: 'none',
          background: 'transparent',
          color: THEME.primary,
          fontSize: headerDetails ? 'clamp(10px, 3.05vw, 12px)' : 'inherit',
          fontWeight: headerDetails ? 700 : 'inherit',
          fontFamily: 'inherit',
          lineHeight: headerDetails ? 1.35 : 'inherit',
          cursor: 'pointer',
        }}
      >
        {headerDetails ? (
          <span data-testid="header-context-lines" style={{ display: 'grid', minWidth: 0, overflowWrap: 'anywhere' }}>
            <span>{levelLabel}</span>
            {headerDetails}
          </span>
        ) : <span>· {levelLabel} <TapInfoIcon color={THEME.primary} /></span>}
      </button>

      {showModal && (
        <SettingsModal closeLabel={t.back} title={t.athleteLevelModalTitle} onClose={() => setShowModal(false)}>
          <div style={{ textAlign: 'center', marginBottom: 4 }}>
            <div style={{ color: THEME.primary, fontSize: 22, fontWeight: 900, letterSpacing: 0.3 }}>
              {levelLabel}
            </div>
          </div>

          <div style={modalDividerStyle} />

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 12 }}>
            <div>
              <div style={modalLabelStyle}>{t.athleteLevelCurrentRatioLabel}</div>
              <div style={modalValueStyle}>{currentRatio.toFixed(2)}x</div>
            </div>
            <div>
              <div style={modalLabelStyle}>{t.athleteLevelMaxRatioLabel}</div>
              <div style={modalValueStyle}>{maxRatio.toFixed(2)}x</div>
            </div>
          </div>

          <div style={modalDividerStyle} />

          <div>
            <div style={modalLabelStyle}>{t.athleteLevelRangeLabel}</div>
            <div style={modalValueStyle}>
              {tier.min}x - {tier.max === Infinity ? '∞' : `${tier.max}x`}
            </div>
            {maxRatio < tier.min && (
              <p style={{ fontSize: 13, lineHeight: 1.4, marginBottom: 0 }}>
                {t.athleteLevelRetainedExplanation}
              </p>
            )}
          </div>

          <div style={modalDividerStyle} />

          {nextLevel ? (
            <div>
              <div style={modalLabelStyle}>{t.athleteLevelProgressLabel}</div>
              <div style={modalValueStyle}>
                {`${ratioToNext.toFixed(2)}x → ${nextLevelLabel}`}
              </div>
              {recentWeighingMessage && (
                <div data-dialog-body-text="true" style={{
                  color: THEME.green,
                  fontSize: 13,
                  fontWeight: 800,
                  lineHeight: 1.35,
                  marginTop: 6,
                  overflowWrap: 'anywhere',
                }}>
                  {recentWeighingMessage}
                </div>
              )}
            </div>
          ) : (
            <div>
              <div style={modalValueStyle}>{t.athleteLevelTopTier}</div>
              {recentWeighingMessage && (
                <div data-dialog-body-text="true" style={{
                  color: THEME.green,
                  fontSize: 13,
                  fontWeight: 800,
                  lineHeight: 1.35,
                  marginTop: 6,
                  overflowWrap: 'anywhere',
                }}>
                  {recentWeighingMessage}
                </div>
              )}
            </div>
          )}

          <div style={modalDividerStyle} />

          <div data-dialog-body-text="true" style={{ color: modalMutedText, fontSize: 12, fontWeight: 600, lineHeight: 1.4 }}>
            {t.athleteLevelExplanation}
          </div>

        </SettingsModal>
      )}
    </>
  );
}


function applyCompletedHistorySnapshotsToWorkouts(workouts = [], history = [], currentCycle) {
  const completedSnapshotsByWorkoutNumber = new Map();

  (history || []).forEach(entry => {
    if (
      Number(getEntryCycle(entry)) === Number(currentCycle) &&
      Number.isFinite(Number(entry?.workoutNumber)) &&
      entry?.workoutSnapshot &&
      isCompletedHistoryEntry(entry)
    ) {
      completedSnapshotsByWorkoutNumber.set(Number(entry.workoutNumber), {
        ...entry.workoutSnapshot,
        completed: true,
        completedAt: entry.workoutSnapshot.completedAt || entry.completedAt || null,
        completedDate: entry.workoutSnapshot.completedDate || entry.date || null,
      });
    }
  });

  if (!completedSnapshotsByWorkoutNumber.size) return workouts;

  let changed = false;

  const nextWorkouts = (workouts || []).map(workout => {
    const snapshot = completedSnapshotsByWorkoutNumber.get(Number(workout?.number));
    if (!snapshot) return workout;

    if (
      workout?.completed &&
      workout?.completedAt === snapshot.completedAt
    ) {
      return workout;
    }

    changed = true;
    return snapshot;
  });

  return changed ? nextWorkouts : workouts;
}

function priorityLabels(t) {
  return { none: t.priorityEqual, Squat: t.trainingFocusSquat, Bench: t.priorityBench, Deadlift: t.priorityDeadlift };
}

function LiftPriorityChoice({ weeklyTrainingDays, trainingApproach, athleteLevel, trainingFocus, onChange, t, sessions = [], progression, onProgression }) {
  const blockDays = React.useMemo(() => previewBlockDays({
    athleteLevel, trainingFocus, trainingApproach, weeklyTrainingDays, progression,
  }), [athleteLevel, trainingFocus, trainingApproach, weeklyTrainingDays, progression]);
  const progressive = sessions.length > 0;
  if (!progressive && athleteLevel === 'superhuman') return <p>{t.priorityMaximum}</p>;
  const { route, priority } = splitFocus(trainingFocus);
  const counts = progressive ? sessions : summarizeSmartIdealFrequency(athleteLevel, trainingFocus);
  const baseline = progressive ? progressiveSessions(athleteLevel, 'none')
    : summarizeSmartIdealFrequency(athleteLevel, route);
  const days = (plan, lift) => progressive ? plan.filter(row => row[lift]).length : plan[lift].days;
  return <div role="group" aria-label={t.priorityTitle}>
    <strong>{t.priorityTitle}</strong>
    <div className="route-options">
      {Object.entries(priorityLabels(t)).map(([key, label]) =>
        <button type="button" key={key} aria-pressed={(progressive ? progression : priority) === key}
          data-kelani-button-size="contextual"
          onClick={() => progressive ? onProgression(key) : onChange(combineFocus(route, key))}>{progressive && key === 'none' ? t.progressiveDefault : label}</button>)}
    </div>
    <div className="route-counts" aria-live="polite" aria-atomic="true">
      <span className="route-block-label">{t.priorityBlock.replace('{days}', blockDays)}</span>
      {['Squat', 'Bench', 'Deadlift'].map(name => {
        const count = days(counts, name);
        const delta = count - days(baseline, name);
        return <span className="route-lift-count" key={name}>
          <span><b>{count}×</b>{delta !== 0 && <span className={delta > 0 ? 'route-gain' : 'route-reduction'}>
            {delta > 0 ? '+' : '−'}{Math.abs(delta)}
          </span>}</span>
          {t[name.toLowerCase()]}
        </span>;
      })}
      {progressive && progression === 'Bench' && <small className="route-volume-change">{t.progressiveBench}</small>}
    </div>
  </div>;
}

export function getSmartProgramTitle(trainingFocus, t, level) {
  const practical = splitFocus(trainingFocus).route === 'practical';
  const priority = activePriority(level, trainingFocus);
  if (priority === 'none') return practical ? t.trainingFocusPractical : t.trainingFocusBalanced;
  const label = priorityLabels(t)[priority];
  return practical ? `${t.trainingFocusPractical} · ${label}` : label;
}

function formatCompletedAt(value, fallbackDate = null) {
  if (!value && fallbackDate) return fallbackDate;
  if (!value) return null;

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return fallbackDate;

  return date.toLocaleString(decimalLocale(), {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

const ProgramCardContents = React.memo(function ProgramCardContents({ workout, code, isDone, smartModel, dateKey, projectedNextCycle,
  language, scheduleToday, t, weightUnit, benchPressVariant }) {
  const completedAtLabel = isDone ? formatCompletedAt(workout.completedAt, workout.completedDate || workout.date) : null;
  const scheduleDateLabel = smartModel && !isDone
    ? formatWorkoutScheduleDate(dateKey, {
        language,
        today: scheduleToday,
        todayLabel: t.today,
        tomorrowLabel: t.tomorrow,
        compact: true,
        omitTomorrowDate: true,
        omitTodayDate: true,
      })
    : '';
  const todayKey = localDateKey(scheduleToday);
  const relativeDateBadge = Boolean(scheduleDateLabel &&
    [todayKey, addLocalDays(todayKey, 1)].includes(dateKey));
  const focusColor = workoutDateColor(workout);
  const planGroups = isDone || workout.type === 'meet'
    ? []
    : getWorkoutPlanGroups(workout, t, weightUnit, benchPressVariant).filter(group => group.lines.length);
  return <>
    <div className="kelani-program-card-header">
      <div className="kelani-program-workout-name">
        <ProgramWorkoutTitleRows workout={workout} t={t} benchPressVariant={benchPressVariant} />
      </div>
      {relativeDateBadge && (
        <WorkoutDateBadge testId={`program-workout-schedule-date-${workout.number}`} color={focusColor} compact>
          {scheduleDateLabel}
        </WorkoutDateBadge>
      )}
      <span className="kelani-program-workout-code">{code}</span>
      {isDone && (
        <div className="kelani-program-date">
          <span className="kelani-program-completed-mark" role="img" aria-label={t.workoutCompleted}>✓</span>
          {completedAtLabel && ` ${completedAtLabel}`}
        </div>
      )}
      {scheduleDateLabel && !relativeDateBadge && (
        <div className="kelani-program-date" data-testid={`program-workout-schedule-date-${workout.number}`}>
          {scheduleDateLabel}
        </div>
      )}
      {projectedNextCycle && (
        <div className="kelani-program-date" title={t.programProjectedHelp}>{t.programProjected}</div>
      )}
    </div>
    {workout.type !== 'rest' && (isDone || planGroups.length > 0) && (
      <div className="kelani-program-details">
        {isDone ? <ProgramCompletedSetSummary
          workout={workout} t={t} weightUnit={weightUnit} benchPressVariant={benchPressVariant}
        /> : planGroups.map(({ lift, label, lines }, index) => (
          <ProgramLiftSets key={index} lift={lift} label={label}>
            {lines.map((line, lineIndex) => <div key={lineIndex}>{line}</div>)}
          </ProgramLiftSets>
        ))}
      </div>
    )}
  </>;
});

export function AllWorkouts({ workouts, timeline = null, planningUnavailable = false, currentIndex, completedWorkoutNumbers = [], currentCycle = 1, onSelect, programProfile, trainingModel = TRAINING_MODELS.CLASSIC, trainingFocus = SMART_TRAINING_FOCUSES.STANDARD, preparationMode = 'off', accessoryMode = 'off', cooldownMode = 'off', squatVariant = 'standard', benchPressVariant = 'standard', deadliftVariant = 'standard', onChangeProgramProfile, onApplyProgramSettings, t, language = 'en', scheduleDateKeys = [], scheduleToday = new Date(), weightUnit = WEIGHT_UNITS.KG, athleteLevel, eStrengthRatio, eStrengthMax, latestBodyWeight }) {
  const [currentCard, setCurrentCard] = useState(null);
  const programListRef = useRef(null);
  const programEntriesRef = useRef(null);
  const [showProgramInfo, setShowProgramInfo] = useState(false);
  const smartModel = isSmartTrainingModel(trainingModel);
  const completedWorkoutNumberSet = new Set(completedWorkoutNumbers.map(Number));
  const programSummary = !smartModel && showProgramInfo ? summarizeProgramWorkouts(workouts) : null;

  const workoutEntries = useMemo(() => timeline ?? workouts
    .map((workout, idx) => ({ workout, idx }))
    .filter(({ workout }) => !smartModel || workout.smartVisible !== false), [timeline, workouts, smartModel]);
  const activePosition = Math.max(0, workoutEntries.findIndex(entry =>
    (entry.cycle || currentCycle) === currentCycle && entry.idx === currentIndex));
  const windowed = workoutEntries.length > 16 && typeof IntersectionObserver === 'function';
  const [nearby, setNearby] = useState(() => new Set());
  const [focusedCode, setFocusedCode] = useState(null);
  const measuredHeights = useRef(new Map());

  // Keep the entire timeline scrollable and keyboard-accessible. Only build
  // set summaries and format dates for cards in or approaching the viewport.
  useEffect(() => {
    if (!windowed) return;
    let active = true;
    const observer = new IntersectionObserver(changes => {
      if (!active) return;
      for (const { target, boundingClientRect } of changes) {
        if (!target.hasAttribute('data-deferred') && boundingClientRect.height > 0) {
          measuredHeights.current.set(target.dataset.workoutCode, boundingClientRect.height);
        }
      }
      setNearby(previous => {
        let next = previous;
        for (const { target, isIntersecting } of changes) {
          const code = target.dataset.workoutCode;
          if (next.has(code) === isIntersecting) continue;
          if (next === previous) next = new Set(previous);
          if (isIntersecting) next.add(code);
          else next.delete(code);
        }
        return next;
      });
    }, { root: programListRef.current, rootMargin: '320px 0px' });
    programEntriesRef.current.querySelectorAll('[data-workout-code]').forEach(card => observer.observe(card));
    return () => { active = false; observer.disconnect(); };
  }, [windowed, workoutEntries]);

  useLayoutEffect(() => {
    const region = programListRef.current;
    const entries = programEntriesRef.current;
    if (!region || !entries || !currentCard) return;

    let lastCenteredTop;
    function centerCurrentWorkout() {
      if (!region.clientHeight) return;
      // Once the user scrolls away, layout changes should leave their place alone.
      if (lastCenteredTop !== undefined && Math.abs(region.scrollTop - lastCenteredTop) > 1) return;

      const listBounds = entries.getBoundingClientRect();
      const cardBounds = currentCard.getBoundingClientRect();
      const cardCenter = cardBounds.top - listBounds.top + cardBounds.height / 2;
      const halfHeight = region.clientHeight / 2;
      const startSpace = 8;
      const endSpace = Math.max(8, halfHeight - (listBounds.height - cardCenter));
      region.style.paddingBlock = `${startSpace}px ${endSpace}px`;
      // Keep the first workout at the top when there is too little history to center the current one.
      region.scrollTop = Math.max(0, startSpace + cardCenter - halfHeight);
      lastCenteredTop = region.scrollTop;
    }

    centerCurrentWorkout();
    if (typeof ResizeObserver === 'function') {
      const observer = new ResizeObserver(centerCurrentWorkout);
      observer.observe(region, { box: 'border-box' });
      observer.observe(entries);
      observer.observe(currentCard);
      return () => observer.disconnect();
    }
    window.addEventListener('resize', centerCurrentWorkout);
    return () => window.removeEventListener('resize', centerCurrentWorkout);
  }, [currentCard]);

  const describeEntry = entry => {
    const { workout, idx } = entry;
    const entryCycle = entry.cycle || currentCycle;
    const isFuture = Boolean(entry.projected) || (smartModel && idx > currentIndex);
    return {
      entryCycle, isFuture, code: `C${entryCycle}W${workout.number}`,
      isSelectable: isFuture || entryCycle !== currentCycle || !smartModel || workout.smartSelectable !== false,
      isDone: (entryCycle === currentCycle && completedWorkoutNumberSet.has(Number(workout.number))) || Boolean(workout.completed),
    };
  };
  const selectEntry = entry => {
    if (!describeEntry(entry).isSelectable) return;
    if (timeline) onSelect(entry.idx, entry);
    else onSelect(entry.idx);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  return (
    <div style={programScreenStyle()}>


      {!smartModel && showProgramInfo && (
        <SettingsModal closeLabel={t.back}
          title={getProgramProfileTitle(programProfile, t)}
          onClose={() => setShowProgramInfo(false)}
        >
          <div data-dialog-body-text="true" style={{
            color: THEME.muted,
            fontSize: 13,
            fontWeight: 800,
            lineHeight: 1.45,
            marginBottom: 12,
            textAlign: 'center'
          }}>
            {getProgramProfileDescription(programProfile, t)}
          </div>

          <div data-dialog-body-text="true" style={{
            display: 'grid',
            gridTemplateColumns: '1.15fr repeat(3, 1fr)',
            border: `2px solid ${THEME.primary}`,
            borderRadius: 10,
            overflow: 'hidden',
            fontSize: 12,
            fontWeight: 800,
            lineHeight: 1.25,
            background: THEME.card
          }}>
            <div style={{ padding: 8, color: THEME.primary, borderBottom: `2px solid ${THEME.border}` }}>
              {t.programTrainingFactors}
            </div>
            {LIFT_ORDER.map(lift => (
              <div
                key={`program-info-head-${lift}`}
                style={{
                  padding: 8,
                  color: getLiftThemeColor(lift),
                  textAlign: 'center',
                  borderBottom: `2px solid ${THEME.border}`,
                  borderLeft: `2px solid ${THEME.border}`
                }}
              >
                {lift}
              </div>
            ))}

            <div style={{ padding: 8, color: THEME.muted }}>
              {t.programFrequency}
            </div>
            {LIFT_ORDER.map(lift => (
              <div key={`program-info-frequency-${lift}`} style={{ padding: 8, textAlign: 'center', borderLeft: `2px solid ${THEME.border}` }}>
                {programSummary.byLift[lift].exposures}×
              </div>
            ))}

            <div style={{ padding: 8, color: THEME.muted, borderTop: `2px solid ${THEME.border}` }}>
              {t.programVolume}
            </div>
            {LIFT_ORDER.map(lift => (
              <div key={`program-info-volume-${lift}`} style={{ padding: 8, textAlign: 'center', borderTop: `2px solid ${THEME.border}`, borderLeft: `2px solid ${THEME.border}` }}>
                {programSummary.byLift[lift].reps}
              </div>
            ))}

            <div style={{ padding: 8, color: THEME.muted, borderTop: `2px solid ${THEME.border}` }}>
              {t.programIntensity}
            </div>
            {LIFT_ORDER.map(lift => (
              <div key={`program-info-intensity-${lift}`} style={{ padding: 8, textAlign: 'center', borderTop: `2px solid ${THEME.border}`, borderLeft: `2px solid ${THEME.border}` }}>
                {programSummary.byLift[lift].avgIntensity}%
              </div>
            ))}
          </div>

          <div data-dialog-body-text="true" style={{
            marginTop: 10,
            color: THEME.muted,
            fontSize: 12,
            fontWeight: 800,
            lineHeight: 1.35,
            textAlign: 'center'
          }}>
            {programSummary.trainingDays} {t.programTrainingDays} · {programSummary.restDays} {t.programRestDays}
          </div>

          <div data-dialog-body-text="true" style={{
            marginTop: 6,
            color: THEME.muted,
            fontSize: 11,
            fontWeight: 700,
            lineHeight: 1.35,
            textAlign: 'center'
          }}>
            {t.programIntensityNote}
          </div>

        </SettingsModal>
      )}

      <HiddenScreenTitle title={smartModel
        ? (workouts[currentIndex]?.smartIdealRoute?.progression ? t.progressiveSbd : getSmartProgramTitle(trainingFocus, t, athleteLevel))
        : getProgramProfileTitle(programProfile, t)} />

      {smartModel && <ProgramCalendar Panel={SettingsModal} t={t} language={language}
        today={typeof scheduleToday === 'string' ? scheduleToday : localDateKey(scheduleToday)}
        choose={selectEntry} renderTitle={workout => <ProgramWorkoutTitleRows {...{ workout, t, benchPressVariant }} />}
        entries={() => workoutEntries.flatMap(entry => {
          const { code, isDone, isSelectable } = describeEntry(entry);
          return isSelectable ? [{ entry, code, done: isDone, dateKey: scheduleDateKeys[entry.idx] }] : [];
        })} />}
      {planningUnavailable && <p role="alert" style={{ color: THEME.red, fontSize: responsiveFontSize(14), margin: '4px 0 12px' }}>{t.programPlanningError}</p>}
      <div ref={programListRef} data-testid="screen-scroll-content" className="kelani-program-list" style={windowed ? { overflowAnchor: 'auto' } : undefined}>
        <div ref={programEntriesRef} className="kelani-program-entries">
          {!smartModel && (
            <button type="button" data-kelani-button-layout="selection"
              aria-label={t.programTrainingFactors} onClick={() => setShowProgramInfo(true)}
              style={{ justifySelf: 'center', minHeight: 52, minWidth: 44, padding: 8, borderRadius: 8,
                color: THEME.primary }}>i</button>
          )}

          {workoutEntries.map((entry, position) => {
            const { workout, idx } = entry;
            const { entryCycle, code, isFuture, isSelectable, isDone } = describeEntry(entry);
            const deferred = windowed && Math.abs(position - activePosition) > 4 &&
              !nearby.has(code) && focusedCode !== code;
            const isCurrent = entryCycle === currentCycle && idx === currentIndex;
            return (
              <div
                key={entry.key || code}
                ref={isCurrent ? setCurrentCard : null}
                data-testid={entryCycle === currentCycle ? `program-workout-${workout.number}` : `program-workout-C${entryCycle}W${workout.number}`}
                role="button"
                title={entry.projected ? t.programProjectedHelp : undefined}
                aria-current={isCurrent ? 'step' : undefined}
                tabIndex={isSelectable ? 0 : -1}
                aria-disabled={!isSelectable}
                onKeyDown={event => {
                  if (!isSelectable || !['Enter', ' '].includes(event.key)) return;
                  event.preventDefault();
                  selectEntry(entry);
                }}
                onClick={() => selectEntry(entry)}
                className="kelani-program-card"
                data-future={isFuture || undefined}
                data-workout-code={code}
                data-deferred={deferred || undefined}
                aria-label={deferred ? `${t.cycle} ${entryCycle}, ${t.workout} ${workout.number}` : undefined}
                onFocus={windowed ? () => setFocusedCode(code) : undefined}
                onBlur={windowed ? () => setFocusedCode(null) : undefined}
                style={{ '--workout-accent': workoutDateColor(workout),
                  blockSize: deferred ? measuredHeights.current.get(code) || (workout.type === 'rest' ? 52 : 140) : undefined }}
              >
                {deferred ? code : (
                  <ProgramCardContents workout={workout} code={code} isDone={isDone}
                    dateKey={entry.dateKey || scheduleDateKeys[idx]} smartModel={smartModel}
                    projectedNextCycle={entry.projected && entryCycle !== currentCycle}
                    language={language} scheduleToday={scheduleToday} t={t}
                    weightUnit={weightUnit} benchPressVariant={benchPressVariant} />
                )}
              </div>
            );
          })}
        </div>
      </div>

      {!smartModel && (
        <>
          <ProgramProfileSection
            programProfile={programProfile}
            preparationMode={preparationMode}
            accessoryMode={accessoryMode}
            cooldownMode={cooldownMode}
            squatVariant={squatVariant}
            benchPressVariant={benchPressVariant}
            deadliftVariant={deadliftVariant}
            onChangeProgramProfile={onChangeProgramProfile}
            onApplyProgramSettings={onApplyProgramSettings}
            t={t}
          />
        </>
      )}
    </div>
  );
}

const FIRST_TIPS_KEY = 'kelani-first-workout-tips';
const NICKNAME_KEY = 'kelani-device-nickname';

export function Onboarding({ onStart, t, syncEntry, onWelcome, onName }) {
  const personal = Boolean(onWelcome);
  const [step, setStep] = useState(personal ? 0 : 1);
  const [name, setName] = useState('');
  const [nameError, setNameError] = useState(false);
  const [starting, setStarting] = useState(false);
  const startFrame = useRef(null);
  useEffect(() => () => cancelAnimationFrame(startFrame.current), []);
  useEffect(() => {
    if (!personal) return;
    function back(event) {
      if (event.defaultPrevented || document.querySelector('[role="dialog"], dialog[open]')) return;
      if (event.type === 'keydown' && event.key !== 'Escape') return;
      event.preventDefault();
      if (starting) return;
      if (step === 0) onWelcome();
      else { setShowError(false); setStep(step - 1); }
    }
    window.addEventListener('kelani-data-back', back);
    document.addEventListener('keydown', back);
    return () => {
      window.removeEventListener('kelani-data-back', back);
      document.removeEventListener('keydown', back);
    };
  }, [personal, step, onWelcome, starting]);
  const [showError, setShowError] = useState(false);
  const [weeklyTrainingDays, setWeeklyTrainingDays] = useState();
  const [progression, setProgression] = useState('off');
  const progressive = progression !== 'off';
  const [selectedTrainingFocus, setSelectedTrainingFocus] = useState(SMART_TRAINING_FOCUSES.STANDARD);
  const [onboardingMeetDayEnabled, setOnboardingMeetDayEnabled] = useState(false);
  const [onboardingTrainingApproach, setOnboardingTrainingApproach] = useState('powerlifting');
  const [onboardingWeightUnit, setOnboardingWeightUnit] = useState(() => normalizeWeightUnit(localStorage.getItem('weightUnit')));
  // Preserve each original entry so repeated unit switches never round the saved weight.
  function weightEntry(value) {
    return { value, unit: onboardingWeightUnit, kg: value === '' ? null : displayWeightToKg(value, onboardingWeightUnit) };
  }
  function visibleWeight(entry) {
    if (entry.kg === null || entry.unit === onboardingWeightUnit) return entry.value;
    return String(Number(kgToDisplayWeight(entry.kg, onboardingWeightUnit).toFixed(2)));
  }
  const [bodyWeight, setBodyWeight] = useState(() => weightEntry(''));
  const [liftInputs, setLiftInputs] = useState({
    Squat: { weight: weightEntry(''), reps: '1' },
    Bench: { weight: weightEntry(''), reps: '1' },
    Deadlift: { weight: weightEntry(''), reps: '1' },
  });

  function updateLiftInput(lift, field, value) {
    setLiftInputs(prev => ({
      ...prev,
      [lift]: {
        ...(prev[lift] || {}),
        [field]: value,
      },
    }));
  }

  const minimumBodyWeight = onboardingWeightUnit === WEIGHT_UNITS.LB ? 2.3 : 1;
  function startingInputError() {
    const missing = (field, label) => ({ field, message: t.startMissingField.replace('{field}', label) });
    if (bodyWeight.kg === null) return missing('body', t.bodyweight);
    if (Number(bodyWeight.value) < (bodyWeight.unit === WEIGHT_UNITS.LB ? 2.3 : 1)) {
      return { field: 'body', message: t.startBodyMinimum.replace('{weight}', minimumBodyWeight + ' ' + onboardingWeightUnit) };
    }
    for (const [lift, label] of [['Squat', t.squat], ['Bench', t.bench], ['Deadlift', t.deadlift]]) {
      const { weight, reps } = liftInputs[lift];
      if (weight.kg === null) return missing(lift + 'Weight', `${label} ${t.weight}`);
      if (weight.kg < 0) return { field: lift + 'Weight', message: `${label} · ${t.startLiftMinimum}` };
      if (!reps.trim()) return missing(lift + 'Reps', `${label} ${t.reps}`);
      if (!Number.isInteger(Number(reps)) || Number(reps) < 1 || Number(reps) > 12) {
        return { field: lift + 'Reps', message: `${label} · ${t.startRepRange}` };
      }
    }
    return null;
  }

  const inputError = startingInputError();
  const onboardingError = showError && (step === 1 ? inputError?.message : t.planStartError);
  function errorProps(field) {
    return showError && inputError?.field === field
      ? { 'aria-invalid': true, 'aria-describedby': 'starting-weight-error' } : {};
  }

  function getStartingProfile() {
    if (inputError) return null;

    const selectedWeightUnit = normalizeWeightUnit(onboardingWeightUnit);
    const startingBodyWeight = bodyWeight.kg;
    const startingSets = LIFT_ORDER.map(lift => {
      const topWeight = liftInputs[lift].weight.kg;
      const topReps = Number(liftInputs[lift].reps);
      const e1rm = topReps === 1 ? topWeight : topWeight * (1 + topReps / 30);
      return { lift, topWeight, topReps, e1rm };
    });
    const estimates = Object.fromEntries(startingSets.map(set => [set.lift, set.e1rm]));
    const athleteLevel = getAthleteLevel({
      prs: estimates,
      history: [],
      bodyWeights: [{ bodyWeight: startingBodyWeight }],
    });
    const trainingDays = progressive ? progressiveSessions(athleteLevel, progression).length : getSmartIdealNormalTrainingDays({
      athleteLevel,
      trainingFocus: selectedTrainingFocus,
    });

    return { selectedWeightUnit, startingBodyWeight, startingSets, estimates, athleteLevel, trainingDays };
  }

  function handleNext() {
    const profile = getStartingProfile();
    if (step === 1 && !profile) {
      setShowError(true);
      return;
    }
    if (step === 1 && profile.athleteLevel === 'superhuman') {
      setSelectedTrainingFocus(splitFocus(selectedTrainingFocus).route);
    }
    setShowError(false);
    setStep(current => Math.min(current + 1, 3));
  }

  function handleStart() {
    const startingProfile = getStartingProfile();

    if (!startingProfile) {
      setStep(1);
      setShowError(true);
      return;
    }

    setShowError(false);
    if (personal) {
      const nickname = name.trim();
      try {
        if (nickname) localStorage.setItem(NICKNAME_KEY, nickname);
        else localStorage.removeItem(NICKNAME_KEY);
      } catch {
        setNameError(true);
        setStep(0);
        return;
      }
      onName(nickname);
    }
    onStart(startingProfile.estimates.Squat, startingProfile.estimates.Bench, startingProfile.estimates.Deadlift, {
      startingSets: startingProfile.startingSets,
      weightUnit: startingProfile.selectedWeightUnit,
      meetDayEnabled: onboardingMeetDayEnabled,
      trainingApproach: progressive ? 'powerlifting' : onboardingTrainingApproach,
      ...(progressive && { progression }),
      ...(weeklyTrainingDays < startingProfile.trainingDays && { weeklyTrainingDays }),
      trainingModel: getNewUserTrainingModel(),
      trainingFocus: selectedTrainingFocus,
    }, { bodyWeight: startingProfile.startingBodyWeight });
  }

  const startingProfile = getStartingProfile();
  const eightDayPlan = progressive && startingProfile?.athleteLevel === 'superhuman'
    && !(weeklyTrainingDays < startingProfile.trainingDays);
  const summaryPriority = progressive ? progression : activePriority(startingProfile?.athleteLevel, selectedTrainingFocus);
  const totalSteps = personal ? 4 : 3;
  const currentStep = personal ? step + 1 : step;
  const progress = t.onboardingStepOf.replace('{step}', currentStep).replace('{total}', totalSteps);
  const strengthFields = step === 1 && <div style={{ display: 'contents' }}>
          <div style={{ width: '100%', maxWidth: 400, margin: '0 auto', display: 'grid', gridTemplateColumns: personal ? 'minmax(0, 1fr)' : 'minmax(0, 1fr) 110px', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
            <label htmlFor="onboarding-unit" style={{ fontWeight: 800, color: THEME.text }}>
              {t.weightUnit}
            </label>
            <select id="onboarding-unit"
              value={onboardingWeightUnit}
              onChange={e => setOnboardingWeightUnit(normalizeWeightUnit(e.target.value))}
              style={personal ? undefined : {
                width: '100%',
                padding: 8,
                fontSize: 16,
                borderRadius: 5,
                border: `2px solid ${THEME.primary}`,
                boxSizing: 'border-box',
                background: THEME.bg,
                color: THEME.text,
                textAlign: 'center',
                textAlignLast: 'center',
              }}
            >
              <option value={WEIGHT_UNITS.KG}>{t.weightUnitKg}</option>
              <option value={WEIGHT_UNITS.LB}>{t.weightUnitLb}</option>
            </select>
          </div>

          <div style={{ width: '100%', maxWidth: 400, margin: '0 auto', display: 'grid', gridTemplateColumns: personal ? 'minmax(0, 1fr)' : 'minmax(0, 1fr) 110px', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
            <label htmlFor="onboarding-bodyweight" style={{ fontWeight: 800, color: THEME.text }}>
              {t.bodyweight}
            </label>
            <div style={{ position: 'relative' }}>
              <input
                id="onboarding-bodyweight" inputMode="decimal"
                type="number"
                min={minimumBodyWeight}
                step={bodyWeight.unit === onboardingWeightUnit ? 0.1 : 0.01}
                value={visibleWeight(bodyWeight)}
                {...errorProps('body')}
                onChange={e => setBodyWeight(weightEntry(e.target.value))}
                style={personal ? undefined : {
                  width: '100%',
                  padding: '8px 38px 8px 9px',
                  fontSize: 16,
                  borderRadius: 5,
                  border: `2px solid ${THEME.primary}`,
                  boxSizing: 'border-box',
                  background: THEME.bg,
                  color: THEME.text,
                }}
              />
              <span style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', color: THEME.muted, fontSize: 14, pointerEvents: 'none' }}>
                {onboardingWeightUnit}
              </span>
            </div>
          </div>

          <div className="onboarding-strength-inputs" style={{ width: '100%', maxWidth: 400, margin: '0 auto', display: 'grid', rowGap: personal ? 12 : 'clamp(12px, 2.7dvh, 24px)', columnGap: 8 }}>
          <div style={{ width: '100%', maxWidth: 400, margin: '0 auto', display: 'grid', gridTemplateColumns: 'subgrid', gap: 8, color: THEME.muted, fontSize: 14, fontWeight: 800, textAlign: 'center' }}>
            <span />
            <span>{t.weight}</span>
            <span>{t.reps}</span>
          </div>

        {[
          ['Squat', t.squat],
          ['Bench', t.bench],
          ['Deadlift', t.deadlift],
        ].map(([lift, label]) => {
          const liftColor = lift === 'Squat'
            ? THEME.red
            : lift === 'Deadlift'
              ? THEME.yellow
              : THEME.primary;

          return (
          <div
            key={lift}
            style={{
              display: 'grid',
              width: '100%',
              maxWidth: 400,
              margin: '0 auto',
              gridTemplateColumns: 'subgrid',
              alignItems: 'center',
              gap: 8,
            }}
          >
            <label style={{ fontWeight: 900, color: liftColor }}>
              {label}
            </label>
            <div style={{ position: 'relative' }}>
              <input
                type="number"
                inputMode="decimal" aria-label={`${label} ${t.weight}`}
                min="0"
                step={liftInputs[lift].weight.unit === onboardingWeightUnit ? 0.5 : 0.01}
                value={visibleWeight(liftInputs[lift].weight)}
                {...errorProps(lift + 'Weight')}
                onChange={e => updateLiftInput(lift, 'weight', weightEntry(e.target.value))}
                style={personal ? undefined : {
                  width: '100%',
                  padding: '8px 36px 8px 9px',
                  fontSize: 16,
                  borderRadius: 5,
                  border: `2px solid ${liftColor}`,
                  boxSizing: 'border-box',
                  background: THEME.bg,
                  color: THEME.text
                }}
              />
              <span style={{
                position: 'absolute',
                right: 12,
                top: '50%',
                transform: 'translateY(-50%)',
                color: THEME.muted,
                fontSize: 14,
                pointerEvents: 'none'
              }}>
                {onboardingWeightUnit}
              </span>
            </div>
            <input
              type="number"
              inputMode="numeric" {...errorProps(lift + 'Reps')} aria-label={`${label} ${t.reps}`}
              min="1"
              max="12"
              step="1"
              value={liftInputs[lift]?.reps || ''}
              onChange={e => updateLiftInput(lift, 'reps', e.target.value)}
              style={personal ? undefined : {
                width: '100%',
                padding: '8px 7px',
                fontSize: 16,
                textAlign: 'center',
                borderRadius: 5,
                border: `2px solid ${liftColor}`,
                boxSizing: 'border-box',
                background: THEME.bg,
                color: THEME.text,
              }}
            />
          </div>
          );
        })}
          </div>
        </div>;

  const routeChoices = step === 2 && (
    <div role="group" aria-label={t.onboardingGoalLabel} style={{ display: 'grid', gap: 8 }}>
      <div className="route-options">
        {[
          [SMART_TRAINING_FOCUSES.STANDARD, t.onboardingGeneralStrength],
          [SMART_TRAINING_FOCUSES.PRACTICAL, t.trainingFocusPractical],
        ].map(([focus, label]) => {
          const { route, priority } = splitFocus(selectedTrainingFocus);
          return <button type="button" key={focus} data-kelani-button-size="contextual"
            aria-pressed={!progressive && route === focus}
            onClick={() => {
              const nextPriority = startingProfile.athleteLevel === 'superhuman' ? 'none' : progressive ? progression : priority;
              setProgression('off');
              setSelectedTrainingFocus(combineFocus(focus, nextPriority));
            }}>{label}</button>;
        })}
        <button type="button" style={{ gridColumn: '1 / -1' }} data-kelani-button-size="contextual"
          aria-pressed={progressive} onClick={() => {
            if (!progressive) setProgression(splitFocus(selectedTrainingFocus).priority);
          }}>{t.progressiveSbd}</button>
      </div>
      <small>{trainingRouteDescription(t, progressive, splitFocus(selectedTrainingFocus).route === 'practical')}</small>
      <TrainingApproachChoice progressive={progressive} value={onboardingTrainingApproach} onChange={setOnboardingTrainingApproach} t={t} />
      <LiftPriorityChoice weeklyTrainingDays={weeklyTrainingDays} trainingApproach={onboardingTrainingApproach} athleteLevel={startingProfile.athleteLevel} trainingFocus={selectedTrainingFocus}
        progression={progression} onProgression={setProgression}
        sessions={progressive ? progressiveSessions(startingProfile.athleteLevel, progression) : []}
        onChange={setSelectedTrainingFocus} t={t} />
    </div>
  );

  function submitWelcome(event) {
    event.preventDefault();
    if (starting) return;
    if (step === 0) {
      if (name.trim()) setStep(1);
      return;
    }
    if (step !== 3) return handleNext();
    setStarting(true);
    // Let the browser paint the busy state before synchronous plan generation.
    startFrame.current = requestAnimationFrame(() => {
      startFrame.current = requestAnimationFrame(() => {
        try {
          handleStart();
        } catch (error) {
          console.error('Unable to start training', error);
          setShowError(true);
        } finally {
          setStarting(false);
        }
      });
    });
  }

  if (personal) return (
    <main key={step} className={`welcome-auth welcome-name${step ? ' welcome-strength' : ''}${step === 2 ? ' welcome-route' : step === 3 ? ' welcome-plan' : ''}`}>
      <header>
        <button type="button" className="auth-link" data-kelani-button-size="contextual"
          disabled={starting} onClick={step ? () => { setShowError(false); setStep(step - 1); } : onWelcome} aria-label={t.onboardingBack}>‹</button>
        <img src="/kelani-wordmark.png" alt={t.appName} />
      </header>
      <form key={step} noValidate onSubmit={submitWelcome}>
        <div className="name-progress"><strong>{progress}</strong><span>{step === 3 ? t.planSummaryStep : step === 2 ? t.onboardingStepGoal : step ? t.onboardingStepStrength : t.nicknameStep}</span></div>
        <div aria-hidden="true" className="name-track"><span /><span /><span /><span /></div>
        {step === 3 && startingProfile ? <>
          <h1>{t.planSummaryTitle}</h1>
          <section className="plan-summary" aria-label={t.onboardingGoalLabel}>
            <strong>{progressive ? t.progressiveSbd : splitFocus(selectedTrainingFocus).route === 'practical'
              ? t.trainingFocusPractical : t.trainingFocusBalanced}</strong>
            <dl>
              <div><dt>{t.priorityTitle}</dt><dd>{progressive && summaryPriority === 'none'
                ? t.progressiveDefault : priorityLabels(t)[summaryPriority]}</dd></div>
              {!progressive && <div><dt>{t.trainingApproach}</dt><dd>{onboardingTrainingApproach === 'powerbuilding'
                ? t.powerbuildingApproach : t.powerliftingApproach}</dd></div>}
              <div><dt>{t.onboardingCalculatedLevel}</dt><dd>{t[`athleteLevel${startingProfile.athleteLevel[0].toUpperCase()}${startingProfile.athleteLevel.slice(1)}`]}</dd></div>
              <div><dt>{eightDayPlan ? t.trainingDaysEight : t.onboardingPlannedDays}</dt><dd>
                {Math.min(weeklyTrainingDays ?? startingProfile.trainingDays, startingProfile.trainingDays)}
              </dd></div>
              <div><dt>{t.meetDay}</dt><dd>{onboardingMeetDayEnabled ? t.planIncluded : t.planExcluded}</dd></div>
            </dl>
          </section>
          <h2>{t.planBenefits}</h2>
          <ul className="plan-benefits">
            {[t.planLoads, t.planProgress, t.planOffline].map(text =>
              <li key={text}><span aria-hidden="true">✓</span>{text}</li>)}
          </ul>
          {onboardingError && <p role="alert">{onboardingError}</p>}
          <div className="auth-footer">
            <button type="submit" className="welcome-start" disabled={starting} aria-busy={starting}>
              {starting ? <span role="status">{t.programPlanningLoading}</span> : t.planStart}
            </button>
          </div>
        </> : step === 2 && startingProfile ? <>
          <div className="route-heading">
            <h1>{t.onboardingGoalTitle}</h1>
            <HelpSheet t={t} title={t.onboardingGoalTitle} icon={<TapInfoIcon size={20} />}>
              <h3>{t.onboardingGeneralStrength}</h3><p>{t.trainingFocusBalancedExplanation}</p>
              <h3>{t.trainingFocusPractical}</h3><p>{t.trainingFocusPracticalExplanation}</p>
              <h3>{t.progressiveSbd}</h3><p>{t.progressiveHelp}</p>
            </HelpSheet>
          </div>
          <div className="route-level">
            <span>{t.onboardingCalculatedLevel}</span>
            <strong>{t[`athleteLevel${startingProfile.athleteLevel[0].toUpperCase()}${startingProfile.athleteLevel.slice(1)}`]}</strong>
          </div>
          <div className="route-fields" tabIndex={0}>
            {routeChoices}
            <WeeklyTrainingDays eightDays={progressive && startingProfile.athleteLevel === 'superhuman'} max={startingProfile.trainingDays} value={weeklyTrainingDays}
              onChange={setWeeklyTrainingDays} t={t} />
            <div className="route-heading">
              <label className="auth-remember">
                <input type="checkbox" checked={onboardingMeetDayEnabled}
                  onChange={event => setOnboardingMeetDayEnabled(event.target.checked)} />
                {t.includeMeetDay}
              </label>
              <HelpSheet t={t} title={t.includeMeetDay} icon={<TapInfoIcon size={18} />}>
                <p>{t.meetDayOffHelp}</p><p>{t.meetDayOnHelp}</p>
              </HelpSheet>
            </div>
          </div>
          <div className="auth-footer"><button type="submit" className="welcome-start">{t.onboardingNext}</button></div>
        </> : step === 1 ? <>
          <h1>{t.strengthQuestion}</h1>
          <p>{t.strengthInstructions}</p>
          <HelpSheet t={t} title={t.strengthHelpTitle}>
            <h3>{t.strengthHelpMax}</h3>
            <p>{t.strengthHelpSingle}</p>
            <h3>{t.strengthHelpSet}</h3>
            <p>{t.strengthHelpExample.replace('{unit}', onboardingWeightUnit)}</p>
            <h3>{t.strengthHelpNew}</h3>
            <p>{t.strengthHelpZero}</p>
          </HelpSheet>
          <div className="strength-fields">{strengthFields}</div>
          {onboardingError && <p id="starting-weight-error" role="alert">{onboardingError}</p>}
          <div className="auth-footer"><button type="submit" className="welcome-start">{t.onboardingNext}</button></div>
        </> : <>
        <h1>{t.nicknameTitle}</h1>
        <p id="name-hint">{t.nicknameHint}</p>
        <label>{t.nicknameLabel}
          <input type="text" autoComplete="nickname" maxLength={24} dir="auto" aria-describedby="name-hint"
            value={name} onChange={event => { setName(event.target.value); setNameError(false); }} />
        </label>
        {nameError && <p role="alert">{t.nicknameError}</p>}
        <div className="auth-footer name-actions">
          <button type="button" onClick={() => { setName(''); setNameError(false); setStep(1); }}>{t.actionSkip}</button>
          <button type="submit" disabled={!name.trim()} className="welcome-start">{t.onboardingNext}</button>
        </div>
        </>}
      </form>
    </main>
  );

  return (
    <div style={{
      minHeight: '100dvh',
      height: '100dvh',
      background: '#000000',
      color: THEME.text,
      overflowX: 'hidden',
      overflowY: 'auto',
      overscrollBehaviorY: 'none',
    }}>
      <div
        data-testid="onboarding-content"
        style={{
        display: 'grid',
        height: '100dvh',
        gridTemplateRows: 'auto auto minmax(0, 1fr) auto',
        alignContent: 'stretch',
        maxWidth: 500,
        margin: '0 auto',
        padding: 'max(6px, env(safe-area-inset-top)) 20px max(24px, env(safe-area-inset-bottom))',
        boxSizing: 'border-box',
        fontFamily: 'sans-serif',
        background: '#000000',
        color: THEME.text,
        overflowX: 'hidden',
        rowGap: step === 1 ? 0 : 'clamp(8px, 1.2dvh, 12px)',
      }}>
      <div style={{ textAlign: 'center', marginBottom: step === 1 ? 'clamp(8px, 1.2dvh, 12px)' : 0 }}>
        <img
          src="/icons/icon-512.webp"
          alt={t.appName}
          style={{
            width: 'clamp(40px, 6.5dvh, 64px)',
            height: 'auto',
            display: 'block',
            margin: '0 auto 4px',
            borderRadius: 24,
          }}
        />
        <div style={{
          color: THEME.muted,
          fontSize: 11,
          fontWeight: 800,
          lineHeight: 1
        }}>
          {`v${visibleVersion}`}
        </div>
      </div>

      <div className="onboarding-step-heading" style={{ width: '100%', maxWidth: 400, margin: '0 auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 7 }}>
          <strong style={{ color: THEME.primary, fontSize: 13 }}>
            {progress}
          </strong>
          <span style={{ color: THEME.muted, fontSize: 13, fontWeight: 700 }}>
            {step === 1 ? t.onboardingStepStrength : step === 2 ? t.onboardingStepGoal : t.onboardingStepGuide}
          </span>
        </div>
        <div aria-hidden="true" style={{ display: 'grid', gridTemplateColumns: `repeat(${totalSteps}, 1fr)`, gap: 6 }}>
          {Array.from({ length: totalSteps }, (_, i) => i + 1).map(part => <span key={part} style={{ height: 4, borderRadius: 4, background: part <= currentStep ? THEME.primary : THEME.card }} />)}
        </div>
        <h2 style={{
          margin: 'clamp(8px, 1.2dvh, 12px) 0 0',
          color: THEME.text,
          fontSize: 'clamp(21px, 5.5vw, 27px)',
          fontWeight: 700,
          lineHeight: 1.2,
          textAlign: 'start',
        }}>
          {step === 1 ? t.onboardingHeroTitle : step === 2 ? t.onboardingGoalTitle : t.onboardingGuideTitle}
        </h2>
      </div>

      <div data-testid="onboarding-step-content" style={{
        display: 'grid',
        minHeight: 0,
        overflowY: 'auto',
        overflowX: 'hidden',
        alignContent: 'stretch',
        paddingBlock: step === 1 ? 'clamp(12px, 2.5dvh, 24px)' : 'clamp(6px, 1.2dvh, 12px)',
        gridTemplateRows: step === 1
          ? `auto ${onboardingError ? 'auto ' : ''}minmax(max-content, 0.6fr) minmax(max-content, 0.6fr) minmax(max-content, 3fr)`
          : 'minmax(min-content, 1fr)',
        rowGap: step === 1 ? 'clamp(10px, 2dvh, 20px)' : 'clamp(5px, 0.8dvh, 8px)',
      }}>

        {step === 1 && <div style={{ display: 'contents' }}>
            <p style={{
              margin: '0 auto',
              maxWidth: 'none',
              color: THEME.text,
              fontSize: 16,
              fontWeight: 500,
              lineHeight: 1.45,
              textAlign: 'center',
            }}>
              {t.onboardingHeroText}
            </p>
          </div>}

        {onboardingError && (
          <div id="starting-weight-error" role="alert" style={{
            margin: 0,
            padding: '10px 12px',
            borderRadius: 8,
            border: `2px solid ${THEME.red}`,
            background: 'rgba(231, 76, 60, 0.12)',
            color: THEME.text,
            fontSize: 14,
            fontWeight: 800,
            lineHeight: 1.35,
            textAlign: 'center'
          }}>
            {onboardingError}
          </div>
        )}

        {strengthFields}

        {step === 2 && startingProfile && <section style={{ width: '100%', maxWidth: 400, margin: '0 auto', display: 'grid', alignContent: 'space-evenly', rowGap: 6 }}>
          {routeChoices}
          <MeetDayOption enabled={onboardingMeetDayEnabled} onChange={setOnboardingMeetDayEnabled} t={t} />
          <dl className="onboarding-route-summary">
            <div>
              <dt>{t.onboardingCalculatedLevel}</dt>
              <dd>
                {t[`athleteLevel${startingProfile.athleteLevel[0].toUpperCase()}${startingProfile.athleteLevel.slice(1)}`]}
              </dd>
            </div>
          </dl>
          <WeeklyTrainingDays eightDays={progressive && startingProfile.athleteLevel === 'superhuman'} max={startingProfile.trainingDays} value={weeklyTrainingDays}
            onChange={setWeeklyTrainingDays} t={t} />
        </section>}

        {step === 3 && <section className="onboarding-guide">
          <ol>
            {[
              [t.onboardingGuidePlanTitle, t.onboardingGuidePlanText],
              [t.onboardingGuideLogTitle, t.onboardingGuideLogText],
              [t.onboardingGuideFeedbackTitle, t.onboardingGuideFeedbackText],
              [t.onboardingGuideProgressTitle, t.onboardingGuideProgressText],
              [t.onboardingGuideSettingsTitle, t.onboardingGuideSettingsText],
            ].map(([title, description]) => <li key={title}>
              <strong>{title}</strong>
              <span>{description}</span>
            </li>)}
          </ol>
        </section>}

      </div>

        <div style={{
          display: 'flex',
          flexWrap: syncEntry || personal ? 'wrap' : undefined,
          justifyContent: 'center',
          gap: 8,
          margin: 0,
        }}>
          {step === 1 && syncEntry}
          {step === 1
            ? <DataSection t={t} importOnly={true} triggerOnly={true} />
            : <button type="button" onClick={() => setStep(current => Math.max(current - 1, 1))} style={{ width: 'var(--kelani-button-width)', minHeight: 'var(--kelani-button-height)', fontWeight: 700 }}>{t.onboardingBack}</button>}
          <button
            type="button"
            onClick={step === 3 ? handleStart : handleNext}
            style={{
              ...actionButtonColors('primary'),
              width: 'var(--kelani-button-width)',
              minHeight: 'var(--kelani-button-height)',
              padding: '9px 16px',
              fontSize: 16,
              borderRadius: 'var(--kelani-button-radius)',
              cursor: 'pointer',
              fontWeight: 700
            }}
          >
            {step === 3 ? t.onboardingStartSetup : t.onboardingNext}
          </button>
        </div>
      </div>
    </div>
  );
}

function PlateIcon({ size = 14 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      style={{ flex: `0 0 ${size}px` }}
    >
      <circle cx="12" cy="12" r="9.5" stroke="currentColor" strokeWidth="2.25" />
      <circle cx="12" cy="12" r="3" fill="currentColor" />
    </svg>
  );
}

function NavIcon({ type }) {
  const common = {
    width: BOTTOM_NAV_ICON_SIZE,
    height: BOTTOM_NAV_ICON_SIZE,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.9,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': true,
  };

  if (type === 'dashboard') {
    return (
      <svg {...common}>
        <path d="M5 15a7 7 0 0 1 14 0" />
        <path d="M12 15l4-5" />
        <path d="M5 19h14" />
      </svg>
    );
  }

  if (type === 'program') {
    return (
      <svg {...common}>
        <line x1="8" y1="6" x2="20" y2="6" />
        <line x1="8" y1="12" x2="20" y2="12" />
        <line x1="8" y1="18" x2="20" y2="18" />
        <circle cx="4" cy="6" r="1" />
        <circle cx="4" cy="12" r="1" />
        <circle cx="4" cy="18" r="1" />
      </svg>
    );
  }

  if (type === 'workout') {
    return (
      <svg {...common}>
        <line x1="4" y1="12" x2="20" y2="12" />
        <line x1="3" y1="8" x2="3" y2="16" />
        <line x1="6" y1="7" x2="6" y2="17" />
        <line x1="18" y1="7" x2="18" y2="17" />
        <line x1="21" y1="8" x2="21" y2="16" />
      </svg>
    );
  }

  if (type === 'stats') {
    return (
      <svg {...common}>
        <polyline points="4 17 9 12 13 15 20 7" />
        <line x1="4" y1="20" x2="20" y2="20" />
        <line x1="4" y1="4" x2="4" y2="20" />
      </svg>
    );
  }

  return (
    <svg {...common}>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .34 1.88l.06.06-2.86 2.86-.06-.06A1.7 1.7 0 0 0 15 19.4a1.7 1.7 0 0 0-1 .6 1.7 1.7 0 0 0-.4 1.1V21H9.55v-.1A1.7 1.7 0 0 0 8.5 19.4a1.7 1.7 0 0 0-1.88.34l-.06.06-2.86-2.86.06-.06A1.7 1.7 0 0 0 4.1 15a1.7 1.7 0 0 0-.6-1 1.7 1.7 0 0 0-1.1-.4H2.3V9.55h.1A1.7 1.7 0 0 0 4.1 8.5a1.7 1.7 0 0 0-.34-1.88l-.06-.06L6.56 3.7l.06.06A1.7 1.7 0 0 0 8.5 4.1a1.7 1.7 0 0 0 1-.6 1.7 1.7 0 0 0 .4-1.1v-.1h4.05v.1a1.7 1.7 0 0 0 1.05 1.7 1.7 1.7 0 0 0 1.88-.34l.06-.06 2.86 2.86-.06.06A1.7 1.7 0 0 0 19.4 8.5a1.7 1.7 0 0 0 .6 1 1.7 1.7 0 0 0 1.1.4h.1v4.05h-.1A1.7 1.7 0 0 0 19.4 15Z" />
    </svg>
  );
}

export function bottomNavStyle() {
  return {
    position: 'fixed',
    bottom: 0,
    left: 0,
    right: 0,
    height: BOTTOM_NAV_SPACE,
    display: 'flex',
    zIndex: 100,
    background: THEME.bg,
    paddingTop: BOTTOM_NAV_DIVIDER_OFFSET,
    boxSizing: 'border-box',
  };
}

export function bottomNavDividerStyle() {
  return {
    position: 'absolute',
    top: BOTTOM_NAV_DIVIDER_OFFSET,
    left: 0,
    right: 0,
    height: 0,
    borderTop: SUBTLE_DIVIDER,
    pointerEvents: 'none',
  };
}

export function bottomNavButtonStyle(active = false) {
  return {
    flex: 1,
    height: '100%',
    minWidth: 0,
    padding: '4px 2px',
    background: 'none',
    border: 'none',
    color: active ? THEME.primary : '#ffffff',
    cursor: 'pointer',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1,
  };
}

export function bottomNavLabelStyle(active = false) {
  return {
    display: 'block',
    maxWidth: '100%',
    minHeight: 14,
    paddingBottom: 2,
    whiteSpace: 'normal',
    overflowWrap: 'break-word',
    fontSize: 10,
    fontWeight: active ? 800 : 600,
    lineHeight: 1.2,
    color: 'inherit',
  };
}

export function BottomNav({ screen, onChange, t }) {
  const items = [
    { key: 'dashboard', label: t.dashboard, icon: 'dashboard' },
    { key: 'all', label: t.program, icon: 'program' },
    { key: 'current', label: t.workout, icon: 'workout' },
    { key: 'stats', label: t.stats, icon: 'stats' },
    { key: 'settings', label: t.settings, icon: 'settings' },
  ];

  return (
    <div style={bottomNavStyle()}>
      <div data-testid="bottom-nav-divider" style={bottomNavDividerStyle()} />
      {items.map(item => (
        <button
          key={item.key}
          aria-label={item.label}
          className="kelani-nav-action"
          aria-current={screen === item.key ? 'page' : undefined}
          data-kelani-button-size="contextual"
          title={item.label}
          onClick={() => {
            onChange(item.key);
            window.scrollTo({ top: 0, behavior: 'auto' });
          }}
          style={bottomNavButtonStyle(screen === item.key)}
        >
          <NavIcon type={item.icon} />
          <span style={bottomNavLabelStyle(screen === item.key)}>{item.label}</span>
        </button>
      ))}
    </div>
  );
}


export function PlanReadyTransition({ t, setVisible }) {
  const overlay = useRef(null);
  useEffect(() => {
    const node = overlay.current;
    const finish = event => {
      if (event.target === node) setVisible(false);
    };
    node.addEventListener('animationend', finish);
    const timeout = window.setTimeout(() => setVisible(false), 1600);
    return () => {
      node.removeEventListener('animationend', finish);
      window.clearTimeout(timeout);
    };
  }, [setVisible]);

  return createPortal(
    <div ref={overlay} className="plan-ready" role="status">
      <div className="plan-ready-content">
        <div className="kelani-launch-art">
          <img className="kelani-launch-mark" src="/kelani-wordmark.png" alt="" />
        </div>
        <strong>{t.planReady}</strong>
      </div>
    </div>, document.body);
}

export default function App({ syncService = null } = {}) {
  const [firstTips, setFirstTips] = useState(() => localStorage.getItem(FIRST_TIPS_KEY) === 'active');
  function changeFirstTips(enabled) {
    setFirstTips(enabled);
    try {
      if (enabled) localStorage.setItem(FIRST_TIPS_KEY, 'active');
      else localStorage.removeItem(FIRST_TIPS_KEY);
    } catch (error) {
      console.warn('Could not persist workout tips preference', error);
    }
  }
  const [nickname, setNickname] = useState(() => localStorage.getItem(NICKNAME_KEY) || '');
  const [showPlanReady, setShowPlanReady] = useState(false);
  const [showWelcome, setShowWelcome] = useState(true);
  const [syncPreference, setSyncPreference] = useState(() => readProfileSyncPreference(localStorage));
  const [syncSession, setSyncSession] = useState(null);
  const [syncNotice, setSyncNotice] = useState(null);
  const syncConfirmation = useRef(null);
  const [syncReviewRequest, setSyncReviewRequest] = useState(null);
  const [syncSettingsHost, setSyncSettingsHost] = useState(null);
  const credentialStore = Capacitor.getPlatform() === 'android' && Capacitor.isPluginAvailable('ProfileSyncCredential')
    ? ProfileSyncCredential : globalThis.kelaniDesktop
      ? globalThis.kelaniDesktop.profileSyncCredential
      : Capacitor.getPlatform() === 'web' ? browserCredentialStore : null;
  const [profileLoadRevision, setProfileLoadRevision] = useState(0);
  const [showLaunchSplash, setShowLaunchSplash] = useState(true);

  useEffect(() => {
    if (!showLaunchSplash) return;
    const timeoutId = window.setTimeout(() => setShowLaunchSplash(false), 2100);
    return () => window.clearTimeout(timeoutId);
  }, [showLaunchSplash]);

  const [language, setLanguage] = useState(() => {
    const savedLanguage = localStorage.getItem('language');
    const supportedLanguages = ['ca', 'en', 'nl'];

    if (supportedLanguages.includes(savedLanguage)) {
      return savedLanguage;
    }

    const systemLanguage = (navigator.language || navigator.userLanguage || '').toLowerCase();

    if (systemLanguage.startsWith('ca')) return 'ca';
    if (systemLanguage.startsWith('nl')) return 'nl';
    if (systemLanguage.startsWith('en')) return 'en';

    return 'en';
  });

  const [timer, setTimer] = useState(() => readPersistedRestTimerState());
  const restTimerNotificationQueueRef = useRef(null);
  if (!restTimerNotificationQueueRef.current) {
    restTimerNotificationQueueRef.current = createRestTimerNotificationQueue();
  }
  const restTimerAlertedIdRef = useRef(null);

  useEffect(() => {
    if (!timer || timer.pausedMs != null) return undefined;

    let deadlineTimeout = null;

    const clearDeadlineTimeout = () => {
      if (deadlineTimeout !== null) {
        clearTimeout(deadlineTimeout);
        deadlineTimeout = null;
      }
    };

    const checkDeadline = () => {
      clearDeadlineTimeout();

      const remainingMs = Number(timer.endTime) - Date.now();
      if (remainingMs > 0) {
        deadlineTimeout = setTimeout(checkDeadline, remainingMs);
        return;
      }

      if (Capacitor.isNativePlatform() || isDesktopRuntime()) {
        restTimerAlertedIdRef.current = timer.id;
        clearPersistedRestTimerState();
        return;
      }

      if (!shouldTriggerRestTimerWebAlert({
        timer,
        alertedTimerId: restTimerAlertedIdRef.current,
      })) {
        return;
      }

      if (playRestTimerWebAlert()) {
        restTimerAlertedIdRef.current = timer.id;
        clearPersistedRestTimerState();
      }
    };

    checkDeadline();
    document.addEventListener('visibilitychange', checkDeadline);

    return () => {
      clearDeadlineTimeout();
      document.removeEventListener('visibilitychange', checkDeadline);
    };
  }, [timer]);

  const [restDurations, setRestDurations] = useState({});
  const [restTimeSeconds, setRestTimeSeconds] = useState(DEFAULT_REST_TIME_SECONDS);
  const [programProfile, setProgramProfile] = useState(() =>
    normalizeProgramProfile(localStorage.getItem('programProfile'))
  );
  const [trainingModel, setTrainingModel] = useState(() =>
    normalizeTrainingModel(localStorage.getItem('trainingModel'))
  );
  const [accessoryMode, setAccessoryMode] = useState('off');
  const [preparationMode, setPreparationMode] = useState('basicFirst');
  const [workoutSetup, setWorkoutSetup] = useState(() => createWorkoutSetup());
  const [trainingFocus, setTrainingFocus] = useState(SMART_TRAINING_FOCUSES.STANDARD);
  const [cooldownMode, setCooldownMode] = useState(() =>
    normalizeCooldownMode(localStorage.getItem('cooldownMode'))
  );
  const [squatVariant, setSquatVariant] = useState(() =>
    normalizeSquatVariant(localStorage.getItem('squatVariant'))
  );
  const [benchPressVariant, setBenchPressVariant] = useState(() =>
    normalizeBenchPressVariant(localStorage.getItem('benchPressVariant'))
  );
  const [deadliftVariant, setDeadliftVariant] = useState(() =>
    normalizeDeadliftVariant(localStorage.getItem('deadliftVariant'))
  );
  const [weightUnit, setWeightUnit] = useState(() => normalizeWeightUnit(localStorage.getItem('weightUnit')));
  const [savedLiftReductions, setSavedLiftReductions] = useState(() => normalizeLiftReductions());
  const [weightLimits, setWeightLimits] = useState(() => ({ ...EMPTY_WEIGHT_LIMITS }));
  const [weightRounding, setWeightRounding] = useState(() => ({ ...DEFAULT_WEIGHT_ROUNDING }));
  const [hasLoadedData, setHasLoadedData] = useState(false);
  const [hasExistingProfile, setHasExistingProfile] = useState(false);
  const [showWhatsNewAfterUpdates, setShowWhatsNewAfterUpdates] = useState(true);
  const [showWhatsNew, setShowWhatsNew] = useState(false);
  const [checkForUpdatesAutomatically, setCheckForUpdatesAutomatically] = useState(false);
  const [calendarIntegration, setCalendarIntegration] = useState(createCalendarIntegrationSettings);
  const [showCalendarSettings, setShowCalendarSettings] = useState(false);
  const [showCalendarPicker, setShowCalendarPicker] = useState(false);
  const [calendarSyncStatus, setCalendarSyncStatus] = useState('idle');
  const [calendarSyncing, setCalendarSyncing] = useState(false);
  const calendarIntegrationRef = useRef(calendarIntegration);
  calendarIntegrationRef.current = calendarIntegration;
  const calendarSyncInFlightRef = useRef(null);
  const calendarSyncPendingRef = useRef(null);
  const calendarModalSessionRef = useRef(null);
  const calendarFeedbackSessionRef = useRef(null);
  const openCalendarSettings = useCallback(() => {
    calendarModalSessionRef.current = {};
    setCalendarSyncStatus('idle');
    setShowCalendarSettings(true);
  }, []);
  const closeCalendarSettings = useCallback(() => {
    calendarModalSessionRef.current = null;
    calendarFeedbackSessionRef.current = null;
    setCalendarSyncStatus('idle');
    setShowCalendarPicker(false);
    setShowCalendarSettings(false);
  }, []);
  const [showAboutUpdates, setShowAboutUpdates] = useState(false);
  const [sharePreview, setSharePreview] = useState(null);
  const shareCard = sharePreview?.card;
  function setShareCard(card, nested = false) {
    setSharePreview(card ? { card, nested } : null);
  }
  const [showProjectVerification, setShowProjectVerification] = useState(false);
  const [showUpdateAvailable, setShowUpdateAvailable] = useState(false);
  const [latestAvailableVersion, setLatestAvailableVersion] = useState(null);
  const [updateCheckStatus, setUpdateCheckStatus] = useState('idle');
  const [updateChannel, setUpdateChannel] = useState(initialUpdateChannel);
  const updateChannelRef = useRef(updateChannel);
  updateChannelRef.current = updateChannel;
  useEffect(() => {
    let active = true;
    resolveUpdateChannel().then(channel => {
      if (active) setUpdateChannel(channel);
    }).catch(error => {
      console.warn('Could not determine update channel', error);
      if (active) setUpdateChannel('unknown');
    });
    return () => { active = false; };
  }, []);

  function startTimer(seconds, placement = null) {
    const effectiveSeconds = getRecommendedRestTimeSeconds({
      workouts,
      placement,
      fallbackSeconds: seconds,
      durations: restDurations,
    });
    const endTime = Date.now() + effectiveSeconds * 1000;
    applyRestTimer({ id: Date.now(), seconds: effectiveSeconds, endTime, placement });
  }

  function changeRestTime(delta) {
    const nextTimer = adjustRestTimer(timer, delta);
    if (nextTimer !== timer) applyRestTimer(nextTimer);
  }

  function applyRestTimer(nextTimer) {
    const currentTranslations = translations[language] || translations.en || {};
    const doneTitle = currentTranslations.restTimerDone;
    const doneMessage = currentTranslations.restTimerDoneMessage;

    persistRestTimerState(nextTimer);
    setTimer(nextTimer);
    if (nextTimer.pausedMs != null) {
      restTimerNotificationQueueRef.current(cancelRestTimerNotification);
      return;
    }

    restTimerNotificationQueueRef.current(async () => {
      const scheduled = await scheduleRestTimerNotification(
        nextTimer.endTime,
        doneTitle,
        doneMessage
      );

      if (!scheduled) return false;
      return ensurePendingRestTimerNotification(nextTimer, doneTitle, doneMessage);
    });
  }

  function stopTimer() {
    clearPersistedRestTimerState();
    restTimerNotificationQueueRef.current(cancelRestTimerNotification);
    setTimer(null);
  }

  useEffect(() => {
    document.documentElement.lang = language;
    localStorage.setItem('language', language);
  }, [language]);

  useEffect(() => {
    localStorage.setItem('weightUnit', normalizeWeightUnit(weightUnit));
  }, [weightUnit]);

  useEffect(() => {
    if (!hasLoadedData) return;
    localStorage.setItem('programProfile', normalizeProgramProfile(programProfile));
  }, [hasLoadedData, programProfile]);

  useEffect(() => {
    if (!hasLoadedData) return;
    localStorage.setItem('trainingModel', normalizeTrainingModel(trainingModel));
  }, [hasLoadedData, trainingModel]);

  useEffect(() => {
    if (!hasLoadedData) return;
    localStorage.setItem('cooldownMode', normalizeCooldownMode(cooldownMode));
  }, [hasLoadedData, cooldownMode]);

  useEffect(() => {
    if (!hasLoadedData) return;
    localStorage.setItem('squatVariant', normalizeSquatVariant(squatVariant));
  }, [hasLoadedData, squatVariant]);

  useEffect(() => {
    if (!hasLoadedData) return;
    localStorage.setItem('benchPressVariant', normalizeBenchPressVariant(benchPressVariant));
  }, [hasLoadedData, benchPressVariant]);

  useEffect(() => {
    if (!hasLoadedData) return;
    localStorage.setItem('deadliftVariant', normalizeDeadliftVariant(deadliftVariant));
  }, [hasLoadedData, deadliftVariant]);

  const t = translations[language];
  const greet = template => nickname && template.replace('{name}', () => nickname);
  const dashboardGreeting = nickname && <div style={{ color: THEME.primary, fontWeight: 700, textAlign: 'center',
    fontSize: 17, marginBottom: 6, overflowWrap: 'anywhere' }}>{greet(t.nicknameGreeting)}</div>;
  const [screen, setScreen] = useState(null);
  const queuePlayReview = usePlayReview(screen, updateChannel);
  const [programPreview, setProgramPreview] = useState(null);
  useEffect(() => { if (screen !== 'current') setProgramPreview(null); }, [screen]);
  const appViewportRef = useRef(null);
  const [workoutNeedsNavClearance, setWorkoutNeedsNavClearance] = useState(false);
  const [rawWorkouts, setRawWorkouts] = useState([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [restartCount, setRestartCount] = useState(0);
  const [currentWorkoutIndex, setCurrentWorkoutIndex] = useState(0);
  const [history, setHistory] = useState([]);
  const [prs, setPrs] = useState({});
  const [oneRMs, setOneRMs] = useState({});
  const [smartIdealRouteStartCycle, setSmartIdealRouteStartCycle] = useState(1);
  const [accessoryPRs, setAccessoryPRs] = useState({});
  const [showNewCycle, setShowNewCycle] = useState(false);
  const [showMeetPlanModal, setShowMeetPlanModal] = useState(false);
  const [statsTab, setStatsTab] = useState('lifts');
  const [completedWorkout, setCompletedWorkout] = useState(null);
  const [completedWorkoutIndex, setCompletedWorkoutIndex] = useState(null);
  const [completedSummary, setCompletedSummary] = useState(null);
  const [activeMilestoneCelebration, setActiveMilestoneCelebration] = useState(null);
  const { shareResult, sharing: sharingResult, failed: resultShareFailed, download: resultDownload } =
    useResultShare(screen, completedWorkout, activeMilestoneCelebration);
  const [showWorkoutEffortPrompt, setShowWorkoutEffortPrompt] = useState(false);
  const [currentCycle, setCurrentCycle] = useState(1);
  const [scheduleToday, setScheduleToday] = useState(() => localDateKey());
  const [bodyWeights, setBodyWeights] = useState([]);
  const completedWorkoutCount = useMemo(() => getCompletedWorkoutCount(history, currentCycle), [history, currentCycle]);
  const currentIndex = Math.max(completedWorkoutCount, currentWorkoutIndex);
  const constrainWorkouts = useMemo(() => createWorkoutWeightLimiter(weightLimits, bodyWeights, weightRounding),
    [weightLimits, bodyWeights, weightRounding]);
  const activePlan = useCallback(raw => {
    const plan = constrainWorkouts(raw);
    const active = plan[currentIndex];
    if (!isSmartTrainingModel(trainingModel) || active?.type !== 'training' || active.completed ||
        active.smartReturnTraining || !active.lifts?.some(block => savedLiftReductions[block.lift]) ||
        workoutHasUserProgress(active)) return plan;
    const updated = plan.slice();
    updated[currentIndex] = buildReducedWorkout(active, savedLiftReductions, true);
    return updated;
  }, [constrainWorkouts, currentIndex, trainingModel, savedLiftReductions]);
  const workouts = useMemo(() => activePlan(rawWorkouts), [rawWorkouts, activePlan]);
  const setWorkouts = useCallback(update => setRawWorkouts(previous => {
    const current = activePlan(previous);
    return constrainWorkouts(typeof update === 'function' ? update(current) : update);
  }), [constrainWorkouts, activePlan]);
  const [recordedStrengthRatioMaxes, setRecordedStrengthRatioMaxes] = useState(
    () => initializeAthleteLevelPolicy()
  );
  const calculatedStrengthRatioMaxes = useMemo(
    () => calculateStrengthRatioMaxes({
      prs,
      oneRMs,
      history,
      bodyWeights,
    }),
    [prs, oneRMs, history, bodyWeights]
  );
  const strengthRatioMaxes = useMemo(
    () => mergeStrengthRatioMaxes(
      recordedStrengthRatioMaxes,
      calculatedStrengthRatioMaxes
    ),
    [recordedStrengthRatioMaxes, calculatedStrengthRatioMaxes]
  );
  const athleteLevel = useMemo(
    () => getAthleteLevel({
      prs,
      history,
      bodyWeights,
      strengthRatioMaxes,
    }),
    [prs, history, bodyWeights, strengthRatioMaxes]
  );
  const bestMaxesFromHistory = useMemo(
    () => calculateBestMaxesFromHistory(history),
    [history]
  );
  const achievedMaxesFromHistory = useMemo(
    () => calculateAchievedMaxesFromHistory(history),
    [history]
  );
  const dashboardRecentPrEvents = useMemo(
    () => buildDashboardRecentPrEvents(history, bodyWeights, { prs, oneRMs }),
    [history, bodyWeights, prs, oneRMs]
  );
  const currentCycleBestMaxes = useMemo(
    () => getCurrentCycleBestMaxes(history, currentCycle),
    [history, currentCycle]
  );
  const latestBodyDataEntry = useMemo(
    () => getLatestBodyDataValues(bodyWeights),
    [bodyWeights]
  );
  const latestBodyWeightEntry = useMemo(
    () => [...bodyWeights].reverse().find(entry => entry.bodyWeight),
    [bodyWeights]
  );
  const [meetPlannerAttempts, setMeetPlannerAttempts] = useState({});
  const [meetPrepChecklist, setMeetPrepChecklist] = useState({});
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [resetCredentialError, setResetCredentialError] = useState(false);
  const resetting = useRef(false);
  const [showStartCycleConfirm, setShowStartCycleConfirm] = useState(false);
  const [plateCalculator, setPlateCalculator] = useState(null);
  const automaticBackupKeyRef = useRef(null);
  const automaticBackupStartupAttemptedRef = useRef(false);
  const automaticUpdateCheckAttemptedRef = useRef(false);
  const pendingBodyDataBackupRef = useRef(null);
  const completedSmartGenerationRef = useRef(null);

  useEffect(() => {
    setRecordedStrengthRatioMaxes(previous => (
      mergeStrengthRatioMaxes(previous, calculatedStrengthRatioMaxes)
    ));
  }, [calculatedStrengthRatioMaxes]);

  useEffect(() => {
    if (!hasLoadedData) return;
    persistNavigationState(screen, selectedIndex);
  }, [hasLoadedData, screen, selectedIndex]);



  useEffect(() => {
    if (!hasLoadedData || (!Capacitor.isNativePlatform() && !isDesktopRuntime())) return undefined;

    const currentTranslations = translations[language] || translations.en || {};
    const doneTitle = currentTranslations.restTimerDone;
    const doneMessage = currentTranslations.restTimerDoneMessage;

    const reconcileNativeTimer = () => {
      const restoredTimer = readPersistedRestTimerState();

      if (!restoredTimer) {
        // Alarm persistence ends at the deadline, but the workout's ready
        // message must survive Android background/resume and desktop focus.
        // The next set or explicit dismissal clears the in-memory timer.
        return;
      }

      persistRestTimerState(restoredTimer);
      setTimer(previous => previous || restoredTimer);
      restTimerNotificationQueueRef.current(() =>
        ensurePendingRestTimerNotification(restoredTimer, doneTitle, doneMessage)
      );
    };

    reconcileNativeTimer();
    if (isDesktopRuntime()) {
      window.addEventListener('focus', reconcileNativeTimer);
      return () => window.removeEventListener('focus', reconcileNativeTimer);
    }

    let listener;
    let disposed = false;
    CapacitorApp.addListener('appStateChange', ({ isActive }) => {
      if (isActive) window.dispatchEvent(new Event('kelani-app-resumed'));
      if (!isActive) {
        if (timer) persistRestTimerState(timer);
      }

      reconcileNativeTimer();
    }).then(nextListener => {
      if (disposed) {
        nextListener.remove();
      } else {
        listener = nextListener;
      }
    });

    return () => {
      disposed = true;
      listener?.remove();
    };
  }, [hasLoadedData, language, timer]);

  useEffect(() => {
    if (screen !== 'current') {
      setWorkoutNeedsNavClearance(false);
      return undefined;
    }

    const viewport = appViewportRef.current;
    const workoutContent = viewport && getActiveScreenFlowRoot(viewport);
    if (!viewport || !workoutContent) return undefined;

    const measure = () => {
      const contentHeight = workoutContent.getBoundingClientRect().height;
      const availableAboveNav = viewport.clientHeight - BOTTOM_NAV_SPACE;
      setWorkoutNeedsNavClearance(contentHeight > availableAboveNav + 0.5);
    };

    measure();
    window.addEventListener('resize', measure);
    const observer = typeof ResizeObserver === 'function'
      ? new ResizeObserver(measure)
      : null;
    observer?.observe(workoutContent);

    return () => {
      window.removeEventListener('resize', measure);
      observer?.disconnect();
    };
  }, [screen, selectedIndex, workouts]);

  useLayoutEffect(() => {
    const viewport = appViewportRef.current;
    if (!viewport) return undefined;
    let frameId = null;
    let disposed = false;
    let lastSignature = '';
    const resizeObserver = typeof ResizeObserver === 'function'
      ? new ResizeObserver(() => scheduleMeasure()) : null;
    const compact = enabled => {
      viewport.style.setProperty('--kelani-content-row-gap', enabled ? '4px' : 'clamp(8px, 1.1dvh, 12px)');
      viewport.style.setProperty('--kelani-dashboard-card-gap', enabled ? '4px' : '10px');
      viewport.style.setProperty('--kelani-dashboard-card-padding', enabled ? '2px' : '5px');
      viewport.style.setProperty('--kelani-dashboard-text-gap', enabled ? '3px' : '6px');
      viewport.style.setProperty('--kelani-screen-padding', enabled ? COMPACT_SCREEN_PADDING : RESPONSIVE_SCREEN_PADDING);
      viewport.style.setProperty('--kelani-settings-row-padding', enabled ? '0px' : 'clamp(3px, 0.55dvh, 6px) 0');
      viewport.style.setProperty('--kelani-stats-card-gap', enabled ? '1px' : 'clamp(2px, 0.4dvh, 4px)');
    };
    const measure = () => {
      frameId = null;
      if (disposed) return;
      const regions = [...viewport.querySelectorAll('[data-testid="screen-scroll-content"]')]
        .filter(region => region.clientHeight > 0 && region.clientWidth > 0);
      if (!regions.length) return;
      // Ignore resize callbacks caused solely by distributing our own spare
      // height. Content changes, viewport changes and font loading reset this.
      const signature = () => [viewport.clientWidth, viewport.clientHeight,
        ...regions.map(region => [region.clientWidth, region.clientHeight, region.scrollHeight, region.scrollWidth,
          region.textContent, ...[...region.children].map(child => child.getBoundingClientRect().height)].join(':'))].join('|');
      if (signature() === lastSignature) return;
      const dashboard = viewport.querySelector('[data-dashboard-sections]');
      dashboard?.style.removeProperty('--dashboard-extra');
      fitScreenContent({
        candidates: screenFontCandidates(screen, { width: viewport.clientWidth, height: viewport.clientHeight }),
        apply: scale => viewport.style.setProperty('--kelani-content-font-scale', String(scale)),
        compact,
        fits: () => scrollRegionsFit(regions),
      });
      if (dashboard) {
        const sections = [...dashboard.children].filter(child => child.offsetHeight > 0);
        const minGap = parseFloat(getComputedStyle(dashboard).rowGap) || 0;
        const spare = sections.slice(1).reduce((sum, section, index) => sum + Math.max(0,
          section.getBoundingClientRect().top - sections[index].getBoundingClientRect().bottom - minGap), 0);
        // Fit spacing to the actual number of visible rows and wrapped labels.
        let low = 0;
        let high = Math.min(18, Math.floor(spare));
        while (low < high) {
          const candidate = Math.ceil((low + high) / 2);
          dashboard.style.setProperty('--dashboard-extra', candidate + 'px');
          if (scrollRegionsFit(regions)) low = candidate;
          else high = candidate - 1;
        }
        dashboard.style.setProperty('--dashboard-extra', low + 'px');
      }
      lastSignature = signature();
      resizeObserver?.disconnect();
      resizeObserver?.observe(viewport);
      regions.forEach(region => {
        resizeObserver?.observe(region);
        [...region.children].forEach(child => resizeObserver?.observe(child));
      });
    };
    function scheduleMeasure() {
      if (disposed || frameId !== null) return;
      frameId = window.requestAnimationFrame(measure);
    }
    const mutations = typeof MutationObserver === 'function'
      ? new MutationObserver(changes => {
        if (!shouldMeasureScreenMutations(changes)) return;
        lastSignature = '';
        scheduleMeasure();
      }) : null;
    mutations?.observe(viewport, { childList: true, subtree: true, characterData: true });
    const resize = () => { lastSignature = ''; scheduleMeasure(); };
    window.addEventListener('resize', resize);
    window.visualViewport?.addEventListener('resize', resize);
    document.fonts?.addEventListener?.('loadingdone', resize);
    resizeObserver?.observe(viewport);
    document.fonts?.ready?.then(() => { if (!disposed) resize(); });
    measure();
    return () => {
      disposed = true;
      if (frameId !== null) window.cancelAnimationFrame(frameId);
      resizeObserver?.disconnect();
      mutations?.disconnect();
      window.removeEventListener('resize', resize);
      window.visualViewport?.removeEventListener('resize', resize);
      document.fonts?.removeEventListener?.('loadingdone', resize);
      ['--kelani-content-font-scale', '--kelani-content-row-gap', '--kelani-screen-padding',
        '--kelani-settings-row-padding', '--kelani-stats-card-gap', '--kelani-dashboard-card-gap',
        '--kelani-dashboard-card-padding', '--kelani-dashboard-text-gap'].forEach(key => viewport.style.removeProperty(key));
    };
  }, [screen, showLaunchSplash, hasLoadedData]);

  useEffect(() => {
    if (!workouts.length) return;

    setWorkouts(prev => applyCompletedHistorySnapshotsToWorkouts(prev, history, currentCycle));
  }, [history, currentCycle, workouts.length]);


  const completedWorkoutNumbers = useMemo(() => Array.from(new Set(
    (history || [])
      .filter(entry =>
        Number(getEntryCycle(entry)) === Number(currentCycle) &&
        isCompletedHistoryEntry(entry)
      )
      .map(entry => Number(entry.workoutNumber))
      .filter(Number.isFinite)
  )), [history, currentCycle]);


  useEffect(() => {
    if (!hasLoadedData || (!Capacitor.isNativePlatform() && !isDesktopRuntime())) return undefined;

    let listener;
    let disposed = false;
    const subscribe = isDesktopRuntime()
      ? handler => Promise.resolve({ remove: getDesktopBridge().onTimerClick(handler) })
      : handler => RestTimerAlarm.addListener('notificationTapped', handler);
    subscribe(({ id }) => {
      if (disposed || id !== REST_TIMER_NOTIFICATION_ID) return;
      closeCalendarSettings();
      setShowAboutUpdates(false);
      setShowProjectVerification(false);
      setShowUpdateAvailable(false);
      setShowWhatsNew(false);
      setShowResetConfirm(false);
      setShowStartCycleConfirm(false);
      setSelectedIndex(Math.max(0, Math.min(currentIndex, workouts.length - 1)));
      setScreen('current');
    }).then(nextListener => {
      if (disposed) nextListener.remove();
      else listener = nextListener;
    }).catch(error => {
      console.error('Could not listen for rest timer notification taps', error);
    });
    return () => {
      disposed = true;
      listener?.remove();
    };
  }, [hasLoadedData, currentIndex, workouts.length, closeCalendarSettings]);
  const smartWorkoutScheduleDateKeys = useMemo(
    () => isSmartTrainingModel(trainingModel)
      ? buildWorkoutScheduleDateKeys({
          workouts,
          currentIndex,
          history,
          today: scheduleToday,
        })
      : [],
    [trainingModel, workouts, currentIndex, history, scheduleToday]
  );
  const forecast = useMemo(() => createProgramForecast(() => {
    if (!hasLoadedData || !isSmartTrainingModel(trainingModel) ||
        !hasStartingStrength(prs)) return null;
    const loadMaxes = resolveEstimatedOneRMs({ prs, oneRMs, history });
    return {
      programProfile,
      squat: loadMaxes.Squat,
      bench: loadMaxes.Bench,
      deadlift: loadMaxes.Deadlift,
      accessoryMode,
      accessoryPRs,
      preparationMode,
      workoutSetup,
      weightRounding,
      weightLimits,
      bodyWeights,
      trainingFocus,
      athleteLevel,
      deadliftVariant,
      benchPressVariant,
      squatVariant,
      cooldownMode,
      history,
      currentIndex,
      currentCycle,
      meetPlannerAttempts: {},
      oneRMs,
      idealRouteEnabled: isSmartIdealRouteEnabled({
        currentCycle,
        startCycle: smartIdealRouteStartCycle,
      }),
      idealRouteEnabledForNextCycle: isSmartIdealRouteEnabled({
        currentCycle: currentCycle + 1,
        startCycle: smartIdealRouteStartCycle,
      }),
    };
  }), [hasLoadedData, trainingModel, prs, oneRMs, programProfile,
    accessoryMode, accessoryPRs, preparationMode, workoutSetup, weightRounding, weightLimits, trainingFocus,
    athleteLevel, deadliftVariant, benchPressVariant, squatVariant, cooldownMode,
    history, bodyWeights, currentCycle, currentIndex, smartIdealRouteStartCycle]);
  useEffect(() => () => forecast.dispose(), [forecast]);
  const [programProjection, setProgramProjection] = useState(null);
  const [dashboardSelection, setDashboardSelection] = useState(null);
  const dayOffset = screen === 'dashboard' && dashboardSelection?.forecast === forecast
    ? dashboardSelection.offset : 0;
  const selectDay = offset => setDashboardSelection(offset > 0 ? { forecast, offset } : null);
  useEffect(() => { setDashboardSelection(null); }, [screen, forecast]);
  const needsTimeline = (screen === 'all' || dayOffset > 0) && isSmartTrainingModel(trainingModel);
  useEffect(() => {
    if (!needsTimeline) return;
    let active = true;
    forecast.read().then(workouts => {
      if (active) setProgramProjection({ forecast, workouts });
    }, error => {
      if (!active || error.name === 'AbortError') return;
      console.warn('Could not calculate the program forecast', error);
      setProgramProjection({ forecast, error: true });
    });
    return () => { active = false; };
  }, [needsTimeline, forecast]);
  const buildTimeline = useCallback((projectedWorkouts, loading = false) => buildProgramTimeline({
    workouts: loading ? workouts.slice(0, currentIndex + 1) : workouts, history, currentCycle, currentIndex, scheduleDateKeys: smartWorkoutScheduleDateKeys,
    forecast: projectedWorkouts,
    forecastStartDate: smartWorkoutScheduleDateKeys[currentIndex] || getProgramForecastWindow({ scheduleDateKeys: smartWorkoutScheduleDateKeys, today: scheduleToday }).startDate,
  }), [workouts, history, currentCycle, currentIndex, smartWorkoutScheduleDateKeys, scheduleToday]);
  const projection = programProjection?.forecast === forecast ? programProjection : null;
  const programTimeline = useMemo(() => needsTimeline
    ? buildTimeline(projection?.workouts, !projection) : null, [needsTimeline, buildTimeline, projection]);
  const syncCalendar = useCallback(async (automatic = false, restoreMissingEvents = false) => {
    if (!automatic) calendarFeedbackSessionRef.current = calendarModalSessionRef.current;
    if (calendarSyncInFlightRef.current) {
      const pending = calendarSyncPendingRef.current;
      const queuedAutomatic = automatic && (pending?.automatic ?? true);
      const queuedRestore = restoreMissingEvents || Boolean(pending?.restore);
      calendarSyncPendingRef.current = {
        automatic: queuedAutomatic,
        restore: queuedRestore,
        run: () => syncCalendar(queuedAutomatic, queuedRestore),
      };
      return calendarSyncInFlightRef.current;
    }
    if (!isNativeCalendarAvailable()) return;

    const modalSession = calendarFeedbackSessionRef.current;
    const reportStatus = status => {
      if (modalSession && calendarModalSessionRef.current === modalSession) {
        setCalendarSyncStatus(status);
      }
    };
    const task = (async () => {
      const settings = calendarIntegrationRef.current;
      setCalendarSyncing(true);
      if (!automatic) reportStatus('idle');
      try {
        const permission = await getCalendarPermissionState();
        if (permission !== 'granted') throw new Error('Calendar permission unavailable');
        if (settings.enabled) {
          const available = await getWritableDeviceCalendars();
          const matches = available.some(calendar =>
            String(calendar.id) === settings.calendarId &&
            calendar.name === settings.calendarName &&
            String(calendar.accountName || '') === settings.calendarAccountName &&
            String(calendar.accountType || '') === settings.calendarAccountType
          );
          if (!matches) throw new Error('Selected calendar unavailable');
        }

        const calendarTimeline = settings.enabled ? buildTimeline(await forecast.read()) : [];
        const desiredEvents = buildTimelineCalendarEventSpecs({
          timeline: calendarTimeline, startTime: settings.defaultStartTime,
          today: scheduleToday, titleTemplate: t.calendarEventTitle,
        });
        const completedWorkoutKeys = getCompletedCalendarWorkoutKeys(history);
        const result = await syncWorkoutCalendar({
          settings,
          desiredEvents,
          restoreMissingEvents,
          completedWorkoutKeys,
          today: scheduleToday,
          upsertEvent: upsertDeviceWorkoutEvent,
          deleteEvent: deleteDeviceWorkoutEvent,
          ensureReminder: ensureDeviceWorkoutEventReminder,
          readManagedEvents: getManagedDeviceWorkoutEvents,
          restWorkoutKeys: new Set(calendarTimeline.filter(entry => entry.workout.type === 'rest').map(entry => `${entry.cycle}:${entry.workout.number}`)),
          generatedTitleTemplates: [...LEGACY_CALENDAR_TITLE_TEMPLATES, ...Object.values(translations).flatMap(language => [
            language.calendarEventTitle, language.calendarProvisionalEventTitle,
          ])],
          onProgress: eventMappings => {
            calendarIntegrationRef.current = { ...calendarIntegrationRef.current, eventMappings };
            setCalendarIntegration(prev => ({ ...prev, eventMappings }));
          },
        });
        if (result.created || result.updated || result.removed ||
          settings.hasSynced !== settings.enabled) {
          setCalendarIntegration(prev => ({
            ...prev,
            eventMappings: result.mappings,
            hasSynced: prev.enabled,
          }));
        }
        if (!automatic && settings.enabled) {
          localStorage.setItem(CALENDAR_SYNC_CONSENT_KEY, '1');
        }
        reportStatus(settings.enabled && !isSmartTrainingModel(trainingModel) && !desiredEvents.length
          ? 'classic' : 'success');
      } catch (error) {
        console.warn('Could not synchronize workout calendar', error);
        if (error?.code === 'EVENT_NOT_FOUND') {
          setCalendarIntegration(prev => ({ ...prev, hasSynced: false }));
        }
        reportStatus('error');
      } finally {
        setCalendarSyncing(false);
      }
    })();
    calendarSyncInFlightRef.current = task;
    try {
      return await task;
    } finally {
      calendarSyncInFlightRef.current = null;
      const pendingSync = calendarSyncPendingRef.current;
      calendarSyncPendingRef.current = null;
      if (pendingSync) void pendingSync.run();
    }
  }, [buildTimeline, forecast, history, scheduleToday, t, trainingModel]);

  // Event mappings are output from calendar sync. Updating them must not
  // schedule another automatic sync while the current one is still running.
  const { enabled: calendarEnabled, hasSynced: calendarHasSynced, calendarId,
    calendarName, calendarAccountName, calendarAccountType, defaultStartTime,
    deleteCompletedWorkouts } = calendarIntegration;
  useEffect(() => {
    if (!hasLoadedData || !calendarHasSynced ||
      localStorage.getItem(CALENDAR_SYNC_CONSENT_KEY) !== '1' ||
      !isNativeCalendarAvailable()) return;
    syncCalendar(true);
  }, [hasLoadedData, calendarHasSynced, calendarEnabled, calendarId, calendarName,
    calendarAccountName, calendarAccountType, defaultStartTime, deleteCompletedWorkouts,
    syncCalendar]);


  useEffect(() => {
    let midnightTimeout = null;

    const refreshScheduleDay = () => {
      setScheduleToday(localDateKey());
    };
    const scheduleMidnightRefresh = () => {
      const now = new Date();
      const nextMidnight = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() + 1,
        0,
        0,
        1
      );
      midnightTimeout = window.setTimeout(() => {
        refreshScheduleDay();
        scheduleMidnightRefresh();
      }, nextMidnight.getTime() - now.getTime());
    };
    const refreshWhenVisible = () => {
      if (!document.hidden) refreshScheduleDay();
    };

    scheduleMidnightRefresh();
    document.addEventListener('visibilitychange', refreshWhenVisible);

    return () => {
      if (midnightTimeout !== null) window.clearTimeout(midnightTimeout);
      document.removeEventListener('visibilitychange', refreshWhenVisible);
    };
  }, []);

  useEffect(() => {
    if (appViewportRef.current) {
      appViewportRef.current.scrollTop = 0;
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [screen, selectedIndex]);

  useEffect(() => {
    const setupBackButton = async () => {
      const listener = await CapacitorApp.addListener('backButton', () => {
        if (!window.dispatchEvent(new Event('kelani-data-back', { cancelable: true }))) return;
        if (shareCard) {
          setShareCard(null);
          return;
        }

        if (showStartCycleConfirm) {
          setShowStartCycleConfirm(false);
          return;
        }

        if (showResetConfirm) {
          setShowResetConfirm(false);
          return;
        }

        if (showUpdateAvailable) {
          closeUpdateAvailable();
          return;
        }

        if (showCalendarPicker) {
          setShowCalendarPicker(false);
          return;
        }

        if (showCalendarSettings) {
          closeCalendarSettings();
          return;
        }

        if (showProjectVerification) {
          setShowProjectVerification(false);
          return;
        }

        if (showAboutUpdates && !showWhatsNew) {
          setShowAboutUpdates(false);
          return;
        }

        if (showWhatsNew) {
          closeWhatsNew();
          return;
        }

        if (activeMilestoneCelebration) {
          setActiveMilestoneCelebration(null);
          return;
        }

        if (screen === 'current') {
          setScreen('all');
          return;
        }

        if (screen === 'all') {
          setScreen('dashboard');
          return;
        }

        if (screen === 'stats') {
          setScreen('all');
          return;
        }

        if (screen === 'settings') {
          setScreen('dashboard');
          return;
        }

        if (screen === 'completed') {
          if (completedWorkoutIndex !== null) {
            setSelectedIndex(completedWorkoutIndex);
          }
          setScreen('current');
          return;
        }

        CapacitorApp.exitApp();
      });

      return listener;
    };

    let listener;

    setupBackButton().then(l => {
      listener = l;
    });

    return () => {
      if (listener) listener.remove();
    };
  }, [screen, shareCard, completedWorkoutIndex, activeMilestoneCelebration, showWhatsNew, showAboutUpdates, showProjectVerification, showUpdateAvailable, showCalendarSettings, showCalendarPicker, closeCalendarSettings, showStartCycleConfirm, showResetConfirm]);

  useEffect(() => {
    try {
      const saved = readProfile(localStorage);

      if (!saved) {
        setHasExistingProfile(false);
        setScreen('onboarding');
        setHasLoadedData(true);
        return;
      }

      const data = normalizeStrengthPrecision(saved);

      const savedPrs = data.prs || {};
      if (!hasStartingStrength(saved.prs)) {
        throw new Error('Stored profile is missing starting strength');
      }

      const savedHistory = data.history || [];
      const restoredPrs = mergeHigherPrs(savedPrs, calculatePrsFromHistory(savedHistory));
      const restoredOneRMs = deriveOneRMs({
        savedOneRMs: data.oneRMs,
        stateVersion: data.oneRMStateVersion,
        prs: savedPrs,
        history: savedHistory,
      });
      const restoredBodyWeights = normalizeBodyWeights(data);
      const restoredStrengthRatioMaxes = initializeAthleteLevelPolicy(mergeStrengthRatioMaxes(
        data.strengthRatioMaxes,
        calculateStrengthRatioMaxes({
          prs: restoredPrs,
          oneRMs: restoredOneRMs,
          history: savedHistory,
          bodyWeights: restoredBodyWeights,
        })
      ), { legacy: true });
      const savedCycle = data.currentCycle || 1;
      const savedTrainingModel = normalizeTrainingModel(
        data.trainingModel || localStorage.getItem('trainingModel')
      );
      const savedWeightLimits = normalizeWeightLimits(data.weightLimits);
      const savedWeightRounding = resolveStoredWeightRounding(data);
      const savedWeightUnit = resolveStoredWeightUnit(
        data,
        localStorage.getItem('weightUnit')
      );
      const savedSmartIdealRouteStartCycle = resolveSmartIdealRouteStartCycle({
        savedStartCycle: data.smartIdealRouteStartCycle,
        currentCycle: savedCycle,
        trainingModel: savedTrainingModel,
      });
      const savedIdealRouteEnabled = isSmartIdealRouteEnabled({
        currentCycle: savedCycle,
        startCycle: savedSmartIdealRouteStartCycle,
      });
      const generationMaxes = isSmartTrainingModel(savedTrainingModel)
        ? resolveEstimatedOneRMs({ prs: restoredPrs, oneRMs: restoredOneRMs, history: savedHistory })
        : restoredPrs;
      const hasSavedProgramProfile = Boolean(data.programProfile);
      const savedProgramProfile = hasSavedProgramProfile
        ? normalizeProgramProfile(data.programProfile)
        : detectProgramProfile({
            preparationMode: data.preparationMode,
            accessoryMode: data.accessoryMode,
            squatVariant: data.squatVariant || localStorage.getItem('squatVariant'),
            benchPressVariant: data.benchPressVariant || localStorage.getItem('benchPressVariant'),
            deadliftVariant: data.deadliftVariant,
          });
      const profileSettings = settingsForProgramProfile(savedProgramProfile);
      const savedAccessoryMode = normalizeAccessoryMode(
        data.accessoryMode ?? profileSettings.accessoryMode
      );
      const savedPreparationMode = normalizePreparationMode(
        data.preparationMode ?? profileSettings.preparationMode
      );
      const savedWorkoutSetup = normalizeWorkoutSetup(data.workoutSetup, {
        preparationMode: savedPreparationMode,
        accessoryMode: savedAccessoryMode,
      });
      const savedTrainingFocus = readFocus(data);
      const savedAthleteLevel = getAthleteLevel({
        prs: restoredPrs,
        history: savedHistory,
        bodyWeights: restoredBodyWeights,
        strengthRatioMaxes: restoredStrengthRatioMaxes,
      });
      const savedSquatVariant = normalizeSquatVariant(
        data.squatVariant ?? profileSettings.squatVariant ?? localStorage.getItem('squatVariant')
      );
      const savedDeadliftVariant = normalizeDeadliftVariant(
        data.deadliftVariant ?? profileSettings.deadliftVariant
      );
      const savedBenchPressVariant = normalizeBenchPressVariant(
        data.benchPressVariant ?? profileSettings.benchPressVariant ?? localStorage.getItem('benchPressVariant')
      );
      const savedCooldownMode = normalizeCooldownMode(
        data.cooldownMode ?? profileSettings.cooldownMode ?? profileSettings.includeCooldown
      );
      const completedWorkoutCount = getCompletedWorkoutCount(savedHistory, savedCycle);
      const generatedWorkouts = generateWorkoutsForTrainingModel(savedTrainingModel, {
        inProgressWorkout: data.openWorkout?.workout ?? (data.inProgress?.currentCycle === savedCycle &&
          data.inProgress?.programVersion === PROGRAM_VERSION
          ? data.inProgress.workouts?.[data.inProgress.currentIndex] : null),
        programProfile: savedProgramProfile,
        squat: generationMaxes.Squat,
        bench: generationMaxes.Bench,
        deadlift: generationMaxes.Deadlift,
        accessoryMode: savedAccessoryMode,
        accessoryPRs: data.accessoryPRs || {},
        preparationMode: savedPreparationMode,
        workoutSetup: savedWorkoutSetup,
        weightRounding: savedWeightRounding,
        weightLimits: savedWeightLimits,
        bodyWeights: normalizeBodyWeights(data),
        trainingFocus: savedTrainingFocus,
        athleteLevel: savedAthleteLevel,
        deadliftVariant: savedDeadliftVariant,
        benchPressVariant: savedBenchPressVariant,
        squatVariant: savedSquatVariant,
        cooldownMode: savedCooldownMode,
        history: savedHistory,
        currentIndex: data.openWorkout?.index ?? data.inProgress?.currentIndex ?? completedWorkoutCount,
        currentCycle: savedCycle,
        meetPlannerAttempts: data.meetPlannerAttempts || {},
        oneRMs: restoredOneRMs,
        idealRouteEnabled: savedIdealRouteEnabled,
      });
      const savedInProgress = data.openWorkout ? {
        programVersion: PROGRAM_VERSION, currentCycle: savedCycle,
        currentIndex: data.openWorkout.index, selectedIndex: data.openWorkout.index,
        workouts: hydrateWorkoutsWithHistory(generatedWorkouts, savedHistory, savedCycle)
          .map((workout, index) => index === data.openWorkout.index ? data.openWorkout.workout : workout),
      } : data.inProgress || null;
      const savedMeetPrepChecklist = data.meetPrepChecklist || {};

      const canRestoreInProgress =
        savedInProgress &&
        savedInProgress.programVersion === PROGRAM_VERSION &&
        savedInProgress.currentCycle === savedCycle &&
        Array.isArray(savedInProgress.workouts) &&
        (isSmartTrainingModel(savedTrainingModel) ||
          savedInProgress.workouts.length === generatedWorkouts.length);

      // Smart calendars can shorten or grow. Restore saved slots against the
      // new scaffold without discarding started work because its length changed.
      const restoredWorkouts = canRestoreInProgress
        ? (isSmartTrainingModel(savedTrainingModel)
          ? generatedWorkouts.map((workout, index) => savedInProgress.workouts[index] || workout)
          : savedInProgress.workouts)
        : hydrateWorkoutsWithHistory(generatedWorkouts, savedHistory, savedCycle);

      const normalizedWorkouts = mergeGeneratedWorkoutStructure(
        restoredWorkouts,
        generatedWorkouts,
        savedHistory,
        savedCycle
      );

      const cleanedWorkouts = removeDeprecatedPrepItemsFromWorkouts(normalizedWorkouts);

      setWorkouts(cleanedWorkouts);
      setHistory(savedHistory);
      setPrs(restoredPrs);
      setOneRMs(restoredOneRMs);
      setSmartIdealRouteStartCycle(savedSmartIdealRouteStartCycle);
      setAccessoryPRs(data.accessoryPRs || {});
      setCurrentCycle(savedCycle);
      setBodyWeights(restoredBodyWeights);
      setRecordedStrengthRatioMaxes(restoredStrengthRatioMaxes);
      if (['nl', 'en', 'ca'].includes(data.language)) setLanguage(data.language);
      setWeightUnit(savedWeightUnit);
      setWeightRounding(savedWeightRounding);
      setWeightLimits(savedWeightLimits);
      setSavedLiftReductions(normalizeLiftReductions(data.savedLiftReductions));
      setMeetPlannerAttempts(data.meetPlannerAttempts || {});
      setMeetPrepChecklist(savedMeetPrepChecklist);
      setRestDurations(normalizeRestDurations(data.restDurations));
      setRestTimeSeconds(normalizeRestTimeSeconds(data.restTimeSeconds));
      setTrainingModel(savedTrainingModel);
      setProgramProfile(savedProgramProfile);
      setAccessoryMode(savedAccessoryMode);
      setPreparationMode(savedPreparationMode);
      setWorkoutSetup(savedWorkoutSetup);
      setTrainingFocus(savedTrainingFocus);
      setCooldownMode(savedCooldownMode);
      setSquatVariant(savedSquatVariant);
      setDeadliftVariant(savedDeadliftVariant);
      setBenchPressVariant(savedBenchPressVariant);
      setShowWhatsNewAfterUpdates(data.showWhatsNewAfterUpdates !== false);
      setCheckForUpdatesAutomatically(data.checkForUpdatesAutomatically === true);
      setCalendarIntegration(normalizeCalendarIntegrationSettings(data.calendarIntegration));
      setHasExistingProfile(true);

      const restorableSelectedIndex = getRestorableSelectedIndex(
        savedInProgress,
        savedCycle,
        generatedWorkouts.length
      );
      const restorableCurrentIndex = getRestorableSelectedIndex(
        {
          ...savedInProgress,
          selectedIndex: savedInProgress?.currentIndex ?? savedInProgress?.selectedIndex,
        },
        savedCycle,
        generatedWorkouts.length
      );
      const restoredCurrentIndex = Math.max(
        completedWorkoutCount,
        restorableCurrentIndex ?? completedWorkoutCount
      );
      const fallbackSelectedIndex = isSmartTrainingModel(savedTrainingModel)
        ? restoredCurrentIndex
        : Math.max(restoredCurrentIndex, restorableSelectedIndex ?? restoredCurrentIndex);
      const storedTimer = readPersistedRestTimerState();
      const restoredTimer = storedTimer && cleanedWorkouts.some(
        workout => Number(workout?.number) === Number(storedTimer?.placement?.workoutNumber)
      )
        ? storedTimer
        : null;
      if (storedTimer && !restoredTimer) {
        clearPersistedRestTimerState();
      }
      const restoredNavigation = resolveRestoredNavigationState({
        navigation: readPersistedNavigationState(cleanedWorkouts.length),
        activeTimer: restoredTimer,
        workouts: cleanedWorkouts,
        fallbackSelectedIndex,
      });

      setCurrentWorkoutIndex(restoredCurrentIndex);
      setSelectedIndex(restoredNavigation.selectedIndex);
      setTimer(restoredTimer);

      setShowNewCycle(
        isSmartTrainingModel(savedTrainingModel)
          ? isSmartCycleCompleteAfterHistory(savedHistory, savedCycle)
          : false
      );
      setScreen(restoredNavigation.screen);
      setHasLoadedData(true);
    } catch (e) {
      console.error('Kon opgeslagen user data niet laden', e);
      setScreen('profileLoadError');
    }
  }, [profileLoadRevision]);

  const [pendingSetup, setPendingSetup] = useState(null);
  const persistedProfile = useRef(null);
  const [profileSaveFailed, setProfileSaveFailed] = useState(false);
  const [profileSaveAttempt, setProfileSaveAttempt] = useState(0);
  const sharedProfile = useMemo(() => ({
      version: 1,
      strengthPrecisionVersion: STRENGTH_PRECISION_VERSION,
      history,
      prs,
      oneRMs,
      oneRMStateVersion: ONE_RM_STATE_VERSION,
      smartIdealRouteStartCycle,
      accessoryPRs,
      strengthRatioMaxes,
      currentCycle,
      bodyWeights,
      language,
      weightUnit: normalizeWeightUnit(weightUnit),
      meetPlannerAttempts,
      meetPrepChecklist,
      restDurations,
      trainingModel,
      programProfile,
      accessoryMode,
      preparationMode,
      workoutSetup,
      weightRounding,
      weightLimits, savedLiftReductions,
      ...storeFocus(trainingFocus),
      cooldownMode,
      squatVariant,
      deadliftVariant,
      benchPressVariant,
      showWhatsNewAfterUpdates,
      checkForUpdatesAutomatically,
  }), [history, prs, oneRMs, smartIdealRouteStartCycle, accessoryPRs, strengthRatioMaxes, currentCycle, bodyWeights, language, weightUnit, meetPlannerAttempts, meetPrepChecklist, restDurations, trainingModel, programProfile, accessoryMode, preparationMode, workoutSetup, weightRounding, weightLimits, savedLiftReductions, trainingFocus, cooldownMode, squatVariant, deadliftVariant, benchPressVariant, showWhatsNewAfterUpdates, checkForUpdatesAutomatically]);

  // Workout taps are persisted locally. Only shared changes schedule a sync.
  const storedData = useMemo(() => ({
      ...sharedProfile,
      restTimeSeconds,
      calendarIntegration,
      inProgress: {
        programVersion: PROGRAM_VERSION,
        currentCycle,
        currentIndex,
        selectedIndex,
        workouts,
      },
  }), [sharedProfile, restTimeSeconds, calendarIntegration, currentCycle, currentIndex, selectedIndex, workouts]);

  // Never publish new options alongside the previous workout plan.
  const updatingWorkoutPlan = Boolean(pendingSetup && pendingSetup.next === workoutSetup);
  // Screen navigation changes no training data. Keep serialization and the
  // synchronous storage write separate from completion-triggered backups.
  useEffect(() => {
    if (updatingWorkoutPlan || !hasLoadedData || !hasStartingStrength(storedData.prs)) return;

    // Older web builds duplicated the complete backup in localStorage. That
    // mirror can consume several megabytes alongside the canonical record
    // and make an otherwise valid workout completion exceed the browser
    // quota. Browser persistence already is the canonical local record;
    // automatic backup files are a native-only feature.
    removeLegacyBrowserAutomaticBackup(localStorage);
    try {
      persistedProfile.current = saveProfile(localStorage, storedData, persistedProfile.current);
      setProfileSaveFailed(false);
    } catch (error) {
      console.error('Local profile save failed', error);
      setProfileSaveFailed(true);
    }
  }, [hasLoadedData, storedData, profileSaveAttempt, updatingWorkoutPlan]);

  const restoredSync = useRef(null);
  useEffect(() => {
    if (!syncService?.progressPriority || !credentialStore || syncSession) return undefined;
    return watchRememberedProfile({
      storage: localStorage, store: credentialStore, service: syncService,
      onRestore: session => {
        restoredSync.current = session;
        setSyncSession(session);
      },
      onFailure: (account, error) => setSyncNotice({
        account, result: 'error', review: { errorKey: getProfileSyncErrorKey(error) },
      }),
    });
  }, [syncService, credentialStore, syncSession, syncPreference.enabled, syncPreference.account]);

  const syncWorkout = syncPreference.openWorkouts ? workouts[currentIndex] : null;
  const profileSyncRunning = useRef(false);
  const syncRetryAfter = useRef(0);
  const [automaticSyncBusy, setAutomaticSyncBusy] = useState(false);
  useEffect(() => {
    if (!syncService?.progressPriority || !syncSession || !hasLoadedData || profileSaveFailed || updatingWorkoutPlan) return undefined;
    let active = true;
    let retryTimer;
    let retriedChange = false;
    let networkDelay = 3000;
    const enabled = () => {
      const pref = readProfileSyncPreference(localStorage);
      return active && pref.enabled && pref.account === syncSession.account;
    };
    const clearSuccess = () => setSyncNotice(notice => notice?.result === 'synced' ? null : notice);
    let reconnectTimer;
    const disconnected = () => {
      clearSuccess();
      // Some WebViews miss the online event. Check only the local connection
      // flag while offline, without sending requests or polling in background.
      if (enabled() && !document.hidden) {
        reconnectTimer ??= setTimeout(() => {
          reconnectTimer = undefined;
          if (!document.hidden) run();
        }, 3000);
      }
    };
    let finishSync;
    const run = async () => {
      if (!enabled()) return;
      if (!navigator.onLine) {
        disconnected();
        return;
      }
      clearTimeout(reconnectTimer);
      reconnectTimer = undefined;
      const delay = syncRetryAfter.current - Date.now();
      if (delay > 0) {
        retryTimer ??= setTimeout(() => { retryTimer = undefined; run(); }, delay);
        return;
      }
      if (profileSyncRunning.current) {
        retryTimer ??= setTimeout(() => { retryTimer = undefined; run(); }, 1200);
        return;
      }
      clearTimeout(retryTimer);
      retryTimer = undefined;
      profileSyncRunning.current = true;
      setAutomaticSyncBusy(true);
      try {
        if (!enabled()) return;
        finishSync = beginActivity('profileSync');
        const session = await refreshProfileSyncSession({ store: credentialStore, service: syncService, session: syncSession });
        if (!enabled()) return;
        if (session !== syncSession) { setSyncSession(session); return; }
        let review;
        const result = await synchronizeInitialProfile({ storage: localStorage, service: syncService, session,
          automatic: true, confirmation: syncConfirmation, isActive: enabled, validateProfile: data => validateImportedBackup({ storageKey: STORAGE_KEY, data }),
          onConflict: (comparison, expected) => { review = { comparison, expected }; },
          onMergeConflict: (merged, expected) => { review = { merged, expected }; },
        });
        if (!enabled()) return;
        networkDelay = 3000;
        if (['conflict', 'merge-conflict', 'started-workout'].includes(result)) {
          setSyncNotice({ account: session.account, result, review });
        } else if (['uploaded', 'synced', 'received', 'restored'].includes(result)) {
          setSyncNotice(previous => previous?.account === session.account && previous.result === 'synced'
            ? previous : { account: session.account, result: 'synced' });
        } else {
          clearSuccess();
          if (result === 'changed' && !retriedChange) {
            retriedChange = true;
            retryTimer ??= setTimeout(() => { retryTimer = undefined; run(); }, 4000);
          }
        }
        if (['received', 'restored', 'received-pending'].includes(result)) {
          setProfileLoadRevision(revision => revision + 1);
        }
      } catch (error) {
        if (active) {
          const errorKey = getProfileSyncErrorKey(error);
          const retry = temporarySyncFailure(error);
          syncRetryAfter.current = Date.now() + (retry ? networkDelay : 30000);
          if (retry) {
            retryTimer ??= setTimeout(() => { retryTimer = undefined; run(); }, networkDelay);
            networkDelay = Math.min(30000, networkDelay * 2);
          }
          setSyncNotice({ account: syncSession.account, result: 'error', review: { errorKey } });
        }

      }
      finally {
        finishSync?.();
        profileSyncRunning.current = false;
        setAutomaticSyncBusy(false);
      }
    };
    clearSuccess();
    const timer = setTimeout(() => {
      restoredSync.current = null;
      run();
    }, restoredSync.current === syncSession ? 0 : 1200);
    // A poll or focus event during a slow upload does not represent a new edit.
    // Only the save timer should queue a follow-up when the lock is held.
    const checkVisible = () => {
      if (!document.hidden && !profileSyncRunning.current) run();
    };
    const refresh = setInterval(checkVisible, 30000);
    window.addEventListener('online', checkVisible);
    window.addEventListener('kelani-app-resumed', checkVisible);
    window.addEventListener('offline', disconnected);
    window.addEventListener('focus', checkVisible);
    document.addEventListener('visibilitychange', checkVisible);
    return () => {
      active = false;
      finishSync?.();
      clearTimeout(timer);
      clearInterval(refresh);
      clearTimeout(retryTimer);
      window.removeEventListener('online', checkVisible);
      window.removeEventListener('kelani-app-resumed', checkVisible);
      window.removeEventListener('offline', disconnected);
      clearTimeout(reconnectTimer);
      window.removeEventListener('focus', checkVisible);
      document.removeEventListener('visibilitychange', checkVisible);
    };
  }, [syncSession, syncService, credentialStore, sharedProfile, syncWorkout, syncPreference.openWorkouts, hasLoadedData, profileSaveFailed, updatingWorkoutPlan]);

  useEffect(() => {
    if (!hasLoadedData || !hasStartingStrength(storedData.prs)) return;

    if ((Capacitor.isNativePlatform() || isDesktopRuntime()) && !automaticBackupStartupAttemptedRef.current) {
      automaticBackupStartupAttemptedRef.current = true;

      let savedAutomaticBackupStatus = null;

      try {
        savedAutomaticBackupStatus = JSON.parse(
          localStorage.getItem(AUTO_BACKUP_STATUS_KEY) || 'null'
        );
      } catch (e) {}

      if (shouldRetryAutomaticBackup(
        savedAutomaticBackupStatus,
        isDesktopRuntime() ? DESKTOP_AUTOMATIC_BACKUP_PATH : AUTO_BACKUP_PATH,
        buildBackupSummary(storedData)
      )) {
        writeAutomaticBackup(storedData).catch(error => {
          console.error('Automatic backup retry failed', error);
        });
      }
    }

    if ((Capacitor.isNativePlatform() || isDesktopRuntime()) && pendingBodyDataBackupRef.current) {
      const bodyDataBackupKey = pendingBodyDataBackupRef.current;
      pendingBodyDataBackupRef.current = null;

      writeAutomaticBackup(storedData).catch(error => {
        console.error('Automatic body data backup failed', error);

        if (!pendingBodyDataBackupRef.current) {
          pendingBodyDataBackupRef.current = bodyDataBackupKey;
        }
      });
    }

    if ((Capacitor.isNativePlatform() || isDesktopRuntime()) && screen === 'completed' && completedWorkout) {
      const backupKey = completedWorkout.completedAt ||
        `${currentCycle}:${completedWorkout.number || completedWorkoutIndex || currentIndex}:${history.length}`;

      if (automaticBackupKeyRef.current !== backupKey) {
        automaticBackupKeyRef.current = backupKey;

        writeAutomaticBackup(storedData).catch(error => {
          console.error('Automatic backup failed', error);

          if (automaticBackupKeyRef.current === backupKey) {
            automaticBackupKeyRef.current = null;
          }
        });
      }
    }
  }, [hasLoadedData, storedData, currentCycle, currentIndex, history.length, screen, completedWorkout, completedWorkoutIndex]);

  useEffect(() => {
    if (isDesktopRuntime() || !hasLoadedData || showLaunchSplash || showWhatsNew) return;

    const currentVersion = import.meta.env.VITE_APP_VERSION || 'dev';
    const lastSeenVersion = localStorage.getItem(WHATS_NEW_LAST_SEEN_KEY);

    if (shouldAutoShowWhatsNew({
      currentVersion,
      enabled: showWhatsNewAfterUpdates,
      hasExistingProfile,
      lastSeenVersion,
    })) {
      setShowWhatsNew(true);
    }
  }, [
    hasLoadedData,
    hasExistingProfile,
    showLaunchSplash,
    showWhatsNew,
    showWhatsNewAfterUpdates,
  ]);

  function closeWhatsNew() {
    const currentVersion = import.meta.env.VITE_APP_VERSION || 'dev';
    if (currentVersion !== 'dev') {
      localStorage.setItem(WHATS_NEW_LAST_SEEN_KEY, currentVersion);
    }
    setShowWhatsNew(false);
  }

  const installedUpdateVersion = (import.meta.env.VITE_APP_VERSION || 'dev') === 'dev'
    ? LATEST_WHATS_NEW_VERSION
    : import.meta.env.VITE_APP_VERSION;

  const playInstallation = updateChannel === 'play';
  const playUpdates = usePlayUpdates(playInstallation,
    RESTORABLE_APP_SCREENS.has(screen) && !showLaunchSplash && !showWhatsNew &&
    !showAboutUpdates && !shareCard && !activeMilestoneCelebration &&
    !timer && Boolean(workouts[currentIndex]) &&
    (workouts[currentIndex].completed || !workoutHasAnyUserProgress(workouts[currentIndex])),
    hasLoadedData && hasExistingProfile);

  const applyLatestReleaseVersion = useCallback((latestVersion, { automatic = false } = {}) => {
    if (!canCheckGitHubUpdates(updateChannelRef.current)) return false;
    const updateAvailable = isNewerReleaseVersion(latestVersion, installedUpdateVersion);
    setLatestAvailableVersion(latestVersion);
    setUpdateCheckStatus(updateAvailable ? 'available' : 'upToDate');

    if (automatic && shouldShowUpdateNotice({
      latestVersion,
      currentVersion: installedUpdateVersion,
      dismissedVersion: localStorage.getItem(UPDATE_DISMISSED_VERSION_KEY),
    })) {
      setShowUpdateAvailable(true);
    }

    return updateAvailable;
  }, [installedUpdateVersion]);

  const performUpdateCheck = useCallback(async ({ automatic = false } = {}) => {
    if (isDesktopRuntime() || !canCheckGitHubUpdates(updateChannelRef.current)) return;
    if (!automatic) setUpdateCheckStatus('checking');
    const finish = beginActivity('updateChecking');

    try {
      const latestVersion = await fetchChannelReleaseVersion(updateChannelRef.current);
      if (!canCheckGitHubUpdates(updateChannelRef.current)) return;
      localStorage.setItem(UPDATE_CHECK_CACHE_KEY, JSON.stringify({
        latestVersion,
        checkedAt: Date.now(),
      }));
      applyLatestReleaseVersion(latestVersion, { automatic });
    } catch (error) {
      console.warn('Could not check for app updates', error);
      if (!automatic) setUpdateCheckStatus('error');
    } finally { finish(); }
  }, [applyLatestReleaseVersion]);

  useEffect(() => {
    const rawVersion = import.meta.env.VITE_APP_VERSION || 'dev';
    const whatsNewPending = shouldAutoShowWhatsNew({
      currentVersion: rawVersion,
      enabled: showWhatsNewAfterUpdates,
      hasExistingProfile,
      lastSeenVersion: localStorage.getItem(WHATS_NEW_LAST_SEEN_KEY),
    });
    if (
      isDesktopRuntime() ||
      !canCheckGitHubUpdates(updateChannel) ||
      !hasLoadedData ||
      !hasExistingProfile ||
      showLaunchSplash ||
      showWhatsNew ||
      whatsNewPending ||
      rawVersion === 'dev' ||
      !checkForUpdatesAutomatically ||
      automaticUpdateCheckAttemptedRef.current
    ) return;

    automaticUpdateCheckAttemptedRef.current = true;
    const cachedCheck = readUpdateCheckCache(localStorage);

    if (isFreshUpdateCheck(cachedCheck)) {
      applyLatestReleaseVersion(cachedCheck.latestVersion, { automatic: true });
      return;
    }

    performUpdateCheck({ automatic: true });
  }, [
    hasLoadedData,
    hasExistingProfile,
    showLaunchSplash,
    showWhatsNew,
    showWhatsNewAfterUpdates,
    checkForUpdatesAutomatically,
    applyLatestReleaseVersion,
    performUpdateCheck,
    updateChannel,
  ]);

  function prepareUpdatesSettings() {
    if (!canCheckGitHubUpdates(updateChannelRef.current)) return;
    const cachedCheck = readUpdateCheckCache(localStorage);
    if (cachedCheck) {
      applyLatestReleaseVersion(cachedCheck.latestVersion);
    } else {
      setUpdateCheckStatus('idle');
    }
  }

  function closeUpdateAvailable() {
    if (latestAvailableVersion) {
      localStorage.setItem(UPDATE_DISMISSED_VERSION_KEY, latestAvailableVersion);
    }
    setShowUpdateAvailable(false);
  }

  function openUpdateDownload(url) {
    const destination = canCheckGitHubUpdates(updateChannelRef.current) ? url : GOOGLE_PLAY_URL;
    window.open(destination, '_blank', 'noopener,noreferrer');
    if (showUpdateAvailable) closeUpdateAvailable();
  }

  function saveWorkoutOptions(next) {
    if (JSON.stringify(normalizeWorkoutSetup(workoutSetup)) === JSON.stringify(next)) return;
    setPendingSetup({ next, previous: workoutSetup });
  }

  // Paint before synchronous planning. Keep the status mounted until the
  // generation effect has queued the updated workouts.
  useEffect(() => {
    if (!pendingSetup) return;
    if (pendingSetup.previous !== workoutSetup) {
      setPendingSetup(null);
      return;
    }
    let frame = window.requestAnimationFrame(() => {
      frame = window.requestAnimationFrame(() => setWorkoutSetup(pendingSetup.next));
    });
    return () => window.cancelAnimationFrame(frame);
  }, [pendingSetup, workoutSetup]);

  const previousGeneration = useRef(null);
  const correctedHistory = useRef(null);
  const correctionSource = useRef(null);
  useLayoutEffect(() => {
    correctionSource.current = { history, prs, oneRMs };
  }, [history, prs, oneRMs]);
  function saveWorkoutCorrection(result) {
    const source = correctionSource.current;
    if (source.history !== history || source.prs !== prs || source.oneRMs !== oneRMs) return false;
    const snapshots = new Map(result.history.filter(row => getEntryCycle(row) === currentCycle &&
      row.workoutSnapshot?.completed).map(row => [getEntryWorkoutNumber(row), row.workoutSnapshot]));
    correctedHistory.current = result.history;
    setHistory(result.history);
    setPrs(result.prs);
    setOneRMs(result.oneRMs);
    if (result.recalculateRatios) {
      const { strengthMax, eStrengthMax, ...policy } = recordedStrengthRatioMaxes;
      setRecordedStrengthRatioMaxes(policy);
    }
    setRawWorkouts(plan => plan.map(day => snapshots.get(day.number) || day));
    const correction = result.dateCorrection;
    if (correction) {
      setCompletedWorkout(day => day && correction.key === currentCycle + ':' + day.number ? { ...day, completedAt: correction.snapshot.completedAt } : day);
    }
    setProgramPreview(preview => {
      if (!preview) return preview;
      if (correction?.key === preview.cycle + ':' + preview.workout.number) {
        return { ...preview, workout: correction.snapshot, dateKey: correction.dateKey };
      }
      const snapshot = result.history.find(row => getEntryCycle(row) === preview.cycle &&
        getEntryWorkoutNumber(row) === preview.workout.number)?.workoutSnapshot;
      return snapshot ? { ...preview, workout: snapshot } : preview;
    });
    return true;
  }
  const generationInputs = [hasLoadedData, trainingModel, accessoryMode, preparationMode, weightRounding, weightLimits, trainingFocus, athleteLevel, cooldownMode, squatVariant, deadliftVariant, benchPressVariant, programProfile, accessoryPRs, prs.Squat, prs.Bench, prs.Deadlift, oneRMs.Squat, oneRMs.Bench, oneRMs.Deadlift, smartIdealRouteStartCycle, history, bodyWeights, currentIndex, currentCycle, meetPlannerAttempts];
  useEffect(() => {
    const correcting = correctedHistory.current === history;
    correctedHistory.current = null;
    const previous = previousGeneration.current;
    const exerciseOnly = pendingSetup?.next === workoutSetup && previous &&
      previous.setup.meetDayEnabled === workoutSetup.meetDayEnabled &&
      previous.setup.weeklyTrainingDays === workoutSetup.weeklyTrainingDays &&
      previous.setup.trainingApproach === workoutSetup.trainingApproach &&
      generationInputs.every((value, index) => Object.is(value, previous.inputs[index]));
    previousGeneration.current = { setup: workoutSetup, inputs: generationInputs };
    if (!hasLoadedData || !hasStartingStrength(prs)) return;

    if (matchesCompletedSmartGeneration(completedSmartGenerationRef.current, {
      history,
      prs,
      oneRMs,
      accessoryPRs,
      currentIndex,
      currentCycle,
    })) {
      completedSmartGenerationRef.current = null;
      return;
    }
    completedSmartGenerationRef.current = null;

    const generationMaxes = isSmartTrainingModel(trainingModel)
      ? resolveEstimatedOneRMs({ prs, oneRMs, history })
      : prs;
    const options = {
      previousWorkoutSetup: pendingSetup?.previous,
      inProgressWorkout: workouts[currentIndex],
      programProfile,
      squat: generationMaxes.Squat,
      bench: generationMaxes.Bench,
      deadlift: generationMaxes.Deadlift,
      accessoryMode,
      accessoryPRs,
      preparationMode,
      workoutSetup,
      weightRounding,
      weightLimits,
      bodyWeights,
      trainingFocus,
      athleteLevel,
      deadliftVariant,
      benchPressVariant,
      squatVariant,
      cooldownMode,
      history,
      currentIndex,
      currentCycle,
      meetPlannerAttempts,
      oneRMs,
      idealRouteEnabled: isSmartIdealRouteEnabled({
        currentCycle,
        startCycle: smartIdealRouteStartCycle,
      }),
    };
    if (exerciseOnly && workouts.length && isSmartTrainingModel(trainingModel)) {
      const completed = getCompletedWorkoutNumbers(history, currentCycle);
      setWorkouts(prev => refreshSmartExercises(prev, options, completed));
      return;
    }
    const generatedWorkouts = generateWorkoutsForTrainingModel(trainingModel, options);

    setWorkouts(prev => {
      const baseWorkouts = isSmartTrainingModel(trainingModel) && generatedWorkouts.length > prev.length
        ? generatedWorkouts.map((generatedWorkout, index) => prev[index] || generatedWorkout)
        : prev;

      const merged = removeDeprecatedPrepItemsFromWorkouts(applyAccessoryPlanToWorkouts(
        baseWorkouts,
        generatedWorkouts,
        getCompletedWorkoutNumbers(history, currentCycle),
        Number(currentIndex) + 1
      ));
      if (correcting) return merged.map((day, i) =>
        prev[i]?.completed || workoutHasUserProgress(prev[i]) ? prev[i] : day);
      return pendingSetup?.next === workoutSetup && isSmartTrainingModel(trainingModel)
        ? refreshSmartExercises(merged, options, getCompletedWorkoutNumbers(history, currentCycle))
        : merged;
    });
  }, [workoutSetup, ...generationInputs]);

  useEffect(() => {
    // Keep the finished cycle available for its review. Navigation starts the next one.
    if (!hasLoadedData || screen === 'completed') return;

    const transition = buildAutomaticNextSmartCycle({
      trainingModel,
      currentCycle,
      history,
      prs,
      oneRMs,
      bodyWeights,
      strengthRatioMaxes,
      programProfile,
      accessoryMode,
      accessoryPRs,
      preparationMode,
      workoutSetup,
      weightRounding,
      weightLimits,
      trainingFocus,
      deadliftVariant,
      benchPressVariant,
      squatVariant,
      cooldownMode,
      smartIdealRouteStartCycle,
    });

    if (!transition) return;

    completedSmartGenerationRef.current = {
      history,
      prs,
      oneRMs,
      accessoryPRs,
      currentIndex: transition.currentIndex,
      currentCycle: transition.currentCycle,
    };

    setCurrentCycle(transition.currentCycle);
    setWorkouts(transition.workouts);
    setCurrentWorkoutIndex(transition.currentIndex);
    setSelectedIndex(transition.selectedIndex);
    setMeetPlannerAttempts({});
    setShowNewCycle(screen === 'completed');
    setShowWorkoutEffortPrompt(false);

    if (screen !== 'completed') {
      setCompletedWorkout(null);
      setCompletedWorkoutIndex(null);
      setCompletedSummary(null);
      setActiveMilestoneCelebration(null);
    }
  }, [
    hasLoadedData,
    trainingModel,
    currentCycle,
    history,
    prs,
    oneRMs,
    bodyWeights,
    strengthRatioMaxes,
    programProfile,
    accessoryMode,
    accessoryPRs,
    preparationMode,
    workoutSetup,
    weightRounding,
    weightLimits,
    trainingFocus,
    deadliftVariant,
    benchPressVariant,
    squatVariant,
    cooldownMode,
    smartIdealRouteStartCycle,
    screen,
  ]);

  useEffect(() => {
    if (
      screen !== 'completed' &&
      showNewCycle &&
      isSmartTrainingModel(trainingModel)
    ) {
      setShowNewCycle(false);
    }
  }, [screen, showNewCycle, trainingModel]);

  function handleStart(s, b, d, profile = {}, initialBodyData = null) {
    const today = new Date().toLocaleDateString('nl-NL');

    localStorage.removeItem('kel-powerlifting');
    localStorage.removeItem('app_version');

    const currentVersion = import.meta.env.VITE_APP_VERSION || 'dev';
    if (currentVersion !== 'dev') {
      localStorage.setItem(WHATS_NEW_LAST_SEEN_KEY, currentVersion);
    }

    const selectedWeightUnit = normalizeWeightUnit(profile.weightUnit || weightUnit);
    const defaultTrainingModel = getNewUserTrainingModel();
    const defaultProgramProfile = 'kelaniSbd';
    const defaultSettings = settingsForProgramProfile(defaultProgramProfile);
    const defaultAccessoryMode = defaultSettings.accessoryMode;
    const defaultPreparationMode = defaultSettings.preparationMode;
    const defaultSquatVariant = defaultSettings.squatVariant;
    const defaultBenchPressVariant = defaultSettings.benchPressVariant;
    const defaultDeadliftVariant = defaultSettings.deadliftVariant;
    const defaultCooldownMode = normalizeCooldownMode(defaultSettings.cooldownMode ?? defaultSettings.includeCooldown);
    const startingAthleteLevel = getAthleteLevel({
      prs: { Squat: s, Bench: b, Deadlift: d },
      history: [],
      bodyWeights: initialBodyData ? [{ ...initialBodyData }] : [],
    });
    const startingTrainingFocus = normalizeSmartTrainingFocus(profile.trainingFocus);
    setWeightUnit(selectedWeightUnit);
    setWeightRounding({ ...DEFAULT_WEIGHT_ROUNDING });
    setWeightLimits({ ...EMPTY_WEIGHT_LIMITS });
    setSavedLiftReductions(normalizeLiftReductions());
    localStorage.setItem('weightUnit', selectedWeightUnit);
    localStorage.setItem('trainingModel', defaultTrainingModel);
    localStorage.setItem('programProfile', defaultProgramProfile);
    localStorage.setItem('squatVariant', defaultSquatVariant);
    localStorage.setItem('benchPressVariant', defaultBenchPressVariant);
    localStorage.setItem('deadliftVariant', defaultDeadliftVariant);
    localStorage.setItem('cooldownMode', defaultCooldownMode);

    setTrainingModel(defaultTrainingModel);
    setProgramProfile(defaultProgramProfile);
    setAccessoryMode(defaultAccessoryMode);
    setPreparationMode(defaultPreparationMode);
    const defaultWorkoutSetup = createWorkoutSetup({
      meetDayEnabled: profile.meetDayEnabled === true,
      trainingApproach: profile.trainingApproach,
      progression: profile.progression,
      weeklyTrainingDays: profile.weeklyTrainingDays,
      preparationMode: defaultPreparationMode,
      accessoryMode: defaultAccessoryMode,
    });
    setWorkoutSetup(defaultWorkoutSetup);
    setTrainingFocus(startingTrainingFocus);
    setSquatVariant(defaultSquatVariant);
    setBenchPressVariant(defaultBenchPressVariant);
    setDeadliftVariant(defaultDeadliftVariant);
    setCooldownMode(defaultCooldownMode);

    const initialOneRMs = normalizeOneRMs(Object.fromEntries(
      profile.startingSets.map(set => [set.lift, set.topWeight])
    ));
    setWorkouts(generateWorkoutsForTrainingModel(defaultTrainingModel, {
      programProfile: defaultProgramProfile,
      squat: s,
      bench: b,
      deadlift: d,
      accessoryMode: defaultAccessoryMode,
      accessoryPRs: {},
      preparationMode: defaultPreparationMode,
      workoutSetup: defaultWorkoutSetup,
      weightRounding: DEFAULT_WEIGHT_ROUNDING,
      trainingFocus: startingTrainingFocus,
      athleteLevel: startingAthleteLevel,
      deadliftVariant: defaultDeadliftVariant,
      benchPressVariant: defaultBenchPressVariant,
      squatVariant: defaultSquatVariant,
      cooldownMode: defaultCooldownMode,
      history: [],
      currentIndex: 0,
      currentCycle: 1,
      idealRouteEnabled: isSmartTrainingModel(defaultTrainingModel),
      oneRMs: initialOneRMs,
    }));
    setCurrentWorkoutIndex(0);
    setSelectedIndex(0);
    setCurrentCycle(1);

    changeFirstTips(true);
    setHistory(profile.startingSets.filter(set => set.topWeight > 0).map(set => ({
      ...set, workoutNumber: 0, cycle: 0, seedMax: true, date: today,
    })));
    setPrs({ Squat: s, Bench: b, Deadlift: d });
    setOneRMs(initialOneRMs);
    setSmartIdealRouteStartCycle(1);
    setAccessoryPRs({});
    setRecordedStrengthRatioMaxes(initializeAthleteLevelPolicy());
    setMeetPlannerAttempts({});
    setMeetPrepChecklist({});
    setBodyWeights(initialBodyData ? [
      {
        workoutNumber: 0,
        cycle: 1,
        date: today,
        timestamp: new Date().toISOString(),
        ...initialBodyData,
      }
    ] : []);
    setShowNewCycle(false);
    if (!window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) {
      setShowPlanReady(true);
    }
    setScreen('dashboard');
  }

function switchClassicToSmart() {
  if (!canSwitchClassicToSmart(trainingModel, workouts[currentIndex])) return;

  setSmartIdealRouteStartCycle(
    currentCycle
  );
  setTrainingModel(TRAINING_MODELS.SMART);
  const safeIndex = Math.max(0, Math.min(currentIndex, Math.max(workouts.length - 1, 0)));
  setSelectedIndex(safeIndex);
}

async function handleResetApp() {
  if (resetting.current) return;
  setResetCredentialError(false);
  if (syncService && credentialStore) {
    resetting.current = true;
    try {
      await credentialStore.clearCredential();
    } catch {
      setResetCredentialError(true);
      return;
    } finally {
      resetting.current = false;
    }
  }
  setSyncSession(null);
  localStorage.removeItem(PROFILE_SYNC_PREFERENCE_KEY);
  setSyncPreference(readProfileSyncPreference(localStorage));
  setSyncReviewRequest(null);
  localStorage.removeItem(PROFILE_SYNC_RECOVERY_KEY);
  setShowResetConfirm(false);
  setShowStartCycleConfirm(false);
  stopTimer();
  clearProfile(localStorage);
  localStorage.removeItem(NICKNAME_KEY);
  changeFirstTips(false);
  setNickname('');
  setShowWelcome(true);
  persistedProfile.current = null;
  localStorage.removeItem(APP_NAVIGATION_STATE_KEY);
  localStorage.removeItem(REST_TIMER_NOTIFICATION_STATUS_KEY);
  localStorage.removeItem('kel-powerlifting');
  localStorage.removeItem('app_version');
  localStorage.removeItem('bodyweight_prompt_date');
  localStorage.removeItem('trainingModel');
  localStorage.removeItem(WHATS_NEW_LAST_SEEN_KEY);
  localStorage.removeItem(UPDATE_CHECK_CACHE_KEY);
  localStorage.removeItem(UPDATE_DISMISSED_VERSION_KEY);
  localStorage.removeItem(CALENDAR_SYNC_CONSENT_KEY);

  localStorage.setItem('squatVariant', 'standard');
  localStorage.setItem('benchPressVariant', 'standard');
  localStorage.setItem('deadliftVariant', 'standard');

  setWorkouts([]);
  setCurrentWorkoutIndex(0);
  setSelectedIndex(0);
  setHistory([]);
  setPrs({});
  setOneRMs({});
  setSmartIdealRouteStartCycle(1);
  setAccessoryPRs({});
  setRecordedStrengthRatioMaxes(initializeAthleteLevelPolicy());
  setMeetPlannerAttempts({});
  setMeetPrepChecklist({});
  setShowNewCycle(false);
  setShowWorkoutEffortPrompt(false);
  setCompletedWorkout(null);
  setCompletedWorkoutIndex(null);
  setCompletedSummary(null);
  setActiveMilestoneCelebration(null);
  setShowWhatsNew(false);
  setShowWhatsNewAfterUpdates(true);
  setCheckForUpdatesAutomatically(false);
  setCalendarIntegration(createCalendarIntegrationSettings());
  closeCalendarSettings();
  setShowAboutUpdates(false);
  setShowUpdateAvailable(false);
  setLatestAvailableVersion(null);
  setUpdateCheckStatus('idle');
  setHasExistingProfile(false);
  setCurrentCycle(1);
  setBodyWeights([]);
  setTrainingModel(TRAINING_MODELS.SMART);
  setAccessoryMode('off');
  setPreparationMode('off');
  setSquatVariant('standard');
  setBenchPressVariant('standard');
  setDeadliftVariant('standard');
  setScreen('onboarding');
}



function handleStartNewCycle() {
  if (!hasStartingStrength(prs)) {
    setScreen('onboarding');
    return;
  }

  const transition = buildNextTrainingCycle({
    trainingModel, currentCycle, history, prs, oneRMs, bodyWeights,
    strengthRatioMaxes, programProfile, accessoryMode, accessoryPRs,
    preparationMode, workoutSetup, weightRounding, weightLimits, trainingFocus, deadliftVariant,
    benchPressVariant, squatVariant, cooldownMode, smartIdealRouteStartCycle,
  });

  stopTimer();
  setCurrentCycle(transition.currentCycle);
  setMeetPlannerAttempts({});
  setMeetPrepChecklist({});
  setWorkouts(transition.workouts);
  setCurrentWorkoutIndex(transition.currentIndex);
  setSelectedIndex(transition.selectedIndex);
  setCompletedWorkout(null);
  setCompletedWorkoutIndex(null);
  setCompletedSummary(null);
  setActiveMilestoneCelebration(null);
  setShowNewCycle(false);
  setShowWorkoutEffortPrompt(false);
  setScreen('all');
}

function togglePrepItem(index, skip = false, owner) {
  stopTimer();

  setWorkouts(prev =>
    prev.map((w, wi) => {
      if (wi !== selectedIndex) return w;

      const nextPrepItems = (w.prepItems || []).map((item, i) => {
        if (i !== index) return item;
        const next = toggleChecklistItem(item, skip);
        if (owner && next.done) next.lift = owner;
        if (owner && !next.done) delete next.lift;
        return next;
      });

      return {
        ...w,
        prepItems: nextPrepItems,
      };
    })
  );
}

function updateWarmup(liftIndex, index, change) {
  setWorkouts(prev => prev.map((workout, wi) => {
    if (wi !== selectedIndex) return workout;
    const block = liftIndex == null ? workout : workout.lifts[liftIndex];
    const changed = block.warmups.map((item, i) => i === index ? change(item) : item);
    const warmups = changed[index].weight !== block.warmups[index].weight ? positionExtraWarmups(changed) : changed;
    if (liftIndex == null) return { ...workout, warmups };
    const lifts = workout.lifts.map((item, i) => i === liftIndex ? { ...item, warmups } : item);
    return { ...workout, lifts, ...(liftIndex === 0 && workout.warmups && { warmups }) };
  }));
}

function changeWarmupWeight(liftIndex, index, value, reps) {
  updateWarmup(liftIndex, index, item => value == null
    ? restoreOpenWorkoutSetWeight(item) : changeOpenWorkoutSetWeight(item, value, reps));
}

function toggleWarmup(index, skip = false, liftIndex = null) {
  const workout = workouts[selectedIndex];
  const block = liftIndex == null ? workout : workout.lifts[liftIndex];
  const current = block.warmups[index];
  const advance = item => {
    if (skip) return { ...item, done: true, skipped: true };
    if (item.weightLimitUnavailable && item.skipped) return { ...item, skipped: false, done: false };
    return cycleWorkoutSetReps(item);
  };
  const next = advance(current);
  if (next.skipped || !next.done) stopTimer();
  else if (!current.done && index === block.warmups.length - 1 && block.sets?.some(set => !set.done)) {
    startTimer(restTimeSeconds, { workoutNumber: workout.number, index,
      ...(liftIndex == null ? { type: 'warmup' } : { type: 'meetWarmup', liftIndex }) });
  }
  updateWarmup(liftIndex, index, advance);
}

function updateSetCircleTimer(workout, current, next, hasLaterWork, target) {
  if (!current || !next || current === next) return;
  if (next.done && !next.failed && current.done && !current.failed && !current.skipped) return;

  if (next.done && hasLaterWork) {
    startTimer(restTimeSeconds, {
      workoutNumber: workout.number,
      ...target,
      ...(next.failed ? { failed: true } : {}),
    });
  } else {
    stopTimer();
  }
}

function toggleSet(setIndex) {
  const workout = workouts[selectedIndex];
  const set = workout?.sets?.[setIndex];
  updateSetCircleTimer(workout, set, cycleWorkoutSetReps(set),
    hasMoreWorkAfterMainSet(workout, setIndex), { type: 'main', index: setIndex });

  setWorkouts(prev => prev.map((w, index) => index === selectedIndex ? {
    ...w,
    sets: w.sets.map((set, i) => i === setIndex ? cycleWorkoutSetReps(set) : set),
  } : w));
}

function markSetFailed(setIndex) {
  const workout = workouts[selectedIndex];

  if (workout && hasMoreWorkAfterMainSet(workout, setIndex)) {
    startTimer(restTimeSeconds, {
      workoutNumber: workout.number,
      type: 'main',
      index: setIndex,
      failed: true,
    });
  } else {
    stopTimer();
  }

  setWorkouts(prev =>
    prev.map((w, wi) => {
      if (wi !== selectedIndex) return w;

      return {
        ...w,
        sets: w.sets.map((s, si) =>
          si === setIndex ? markOpenWorkoutSetFailed(s) : s
        ),
      };
    })
  );
}


function restoreSetWeight(setIndex) {
  setWorkouts(prev =>
    prev.map((w, wi) =>
      wi !== selectedIndex
        ? w
        : {
            ...w,
            sets: w.sets.map((s, si) =>
              si === setIndex ? restoreOpenWorkoutSetWeight(s) : s
            ),
          }
    )
  );
}

function restoreLiftBlockSetWeight(liftIndex, setIndex) {
  setWorkouts(prev =>
    prev.map((w, wi) => {
      if (wi !== selectedIndex) return w;

      return {
        ...w,
        lifts: (w.lifts || []).map((liftBlock, li) => {
          if (li !== liftIndex) return liftBlock;

          return {
            ...liftBlock,
            sets: w.type === 'meet'
              ? restoreOpenMeetAttemptWeights(liftBlock.sets || [], setIndex)
              : (liftBlock.sets || []).map((s, si) =>
                  si === setIndex ? restoreOpenWorkoutSetWeight(s) : s
                ),
          };
        }),
      };
    })
  );
}

function hasOtherAccessorySets(workout, accIndex, setIndex) {
  return workout?.accessories?.some((group, ai) =>
    group.done?.some((done, si) => !done && (ai !== accIndex || si !== setIndex))
  );
}

function toggleAccessorySet(accIndex, setIndex) {
  const workout = workouts[selectedIndex];
  const accessory = workout?.accessories?.[accIndex];
  if (!accessory) return;

  const next = cycleAccessorySetReps(accessory, setIndex);
  const setState = item => ({
    done: item.done?.[setIndex],
    failed: item.failed?.[setIndex],
    skipped: item.skipped?.[setIndex],
  });
  const hasLaterWork = hasOtherAccessorySets(workout, accIndex, setIndex);
  updateSetCircleTimer(workout, setState(accessory), setState(next), hasLaterWork,
    { type: 'accessory', accIndex, accessoryKey: accessory.key, index: setIndex });

  setWorkouts(prev => prev.map((w, index) => index === selectedIndex ? {
    ...w,
    accessories: w.accessories.map((item, i) => i === accIndex ? cycleAccessorySetReps(item, setIndex) : item),
  } : w));
}

function changeWeight(type, index, val, reps) {
  setWorkouts(prev =>
    prev.map((w, wi) => {
      if (wi !== selectedIndex) return w;

      if (type === 'warmup') {
        return {
          ...w,
          warmups: w.warmups.map((wu, i) => i === index ? { ...wu, weight: val } : wu),
        };
      }

      if (type === 'set') {
        return {
          ...w,
          sets: w.sets.map((s, i) =>
            i === index ? changeOpenWorkoutSetWeight(s, val, reps) : s
          ),
        };
      }

      return w;
    })
  );
}

function toggleCurrentSetWeightLimit(liftIndex, setIndex) {
  setWorkouts(prev => prev.map((workout, index) => {
    if (index !== selectedIndex) return workout;
    const currentSet = Number.isInteger(liftIndex)
      ? workout.lifts?.[liftIndex]?.sets?.[setIndex]
      : workout.sets?.[setIndex];
    if (!currentSet) return workout;
    const disable = !currentSet.weightLimitDisabled;
    const updated = setWorkoutWeightLimitDisabled(workout, liftIndex, setIndex, disable);
    return disable ? updated : applyWorkoutWeightLimits(
      updated, weightLimits, latestLimitBodyWeight(bodyWeights), weightRounding
    );
  }));
}

function hasMoreWorkAfterLiftWarmup(workout, liftIndex, warmupIndex) {
  const liftBlock = workout?.lifts?.[liftIndex];
  if (!liftBlock) return false;

  const hasLaterWarmupsInSameLift = (liftBlock.warmups || []).some((w, wi) =>
    wi > warmupIndex && !w.done
  );

  if (hasLaterWarmupsInSameLift) {
    return false;
  }

  return (liftBlock.sets || []).some(s => !s.done && !s.skipped);
}

function toggleMeetWarmup(liftIndex, warmupIndex, skip = false) {
  const workout = workouts[selectedIndex];
  if (workout?.type === 'training') return toggleWarmup(warmupIndex, skip, liftIndex);
  const currentDone = workout?.lifts?.[liftIndex]?.warmups?.[warmupIndex]?.done;

  if (!skip && !currentDone) {
    if (hasMoreWorkAfterLiftWarmup(workout, liftIndex, warmupIndex)) {
      startTimer(restTimeSeconds, {
        workoutNumber: workout.number,
        type: 'meetWarmup',
        liftIndex,
        index: warmupIndex,
      });
    } else {
      stopTimer();
    }
  } else {
    stopTimer();
  }

  setWorkouts(prev =>
    prev.map((w, wi) => {
      if (wi !== selectedIndex) return w;

      return {
        ...w,
        lifts: w.lifts.map((liftBlock, li) => {
          if (li !== liftIndex) return liftBlock;

          return {
            ...liftBlock,
            warmups: liftBlock.warmups.map((wu, i) =>
              i === warmupIndex ? { ...wu, done: !wu.done, skipped: skip } : wu
            ),
          };
        }),
      };
    })
  );
}

function toggleMeetSet(liftIndex, setIndex) {
  const workout = workouts[selectedIndex];
  const currentSet = workout?.lifts?.[liftIndex]?.sets?.[setIndex];
  if (workout?.type === 'training') {
    updateSetCircleTimer(workout, currentSet, cycleWorkoutSetReps(currentSet),
      hasMoreMeetSets(workout, liftIndex, setIndex), { type: 'meetSet', liftIndex, index: setIndex });
    setWorkouts(prev => prev.map((w, index) => index === selectedIndex ? {
      ...w,
      lifts: w.lifts.map((block, i) => i === liftIndex ? {
        ...block,
        sets: block.sets.map((set, j) => j === setIndex ? cycleWorkoutSetReps(set) : set),
      } : block),
    } : w));
    return;
  }
  const shouldComplete = currentSet && !currentSet.done && !currentSet.skipped;

  if (shouldComplete) {
    if (hasMoreMeetSets(workout, liftIndex, setIndex)) {
      startTimer(restTimeSeconds, {
        workoutNumber: workout.number,
        type: 'meetSet',
        liftIndex,
        index: setIndex,
      });
    } else {
      stopTimer();
    }
  } else {
    stopTimer();
  }

  setWorkouts(prev =>
    prev.map((w, wi) => {
      if (wi !== selectedIndex) return w;

      return {
        ...w,
        lifts: w.lifts.map((liftBlock, li) => {
          if (li !== liftIndex) return liftBlock;

          return {
            ...liftBlock,
            sets: liftBlock.sets.map((s, si) => {
              if (si !== setIndex) return s;

              if (s.failed && !s.skipped) {
                return {
                  ...s,
                  done: true,
                  failed: false,
                  skipped: false,
                  adjustedWeight: null,
                  adjustedFromFailedSet: false,
                  effort: null,
                };
              }

              if (s.skipped) {
                return {
                  ...s,
                  done: false,
                  failed: false,
                  skipped: false,
                  failedAttempts: 0,
                  failedWeight: null,
                  adjustedWeight: null,
                  adjustedFromFailedSet: false,
                  adjustedFromOriginal: false,
                  effort: null,
                };
              }

              return {
                ...s,
                done: !s.done,
                failed: false,
                skipped: false,
                adjustedWeight: s.done ? null : s.adjustedWeight,
                adjustedFromFailedSet: s.done ? false : s.adjustedFromFailedSet,
                effort: s.done ? null : s.effort,
              };
            }),
          };
        }),
      };
    })
  );
}

function markLiftBlockSetFailed(liftIndex, setIndex) {
  const workout = workouts[selectedIndex];

  if (workout && hasMoreMeetSets(workout, liftIndex, setIndex)) {
    startTimer(restTimeSeconds, {
      workoutNumber: workout.number,
      type: 'meetSet',
      liftIndex,
      index: setIndex,
      failed: true,
    });
  } else {
    stopTimer();
  }

  setWorkouts(prev =>
    prev.map((w, wi) => {
      if (wi !== selectedIndex) return w;

      return {
        ...w,
        lifts: (w.lifts || []).map((liftBlock, li) => {
          if (li !== liftIndex) return liftBlock;

          return {
            ...liftBlock,
            sets: (liftBlock.sets || []).map((s, si) =>
              si === setIndex ? markOpenWorkoutSetFailed(s) : s
            ),
          };
        }),
      };
    })
  );
}


// Smart Training and meet day both use lift-block workouts. Their open sets
// share ordinary edit semantics; only meet attempts add strict progression.
function changeLiftBlockSetWeight(liftIndex, setIndex, val, reps) {
  setWorkouts(prev =>
    prev.map((w, wi) => {
      if (wi !== selectedIndex) return w;

      return {
        ...w,
        lifts: w.lifts.map((liftBlock, li) => {
          if (li !== liftIndex) return liftBlock;

          return {
            ...liftBlock,
            sets: w.type === 'meet'
              ? changeOpenMeetAttemptWeights(liftBlock.sets || [], setIndex, val)
              : (liftBlock.sets || []).map((set, index) =>
                  index === setIndex
                    ? changeOpenWorkoutSetWeight(set, val, reps)
                    : set
                ),
          };
        }),
      };
    })
  );
}



function markAccessorySetFailed(accIndex, setIndex) {
  const workout = workouts[selectedIndex];

  const hasLaterAccessoryWork = hasOtherAccessorySets(workout, accIndex, setIndex);
  if (workout && hasLaterAccessoryWork) {
    startTimer(restTimeSeconds, {
      workoutNumber: workout.number,
      type: 'accessory',
      accessoryKey: workout.accessories[accIndex].key,
      accIndex,
      index: setIndex,
    });
  } else {
    stopTimer();
  }

  setWorkouts(prev =>
    prev.map((w, wi) => {
      if (wi !== selectedIndex) return w;

      return {
        ...w,
        accessories: (w.accessories || []).map((a, ai) => {
          if (ai !== accIndex) return a;
          return markOpenAccessorySetFailed(a, setIndex);
        }),
      };
    })
  );
}


function restoreAccessoryWeight(accIndex, setIndex) {
  setWorkouts(prev =>
    prev.map((w, wi) => {
      if (wi !== selectedIndex) return w;

      return {
        ...w,
        accessories: w.accessories.map((a, ai) => {
          if (ai !== accIndex) return a;
          return restoreOpenAccessorySetWeight(a, setIndex);
        }),
      };
    })
  );
}

function changeAccessoryWeight(accIndex, setIndex, val, reps) {
  setWorkouts(prev =>
    prev.map((w, wi) => {
      if (wi !== selectedIndex) return w;

      return {
        ...w,
        accessories: w.accessories.map((a, ai) => {
          if (ai !== accIndex) return a;
          return changeOpenAccessorySetWeight(a, setIndex, val, reps);
        }),
      };
    })
  );
}

  function toggleCooldownItem(index, skip = false) {
    setWorkouts(prev =>
      prev.map((w, wi) => {
        if (wi !== selectedIndex) return w;

        const cooldownItems = (w.cooldownItems && w.cooldownItems.length > 0)
          ? w.cooldownItems
          : generateCooldownItems();

        return {
          ...w,
          cooldownItems: cooldownItems.map((item, i) =>
            i === index ? toggleChecklistItem(item, skip) : item
          ),
        };
      })
    );
  }

  function changeProgramProfile(nextProfile) {
    const normalizedProfile = normalizeProgramProfile(nextProfile);
    const settings = settingsForProgramProfile(normalizedProfile);

    setProgramProfile(normalizedProfile);
    setAccessoryMode(settings.accessoryMode);
    setPreparationMode(settings.preparationMode);
    setSquatVariant(settings.squatVariant);
    setBenchPressVariant(settings.benchPressVariant);
    setDeadliftVariant(settings.deadliftVariant);
    setCooldownMode(normalizeCooldownMode(settings.cooldownMode ?? settings.includeCooldown));
  }

  function applyProgramSettings(settings = {}) {
    setProgramProfile(normalizeProgramProfile(settings.programProfile));
    setAccessoryMode(normalizeAccessoryMode(settings.accessoryMode));
    setPreparationMode(normalizePreparationMode(settings.preparationMode));
    setCooldownMode(normalizeCooldownMode(settings.cooldownMode));
    setSquatVariant(normalizeSquatVariant(settings.squatVariant));
    setBenchPressVariant(normalizeBenchPressVariant(settings.benchPressVariant));
    setDeadliftVariant(normalizeDeadliftVariant(settings.deadliftVariant));
  }

  function buildRegeneratedSmartWorkoutsAfterCompletion({
    nextHistory,
    finishedWorkout,
    nextWorkoutIndex,
    nextPrs = prs,
    nextOneRMs = oneRMs,
    nextAccessoryPRs = accessoryPRs,
  }) {
    const loadMaxes = resolveEstimatedOneRMs({ prs: nextPrs, oneRMs: nextOneRMs, history: nextHistory });

    return regenerateSmartWorkoutsAfterCompletion({
      workouts,
      finishedWorkout,
      completedIndex: selectedIndex,
      nextHistory,
      currentCycle,
      nextWorkoutIndex,
      generationOptions: {
        programProfile,
        squat: loadMaxes.Squat,
        bench: loadMaxes.Bench,
        deadlift: loadMaxes.Deadlift,
        accessoryMode,
        accessoryPRs: nextAccessoryPRs,
        preparationMode,
        workoutSetup,
        weightRounding,
        weightLimits,
        bodyWeights,
        trainingFocus,
        // Computed fresh from nextPrs/nextHistory (not the render-time
        // athleteLevel const) since this runs right after a workout
        // completion, before React has re-rendered with the new state.
        athleteLevel: getAthleteLevel({
          prs: nextPrs,
          history: nextHistory,
          bodyWeights,
          strengthRatioMaxes,
        }),
        deadliftVariant,
        benchPressVariant,
        squatVariant,
        cooldownMode,
        meetPlannerAttempts,
        oneRMs: nextOneRMs,
        idealRouteEnabled: isSmartIdealRouteEnabled({
          currentCycle,
          startCycle: smartIdealRouteStartCycle,
        }),
      },
    });
  }

  function attachMilestoneCelebration({
    finishedWorkout,
    nextHistory,
    nextPrs,
    nextOneRMs,
  }) {
    const celebration = buildMilestoneCelebration({
      before: {
        history,
        prs,
        oneRMs,
        bodyWeights,
        strengthRatioMaxes,
      },
      after: {
        history: nextHistory,
        prs: nextPrs,
        oneRMs: nextOneRMs,
        bodyWeights,
        strengthRatioMaxes,
      },
      completionId: `${currentCycle}:${finishedWorkout.number}:${finishedWorkout.completedAt}`,
    });

    if (celebration) {
      finishedWorkout.milestoneCelebration = celebration;
      setActiveMilestoneCelebration(celebration);
    }

    return celebration;
  }

  function rememberCompletedSmartGeneration({
    nextHistory,
    nextPrs,
    nextOneRMs,
    nextAccessoryPRs,
    nextCurrentIndex,
  }) {
    if (!isSmartTrainingModel(trainingModel)) return;

    completedSmartGenerationRef.current = {
      history: nextHistory,
      prs: nextPrs,
      oneRMs: nextOneRMs,
      accessoryPRs: nextAccessoryPRs,
      currentIndex: nextCurrentIndex,
      currentCycle,
    };
  }

  function completeWorkout(workoutEffortOverride = null) {
    const baseWorkout = workouts[selectedIndex];
    const workoutEffort = resolveWorkoutEffortForCompletion(
      baseWorkout,
      workoutEffortOverride
    );

    if (!baseWorkout || !workoutEffort) {
      setShowWorkoutEffortPrompt(true);
      return;
    }

    const workout = {
      ...baseWorkout,
      workoutEffort,
      ...(workoutEffortOverride && { workoutEffortManuallyChosen: true }),
    };

    setShowWorkoutEffortPrompt(false);
    setActiveMilestoneCelebration(null);
    stopTimer();

    const finishedWorkout = finishVariants(JSON.parse(JSON.stringify(workout)));
    delete finishedWorkout.smartReturnBaseline;
    finishedWorkout.completed = true;
    finishedWorkout.completedAt = new Date().toISOString();
    const nextAccessoryPRs = mergeAccessoryPrsFromWorkout(
      accessoryPRs,
      finishedWorkout
    );
    if (nextAccessoryPRs !== accessoryPRs) {
      setAccessoryPRs(nextAccessoryPRs);
    }

    const completedSmartDayType = isSmartTrainingModel(trainingModel)
      ? finishedWorkout.smartDayType || (
        finishedWorkout.type === 'rest'
          ? SMART_DAY_TYPES.RECOVERY
          : finishedWorkout.type === 'meet'
            ? SMART_DAY_TYPES.MEET
            : SMART_DAY_TYPES.TRAINING
      )
      : null;

    const completedSmartDecisionSummary = isSmartTrainingModel(trainingModel)
      ? finishedWorkout.smartDecisionSummary || null
      : null;

    const completedFailedOrSkippedSetCount = countFailedOrSkippedSetsFromSnapshot(finishedWorkout);
    let completedTrainingHistory = null;
    let completedTrainingPrs = prs;
    let completedTrainingOneRMs = oneRMs;

    if (workout.type === 'rest') {
      const restWorkoutEffort = finishedWorkout.workoutEffort || 'easy';

      finishedWorkout.completedSummary = {
        type: 'rest',
        bodyWeight: latestBodyWeight,
      };
      setCompletedSummary(finishedWorkout.completedSummary);

      const nextHistory = [
        ...history.filter(entry => !(
          Number(entry.cycle) === Number(currentCycle) &&
          Number(entry.workoutNumber) === Number(workout.number) &&
          entry.restDay
        )),
        {
          workoutNumber: workout.number,
          cycle: currentCycle,
          smartDayType: isSmartTrainingModel(trainingModel)
            ? (finishedWorkout.type === 'rest' ? SMART_DAY_TYPES.RECOVERY : SMART_DAY_TYPES.TRAINING)
            : null,
          restDay: true,
          completionOnly: true,
          date: new Date().toLocaleDateString('nl-NL'),
          workoutEffort: restWorkoutEffort,
          failedOrSkippedSetCount: completedFailedOrSkippedSetCount,
          smartDecisionSummary: completedSmartDecisionSummary,
          workoutSnapshot: {
            ...finishedWorkout,
            workoutEffort: restWorkoutEffort,
          },
        },
      ];

      attachMilestoneCelebration({
        finishedWorkout,
        nextHistory,
        nextPrs: prs,
        nextOneRMs: oneRMs,
      });

      setHistory(nextHistory);
      const smartCycleCompleteAfterRest = isSmartTrainingModel(trainingModel)
        ? isSmartCycleCompleteAfterHistory(nextHistory, currentCycle)
        : false;
      setShowNewCycle(smartCycleCompleteAfterRest);

      const nextWorkoutIndex = smartCycleCompleteAfterRest
        ? selectedIndex
        : isSmartTrainingModel(trainingModel)
          ? selectedIndex + 1
          : Math.min(selectedIndex + 1, workouts.length - 1);
      const nextCurrentWorkoutIndex = isSmartTrainingModel(trainingModel)
        ? smartCycleCompleteAfterRest
          ? selectedIndex
          : Math.max(currentIndex, nextWorkoutIndex)
        : selectedIndex === currentIndex
          ? nextWorkoutIndex
          : currentIndex;

      rememberCompletedSmartGeneration({
        nextHistory,
        nextPrs: prs,
        nextOneRMs: oneRMs,
        nextAccessoryPRs,
        nextCurrentIndex: nextCurrentWorkoutIndex,
      });

      setWorkouts(
        isSmartTrainingModel(trainingModel) && !smartCycleCompleteAfterRest
          ? buildRegeneratedSmartWorkoutsAfterCompletion({
            nextHistory,
            finishedWorkout,
            nextWorkoutIndex,
            nextAccessoryPRs,
          })
          : workouts.map((item, index) =>
            index === selectedIndex ? finishedWorkout : item
          )
      );

      setCompletedWorkout({
        ...finishedWorkout,
        workoutEffort: null,
        hideWorkoutEffort: true,
      });
      setCompletedWorkoutIndex(selectedIndex);

      if (isSmartTrainingModel(trainingModel)) {
        setCurrentWorkoutIndex(nextCurrentWorkoutIndex);
      } else if (selectedIndex === currentIndex) {
        setCurrentWorkoutIndex(nextWorkoutIndex);
      }
      setSelectedIndex(nextWorkoutIndex);
      setScreen('completed');

      return;
    }

    if (workout.type === 'training' && (finishedWorkout.lifts || []).length > 0) {
      const primaryLiftBlock = finishedWorkout.lifts[0];

      finishedWorkout.lift = primaryLiftBlock.lift;
      finishedWorkout.prepItems = Array.isArray(finishedWorkout.prepItems)
        ? finishedWorkout.prepItems
        : (primaryLiftBlock.prepItems || []);
      finishedWorkout.warmups = primaryLiftBlock.warmups || [];
      finishedWorkout.sets = primaryLiftBlock.sets || [];
    }

    if (workout.type === 'meet') {
  const today = new Date().toLocaleDateString('nl-NL');

  const results = (workout.lifts || []).map(liftBlock => {
    const sets = (liftBlock.sets || []).filter(s => s.done && !s.failed && !s.skipped);

    const topSet = sets.length
      ? sets.reduce(
          (best, s) =>
            epley(Number(s.weight) || 0, Number(s.reps) || 0) >
            epley(Number(best.weight) || 0, Number(best.reps) || 0)
              ? s
              : best,
          sets[0]
        )
      : null;

    const oneRMToday = getActualOneRMFromSets(sets);

    const e1RMToday = sets.length
      ? roundE1RM(oneRMToday)
      : 0;

    const previousLiftHistory = history.filter(h =>
      h.lift === liftBlock.lift &&
      !(h.cycle === currentCycle && h.workoutNumber === workout.number)
    );

    const previousBestE1RM = Math.max(
      Number(prs[liftBlock.lift]) || 0,
      ...previousLiftHistory.map(h => getHistoryMaxCandidates(h).e1rm || 0)
    );

    const previousBest1RM = Number(oneRMs?.[liftBlock.lift]) || Math.max(
      0,
      ...previousLiftHistory.map(h => getHistoryMaxCandidates(h).oneRM || 0)
    );

    return {
      lift: liftBlock.lift,
      oneRMToday,
      e1RMToday,
      previousBest1RM,
      previousBestE1RM,
      best1RM: Math.max(previousBest1RM, oneRMToday),
      bestE1RM: Math.max(previousBestE1RM, e1RMToday),
      is1RMPR: oneRMToday > previousBest1RM,
      isE1RMPR: e1RMToday > previousBestE1RM,
      topSet,
    };
  });

  const primaryResult = results[0];

  const nextCompletedSummary = {
    type: workout.type === 'meet' ? 'meet' : 'multiTraining',
    results,
    lift: primaryResult?.lift,
    oneRMToday: primaryResult?.oneRMToday || 0,
    e1RMToday: primaryResult?.e1RMToday || 0,
    previousBest1RM: primaryResult?.previousBest1RM || 0,
    previousBestE1RM: primaryResult?.previousBestE1RM || 0,
    best1RM: primaryResult?.best1RM || 0,
    bestE1RM: primaryResult?.bestE1RM || 0,
    is1RMPR: !!primaryResult?.is1RMPR,
    isE1RMPR: !!primaryResult?.isE1RMPR,
    topSet: primaryResult?.topSet || null,
    bodyWeight: latestBodyWeight,
  };

  finishedWorkout.completedSummary = nextCompletedSummary;
  setCompletedSummary(nextCompletedSummary);

    const withoutCurrentMeet = history.filter(
    h => !(Number(h.cycle) === Number(currentCycle) && Number(h.workoutNumber) === Number(workout.number))
  );

  const newEntries = results.map(result => ({
    workoutNumber: workout.number,
    cycle: currentCycle,
    smartDayType: completedSmartDayType,
    lift: result.lift,
    topWeight: result.oneRMToday,
    topReps: 1,
    oneRMToday: result.oneRMToday,
    e1rm: result.e1RMToday,
    date: today,
    workoutEffort: finishedWorkout.workoutEffort,
    failedOrSkippedSetCount: completedFailedOrSkippedSetCount,
    smartDecisionSummary: completedSmartDecisionSummary,
    workoutSnapshot: finishedWorkout,
  }));

  const nextHistory = [...withoutCurrentMeet, ...newEntries];

  const nextPrs = mergeHigherPrs(
    prs,
    calculatePrsFromHistory(nextHistory)
  );
  const nextOneRMs = mergeHigherOneRMs(
    oneRMs,
    calculateActualOneRMsFromHistory(nextHistory)
  );
  attachMilestoneCelebration({
    finishedWorkout,
    nextHistory,
    nextPrs,
    nextOneRMs,
  });
  setHistory(nextHistory);
  setPrs(nextPrs);
  setOneRMs(nextOneRMs);

  setCompletedWorkout(finishedWorkout);
  setCompletedWorkoutIndex(selectedIndex);
  const smartCycleCompleteAfterMeet = isSmartTrainingModel(trainingModel)
    ? isSmartCycleCompleteAfterHistory(nextHistory, currentCycle)
    : workout.type === 'meet';
  const nextWorkoutIndex = smartCycleCompleteAfterMeet
    ? selectedIndex
    : isSmartTrainingModel(trainingModel)
      ? selectedIndex + 1
      : Math.min(selectedIndex + 1, workouts.length - 1);
  const nextCurrentWorkoutIndex = isSmartTrainingModel(trainingModel)
    ? smartCycleCompleteAfterMeet
      ? selectedIndex
      : Math.max(currentIndex, nextWorkoutIndex)
    : selectedIndex === currentIndex
      ? nextWorkoutIndex
      : currentIndex;

  rememberCompletedSmartGeneration({
    nextHistory,
    nextPrs,
    nextOneRMs,
    nextAccessoryPRs,
    nextCurrentIndex: nextCurrentWorkoutIndex,
  });

  setWorkouts(
    isSmartTrainingModel(trainingModel) && !smartCycleCompleteAfterMeet
      ? buildRegeneratedSmartWorkoutsAfterCompletion({
        nextHistory,
        finishedWorkout,
        nextWorkoutIndex,
        nextPrs,
        nextOneRMs,
        nextAccessoryPRs,
      })
      : workouts.map((item, index) =>
        index === selectedIndex ? finishedWorkout : item
      )
  );
  if (isSmartTrainingModel(trainingModel)) {
    setCurrentWorkoutIndex(nextCurrentWorkoutIndex);
  } else if (selectedIndex === currentIndex) {
    setCurrentWorkoutIndex(nextWorkoutIndex);
  }
  setSelectedIndex(nextWorkoutIndex);
  setShowNewCycle(smartCycleCompleteAfterMeet);
  setScreen('completed');

  return;

}

    if (workout.type === 'training' && (workout.lifts || []).length > 0) {
      const today = new Date().toLocaleDateString('nl-NL');

      const results = (workout.lifts || []).map(liftBlock => {
        const trackStrength = shouldTrackLiftBlockStrength(liftBlock, benchPressVariant);
        const sets = trackStrength
          ? (liftBlock.sets || []).filter(s => s.done && !s.failed && !s.skipped)
          : [];

        const topSet = sets.length
          ? sets.reduce(
              (best, s) =>
                epley(Number(s.weight) || 0, Number(s.reps) || 0) >
                epley(Number(best.weight) || 0, Number(best.reps) || 0)
                  ? s
                  : best,
              sets[0]
            )
          : null;

        const oneRMToday = getTopWeightFromSets(sets);

        const e1RMToday = sets.length
          ? roundE1RM(Math.max(...sets.map(s => epley(Number(s.weight) || 0, Number(s.reps) || 0))))
          : 0;

        const previousLiftHistory = history.filter(h =>
          h.lift === liftBlock.lift &&
          !(h.cycle === currentCycle && h.workoutNumber === workout.number)
        );

        const previousBestE1RM = Math.max(
          Number(prs[liftBlock.lift]) || 0,
          ...previousLiftHistory.map(h => getHistoryMaxCandidates(h).e1rm || 0)
        );

        const previousBest1RM = Number(oneRMs?.[liftBlock.lift]) || Math.max(
          0,
          ...previousLiftHistory.map(h => getHistoryMaxCandidates(h).oneRM || 0)
        );

        return {
          lift: liftBlock.lift,
          trackStrength,
          oneRMToday,
          e1RMToday,
          previousBest1RM,
          previousBestE1RM,
          best1RM: Math.max(previousBest1RM, oneRMToday),
          bestE1RM: Math.max(previousBestE1RM, e1RMToday),
          is1RMPR: oneRMToday > previousBest1RM,
          isE1RMPR: e1RMToday > previousBestE1RM,
          topSet,
        };
      });

      const primaryResult = results.find(result => result.trackStrength !== false);

      const nextCompletedSummary = {
        type: 'multiTraining',
        results,
        lift: primaryResult?.lift,
        oneRMToday: primaryResult?.oneRMToday || 0,
        e1RMToday: primaryResult?.e1RMToday || 0,
        previousBest1RM: primaryResult?.previousBest1RM || 0,
        previousBestE1RM: primaryResult?.previousBestE1RM || 0,
        best1RM: primaryResult?.best1RM || 0,
        bestE1RM: primaryResult?.bestE1RM || 0,
        is1RMPR: !!primaryResult?.is1RMPR,
        isE1RMPR: !!primaryResult?.isE1RMPR,
        topSet: primaryResult?.topSet || null,
        bodyWeight: latestBodyWeight,
      };

      finishedWorkout.completedSummary = nextCompletedSummary;
      setCompletedSummary(nextCompletedSummary);

      const withoutCurrentWorkout = history.filter(
        h => !(h.cycle === currentCycle && h.workoutNumber === workout.number)
      );

      const newEntries = results.map(result => ({
        completionOnly: result.trackStrength === false,
        workoutNumber: workout.number,
        cycle: currentCycle,
        smartDayType: completedSmartDayType,
        smartDecisionSummary: completedSmartDecisionSummary,
        failedOrSkippedSetCount: completedFailedOrSkippedSetCount,
        lift: result.lift,
        topWeight: result.trackStrength === false
          ? 0
          : Number(result.topSet?.weight) || 0,
        topReps: result.trackStrength === false ? 0 : (result.topSet?.reps || 0),
        oneRMToday: result.trackStrength === false ? 0 : result.oneRMToday,
        e1rm: result.trackStrength === false ? 0 : result.e1RMToday,
        date: today,
        workoutEffort: finishedWorkout.workoutEffort,
        workoutSnapshot: finishedWorkout,
      }));

      const nextHistory = [...withoutCurrentWorkout, ...newEntries];
      const nextPrs = mergeHigherPrs(
        prs,
        calculatePrsFromHistory(nextHistory)
      );
      const nextOneRMs = mergeHigherOneRMs(
        oneRMs,
        calculateActualOneRMsFromHistory(nextHistory)
      );

      attachMilestoneCelebration({
        finishedWorkout,
        nextHistory,
        nextPrs,
        nextOneRMs,
      });

      completedTrainingHistory = nextHistory;
      completedTrainingPrs = nextPrs;
      completedTrainingOneRMs = nextOneRMs;
      setHistory(nextHistory);
      setPrs(nextPrs);
      setOneRMs(nextOneRMs);
    }


    if (isFlatLegacyTrainingWorkout(workout) && LIFT_ORDER.includes(workout.lift) && !shouldTrackWorkoutStrength(workout.lift, benchPressVariant)) {
  finishedWorkout.completedSummary = null;
  setCompletedSummary(null);

  setHistory(prev => {
    const withoutCurrent = prev.filter(
      h => !(Number(h.cycle) === Number(currentCycle) && Number(h.workoutNumber) === Number(workout.number) && h.lift === workout.lift)
    );

    return [
      ...withoutCurrent,
      {
        workoutNumber: workout.number,
        cycle: currentCycle,
        smartDayType: completedSmartDayType,
        smartDecisionSummary: completedSmartDecisionSummary,
        failedOrSkippedSetCount: completedFailedOrSkippedSetCount,
        lift: workout.lift,
        topWeight: 0,
        topReps: 0,
        e1rm: 0,
        date: new Date().toLocaleDateString('nl-NL'),
        workoutEffort: finishedWorkout.workoutEffort,
        workoutSnapshot: finishedWorkout,
        completionOnly: true,
      },
    ];
  });
}

if (isFlatLegacyTrainingWorkout(workout) && LIFT_ORDER.includes(workout.lift) && shouldTrackWorkoutStrength(workout.lift, benchPressVariant)) {
    const sets = (workout.sets || []).filter(s => s.done && !s.failed && !s.skipped);

if (sets.length > 0) {

const topSet = sets.reduce(
  (best, s) => epley(s.weight, s.reps) > epley(best.weight, best.reps) ? s : best,
  sets[0]
);

const oneRMToday = getTopWeightFromSets(sets);

const e1RMToday = sets.length
  ? roundE1RM(Math.max(...sets.map(s => epley(Number(s.weight) || 0, Number(s.reps) || 0))))
  : 0;

const previousBestE1RM = prs[workout.lift] || 0;

const previousBest1RM = Number(oneRMs?.[workout.lift]) || Math.max(
  0,
  ...history
    .filter(h => h.lift === workout.lift)
    .map(h => getHistoryMaxCandidates(h).oneRM || 0)
);

const is1RMPR = oneRMToday > previousBest1RM;
const isE1RMPR = e1RMToday > previousBestE1RM;

const best1RM = Math.max(previousBest1RM, oneRMToday);
const bestE1RM = Math.max(previousBestE1RM, e1RMToday);

const nextCompletedSummary = {
  type: 'training',
  results: [{
    lift: workout.lift,
    trackStrength: true,
    oneRMToday,
    e1RMToday,
    previousBest1RM,
    previousBestE1RM,
    best1RM,
    bestE1RM,
    is1RMPR,
    isE1RMPR,
    topSet,
  }],
  lift: workout.lift,
  oneRMToday,
  e1RMToday,
  previousBest1RM,
  previousBestE1RM,
  best1RM,
  bestE1RM,
  is1RMPR,
  isE1RMPR,
  topSet,
  bodyWeight: latestBodyWeight,
};

finishedWorkout.completedSummary = nextCompletedSummary;
setCompletedSummary(nextCompletedSummary);

const nextPrs = e1RMToday > (Number(prs[workout.lift]) || 0)
  ? { ...prs, [workout.lift]: e1RMToday }
  : prs;
setPrs(nextPrs);
  setOneRMs(prev => mergeHigherOneRMs(prev, {
    [workout.lift]: oneRMToday,
  }));

const existingIndex = history.findIndex(
    h => Number(h.cycle) === Number(currentCycle) && Number(h.workoutNumber) === Number(workout.number) && h.lift === workout.lift
  );

  const newEntry = {
    workoutNumber: workout.number,
    cycle: currentCycle,
    smartDayType: isSmartTrainingModel(trainingModel)
      ? (finishedWorkout.type === 'rest'
        ? SMART_DAY_TYPES.RECOVERY
        : finishedWorkout.type === 'meet'
          ? SMART_DAY_TYPES.MEET
          : SMART_DAY_TYPES.TRAINING)
      : null,
    lift: workout.lift,
    topWeight: Number(topSet?.weight) || 0,
    topReps: Number(topSet?.reps) || 0,
    oneRMToday,
    e1rm: e1RMToday,
    date: new Date().toLocaleDateString('nl-NL'),
    workoutEffort: finishedWorkout.workoutEffort,
    failedOrSkippedSetCount: completedFailedOrSkippedSetCount,
    smartDecisionSummary: completedSmartDecisionSummary,
    workoutSnapshot: finishedWorkout,
  };

let nextHistory;
  if (existingIndex !== -1) {
    const updated = [...history];
    updated[existingIndex] = newEntry;
    nextHistory = updated;
  } else {
    nextHistory = [...history, newEntry];
  }

const milestoneOneRMs = mergeHigherOneRMs(
  oneRMs,
  calculateActualOneRMsFromHistory(nextHistory)
);
attachMilestoneCelebration({
  finishedWorkout,
  nextHistory,
  nextPrs,
  nextOneRMs: milestoneOneRMs,
});
setHistory(nextHistory);
}
}

  const nextWorkoutIndex = isSmartTrainingModel(trainingModel)
    ? selectedIndex + 1
    : Math.min(selectedIndex + 1, workouts.length - 1);
  const nextCurrentWorkoutIndex = isSmartTrainingModel(trainingModel)
    ? Math.max(currentIndex, nextWorkoutIndex)
    : selectedIndex === currentIndex
      ? nextWorkoutIndex
      : currentIndex;

  if (completedTrainingHistory) {
    rememberCompletedSmartGeneration({
      nextHistory: completedTrainingHistory,
      nextPrs: completedTrainingPrs,
      nextOneRMs: completedTrainingOneRMs,
      nextAccessoryPRs,
      nextCurrentIndex: nextCurrentWorkoutIndex,
    });
  }

  setWorkouts(
    isSmartTrainingModel(trainingModel) && completedTrainingHistory
      ? buildRegeneratedSmartWorkoutsAfterCompletion({
        nextHistory: completedTrainingHistory,
        finishedWorkout,
        nextWorkoutIndex,
        nextPrs: completedTrainingPrs,
        nextOneRMs: completedTrainingOneRMs,
        nextAccessoryPRs,
      })
      : workouts.map((item, index) =>
        index === selectedIndex ? finishedWorkout : item
      )
  );

  if (firstTips) changeFirstTips(false);
  queuePlayReview(history, currentCycle, finishedWorkout);
  setCompletedWorkout(finishedWorkout);
  setCompletedWorkoutIndex(selectedIndex);

  if (isSmartTrainingModel(trainingModel)) {
    setCurrentWorkoutIndex(nextCurrentWorkoutIndex);
  } else if (selectedIndex === currentIndex) {
    setCurrentWorkoutIndex(nextWorkoutIndex);
  }
  setSelectedIndex(nextWorkoutIndex);

  setScreen('completed');
}

if (showLaunchSplash) {
  return (
    <div style={{
      position: 'fixed',
      inset: 0,
      width: '100vw',
      height: '100dvh',
      minHeight: '100dvh',
      boxSizing: 'border-box',
      background: '#000000',
      color: THEME.text,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: 18,
      overflow: 'hidden',
      overscrollBehavior: 'none',
      touchAction: 'none',
      zIndex: 9999
    }}>
      <div className="kelani-launch-art">
        <img className="kelani-launch-mark" src="/kelani-wordmark.png" alt={t.appName} />
      </div>
    </div>
  );
}

const __kelaniSmartDebug = () => {
    const data = readProfile(localStorage) || {};
    const workouts = data.inProgress?.workouts || [];
    const currentIndex = data.inProgress?.currentIndex ?? 0;
    const selectedIndex = data.inProgress?.selectedIndex ?? currentIndex;
    const currentWorkout = workouts[currentIndex] || null;
    const selectedWorkout = workouts[selectedIndex] || null;

    const summarizeSet = set => ({
      labelKey: set.labelKey,
      reps: set.reps,
      weight: set.weight,
      pct: set.pct,
      done: set.done,
      failed: set.failed,
      skipped: set.skipped,
    });

    const summarizeLift = lift => ({
      lift: lift.lift,
      warmups: (lift.warmups || []).map(warmup => ({
        reps: warmup.reps,
        weight: warmup.weight,
        done: warmup.done,
      })),
      setCount: (lift.sets || []).length,
      sets: (lift.sets || []).map(summarizeSet),
    });

    const summarizeWorkout = workout => workout ? ({
      number: workout.number,
      type: workout.type,
      lift: workout.lift,
      smartDayType: workout.smartDayType,
      smartOverride: workout.smartOverride,
      idealRoute: workout.smartIdealRoute || null,
      reason: workout.smartDecisionSummary?.reason,
      readiness: workout.smartDecisionSummary?.readiness || null,
      autoregulated: Boolean(workout.smartAutoregulatedTraining),
      adjustedLifts: workout.smartTrainingAdjustedLifts || [],
      loadFactor: workout.smartTrainingLoadFactor,
      volumeCap: workout.smartTrainingVolumeCap,
      autoregulationByLift: workout.smartTrainingAutoregulationByLift || null,
      deloadSelection: workout.smartDeloadSelectionSummary || null,
      deloadByLift: workout.smartDeloadByLift || null,
      trainingSelection: workout.smartTrainingSelectionSummary || null,
      warmups: (workout.warmups || []).map(warmup => ({
        reps: warmup.reps,
        weight: warmup.weight,
        done: warmup.done,
      })),
      sets: (workout.sets || []).map(summarizeSet),
      lifts: (workout.lifts || []).map(summarizeLift),
    }) : null;

    const resolvedTrainingModel = data.trainingModel || localStorage.getItem('trainingModel');
    const resolvedCurrentCycle = data.currentCycle || 1;
    const smartCycleCompleteFromHistory = isSmartTrainingModel(resolvedTrainingModel)
      ? isSmartCycleCompleteAfterHistory(data.history || [], resolvedCurrentCycle)
      : false;

    return {
      trainingModel: resolvedTrainingModel,
      currentCycle: resolvedCurrentCycle,
      showNewCycle: Boolean(showNewCycle),
      smartCycleCompleteFromHistory,
      currentIndex,
      selectedIndex,
      currentWorkout: summarizeWorkout(currentWorkout),
      selectedWorkout: summarizeWorkout(selectedWorkout),
      visibleCount: workouts.filter(workout => workout.smartVisible !== false).length,
      visibleWorkouts: workouts
        .filter(workout => workout.smartVisible !== false)
        .map(summarizeWorkout),
      history: (data.history || []).map(entry => ({
        workoutNumber: entry.workoutNumber,
        cycle: entry.cycle,
        lift: entry.lift,
        restDay: entry.restDay,
        smartDayType: entry.smartDayType,
        workoutEffort: entry.workoutEffort,
        failedOrSkippedSetCount: entry.failedOrSkippedSetCount,
      })),
    };
};

const __kelaniSmartPreviewNextDay = (options = {}) => {
    const data = readProfile(localStorage) || {};
    const inProgress = data.inProgress || {};
    const workouts = inProgress.workouts || [];
    const currentCycle = Number(data.currentCycle) || 1;
    const currentIndex = inProgress.currentIndex ?? inProgress.selectedIndex ?? 0;
    const currentWorkout = workouts[currentIndex];

    if (!currentWorkout) {
      return { ok: false, reason: 'current-workout-not-found' };
    }

    let effort = options.effort || currentWorkout.workoutEffort || 'good';
    const failedByLift = options.failedByLift || {};
    const smartDayType = options.smartDayType || currentWorkout.smartDayType || (
      currentWorkout.type === 'meet'
        ? SMART_DAY_TYPES.MEET
        : currentWorkout.type === 'rest'
          ? SMART_DAY_TYPES.RECOVERY
          : SMART_DAY_TYPES.TRAINING
    );

    const today = new Date().toLocaleDateString('nl-NL');
    const snapshot = {
      ...currentWorkout,
      workoutEffort: effort,
      smartDayType,
      lifts: (currentWorkout.lifts || []).map(liftBlock => {
        const failedCount = Number(failedByLift[liftBlock.lift]) || 0;
        let remainingFailures = failedCount;

        return {
          ...liftBlock,
          sets: (liftBlock.sets || []).map(set => {
            if (remainingFailures > 0) {
              remainingFailures -= 1;
              return {
                ...set,
                done: true,
                failed: true,
                skipped: false,
              };
            }

            return {
              ...set,
              done: true,
              failed: false,
              skipped: false,
            };
          }),
        };
      }),
    };
    effort = resolveWorkoutEffortForCompletion(snapshot, effort);
    snapshot.workoutEffort = effort;

    const previewEntries = (currentWorkout.lifts || []).length > 0
      ? (snapshot.lifts || []).map(liftBlock => {
        const successfulSets = (liftBlock.sets || []).filter(set =>
          set.done && !set.failed && !set.skipped
        );
        const topWeight = successfulSets.length
          ? Math.max(...successfulSets.map(set => Number(set.weight) || 0))
          : 0;
        const topSet = successfulSets.find(set => Number(set.weight) === topWeight) || successfulSets[0] || null;
        const e1rm = successfulSets.length
          ? roundE1RM(Math.max(...successfulSets.map(set => epley(Number(set.weight) || 0, Number(set.reps) || 0))))
          : 0;

        return {
          workoutNumber: currentWorkout.number,
          cycle: currentCycle,
          smartDayType,
          lift: liftBlock.lift,
          topWeight,
          topReps: Number(topSet?.reps) || 0,
          e1rm,
          date: today,
          workoutEffort: effort,
          failedOrSkippedSetCount: Object.values(failedByLift).reduce((total, value) =>
            total + (Number(value) || 0),
            0
          ),
          smartDecisionSummary: currentWorkout.smartDecisionSummary || null,
          workoutSnapshot: snapshot,
        };
      })
      : [{
        workoutNumber: currentWorkout.number,
        cycle: currentCycle,
        smartDayType,
        restDay: currentWorkout.type === 'rest',
        completionOnly: true,
        date: today,
        workoutEffort: effort,
        failedOrSkippedSetCount: Object.values(failedByLift).reduce((total, value) =>
          total + (Number(value) || 0),
          0
        ),
        smartDecisionSummary: currentWorkout.smartDecisionSummary || null,
        workoutSnapshot: snapshot,
      }];

    const nextHistory = [
      ...(data.history || []).filter(entry =>
        !(
          Number(entry.cycle) === Number(currentCycle) &&
          Number(entry.workoutNumber) === Number(currentWorkout.number)
        )
      ),
      ...previewEntries,
    ];

    const nextCurrentIndex = currentIndex + 1;
    const previewOneRMs = deriveOneRMs({
      savedOneRMs: data.oneRMs,
      stateVersion: data.oneRMStateVersion,
      prs: data.prs,
      history: nextHistory,
    });
    const generated = generateWorkoutsForTrainingModel(data.trainingModel || TRAINING_MODELS.SMART, {
      programProfile: data.programProfile,
      weightRounding: resolveStoredWeightRounding(data),
      workoutSetup: normalizeWorkoutSetup(data.workoutSetup, data),
      weightLimits: normalizeWeightLimits(data.weightLimits),
      bodyWeights: normalizeBodyWeights(data),
      e1RMs: data.prs,
      squat: previewOneRMs.Squat,
      bench: previewOneRMs.Bench,
      deadlift: previewOneRMs.Deadlift,
      accessoryMode: data.accessoryMode,
      accessoryPRs: data.accessoryPRs,
      preparationMode: data.preparationMode,
      trainingFocus: readFocus(data),
      athleteLevel: getAthleteLevel({
        prs: data.prs,
        history: nextHistory,
        bodyWeights: normalizeBodyWeights(data),
        strengthRatioMaxes,
      }),
      deadliftVariant: data.deadliftVariant,
      benchPressVariant: data.benchPressVariant,
      squatVariant: data.squatVariant,
      cooldownMode: data.cooldownMode,
      history: nextHistory,
      currentIndex: nextCurrentIndex,
      currentCycle,
      meetPlannerAttempts: data.meetPlannerAttempts || {},
      oneRMs: previewOneRMs,
      idealRouteEnabled: isSmartIdealRouteEnabled({
        currentCycle,
        startCycle: data.smartIdealRouteStartCycle,
      }),
    });

    const nextWorkout = generated[nextCurrentIndex] || generated[generated.length - 1] || null;

    return {
      ok: true,
      simulated: {
        workoutNumber: currentWorkout.number,
        type: currentWorkout.type,
        smartDayType,
        effort,
        failedByLift,
      },
      next: nextWorkout ? {
        number: nextWorkout.number,
        type: nextWorkout.type,
        smartDayType: nextWorkout.smartDayType,
        idealRoute: nextWorkout.smartIdealRoute || null,
        reason: nextWorkout.smartDecisionSummary?.reason,
        readiness: nextWorkout.smartDecisionSummary?.readiness || null,
        autoregulated: Boolean(nextWorkout.smartAutoregulatedTraining),
        adjustedLifts: nextWorkout.smartTrainingAdjustedLifts || [],
        autoregulationByLift: nextWorkout.smartTrainingAutoregulationByLift || null,
        deloadSelection: nextWorkout.smartDeloadSelectionSummary || null,
        deloadByLift: nextWorkout.smartDeloadByLift || null,
        trainingSelection: nextWorkout.smartTrainingSelectionSummary || null,
        lifts: (nextWorkout.lifts || []).map(liftBlock => ({
          lift: liftBlock.lift,
          warmups: (liftBlock.warmups || []).map(warmup => ({
            reps: warmup.reps,
            weight: warmup.weight,
          })),
          sets: (liftBlock.sets || []).map(set => ({
            labelKey: set.labelKey,
            reps: set.reps,
            weight: set.weight,
            pct: set.pct,
          })),
        })),
      } : null,
    };
};

const __kelaniSmartPreviewRegression = () => {
    if (typeof __kelaniSmartPreviewNextDay !== 'function') {
      return { ok: false, reason: 'preview-helper-not-found' };
    }

    const buildPeakPreview = (options = {}) => {
      const data = readProfile(localStorage) || {};
      const currentCycle = Number(data.currentCycle) || 1;
      const currentIndex = Number(options.currentIndex) || 5;
      const prs = data.prs || {};

      const e1rms = {
        Squat: Number(options.squatE1RM) || Math.max(0, (Number(prs.Squat) || 150) * 0.99),
        Bench: Number(options.benchE1RM) || Math.max(0, (Number(prs.Bench) || 100) * 1.0),
        Deadlift: Number(options.deadliftE1RM) || Math.max(0, (Number(prs.Deadlift) || 185) * 0.92),
      };

      const syntheticDayTemplates = [
        ['Squat', 'Bench', 'Deadlift'],
        ['Bench', 'Squat'],
        ['Squat', 'Bench'],
        ['Deadlift', 'Bench'],
        ['Squat', 'Bench'],
        ['Bench', 'Deadlift'],
        ['Deadlift'],
        ['Squat', 'Bench'],
      ];

      const syntheticDays = Array.from({ length: Math.max(1, currentIndex) }, (_, index) => ({
        number: index + 1,
        lifts: syntheticDayTemplates[index % syntheticDayTemplates.length],
      }));

      const syntheticHistory = syntheticDays.flatMap(day =>
        day.lifts.map(lift => ({
          workoutNumber: day.number,
          cycle: currentCycle,
          smartDayType: SMART_DAY_TYPES.TRAINING,
          lift,
          topWeight: e1rms[lift],
          topReps: 1,
          e1rm: e1rms[lift],
          date: new Date().toLocaleDateString('nl-NL'),
          workoutEffort: 'good',
          failedOrSkippedSetCount: 0,
          workoutSnapshot: {
            number: day.number,
            type: 'training',
            smartDayType: SMART_DAY_TYPES.TRAINING,
            workoutEffort: 'good',
            lifts: day.lifts.map(dayLift => ({
              lift: dayLift,
              sets: [{
                reps: 1,
                weight: e1rms[dayLift],
                done: true,
                failed: false,
                skipped: false,
              }],
            })),
          },
        }))
      );

      const preservedHistory = (data.history || []).filter(entry =>
        entry?.seedMax ||
        entry?.manualMax ||
        Number(entry?.cycle) !== currentCycle
      );
      const previewHistory = [...preservedHistory, ...syntheticHistory];
      const previewOneRMs = deriveOneRMs({
        savedOneRMs: data.oneRMs,
        stateVersion: data.oneRMStateVersion,
        prs,
        history: previewHistory,
      });

      const generated = generateWorkoutsForTrainingModel(data.trainingModel || TRAINING_MODELS.SMART, {
        programProfile: data.programProfile,
      weightRounding: resolveStoredWeightRounding(data),
      workoutSetup: normalizeWorkoutSetup(data.workoutSetup, data),
      weightLimits: normalizeWeightLimits(data.weightLimits),
      bodyWeights: normalizeBodyWeights(data),
        e1RMs: prs,
        squat: previewOneRMs.Squat,
        bench: previewOneRMs.Bench,
        deadlift: previewOneRMs.Deadlift,
        accessoryMode: data.accessoryMode,
        accessoryPRs: data.accessoryPRs,
        preparationMode: data.preparationMode,
        trainingFocus: readFocus(data),
        athleteLevel: getAthleteLevel({
          prs,
          history: previewHistory,
          bodyWeights,
          strengthRatioMaxes,
        }),
        deadliftVariant: data.deadliftVariant,
        benchPressVariant: data.benchPressVariant,
        squatVariant: data.squatVariant,
        cooldownMode: data.cooldownMode,
        history: previewHistory,
        currentIndex,
        currentCycle,
        meetPlannerAttempts: data.meetPlannerAttempts || {},
        oneRMs: previewOneRMs,
      });

      const nextWorkout = generated[currentIndex] || generated[generated.length - 1] || null;

      return {
        ok: Boolean(nextWorkout),
        next: nextWorkout ? {
          number: nextWorkout.number,
          type: nextWorkout.type,
          smartDayType: nextWorkout.smartDayType,
          reason: nextWorkout.smartDecisionSummary?.reason,
          readiness: nextWorkout.smartDecisionSummary?.readiness || null,
          trainingSelection: nextWorkout.smartTrainingSelectionSummary || null,
          lifts: (nextWorkout.lifts || []).map(liftBlock => ({
            lift: liftBlock.lift,
            sets: (liftBlock.sets || []).map(set => ({
              labelKey: set.labelKey,
              reps: set.reps,
              weight: set.weight,
              pct: set.pct,
            })),
          })),
        } : null,
      };
    };

    const scenarios = [
      {
        name: 'hard-no-fail',
        options: { effort: 'hard', failedByLift: {} },
        expect: result =>
          result.smartDayType === SMART_DAY_TYPES.RECOVERY &&
          result.reason === SMART_DECISION_REASONS.IDEAL_ROUTE &&
          result.idealRoute?.adjustmentReason === 'too-hard-recovery' &&
          result.deloadSelection === null,
      },
      {
        name: 'legacy-too-much-squat-fail',
        options: { effort: 'tooMuch', failedByLift: { Squat: 1 } },
        expect: result =>
          result.smartDayType === SMART_DAY_TYPES.RECOVERY &&
          result.reason === SMART_DECISION_REASONS.IDEAL_ROUTE &&
          result.idealRoute?.adjustmentReason === 'too-hard-recovery',
      },
      {
        name: 'good-squat-one-fail',
        options: { effort: 'good', failedByLift: { Squat: 1 } },
        expect: result =>
          result.smartDayType === SMART_DAY_TYPES.RECOVERY &&
          result.reason === SMART_DECISION_REASONS.IDEAL_ROUTE &&
          result.idealRoute?.adjustmentReason === 'too-hard-recovery',
      },
      {
        name: 'good-squat-two-fail',
        options: { effort: 'good', failedByLift: { Squat: 2 } },
        expect: result =>
          result.smartDayType === SMART_DAY_TYPES.RECOVERY &&
          result.reason === SMART_DECISION_REASONS.IDEAL_ROUTE &&
          result.idealRoute?.adjustmentReason === 'too-hard-recovery' &&
          result.deloadSelection === null,
      },
      {
        name: 'good-bench-two-fail',
        options: { effort: 'good', failedByLift: { Bench: 2 } },
        expect: result =>
          result.smartDayType === SMART_DAY_TYPES.RECOVERY &&
          result.reason === SMART_DECISION_REASONS.IDEAL_ROUTE &&
          result.idealRoute?.adjustmentReason === 'too-hard-recovery' &&
          result.deloadSelection === null,
      },
      {
        name: 'good-deadlift-two-fail',
        options: { effort: 'good', failedByLift: { Deadlift: 2 } },
        expect: result =>
          result.smartDayType === SMART_DAY_TYPES.RECOVERY &&
          result.reason === SMART_DECISION_REASONS.IDEAL_ROUTE &&
          result.idealRoute?.adjustmentReason === 'too-hard-recovery' &&
          result.deloadSelection === null,
      },
    ];

    const results = scenarios.map(scenario => {
      const preview = __kelaniSmartPreviewNextDay(scenario.options);
      const next = preview?.next || {};
      const readiness = next.readiness || {};

      const result = {
        name: scenario.name,
        ok: Boolean(preview?.ok),
        nextNumber: next.number,
        sourceWorkout: next.trainingSelection?.sourceWorkoutNumber ||
          next.deloadSelection?.sourceWorkoutNumber ||
          null,
        type: next.type,
        smartDayType: next.smartDayType,
        reason: next.reason,
        idealRoute: next.idealRoute || null,
        lifts: (next.lifts || []).map(liftBlock => liftBlock.lift),
        failedByLift: readiness.recentFailedOrSkippedSetCountsByLift || {},
        fatigue: readiness.recentFatigueScore,
        autoregulated: Boolean(next.autoregulated),
        adjustedLifts: next.adjustedLifts || [],
        deloadSelection: next.deloadSelection || null,
        deloadByLift: next.deloadByLift || null,
        trainingFlags: next.trainingSelection?.reasonFlags || [],
        overlapLifts: next.trainingSelection?.overlapLifts || [],
      };

      return {
        ...result,
        pass: Boolean(result.ok && scenario.expect(result)),
      };
    });

    const earlyPeakPreview = buildPeakPreview({ currentIndex: 5 });
    const laterPeakPreview = buildPeakPreview({ currentIndex: 7 });

    const peak = {
      early: {
        smartDayType: earlyPeakPreview?.next?.smartDayType,
        reason: earlyPeakPreview?.next?.reason,
        usesPeakPreference: Boolean(earlyPeakPreview?.next?.trainingSelection?.usesPeakPreference),
        sourceWorkout: earlyPeakPreview?.next?.trainingSelection?.sourceWorkoutNumber || null,
      },
      later: {
        smartDayType: laterPeakPreview?.next?.smartDayType,
        reason: laterPeakPreview?.next?.reason,
        lifts: (laterPeakPreview?.next?.lifts || []).map(liftBlock => liftBlock.lift),
        usesPeakPreference: Boolean(laterPeakPreview?.next?.trainingSelection?.usesPeakPreference),
        peakTargetLift: laterPeakPreview?.next?.trainingSelection?.peakTargetLift || null,
        sourceWorkout: laterPeakPreview?.next?.trainingSelection?.sourceWorkoutNumber || null,
      },
    };

    peak.pass = Boolean(
      earlyPeakPreview?.ok &&
      laterPeakPreview?.ok &&
      peak.early.smartDayType === SMART_DAY_TYPES.RECOVERY &&
      peak.early.usesPeakPreference === false &&
      peak.later.smartDayType === SMART_DAY_TYPES.TRAINING &&
      peak.later.usesPeakPreference === true &&
      peak.later.peakTargetLift === 'Deadlift' &&
      peak.later.sourceWorkout &&
      peak.later.sourceWorkout < 20
    );

    return {
      pass: results.every(result => result.pass) && peak.pass,
      failed: [
        ...results.filter(result => !result.pass).map(result => result.name),
        ...(peak.pass ? [] : ['peak-scenario']),
      ],
      results,
      peak,
    };
};

const __kelaniSmartSetCurrentEffort = (effort = 'good') => {
    const data = readProfile(localStorage) || {};
    const workouts = data.inProgress?.workouts || [];
    const currentIndex = data.inProgress?.currentIndex ?? data.inProgress?.selectedIndex ?? 0;
    const workout = workouts[currentIndex];

    if (!workout) {
      return { ok: false, reason: 'current-workout-not-found' };
    }

    workouts[currentIndex] = {
      ...workout,
      workoutEffort: effort,
    };

    data.inProgress = {
      ...(data.inProgress || {}),
      workouts,
    };

    replaceProfile(localStorage, data);
    window.location.reload();

    return {
      ok: true,
      currentIndex,
      workoutNumber: workout.number,
      effort,
    };
};

const __kelaniSmartClearSmartHistoryToCurrentCycle = () => {
    const data = readProfile(localStorage) || {};
    const currentCycle = Number(data.currentCycle) || 1;

    data.history = (data.history || []).filter(entry =>
      entry?.seedMax ||
      entry?.manualMax ||
      Number(entry?.cycle) !== currentCycle
    );

    data.completedWorkout = null;
    data.completedSummary = null;

    if (data.inProgress) {
      data.inProgress.currentIndex = 0;
      data.inProgress.selectedIndex = 0;
      data.inProgress.workouts = (data.inProgress.workouts || []).map(workout => ({
        ...workout,
        completed: false,
        completedAt: null,
        completedDate: null,
        completedSummary: null,
        workoutEffort: null,
        smartVisible: false,
        smartSelectable: false,
        smartDecision: null,
        smartDecisionSummary: null,
        smartTrainingSelectionSummary: null,
        smartTrainingAutoregulationByLift: null,
        smartDeloadByLift: null,
        prepItems: (workout.prepItems || []).map(item => ({ ...item, done: false, skipped: false })),
        warmups: (workout.warmups || []).map(item => ({ ...item, done: false })),
        sets: (workout.sets || []).map(set => ({
          ...set,
          done: false,
          failed: false,
          skipped: false,
        })),
        lifts: (workout.lifts || []).map(lift => ({
          ...lift,
          prepItems: (lift.prepItems || []).map(item => ({ ...item, done: false, skipped: false })),
          warmups: (lift.warmups || []).map(item => ({ ...item, done: false })),
          sets: (lift.sets || []).map(set => ({
            ...set,
            done: false,
            failed: false,
            skipped: false,
          })),
        })),
      }));
    }

    replaceProfile(localStorage, data);
    window.location.reload();

    return {
      ok: true,
      currentCycle,
    };
};

const __kelaniSmartResetToW1 = () => {
    const data = readProfile(localStorage) || {};

    const resetCycle = 2;
    const resolvedPrs = {
      Squat: Number(data?.prs?.Squat || prs?.Squat || 142.5),
      Bench: Number(data?.prs?.Bench || prs?.Bench || 87.5),
      Deadlift: Number(data?.prs?.Deadlift || prs?.Deadlift || 152.5),
    };

    const resetHistory = (Array.isArray(data.history) ? data.history : history || []).filter(entry =>
      entry?.seedMax || Number(entry?.workoutNumber) === 0
    );
    const resetOneRMs = deriveOneRMs({
      savedOneRMs: data.oneRMs,
      stateVersion: data.oneRMStateVersion,
      prs: resolvedPrs,
      history: resetHistory,
    });

    const generatedWorkouts = generateWorkoutsForTrainingModel(
      TRAINING_MODELS.SMART,
      {
        programProfile: data.programProfile || programProfile,
        weightRounding: resolveStoredWeightRounding(data),
      workoutSetup: normalizeWorkoutSetup(data.workoutSetup, data),
      weightLimits: normalizeWeightLimits(data.weightLimits),
      bodyWeights: normalizeBodyWeights(data),
        e1RMs: resolvedPrs,
        squat: resetOneRMs.Squat,
        bench: resetOneRMs.Bench,
        deadlift: resetOneRMs.Deadlift,
        accessoryMode: data.accessoryMode || accessoryMode,
        accessoryPRs: data.accessoryPRs || accessoryPRs || {},
        preparationMode: data.preparationMode || preparationMode,
        trainingFocus: data.trainingFocus ? readFocus(data) : trainingFocus,
        athleteLevel: getAthleteLevel({
          prs: resolvedPrs,
          history: resetHistory,
          bodyWeights,
          strengthRatioMaxes,
        }),
        deadliftVariant: data.deadliftVariant || deadliftVariant,
        benchPressVariant: data.benchPressVariant || benchPressVariant,
        squatVariant: data.squatVariant || squatVariant,
        cooldownMode: data.cooldownMode || cooldownMode,
        history: resetHistory,
        currentIndex: 0,
        currentCycle: resetCycle,
        meetPlannerAttempts: {},
        oneRMs: resetOneRMs,
        idealRouteEnabled: true,
      }
    );

    const resetWorkouts = (generatedWorkouts || []).map((workout, index) => ({
      ...workout,
      completed: false,
      completedAt: null,
      completedSummary: null,
      workoutEffort: null,
      smartVisible: index === 0 ? true : workout.smartVisible === true,
      smartSelectable: index === 0 ? true : workout.smartSelectable === true,
      smartDecision: index === 0 ? workout.smartDecision : null,
      smartDecisionSummary: index === 0 ? workout.smartDecisionSummary : null,
      smartTrainingSelectionSummary: index === 0 ? workout.smartTrainingSelectionSummary : null,
      smartTrainingAutoregulationByLift: index === 0 ? workout.smartTrainingAutoregulationByLift : null,
      smartDeloadByLift: index === 0 ? workout.smartDeloadByLift : null,
      prepItems: (workout.prepItems || []).map(item => ({ ...item, done: false, skipped: false })),
      warmups: (workout.warmups || []).map(item => ({ ...item, done: false })),
      sets: (workout.sets || []).map(set => ({
        ...set,
        done: false,
        failed: false,
        skipped: false,
      })),
      lifts: (workout.lifts || []).map(lift => ({
        ...lift,
        prepItems: (lift.prepItems || []).map(item => ({ ...item, done: false, skipped: false })),
        warmups: (lift.warmups || []).map(item => ({ ...item, done: false })),
        sets: (lift.sets || []).map(set => ({
          ...set,
          done: false,
          failed: false,
          skipped: false,
        })),
      })),
    }));

    if (!resetWorkouts.length) {
      return {
        ok: false,
        reason: 'smart-reset-generated-no-workouts',
        currentCycle: resetCycle,
      };
    }

    data.trainingModel = TRAINING_MODELS.SMART;
    data.prs = resolvedPrs;
    data.oneRMs = resetOneRMs;
    data.oneRMStateVersion = ONE_RM_STATE_VERSION;
    delete data.cycleE1RMs;
    data.smartIdealRouteStartCycle = resetCycle;
    data.history = resetHistory;
    data.currentCycle = resetCycle;
    data.completedWorkout = null;
    data.completedWorkoutIndex = null;
    data.completedSummary = null;
    data.meetPlannerAttempts = {};
    data.inProgress = {
      ...(data.inProgress || {}),
      currentCycle: resetCycle,
      currentIndex: 0,
      selectedIndex: 0,
      workouts: resetWorkouts,
      programVersion: data.inProgress?.programVersion,
    };

    localStorage.setItem('trainingModel', TRAINING_MODELS.SMART);
    replaceProfile(localStorage, data);
    window.location.reload();

    return {
      ok: true,
      currentCycle: resetCycle,
      workoutCount: resetWorkouts.length,
      currentWorkout: resetWorkouts[0]?.number,
      smartDayType: resetWorkouts[0]?.smartDayType,
      idealRoute: resetWorkouts[0]?.smartIdealRoute || null,
      type: resetWorkouts[0]?.type,
    };
};

const __kelaniSmartQA = (options = {}) => {
  const mode = options.mode || 'default';
  const helperNames = [
    '__kelaniSmartDebug',
    '__kelaniSmartPreviewNextDay',
    '__kelaniSmartPreviewRegression',
    '__kelaniSmartSetCurrentEffort',
    '__kelaniSmartClearSmartHistoryToCurrentCycle',
    '__kelaniSmartResetToW1',
    '__kelaniSmartQA',
  ];

  const data = (() => {
    try {
      return readProfile(localStorage) || {};
    } catch (error) {
      return { __parseError: error?.message || String(error) };
    }
  })();

  const inProgress = data.inProgress || {};
  const workouts = inProgress.workouts || [];
  const currentIndex = inProgress.currentIndex ?? inProgress.selectedIndex ?? 0;
  const selectedIndex = inProgress.selectedIndex ?? currentIndex;
  const currentWorkout = workouts[currentIndex] || null;
  const selectedWorkout = workouts[selectedIndex] || null;
  const visibleWorkouts = workouts.filter(workout => workout.smartVisible !== false);
  const resolvedTrainingModel = data.trainingModel || localStorage.getItem('trainingModel') || null;

  const regression = typeof __kelaniSmartPreviewRegression === 'function'
    ? __kelaniSmartPreviewRegression()
    : { pass: false, failed: ['preview-regression-helper-missing'] };

  const previewGood = typeof __kelaniSmartPreviewNextDay === 'function'
    ? __kelaniSmartPreviewNextDay({ effort: 'good', failedByLift: {} })
    : { ok: false, reason: 'preview-helper-missing' };

  const expected = options.expected || {};
  const expectedFailures = [];

  if (expected.cycle !== undefined && Number(data.currentCycle) !== Number(expected.cycle)) {
    expectedFailures.push('expected-cycle-' + expected.cycle + '-got-' + data.currentCycle);
  }

  if (expected.workoutNumber !== undefined && Number(currentWorkout?.number) !== Number(expected.workoutNumber)) {
    expectedFailures.push('expected-workout-' + expected.workoutNumber + '-got-' + currentWorkout?.number);
  }

  if (expected.smartDayType !== undefined && currentWorkout?.smartDayType !== expected.smartDayType) {
    expectedFailures.push('expected-smart-day-' + expected.smartDayType + '-got-' + currentWorkout?.smartDayType);
  }

  if (expected.type !== undefined && currentWorkout?.type !== expected.type) {
    expectedFailures.push('expected-type-' + expected.type + '-got-' + currentWorkout?.type);
  }

  const helperExposure = typeof window === 'undefined'
    ? { pass: true, reason: 'no-window' }
    : {
      pass: helperNames.every(name =>
        typeof window[name] === 'function' &&
        Object.prototype.propertyIsEnumerable.call(window, name) === false
      ),
      helpers: helperNames.reduce((summary, name) => ({
        ...summary,
        [name]: {
          type: typeof window[name],
          enumerable: Object.prototype.propertyIsEnumerable.call(window, name),
        },
      }), {}),
      enumerableSmartKeys: Object.keys(window).filter(keyName => keyName.startsWith('__kelaniSmart')),
    };

  const smartModel = typeof isSmartTrainingModel === 'function'
    ? isSmartTrainingModel(resolvedTrainingModel)
    : String(resolvedTrainingModel || '').toLowerCase().includes('smart');

  const peak = regression?.peak || {};
  const regressionResults = regression?.results || [];
  const regressionNames = regressionResults.map(result => result.name);
  const requiredRegressionScenarios = [
    'hard-no-fail',
    'too-much-squat-fail',
    'good-squat-one-fail',
    'good-squat-two-fail',
    'good-bench-two-fail',
    'good-deadlift-two-fail',
  ];


  const qaCurrentWorkout = typeof currentWorkout !== 'undefined' ? currentWorkout : null;
  const qaSelectedWorkout = typeof selectedWorkout !== 'undefined' ? selectedWorkout : qaCurrentWorkout;
  const qaTrainingStructureIssues = [
    ...getKelaniTrainingStructureIssues(qaCurrentWorkout || {}),
    ...getKelaniTrainingStructureIssues(qaSelectedWorkout || {}),
  ];
  const qaWarmupJumpIssues = [
    ...getKelaniWarmupJumpIssues(qaCurrentWorkout || {}),
    ...getKelaniWarmupJumpIssues(qaSelectedWorkout || {}),
  ];
  const v1Checks = {
    noPhoneTopSingleOnlyTraining: qaTrainingStructureIssues.length === 0,
    noPhoneSquatDeadliftWarmupJumpOver50kg: qaWarmupJumpIssues.length === 0,

    smartModel,
    hasWorkouts: workouts.length > 0,
    hasVisibleWorkout: visibleWorkouts.length > 0,
    currentWorkoutFound: Boolean(currentWorkout),
    currentWorkoutHasType: Boolean(currentWorkout?.type),
    currentWorkoutHasSmartDayType: Boolean(currentWorkout?.smartDayType),
    previewGoodWorks: Boolean(previewGood?.ok && previewGood?.next),
    regressionScenarioCoverage: requiredRegressionScenarios.every(name => regressionNames.includes(name)),
    regressionPeakCoverage: Boolean(
      peak?.pass &&
      peak?.early?.smartDayType &&
      peak?.later?.smartDayType &&
      peak?.later?.usesPeakPreference === true
    ),
    nonEnumerableDebugHelpers: Boolean(
      helperExposure.pass &&
      (helperExposure.enumerableSmartKeys || []).length === 0
    ),
  };

  const checks = {
    storageParse: !data.__parseError,
    currentWorkoutFound: Boolean(currentWorkout),
    regression: Boolean(regression?.pass && (regression.failed || []).length === 0),
    helperExposure: Boolean(helperExposure.pass),
    expectedState: expectedFailures.length === 0,
    ...(mode === 'v1' ? v1Checks : {}),
  };

  const failed = [
    ...Object.entries(checks)
      .filter(([, passed]) => !passed)
      .map(([name]) => name),
    ...expectedFailures,
    ...((regression?.failed || []).map(name => 'regression:' + name)),
  ];

  return {
    pass: failed.length === 0,
    failed,
    mode,
    checks,
    state: {
      trainingModel: resolvedTrainingModel,
      currentCycle: data.currentCycle || null,
      currentIndex,
      selectedIndex,
      currentWorkout: currentWorkout ? {
        number: currentWorkout.number,
        type: currentWorkout.type,
        smartDayType: currentWorkout.smartDayType,
        lift: currentWorkout.lift || null,
        completed: Boolean(currentWorkout.completed),
        smartVisible: currentWorkout.smartVisible,
        smartSelectable: currentWorkout.smartSelectable,
        reason: currentWorkout.smartDecisionSummary?.reason || null,
      } : null,
      selectedWorkout: selectedWorkout ? {
        number: selectedWorkout.number,
        type: selectedWorkout.type,
        smartDayType: selectedWorkout.smartDayType,
        lift: selectedWorkout.lift || null,
      } : null,
      visibleCount: visibleWorkouts.length,
      workoutCount: workouts.length,
      historyCount: (data.history || []).length,
    },
    regression: {
      pass: Boolean(regression?.pass),
      failed: regression?.failed || [],
      peak: regression?.peak || null,
      resultCount: regressionResults.length,
      scenarioNames: regressionNames,
    },
    previewGood: {
      ok: Boolean(previewGood?.ok),
      reason: previewGood?.reason || previewGood?.next?.reason || null,
      next: previewGood?.next ? {
        number: previewGood.next.number,
        type: previewGood.next.type,
        smartDayType: previewGood.next.smartDayType,
        reason: previewGood.next.reason,
      } : null,
    },
    v1: mode === 'v1' ? {
      pass: Object.values(v1Checks).every(Boolean),
      checks: v1Checks,
      requiredRegressionScenarios,
    } : null,
    helperExposure,
  };
};

const isKelaniSmartDebugExposureAllowed = () => {
  if (typeof window === 'undefined') return false;

  const host = window.location.hostname;
  const protocol = window.location.protocol;

  const isLocalDev =
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '' ||
    protocol === 'file:';

  const hasManualOptIn =
    window.localStorage?.getItem('kelaniSmartDebug') === '1';

  return isLocalDev || hasManualOptIn;
};

const exposeKelaniSmartDebugHelpers = () => {
  if (typeof window === 'undefined') return;
  if (!isKelaniSmartDebugExposureAllowed()) return;

  const helpers = {
    __kelaniSmartDebug,
    __kelaniSmartPreviewNextDay,
    __kelaniSmartPreviewRegression,
    __kelaniSmartSetCurrentEffort,
    __kelaniSmartClearSmartHistoryToCurrentCycle,
    __kelaniSmartResetToW1,
    __kelaniSmartQA,
  };

  Object.entries(helpers).forEach(([name, fn]) => {
    if (typeof fn !== 'function') return;

    Object.defineProperty(window, name, {
      value: fn,
      configurable: true,
      writable: false,
      enumerable: false,
    });
  });
};

exposeKelaniSmartDebugHelpers();

if (screen === null) {
  return (
    <div style={{
      minHeight: '100dvh',
      boxSizing: 'border-box',
      background: THEME.bg
    }} />
  );
}

if (screen === 'profileLoadError') return (
  <main role="alert" style={{ maxWidth: 420, margin: '15vh auto', padding: 20, textAlign: 'center' }}>
    <p>{t.profileLoadError}</p>
    <button onClick={() => window.location.reload()}>{t.profileRetry}</button>
  </main>
);

function profileSyncEntry(onboarding = false, welcome = false) {
  if (!syncService) return null;
  return <ProfileSyncSection
    welcome={welcome}
    preference={syncPreference}
    setPreference={setSyncPreference}
    session={syncSession} setSession={session => {
      if (!session) setSyncNotice(null);
      setSyncSession(session);
    }}
    credentialStore={credentialStore}
    t={t}
    language={language}
    weightUnit={weightUnit}
    service={syncService}
    storage={localStorage}
    validateProfile={data => validateImportedBackup({ storageKey: STORAGE_KEY, data })}
    syncRunning={profileSyncRunning}
    automaticBusy={automaticSyncBusy}
    onSyncReview={(result, review) => setSyncNotice({ account: syncSession?.account, result, review })}
    reviewRequest={syncReviewRequest}
    onReviewOpened={() => setSyncReviewRequest(null)}
    onSyncUnconfirmed={() => setSyncNotice(notice => notice?.result === 'synced' ? null : notice)}
    onSyncFailed={errorKey => {
      syncRetryAfter.current = Date.now() + 30000;
      setSyncNotice({ account: syncSession?.account, result: 'error', review: { errorKey } });
    }}
    onSyncResolved={() => setSyncNotice({ account: syncSession?.account, result: 'synced' })}
    onRestored={(confirmed = true) => {
      setSyncNotice(confirmed ? { account: syncSession?.account, result: 'synced' } : null);
      setProfileLoadRevision(revision => revision + 1);
    }}
    exportRecovery={(data, savedAt) => {
      const now = new Date(savedAt);
      const backup = buildBackupPayload(data, { now, appName: t.appName });
      if (!validateImportedBackup(backup) || !validateBackupPayload(backup, data)) {
        throw new Error('Profile recovery backup verification failed');
      }
      downloadJson(buildManualBackupFilename(now), JSON.stringify(backup, null, 2));
    }}
    trigger={open => welcome
      ? <button type="button" onClick={open}>{t.profileSyncSignIn}</button>
      : onboarding
      ? <button type="button" onClick={open} style={compactModalActionButtonStyle('secondary', 0)}>
        {t.profileSyncTitle}
      </button>
      : syncSettingsHost && createPortal(
        <SettingsCard label={t.profileSyncTitle} tone="data" wide onAction={open} />,
        syncSettingsHost
      )}
    Modal={SettingsModal}
    buttonStyle={compactModalActionButtonStyle}
    inputStyle={modalInputStyle()}
  />;
}

if (screen === 'onboarding') {
  if (showWelcome) return (
    <WelcomeCarousel t={t} backup={<DataSection t={t} importOnly welcomeLink />} account={profileSyncEntry(true, true)} onStart={() => setShowWelcome(false)} />
  );
  return <Onboarding onStart={handleStart} t={t}
    onWelcome={() => setShowWelcome(true)} onName={setNickname} />;
}

if (screen !== 'onboarding' && !workouts.length) {
  return <Onboarding onStart={handleStart} t={t}/>;
}

function activateSelectedWorkout() {
  if (isSmartTrainingModel(trainingModel)) return;
  if (selectedIndex <= currentIndex) return;

  setCurrentWorkoutIndex(selectedIndex);
  setSelectedIndex(selectedIndex);
}

function chooseReturnTraining(choices, ongoing = false) {
  const active = workouts[currentIndex];
  if (!isSmartTrainingModel(trainingModel) || selectedIndex !== currentIndex ||
      active?.type !== 'training' || active.completed || !active.lifts?.some(hasOpenLoad)) return;
  if (choices) {
    setSavedLiftReductions(previous => {
      const next = { ...previous };
      for (const { lift } of active.lifts.filter(hasOpenLoad)) next[lift] = ongoing ? choices[lift] : 0;
      return normalizeLiftReductions(next);
    });
  }
  setWorkouts(previous => previous.map((workout, index) => {
    if (index !== currentIndex || workout?.type !== 'training' ||
        workout.completed) return workout;
    if (choices) return adjustRemainingLoads(workout, choices, ongoing);
    return workoutHasUserProgress(workout) ? workout : restoreSmartReturnTraining(workout);
  }));
}

if (screen === 'current' && !workouts[selectedIndex]) {
  return <Onboarding onStart={handleStart} t={t}/>;
}

function saveBodyWeight(data) {
  const activeWorkoutNumber = getEntryWorkoutNumber(workouts[currentIndex]) || (currentIndex + 1);
  const baseEntry = createBodyDataEntry({
    data,
    currentCycle,
    workoutNumber: activeWorkoutNumber,
  });
  if (!baseEntry) return;

  const nextBodyWeights = replaceBodyDataEntryForDay(bodyWeights, baseEntry);
  const bodyRatioRecord = buildBodyRatioRecord({
    before: {
      history,
      prs,
      oneRMs,
      bodyWeights,
      strengthRatioMaxes,
    },
    after: {
      history,
      prs,
      oneRMs,
      bodyWeights: nextBodyWeights,
      strengthRatioMaxes,
    },
  });
  const entry = {
    ...baseEntry,
    bodyRatioEvaluationVersion: 1,
    ...(bodyRatioRecord ? { bodyRatioRecord } : {}),
  };

  pendingBodyDataBackupRef.current = `body-data:${entry.timestamp}`;
  setBodyWeights(replaceBodyDataEntryForDay(bodyWeights, entry));
}

function changeScreen(nextScreen) {
  setProgramPreview(null);
  setShowStartCycleConfirm(false);
  if (nextScreen === 'current') {
    const safeIndex = Math.min(currentIndex, workouts.length - 1);
    setSelectedIndex(Math.max(0, safeIndex));
  }

  setScreen(nextScreen);
  window.scrollTo({ top: 0, behavior: 'auto' });
}

const best1RMs = {
  Squat: Number(oneRMs.Squat) || bestMaxesFromHistory.Squat.oneRM || 0,
  Bench: Number(oneRMs.Bench) || bestMaxesFromHistory.Bench.oneRM || 0,
  Deadlift: Number(oneRMs.Deadlift) || bestMaxesFromHistory.Deadlift.oneRM || 0,
};

const bestE1RMs = {
  // The load boundary has already repaired legacy rounded estimates. Use
  // that same canonical state for Dashboard, Stats and calculations rather
  // than maintaining a second, independently filtered live estimate.
  Squat: getDashboardE1RMValue(best1RMs.Squat, prs.Squat),
  Bench: getDashboardE1RMValue(best1RMs.Bench, prs.Bench),
  Deadlift: getDashboardE1RMValue(best1RMs.Deadlift, prs.Deadlift),
};

const total1RM = best1RMs.Squat + best1RMs.Bench + best1RMs.Deadlift;
const totalE1RM = bestE1RMs.Squat + bestE1RMs.Bench + bestE1RMs.Deadlift;

// Keep calculated e1RMs and their gains precise. Real 1RMs remain loadable
// weights, while display formatting limits only the visible decimal places.
const dashboardE1RMMetrics = buildDashboardE1RMMetrics(
  best1RMs,
  bestE1RMs
);

// Meet-plan readiness (blockers, gap-to-target) is scoped to what has
// actually been achieved within the active cycle - an all-time best from a
// previous cycle must not make this cycle's blocker list look resolved.
// This must stay computed the same way buildSmartMeetPlanReadiness scopes
// its own currentCycleBestE1RM, or the two disagree.
const currentCycleBestE1RMs = {
  Squat: currentCycleBestMaxes.Squat.e1rm,
  Bench: currentCycleBestMaxes.Bench.e1rm,
  Deadlift: currentCycleBestMaxes.Deadlift.e1rm,
};

const latestBodyWeight = latestBodyWeightEntry?.bodyWeight || null;

function buildCompletedSummaryForRender(workout) {
  if (!workout) return null;

  const workoutNumber = Number(workout.number);
  const currentEntries = (history || []).filter(entry =>
    Number(entry.cycle) === Number(currentCycle) &&
    Number(entry.workoutNumber) === workoutNumber
  );

  function resultForLift(lift, sets = [], liftBlock = null) {
    const entry = currentEntries.find(item => item.lift === lift);
    const trackStrength = liftBlock
      ? shouldTrackLiftBlockStrength(liftBlock, benchPressVariant)
      : shouldTrackWorkoutStrength(lift, benchPressVariant);

    const successfulSets = trackStrength
      ? (sets || []).filter(set => set.done && !set.failed && !set.skipped)
      : [];

    const topSet = successfulSets.length
      ? successfulSets.reduce(
          (best, set) =>
            epley(Number(set.weight) || 0, Number(set.reps) || 0) >
            epley(Number(best.weight) || 0, Number(best.reps) || 0)
              ? set
              : best,
          successfulSets[0]
        )
      : null;

    const oneRMToday = entry
      ? Number(entry.oneRMToday) || Number(entry.topWeight) || 0
      : getTopWeightFromSets(successfulSets);

    const e1RMToday = entry
      ? roundE1RM(entry.e1rm)
      : successfulSets.length
        ? roundE1RM(Math.max(...successfulSets.map(set => epley(Number(set.weight) || 0, Number(set.reps) || 0))))
        : 0;

    const previousLiftHistory = (history || []).filter(item =>
      item.lift === lift &&
      !(Number(item.cycle) === Number(currentCycle) && Number(item.workoutNumber) === workoutNumber)
    );

    const previousBest1RM = Number(oneRMs?.[lift]) || Math.max(
      0,
      ...previousLiftHistory.map(item => getHistoryMaxCandidates(item).oneRM || 0)
    );

    const previousBestE1RM = Math.max(
      Number(prs?.[lift]) || 0,
      ...previousLiftHistory.map(item => getHistoryMaxCandidates(item).e1rm || 0)
    );

    return {
      lift,
      trackStrength,
      oneRMToday,
      e1RMToday,
      previousBest1RM,
      previousBestE1RM,
      best1RM: Math.max(previousBest1RM, oneRMToday),
      bestE1RM: Math.max(previousBestE1RM, e1RMToday),
      is1RMPR: oneRMToday > previousBest1RM && oneRMToday > 0,
      isE1RMPR: e1RMToday > previousBestE1RM && e1RMToday > 0,
      topSet,
    };
  }

  const results = (workout.lifts || []).length > 0
    ? (workout.lifts || []).map(liftBlock =>
        resultForLift(liftBlock.lift, liftBlock.sets || [], liftBlock)
      )
    : workout.lift
      ? [resultForLift(workout.lift, workout.sets || [], null)]
      : [];

  const primaryResult = results.find(result => result.trackStrength !== false);

  if (!primaryResult) {
    return {
      type: workout.type || 'training',
      results,
      bodyWeight: latestBodyWeight,
    };
  }

  return {
    type: workout.type === 'meet' ? 'meet' : ((workout.lifts || []).length > 0 ? 'multiTraining' : 'training'),
    results,
    lift: primaryResult.lift,
    oneRMToday: primaryResult.oneRMToday || 0,
    e1RMToday: primaryResult.e1RMToday || 0,
    previousBest1RM: primaryResult.previousBest1RM || 0,
    previousBestE1RM: primaryResult.previousBestE1RM || 0,
    best1RM: primaryResult.best1RM || 0,
    bestE1RM: primaryResult.bestE1RM || 0,
    is1RMPR: !!primaryResult.is1RMPR,
    isE1RMPR: !!primaryResult.isE1RMPR,
    topSet: primaryResult.topSet || null,
    bodyWeight: latestBodyWeight,
  };
}

const completedSummaryCandidate = completedWorkout?.completedSummary || completedSummary;
const completedSummaryForRender =
  (completedSummaryCandidate?.results || []).length > 0
    ? completedSummaryCandidate
    : buildCompletedSummaryForRender(completedWorkout) || completedSummaryCandidate;
  const completedWorkoutCanStartNewCycle = Boolean(
    completedWorkout && (isSmartTrainingModel(trainingModel)
      ? screen === 'completed' && shouldAutomaticallyStartNextSmartCycle({ trainingModel, history, currentCycle })
      : showNewCycle && isCompletedWorkoutNewCycleBoundary(completedWorkout))
  );

  const completedWorkoutIsMeet = Boolean(
    completedWorkout?.type === 'meet' ||
    completedWorkout?.smartDayType === (typeof SMART_DAY_TYPES !== 'undefined' ? SMART_DAY_TYPES.MEET : 'meet')
  );
  const completedMeetAchievedLiftResults = completedWorkoutIsMeet
    ? (completedWorkout?.lifts || []).map(liftBlock => {
        const successfulSets = (liftBlock.sets || []).filter(set =>
          set.done && !set.failed && !set.skipped
        );
        const bestSet = successfulSets.reduce((best, set) => {
          if (!best) return set;
          return Number(set.weight) > Number(best.weight) ? set : best;
        }, null);

        return {
          lift: liftBlock.lift,
          weight: Number(bestSet?.weight) || 0,
        };
      })
    : [];
  const completedMeetAchievedTotal = ['Squat', 'Bench', 'Deadlift'].every(
    lift => completedMeetAchievedLiftResults.some(result => result.lift === lift && result.weight > 0)
  ) ? completedMeetAchievedLiftResults.reduce((total, result) => total + result.weight, 0) : null;

const strengthRatio = latestBodyWeight
  ? total1RM / latestBodyWeight
  : null;

const eStrengthRatio = latestBodyWeight
  ? totalE1RM / latestBodyWeight
  : null;

const { strengthMax, eStrengthMax } = strengthRatioMaxes;

const latestBodyDataRows = [
  {
    key: 'bodyWeight',
    label: t.bodyweight,
    value: latestBodyDataEntry?.bodyWeight ? formatWeightFromKg(latestBodyDataEntry.bodyWeight, weightUnit, { body: true }) : null,
  },
  {
    key: 'strength',
    label: t.strengthWithMax,
    recentPrGain: dashboardRecentPrEvents.ratios.strengthMaxGain,
    recentPrLabel: t.newStrengthMaxPR,
    value: formatStrengthRatioWithMax(strengthRatio, strengthMax),
  },
  {
    key: 'eStrength',
    label: t.eStrengthWithMax,
    recentPrGain: dashboardRecentPrEvents.ratios.eStrengthMaxGain,
    recentPrLabel: t.newEStrengthMaxPR,
    value: formatStrengthRatioWithMax(eStrengthRatio, eStrengthMax),
  },
].filter(row => row.value);

const dashboardCurrentWorkout = workouts[currentIndex] || null;
const dashboardDays = programTimeline?.filter(entry => entry.projected) || [];
const dashboardPreview = dashboardDays[dayOffset - 1];
const dashboardDay = dashboardPreview?.workout || dashboardCurrentWorkout;
const dashboardDateKey = dashboardPreview?.dateKey || smartWorkoutScheduleDateKeys[currentIndex];
const openDashboardDay = () => {
  if (!dashboardPreview) return changeScreen('current');
  setProgramPreview(dashboardPreview);
  setScreen('current');
};
const dashboardTodayKey = localDateKey(scheduleToday);
const dashboardRelativeDate = [dashboardTodayKey, addLocalDays(dashboardTodayKey, 1)]
  .includes(dashboardDateKey);
const dashboardScheduleDateLabel = isSmartTrainingModel(trainingModel)
  ? formatWorkoutScheduleDate(dashboardDateKey, {
      language,
      today: scheduleToday,
      todayLabel: t.today.toUpperCase(),
      omitTodayDate: true,
      tomorrowLabel: t.tomorrow.toUpperCase(),
      omitTomorrowDate: true,
    })
  : '';
const formatMeetProjectionDateForWorkout = (workout, workoutIndex) => {
  const projection = workout?.smartDecisionSummary?.readiness?.meetProjection;
  if (!projection?.available || !projection.label) return '';

  return formatWorkoutScheduleDateRange(getMeetProjectionDateKeys({
    projectionLabel: projection.label,
    currentCycle,
    currentWorkoutNumber: workout?.number,
    currentWorkoutDate: smartWorkoutScheduleDateKeys[workoutIndex],
  }), { language });
};
const dashboardMeetProjectionDateLabel = formatMeetProjectionDateForWorkout(
  dashboardCurrentWorkout,
  currentIndex
);
const selectedMeetProjectionDateLabel = formatMeetProjectionDateForWorkout(
  workouts[selectedIndex],
  selectedIndex
);
const dashboardMeetState = getDashboardMeetState(dashboardCurrentWorkout);
const dashboardUsesCompactLayout = shouldUseCompactDashboardLayout({
  workout: dashboardCurrentWorkout,
  meetState: dashboardMeetState,
  recentPrEvents: dashboardRecentPrEvents,
});
const dashboardUsesExpandedLayout = shouldUseExpandedDashboardLayout({
  workout: dashboardCurrentWorkout,
  meetState: dashboardMeetState,
  compact: dashboardUsesCompactLayout,
});
const liftRecords = {
  Squat: { oneRM: best1RMs.Squat, e1RM: bestE1RMs.Squat },
  Bench: { oneRM: best1RMs.Bench, e1RM: bestE1RMs.Bench },
  Deadlift: { oneRM: best1RMs.Deadlift, e1RM: bestE1RMs.Deadlift },
};
const dashboardSuggestedMeetPlan = buildSuggestedMeetPlan(liftRecords, { trainingModel, weightRounding, manualAttempts: meetPlannerAttempts, startedMeet: dashboardCurrentWorkout });
const displayedWorkoutNumber = dashboardPreview ? dashboardDay.number : programPreview ? programPreview.workout.number : screen === 'current'
  ? (workouts[selectedIndex]?.number || currentIndex + 1)
  : screen === 'completed' ? (completedWorkout?.number || currentIndex + 1)
  : (workouts[currentIndex]?.number || currentIndex + 1);
const headerSyncNotice = syncSession && syncNotice?.account === syncSession.account &&
  !(profileSaveFailed && syncNotice.result === 'synced') ? syncNotice : null;
const shareContext = { athleteLevel, cycle: currentCycle, workoutNumber: displayedWorkoutNumber };
  const shareMeetResults = completedWorkoutIsMeet && completedMeetAchievedLiftResults.some(result => result.weight > 0)
    ? () => shareResult(buildAchievementCard({
      ...shareContext, kind: 'meet', workout: completedWorkout, t, weightUnit,
    })) : undefined;
    return (
  <div
    ref={appViewportRef}
    inert={showPlanReady || undefined}
    data-testid="app-viewport"
    style={appViewportStyle({
      screen,
      workoutNeedsNavClearance: shouldReserveWorkoutBottomNavSpace({
        screen,
        workout: programPreview?.workout || workouts[selectedIndex],
        measuredNeedsClearance: workoutNeedsNavClearance,
      }),
      allowVerticalScroll: shouldAllowAppVerticalScroll({
        screen,
        workout: programPreview?.workout || workouts[selectedIndex],
      }),
    })}
  >
      {showPlanReady && <PlanReadyTransition t={t} setVisible={setShowPlanReady} />}
      {profileSaveFailed && <div role="alert" style={{ textAlign: 'center', padding: 8 }}>
        {t.localSaveFailed} <button onClick={() => setProfileSaveAttempt(attempt => attempt + 1)}>{t.retryProfileSave}</button>
      </div>}
      <AppHeader t={t} currentCycle={dashboardPreview?.cycle || programPreview?.cycle || currentCycle}
        onOpenAbout={() => {
          setShowProjectVerification(false);
          prepareUpdatesSettings();
          setShowAboutUpdates(true);
        }}
        workoutNumber={displayedWorkoutNumber}
        athleteLevel={athleteLevel} eStrengthRatio={eStrengthRatio} eStrengthMax={eStrengthMax}
        activityTask={pendingSetup ? 'savingWorkoutOptions'
          : calendarSyncing ? 'calendarSyncing'
          : showAboutUpdates && updateChannel === 'pending' ? 'updateChannelChecking'
          : needsTimeline && !projection ? 'programPlanningLoading'
          : null}
        syncStatus={syncService && syncPreference.enabled && syncPreference.account ? headerSyncNotice?.result ?? 'account' : null}
        onOpenSync={() => setSyncReviewRequest({ ...headerSyncNotice?.review, result: headerSyncNotice?.result ?? 'account' })}
        recentBodyRatioEvent={dashboardRecentPrEvents.ratioEvent} />
      {profileSyncEntry()}
      {screen === 'current' && (
        <CurrentWorkout
          onSkipTips={firstTips && currentCycle === 1 && currentIndex === 0 && selectedIndex === 0 &&
            !history.some(entry => entry.workoutSnapshot?.completed) ? () => changeFirstTips(false) : undefined}
          onShareWorkoutCard={setShareCard}
          liftRecords={liftRecords}
          correction={{ prs, oneRMs, onSave: saveWorkoutCorrection }}
          history={history}
          variantStep={weightRounding.training}
          onReplaceLift={selectedIndex === currentIndex && !programPreview && isSmartTrainingModel(trainingModel)
            ? (li, id, weights) => setWorkouts(plan => plan.map((item, index) => index === selectedIndex
              ? replaceLift(item, li, id, weights, getLiftWeightLimit(item.lifts[li].lift, weightLimits, latestBodyWeight))
              : item)) : undefined}
          onNoteChange={(id, text) => setWorkouts(plan => plan.map((item, index) => {
            if (index !== selectedIndex || item.completed || programPreview || index > currentIndex) return item;
            const exerciseNotes = { ...item.exerciseNotes };
            if (text) exerciseNotes[id] = text;
            else delete exerciseNotes[id];
            return { ...item, exerciseNotes };
          }))}
          key={`${currentCycle}-${selectedIndex}-${restartCount}`}
          onSaveSetup={selectedIndex === currentIndex && !programPreview ? saveWorkoutOptions : undefined}
          onRestart={selectedIndex === currentIndex && !programPreview ? () => {
            stopTimer();
            setWorkouts(plan => plan.map((item, index) => index === selectedIndex ? restartWorkout(item) : item));
            setRestartCount(count => count + 1);
          } : undefined}
          workout={programPreview?.workout || workouts[selectedIndex]}
          currentCycle={programPreview?.cycle || currentCycle}
          totalWorkouts={workouts.length}
          isReadOnly={Boolean(programPreview) || selectedIndex > currentIndex || Boolean(workouts[selectedIndex]?.completed)}
          onShowPlateCalculator={(weightKg, adjustmentNote, onToggleWeightLimit, weightLimitDisabled) =>
            setPlateCalculator({ weightKg, adjustmentNote, onToggleWeightLimit, weightLimitDisabled })}
          onTogglePrepItem={togglePrepItem}
          onToggleWarmup={toggleWarmup}
          weightLimits={weightLimits}
          onExtraSet={selectedIndex === currentIndex && !programPreview ? (li, entry) =>
            setWorkouts(plan => plan.map((item, index) => index === selectedIndex
              ? updateExtraSets(item, li, entry, getLiftWeightLimit(item.lifts[li].lift, weightLimits, latestBodyWeight))
              : item)) : undefined}
          onExtraWarmup={selectedIndex === currentIndex && !programPreview ? (li, entry) =>
            setWorkouts(plan => plan.map((item, index) => index === selectedIndex
              ? changeExtraWarmup(item, li, entry, getLiftWeightLimit(item.lifts[li].lift, weightLimits, latestBodyWeight))
              : item)) : undefined}
          onWarmupWeight={changeWarmupWeight}
          onToggleSet={toggleSet}
          onMarkSetFailed={markSetFailed}
          onRestoreSetWeight={restoreSetWeight}
          onToggleAccessorySet={toggleAccessorySet}
          onMarkAccessorySetFailed={markAccessorySetFailed}
          onRestoreAccessoryWeight={restoreAccessoryWeight}
          onToggleCooldownItem={toggleCooldownItem}
          onWeightChange={changeWeight}
          onToggleWeightLimit={toggleCurrentSetWeightLimit}
          onAccessoryWeightChange={changeAccessoryWeight}
          onComplete={completeWorkout}
          onViewAll={() => setScreen('all')}
          onActivateWorkout={isSmartTrainingModel(trainingModel) ? undefined : activateSelectedWorkout}
          onChooseReturnTraining={chooseReturnTraining}
          daysSinceLastWorkout={getDaysSinceLastCompletedWorkout(history)}
          canChangeReturnTraining={selectedIndex === currentIndex && !programPreview}
          showNewCycle={showNewCycle}
          newCyclePRs={prs}
          onStartNewCycle={handleStartNewCycle}
          programProfile={programProfile}
          preparationMode={preparationMode}
          workoutSetup={workoutSetup}
          benchPressVariant={benchPressVariant}
          onChangeProgramProfile={changeProgramProfile}
          trainingModel={trainingModel}
          t={t}
          weightUnit={weightUnit}
          timer={timer}
          onPauseTimer={() => {
            const next = toggleRestPause(timer);
            if (next !== timer) applyRestTimer(next);
          }}
          onSkipTimer={stopTimer}
          onAdjustTimer={changeRestTime}
          onToggleMeetWarmup={toggleMeetWarmup}
          onToggleMeetSet={toggleMeetSet}
          onMarkLiftBlockSetFailed={markLiftBlockSetFailed}
          onRestoreLiftBlockSetWeight={restoreLiftBlockSetWeight}
          onLiftBlockWeightChange={changeLiftBlockSetWeight}
          athleteLevel={athleteLevel}
          eStrengthRatio={eStrengthRatio}
          eStrengthMax={eStrengthMax}
          latestBodyWeight={latestBodyWeight}
          currentE1RMs={currentCycleBestE1RMs}
          meetProjectionDateLabel={selectedMeetProjectionDateLabel}
          scheduledDateKey={programPreview?.dateKey || smartWorkoutScheduleDateKeys[selectedIndex]}
          scheduleToday={scheduleToday}
          language={language}
        />
      )}

      {screen === 'dashboard' && (
  <div
    style={{
      ...(dashboardMeetState.isMeetDay
        ? meetDayDashboardScreenStyle()
        : regularDashboardScreenStyle({ compact: dashboardUsesCompactLayout })),
    }}
  >


    {dashboardMeetState.isMeetDay && (
      <MeetDayDashboardPlan
        greeting={dashboardGreeting}
        meetPlan={dashboardSuggestedMeetPlan.meetPlan}
        meetTotals={dashboardSuggestedMeetPlan.meetTotals}
        t={t}
        weightUnit={weightUnit}
        onOpenWorkout={() => changeScreen('current')}
        relativeDate={dashboardRelativeDate}
        scheduleDateLabel={dashboardScheduleDateLabel}
      />
    )}

    {!dashboardMeetState.isMeetDay && (
    <div
      data-testid="screen-scroll-content"
      style={scrollableScreenContentStyle({ display: 'flex', flexDirection: 'column' })}
    >

    <HiddenScreenTitle title={t.dashboard} />
    <div data-dashboard-sections="" style={{ ...regularDashboardContentStyle({ spreadContent: dashboardUsesExpandedLayout,
      compact: dashboardUsesCompactLayout }), overflow: 'visible', flex: '1 0 auto' }}>

    {isSmartTrainingModel(trainingModel) && !dashboardMeetState.isMeetDay && (
      <div style={{ minHeight: 44 }}>
        <DashboardFocus key={`${currentCycle}-${currentIndex}-${dayOffset}`} workout={dashboardDay} weightUnit={weightUnit}
          dateLabel={dashboardScheduleDateLabel} t={t} benchPressVariant={benchPressVariant} />
      </div>
    )}

    {!dashboardMeetState.isMeetDay && workouts[currentIndex] && (() => {
      const nextWorkout = dashboardDay;
      const isNextMeetDay = nextWorkout.type === 'meet';

      const planLines = getWorkoutPlanLines(nextWorkout, t, weightUnit, benchPressVariant);

      return (
        <div style={{ textAlign: 'center', minWidth: 0 }}>
          {dashboardGreeting}
          {dashboardScheduleDateLabel && (
            <div className="dashboard-days">
              <button type="button" data-kelani-button-size="contextual" aria-label={t.dashboardPreviousDay}
                disabled={!dayOffset} onClick={() => selectDay(dayOffset - 1)}>‹</button>
              <button type="button" className="dashboard-day-label" data-kelani-button-size="contextual"
                data-testid="dashboard-workout-schedule-date" aria-live="polite"
                aria-label={dashboardPreview ? t.dashboardBackToCurrent : t.openWorkout}
                onClick={dashboardPreview ? () => selectDay(0) : openDashboardDay}>
                <WorkoutDateBadge color={workoutDateColor(nextWorkout)}>{dashboardScheduleDateLabel}</WorkoutDateBadge>
              </button>
              <button type="button" data-kelani-button-size="contextual" aria-label={t.dashboardNextDay}
                disabled={dayOffset > 0 && dayOffset >= dashboardDays.length}
                onClick={() => selectDay(dayOffset + 1)}>›</button>
            </div>
          )}
          {dayOffset > 0 && projection && !dashboardPreview && <div role="alert">{t.programPlanningError}</div>}
          <div
            role="button"
            tabIndex={0}
            onClick={openDashboardDay}
            onKeyDown={e => {
              if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openDashboardDay(); }
            }}
            style={{
              paddingBlock: 'var(--dashboard-extra, 0px)',
              margin: 0,
              textAlign: 'center',
              cursor: 'pointer',
            }}
          >
            <div key={dashboardDateKey} className={dashboardScheduleDateLabel ? 'dashboard-day-summary' : undefined}>
              <div className="dashboard-day-title" style={{
                color: isNextMeetDay ? THEME.meet : THEME.text,
                fontSize: dashboardScheduleDateLabel ? undefined : adaptiveFontSize('clamp(28px, 7vw, 34px)'),
                marginBottom: !dashboardScheduleDateLabel && planLines.length ? (dashboardUsesCompactLayout ? 4 : 'clamp(8px, 1.2dvh, 12px)') : 0,
                fontWeight: 900,
              }}>
                <WorkoutTitle workout={nextWorkout} t={t} benchPressVariant={benchPressVariant} />
              </div>

              {nextWorkout.type === 'rest' && (
                <img src={restDayImage} alt="" width="760" height="380" className="dashboard-rest-image" />
              )}

              {planLines.length > 0 && (
                <div className="dashboard-plan-lines" style={{
                  color: THEME.muted,
                  ...(!dashboardScheduleDateLabel && {
                    fontSize: adaptiveFontSize(dashboardUsesExpandedLayout ? 'clamp(16px, 3.8vw, 19px)' : 'clamp(15px, 3.8vw, 19px)'),
                    rowGap: 'var(--dashboard-extra, 0px)',
                    lineHeight: dashboardUsesCompactLayout ? 1.3 : 1.45,
                  }),
                }}>
                  {planLines.map((line, index) => {
                    const text = String(line);
                    const match =
                      text.startsWith('Bench') ? { lift: 'Bench', label: 'Bench' } :
                      text.startsWith('Deadlift') ? { lift: 'Deadlift', label: 'Deadlift' } :
                      text.startsWith('Squat') ? { lift: 'Squat', label: 'Squat' } :
                      null;

                    return (
                      <div key={`dashboard-next-line-${index}`}>
                        {match ? (
                          <>
                            <span style={{ color: getLiftThemeColor(match.lift) }}>{match.label}</span>
                            <span style={{ color: THEME.muted }}>{text.slice(match.label.length)}</span>
                          </>
                        ) : (
                          <span style={{ color: THEME.muted }}>{text}</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      );
    })()}

    {isSmartTrainingModel(trainingModel) &&
      (workoutSetup.meetDayEnabled !== false || workouts[currentIndex]?.type === 'meet') &&
      !dashboardMeetState.hideRouteToMeet &&
      workouts[currentIndex] && (() => {
      const meetReadiness = workouts[currentIndex].smartDecisionSummary?.readiness;
      const dashboardMeetProjection = meetReadiness?.meetProjection || null;
      const { meetPlan: dashboardMeetPlan, meetTotals: dashboardMeetTotals } = dashboardSuggestedMeetPlan;

      return (
        <>
          <div
            role="button"
            tabIndex={0}
            onClick={() => setShowMeetPlanModal(true)}
            onKeyDown={e => {
              if (e.key === 'Enter' || e.key === ' ') setShowMeetPlanModal(true);
            }}
            style={{
              padding: 0,
              margin: 0,
              textAlign: 'center',
              cursor: 'pointer',
            }}
          >
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: THEME.meet, fontSize: dashboardUsesExpandedLayout ? 'clamp(14px, 3.3vw, 16px)' : 'clamp(13px, 3.3vw, 16px)', fontWeight: 900, letterSpacing: 0.4, textTransform: 'uppercase', marginBottom: 4 }}>
              <span>{t.dashboardMeetRouteTitle}</span>
              <TapInfoIcon color={THEME.meet} />
            </div>
            <div
              data-testid={dashboardMeetProjection?.available && dashboardMeetProjectionDateLabel
                ? 'dashboard-expected-meet-date'
                : undefined}
              style={{
                color: THEME.text,
                fontSize: dashboardUsesExpandedLayout
                  ? adaptiveFontSize('clamp(16px, 3.8vw, 19px)')
                  : adaptiveFontSize('clamp(15px, 3.8vw, 19px)'),
                fontWeight: 800,
                marginBottom: 6,
                lineHeight: 1.35,
                overflowWrap: 'anywhere',
              }}
            >
              {dashboardMeetProjection?.available ? (
                <>
                  {t.expectedMeetWindow}:{' '}
                  {dashboardMeetProjectionDateLabel && (
                    <span style={{ color: THEME.muted }}>
                      {dashboardMeetProjectionDateLabel} ·{' '}
                    </span>
                  )}
                  {dashboardMeetProjection.label}
                </>
              ) : (t.smartProjectionUnavailable)}
            </div>
          </div>

          {showMeetPlanModal && (
            <MeetPlanModal
              meetPlan={dashboardMeetPlan}
              meetTotals={dashboardMeetTotals}
              t={t}
              weightUnit={weightUnit}
              onClose={() => setShowMeetPlanModal(false)}
            />
          )}
        </>
      );
    })()}
    {!dashboardMeetState.isMeetDay && (() => {
        const cards = [
          {
            key: 'Squat',
            label: t.squat,
            color: THEME.red,
            ...dashboardE1RMMetrics.lifts.Squat,
            recentPr: dashboardRecentPrEvents.lifts.Squat,
            statsTab: 'lifts',
          },
          {
            key: 'Bench',
            label: t.bench,
            color: THEME.primary,
            ...dashboardE1RMMetrics.lifts.Bench,
            recentPr: dashboardRecentPrEvents.lifts.Bench,
            statsTab: 'lifts',
          },
          {
            key: 'Deadlift',
            label: t.deadlift,
            color: THEME.yellow,
            ...dashboardE1RMMetrics.lifts.Deadlift,
            recentPr: dashboardRecentPrEvents.lifts.Deadlift,
            statsTab: 'lifts',
          },
          {
            key: 'Total',
            label: t.total,
            color: '#ff7970',
            ...dashboardE1RMMetrics.total,
            recentPr: dashboardRecentPrEvents.total,
            statsTab: 'totaal',
          },
        ];

        return (
          <div className="kelani-dashboard-maxes">
            {cards.map(card => (
              <button
                key={card.key}
                type="button"
                data-kelani-button-size="contextual"
                className="kelani-dashboard-max-card"
                style={{ '--lift-color': card.color }}
                onClick={() => {
                  setStatsTab(card.statsTab);
                  changeScreen('stats');
                }}
              >
                <span className="kelani-dashboard-max-title">{card.label}</span>{' '}
                <DashboardMaxMetric
                  label={t.oneRM} weight={card.oneRM} unit={weightUnit}
                  gain={card.recentPr?.oneRMGain} recordLabel={t.new1RMPR}
                />{' '}
                <DashboardMaxMetric
                  label={t.e1RM} weight={card.e1RM} unit={weightUnit}
                  gain={card.recentPr?.e1RMGain} recordLabel={t.newE1RMPR}
                />
              </button>
            ))}
          </div>
        );
    })()}

    {!dashboardMeetState.isMeetDay && (() => {
      const dashboardBodyRowTabs = { bodyWeight: 'lichaam', strength: 'totaal', eStrength: 'totaal' };
      const dashboardBodyRows = latestBodyDataRows.filter(row => dashboardBodyRowTabs[row.key]);

      return (
        <div style={{
          background: 'transparent',
          border: 'none',
          borderRadius: 8,
          padding: dashboardUsesCompactLayout ? '0 8px 2px' : '2px 8px 4px',
        }}>
          {dashboardBodyRows.length > 0 ? (
            dashboardBodyRows.map((row, index) => (
              <div
                key={row.key}
                role="button"
                tabIndex={0}
                onClick={() => {
                  setStatsTab(dashboardBodyRowTabs[row.key]);
                  changeScreen('stats');
                }}
                onKeyDown={e => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    setStatsTab(dashboardBodyRowTabs[row.key]);
                    changeScreen('stats');
                  }
                }}
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr auto',
                  alignItems: 'center',
                  columnGap: 14,
                  padding: dashboardUsesCompactLayout
                    ? 'calc(3px + var(--dashboard-extra, 0px) * 0.6) 8px'
                    : 'calc(clamp(6px, 0.9dvh, 10px) + var(--dashboard-extra, 0px) * 0.6) 8px',
                  marginBottom: index === dashboardBodyRows.length - 1
                    ? 0
                    : dashboardUsesCompactLayout
                      ? '1px'
                      : 'clamp(3px, 0.5dvh, 6px)',
                  borderRadius: 8,
                  cursor: 'pointer',
                }}
              >
                <span style={{
                  color: THEME.text,
                  fontWeight: 800,
                  fontSize: adaptiveFontSize('clamp(18px, 4.2vw, 21px)')
                }}>
                  {row.label}
                </span>

                <div style={{ textAlign: 'right', minWidth: 70 }}>
                  <strong style={{
                    display: 'block',
                    whiteSpace: 'nowrap',
                    fontSize: adaptiveFontSize('clamp(18px, 4.2vw, 21px)'),
                    color: row.status?.color || THEME.primary
                  }}>
                    {row.value}
                  </strong>
                </div>
                {row.recentPrGain > 0 && (
                  <DashboardRecordGain label={row.recentPrLabel}
                    gain={formatDecimalDisplay(row.recentPrGain, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + 'x'} />
                )}
              </div>
            ))
          ) : (
            <div style={{
              color: THEME.muted,
              fontSize: 15,
              fontWeight: 700,
              lineHeight: 1.4,
              textAlign: 'center'
            }}>
              {t.noBodyDataYet}
            </div>
          )}
        </div>
      );
    })()}
    </div>
    </div>
    )}
    {!dashboardMeetState.isMeetDay && (
      <DashboardWorkoutAction workout={workouts[currentIndex]} t={t} preview={dayOffset > 0}
        onOpen={dayOffset > 0 ? () => selectDay(0) : openDashboardDay} />
    )}
  </div>
)}

      {screen === 'all' && (
        <AllWorkouts
          workouts={workouts}
          timeline={isSmartTrainingModel(trainingModel) ? programTimeline : null}
          planningUnavailable={projection?.error}
          currentIndex={currentIndex}
          completedWorkoutNumbers={completedWorkoutNumbers}
          currentCycle={currentCycle}
          onSelect={(idx, entry) => {
            setProgramPreview(entry?.projected || (entry && entry.cycle !== currentCycle) ? entry : null);
            if (Number.isInteger(idx)) setSelectedIndex(idx);
            setScreen('current');
          }}
          programProfile={programProfile}
          trainingModel={trainingModel}
          trainingFocus={trainingFocus}
          preparationMode={preparationMode}
          accessoryMode={accessoryMode}
          cooldownMode={cooldownMode}
          squatVariant={squatVariant}
          deadliftVariant={deadliftVariant}
          onApplyProgramSettings={applyProgramSettings}
          onChangeProgramProfile={changeProgramProfile}
          t={t}
          language={language}
          scheduleDateKeys={smartWorkoutScheduleDateKeys}
          scheduleToday={scheduleToday}
          weightUnit={weightUnit}
          benchPressVariant={benchPressVariant}
            athleteLevel={athleteLevel}
            eStrengthRatio={eStrengthRatio}
            eStrengthMax={eStrengthMax}
            latestBodyWeight={latestBodyWeight}
        />
      )}

      {screen === 'stats' && (
        <StatsScreen
          history={history}
          bodyWeights={bodyWeights}
          currentCycle={currentCycle}
          currentIndex={currentIndex}
          currentWorkoutNumber={getEntryWorkoutNumber(workouts[currentIndex]) || (currentIndex + 1)}
          totalWorkouts={workouts.length}
          trainingModel={trainingModel}
          t={t}
          weightUnit={weightUnit}
          best1RMs={best1RMs}
          bestE1RMs={bestE1RMs}
          athleteLevel={athleteLevel}
          eStrengthRatio={eStrengthRatio}
          strengthMax={strengthMax}
          eStrengthMax={eStrengthMax}
          latestBodyWeight={latestBodyWeight}
          activescreen={statsTab}
          onChangeTab={setStatsTab}
          shareButtonStyle={compactModalActionButtonStyle}
          onShareStrength={() => setShareCard(buildAchievementCard({
            ...shareContext, cycle: currentCycle, workoutNumber: workouts[currentIndex]?.number || currentIndex + 1,
            dashboard: dashboardE1RMMetrics, dashboardRecentPrEvents, weightUnit, t,
          }))}
          onShareAchievements={stats => setShareCard(buildAchievementCard({ kind: 'consistency', stats, t }))}
          HeaderComponent={HiddenScreenTitle}
          LevelBadgeComponent={AthleteLevelBadge}
        />
      )}

      {screen === 'settings' && (
       <div style={fixedChromeScreenStyle(responsiveContentScreenStyle())}>


  <div data-testid="screen-scroll-content" style={settingsContentLayoutStyle()}>
    <HiddenScreenTitle title={t.settings} />
    <div
      className="kelani-settings-cluster"
      data-testid="regular-settings-cluster"
      style={regularSettingsClusterStyle()}
    >
      <WeightUnitSection
        weightUnit={weightUnit}
        setWeightUnit={setWeightUnit}
        weightRounding={weightRounding}
        setWeightRounding={setWeightRounding}
        weightLimits={weightLimits}
        setWeightLimits={setWeightLimits}
        bodyWeight={latestBodyDataEntry?.bodyWeight}
        t={t}
      />

      <BodyDataSection
        bodyData={latestBodyDataEntry}
        onSave={saveBodyWeight}
        t={t}
        weightUnit={weightUnit}
      />

      <RestDurationSection t={t} values={restDurations} onChange={setRestDurations} />


      <WorkoutSetupSection
        lifts={workouts[currentIndex]?.lifts?.map(block => block.lift)}
        trainingModel={trainingModel}
        workoutSetup={workoutSetup}
        onSave={saveWorkoutOptions}
        t={t}
      />

      {isSmartTrainingModel(trainingModel) && <TrainingFocusSection
        progression={workoutSetup.progression}
        activeProgram={workouts[currentIndex]?.smartIdealRoute?.progression ?? 'off'}
        onProgression={progression => setWorkoutSetup(current => ({ ...current, progression }))}
        trainingFocus={trainingFocus}
        weeklyTrainingDays={workoutSetup.weeklyTrainingDays}
        onWeeklyTrainingDays={weeklyTrainingDays => setWorkoutSetup(current =>
          normalizeWorkoutSetup({ ...current, weeklyTrainingDays }))}
        trainingApproach={workoutSetup.trainingApproach}
        onChangeApproach={trainingApproach => setWorkoutSetup(current => ({ ...current, trainingApproach }))}
        onChange={setTrainingFocus}
        athleteLevel={athleteLevel}
        t={t}
      />}

      <ModelSection
        trainingModel={trainingModel}
        switchToSmart={switchClassicToSmart}
        switchBlocked={!canSwitchClassicToSmart(trainingModel, workouts[currentIndex])}
        t={t}
      />

      <LanguageSection
        language={language}
        setLanguage={setLanguage}
        t={t}
      />

      <DataSection
        t={t}
        profileForExport={hasLoadedData ? storedData : undefined}
        onReset={() => { setResetCredentialError(false); setShowResetConfirm(true); }}
      />

      {syncService && <div ref={setSyncSettingsHost} style={{ display: 'contents' }} />}

      <SettingsCard
        label={t.calendarTitle} tone="data"
        onAction={openCalendarSettings}
      />

      <SettingsCard label={t.aboutAndUpdates} onAction={() => {
        setShowProjectVerification(false);
        prepareUpdatesSettings();
        setShowAboutUpdates(true);
      }} />
      <StartNewCycleSection
        t={t}
        onStartNewCycle={handleStartNewCycle}
        hasProgress={Boolean(!workouts[currentIndex]?.completed && workoutHasUserProgress(workouts[currentIndex]))}
        isOpen={showStartCycleConfirm}
        onOpen={() => setShowStartCycleConfirm(true)}
        onClose={() => setShowStartCycleConfirm(false)}
      />
    </div>

  </div>

</div>
      )}
    {screen === 'completed' && completedWorkoutCanStartNewCycle && (
      <CycleCompletedScreen
        history={history}
        currentCycle={currentCycle}
        t={t}
        weightUnit={weightUnit}
        theme={THEME}
        header={<><CompletedScreenHeader greeting={!profileSaveFailed && greet(t.nicknameCycle)} title={t.cycleCompleted} message={profileSaveFailed ? '' : t.cycleCompletedSaved} />
          <CompletionVolume shareWorkout={isSmartTrainingModel(trainingModel)} variant={benchPressVariant} onShare={shareResult} workout={completedWorkout} history={history} cycle={currentCycle} unit={weightUnit} language={language} t={t} /></>}
        containerStyle={completedWorkoutScreenStyle()}
        contentStyle={scrollableScreenContentStyle()}
        download={!activeMilestoneCelebration && resultDownload} sharing={sharingResult} shareFailed={resultShareFailed && !activeMilestoneCelebration}
        onShareMeet={shareMeetResults}
        onShare={() => shareResult(buildAchievementCard({ ...shareContext, kind: 'cycle', history, cycle: currentCycle, t, weightUnit }))}
      />
    )}
    {screen === 'completed' && !completedWorkoutCanStartNewCycle && completedWorkout?.type === 'rest' && (
      <CompletedRestDay cycle={currentCycle} workout={completedWorkout} {...{ history, language, t }}
        saveFailed={profileSaveFailed} correction={isSmartTrainingModel(trainingModel) && { prs, oneRMs, onSave: saveWorkoutCorrection }} />
    )}
    {screen === 'completed' && !completedWorkoutCanStartNewCycle && completedWorkout?.type !== 'rest' && (
  <div style={completedWorkoutScreenStyle()}>
      <div data-testid="screen-scroll-content"
        style={scrollableScreenContentStyle({ background: 'transparent', border: 'none', borderRadius: 12, padding: '4px 0', boxSizing: 'border-box', textAlign: 'center' })}>
      {isSmartTrainingModel(trainingModel) && completedWorkout?.completed && completedWorkout.type === 'training' && !completedWorkoutIsMeet ? (
        <TrainingResult workout={completedWorkout} cycle={currentCycle} unit={weightUnit} variant={benchPressVariant}
          {...{ history, language, t }} onShare={shareResult}
          greeting={!profileSaveFailed && greet(t.nicknameWorkout)}
          message={profileSaveFailed ? '' : nickname ? t.nicknameSaved : t.goodJobSaved} />
      ) : <>
        <CompletedScreenHeader
          greeting={!profileSaveFailed && !completedWorkoutIsMeet && greet(completedWorkoutCanStartNewCycle ? t.nicknameCycle : t.nicknameWorkout)}
          title={completedWorkoutIsMeet ? t.meetCompleted
            : completedWorkoutCanStartNewCycle ? t.cycleCompleted
            : t.workoutCompleted}
          message={profileSaveFailed ? '' : completedWorkoutIsMeet ? t.meetCompletedSaved
            : completedWorkoutCanStartNewCycle ? (nickname ? t.nicknameBothSaved : t.workoutAndCycleSaved)
            : nickname ? t.nicknameSaved : t.goodJobSaved}
        />

        <div style={{ display: 'grid', boxSizing: 'border-box', alignContent: 'start', rowGap: 8 }}>
        <CompletionVolume shareWorkout={isSmartTrainingModel(trainingModel)} variant={benchPressVariant} onShare={shareResult} workout={completedWorkout} history={history} cycle={currentCycle} unit={weightUnit} language={language} t={t} />

        {completedWorkoutIsMeet && (
          <div style={{
            background: 'transparent',
            border: 'none',
            color: THEME.text,
            borderRadius: 8,
            padding: '6px 4px',
            marginBottom: 6,
            textAlign: 'center'
          }}>
            <div style={{
              color: THEME.muted,
              fontSize: responsiveFontSize(13),
              fontWeight: 800,
              marginBottom: 3
            }}>
              {t.achievedTotal || t.total}
            </div>
            <div style={{
              color: THEME.primary,
              fontSize: responsiveFontSize(28),
              fontWeight: 900,
              lineHeight: 1,
              marginBottom: 8
            }}>
              {completedMeetAchievedTotal
                ? formatWeightFromKg(completedMeetAchievedTotal, weightUnit)
                : '-'}
            </div>
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
              gap: 6
            }}>
              {completedMeetAchievedLiftResults.map(result => (
                <div key={`standard-achieved-${result.lift}`} style={{ padding: '3px 2px' }}>
                  <div style={{
                    color: THEME.muted,
                    fontSize: responsiveFontSize(13),
                    fontWeight: 800,
                    marginBottom: 3
                  }}>
                    {liftLabel(result.lift, t)}
                  </div>
                  <div style={meetCompletedAchievedWeightStyle()}>
                    {result.weight ? formatWeightFromKg(result.weight, weightUnit) : '-'}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {shouldShowCompletedWorkoutMetadata(completedWorkout, completedWorkoutIsMeet) && (() => {
          const liftNames = (completedWorkout.lifts || [])
            .map(liftBlock => workoutLiftBlockLabel(liftBlock, t, benchPressVariant))
            .filter(Boolean)
            .join(' + ');

          const effortLabel = getWorkoutEffortLabel(completedWorkout?.workoutEffort, t);
          const automaticTooHardSetCount = !completedWorkout?.workoutEffortManuallyChosen &&
            ['hard', 'tooMuch', 'veryhard', 'max']
            .includes(completedWorkout?.workoutEffort)
            ? countFailedOrSkippedSetsFromSnapshot(completedWorkout)
            : 0;

          const summaryRow = (label, value) => (
            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              gap: 12,
              marginBottom: 4
            }}>
              <span style={{ color: THEME.text, fontWeight: 700 }}>{label}</span>
              <strong style={{ color: '#ffffff', textAlign: 'right' }}>{value}</strong>
            </div>
          );

          return (
            <div style={{
              background: 'transparent',
              border: 'none',
              color: THEME.text,
              borderRadius: 8,
              padding: '4px 12px',
              marginBottom: 4,
              textAlign: 'left'
            }}>
              {summaryRow(t.lifts || t.lift, liftNames || '-')}
              {summaryRow(t.workout, completedWorkout?.number || '-')}
              {summaryRow(t.cycle, currentCycle)}
              {summaryRow(t.workoutEffortWas, effortLabel || '-')}
              {automaticTooHardSetCount > 0 && (
                <p style={{
                  color: THEME.muted,
                  fontSize: responsiveFontSize(12),
                  margin: '2px 0 0',
                  textAlign: 'left'
                }}>
                  {automaticTooHardSetCount === 1
                    ? t.workoutEffortAutoTooMuchOne
                    : t.workoutEffortAutoTooMuch.replace('{count}', automaticTooHardSetCount)}
                </p>
              )}
            </div>
          );
        })()}


        {(completedWorkout?.lifts || []).length === 0 && getWorkoutEffortText(completedWorkout?.workoutEffort, t) && (
          <div style={{
            margin: '0 auto 16px',
            padding: '10px 14px',
            borderRadius: 10,
            border: 'none',
            background: 'transparent',
            maxWidth: 260,
            textAlign: 'center'
          }}>
            <div style={{
              color: THEME.muted,
              fontSize: responsiveFontSize(12),
              fontWeight: 800,
              marginBottom: 3
            }}>
              {t.workoutEffort}
            </div>

            <div style={{
              color: THEME.primary,
              fontSize: responsiveFontSize(18),
              fontWeight: 900,
              lineHeight: 1.1
            }}>
              {getWorkoutEffortText(completedWorkout.workoutEffort, t)}
            </div>
          </div>
        )}

        <div style={{
          display: (
            completedWorkout?.type === 'meet' ||
            completedSummaryForRender?.type === 'meet' ||
            !(completedSummaryForRender?.results || []).some(result => result.trackStrength !== false)
          ) ? 'none' : undefined,
          background: 'transparent',
          border: 'none',
          color: THEME.text,
          borderRadius: 8,
          padding: '4px 12px',
          marginBottom: 6,
          textAlign: 'left'
        }}>
          {(() => {
            const row = (label, value, isPR, estimated = false) => (
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 3 }}>
                <span style={{ color: THEME.text, fontWeight: 700 }}>{label}</span>
                <strong style={{ color: '#ffffff' }}>
                  {formatEstimatedWeightFromKg(value, weightUnit)} {isPR ? '🚀' : ''}
                </strong>
              </div>
            );

            const liftSummaries = buildCompletedWorkoutLiftSummaries({
              completedSummary: completedSummaryForRender,
              completedWorkout,
              best1RMs,
              bestE1RMs,
              prs,
            });

            return liftSummaries.map((summary, index) => (
              <div key={summary.lift} style={{ marginTop: index === 0 ? 0 : 8 }}>
                <div style={{
                  color: ({
                    Squat: THEME.red,
                    Bench: THEME.primary,
                    Deadlift: THEME.yellow,
                  }[summary.lift] || THEME.primary),
                  fontSize: responsiveFontSize(16),
                  fontWeight: 900,
                  marginBottom: 4,
                  textAlign: 'center'
                }}>
                  {liftLabel(summary.lift, t)} · {t.oneRME1RMHeading}
                </div>

                {row(t.oneRMToday, summary.oneRMToday, summary.is1RMPR)}
                {row(t.e1RMToday, summary.e1RMToday, summary.isE1RMPR, true)}
                {row(t.best1RM, summary.best1RM, summary.is1RMPR)}
                {row(t.bestE1RM, summary.bestE1RM, summary.isE1RMPR, true)}
              </div>
            ));
          })()}
        </div>

        {/* FORCE_MULTI_LIFT_COMPLETED_SETS_START */}
        {(completedWorkout?.lifts || []).length > 0 && (
          <div style={{
            background: 'transparent',
            border: 'none',
            color: THEME.text,
            borderRadius: 8,
            padding: '4px',
            marginBottom: 4,
            textAlign: 'left'
          }}>
            {(completedWorkout.lifts || []).map((liftBlock, liftIndex) => (
              <div
                key={`force-completed-lift-${liftBlock.lift}`}
                style={{
                  marginTop: liftIndex === 0 ? 0 : 8,
                  paddingTop: 0,
                }}
              >
                <div style={{
                  color: ({
                    Squat: THEME.red,
                    Bench: THEME.primary,
                    Deadlift: THEME.yellow,
                  }[liftBlock.lift] || THEME.primary),
                  fontSize: responsiveFontSize(16),
                  fontWeight: 900,
                  marginBottom: 4
                }}>
                  {workoutLiftBlockLabel(liftBlock, t, benchPressVariant)}
                </div>

                <CompletedSets {...{ liftBlock, completedWorkoutIsMeet, weightUnit, benchPressVariant, t }} />
              </div>
            ))}
          </div>
        )}
        {/* FORCE_MULTI_LIFT_COMPLETED_SETS_END */}

        <ResultShareActions t={t} sharing={sharingResult} onShareMeet={shareMeetResults} />
        </div>

      </>}
      <DownloadNotice t={t} name={!activeMilestoneCelebration && resultDownload} />
      {resultShareFailed && !activeMilestoneCelebration && <p role="alert">{t.shareError}</p>}
      </div>
  </div>
)}

{screen === 'completed' && activeMilestoneCelebration && (
  <MilestoneCelebrationModal
    celebration={activeMilestoneCelebration}
    download={resultDownload} sharing={sharingResult} shareFailed={resultShareFailed}
    shareOpen={Boolean(shareCard)}
    onShare={() => shareResult(buildAchievementCard({ ...shareContext, kind: 'milestone', celebration: activeMilestoneCelebration, t, weightUnit }))}
    t={t}
    weightUnit={weightUnit}
    onClose={() => setActiveMilestoneCelebration(null)}
  />
)}

      <AboutSupportModals
        t={t}
        newsOpen={showWhatsNew}
        shareOpen={Boolean(shareCard)}
        currentVersion={visibleVersion}
        updateChannel={updateChannel}
        latestVersion={latestAvailableVersion}
        checkStatus={playInstallation ? playUpdates.status : updateCheckStatus}
        checkAutomatically={playInstallation ? playUpdates.enabled : checkForUpdatesAutomatically}
        onCheckAutomaticallyChange={playInstallation ? playUpdates.change : setCheckForUpdatesAutomatically}
        onCheck={playInstallation ? () => playUpdates.check() : () => performUpdateCheck({ automatic: false })}
        onOpenWhatsNew={() => setShowWhatsNew(true)}
        onOpenUpdateLink={openUpdateDownload}
        isOpen={showAboutUpdates}
        onClose={() => {
          setShowProjectVerification(false);
          setShowAboutUpdates(false);
        }}
        projectOpen={showProjectVerification}
        onProjectOpen={() => setShowProjectVerification(true)}
        onProjectBack={() => setShowProjectVerification(false)}
      />

{shareCard && (
  <AchievementShareModal nested={sharePreview.nested || showAboutUpdates || Boolean(activeMilestoneCelebration)} card={shareCard} t={t} onClose={() => setShareCard(null)}
    Modal={SettingsModal} buttonStyle={compactModalActionButtonStyle} />
)}

{showWhatsNew && (
  <WhatsNewModal
    nested={showAboutUpdates}
    t={t}
    version={visibleVersion}
    showAfterUpdates={showWhatsNewAfterUpdates}
    onShowAfterUpdatesChange={setShowWhatsNewAfterUpdates}
    onClose={closeWhatsNew}
  />
)}

{showCalendarSettings && (
  <CalendarSettingsModal
    t={t}
    classic={!isSmartTrainingModel(trainingModel)}
    settings={calendarIntegration}
    onChange={value => {
      calendarFeedbackSessionRef.current = calendarModalSessionRef.current;
      setCalendarSyncStatus('idle');
      setCalendarIntegration(normalizeCalendarIntegrationSettings(value));
    }}
    onSync={restoreMissingEvents => syncCalendar(false, restoreMissingEvents)}
    syncStatus={calendarSyncStatus}
    syncing={calendarSyncing}
    pickerOpen={showCalendarPicker}
    onPickerOpenChange={setShowCalendarPicker}
    onClose={closeCalendarSettings}
  />
)}

{playUpdates.notice && <PlayUpdateNotice t={t} dismiss={playUpdates.dismiss} later={playUpdates.later} openStore={openUpdateDownload} />}

{canCheckGitHubUpdates(updateChannel) && showUpdateAvailable && latestAvailableVersion && (
  <UpdateAvailableModal
    t={t}
    currentVersion={visibleVersion}
    updateChannel={updateChannel}
    latestVersion={latestAvailableVersion}
    checkAutomatically={checkForUpdatesAutomatically}
    onCheckAutomaticallyChange={setCheckForUpdatesAutomatically}
    onOpenLink={openUpdateDownload}
    onClose={closeUpdateAvailable}
  />
)}

{false && showNewCycle && screen === 'completed' && (
  <NewCycleModal
    prs={prs}
    onStart={handleStartNewCycle}
    t={t}
  />
)}

{showWorkoutEffortPrompt && (
  <WorkoutEffortSheet t={t} onChoose={completeWorkout} onCancel={() => setShowWorkoutEffortPrompt(false)} />
)}

{plateCalculator !== null && (
  <React.Suspense fallback={null}>
    <PlateCalculator
      weightKg={plateCalculator.weightKg}
      weightUnit={weightUnit}
      adjustmentNote={plateCalculator.adjustmentNote}
      weightLimitDisabled={plateCalculator.weightLimitDisabled}
      onToggleWeightLimit={plateCalculator.onToggleWeightLimit ? () => {
        plateCalculator.onToggleWeightLimit();
        setPlateCalculator(null);
      } : null}
      incrementKg={normalizeWeightRounding(weightRounding)[(programPreview?.workout || workouts[selectedIndex])?.type === 'meet' ? 'meet' : 'training']}
      onClose={() => setPlateCalculator(null)}
      theme={THEME}
      t={t}
    />
  </React.Suspense>
)}
{showResetConfirm && (
  <SettingsModal title={t.resetConfirmTitle} zIndex={600} onClose={() => setShowResetConfirm(false)}>
    <div role="alertdialog" aria-modal="true" aria-label={t.resetConfirmTitle} aria-describedby="reset-warning">
      <ConfirmationMessage id="reset-warning">{t.resetConfirmText}</ConfirmationMessage>
      {resetCredentialError && <p role="alert">{t.profileSyncRememberError}</p>}
      <ConfirmationActions t={t} cancelLabel={t.resetConfirmCancel} label={t.resetConfirmConfirm}
        variant="danger" onCancel={() => setShowResetConfirm(false)} onConfirm={handleResetApp} />
    </div>
  </SettingsModal>
)}

      <BottomNav screen={screen} onChange={changeScreen} t={t} />
    </div>
  );
}
