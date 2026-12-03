import { parseWorkoutDateKey } from './workoutScheduleDates.js';

export function sameValue(left, right) {
  if (Object.is(left, right)) return true;
  if (!left || !right || typeof left !== 'object' || typeof right !== 'object' ||
      Array.isArray(left) !== Array.isArray(right)) return false;
  const keys = Object.keys(left);
  return keys.length === Object.keys(right).length &&
    keys.every(key => Object.hasOwn(right, key) && sameValue(left[key], right[key]));
}

const cycleNumber = row => Number(row.cycle) || 1;
function workoutNumber(row) {
  const number = Number(row.workoutNumber);
  return Number.isFinite(number) ? number : 0;
}

export const workoutSyncKey = row => `${cycleNumber(row)}:${workoutNumber(row)}`;
export const weighingSyncKey = row => parseWorkoutDateKey(row.date) ?? `undated:${workoutSyncKey(row)}`;

export function compareSyncWorkouts(left, right) {
  return cycleNumber(left) - cycleNumber(right) || workoutNumber(left) - workoutNumber(right);
}

export function compareSyncWeighings(left, right) {
  return weighingSyncKey(left).localeCompare(weighingSyncKey(right));
}

export function groupSyncRows(rows, keyFor) {
  const groups = new Map();
  for (const row of rows) {
    const key = keyFor(row);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(row);
  }
  return groups;
}
