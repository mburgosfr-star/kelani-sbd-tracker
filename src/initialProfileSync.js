import LZString from 'lz-string';
import {
  compactProfileCheckpoint, packProfileSnapshots, PROFILE_SYNC_BASE_KEY, readProfile, replaceProfile,
  unpackProfileSnapshots,
} from './workoutPersistence';
import { workoutHasUserProgress } from './workoutStateMerge';
import { normalizeBodyWeights } from './workoutHistoryStats';
import { compareFullProfiles, sameValue } from './profileSyncComparison';
import {
  canChooseWeighing, canChooseWorkout, createSyncBase, hasStartedWorkoutOverlap, mergeSyncedProfile,
} from './profileSyncMerge';
import { compareSyncWeighings, compareSyncWorkouts } from './profileSyncRecords';
import { applyWorkoutResolutions, readWorkoutResolutions } from './profileSyncWorkoutResolution';

// Calendar access and active sets belong to the installation.
const deviceSettings = ['calendarIntegration', 'restTimeSeconds'];
const sharedFields = [
  'restDurations', 'language', 'weightUnit', 'programProfile', 'accessoryMode', 'preparationMode', 'workoutSetup',
  'weightRounding', 'weightLimits', 'trainingFocus', 'cooldownMode', 'squatVariant',
  'deadliftVariant', 'benchPressVariant', 'showWhatsNewAfterUpdates', 'checkForUpdatesAutomatically',
  'smartIdealRouteStartCycle', 'meetPlannerAttempts', 'meetPrepChecklist',
  'strengthRatioMaxes', 'accessoryPRs', 'prs', 'oneRMs', 'currentCycle', 'trainingModel',
];
const profileFields = ['version', 'oneRMStateVersion', 'strengthPrecisionVersion', ...sharedFields];
function sharedValues(profile) {
  return Object.fromEntries(sharedFields.filter(key => profile[key] !== undefined)
    .map(key => [key, profile[key]]));
}
export const PROFILE_SYNC_RECOVERY_KEY = 'kelani-profile-sync-recovery-v1';

function projectProfile(profile) {
  return {
    ...Object.fromEntries(profileFields.filter(field => profile[field] !== undefined)
      .map(field => [field, profile[field]])),
    history: [...profile.history].sort(compareSyncWorkouts),
    bodyWeights: normalizeBodyWeights(profile).sort(compareSyncWeighings),
  };
}

function readSnapshot(snapshot, validateProfile) {
  if (snapshot?.formatVersion !== 1 || !validateProfile(snapshot.profile)) {
    throw new Error('Invalid initial sync profile');
  }
  const workoutResolutions = readWorkoutResolutions(snapshot);
  return {
    ...projectProfile(snapshot.profile),
    ...(Object.keys(workoutResolutions).length && { workoutResolutions }),
  };
}

function rememberBase(storage, session, profile) {
  storage.setItem(PROFILE_SYNC_BASE_KEY, JSON.stringify({
    account: session.account, baseline: { ...createSyncBase(profile), shared: sharedValues(profile) },
  }));
}

function readBase(storage, session, validateProfile) {
  const base = JSON.parse(storage.getItem(PROFILE_SYNC_BASE_KEY));
  if (base?.account !== session.account) return null;
  if (Array.isArray(base?.baseline?.workoutSlots) && Array.isArray(base.baseline.bodyWeights)) {
    return base.baseline;
  }
  return validateProfile(base?.profile) ? createSyncBase(base.profile) : null;
}

function reportConflict(snapshot, account, local, onConflict) {
  onConflict?.(compareFullProfiles(account, projectProfile(local)), { snapshot, local });
  return 'conflict';
}

const compressedRecoveryPrefix = 'lz-utf16:';

function recoveryRecords(storage) {
  const saved = storage.getItem(PROFILE_SYNC_RECOVERY_KEY);
  if (saved == null) return [];
  const json = saved.startsWith(compressedRecoveryPrefix)
    ? LZString.decompressFromUTF16(saved.slice(compressedRecoveryPrefix.length))
    : saved;
  const records = JSON.parse(json);
  if (!Array.isArray(records)) throw new Error('Invalid recovery archive');
  return records;
}

export function readProfileSyncRecovery(storage, account) {
  const records = recoveryRecords(storage);
  return records.filter(record => record.account === account)
    .map(record => ({ ...record, profile: unpackProfileSnapshots(record.profile) }));
}

function saveRecovery(storage, record) {
  const records = recoveryRecords(storage);
  if (!records.some(previous => previous.account === record.account &&
      previous.side === record.side && sameValue(unpackProfileSnapshots(previous.profile), record.profile))) {
    const data = JSON.stringify([record, ...records].map(backup => ({
      ...backup, profile: packProfileSnapshots(backup.profile),
    })));
    try {
      storage.setItem(PROFILE_SYNC_RECOVERY_KEY, data);
    } catch (error) {
      if (error.name !== 'QuotaExceededError') throw error;
      compactProfileCheckpoint(storage);
      storage.setItem(PROFILE_SYNC_RECOVERY_KEY, compressedRecoveryPrefix + LZString.compressToUTF16(data));
    }
  }
}

export async function applyInitialProfileBasis({
  storage, session, service, validateProfile, expected, basis, onConflict,
}) {
  if (typeof service.replaceInitialProfile !== 'function' || !expected ||
      !['account', 'device'].includes(basis)) throw new Error('Invalid profile basis');

  const snapshot = await service.readInitialProfile(session);
  const local = readProfile(storage);
  if (!snapshot || !local) return 'changed';
  if (!validateProfile(local)) throw new Error('Invalid local profile');
  const account = readSnapshot(snapshot, validateProfile);
  const reviewChanged = current => {
    const currentLocal = readProfile(storage);
    if (current && currentLocal && validateProfile(currentLocal)) {
      reportConflict(current, readSnapshot(current, validateProfile), currentLocal, onConflict);
    }
    return 'changed';
  };
  if (!sameValue(snapshot, expected.snapshot) || !sameValue(local, expected.local)) {
    return reviewChanged(snapshot);
  }

  saveRecovery(storage, {
    account: session.account,
    side: basis === 'account' ? 'device' : 'account',
    profile: basis === 'account' ? local : snapshot.profile,
    savedAt: new Date().toISOString(),
  });

  if (basis === 'account') {
    const settings = Object.fromEntries(
      [...sharedFields, ...deviceSettings].filter(key => Object.hasOwn(local, key)).map(key => [key, local[key]]),
    );
    replaceProfile(storage, { ...settings, ...projectProfile(account) });
    rememberBase(storage, session, account);
    return 'restored';
  }

  const result = await service.replaceInitialProfile(session, {
    expected: snapshot,
    replacement: { formatVersion: 1, profile: projectProfile(local) },
    isLocalCurrent: () => sameValue(local, readProfile(storage)),
  });
  if (result.applied && sameValue(local, readProfile(storage))) {
    rememberBase(storage, session, readSnapshot(result.snapshot, validateProfile));
    return 'applied';
  }
  return reviewChanged(result.snapshot);
}

async function reconcileProfiles({
  storage, session, service, validateProfile, base, local, snapshot, choices = {}, onMergeConflict,
}) {
  const account = readSnapshot(snapshot, validateProfile);
  const merged = await mergeSyncedProfile(base, account, local, choices);
  if (merged.workoutConflicts.length || merged.weighingConflicts.length ||
      hasStartedWorkoutOverlap(local, merged.history)) {
    onMergeConflict?.(merged, { snapshot, local });
    return merged.workoutConflicts.length || merged.weighingConflicts.length
      ? 'merge-conflict' : 'started-workout';
  }

  const { history, bodyWeights, workoutSelections } = merged;
  const repaired = workoutSelections.length
    ? await applyWorkoutResolutions({ base, account, local, history, selections: workoutSelections })
    : { history };
  const shared = {};
  let recoverLocal = false;
  for (const key of sharedFields) {
    const remote = account[key];
    const device = local[key];
    const previous = base.shared?.[key] ?? base[key];
    if (remote === undefined && device === undefined) continue;
    if (remote === undefined || sameValue(remote, previous)) shared[key] = device ?? remote;
    else {
      shared[key] = remote;
      if (!Object.hasOwn(repaired.local ?? {}, key) && device !== undefined &&
          !sameValue(device, previous) && !sameValue(device, remote)) recoverLocal = true;
    }
  }
  const updatedAccount = { ...account, ...shared, ...repaired.account, history: repaired.history, bodyWeights };
  const updatedLocal = { ...local, ...shared, ...repaired.local, history: repaired.history, bodyWeights };
  if (!validateProfile(updatedAccount) || !validateProfile(updatedLocal)) {
    throw new Error('Conflict resolution produced an invalid profile');
  }
  const isLocalCurrent = () => sameValue(local, readProfile(storage));
  if (!isLocalCurrent()) return 'changed';

  const keptSides = [...Object.values(choices.weighings ?? {}), ...workoutSelections.map(selection => selection.side)];
  const rejected = new Set(keptSides.map(side => side === 'account' ? 'device' : 'account'));
  if (recoverLocal) rejected.add('device');
  for (const side of rejected) {
    saveRecovery(storage, {
      account: session.account, side, profile: side === 'device' ? local : snapshot.profile,
      savedAt: new Date().toISOString(),
    });
  }

  if (!sameValue(updatedAccount, account)) {
    const result = await service.replaceInitialProfile(session, {
      expected: snapshot, replacement: { formatVersion: 1, profile: updatedAccount }, isLocalCurrent,
    });
    if (!result.applied || !isLocalCurrent()) return 'changed';
    if (!sameValue(readSnapshot(result.snapshot, validateProfile), updatedAccount)) {
      throw new Error('The confirmed profile does not match the synchronized profile');
    }
  }

  const localChanged = !sameValue(repaired.history, local.history) ||
    !sameValue(bodyWeights, normalizeBodyWeights(local)) ||
    (repaired.local && Object.keys(repaired.local).some(key => !sameValue(repaired.local[key], local[key])));
  const settingsChanged = !sameValue(sharedValues(updatedLocal), sharedValues(local));
  if (localChanged || settingsChanged) {
    // Regenerate untouched prescriptions from the merged settings and history.
    // Keep an active workout on this device until it has been finished.
    if (!local.inProgress?.workouts?.some(workout => !workout?.completed && workoutHasUserProgress(workout))) {
      delete updatedLocal.inProgress;
    }
    replaceProfile(storage, updatedLocal);
  }
  rememberBase(storage, session, updatedAccount);
  return localChanged || settingsChanged ? 'received' : 'synced';
}

export async function resolveProfileSyncRecords({
  storage, session, service, validateProfile, expected, choices, onMergeConflict,
}) {
  const base = readBase(storage, session, validateProfile);
  const snapshot = await service.readInitialProfile(session);
  const local = readProfile(storage);
  if (!base || !snapshot || !local || !sameValue(snapshot, expected.snapshot) ||
      !sameValue(local, expected.local)) return 'changed';
  const { workoutConflicts, weighingConflicts } = await mergeSyncedProfile(
    base, readSnapshot(snapshot, validateProfile), local,
  );
  const matches = (conflicts, selected, canChoose) => (
    Object.keys(selected).length === conflicts.length &&
    conflicts.every(conflict => canChoose(conflict) && ['account', 'device'].includes(selected[conflict.key]))
  );
  if ((!workoutConflicts.length && !weighingConflicts.length) ||
      !matches(workoutConflicts, choices.workouts ?? {}, canChooseWorkout) ||
      !matches(weighingConflicts, choices.weighings ?? {}, canChooseWeighing)) return 'changed';
  return reconcileProfiles({
    storage, session, service, validateProfile, base, local, snapshot, choices, onMergeConflict,
  });
}

export async function synchronizeInitialProfile({
  storage, session, service, validateProfile, onConflict, onMergeConflict,
}) {
  const local = readProfile(storage);
  if (local && !validateProfile(local)) throw new Error('Invalid local profile');

  let remote = await service.readInitialProfile(session);
  // Seeding is atomic so a concurrent first upload can still return a
  // different account profile for comparison.
  if (remote === null && local) {
    if (typeof service.replaceInitialProfile === 'function' && readBase(storage, session, validateProfile)) {
      return 'changed';
    }
    const current = readProfile(storage);
    if (!current) return 'empty';
    if (!validateProfile(current)) throw new Error('Invalid local profile');
    remote = await service.seedInitialProfile(session, {
      formatVersion: 1, profile: projectProfile(current),
    });
  }
  if (remote === null) return 'empty';

  const account = readSnapshot(remote, validateProfile);
  const current = readProfile(storage);
  if (current) {
    if (!validateProfile(current)) throw new Error('Invalid local profile');
    const device = projectProfile(current);
    const canMerge = typeof service.replaceInitialProfile === 'function';
    if (sameValue(device, projectProfile(account))) {
      if (canMerge) rememberBase(storage, session, account);
      return 'uploaded';
    }
    const base = canMerge ? readBase(storage, session, validateProfile) : null;
    if (base) {
      return reconcileProfiles({
        storage, session, service, validateProfile, base, local: current, snapshot: remote, onMergeConflict,
      });
    }
    return reportConflict(remote, account, current, onConflict);
  }

  if (local) return 'conflict';
  replaceProfile(storage, projectProfile(account));
  if (typeof service.replaceInitialProfile === 'function') rememberBase(storage, session, account);
  return 'restored';
}
