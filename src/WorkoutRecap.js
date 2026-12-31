import React from 'react';
import { Trophy } from './TrainingAchievements';
import CompletionVolume, { completionDateLabel, completionVolume } from './CompletionVolume';
import { formatWeightFromKg, formatEstimatedWeightFromKg } from './workoutUnits';
import { workoutLiftBlockLabel, formatWorkoutWeightFromKg } from './programProfiles';
import { workoutRecapStats } from './workoutRecapStats';

export default function WorkoutRecap({ workout, cycle, history, t, unit, language, onShare,
  variant, greeting, message, accent, renderSets, effort, effortNotice }) {
  const data = completionVolume(workout, history, cycle, { throughWorkout: true });
  const { lifts, records, count, total } = workoutRecapStats(workout, history, cycle, variant);
  return <section className="workout-recap">
    <header data-testid="completed-screen-header">
      <div className="recap-medallion"><Trophy /></div>
      <h2>{t.workoutCompleted}</h2>
      <strong>{t.cycle} {cycle} · {t.workout} {workout.number}</strong>
      {data.date && <time dateTime={data.date}>{completionDateLabel(data.date, language)}</time>}
      {greeting && <div>{greeting}</div>}
      {message && <div>{message}</div>}
    </header>
    <dl className="recap-metrics">
      <div><dt>{t.statsVolume}</dt><dd>{formatWeightFromKg(data.session.total, unit)}</dd></div>
      <div><dt>{t.workSets}</dt><dd>{count}/{total}</dd></div>
      <div><dt>{t.liftRecords}</dt><dd className={records ? 'recap-pr' : ''}>{records}</dd></div>
    </dl>
    {lifts.map(({ block, top, summary, one, estimated, repRecords }, i) =>
      <details key={i} style={{ '--lift': accent(block.plannedLift || block.lift) }}>
        <summary>
          <strong>{workoutLiftBlockLabel(block, t, variant)}</strong>
          <b>{top ? <>{top.reps} × {formatWorkoutWeightFromKg(top.weight, unit, t, block.lift, block.benchPressVariant || variant)}
            {top.perSide && ' ' + t.perSideSuffix}</> : '–'}</b>
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="m3 6 5 5 5-5" fill="none" stroke="currentColor" strokeWidth="2"/></svg>
          {(one || estimated) && <span className="recap-pr"><Trophy />{t.newPR} · {[one && t.oneRM, estimated && t.e1RM].filter(Boolean).join(' + ')}</span>}
          {repRecords.map(({ reps, weight }) => (
            <span className="recap-pr" key={reps}><Trophy />{t.repRecordWon} {reps} × {formatWeightFromKg(weight, unit, { recorded: true })}</span>
          ))}
        </summary>
        <div className="recap-details">
          {renderSets(block)}
          {summary && <dl>{[
            [t.oneRMToday, summary.oneRMToday, one], [t.e1RMToday, summary.e1RMToday, estimated],
            [t.best1RM, summary.best1RM], [t.bestE1RM, summary.bestE1RM],
          ].map(([label, value, pr]) => <div key={label}><dt>{label}</dt>
            <dd className={pr ? 'recap-pr' : ''}>{formatEstimatedWeightFromKg(value, unit)}</dd></div>)}</dl>}
        </div>
      </details>)}
    {effort && <div className="recap-effort">{t.workoutEffortWas} <strong>{effort}</strong></div>}
    {effortNotice && <div>{effortNotice}</div>}
    <CompletionVolume shareWorkout variant={variant} {...{ workout, cycle, unit, language, t, onShare, data }} history={history} />
  </section>;
}
