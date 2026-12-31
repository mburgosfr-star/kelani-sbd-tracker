import { buildAchievementCard } from './achievementShare';
import React from 'react';
import { getAbsoluteWorkoutIndex } from './workoutHistoryStats';
import { parseWorkoutDateKey, workoutScheduleLocale } from './workoutScheduleDates';
import { workoutSyncKey } from './profileSyncRecords';
import { formatWeightDisplayValue, kgToDisplayWeight } from './workoutUnits';

function load(weight, reps, perSide) {
  const kg = Number(weight);
  const count = Number(reps);
  return Number.isFinite(kg) && kg > 0 && Number.isSafeInteger(count) && count > 0
    ? kg * count * (perSide ? 2 : 1) : 0;
}

function addSession(volume, workout) {
  // A multi-lift workout also mirrors the first lift in workout.sets.
  for (const block of workout.lifts?.length ? workout.lifts : [workout]) {
    for (const set of block.sets || []) {
      if (!set?.done || set.failed || set.skipped || set.warmup || set.isWarmup || set.bodyweight) continue;
      volume.lifts += load(set.weight, set.reps, set.perSide);
    }
  }
  for (const acc of workout.accessories || []) {
    if (acc.bodyweight) continue;
    (acc.done || []).forEach((done, i) => {
      if (!done || acc.failed?.[i] || acc.skipped?.[i] ||
          Number(acc.durationSecondsBySet?.[i] ?? acc.durationSeconds) > 0) return;
      volume.accessories += load(acc.weights?.[i],
        acc.completedReps?.[i] ?? acc.plannedRepsBySet?.[i] ?? acc.reps, acc.perSide);
    });
  }
  volume.total = volume.lifts + volume.accessories;
}

export function completionVolume(workout, history, cycle, { throughWorkout = false } = {}) {
  if (workout?.type !== 'training' || !workout.completed) return null;
  const session = { lifts: 0, accessories: 0 };
  addSession(session, workout);
  const key = workoutSyncKey({ cycle, workoutNumber: workout.number });
  const last = throughWorkout ? getAbsoluteWorkoutIndex({ cycle, workoutNumber: workout.number }) : Infinity;
  const seen = new Set([key]);
  const date = parseWorkoutDateKey(workout.completedAt) ||
    parseWorkoutDateKey(history.find(row => workoutSyncKey(row) === key)?.date);
  if (!date) return { session, month: null };
  const month = { ...session };
  for (const row of history) {
    const snapshot = row.workoutSnapshot;
    if (!snapshot?.completed || snapshot.type !== 'training' || row.manualMax || row.seedMax) continue;
    const slot = workoutSyncKey(row);
    if (seen.has(slot) || getAbsoluteWorkoutIndex(row) > last) continue;
    const day = parseWorkoutDateKey(snapshot.completedAt) || parseWorkoutDateKey(row.date);
    if (day?.slice(0, 7) !== date.slice(0, 7)) continue;
    seen.add(slot);
    addSession(month, snapshot);
  }
  return { session, month, date };
}

export function completionDateLabel(date, language) {
  return date ? new Date(date + 'T12:00:00').toLocaleDateString(workoutScheduleLocale(language),
    { dateStyle: 'medium' }) : '';
}

export function buildVolumeCard({ workout, history, cycle, unit, language, t, shareWorkout, variant,
  data = completionVolume(workout, history, cycle, { throughWorkout: shareWorkout }) }) {
  return buildAchievementCard({
    kind: shareWorkout ? 'recap' : 'volume', workout: shareWorkout ? workout : undefined,
    completionDate: shareWorkout ? completionDateLabel(data.date, language) : undefined,
    variant, stats: data, history, cycle, workoutNumber: workout.number, weightUnit: unit, t,
  });
}

export default function CompletionVolume({ workout, history, cycle, unit, language, t, onShare, shareWorkout = false, variant, data = completionVolume(workout, history, cycle, { throughWorkout: shareWorkout }) }) {
  if (!data) return null;
  const { session, month, date } = data;
  const value = kg => formatWeightDisplayValue(kgToDisplayWeight(kg, unit), unit);
  const monthName = month && new Date(date + 'T12:00:00').toLocaleDateString(language, { month: 'short' });
  const share = onShare && (
    <WorkoutShareButton onClick={() => onShare(buildVolumeCard({ workout, history, cycle, unit, language, t, shareWorkout, variant, data }))}>
      {shareWorkout ? t.shareWorkout : t.shareVolume}
    </WorkoutShareButton>
  );
  const table = <table className="completion-volume" aria-label={t.statsVolume}>
    <thead><tr>
      <th scope="col">{t.statsVolume} ({unit})</th>
      <th scope="col">{t.workout}</th>
      {month && <th scope="col">{monthName}</th>}
    </tr></thead>
    <tbody>{['lifts', 'accessories', 'total'].map(key =>
      <tr key={key}>
        <th scope="row">{t[key]}</th>
        <td>{value(session[key])}</td>
        {month && <td>{value(month[key])}</td>}
      </tr>)}</tbody>
  </table>;
  return share ? <>
    {table}
    <div className="recap-share-action">{share}</div>
  </> : table;
}

export function WorkoutShareButton({ children, onClick, label, disabled = false }) {
  return <button type="button" data-kelani-button-size="contextual" className="workout-share" disabled={disabled} aria-label={label} onClick={onClick}>
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 15V3m-5 5 5-5 5 5M5 12H3v9h18v-9h-2" />
        </svg>
    {children}
  </button>;
}
