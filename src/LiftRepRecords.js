import React from 'react';
import { WorkoutShareButton } from './CompletionVolume';
import { LIFT_ORDER, getEntryCycle, getEntryWorkoutNumber } from './workoutHistoryStats';
import { bestGuideSets, guideSessions } from './repRecords';
export { bestGuideSets, guideSessions, previousLiftSessions, isExerciseGuideAvailableForLiftBlock } from './repRecords';
import { formatWeightFromKg } from './workoutUnits';

export function completeLiftTotal(values) {
  return LIFT_ORDER.every(lift => Number.isFinite(Number(values[lift])) && Number(values[lift]) > 0)
    ? LIFT_ORDER.reduce((sum, lift) => sum + Number(values[lift]), 0) : null;
}

export function recordsByReps(history) {
  const best = {};
  const rows = new Map();
  for (const lift of LIFT_ORDER) {
    best[lift] = bestGuideSets(guideSessions(history, lift));
    for (const { reps, weight } of best[lift]) {
      if (!rows.has(reps)) rows.set(reps, { reps });
      rows.get(reps)[lift] = weight;
    }
  }
  const all = [...rows.values()].sort((a, b) => a.reps - b.reps);
  for (const row of all) row.Total = completeLiftTotal(row);
  return { best, all };
}

export function RepTotals({ rows, t, unit }) {
  if (!rows.length) return <p>{t.repTotalEmpty}</p>;
  return <section className="lift-rep-bests">
    <p>{t.repTotalNote}</p>
    <dl>{rows.map(row => (
      <div key={row.reps}>
        <dt>{row.reps} × {formatWeightFromKg(row.Total, unit, { recorded: true })}</dt>
        <dd className="rep-sum">{LIFT_ORDER.map(lift => <span key={lift}>
          {t[lift.toLowerCase()]} {formatWeightFromKg(row[lift], unit, { recorded: true })}
        </span>)}</dd>
      </div>
    ))}</dl>
  </section>;
}

export default function LiftRepRecords({ best, t, weightUnit, onShare, sharing = false }) {
  if (!best.length) return <p>{t.guideNoSets}</p>;
  return <section className="lift-rep-bests">
    <h3>{t.guideRepBests}</h3>
    <dl>
      {best.map(({ reps, weight, entry, benchmark }) => (
        <div key={reps} className={onShare ? "shareable-record" : undefined}>
          <dt>{reps} × {formatWeightFromKg(weight, weightUnit)}</dt>
          <dd>
            <span>{t.cycle} {getEntryCycle(entry)} · {t.workout} {getEntryWorkoutNumber(entry)}</span>
            {onShare && <WorkoutShareButton disabled={sharing}
              label={[t.shareAction, t[entry.lift.toLowerCase()], reps + ' × ' + formatWeightFromKg(weight, weightUnit)].join(' · ')}
              onClick={() => onShare({ lift: entry.lift, reps, weight, benchmark })} />}
          </dd>
        </div>
      ))}
    </dl>
  </section>;
}
