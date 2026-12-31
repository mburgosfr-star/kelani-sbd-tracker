import { sharesWorkout, chooseDraft, currentDraft, checkDraft, installDraft, finished } from './openWorkoutSync';
import { processArchive } from './recoveryArchive';
import { runRecoveryTask } from './recoveryTask';
import {
  captureProfileStorage, PROFILE_KEY, PROFILE_SYNC_BASE_KEY, readProfile, replaceProfile,
} from './workoutPersistence';
import { workoutHasUserProgress } from './workoutStateMerge';
import { getCompletedWorkoutNumbers, normalizeBodyWeights } from './workoutHistoryStats';
import { compareFullProfiles, sameValue } from './profileSyncComparison';
import {
  canChooseWeighing, canChooseWorkout, createSyncBase, hasStartedWorkoutOverlap, mergeSyncedProfile,
} from './profileSyncMerge';
import { compareSyncWeighings, compareSyncWorkouts } from './profileSyncRecords';
import { applyWorkoutResolutions, readWorkoutResolutions } from './profileSyncWorkoutResolution';

export function getProfileSyncErrorKey(error) {
  if (error?.name === 'QuotaExceededError') return 'profileSyncStorageFull';
  if (error?.name === 'RecoveryTimeoutError') return 'profileSyncRecoveryTimeout';
  if (error?.name === 'TimeoutError' || error?.status === 504) return 'profileSyncTimeout';
  return 'profileSyncError';
}

// Calendar access and timer state belong to the installation.
const deviceSettings = ['calendarIntegration', 'restTimeSeconds'];
const sharedFields = [
  'restDurations', 'language', 'weightUnit', 'programProfile', 'accessoryMode', 'preparationMode', 'workoutSetup',
  'weightRounding', 'weightLimits', 'savedLiftReductions', 'trainingFocus', 'liftPriority', 'cooldownMode', 'squatVariant',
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
const emptySyncBase = { workoutSlots: [], bodyWeights: [] };

function readSyncProfile(storage) {
  const local = readProfile(storage);
  if (!local || local.language !== undefined) return local;
  // Before language was part of the profile it lived in a separate preference.
  const language = storage.getItem('language');
  return ['ca', 'en', 'nl'].includes(language) ? { ...local, language } : local;
}

function deviceProfile(profile, storage, session, account = {}) {
  const result = projectProfile(profile);
  if (sharesWorkout(storage, session)) {
    result.openWorkout = currentDraft(profile);
    checkDraft(result);
  } else if (account.openWorkout !== undefined) {
    result.openWorkout = finished(profile, account.openWorkout) ? null : account.openWorkout;
  } else delete result.openWorkout;
  return result;
}

// Older clients omit progression even when they send the rest of workoutSetup.
// Only an explicit "off" switches away from a progressive route.
function keepRoute(profile, fallback) {
  const progression = fallback.workoutSetup?.progression;
  if (profile.workoutSetup?.progression !== undefined || progression === undefined) return profile;
  return { ...profile, workoutSetup: { ...(profile.workoutSetup ?? fallback.workoutSetup), progression } };
}

function downloadProfile(account, storage, session) {
  return installDraft(projectProfile(account), sharesWorkout(storage, session) ? account.openWorkout : null);
}

function projectProfile(profile) {
  return {
    ...Object.fromEntries(profileFields.filter(field => profile[field] !== undefined)
      .map(field => [field, profile[field]])),
    ...(profile.openWorkout !== undefined && { openWorkout: profile.openWorkout }),
    history: [...profile.history].sort(compareSyncWorkouts),
    bodyWeights: normalizeBodyWeights(profile).sort(compareSyncWeighings),
  };
}

function readSnapshot(snapshot, validateProfile) {
  if (snapshot?.formatVersion !== 1 || !validateProfile(snapshot.profile)) {
    throw new Error('Invalid initial sync profile');
  }
  checkDraft(snapshot.profile);
  const workoutResolutions = readWorkoutResolutions(snapshot);
  return {
    ...projectProfile(snapshot.profile),
    ...(Object.keys(workoutResolutions).length && { workoutResolutions }),
  };
}

function rememberBase(storage, session, profile, revision) {
  storage.setItem(PROFILE_SYNC_BASE_KEY, JSON.stringify({
    account: session.account, baseline: { revision, ...(sharesWorkout(storage, session) && { openWorkout: profile.openWorkout ?? null }), ...createSyncBase(profile), shared: sharedValues(profile) },
  }));
}

// Use the last acknowledged account baseline, never the currently selected
// workout. A second device can still have an upload pending.
export function lastConfirmedWorkout(storage, account) {
  let saved;
  try {
    saved = JSON.parse(storage.getItem(PROFILE_SYNC_BASE_KEY));
  } catch {
    // No reliable confirmation to display. The sync path reports storage errors.
    return null;
  }
  const slots = saved?.baseline?.workoutSlots;
  if (!account || saved?.account !== account || !Array.isArray(slots)) return null;
  let latest = null;
  for (const slot of slots) {
    const [cycle, workout] = String(slot).split(':').map(Number);
    if (!Number.isSafeInteger(cycle) || cycle < 1 || !Number.isSafeInteger(workout) || workout < 1) continue;
    if (!latest || cycle > latest.cycle || (cycle === latest.cycle && workout > latest.workout)) {
      latest = { cycle, workout };
    }
  }
  return latest;
}

function readBase(storage, session, validateProfile) {
  const base = JSON.parse(storage.getItem(PROFILE_SYNC_BASE_KEY));
  if (base?.account !== session.account) return null;
  if (Array.isArray(base?.baseline?.workoutSlots) && Array.isArray(base.baseline.bodyWeights)) {
    return base.baseline;
  }
  return validateProfile(base?.profile) ? createSyncBase(base.profile) : null;
}

function reportConflict(snapshot, account, local, onConflict, draftConflict = false) {
  const comparison = compareFullProfiles(account, projectProfile(local));
  if (draftConflict) {
    comparison.requiresBasisChoice = true;
    comparison.openWorkoutConflict = true;
    comparison.profiles.account.openNumber = account.openWorkout?.workout.number;
    comparison.profiles.device.openNumber = currentDraft(local)?.workout.number;
  }
  onConflict?.(comparison, { snapshot, local });
  return 'conflict';
}

export function readProfileSyncRecovery(storage, account) {
  return processArchive({ saved: storage.getItem(PROFILE_SYNC_RECOVERY_KEY), account });
}

export function loadProfileSyncRecovery(storage, account, selection) {
  return runRecoveryTask({ saved: storage.getItem(PROFILE_SYNC_RECOVERY_KEY), account, listOnly: !selection, selection });
}

async function saveRecovery(storage, record, current, capture) {
  const saved = storage.getItem(PROFILE_SYNC_RECOVERY_KEY);
  const archive = await runRecoveryTask({ saved, record });
  // Another tab, a sign-out or a new workout can supersede this request.
  if (!current() || storage.getItem(PROFILE_SYNC_RECOVERY_KEY) !== saved) return false;
  if (archive === null) return true;
  if (!archive || typeof archive !== 'string') throw new Error('Missing recovery archive');
  try {
    storage.setItem(PROFILE_SYNC_RECOVERY_KEY, archive);
  } catch (error) {
    if (error.name !== 'QuotaExceededError') throw error;
    const raw = storage.getItem(PROFILE_KEY);
    if (!raw) throw error;
    const compact = await runRecoveryTask({ checkpoint: raw });
    if (!current() || storage.getItem(PROFILE_KEY) !== raw ||
        storage.getItem(PROFILE_SYNC_RECOVERY_KEY) !== saved) return false;
    if (!compact || typeof compact !== 'string' || compact.length >= raw.length) throw error;
    storage.setItem(PROFILE_KEY, compact);
    capture?.acceptCompaction({ raw, compact });
    if (!current()) return false;
    storage.setItem(PROFILE_SYNC_RECOVERY_KEY, archive);
  }
  return true;
}

export async function applyInitialProfileBasis({
  storage, session, service, validateProfile, expected, basis, onConflict, isActive = () => true, mergedBodyWeights,
}) {
  if (typeof service.replaceInitialProfile !== 'function' || !expected ||
      !['account', 'device'].includes(basis)) throw new Error('Invalid profile basis');

  const snapshot = await service.readInitialProfile(session);
  if (!isActive()) return 'changed';
  const local = readSyncProfile(storage);
  if (!snapshot || !local) return 'changed';
  if (!validateProfile(local)) throw new Error('Invalid local profile');
  const account = readSnapshot(snapshot, validateProfile);
  const reviewChanged = current => {
    const currentLocal = readSyncProfile(storage);
    if (current && currentLocal && validateProfile(currentLocal)) {
      reportConflict(current, readSnapshot(current, validateProfile), currentLocal, onConflict);
    }
    return 'changed';
  };
  if (!sameValue(snapshot, expected.snapshot) || !sameValue(local, expected.local)) {
    return reviewChanged(snapshot);
  }

  if (!await saveRecovery(storage, {
    account: session.account,
    side: basis === 'account' ? 'device' : 'account',
    profile: basis === 'account' ? local : snapshot.profile,
    savedAt: new Date().toISOString(),
  }, () => isActive() && sameValue(local, readSyncProfile(storage)))) return 'changed';

  if (basis === 'account') {
    const settings = Object.fromEntries(
      [...sharedFields, ...deviceSettings].filter(key => Object.hasOwn(local, key)).map(key => [key, local[key]]),
    );
    const keepWeighings = mergedBodyWeights && !sameValue(mergedBodyWeights, account.bodyWeights);
    replaceProfile(storage, { ...settings, ...keepRoute(downloadProfile(account, storage, session), local),
      ...(keepWeighings && { bodyWeights: mergedBodyWeights }) });
    rememberBase(storage, session, account, snapshot.revision);
    return keepWeighings ? 'received-pending' : 'restored';
  }

  const result = await service.replaceInitialProfile(session, {
    expected: snapshot,
    replacement: { formatVersion: 1, profile: { ...sharedValues(account), ...keepRoute(deviceProfile(local, storage, session, account), account) } },
    isLocalCurrent: () => sameValue(local, readSyncProfile(storage)),
  });
  if (result.applied && sameValue(local, readSyncProfile(storage))) {
    const confirmed = readSnapshot(result.snapshot, validateProfile);
    if (!sameValue(sharedValues(confirmed), sharedValues(local))) {
      replaceProfile(storage, { ...local, ...sharedValues(confirmed) });
      rememberBase(storage, session, confirmed, result.snapshot.revision);
      return 'restored';
    }
    rememberBase(storage, session, confirmed, result.snapshot.revision);
    return 'applied';
  }
  return reviewChanged(result.snapshot);
}

// Merge independent controls inside compound preferences just like top-level settings.
const compoundPreferences = new Set(['restDurations', 'weightLimits', 'savedLiftReductions', 'workoutSetup', 'weightRounding']);
function mergePreference(previous, remote, device) {
  const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
  if (record(remote) && record(device) && (previous === undefined || record(previous))) {
    const value = {};
    let conflict = false;
    for (const key of new Set([...Object.keys(remote), ...Object.keys(device)])) {
      const part = mergePreference(previous?.[key], remote[key], device[key]);
      if (part.value !== undefined) value[key] = part.value;
      conflict ||= part.conflict;
    }
    return { value, conflict };
  }
  if (remote === undefined) return { value: device };
  if (device === undefined) return { value: remote };
  if (sameValue(remote, previous)) return { value: device };
  return { value: remote, conflict: !sameValue(device, previous) && !sameValue(device, remote) };
}

async function reconcileProfiles({
  storage, session, service, validateProfile, base, local, snapshot, choices = {}, onMergeConflict,
  isActive = () => true, mergedProfile,
}) {
  const account = readSnapshot(snapshot, validateProfile);
  const sharing = sharesWorkout(storage, session);
  const draft = sharing ? chooseDraft(local, account, base) : null;
  if (draft?.conflict) return 'started-workout';
  const merged = mergedProfile ?? await mergeSyncedProfile(base, account, local, choices);
  if (!isActive()) return 'changed';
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
    if (compoundPreferences.has(key)) {
      const result = mergePreference(previous, remote, device);
      shared[key] = result.value;
      recoverLocal ||= Boolean(result.conflict);
    } else if (remote === undefined || sameValue(remote, previous)) shared[key] = device === undefined ? remote : device;
    else {
      shared[key] = remote;
      if (!Object.hasOwn(repaired.local ?? {}, key) && device !== undefined &&
          !sameValue(device, previous) && !sameValue(device, remote)) recoverLocal = true;
    }
  }
  const updatedAccount = { ...account, ...shared, ...repaired.account, history: repaired.history, bodyWeights };
  let updatedLocal = { ...local, ...shared, ...repaired.local, history: repaired.history, bodyWeights };
  const draftChanged = sharing && !sameValue(draft.value, currentDraft(local));
  if (sharing) updatedAccount.openWorkout = draft.value;
  else if (finished(updatedAccount, updatedAccount.openWorkout)) updatedAccount.openWorkout = null;
  checkDraft(updatedAccount);
  if (draftChanged) updatedLocal = installDraft(updatedLocal, draft.value);
  if (!validateProfile(updatedAccount) || !validateProfile(updatedLocal)) {
    throw new Error('Conflict resolution produced an invalid profile');
  }
  const isLocalCurrent = () => isActive() && sameValue(local, readSyncProfile(storage));
  if (!isLocalCurrent()) return 'changed';

  const keptSides = [...Object.values(choices.weighings ?? {}), ...workoutSelections.map(selection => selection.side)];
  const rejected = new Set(keptSides.map(side => side === 'account' ? 'device' : 'account'));
  if (recoverLocal) rejected.add('device');
  for (const side of rejected) {
    if (!await saveRecovery(storage, {
      account: session.account, side, profile: side === 'device' ? local : snapshot.profile,
      savedAt: new Date().toISOString(),
    }, isLocalCurrent)) return 'changed';
  }

  let revision = snapshot.revision;
  if (!sameValue(updatedAccount, account)) {
    const result = await service.replaceInitialProfile(session, {
      expected: snapshot, replacement: { formatVersion: 1, profile: updatedAccount }, isLocalCurrent,
    });
    if (!result.applied || !isLocalCurrent()) return 'changed';
    revision = result.snapshot.revision;
    if (!sameValue(readSnapshot(result.snapshot, validateProfile), updatedAccount)) {
      throw new Error('The confirmed profile does not match the synchronized profile');
    }
  }

  const localChanged = draftChanged || !sameValue(repaired.history, local.history) ||
    !sameValue(bodyWeights, normalizeBodyWeights(local)) ||
    (repaired.local && Object.keys(repaired.local).some(key => !sameValue(repaired.local[key], local[key])));
  const settingsChanged = !sameValue(sharedValues(updatedLocal), sharedValues(local));
  if (localChanged || settingsChanged) {
    // Regenerate untouched prescriptions from the merged settings and history.
    // Keep an active workout on this device until it has been finished.
    if (!local.inProgress?.workouts?.some(workout => !workout?.completed && workoutHasUserProgress(workout))) {
      delete updatedLocal.inProgress;
    } else if (updatedLocal.inProgress?.workouts) {
      const plan = updatedLocal.inProgress;
      const corrected = new Map(repaired.history.filter(row =>
        row.correctionParents?.length && row.workoutSnapshot?.completed &&
        Number(row.cycle) === Number(plan.currentCycle)
      ).map(row => [Number(row.workoutNumber), row.workoutSnapshot]));
      if (corrected.size) updatedLocal.inProgress = { ...plan, workouts: plan.workouts.map(day =>
        day?.completed ? corrected.get(day.number) || day : day) };
    }
    replaceProfile(storage, updatedLocal);
  }
  rememberBase(storage, session, updatedAccount, revision);
  return localChanged || settingsChanged ? 'received' : 'synced';
}

export async function resolveProfileSyncRecords({
  storage, session, service, validateProfile, expected, choices, onMergeConflict,
}) {
  const base = readBase(storage, session, validateProfile) ?? (service.progressPriority ? emptySyncBase : null);
  const snapshot = await service.readInitialProfile(session);
  const local = readSyncProfile(storage);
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

function progressOrder(local, remote) {
  const cycle = profile => Number(profile.currentCycle) || 1;
  const last = profile => Math.max(0, ...getCompletedWorkoutNumbers(profile.history, cycle(profile)));
  return cycle(local) - cycle(remote) || last(local) - last(remote);
}

export async function synchronizeInitialProfile({
  storage, session, service, validateProfile, onConflict, onMergeConflict, automatic = false, confirmation, isActive = () => true,
}) {
  const sharing = sharesWorkout(storage, session);
  const active = isActive;
  isActive = () => active() && sharesWorkout(storage, session) === sharing;
  let captured = service.progressPriority ? captureProfileStorage(storage) : null;
  let local = captured ? null : readSyncProfile(storage);
  if (local && !validateProfile(local)) throw new Error('Invalid local profile');

  let remote = await service.readInitialProfile(session);
  if (captured) {
    if (!isActive() || !captured.isSharedCurrent()) return 'changed';
    if (!captured.isCurrent()) captured = captureProfileStorage(storage);
    const current = () => isActive() && captured.isCurrent();
    const sharedCurrent = sharing ? current : () => isActive() && captured.isSharedCurrent();
    if (!current()) return 'changed';
    const last = confirmation?.current;
    const versioned = remote?.mode === 'records' && Number.isSafeInteger(remote.revision) && remote.revision > 0;
    if (versioned && last && last.service === service && last.account === session.account &&
        last.revision === remote.revision && last.storage === storage && last.captured.isSharedCurrent() && Boolean(last.sharing) === sharing && (!sharing || last.captured.isCurrent()) &&
        last.base === storage.getItem(PROFILE_SYNC_BASE_KEY)) return 'uploaded';
    local = readSyncProfile(captured);
    if (local && !validateProfile(local)) throw new Error('Invalid local profile');
    if (!local && automatic) return 'manual';
    if (!remote && local) {
      if (readBase(storage, session, validateProfile)) return 'changed';
      remote = await service.seedInitialProfile(session, { formatVersion: 1, profile: deviceProfile(local, storage, session) });
      if (!current()) return 'changed';
    }
    if (remote && local) {
      const account = readSnapshot(remote, validateProfile);
      const device = deviceProfile(local, storage, session, account);
      if (sameValue(device, projectProfile(account))) {
        if (typeof service.replaceInitialProfile === 'function') rememberBase(storage, session, account, remote.revision);
        if (confirmation && versioned) confirmation.current = {
          account: session.account, service, storage, revision: remote.revision, captured, sharing,
          base: storage.getItem(PROFILE_SYNC_BASE_KEY),
        };
        return 'uploaded';
      }
      const previousBase = storage.getItem(PROFILE_SYNC_BASE_KEY);
      const order = progressOrder(local, account);
      const base = readBase(storage, session, validateProfile);
      const pending = base && JSON.parse(previousBase)?.pendingDraft;
      const onlyDraftChanged = sharing && typeof service.replaceInitialProfile === 'function' &&
        sameValue({ ...device, openWorkout: null }, { ...projectProfile(account), openWorkout: null });
      // Confirm only the exact attempted revision. Completion removes the local
      // draft, so match its history slot before retiring the account copy.
      const acknowledged = sharing && pending?.draft && Number.isSafeInteger(pending.revision) &&
        remote.revision === pending.revision + 1 && sameValue(account.openWorkout, pending.draft);
      const confirmedRetry = acknowledged && (
        (onlyDraftChanged && device.openWorkout?.cycle === pending.draft.cycle &&
          device.openWorkout?.index === pending.draft.index) ||
        local.history.some(row => row.cycle === pending.draft.cycle &&
          row.workoutNumber === pending.draft.workout.number && row.workoutSnapshot?.completed)
      );
      const draft = sharing ? chooseDraft(local, account, confirmedRetry ? account : base) : null;
      if (draft?.conflict) return reportConflict(remote, account, local, onConflict, true);
      // A set edit normally changes only the profile metadata record. Do not
      // fingerprint or archive every completed workout on every tap.
      if (onlyDraftChanged) {
        if (!current()) return 'changed';
        if (!sameValue(draft.value, device.openWorkout)) {
          replaceProfile(storage, installDraft(local, draft.value));
          rememberBase(storage, session, account, remote.revision);
          return 'received';
        }
        // Save the attempted draft before sending. Android may terminate the app
        // before the reply. Never advance the acknowledged baseline on an attempt.
        let expectedBase = previousBase;
        if (draft.value && base && Number.isSafeInteger(remote.revision)) {
          expectedBase = JSON.stringify({ ...JSON.parse(previousBase),
            pendingDraft: { revision: remote.revision, draft: draft.value },
          });
          storage.setItem(PROFILE_SYNC_BASE_KEY, expectedBase);
        }
        const result = await service.replaceInitialProfile(session, {
          expected: remote, replacement: { formatVersion: 1, profile: { ...account, openWorkout: draft.value } },
          isLocalCurrent: current,
        });
        // The dashboard effect can already have been replaced by a new tap.
        // Only acknowledge the write while the same account still opts in.
        if (!result.applied || !sharesWorkout(storage, session)) return 'changed';
        const confirmed = readSnapshot(result.snapshot, validateProfile);
        if (!sameValue(confirmed.openWorkout, draft.value)) return 'changed';
        // A later tap may already be pending. Remember what actually reached
        // the account, but never replace the more recent local workout.
        if (storage.getItem(PROFILE_SYNC_BASE_KEY) !== expectedBase) return 'changed';
        rememberBase(storage, session, confirmed, result.snapshot.revision);
        return current() ? 'uploaded' : 'changed';
      }
      const merged = await mergeSyncedProfile(base ?? emptySyncBase, account, local);
      if (!sharedCurrent()) return 'changed';
      if (merged?.workoutConflicts.length || merged?.weighingConflicts.length) {
        onMergeConflict?.(merged, { snapshot: remote, local });
        return 'merge-conflict';
      }
      // A new daily measurement is independent of workout progression. At the
      // same position merge just the measurements without archiving a full
      // training history for each ordinary weigh-in.
      const onlyWeighingsChanged = order === 0 && base &&
        sameValue({ ...device, bodyWeights: account.bodyWeights }, projectProfile(account));
      if (!current() && (merged.workoutSelections.length || onlyWeighingsChanged || order < 0)) return 'changed';
      const draftDiff = sharing && order === 0 && !sameValue(device.openWorkout, account.openWorkout);
      if (draftDiff && !base) {
        return reportConflict(remote, account, local, onConflict, true);
      }
      const missingRoute = order === 0 && base &&
        (device.workoutSetup?.progression === undefined) !== (account.workoutSetup?.progression === undefined);
      if (merged.workoutSelections.length || onlyWeighingsChanged || draftDiff || missingRoute) {
        return reconcileProfiles({ storage, session, service, validateProfile, base: base ?? emptySyncBase,
          local, snapshot: remote, onMergeConflict, isActive, mergedProfile: merged });
      }
      if (order < 0) {
        if (!draft?.advance && local.inProgress?.workouts?.some(w => !w?.completed && workoutHasUserProgress(w))) return 'started-workout';
        return applyInitialProfileBasis({ storage, session, service, validateProfile,
          expected: { local, snapshot: remote }, basis: 'account', mergedBodyWeights: merged.bodyWeights, onConflict, isActive });
      }
      if (order > 0 || (automatic && Number.isSafeInteger(remote.revision) && base?.revision === remote.revision)) {
        const profile = { ...sharedValues(account), ...keepRoute(device, account), bodyWeights: merged.bodyWeights };
        // A pure append keeps every account value. A duplicate recovery copy
        // would consume storage without protecting any replaced data.
        const added = profile.history.slice(account.history.length);
        // A final rest day also advances the cycle counter. Its old value
        // is preserved in the appended record, so no archive rewrite is needed.
        const finalRestDay = added.length === 1 && added[0].restDay === true &&
          added[0].workoutSnapshot?.completed === true &&
          added[0].cycle === account.currentCycle && profile.currentCycle === account.currentCycle + 1;
        const appendOnly = added.length > 0 && sameValue(account, {
          ...profile,
          ...(finalRestDay && { currentCycle: account.currentCycle }),
          history: profile.history.slice(0, account.history.length),
        });
        const receivedWeighings = !sameValue(device.bodyWeights, merged.bodyWeights);
        const receivedRoute = profile.workoutSetup?.progression !== device.workoutSetup?.progression;
        const updateDevice = receivedWeighings || receivedRoute;
        const uploadCurrent = updateDevice ? current : sharedCurrent;
        if (!appendOnly) {
          if (!await saveRecovery(storage, { account: session.account, side: 'account', profile: remote.profile,
            savedAt: new Date().toISOString() }, uploadCurrent, captured)) return 'changed';
        }
        const result = await service.replaceInitialProfile(session, { expected: remote,
          replacement: { formatVersion: 1, profile }, isLocalCurrent: uploadCurrent });
        if (!result.applied || !uploadCurrent() || !sameValue(projectProfile(readSnapshot(result.snapshot, validateProfile)), profile)) return 'changed';
        if (updateDevice) replaceProfile(storage, { ...keepRoute(local, account), bodyWeights: merged.bodyWeights });
        rememberBase(storage, session, profile, result.snapshot.revision);
        return updateDevice ? 'received' : 'uploaded';
      }
      if (automatic && !base) return reportConflict(remote, account, local, onConflict);
    }
  }
  // Seeding is atomic so a concurrent first upload can still return a
  // different account profile for comparison.
  if (remote === null && local) {
    if (typeof service.replaceInitialProfile === 'function' && readBase(storage, session, validateProfile)) {
      return 'changed';
    }
    const current = readSyncProfile(storage);
    if (!current) return 'empty';
    if (!validateProfile(current)) throw new Error('Invalid local profile');
    remote = await service.seedInitialProfile(session, {
      formatVersion: 1, profile: deviceProfile(current, storage, session),
    });
  }
  if (remote === null) return 'empty';

  const account = readSnapshot(remote, validateProfile);
  const current = readSyncProfile(storage);
  if (current) {
    if (!validateProfile(current)) throw new Error('Invalid local profile');
    const device = deviceProfile(current, storage, session, account);
    const canMerge = typeof service.replaceInitialProfile === 'function';
    if (sameValue(device, projectProfile(account))) {
      if (canMerge) rememberBase(storage, session, account, remote.revision);
      return 'uploaded';
    }
    const base = canMerge ? readBase(storage, session, validateProfile) : null;
    if (sharing && chooseDraft(current, account, base).conflict) return reportConflict(remote, account, current, onConflict, true);
    if (base) {
      return reconcileProfiles({
        storage, session, service, validateProfile, base, local: current, snapshot: remote, onMergeConflict, isActive,
      });
    }
    return reportConflict(remote, account, current, onConflict);
  }

  if (local) return 'conflict';
  replaceProfile(storage, downloadProfile(account, storage, session));
  if (typeof service.replaceInitialProfile === 'function') rememberBase(storage, session, account, remote.revision);
  return 'restored';
}
