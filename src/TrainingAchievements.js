import React from 'react';
import { trainingMilestones, medalTargets } from './trainingMilestones';
import { formatEstimatedWeightFromKg } from './workoutUnits';
import { LIFT_ORDER } from './workoutHistoryStats';
import { buildAchievementCard } from './achievementShare';
import { SharePreview } from './AchievementShareModal';
import HelpSheet, { AppSheet, StatsInfoIcon } from './HelpSheet';

export function Trophy() {
  return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M6 3h12v5c0 10-12 10-12 0zM6 5H2q0 7 6 7m10-7h4q0 7-6 7M12 16v5m-5 0h10"/>
  </svg>;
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
      aria-haspopup="dialog" aria-label={[t.shareMedal, title, n].join(' · ')}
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
      {(all || card) && <AppSheet {...{ t, panelId, trigger }} setOpen={close}
        title={card ? t.sharePreviewTitle : title} back={Boolean(all && card)} closeLabel={all && card ? t.back : t.close}>
        {card ? <div style={{ textAlign: 'center' }}>
          <SharePreview card={card} t={t} buttonStyle={shareButtonStyle} />
        </div> : <>
          <p>{t.medalShareHint}</p>
          <div className="achievement-medals medal-collection">{targets.slice(0, next).map(medal)}</div>
        </>}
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

export default function TrainingAchievements({ history, t, unit, actual, estimated, onShare, shareButtonStyle = () => ({}) }) {
  const stats = trainingMilestones(history);
  const show = n => n > 0 ? formatEstimatedWeightFromKg(n, unit) : '–';
  return <div className="training-achievements">
    <div className="achievement-line achievement-header"><h2>{t.trainingAchievements}</h2>
      <HelpSheet t={t} title={t.trainingAchievements} icon={<StatsInfoIcon />}>
        <p>{t.medalExplanation}</p><p>{t.medalShareHint}</p>
      </HelpSheet>
      {stats.count > 0 && onShare && <button className="achievement-share" data-kelani-button-size="contextual"
        aria-label={t.shareConsistency} onClick={() => onShare(stats)}>{t.shareAction}</button>}
    </div>
    <Medals shareButtonStyle={shareButtonStyle} t={t} title={t.trainingCount} value={stats.count} best={stats.count}/>
    <Medals shareButtonStyle={shareButtonStyle} t={t} title={t.trainingWeeks} value={stats.current} best={stats.longest} weeks/>
    <section className="achievement-panel">
      <table><thead><tr><th>{t.liftRecords}</th><th>{t.oneRM}</th><th>{t.e1RM}</th></tr></thead>
        <tbody>{LIFT_ORDER.map(lift => <tr key={lift}><th scope="row">{t[lift.toLowerCase()]}</th>
          <td>{show(actual[lift])}</td><td>{show(estimated[lift])}</td></tr>)}</tbody>
      </table>
    </section>
  </div>;
}
