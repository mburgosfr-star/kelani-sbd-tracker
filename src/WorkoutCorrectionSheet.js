import { addLocalDays, localDateKey, parseWorkoutDateKey, workoutScheduleLocale } from './workoutScheduleDates';
import React, { useId, useRef, useState } from 'react';
import { AppSheet } from './HelpSheet';
import { correctedBlocks, correctRestDay, correctWorkout, successfulWork } from './workoutCorrection';
import { displayWeightToKg, kgToDisplayWeight } from './workoutUnits';
import { trainingMilestones } from './trainingMilestones';
import { sameValue, workoutSyncKey } from './profileSyncRecords';

export function liftNoteId(block, benchPressVariant) {
  if (block.plannedLift) return 'lift:' + block.plannedLift + ':standard';
  const variant = { Squat: block.squatVariant, Bench: block.benchPressVariant || benchPressVariant,
    Deadlift: block.deadliftVariant }[block.lift] || 'standard';
  return 'lift:' + block.lift + ':' + variant;
}

function useCorrectionDate(row) {
  const [recorded] = useState(() => parseWorkoutDateKey(row.completedAt || row.workoutSnapshot.completedAt || row.timestamp || row.date || row.completedDate));
  const today = localDateKey();
  const yesterday = addLocalDays(today, -1);
  const [choice, choose] = useState(recorded === today || recorded === yesterday ? recorded : recorded ? 'other' : null);
  const [custom, setCustom] = useState(recorded || '');
  const dateKey = choice === 'other' ? custom : choice;
  return { recorded, today, yesterday, choice, choose, custom, setCustom, dateKey };
}

function CorrectionDate({ t, language, busy, date }) {
  const { recorded, today, yesterday, choice, choose, custom, setCustom } = date;
  return <>
    {recorded && <p>{t.restRecordedDate} · <strong>{new Date(recorded + 'T12:00:00')
      .toLocaleDateString(workoutScheduleLocale(language), { dateStyle: 'medium' })}</strong></p>}
    <div className="kelani-button-grid rest-date-options">
      {[[today, t.today], [yesterday, t.restYesterday], ['other', t.restOtherDate]].map(([key, text]) =>
        <button key={key} type="button" disabled={busy} aria-pressed={choice === key}
          onClick={() => choose(key)}>{text[0].toUpperCase() + text.slice(1)}</button>)}
    </div>
    {choice === 'other' && <input type="date" aria-label={t.restOtherDate} required
      max={today} value={custom} disabled={busy} onChange={event => setCustom(event.target.value)} />}
  </>;
}

function StreakPreview({ history, slot, date: { recorded, dateKey, today }, t }) {
  const change = React.useMemo(() => {
    if (!dateKey || dateKey === recorded || dateKey > today || parseWorkoutDateKey(dateKey) !== dateKey) return null;
    const now = new Date(today + 'T12:00:00');
    const before = trainingMilestones(history, now);
    const after = trainingMilestones(history.map(item =>
      workoutSyncKey(item) === slot ? { ...item, date: dateKey } : item), now);
    const fields = ['current', 'longest'].filter(key => before[key] !== after[key]);
    return fields.length ? { fields, before, after } : null;
  }, [history, slot, recorded, dateKey, today]);

  return <div role="status" aria-atomic="true">
    {change && <div className="correction-streak">
      <strong>{t.streakAfterSave}</strong>
      {change.fields.map(key => <div key={key}>
        <span>{key === 'current' ? t.trainingWeeks : t.longestWeeks}</span>
        <b>{change.before[key]} → {change.after[key]}</b>
      </div>)}
    </div>}
  </div>;
}

function CorrectionForm({ t, language, row, history, unit, benchPressVariant, label, onSave, setOpen, prs, oneRMs }) {
  const [original] = useState(row.workoutSnapshot);
  const date = useCorrectionDate(row);
  const [notes, setNotes] = useState(original.exerciseNotes || {});
  const [values, setValues] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const live = useRef(null);
  const blocks = correctedBlocks(original);
  function note(id, title) {
    return <label key={id}>{title}
      <textarea rows={2} maxLength={500} value={notes[id] || ''} onChange={event => {
        const next = { ...notes, [id]: event.target.value };
        if (!next[id]) delete next[id];
        setNotes(next);
      }} />
    </label>;
  }
  const displayedWeight = kg => Number(kgToDisplayWeight(kg, unit).toFixed(2));
  function field(key, value, name, decimal) {
    return <input aria-label={name} inputMode={decimal ? 'decimal' : 'numeric'}
      required pattern={decimal ? '[0-9]+([.,][0-9]+)?' : '[0-9]+'}
      value={values[key] ?? value} onChange={event => {
        setError('');
        setValues({ ...values, [key]: event.target.value });
      }} />;
  }
  const updated = blocks.map((block, i) => ({ ...block, sets: block.sets.map((set, j) => {
    const prefix = i + '-' + j;
    const weight = values[prefix + 'w']?.replace(',', '.');
    const reps = values[prefix + 'r'];
    return { ...set, weight: weight == null || Number(weight) === displayedWeight(set.weight)
      ? set.weight : displayWeightToKg(weight, unit),
      reps: reps == null ? set.reps : Number(reps) };
  }) }));
  const changed = date.dateKey !== date.recorded || !sameValue(notes, original.exerciseNotes || {}) ||
    updated.some((block, i) => block.sets.some((set, j) => {
      const before = blocks[i].sets[j];
      return successfulWork(before) && (set.weight !== before.weight || set.reps !== before.reps);
    }));
  const disabled = busy || !changed || (date.choice === 'other' && (!date.dateKey || date.dateKey > date.today));

  async function submit(event) {
    event.preventDefault();
    if (disabled) return;
    if (updated.some((b,i) => b.sets.some((s,j) => successfulWork(blocks[i].sets[j]) &&
      (!(s.weight > 0) || !Number.isSafeInteger(s.reps) || s.reps <= 0)))) {
      setError(t.correctionInvalid);
      return;
    }
    setBusy(true);
    try {
      const result = await correctWorkout({ history, key: workoutSyncKey(row), original, blocks: updated, notes, prs, oneRMs,
        dateKey: date.dateKey === date.recorded ? undefined : date.dateKey });
      if (!live.current || !live.current.closest('dialog')?.open) return;
      if (!onSave(result)) throw new Error('Profile changed');
      setOpen(false);
    } catch (reason) {
      console.error('Workout correction failed', reason);
      setError(t.correctionError);
      setBusy(false);
    }
  }
  return <form className="workout-correction" ref={live} onSubmit={submit}>
    <CorrectionDate {...{ t, language, busy, date }} />
    <StreakPreview history={history} slot={workoutSyncKey(row)} date={date} t={t} />
    <p>{t.correctionHint}</p>
    {blocks.map((block, i) => <fieldset disabled={busy} key={i}>
      <legend>{label(block)}</legend>
      {block.sets.some(successfulWork) && <div><span>#</span><span>{t.weight} ({unit})</span><span>{t.reps}</span></div>}
      {block.sets.map((set,j) => {
        if (!successfulWork(set)) return null;
        const prefix = i + '-' + j;
        const name = label(block) + ' ' + (j + 1) + ' ';
        return <div key={j}><span>{j + 1}</span>
          {field(prefix+'w', displayedWeight(set.weight), name+t.weight, true)}
          {field(prefix+'r', set.reps, name+t.reps, false)}
        </div>;
      })}
      {note(liftNoteId(block, benchPressVariant), t.exerciseNote)}
    </fieldset>)}
    {original.accessories?.map(group => note('accessory:' + (group.key || group.nameKey || group.name),
      (t[group.nameKey] || group.name) + ' · ' + t.exerciseNote))}
    {(original.cooldownItems?.length || notes.cooldown) ? note('cooldown', t.cooldownTitle + ' · ' + t.exerciseNote) : null}
    {error && <p role="alert">{error}</p>}
    <footer className="kelani-button-grid">
      <button type="submit" disabled={disabled}>{t.save}</button>
    </footer>
  </form>;
}

function RestDateForm({ t, language, row, history, prs, oneRMs, onSave, setOpen }) {
  const [original] = useState(row.workoutSnapshot);
  const date = useCorrectionDate(row);
  const { dateKey, recorded, today } = date;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const live = useRef(null);
  const disabled = busy || !dateKey || dateKey === recorded || dateKey > today;

  async function submit(event) {
    event.preventDefault();
    if (disabled) return;
    setBusy(true);
    try {
      const result = await correctRestDay({ history, key: workoutSyncKey(row), original, dateKey, prs, oneRMs });
      if (!live.current?.closest('dialog')?.open) return;
      if (!onSave(result)) throw new Error('Profile changed');
      setOpen(false);
    } catch (reason) {
      console.error('Rest day correction failed', reason);
      setError(true);
      setBusy(false);
    }
  }

  return <form className="workout-correction" ref={live} onSubmit={submit}>
    <CorrectionDate {...{ t, language, busy, date }} />
    {error && <p role="alert">{t.correctionError}</p>}
    <footer className="kelani-button-grid"><button type="submit" disabled={disabled}>{t.save}</button></footer>
  </form>;
}

export default function WorkoutCorrectionSheet(props) {
  const { t, history, slot } = props;
  const [open, setOpen] = useState(false);
  const trigger = useRef(null);
  const panelId = useId();
  const row = history.find(item => workoutSyncKey(item) === slot);
  if (!row?.workoutSnapshot?.completed || row.workoutSnapshot.type !== (props.rest ? 'rest' : 'training')) return null;
  const title = props.rest ? t.correctRestDay : t.correctWorkout;
  const Form = props.rest ? RestDateForm : CorrectionForm;
  return <>
    <button className="workout-correct-action" ref={trigger} type="button" aria-haspopup="dialog"
      aria-expanded={open} onClick={() => setOpen(true)}>
      <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
        <path d="M4 16 17 3l4 4L8 20l-5 1zM14 6l4 4" />
      </svg>
      <span>{title}</span>
    </button>
    {open && <AppSheet {...{ t, panelId, trigger, setOpen }} closeLabel={t.cancel} title={title}>
      <Form {...props} row={row} setOpen={setOpen} />
    </AppSheet>}
  </>;
}
