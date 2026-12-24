import React, { useId, useRef, useState } from 'react';
import { AppSheet } from './HelpSheet';
import { correctedBlocks, correctWorkout, successfulWork } from './workoutCorrection';
import { displayWeightToKg, kgToDisplayWeight } from './workoutUnits';
import { workoutSyncKey } from './profileSyncRecords';

export function liftNoteId(block, benchPressVariant) {
  if (block.plannedLift) return 'lift:' + block.plannedLift + ':standard';
  const variant = { Squat: block.squatVariant, Bench: block.benchPressVariant || benchPressVariant,
    Deadlift: block.deadliftVariant }[block.lift] || 'standard';
  return 'lift:' + block.lift + ':' + variant;
}

function CorrectionForm({ t, row, history, unit, benchPressVariant, label, onSave, setOpen, prs, oneRMs }) {
  const [original] = useState(row.workoutSnapshot);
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
  function field(key, value, name, decimal) {
    return <input aria-label={name} inputMode={decimal ? 'decimal' : 'numeric'}
      required pattern={decimal ? '[0-9]+([.,][0-9]+)?' : '[0-9]+'}
      value={values[key] ?? value} onChange={event => {
        setError('');
        setValues({ ...values, [key]: event.target.value });
      }} />;
  }
  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const updated = blocks.map((block, i) => ({ ...block, sets: block.sets.map((set, j) => {
      const prefix = i + '-' + j;
      const weight = values[prefix + 'w'];
      const reps = values[prefix + 'r'];
      return { ...set, weight: weight == null ? set.weight : displayWeightToKg(weight.replace(',', '.'), unit),
        reps: reps == null ? set.reps : Number(reps) };
    }) }));
    if (updated.some((b,i) => b.sets.some((s,j) => successfulWork(blocks[i].sets[j]) &&
      (!(s.weight > 0) || !Number.isSafeInteger(s.reps) || s.reps <= 0)))) {
      setError(t.correctionInvalid);
      return;
    }
    setBusy(true);
    try {
      const result = await correctWorkout({ history, key: workoutSyncKey(row), original, blocks: updated, notes, prs, oneRMs });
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
    <p>{t.correctionHint}</p>
    {blocks.map((block, i) => <fieldset disabled={busy} key={i}>
      <legend>{label(block)}</legend>
      {block.sets.some(successfulWork) && <div><span>#</span><span>{t.weight} ({unit})</span><span>{t.reps}</span></div>}
      {block.sets.map((set,j) => {
        if (!successfulWork(set)) return null;
        const prefix = i + '-' + j;
        const name = label(block) + ' ' + (j + 1) + ' ';
        return <div key={j}><span>{j + 1}</span>
          {field(prefix+'w', Number(kgToDisplayWeight(set.weight, unit).toFixed(2)), name+t.weight, true)}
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
      <button type="submit" disabled={busy}>{t.save}</button>
    </footer>
  </form>;
}

export default function WorkoutCorrectionSheet(props) {
  const { t, history, slot } = props;
  const [open, setOpen] = useState(false);
  const trigger = useRef(null);
  const panelId = useId();
  const row = history.find(item => workoutSyncKey(item) === slot);
  if (!row?.workoutSnapshot?.completed || row.workoutSnapshot.type !== 'training') return null;
  return <>
    <button className="workout-correct-action" ref={trigger} type="button" aria-haspopup="dialog"
      aria-expanded={open} onClick={() => setOpen(true)}>
      <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
        <path d="M4 16 17 3l4 4L8 20l-5 1zM14 6l4 4" />
      </svg>
      <span>{t.correctWorkout}</span>
    </button>
    {open && <AppSheet {...{ t, panelId, trigger, setOpen }} closeLabel={t.cancel} title={t.correctWorkout}>
      <CorrectionForm {...props} row={row} setOpen={setOpen} />
    </AppSheet>}
  </>;
}
