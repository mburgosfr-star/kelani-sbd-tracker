import { workoutRecapStats } from './workoutRecapStats';
import { workoutLiftBlockLabel, formatWorkoutWeightFromKg } from './programProfiles';
import { buildCycleReview, cycleHighlights } from './cycleReview';
import { normalizeWeightUnit, kgToDisplayWeight, formatWeightDisplayValue, formatWeightFromKg, formatEstimatedWeightFromKg, formatDecimalDisplay } from './workoutUnits';

export const KELANI_DOWNLOAD_URL = 'https://kelani.app/';
const colors = { Squat: '#ff5c45', Bench: '#ff8a3d', Deadlift: '#ffd166' };
const success = set => set.done && !set.failed && !set.skipped && Number(set.weight) > 0 && Number(set.reps) > 0;

// Explicit allowlist: only a planned workout may include its scheduled date. Never copy profile fields or notes.
export function buildAchievementCard({ completionDate, kind = 'about', variant = 'standard', repTable, repRecord, historical = false, plan, stats, workout, celebration, history = [], cycle = 1, athleteLevel, workoutNumber, dashboard, dashboardRecentPrEvents, t, weightUnit = 'kg' }) {
  const label = lift => ({ Squat: t.squat, Bench: t.bench, Deadlift: t.deadlift, Total: t.total })[lift] || '';
  const weight = value => formatWeightFromKg(value, weightUnit, { recorded: true });
  const rows = [];
  const add = (name, value, color = '#fff4e6') => rows.push({ label: name, value, color });
  let dashboardSummary;
  if (kind === 'about') {
    // Copy only the same displayed lift metrics as Dashboard. Never copy
    // the source object, personal fields, or body measurements to a card.
    const value = number => Number.isFinite(Number(number)) && Number(number) > 0
      ? formatEstimatedWeightFromKg(Number(number), weightUnit) : t.cycleReviewUnavailable;
    const record = (label, gain) => Number.isFinite(gain) && gain > 0
      ? { label, gain: `+${formatEstimatedWeightFromKg(gain, weightUnit)}` } : null;
    dashboardSummary = {
      heading: t.strengthRecordsTitle,
      columns: [t.oneRM, t.e1RM],
      tiles: ['Squat', 'Bench', 'Deadlift', 'Total'].map(lift => {
        const metrics = lift === 'Total' ? dashboard?.total : dashboard?.lifts?.[lift];
        const recent = lift === 'Total' ? dashboardRecentPrEvents?.total : dashboardRecentPrEvents?.lifts?.[lift];
        return { label: label(lift), color: colors[lift] || '#ff7970',
          values: [value(metrics?.oneRM), value(metrics?.e1RM)],
          records: [record(t.new1RMPR, recent?.oneRMGain), record(t.newE1RMPR, recent?.e1RMGain)] };
      }),
    };
  }
  let cycleSummary;
  let title = kind === 'about' ? t.appName : t.shareAboutTitle;
  let subtitle = kind === 'about' ? '' : t.shareAboutSubtitle;
  if (kind === 'repTable') {
    const lifts = repTable.lift ? [repTable.lift] : ['Squat', 'Bench', 'Deadlift', 'Total'];
    const columns = lifts.map(lift => ({ label: label(lift), color: colors[lift] || '#ffd389', total: lift === 'Total' }));
    for (const row of repTable.rows) {
      rows.push({ label: String(row.reps), values: lifts.map(lift => row[lift] == null ? '–' :
        formatWeightDisplayValue(kgToDisplayWeight(row[lift], weightUnit), weightUnit, { recorded: true })) });
    }
    return { kind, title: repTable.lift ? label(repTable.lift) + ' · ' + t.liftRecords : t.repTableTitle,
      subtitle: t.guideRepBests + ' (' + normalizeWeightUnit(weightUnit) + ')',
      note: lifts.includes('Total') ? t.repTotalNote : '', columns, rows, context: [],
      footer: t.shareCardFooter, downloadLabel: t.shareDownload, url: KELANI_DOWNLOAD_URL };
  }
  if (kind === 'repRecord') {
    const { lift, reps, weight: load, benchmark } = repRecord;
    title = historical ? t.repPersonalBest : t.repRecordWon;
    subtitle = '';
    add(label(lift), `${reps} × ${weight(load)}`, colors[lift]);
    if (benchmark > 0 && benchmark < load) {
      rows[0].gain = '+' + weight(load - benchmark);
      add(t.repPrevious, `${reps} × ${weight(benchmark)}`, '#ffd166');
    }
  } else if (kind === 'recap') {
    const { lifts, count, total, records } = workoutRecapStats(workout, history, cycle, variant);
    title = t.workoutCompleted;
    subtitle = [weight(stats.session.total), count + '/' + total + ' ' + t.workSets,
      t.liftRecords + ' ' + records].join(' · ');
    const grouped = values => {
      const groups = [];
      for (const value of values) {
        if (groups.at(-1)?.value === value) groups.at(-1).count++;
        else groups.push({ value, count: 1 });
      }
      return groups.map(g => g.count + '×' + g.value).join(' · ');
    };
    for (const { block, done, summary, one, estimated, repRecords } of lifts) {
      if (!colors[block.lift] && !(block.plannedLift && typeof t[block.exerciseId] === 'string')) continue;
      const name = workoutLiftBlockLabel(block, t, variant);
      const values = done.filter(success).map(set => Number(set.reps) + '×' +
        formatWorkoutWeightFromKg(set.weight, weightUnit, t, block.lift, block.benchPressVariant || variant)
        + (set.perSide ? ' ' + t.perSideSuffix : ''));
      if (!name || !values.length) continue;
      const lines = [grouped(values)];
      for (const { reps, weight: kg } of repRecords) {
        lines.push('★ ' + t.repRecordWon + ' ' + reps + ' × ' + weight(kg));
      }
      if (summary) {
        const metric = (label, kg, pr) => label + ' ' + formatEstimatedWeightFromKg(kg, weightUnit) + (pr ? ' ★' : '');
        lines.push([metric(t.oneRM, summary.oneRMToday, one), metric(t.e1RM, summary.e1RMToday, estimated)].join(' · '));
      }
      add(name, lines.join('\n'), colors[block.plannedLift || block.lift] || '#ffac68');
    }
    for (const acc of workout.accessories || []) {
      const values = [];
      (acc.done || []).forEach((done, i) => {
        if (!done || acc.failed?.[i] || acc.skipped?.[i]) return;
        const seconds = Number(acc.durationSecondsBySet?.[i] ?? acc.durationSeconds);
        const reps = Number(acc.completedReps?.[i] ?? acc.plannedRepsBySet?.[i] ?? acc.reps);
        const kg = Number(acc.weights?.[i]);
        if (seconds > 0) values.push(seconds + 's');
        else if (reps > 0) values.push(reps + (kg > 0 && !acc.bodyweight ? '×' + weight(kg) : ''));
      });
      if (values.length && typeof t[acc.nameKey] === 'string') rows.push({
        label: t[acc.nameKey] + (acc.perSide ? ' ' + t.perSide : ''), value: grouped(values), accessory: true,
      });
    }
    for (const [label, group] of [[t.statsVolume, stats.session], [t.volumeMonth, stats.month]]) {
      if (group) rows.push({ label: label + ' · ' + weight(group.total), accessory: true,
        value: t.lifts + ' ' + weight(group.lifts) + ' · ' + t.accessories + ' ' + weight(group.accessories) });
    }
  } else if (kind === 'plan') {
    title = t.plannedWorkoutTitle;
    subtitle = plan.dateLabel;
    for (const { lift, label, lines } of plan.groups) {
      if (lines.length) add(label, lines.join('\n'), colors[lift] || colors.Bench);
    }
    for (const { label, value } of plan.accessories) rows.push({ label, value, accessory: true });
  } else if (kind === 'medal') {
    title = t.trainingAchievements;
    subtitle = '';
    if (!Number.isSafeInteger(stats.target) || stats.target < 1) throw new RangeError('Invalid medal');
    add(stats.weeks ? t.trainingWeeks : stats.target === 1 ? t.firstWorkoutMedal : t.trainingCount,
      String(stats.target), colors.Deadlift);
  } else if (kind === 'volume') {
    title = t.trainingVolume;
    subtitle = '';
    for (const [label, group] of [[t.workout, stats.session], [t.volumeMonth, stats.month]]) {
      if (!group) continue;
      const format = kg => formatWeightFromKg(kg, weightUnit);
      rows.push({ label, value: format(group.total), details: [
        [t.lifts, format(group.lifts)], [t.accessories, format(group.accessories)],
      ] });
    }
  } else if (kind === 'consistency') {
    title = t.trainingAchievements;
    subtitle = '';
    add(t.trainingCount, String(stats.count), colors.Squat);
    add(t.trainingWeeks, String(stats.current), colors.Bench);
    add(t.longestWeeks, String(stats.longest), colors.Deadlift);
  } else if (kind === 'milestone') {
    title = t.milestoneStrengthTitle;
    subtitle = '';
    const addResult = (label, value, gain, color = '#ffd166') => rows.push({ label, value, gain: `+${gain}`, color });
    for (const item of celebration?.achievements || []) {
      if (item.type === 'level') {
        add(t.milestoneNewLevel, ({ beginner: t.athleteLevelBeginner, intermediate: t.athleteLevelIntermediate, advanced: t.athleteLevelAdvanced, superhuman: t.athleteLevelSuperhuman, elite: t.athleteLevelElite })[item.value] || '', '#ffd166');
      } else if (['oneRM', 'e1RM'].includes(item.type) && Number(item.value) > 0) {
        const format = formatEstimatedWeightFromKg;
        addResult(`${label(item.lift)} ${item.type === 'oneRM' ? '1RM' : 'e1RM'}`,
          format(item.value, weightUnit), format(item.gain, weightUnit), colors[item.lift]);
      }
      else if (['strengthMax', 'eStrengthMax'].includes(item.type) && Number(item.value) > 0) {
        const format = value => formatDecimalDisplay(value, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        addResult(item.type === 'strengthMax' ? t.strengthMax : t.eStrengthMax,
          `${format(item.value)}x`, format(item.gain));
      }
    }
  } else if (kind === 'cycle') {
    const review = buildCycleReview(history, cycle);
    title = t.cycleCompleted;
    subtitle = '';
    const gain = value => value == null ? t.cycleReviewUnavailable
      : `${value > 0 ? '+' : value < 0 ? '−' : ''}${formatEstimatedWeightFromKg(Math.abs(value), weightUnit)}`;
    const result = (value, estimated = false) => value == null ? t.cycleReviewUnavailable
      : (estimated ? formatEstimatedWeightFromKg(value, weightUnit) : weight(value));
    cycleSummary = {
      stats: cycleHighlights(review, t),
      title: t.cycleReviewResults, comparison: t.cycleReviewComparison,
      columns: [t.oneRM, t.e1RM],
      lifts: review.lifts.map(item => ({ label: label(item.lift), color: colors[item.lift],
        values: [result(item.oneRM), result(item.e1rm, true)],
        gains: [gain(item.oneRMGain), gain(item.e1RMGain)],
        gainColors: [item.oneRMGain, item.e1RMGain].map(value => value > 0 ? '#2ecc71' : value < 0 ? '#ff5c45' : '#bdb5ad'),
        estimateGain: gain(item.sinceStartEstimate), sinceStart: gain(item.sinceStartGain), sinceStartColor: item.sinceStartGain > 0 ? '#2ecc71' : item.sinceStartGain < 0 ? '#ff5c45' : '#bdb5ad',
      })),
      meet: review.meetTotal == null ? null : { label: t.cycleReviewMeetTotal, value: weight(review.meetTotal) },
      progressTitle: t.cycleReviewSinceStart,
      total: review.total == null ? null : `${weight(review.total)} (${gain(review.totalGain)})`,
      chartLabel: t.cycleReviewChartLabel,
      points: (review.points.length <= 7 ? review.points : [review.points[0], ...review.points.slice(-6)])
        .map(point => ({ value: point.total, label: point.cycle === 0 ? t.cycleReviewBaseline : String(point.cycle), weight: weight(point.total) })),
    };
    add(t.cycleReviewTrainingDays, String(review.trainingDays));
    add(t.cycleReviewRestDays, String(review.restDays));
    review.lifts.filter(item => item.oneRM > 0).forEach(item => {
      add(`${label(item.lift)} 1RM`, `${weight(item.oneRM)}${item.oneRMGain > 0 ? ` (+${weight(item.oneRMGain)})` : ''}`, colors[item.lift]);
    });
  } else if (kind === 'rest' || workout?.type === 'rest') {
    title = t.restDayCompleted;
    subtitle = t.shareRestSubtitle;
  } else if (kind === 'workout' || kind === 'meet') {
    title = kind === 'meet' ? t.meetCompleted : t.workoutCompleted;
    subtitle = kind === 'meet' ? t.shareMeetSubtitle : t.shareCompletedSubtitle;
    const blocks = (workout?.lifts || (workout?.lift ? [{ lift: workout.lift, sets: workout.sets }] : [])).filter(block => ['Squat', 'Bench', 'Deadlift'].includes(block.lift));
    let total = 0;
    const validMeetLifts = new Set();
    for (const block of blocks) {
      const sets = (block.sets || []).filter(success);
      if (!sets.length || !label(block.lift)) continue;
      if (kind === 'meet') {
        const best = Math.max(...sets.map(set => Number(set.weight)));
        add(label(block.lift), weight(best), colors[block.lift]);
        total += best;
        validMeetLifts.add(block.lift);
      } else {
        const groups = new Map();
        sets.forEach(set => {
          const key = `${set.reps} × ${weight(set.weight)}`;
          groups.set(key, (groups.get(key) || 0) + 1);
        });
        add(label(block.lift), [...groups].map(([value, count]) => `${count} × ${value}`).join(' · '), colors[block.lift]);
      }
    }
    if (kind === 'meet' && ['Squat', 'Bench', 'Deadlift'].every(lift => validMeetLifts.has(lift))) add(t.total, weight(total), '#ffd166');
  }
  const levelLabel = ({ beginner: t.athleteLevelBeginner, intermediate: t.athleteLevelIntermediate,
    advanced: t.athleteLevelAdvanced, superhuman: t.athleteLevelSuperhuman, elite: t.athleteLevelElite })[athleteLevel];
  const positiveInteger = value => Number.isSafeInteger(Number(value)) && Number(value) > 0;
  const number = workout?.number ?? workoutNumber;
  const context = [
    levelLabel,
    positiveInteger(cycle) ? `${t.cycle} ${Number(cycle)}` : null,
    kind !== 'cycle' && positiveInteger(number) ? `${t.workout} ${Number(number)}` : null,
  ].filter(Boolean);
  return { kind, title, subtitle, ...(kind === 'recap' && completionDate ? { completionDate } : {}), context: ['consistency', 'medal', 'repRecord'].includes(kind) ? [] : context, rows, ...(dashboardSummary ? { dashboardSummary } : {}), ...(cycleSummary ? { cycleSummary } : {}), ...(kind === 'rest' || workout?.type === 'rest' ? { restSummary: { message: t.restDayCompletedSaved } } : {}), footer: t.shareCardFooter, downloadLabel: t.shareDownload, url: KELANI_DOWNLOAD_URL };
}

export function achievementShareText(card) {
  return `${card.downloadLabel}: ${card.url}`;
}

// Render a compact counterpart of the app's screens. Layout is measured before
// drawing; no history object, UI screenshot or private field reaches the canvas.
export async function renderAchievementCard(card) {
  await document.fonts?.ready;
  const logo = new Image();
  const loaded = new Promise((resolve, reject) => { logo.onload = resolve; logo.onerror = reject; });
  logo.src = '/icons/icon-512.webp';
  await loaded;
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');
  const ink = '#fff4e6', muted = '#bdb5ad', orange = '#ff8a3d';
  const commands = [];
  const left = 56, width = 968;
  function wrap(value, size, available = width, weight = 700) {
    ctx.font = `${weight} ${size}px sans-serif`;
    const result = [];
    for (const paragraph of String(value).split('\n')) {
      let line = '';
      for (const word of paragraph.split(/\s+/).filter(Boolean)) {
        const next = line ? `${line} ${word}` : word;
        if (line && ctx.measureText(next).width > available) { result.push(line); line = word; }
        else line = next;
      }
      if (line) result.push(line);
    }
    return result;
  }
  function text(value, x, top, size, color = ink, available = width, align = 'center', weight = 700) {
    const lines = wrap(value, size, available, weight);
    commands.push(() => {
      ctx.textAlign = align; ctx.textBaseline = 'top'; ctx.fillStyle = color;
      ctx.font = `${weight} ${size}px sans-serif`;
      lines.forEach((line, index) => ctx.fillText(line, x, top + index * size * 1.25));
    });
    return lines.length * size * 1.25;
  }
  function rect(x, top, w, h, color) {
    commands.push(() => { ctx.fillStyle = color; ctx.fillRect(x, top, w, h); });
  }
  function panel(x, top, w) {
    rect(x, top, w, 1, '#493321');
  }
  function rule(top) {
    rect(left, top, width, 2, '#493321');
  }
  function box(x, top, w, h, radius, fill, border) {
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, top, w, h, radius);
    else ctx.rect(x, top, w, h);
    ctx.fillStyle = fill;
    ctx.fill();
    if (border) {
      ctx.lineWidth = 2;
      ctx.strokeStyle = border;
      ctx.stroke();
    }
  }
  const green = '#46e597';
  if (card.kind === 'repTable') {
    const center = canvas.width / 2;
    const columns = card.columns.length;
    const stride = width / (columns + 1);
    const x = i => left + stride * (i + 0.5);
    function cell(value, i, y, color, size) {
      while (size > 14) {
        ctx.font = `700 ${size}px sans-serif`;
        if (ctx.measureText(value).width <= stride - 12) break;
        size--;
      }
      text(value, x(i), y - size / 2, size, color, stride - 8);
    }
    const rowHeight = columns === 1 ? 92 : 78;
    let top = 72;
    top += text(card.title, center, top, 58, ink);
    top += 8 + text(card.subtitle, center, top + 8, 34, orange);
    top += 55;
    cell('×', 0, top, muted, 36);
    card.columns.forEach((column, i) => cell(column.label, i + 1, top, column.color, 38));
    top += 36;
    for (const row of card.rows) {
      const y = top;
      commands.push(() => box(left, y, width, rowHeight - 8, 18, '#241c18', '#46352b'));
      const mid = y + (rowHeight - 8) / 2;
      cell(row.label, 0, mid, muted, 36);
      row.values.forEach((value, i) => cell(value, i + 1, mid,
        value === '–' ? '#9a8f84' : card.columns[i].total ? '#ffd389' : ink, columns === 1 ? 48 : 40));
      top += rowHeight;
    }
    if (card.note) top += 18 + text(card.note, center, top + 18, 30, muted, width - 36, 'center', 500);
    top += 42;
    const brandTop = top;
    commands.push(() => ctx.drawImage(logo, center - 100, brandTop, 52, 52));
    text('Kelani', center + 32, top + 6, 36, ink, 180);
    canvas.height = Math.ceil(top + 108);
    const glow = ctx.createRadialGradient(center, 0, 0, center, 0, 700);
    glow.addColorStop(0, '#47291b');
    glow.addColorStop(1, '#100f0e');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    commands.forEach(draw => draw());
    return canvas.toDataURL('image/png');
  }
  if (card.kind === 'plan' || card.kind === 'recap') {
    const glow = ctx.createRadialGradient(540, 0, 0, 540, 0, 870);
    glow.addColorStop(0, '#402617');
    glow.addColorStop(1, '#100f0e');
    commands.push(() => {
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(logo, 66, 48, 86, 86);
    });
    text('Kelani', 168, 65, 42, ink, 180, 'left');
    const contextY = card.completionDate ? 48 : 74;
    const contextHeight = text(card.context.join(' · '), 1008, contextY, 32, '#ffc080', 640, 'right');
    let top = 170;
    if (card.completionDate) {
      const dateY = contextY + contextHeight + 4;
      top = Math.max(top, dateY + text(card.completionDate, 1008, dateY, 30, '#decabb', 640, 'right') + 24);
    }
    top += text(card.title, 540, top, 60, ink);
    top += 8 + text(card.subtitle, 540, top + 8, 40, '#ffb06d');
    top += 44;
    for (const row of card.rows) {
      const y = top;
      const small = row.accessory;
      const labelSize = small ? 36 : 46;
      const valueSize = small ? 36 : 42;
      const space = width - 94;
      const labelHeight = wrap(row.label, labelSize, space).length * labelSize * 1.25;
      const valueHeight = wrap(row.value, valueSize, space).length * valueSize * 1.25;
      const height = labelHeight + valueHeight + (small ? 46 : 68);
      commands.push(() => {
        box(left, y, width, height, 28, small ? '#191715' : '#251d18', small ? '#39332e' : '#654531');
        if (!small) box(left + 18, y + 30, 6, height - 60, 3, row.color);
      });
      text(row.label, left + 46, y + (small ? 18 : 28), labelSize, small ? muted : row.color, space, 'left');
      text(row.value, left + 46, y + labelHeight + (small ? 28 : 40), valueSize, ink, space, 'left');
      top += height + 16;
    }
    canvas.height = Math.ceil(top + 40);
    commands.forEach(draw => draw());
    return canvas.toDataURL('image/png');
  }
  if (card.kind === 'volume') {
    canvas.height = 320 + card.rows.length * 380;
    const glow = ctx.createRadialGradient(540, 0, 0, 540, 0, 950);
    glow.addColorStop(0, '#482817');
    glow.addColorStop(1, '#100e0d');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    function centered(label, x, y, maxSize, color, space) {
      let size = maxSize;
      ctx.font = `700 ${size}px sans-serif`;
      size = Math.min(size, Math.floor(size * space / Math.max(1, ctx.measureText(label).width)));
      text(label, x, y, size, color, space);
    }
    centered(card.title, 540, 50, 64, ink, 950);
    centered(card.context.join(' · '), 540, 139, 36, '#e4c6ae', 950);
    card.rows.forEach((row, i) => {
      const y = 216 + i * 380;
      const accent = i ? '#ffd166' : '#ff994f';
      box(left, y, width, 352, 36, '#201a17', i ? '#645133' : '#a76232');
      centered(row.label, 540, y + 28, 42, ink, 900);
      centered(row.value, 540, y + 84, 92, accent, 900);
      rect(104, y + 211, 872, 2, '#4b3b31');
      rect(539, y + 237, 2, 88, '#4b3b31');
      row.details.forEach(([label, amount], j) => {
        const x = 304 + j * 472;
        centered(label, x, y + 230, 34, muted, 420);
        centered(amount, x, y + 278, 42, ink, 420);
      });
    });
    ctx.drawImage(logo, 429, canvas.height - 89, 64, 64);
    centered('Kelani', 580, canvas.height - 80, 38, ink, 160);
    commands.forEach(draw => draw());
    return canvas.toDataURL('image/png');
  }
  if (card.kind === 'consistency' || card.kind === 'medal') {
    const single = card.kind === 'medal';
    canvas.height = single ? 860 : 1080;
    const [sessions, current, longest] = card.rows;
    const gradient = (paint, colors) => {
      colors.forEach((color, i) => paint.addColorStop(i / (colors.length - 1), color));
      return paint;
    };
    const gold = gradient(ctx.createLinearGradient(360, 250, 680, 650),
      ['#b65b18', '#ffcf65', '#fff3ba', '#ffb333', '#a84810']);
    const polygon = (points, paint) => {
      ctx.beginPath();
      points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
      ctx.closePath();
      ctx.fillStyle = paint;
      ctx.fill();
    };
    function caption(value, x, y, size, available, color, weight = 700) {
      ctx.font = `${weight} ${size}px sans-serif`;
      const adjusted = Math.min(size, Math.floor(size * available / Math.max(1, ctx.measureText(value).width)));
      ctx.font = `${weight} ${adjusted}px sans-serif`;
      ctx.fillStyle = color;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(value, x, y);
    }
    ctx.fillStyle = gradient(ctx.createRadialGradient(540, 398, 65, 540, 398, 640),
      ['#713016', '#2a1810', '#0d0c0b']);
    ctx.fillRect(0, 0, 1080, 1080);
    for (const radius of [276, 308, 340]) {
      ctx.beginPath();
      ctx.arc(540, 440, radius, 0, 2 * Math.PI);
      ctx.strokeStyle = '#ffae4120';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    box(52, 40, 100, 100, 24, '#23201c', '#57432f');
    ctx.drawImage(logo, 58, 46, 88, 88);
    caption('Kelani', 249, 91, 47, 166, ink);
    caption(card.title, 788, 91, 48, 480, '#ffb369');
    for (const sign of [-1, 1]) {
      const ribbon = (a, b, color) => polygon([[a, 169], [b, 169], [b - 108, 347], [a - 108, 347]]
        .map(([dx, y]) => [540 + sign * dx, y]), color);
      ribbon(55, 188, '#c53721');
      ribbon(83, 142, '#ff6839');
      for (let i = 0; i < 3; i++) {
        const y = 404 + i * 30;
        const x = dx => 540 + sign * dx;
        polygon([[x(260), y], [x(401 - i * 40), y], [x(382 - i * 40), y + 12], [x(260), y + 12]], gold);
      }
    }
    function shield(r, paint) {
      polygon([[0,-1], [1,-.56], [1,.51], [0,1.08], [-1,.51], [-1,-.56]]
        .map(([x,y]) => [540 + x * r, 440 + y * r]), paint);
    }
    shield(213, gold);
    shield(201, '#331b0e');
    shield(191, gold);
    shield(187, gradient(ctx.createLinearGradient(540, 244, 540, 650), ['#563114', '#1d110a', '#40230f']));
    for (const offset of [-54, 0, 54]) {
      const r = offset ? 15 : 23;
      polygon(Array.from({ length: 10 }, (_, i) => {
        const angle = Math.PI * i / 5;
        const radius = i % 2 ? r * .46 : r;
        return [540 + offset + radius * Math.sin(angle), 334 + (offset ? 11 : 0) - radius * Math.cos(angle)];
      }), gold);
    }
    caption(sessions.value, 540, 453, 156, 335, gold, 900);
    box(490, 562, 100, 8, 4, gold);
    caption(sessions.label, 540, 726, 54, 968, ink);
    if (!single) [current, longest].forEach((row, i) => {
      const x = 288 + i * 504;
      box(x - 232, 806, 464, 218, 32, i ? '#251e12' : '#281a12', i ? '#6d5123' : '#753b20');
      caption(row.value, x, 885, 96, 404, row.color, 900);
      caption(row.label, x, 971, 36, 416, ink);
    });
    return canvas.toDataURL('image/png');
  }
  if (card.kind === 'milestone' || card.kind === 'repRecord') {
    const center = canvas.width / 2;
    const contentLeft = 84;
    const contentWidth = canvas.width - contentLeft * 2;
    commands.push(() => {
      const glow = ctx.createRadialGradient(center, 36, 0, center, 36, 620);
      glow.addColorStop(0, '#43271a');
      glow.addColorStop(1, '#141110');
      box(24, 24, canvas.width - 48, canvas.height - 48, 40, glow, '#98603c');
      box(center - 65, 66, 130, 130, 38, '#322218', '#bd7645');
      // A rising arrow and confetti drawn at export resolution on every platform.
      ctx.beginPath();
      ctx.moveTo(center - 29, 151);
      ctx.lineTo(center + 25, 107);
      ctx.moveTo(center - 1, 107);
      ctx.lineTo(center + 25, 107);
      ctx.lineTo(center + 25, 133);
      ctx.lineCap = ctx.lineJoin = 'round';
      ctx.lineWidth = 9;
      ctx.strokeStyle = '#ffae70';
      ctx.stroke();
      ctx.lineCap = 'butt';
      ctx.lineJoin = 'miter';
      const confetti = [
        [-124, 105, 6, '#ffd166'], [-98, 161, 5, green], [-156, 153, 4, orange],
        [124, 103, 5, green], [101, 161, 6, '#ffd166'], [156, 151, 4, orange],
      ];
      confetti.forEach(([offset, top, radius, color]) => {
        ctx.beginPath();
        ctx.arc(center + offset, top, radius, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();
      });
    });

    let top = 222;
    top += text(card.title, center, top, 64, ink, contentWidth);
    if (card.context?.length) {
      top += 10 + text(card.context.join(' · '), center, top + 10, 36, '#dbc0aa', contentWidth);
    }
    top += 36;

    card.rows.forEach(row => {
      const labelWidth = 360, valueWidth = 410;
      const labelHeight = wrap(row.label, 43, labelWidth).length * 43 * 1.25;
      const valueHeight = wrap(row.value, 56, valueWidth).length * 56 * 1.25;
      const gainHeight = row.gain ? wrap(row.gain, 40, valueWidth).length * 40 * 1.25 : 0;
      const metricsHeight = valueHeight + gainHeight;
      const rowHeight = Math.max(labelHeight, metricsHeight) + 36;
      const rowTop = top;
      commands.push(() => {
        box(contentLeft, rowTop, contentWidth, rowHeight, 24, '#211a16', '#574134');
        box(contentLeft + 20, rowTop + (rowHeight - 44) / 2, 5, 44, 2.5, row.color);
      });
      text(row.label, contentLeft + 46, rowTop + (rowHeight - labelHeight) / 2, 43, ink, labelWidth, 'left');
      const valueX = contentLeft + contentWidth - 28;
      const valueTop = rowTop + (rowHeight - metricsHeight) / 2;
      text(row.value, valueX, valueTop, 56, ink, valueWidth, 'right');
      if (row.gain) text(row.gain, valueX, valueTop + valueHeight, 40, green, valueWidth, 'right');
      top += rowHeight + 14;
    });

    const brand = 'Kelani';
    ctx.font = '700 38px sans-serif';
    const brandWidth = ctx.measureText(brand).width;
    const brandLeft = center - (58 + 14 + brandWidth) / 2;
    const brandTop = top + 12;
    commands.push(() => ctx.drawImage(logo, brandLeft, brandTop, 58, 58));
    text(brand, brandLeft + 72, brandTop + 9, 38, '#dbc0aa', contentWidth, 'left');
    canvas.height = Math.ceil(brandTop + 110);
    ctx.fillStyle = '#0b0908';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    commands.forEach(draw => draw());
    return canvas.toDataURL('image/png');
  }

  let y = 232;
  if (card.dashboardSummary) {
    commands.push(() => {
      const glow = ctx.createRadialGradient(540, 80, 0, 540, 80, 910);
      glow.addColorStop(0, '#502815');
      glow.addColorStop(1, '#0d0c0b');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      box(52, 40, 100, 100, 24, '#23201c', '#57432f');
      ctx.drawImage(logo, 58, 46, 88, 88);
    });
    text('Kelani', 176, 61, 46, ink, 180, 'left');
    y = 166 + text(card.dashboardSummary.heading, 1028, 61, 46, '#ffb369', 650, 'right');
  } else {
    commands.push(() => ctx.drawImage(logo, 484, 32, 112, 112));
    text('Kelani', 540, 160, 44, ink, width);
  }
  if (card.context?.length) y += text(card.context.join(' · '), 540, y, 34, '#ffd166') + 22;
  rule(y); y += 34;
  if (!card.dashboardSummary) {
    y += text(card.title, 540, y, 58, orange, width, 'center') + 12;
    if (card.subtitle) y += text(card.subtitle, 540, y, 34, muted, width, 'center') + 12;
    y += 16;
  }

  if (card.dashboardSummary) {
    const { columns, tiles } = card.dashboardSummary;
    const gap = 24, padding = 24, tileWidth = (width - gap) / 2;
    const innerWidth = tileWidth - padding * 2;
    const valueWidth = innerWidth - 116, gainWidth = 150, recordLabelWidth = innerWidth - gainWidth - 12;
    const lineHeight = (value, size, available) => wrap(value, size, available).length * size * 1.25;
    const recordHeight = record => record
      ? Math.max(lineHeight(record.label, 30, recordLabelWidth), lineHeight(record.gain, 30, gainWidth))
      : 0;
    for (let index = 0; index < tiles.length; index += 2) {
      const pair = tiles.slice(index, index + 2);
      const top = y;
      const headerHeight = Math.max(...pair.map(tile => lineHeight(tile.label, 55, innerWidth))) + 20;
      const valueHeights = columns.map((_, row) => Math.max(64,
        ...pair.map(tile => lineHeight(tile.values[row], 50, valueWidth))));
      const recordHeights = columns.map((_, row) => Math.max(...pair.map(tile => recordHeight(tile.records[row]))));
      const tileHeight = padding * 2 + headerHeight
        + valueHeights.reduce((sum, valueHeight, row) => sum + valueHeight + recordHeights[row], 0) + 16;
      pair.forEach((tile, column) => {
        const x = left + column * (tileWidth + gap);
        commands.push(() => box(x, top, tileWidth, tileHeight, 30, index === 2 && column === 1 ? '#302212' : '#211a16', tile.color + '80'));
        text(tile.label, x + padding, top + padding, 55, tile.color, innerWidth, 'left');
        let rowTop = top + padding + headerHeight;
        columns.forEach((label, row) => {
          const right = x + tileWidth - padding;
          text(label, x + padding, rowTop + 9, 36, muted, 104, 'left');
          text(tile.values[row], right, rowTop, 50, tile.color, valueWidth, 'right');
          const record = tile.records[row];
          if (record) {
            const recordTop = rowTop + valueHeights[row];
            text(record.label, x + padding, recordTop, 30, green, recordLabelWidth, 'left');
            text(record.gain, right, recordTop, 30, green, gainWidth, 'right');
          }
          rowTop += valueHeights[row] + recordHeights[row] + 16;
        });
      });
      y += tileHeight + gap;
    }
    y -= gap;
  } else if (card.cycleSummary) {
    const review = card.cycleSummary;
    for (let i = 0; i < review.stats.length; i += 2) {
      const pair = review.stats.slice(i, i + 2);
      const cell = width / pair.length;
      const valueHeight = Math.max(...pair.map((stat, index) =>
        text(stat.value, left + cell * (index + 0.5), y, 48, orange, cell - 16)));
      y += valueHeight + 4;
      y += Math.max(...pair.map((stat, index) =>
        text(stat.label, left + cell * (index + 0.5), y, 32, muted, cell - 16))) + 18;
    }
    rule(y); y += 24;
    y += text(review.title, 540, y, 38, orange) + 8;
    y += text(review.comparison, 540, y, 32, muted) + 20;
    const col = [210, 540, 870];
    review.columns.forEach((label, index) => text(label, col[index + 1], y, 36, muted, 300, 'center'));
    y += 58;
    review.lifts.forEach(lift => {
      const nameHeight = wrap(lift.label, 42, 230).length * 52.5;
      const valuesHeight = Math.max(...lift.values.map(value => wrap(value, 44, 300).length)) * 55;
      const gainHeight = Math.max(...lift.gains.map(value => wrap(value, 34, 300).length)) * 42.5;
      const rowHeight = Math.max(nameHeight, valuesHeight + gainHeight + 8) + 28;
      panel(left, y, width);
      text(lift.label, col[0], y + 16, 42, lift.color, 230);
      lift.values.forEach((value, index) => {
        text(value, col[index + 1], y + 14, 44, ink, 300, 'center');
        text(lift.gains[index], col[index + 1], y + 22 + valuesHeight, 34, lift.gainColors[index], 300, 'center');
      });
      y += rowHeight + 8;
    });
    if (review.meet) {
      y += 12;
      y += text(`${review.meet.label}: ${review.meet.value}`, 540, y, 34, orange) + 12;
    }
    y += 20;
    rule(y); y += 26;
    y += text(review.progressTitle, 540, y, 38, orange) + 18;
    review.columns.forEach((label, index) => text(label, col[index + 1], y, 34, muted, 300));
    y += 50;
    for (const lift of review.lifts) {
      const heights = [text(lift.label, col[0], y, 34, lift.color, 230),
        text(lift.sinceStart, col[1], y, 34, lift.sinceStartColor, 300),
        text(lift.estimateGain, col[2], y, 34, lift.estimateGain.startsWith('+') ? '#2ecc71' : muted, 300)];
      y += Math.max(...heights) + 10;
    }
    if (review.total) y += text(review.total, 540, y, 38) + 16;
    if (review.points.length) {
      const chartTop = y + 12;
      const values = review.points.map(point => point.value);
      const min = Math.min(...values);
      const range = Math.max(Math.max(...values) - min, 10);
      const points = review.points.map((point, index) => ({ ...point,
        x: review.points.length === 1 ? 540 : 180 + index * 720 / (review.points.length - 1),
        y: chartTop + 160 - (point.value - min) / range * 100,
      }));
      [60, 110, 160].forEach(offset => rect(120, chartTop + offset, 840, 1, '#493321'));
      commands.push(() => {
        ctx.strokeStyle = orange; ctx.lineWidth = 5; ctx.beginPath();
        points.forEach((point, index) => index ? ctx.lineTo(point.x, point.y) : ctx.moveTo(point.x, point.y));
        ctx.stroke();
        points.forEach(point => { ctx.fillStyle = orange; ctx.beginPath(); ctx.arc(point.x, point.y, 7, 0, Math.PI * 2); ctx.fill(); });
      });
      points.forEach((point, index) => {
        text(point.label, point.x, chartTop + 186, 32, muted, 140, 'center');
        if (index === 0 || index === points.length - 1) text(point.weight, point.x, point.y - 42, 30, ink, 240, 'center');
      });
      y = chartTop + 238;
      y += text(review.chartLabel, 540, y, 30, muted) + 12;
    }
  } else if (card.rows.length) {
    // Use the completion screens' centered results, with no decorative boxes.
    const meetTotal = card.kind === 'meet' && card.rows.length === 4 ? card.rows.at(-1) : null;
    if (meetTotal) {
      y += text(meetTotal.label, 540, y, 38, muted, width, 'center') + 10;
      y += text(meetTotal.value, 540, y, 100, orange, width, 'center') + 36;
    }
    const rows = card.rows.filter(row => row !== meetTotal);
    if (card.kind === 'meet') {
      const columnWidth = width / rows.length;
      const labelHeight = Math.max(...rows.map(row => wrap(row.label, 42, columnWidth - 24).length)) * 52.5;
      const valueHeight = Math.max(...rows.map(row => wrap(row.value, 54, columnWidth - 24).length)) * 67.5;
      rows.forEach((row, index) => {
        const x = left + columnWidth * (index + 0.5);
        text(row.label, x, y, 42, row.color, columnWidth - 24, 'center');
        text(row.value, x, y + labelHeight + 12, 54, ink, columnWidth - 24, 'center');
      });
      y += labelHeight + valueHeight + 40;
    } else {
      rows.forEach((row, index) => {
        if (index) { rule(y); y += 32; }
        y += text(row.label, 540, y, 48, row.color, width - 40, 'center') + 14;
        const value = card.kind === 'workout' ? row.value.split(' · ').join('\n') : row.value;
        y += text(value, 540, y, 54, ink, width - 40, 'center') + 38;
      });
    }

  } else if (card.restSummary) {
    // Same confirmation and recovery message as the actual rest-day screen.
    const message = card.restSummary?.message || card.subtitle || card.title;
    const messageHeight = wrap(message, 38, width - 96).length * 47.5;
    const height = Math.max(380, messageHeight + 220);
    const iconY = y + 96;
    commands.push(() => {
      ctx.strokeStyle = orange; ctx.lineWidth = 6; ctx.beginPath();
      ctx.arc(540, iconY, 42, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(520, iconY); ctx.lineTo(535, iconY + 14);
      ctx.lineTo(563, iconY - 16); ctx.stroke();
    });
    text(message, 540, y + 188, 38, ink, width - 96, 'center');
    y += height;
  }
  canvas.height = Math.max(720, Math.ceil(y + 56));
  ctx.fillStyle = '#000000'; ctx.fillRect(0, 0, 1080, canvas.height);
  commands.forEach(draw => draw());
  return canvas.toDataURL('image/png');
}
