import {
  getEntryCycle, getEntryWorkoutNumber, isCompletedHistoryEntry, normalizeBodyWeights,
} from './workoutHistoryStats.js';
import { parseWorkoutDateKey } from './workoutScheduleDates.js';

import { sameValue } from './profileSyncRecords.js';
export { sameValue };


const bodyFields = ['bodyWeight', 'bodyFat', 'bodyWater', 'visceralFat', 'leanMass', 'physiqueRating'];

function groupBy(entries, keyFor) {
  const groups = new Map();
  for (const entry of entries) {
    const key = keyFor(entry);
    const group = groups.get(key) ?? [];
    group.push(entry);
    groups.set(key, group);
  }
  return groups;
}

function workoutSlot(entry) {
  return `${getEntryCycle(entry)}:${getEntryWorkoutNumber(entry)}`;
}

function bodyKey(entry) {
  const key = parseWorkoutDateKey(entry.date);
  return key ? `date:${key}` : `undated:${workoutSlot(entry)}`;
}

function sameWorkout(accountRows, deviceRows) {
  const byLift = (left, right) => String(left.lift ?? '').localeCompare(String(right.lift ?? ''));
  return sameValue([...accountRows].sort(byLift), [...deviceRows].sort(byLift));
}

function sameWeighing(accountRows, deviceRows, key) {
  // Without a date the workout slot is only a point of comparison. It
  // cannot establish that the measurements refer to the same day.
  return key.startsWith('date:') && accountRows.length === 1 && deviceRows.length === 1 &&
    bodyFields.every(field => accountRows[0][field] === deviceRows[0][field]);
}

function compareGroups(accountGroups, deviceGroups, sameGroup) {
  const keys = new Set([...accountGroups.keys(), ...deviceGroups.keys()]);
  return [...keys].map(key => {
    const account = accountGroups.get(key) ?? [];
    const device = deviceGroups.get(key) ?? [];
    let status = 'conflict';
    if (!account.length) status = 'device-only';
    else if (!device.length) status = 'account-only';
    else if (sameGroup(account, device, key)) status = 'shared';
    return { key, status, account, device };
  });
}

function hasSharedCompletion({ status, account }) {
  return status === 'shared' && account.some(row => {
    const time = row.workoutSnapshot?.completedAt ?? row.completedAt;
    return row.lift && typeof time === 'string' &&
      /\.\d{3}Z$/.test(time) && Number.isFinite(Date.parse(time));
  });
}

export function compareFullProfiles(account, device) {
  const workoutGroups = profile => groupBy(
    (profile.history ?? []).filter(isCompletedHistoryEntry), workoutSlot,
  );
  const weighingGroups = profile => groupBy(normalizeBodyWeights(profile), bodyKey);

  const workouts = compareGroups(workoutGroups(account), workoutGroups(device), sameWorkout);
  const weighings = compareGroups(weighingGroups(account), weighingGroups(device), sameWeighing);
  const summarize = (profile, side) => ({
    cycle: profile.currentCycle ?? 1,
    workouts: workouts.filter(group => group[side].length).length,
    weighings: weighings.reduce((count, group) => count + group[side].length, 0),
    lastWorkoutDate: workouts.reduce((latest, group) => {
      for (const row of group[side]) {
        const date = parseWorkoutDateKey(row.date ?? row.workoutSnapshot?.completedAt ?? row.completedAt);
        if (date && (!latest || date > latest)) latest = date;
      }
      return latest;
    }, null),
  });
  return {
    profiles: {
      account: summarize(account, 'account'),
      device: summarize(device, 'device'),
    },
    requiresBasisChoice: !workouts.some(hasSharedCompletion),
    workouts,
    weighings,
  };
}
