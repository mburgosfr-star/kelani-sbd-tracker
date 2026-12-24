import { readProfileSyncPreference } from './profileSyncSession';
import { sameValue } from './profileSyncRecords';
import { workoutHasUserProgress } from './workoutStateMerge';
import { getCompletedWorkoutNumbers } from './workoutHistoryStats';

export const PROGRAM_VERSION = 'kelani-program-profiles-v6';

// Older clients validate the draft version before merging. They cannot safely
// interpret a substituted lift as its original exercise.
function draftVersion(workout) {
  return workout?.lifts?.some?.(block => block?.originalBlock)
    ? PROGRAM_VERSION + '-variants-1' : PROGRAM_VERSION;
}

export function sharesWorkout(storage, session) {
  const pref = readProfileSyncPreference(storage);
  return Boolean(pref.enabled && pref.openWorkouts && pref.account && pref.account === session.account);
}

export function currentDraft(profile) {
  const state = profile.inProgress;
  if (!state) return profile.openWorkout ?? null;
  const workout = state.workouts?.[state.currentIndex];
  if (!workout || workout.completed || workout.type === 'rest' || !workoutHasUserProgress(workout)) return null;
  return { cycle: state.currentCycle, index: state.currentIndex, programVersion: state.programVersion === PROGRAM_VERSION ? draftVersion(workout) : state.programVersion, workout };
}

export function finished(profile, draft) {
  return draft && (draft.cycle < profile.currentCycle ||
    getCompletedWorkoutNumbers(profile.history, draft.cycle).has(draft.workout.number));
}

export function checkDraft(profile) {
  const draft = profile.openWorkout;
  if (draft == null) return;
  const { cycle, index, programVersion, workout } = draft;
  if (cycle !== profile.currentCycle || !Number.isSafeInteger(index) || index < 0 ||
      index !== getCompletedWorkoutNumbers(profile.history, cycle).size ||
      (workout?.lifts != null && !Array.isArray(workout.lifts)) ||
      programVersion !== draftVersion(workout) || workout?.number !== index + 1 ||
      !['training', 'meet'].includes(workout.type) || workout.completed ||
      ![workout, ...(workout.lifts ?? [])].every(block => block &&
        ['sets','warmups','extraSets','prepItems','accessories','cooldownItems'].every(key =>
          block[key] == null || (Array.isArray(block[key]) && block[key].every(item => item && typeof item === 'object')))) ||
      finished(profile, draft) || !workoutHasUserProgress(workout)) {
    throw new Error('Invalid open workout');
  }
}

// Missing metadata can come from older clients. Only an explicit null can reset a draft.
export function chooseDraft(local, account, base) {
  const device = currentDraft(local);
  const remote = account.openWorkout;
  const previous = base?.openWorkout ?? null;
  if (finished(account, device)) {
    return sameValue(previous, device) ? { value: remote ?? null, advance: true } : { conflict: true };
  }
  if (finished(local, remote)) {
    return sameValue(previous, remote) ? { value: device } : { conflict: true };
  }
  if (remote === undefined || sameValue(device, remote) || sameValue(remote, previous)) return { value: device };
  if (sameValue(device, previous)) return { value: remote };
  return { conflict: true };
}

export function installDraft(profile, draft) {
  const result = { ...profile };
  delete result.openWorkout;
  delete result.inProgress;
  if (draft) result.openWorkout = draft;
  return result;
}
