import React from 'react';
import { Capacitor } from '@capacitor/core';
import LiftRepRecords, { completeLiftTotal, recordsByReps, RepTotals } from './LiftRepRecords';
import { WorkoutShareButton } from './CompletionVolume';
import { trainingMilestones, medalTargets } from './trainingMilestones';
import { formatEstimatedWeightFromKg } from './workoutUnits';
import { LIFT_ORDER } from './workoutHistoryStats';
import { buildAchievementCard } from './achievementShare';
import { SharePreview, useDirectShare } from './AchievementShareModal';
import HelpSheet, { AppSheet, StatsInfoIcon } from './HelpSheet';

export function Trophy() {
  return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M6 3h12v5c0 10-12 10-12 0zM6 5H2q0 7 6 7m10-7h4q0 7-6 7M12 16v5m-5 0h10"/>
  </svg>;
}

function AchievementSheet({ card, t, shareButtonStyle, back, ...props }) {
  return <SharePreview card={card} t={t} buttonStyle={shareButtonStyle}
    renderSheet={(action, content) => (
      <AppSheet {...props} t={t} action={action} title={card.kind === 'medal' ? t.medalTitle : card.title}
        back={back} closeLabel={back ? t.back : t.close}>
        <div style={{ textAlign: 'center' }}>{content}</div>
      </AppSheet>
    )} />;
}

function Medals({ t, title, value, best, weeks = false, shareButtonStyle }) {
  const [all, setAll] = React.useState(false);
  const [card, setCard] = React.useState(null);
  const trigger = React.useRef(null);
  const panelId = React.useId();
  const close = React.useCallback(() => {
    if (card) setCard(null);
    else setAll(false);
  }, [card]);
  const targets = medalTargets(weeks, best);
  const next = targets.findIndex(n => n > best);
  const goal = targets[next];
  const start = Math.max(0, next - 4);
  function medal(n) {
    const earned = n <= best;
    const icon = <>
        <svg viewBox="0 0 52 54" aria-hidden="true">
          <path d="M5 2h13l9 15h-13zm42 0H34l-9 15h13z" fill="currentColor" opacity=".8"/>
          <path d="m26 10 20 9v20L26 52 6 39V19z" fill="#211e1b" stroke="currentColor" strokeWidth="2"/>
          <path d="m12 22 14-6 14 6" fill="none" stroke="currentColor" opacity=".55"/>
        </svg><b>{n}</b>
    </>;
    if (!earned) return <span key={n} role="img"
      aria-label={n + ' · ' + (n === goal ? t.nextMedal : t.medalLocked)}>{icon}</span>;
    return <button key={n} type="button" data-earned="true" data-kelani-button-size="contextual"
      aria-haspopup="dialog" aria-label={[t.viewMedal, title, n].join(' · ')}
      onClick={event => {
        if (!all) trigger.current = event.currentTarget;
        setCard(buildAchievementCard({ kind: 'medal', stats: { target: n, weeks }, t }));
      }}>{icon}</button>;
  }
  return <section className="achievement-panel">
    <div className="achievement-line"><strong>{title}</strong>
      {start > 0 && <button className="note-trigger" type="button" aria-haspopup="dialog"
        data-kelani-button-size="contextual" aria-label={t.allMedals + ' · ' + title}
        onClick={event => { trigger.current = event.currentTarget; setAll(true); }}>{t.allMedals}</button>}
      {card ? <AchievementSheet {...{ card, t, panelId, trigger, shareButtonStyle }} back={all} setOpen={close} />
        : all && <AppSheet {...{ t, panelId, trigger, title }} setOpen={close}>
        <p>{t.medalShareHint}</p>
        <div className="achievement-medals medal-collection">{targets.slice(0, next).map(medal)}</div>
      </AppSheet>}
      <b>{value}</b></div>
    <div className="achievement-line"><small>{weeks ? t.longestWeeks + ' · ' + best : t.nextMedal}</small>
      <small>{value} / {goal}</small></div>
    <progress aria-label={title} value={value} max={goal}/>
    <div className="achievement-medals">
      {targets.slice(start, start + 5).map(medal)}
    </div>
  </section>;
}

const recordTabs = [...LIFT_ORDER, 'Total'];

function RecordTable({ history, t, unit, actual, estimated, shareButtonStyle }) {
  const [selected, select] = React.useState(null);
  const [card, setCard] = React.useState(null);
  const { shareDirect, resetShare, sharing, failed } = useDirectShare();
  const closeRecords = React.useCallback(() => {
    resetShare();
    if (card) setCard(null);
    else select(null);
  }, [card, resetShare]);
  const trigger = React.useRef(null);
  const panelId = React.useId();
  const open = Boolean(selected);
  const records = React.useMemo(() => open ? recordsByReps(history) : null, [history, open]);
  const list = records?.all.filter(row => row[selected] != null);
  const value = (values, lift) => lift === 'Total' ? completeLiftTotal(values) : values[lift];
  async function shareRecord(next) {
    if (sharing) return;
    resetShare();
    // Combined tables and previous bests reveal more than the selected record.
    const needsPreview = next.kind === 'repTable' ? next.columns.length !== 1 : next.rows.length !== 1;
    if (needsPreview || Capacitor.getPlatform() !== 'android') {
      setCard(next);
      return;
    }
    return shareDirect(next);
  }
  function shareList(all) {
    shareRecord(buildAchievementCard({ kind: 'repTable', t, weightUnit: unit,
      repTable: { lift: all ? null : selected, rows: all ? records.all : list } }));
  }
  const show = n => n > 0 ? formatEstimatedWeightFromKg(n, unit) : '–';
  return <section className="achievement-panel">
    <table><thead><tr><th>{t.liftRecords}</th><th>{t.oneRM}</th><th>{t.e1RM}</th></tr></thead>
      <tbody>{recordTabs.map(lift => <tr key={lift} className="achievement-record-row">
        <th scope="row">
          <button type="button" className="record-trigger" data-kelani-button-size="contextual"
            aria-label={t[lift.toLowerCase()] + ' · ' + t.guideRepBests} aria-haspopup="dialog"
            onClick={event => { trigger.current = event.currentTarget; select(lift); }}>
            {t[lift.toLowerCase()]}
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="m9 6 6 6-6 6" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </th>
        <td>{show(value(actual, lift))}</td><td>{show(value(estimated, lift))}</td>
      </tr>)}</tbody>
    </table>
    {card ? <AchievementSheet {...{ card, t, panelId, trigger, shareButtonStyle }} back setOpen={closeRecords} />
      : selected && <AppSheet {...{ t, trigger, panelId }} title={t.liftRecords} setOpen={closeRecords}>
        <div className="stats-tabs lift-guide-tabs record-tabs">
          {recordTabs.map(lift => <button key={lift} type="button" data-kelani-button-size="contextual"
            aria-pressed={selected === lift} disabled={sharing} onClick={() => { resetShare(); select(lift); }}>{t[lift.toLowerCase()]}</button>)}
        </div>
        {records.all.length > 0 && <div className="rep-list-actions">
          {list.length > 0 && <WorkoutShareButton disabled={sharing} onClick={() => shareList(false)}>{t.shareRepList} · {t[selected.toLowerCase()]}</WorkoutShareButton>}
          <WorkoutShareButton disabled={sharing} label={t.shareAllLifts} onClick={() => shareList(true)}>{t.shareAllLifts}</WorkoutShareButton>
        </div>}
        {failed && <p role="alert">{t.shareError}</p>}
        {selected === 'Total' ? <RepTotals rows={list} t={t} unit={unit} /> :
          <LiftRepRecords best={records.best[selected]} t={t} weightUnit={unit}
          sharing={sharing} onShare={repRecord => shareRecord(buildAchievementCard({ kind: 'repRecord', repRecord, t, weightUnit: unit, historical: true }))} />}
    </AppSheet>}
  </section>;
}

export default function TrainingAchievements({ history, t, unit, actual, estimated, onShare, onShareStrength, shareButtonStyle = () => ({}) }) {
  const stats = trainingMilestones(history);
  return <div className="training-achievements">
    <div className="achievement-line achievement-header"><h2>{t.trainingAchievements}</h2>
      <HelpSheet t={t} title={t.trainingAchievements} icon={<StatsInfoIcon />}>
        <p>{t.medalExplanation}</p><p>{t.medalShareHint}</p>
      </HelpSheet>
    </div>
    <Medals shareButtonStyle={shareButtonStyle} t={t} title={t.trainingCount} value={stats.count} best={stats.count}/>
    <Medals shareButtonStyle={shareButtonStyle} t={t} title={t.trainingWeeks} value={stats.current} best={stats.longest} weeks/>
    {((stats.count > 0 && onShare) || onShareStrength) && <div className="rep-list-actions achievement-actions">
      {stats.count > 0 && onShare && <WorkoutShareButton label={t.shareConsistency} onClick={() => onShare(stats)}>{t.streakTitle}</WorkoutShareButton>}
      {onShareStrength && <WorkoutShareButton label={t.shareStrengthRecords} onClick={onShareStrength}>{t.strengthRecordsTitle}</WorkoutShareButton>}
    </div>}
    <RecordTable {...{ history, t, unit, actual, estimated, shareButtonStyle }} />
  </div>;
}
