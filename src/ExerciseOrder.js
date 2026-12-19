import React, { useEffect, useRef } from 'react';

export function moveExercise(items, from, to) {
  if (from === to || !items[from] || !items[to]) return items;
  const next = [...items];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}

export function ExerciseOrder({ name, index, count, onMove, t }) {
  const drag = useRef(null);
  function finish() {
    const current = drag.current;
    if (!current) return;
    cancelAnimationFrame(current.frame);
    current.source.classList.remove('moving-exercise');
    current.target?.classList.remove('insert-before', 'insert-after');
    drag.current = null;
  }
  useEffect(() => finish, []);
  function preview() {
    const state = drag.current;
    const rect = state.list.getBoundingClientRect();
    if (state.y < rect.top + 36) state.list.scrollTop -= 7;
    if (state.y > rect.bottom - 36) state.list.scrollTop += 7;
    const row = state.rows.find(el => el.getBoundingClientRect().bottom > state.y) ?? state.rows.at(-1);
    if (row === state.target) return;
    state.target?.classList.remove('insert-before', 'insert-after');
    state.target = row;
    state.to = state.rows.indexOf(row);
    if (state.to !== index) row.classList.add(state.to < index ? 'insert-before' : 'insert-after');
  }
  function begin(event) {
    if (event.button !== 0 || drag.current || count < 2) return;
    const handle = event.currentTarget;
    const source = handle.closest('.exercise-option');
    const list = source.closest('.library-list');
    handle.setPointerCapture(event.pointerId);
    source.classList.add('moving-exercise');
    const state = { list, source, rows: Array.from(source.parentElement.children), y: event.clientY, to: index, id: event.pointerId };
    drag.current = state;
    function tick() {
      preview();
      state.frame = requestAnimationFrame(tick);
    }
    tick();
  }
  return <div className="exercise-order">
    <span className="order-grip" title={t.dragExercise} aria-hidden="true"
      onPointerDown={begin}
      onPointerMove={event => {
        if (drag.current?.id === event.pointerId) drag.current.y = event.clientY;
      }}
      onPointerUp={event => {
        if (drag.current?.id !== event.pointerId) return;
        drag.current.y = event.clientY;
        preview();
        const { to } = drag.current;
        finish();
        if (to !== index) onMove(to);
      }}
      onLostPointerCapture={finish} onPointerCancel={finish}>
      <svg width="20" height="22" viewBox="0 0 20 22" fill="currentColor">
        {[4, 11, 18].map(y => <g key={y}><circle cx="6" cy={y} r="2"/><circle cx="14" cy={y} r="2"/></g>)}
      </svg>
      {index + 1}
    </span>
    <button type="button" data-kelani-button-size="contextual" aria-label={t.moveExerciseUp + ' · ' + name}
      disabled={!index} onClick={() => onMove(index - 1)}>↑</button>
    <button type="button" data-kelani-button-size="contextual" aria-label={t.moveExerciseDown + ' · ' + name}
      disabled={index === count - 1} onClick={() => onMove(index + 1)}>↓</button>
  </div>;
}
