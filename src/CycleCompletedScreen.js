import { DownloadNotice } from './AchievementShareModal';
import { responsiveFontSize } from './responsiveTypography';
import React, { useMemo } from 'react';
import { WorkoutShareButton } from './CompletionVolume';
import { buildCycleReview, cycleHighlights } from './cycleReview';
import { formatWeightFromKg, formatEstimatedWeightFromKg } from './workoutUnits';

export function ResultShareActions({ t, onShareCycle, onShareMeet, sharing, shareFailed, download }) {
  if (!onShareCycle && !onShareMeet) return null;
  return <>
    <DownloadNotice t={t} name={download} />
    {shareFailed && <p role="alert">{t.shareError}</p>}
    <div className="kelani-button-grid recap-share-action result-share-actions">
      {onShareCycle && <WorkoutShareButton disabled={sharing} onClick={onShareCycle}>{t.shareCycle}</WorkoutShareButton>}
      {onShareMeet && <WorkoutShareButton disabled={sharing} onClick={onShareMeet}>{t.shareMeetResults}</WorkoutShareButton>}
    </div>
  </>;
}

export default function CycleCompletedScreen({ history, currentCycle, t, weightUnit, theme, header,
  containerStyle, contentStyle, onShareMeet, onShare, sharing, shareFailed, download }) {
  const review = useMemo(() => buildCycleReview(history, currentCycle), [history, currentCycle]);
  const label = lift => ({ Squat: t.squat, Bench: t.bench, Deadlift: t.deadlift })[lift];
  const color = lift => ({ Squat: theme.red, Bench: theme.primary, Deadlift: theme.yellow })[lift];
  const weight = value => value == null ? t.cycleReviewUnavailable : formatWeightFromKg(value, weightUnit);
  const gain = value => value == null ? t.cycleReviewUnavailable : `${value > 0 ? '+' : value < 0 ? '−' : ''}${formatEstimatedWeightFromKg(Math.abs(value), weightUnit)}`;
  const gainColor = value => value > 0 ? theme.green : value < 0 ? theme.red : theme.muted;
  const points = review.points.length <= 7 ? review.points : [review.points[0], ...review.points.slice(-6)];
  const values = points.map(point => point.total);
  const min = Math.min(...values);
  const range = Math.max(Math.max(...values) - min, 10);
  const chartPoints = points.map((point, index) => ({ ...point,
    x: points.length === 1 ? 180 : 48 + index * 264 / (points.length - 1),
    y: 112 - (point.total - min) / range * 70,
  }));
  const panel = { padding: '14px 10px', background: '#161412', borderRadius: 14, border: '1px solid #47372a' };
  return (
    <div style={containerStyle} data-testid="cycle-completed-screen">
      <div data-testid="screen-scroll-content" style={{ ...contentStyle, padding: '4px 0' }}>
        {header}
        <div className="kelani-cycle-review" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', minWidth: 0, alignContent: 'start', gap: 10 }}>
          <section style={{ ...panel, background: 'linear-gradient(145deg,#352111,#14110f)', borderColor: theme.primary, textAlign: 'center' }}>
            <strong style={{ color: theme.primary }}>{t.cycle} {review.cycle}</strong>
            <div className="cycle-highlights">
              {cycleHighlights(review, t).map(stat => <div key={stat.label}>
                <strong>{stat.value}</strong>{stat.label}
              </div>)}
            </div>
          </section>
          <ResultShareActions download={download} t={t} sharing={sharing} shareFailed={shareFailed} onShareCycle={onShare} onShareMeet={onShareMeet} />
          <section style={panel}>
            <h3 style={{ fontSize: responsiveFontSize(17), margin: '0 0 8px', textAlign: 'center', color: theme.primary }}>{t.cycleReviewResults}</h3>
            <p style={{ fontSize: responsiveFontSize(12), color: theme.muted, margin: '0 0 10px', textAlign: 'center' }}>{t.cycleReviewComparison}</p>
            <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) repeat(2, minmax(0, 1.25fr))', gap: '10px 8px', alignItems: 'center' }}>
              <span /><strong style={{ textAlign: 'center' }}>{t.oneRM}</strong><strong style={{ textAlign: 'center' }}>{t.e1RM}</strong>
              {review.lifts.map(item => <React.Fragment key={item.lift}>
                <strong style={{ color: color(item.lift), overflowWrap: 'anywhere' }}>{label(item.lift)}</strong>
                {[['oneRM', 'oneRMGain'], ['e1rm', 'e1RMGain']].map(([key, gainKey]) => <div key={key} style={{ textAlign: 'center' }}>
                  <strong>{key === 'e1rm' && item[key] != null ? formatEstimatedWeightFromKg(item[key], weightUnit) : weight(item[key])}</strong>
                  <div style={{ fontSize: responsiveFontSize(12), color: gainColor(item[gainKey]) }}>{gain(item[gainKey])}</div>
                </div>)}
              </React.Fragment>)}
            </div>
            {review.meetTotal !== null && <p style={{ margin: '12px 0 0', textAlign: 'center' }}>{t.cycleReviewMeetTotal}: <strong>{weight(review.meetTotal)}</strong></p>}
          </section>
          <section style={panel}>
            <h3 style={{ fontSize: responsiveFontSize(17), margin: '0 0 6px', textAlign: 'center', color: theme.primary }}>{t.cycleReviewSinceStart}</h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,minmax(0,1fr))', gap: 8, textAlign: 'center', fontSize: responsiveFontSize(13) }}>
              <span /><strong>{t.oneRM}</strong><strong>{t.e1RM}</strong>
              {review.lifts.map(item => <React.Fragment key={item.lift}>
                <strong style={{ color: color(item.lift) }}>{label(item.lift)}</strong>
                <span style={{ color: gainColor(item.sinceStartGain) }}>{gain(item.sinceStartGain)}</span>
                <span style={{ color: gainColor(item.sinceStartEstimate) }}>{gain(item.sinceStartEstimate)}</span>
              </React.Fragment>)}
            </div>
            {review.total !== null && <p style={{ textAlign: 'center', margin: '10px 0 0' }}>{t.total} · {t.oneRM} <strong>{weight(review.total)}</strong> <span style={{ color: gainColor(review.totalGain) }}>({gain(review.totalGain)})</span></p>}
            {chartPoints.length > 0 && <svg viewBox="0 0 360 150" role="img" aria-label={t.cycleReviewChartLabel} style={{ width: '100%', minWidth: 0, display: 'block', maxHeight: 150 }}>
              {chartPoints.length > 1 && <polyline points={chartPoints.map(point => `${point.x},${point.y}`).join(' ')} fill="none" stroke={theme.primary} strokeWidth="3" />}
              {chartPoints.map((point, index) => <g key={point.cycle}>
                <circle cx={point.x} cy={point.y} r="4" fill={theme.primary} />
                {(index === 0 || index === chartPoints.length - 1) && <text x={point.x} y={point.y - 12} textAnchor="middle" fill={theme.text} fontSize="11">{weight(point.total)}</text>}
                <text x={point.x} y="137" textAnchor="middle" fill={theme.muted} fontSize="12">{point.cycle === 0 ? t.cycleReviewBaseline : point.cycle}</text>
              </g>)}
            </svg>}
            <p style={{ fontSize: responsiveFontSize(12), color: theme.muted, margin: '0 0 4px', textAlign: 'center' }}>{t.cycleReviewChartExplanation}</p>
          </section>
        </div>
      </div>
    </div>
  );
}
