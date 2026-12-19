import React, { useState } from 'react';
import { ExerciseOrder, moveExercise } from './ExerciseOrder';
import { combinationKey, getWorkoutAccessories, getWorkoutPreparation, liftCombinations } from './workoutSetup';

const dose = item => item.durationSeconds ? item.sets + '×' + item.durationSeconds + ' s' : item.sets + '×' + item.reps;

export default function CombinedExercises({ draft, lifts, onChange, onBack, t }) {
  const [id, setId] = useState(() => lifts.length > 1 ? combinationKey(lifts) : combinationKey(liftCombinations[0]));
  const combinations = liftCombinations.map(pair => combinationKey(lifts) === combinationKey(pair) ? lifts : pair);
  const pair = combinations.find(candidate => combinationKey(candidate) === id);
  const plan = draft.combinations?.[id] || {};
  const accessories = getWorkoutAccessories(draft, pair);
  const preparation = getWorkoutPreparation(draft, pair).filter(item => sources('preparation', item).length > 1);

  function sources(section, item) {
    return pair.flatMap(lift => {
      const entry = draft[section].byLift[lift].find(value => value.key === item.key);
      return entry ? [{ lift, target: dose(entry) }] : [];
    });
  }

  function update(patch) {
    onChange({ ...draft, combinations: { ...draft.combinations, [id]: { ...plan, ...patch } } });
  }

  function list(section, items) {
    if (!items.length) return null;
    return <section>
      <h3>{t[section]}</h3>
      {section === 'accessories' && items.length > 1 && <small>{t.dragExercise}</small>}
      <div className="combined-rows">
        {items.map((item, index) => {
          const options = sources(section, item);
          const different = new Set(options.map(option => option.target)).size > 1;
          const name = t[item.labelKey];
          return <div key={item.key} className="exercise-option">
            <strong>{name}{item.perSide && ' · ' + t.perSide}</strong>
            <small>{options.map(option => option.lift).join(' + ')} · {dose(item)}</small>
            {different && <label>{t.combinedTarget}
              <select className="exercise-group" aria-label={t[section] + ' · ' + name}
                value={plan[section]?.[item.key] || ''}
                onChange={event => update({ [section]: { ...plan[section], [item.key]: event.target.value } })}>
                <option value="">{t.firstScheduledLift}</option>
                {options.map(({ lift, target }) => <option key={lift} value={lift}>{lift} · {target}</option>)}
              </select>
            </label>}
            {section === 'accessories' && items.length > 1 &&
              <ExerciseOrder name={name} index={index} count={items.length} t={t}
                onMove={to => update({ order: moveExercise(items.map(entry => entry.key), index, to) })} />}
          </div>;
        })}
      </div>
    </section>;
  }

  return <div className="exercise-library" role="dialog" aria-modal="true" aria-label={t.combinedExercises}>
    <header className="library-controls">
      <div className="library-title">
        <button type="button" className="library-back" data-kelani-button-size="contextual"
          onClick={onBack}><span aria-hidden="true">‹</span>{t.back}</button>
        <h2>{t.combinedExercises}</h2>
      </div>
      <select className="exercise-group" aria-label={t.liftCombination} value={id} onChange={event => setId(event.target.value)}>
        {combinations.map(group => <option key={combinationKey(group)} value={combinationKey(group)}>{group.join(' + ')}</option>)}
      </select>
    </header>
    <div key={id} className="library-list combined-list">
      <p>{t.combinedHelp}</p>
      {list('preparation', preparation)}
      {list('accessories', accessories)}
      {!preparation.length && !accessories.length && <p>{t.noCombinedExercises}</p>}
    </div>
  </div>;
}
