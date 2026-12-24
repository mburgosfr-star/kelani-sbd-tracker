import React, { useState } from 'react';
import { variantsByLift, variantRecord, variantLoad } from './variantLoads';
import { displayWeightToKg, kgToDisplayWeight, formatWeightFromKg, roundTrainingWeight } from './workoutUnits';

export default function VariantPicker({ workout, index, history, unit, step, maximum, t, apply }) {
  const block = workout.lifts[index];
  const original = block.originalBlock || block;
  const [chosen, choose] = useState(null);
  const [values, edit] = useState([]);
  const weights = values.map(value => {
    const kg = displayWeightToKg(value.replace(',', '.'), unit);
    return kg > 0 ? roundTrainingWeight(kg, 'nearest', step) : 0;
  });
  const valid = weights.length === original.sets.length && weights.every(w => w > 0 && w <= maximum);
  return <div className="variant-picker">
    <p>{t.variantHint}</p>
    {variantsByLift[block.lift].map(id => {
      const record = variantRecord(history, block.lift, id);
      const saved = workout.variantDrafts?.[id];
      return <button data-kelani-button-size="contextual" key={id} type="button" aria-pressed={(chosen || block.exerciseId) === id}
        disabled={id === block.exerciseId} onClick={() => {
          choose(id);
          edit(original.sets.map((set, i) => {
            const kg = saved?.sets[i]?.weight ?? variantLoad(record, set, step, maximum === Infinity ? null : maximum);
            return kg ? String(Number(kgToDisplayWeight(kg, unit).toFixed(2))) : '';
          }));
        }}>
        {t[id]}
        <small>{record ? t.variantLast + (record.last.date ? ' (' + record.last.date + ')' : '') + ' ' + record.last.reps + ' × ' + formatWeightFromKg(record.last.weight, unit) +
          ' · e1RM ' + formatWeightFromKg(record.bestEstimate, unit) : t.variantEmpty}</small>
      </button>;
    })}
    {chosen && <>
      {original.sets.map((set, i) => <label key={i}>
        <span>#{i + 1} · {set.reps} {t.reps}</span>
        <input inputMode="decimal" value={values[i]} onChange={event => {
          const value = event.target.value;
          if (/^\d*([.,]\d*)?$/.test(value)) edit(values.map((old, j) => i === j ? value : old));
        }} /> {unit}
      </label>)}
      {Number.isFinite(maximum) && <small>{t.variantMax} {formatWeightFromKg(maximum, unit)}</small>}
      <button data-kelani-button-size="contextual" type="button" className="variant-apply" disabled={!valid} onClick={() => apply(chosen, weights)}>
        {t.variantApply}
        {valid && <small>{weights.map(w => formatWeightFromKg(w, unit)).join(' · ')}</small>}
      </button>
    </>}
    {block.originalBlock && <button data-kelani-button-size="contextual" type="button" onClick={() => apply(null)}>{t.variantRestore}</button>}
  </div>;
}
