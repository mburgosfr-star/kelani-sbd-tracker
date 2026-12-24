import React, { useState } from 'react';
import { addLocalDays, parseWorkoutDateKey } from './workoutScheduleDates';
import './ProgramCalendar.css';

export function programDay(entry, done) {
  const w = entry.workout;
  const actual = done && (parseWorkoutDateKey(w.completedAt) || parseWorkoutDateKey(w.completedDate) || parseWorkoutDateKey(w.date));
  return actual || parseWorkoutDateKey(entry.dateKey);
}

const localDate = key => new Date(key + 'T12:00:00');
const size = { 'data-kelani-button-size': 'contextual' };
const marks = { finished: '✓', recovery: '–', planned: '●' };

function Month({ days, today, t, language, choose, renderTitle, selection }) {
  const [month, setMonth] = useState((selection || today).slice(0, 7));
  const [multiple, setMultiple] = useState(selection);
  const first = month + '-01';
  const date = localDate(first);
  const offset = (date.getDay() + 6) % 7;
  const count = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  const months = [...days.keys(), today].map(key => key.slice(0, 7)).sort();
  const format = (key, options) => localDate(key).toLocaleDateString(language, options);
  const change = value => { setMonth(value); setMultiple(null); };
  const labels = { finished: t.calendarFinished, recovery: t.calendarRest, planned: t.calendarPlanned };
  const mark = kind => <span key={kind} className={kind} aria-hidden="true">{marks[kind]}</span>;
  return <div className="program-month">
    <div className="month-nav">
      <button {...size} aria-label={t.calendarEarlier} disabled={month <= months[0]}
        onClick={() => change(addLocalDays(first, -1).slice(0, 7))}>‹</button>
      <strong aria-live="polite">{format(first, { month: 'long', year: 'numeric' })}</strong>
      <button {...size} aria-label={t.calendarLater} disabled={month >= months.at(-1)}
        onClick={() => change(addLocalDays(first, count).slice(0, 7))}>›</button>
    </div>
    <div className="month-grid">
      {Array.from({ length: 7 }, (_, i) => <small key={i}>{format(addLocalDays(first, i - offset), { weekday: 'short' })}</small>)}
      {Array.from({ length: count }, (_, i) => {
        const key = addLocalDays(first, i);
        const items = days.get(key) || [];
        const kinds = [...new Set(items.map(item => item.kind))];
        return <button {...size} key={key} style={i ? undefined : { gridColumnStart: offset + 1 }}
          aria-current={key === today ? 'date' : undefined}
          aria-label={[format(key, { dateStyle: 'full' }), ...kinds.map(k => labels[k])].join(', ')}
          disabled={!items.length} aria-expanded={items.length > 1 ? multiple === key : undefined}
          onClick={() => items.length === 1 ? choose(items[0].entry) : setMultiple(key)}>
          {i + 1}<div>{kinds.map(mark)}</div>
        </button>;
      })}
    </div>
    <div className="month-key">{Object.keys(labels).map(k => <span key={k}>{mark(k)} {labels[k]}</span>)}</div>
    {multiple && <div className="month-choices">
      {days.get(multiple)?.map(({ entry, kind, code }) => <button {...size} key={code} onClick={() => choose(entry)}>
        {mark(kind)} {code} · {renderTitle(entry.workout)}
      </button>)}
    </div>}
    {month !== today.slice(0, 7) && <button {...size} className="month-today" onClick={() => change(today.slice(0, 7))}>{t.today}</button>}
  </div>;
}

export default function ProgramCalendar({ entries, today, t, language, choose, renderTitle, Panel }) {
  const [selection, setSelection] = useState(null);
  const open = selection !== null;
  const trigger = React.useRef(null);
  const close = () => { setSelection(null); trigger.current?.focus(); };
  const days = new Map();
  for (const { entry, done, code, dateKey } of entries()) {
    const key = programDay(entry, done) || parseWorkoutDateKey(dateKey);
    if (!key) continue;
    if (!days.has(key)) days.set(key, []);
    const kind = entry.workout.type === 'rest' ? 'recovery' : done ? 'finished' : 'planned';
    days.get(key).push({ entry, kind, code });
  }
  const labels = { finished: t.calendarFinished, recovery: t.calendarRest, planned: t.calendarPlanned };
  const month = localDate(today).toLocaleDateString(language, { month: 'short' }).replace(/\.$/, '');
  return <>
    <div className="program-week" inert={open} aria-hidden={open} role="group" aria-label={t.programCalendar}>
      <button {...size} className="week-month" aria-haspopup="dialog"
        aria-label={t.programCalendar} onClick={event => { trigger.current = event.currentTarget; setSelection(''); }}>
        <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18M8 15h2m4 0h2"/>
        </svg>
        <span>{month}</span>
      </button>
      {Array.from({ length: 7 }, (_, i) => {
        const key = addLocalDays(today, i - 3);
        const date = localDate(key);
        const items = days.get(key) || [];
        const kinds = [...new Set(items.map(item => item.kind))];
        return <button {...size} key={key} disabled={!items.length}
          aria-current={key === today ? 'date' : undefined}
          aria-label={[date.toLocaleDateString(language, { dateStyle: 'full' }), ...kinds.map(k => labels[k])].join(', ')}
          onClick={event => {
            if (items.length === 1) choose(items[0].entry);
            else { trigger.current = event.currentTarget; setSelection(key); }
          }}>
          <small>{date.toLocaleDateString(language, { weekday: 'short' }).slice(0, 2)}</small>
          <strong>{date.getDate()}</strong>
          <span className="week-marks" aria-hidden="true">{kinds.map(kind => <i key={kind} className={kind} />)}</span>
        </button>;
      })}
    </div>
    {open && <Panel title={t.programCalendar} closeLabel={t.close} onClose={close}>
      <Month {...{ days, today, t, language, renderTitle, selection }} choose={entry => { setSelection(null); choose(entry); }} />
    </Panel>}
  </>;
}
