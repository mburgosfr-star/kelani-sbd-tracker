import { sameValue } from './profileSyncComparison';
import { normalizeBodyWeights } from './workoutHistoryStats';
import { workoutHasUserProgress } from './workoutStateMerge';
import {
  compareSyncWeighings, compareSyncWorkouts, groupSyncRows, weighingSyncKey, workoutSyncKey,
} from './profileSyncRecords';

const measurements = ['bodyWeight', 'bodyFat', 'bodyWater', 'visceralFat', 'leanMass', 'physiqueRating'];

function sameMeasurements(left, right) {
  if (sameValue(left, right)) return true;
  return left.length === 1 && right.length === 1 &&
    measurements.every(field => left[0][field] === right[0][field]) &&
    left[0].bodyRatioEvaluationVersion === right[0].bodyRatioEvaluationVersion &&
    sameValue(left[0].bodyRatioRecord, right[0].bodyRatioRecord);
}

function sameWorkoutCompletion(left, right) {
  if (sameValue(left, right)) return true;
  if (left.length !== 1 || right.length !== 1) return false;

  const [account] = left;
  const [device] = right;
  if (![account, device].every(row => row.restDay === true &&
    row.workoutSnapshot?.type === 'rest' && row.workoutSnapshot.completed === true)) return false;

  // Finishing the same rest day twice only records a different clock time.
  const comparableRestDay = row => ({
    ...row,
    workoutSnapshot: { ...row.workoutSnapshot, completedAt: undefined },
  });
  return sameValue(comparableRestDay(account), comparableRestDay(device));
}

async function compareRecords(base, account, device, same, reconcile) {
  const records = [];
  const conflicts = [];
  let batchStarted = performance.now();
  let processed = 0;
  for (const key of new Set([...account.keys(), ...device.keys(), ...base.keys()])) {
    const previous = base.get(key) ?? [];
    const remote = account.get(key) ?? [];
    const local = device.get(key) ?? [];
    const result = reconcile({
      key, known: base.has(key), remote, local,
      accountChanged: !same(previous, remote),
      deviceChanged: !same(previous, local),
      agree: same(remote, local),
    });
    if (result) records.push(...result);
    else conflicts.push({ key, account: remote, device: local });
    if (++processed % 16 === 0 && performance.now() - batchStarted >= 8) {
      // Let queued input and rendering run between expensive history comparisons.
      await new Promise(resolve => setTimeout(resolve, 0));
      batchStarted = performance.now();
    }
  }
  return { records, conflicts };
}

export function createSyncBase(profile) {
  return {
    workoutSlots: [...new Set(profile.history.map(workoutSyncKey))],
    bodyWeights: normalizeBodyWeights(profile),
    prs: profile.prs,
    oneRMs: profile.oneRMs,
  };
}

export async function fingerprintWorkout(rows) {
  const canonical = JSON.stringify(rows, (_key, value) => (
    value && typeof value === 'object' && !Array.isArray(value)
      ? Object.fromEntries(Object.keys(value).sort().map(key => [key, value[key]]))
      : value
  ));
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(canonical));
  return Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, '0')).join('');
}

export async function mergeSyncedProfile(base, account, device, choices = {}) {
  const accountWorkouts = groupSyncRows(account.history, workoutSyncKey);
  const deviceWorkouts = groupSyncRows(device.history, workoutSyncKey);
  const selections = [];
  const decided = new Set();
  for (const [key, decision] of Object.entries(account.workoutResolutions ?? {})) {
    const remote = accountWorkouts.get(key);
    const local = deviceWorkouts.get(key);
    if (remote && local && !sameValue(remote, local) &&
        decision.accepted === await fingerprintWorkout(remote) &&
        decision.rejected.includes(await fingerprintWorkout(local))) decided.add(key);
  }
  // Corrections carry the exact pre-edit slot. Never choose by timestamp:
  // two independent edits of the same original still need a user decision.
  const corrections = new Map();
  for (const [key, remote] of accountWorkouts) {
    const local = deviceWorkouts.get(key);
    if (!local || decided.has(key) || !canChooseWorkout({ account: remote, device: local })) continue;
    const descendsFrom = async (rows, previous) => {
      if (!rows.every(row => Array.isArray(row.correctionParents))) return false;
      const hash = await fingerprintWorkout(previous);
      return rows.every(row => row.correctionParents.includes(hash));
    };
    if (!remote[0].correctionParents && !local[0].correctionParents) continue;
    if (sameValue(remote, local)) continue;
    const accountEdited = await descendsFrom(remote, local);
    const deviceEdited = await descendsFrom(local, remote);
    if (accountEdited !== deviceEdited) corrections.set(key, accountEdited ? 'account' : 'device');
  }
  const workouts = await compareRecords(
    new Map(base.workoutSlots.map(key => [key, []])),
    accountWorkouts, deviceWorkouts,
    sameWorkoutCompletion, ({ key, known, remote, local, accountChanged, deviceChanged, agree }) => {
      if (agree && (!known || remote.length)) return remote;
      // Unrelated replacements and deletions still require review.
      if (!known && !accountChanged) return local;
      if (!known && !deviceChanged) return remote;
      const side = decided.has(key) ? 'account' : choices.workouts?.[key] ?? corrections.get(key);
      if (side && (decided.has(key) || canChooseWorkout({ account: remote, device: local }))) {
        const [accepted, rejected] = side === 'account' ? [remote, local] : [local, remote];
        selections.push({ key, side, rejected, explicit: !decided.has(key) });
        return accepted;
      }
      return null;
    },
  );
  const weighings = await compareRecords(
    groupSyncRows(base.bodyWeights, weighingSyncKey),
    ...[account, device].map(profile => groupSyncRows(normalizeBodyWeights(profile), weighingSyncKey)),
    sameMeasurements, ({ key, known, remote, local, accountChanged, deviceChanged, agree }) => {
      if (agree && (!known || remote.length)) return remote;
      if (known && (!remote.length || !local.length)) return null;
      if (!accountChanged) return local;
      if (!deviceChanged) return remote;
      if (canChooseWeighing({ key, account: remote, device: local })) {
        if (choices.weighings?.[key] === 'account') return remote;
        if (choices.weighings?.[key] === 'device') return local;
      }
      return null;
    },
  );
  return {
    workoutConflicts: workouts.conflicts,
    weighingConflicts: weighings.conflicts,
    workoutSelections: selections,
    history: workouts.records.sort(compareSyncWorkouts),
    bodyWeights: weighings.records.sort(compareSyncWeighings),
  };
}

export function canChooseWorkout({ account, device }) {
  return [account, device].every(rows => rows.length > 0 &&
    rows.every(row => Number(row.workoutNumber) > 0 && row.workoutSnapshot?.completed === true &&
      !row.seedMax && !row.manualMax));
}

export function canChooseWeighing({ key, account, device }) {
  return !key.startsWith('undated:') && account.length === 1 && device.length === 1;
}

export function hasStartedWorkoutOverlap(device, incomingHistory) {
  const localSlots = new Set(device.history.map(workoutSyncKey));
  const cycle = device.inProgress?.currentCycle ?? device.currentCycle;
  const startedSlots = new Set((device.inProgress?.workouts ?? [])
    .filter(workout => !workout?.completed && workoutHasUserProgress(workout))
    .map(workout => `${cycle}:${workout.number}`));
  return incomingHistory.some(row => {
    const slot = workoutSyncKey(row);
    return startedSlots.has(slot) && !localSlots.has(slot);
  });
}
