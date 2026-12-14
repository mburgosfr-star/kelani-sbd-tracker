import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';

const tasks = new Map();
const listeners = new Set();
const subscribe = listener => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
const snapshot = () => Array.from(tasks.values()).find(key => key !== 'profileSync');
const syncing = () => Array.from(tasks.values()).includes('profileSync');

export function useSyncActivity() {
  const active = useSyncExternalStore(subscribe, syncing);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!active) {
      setVisible(false);
      return;
    }
    const timer = setTimeout(() => setVisible(true), 350);
    return () => clearTimeout(timer);
  }, [active]);
  return active && visible;
}
const notify = () => listeners.forEach(listener => listener());

export function beginActivity(key) {
  const token = Symbol();
  tasks.set(token, key);
  notify();
  return () => { if (tasks.delete(token)) notify(); };
}

// Arm an opacity animation before a long JS task can block rendering. A
// healthy event loop keeps rewinding it. No React renders on these ticks.
export function armActivityFallback(element) {
  if (!element?.animate) return;
  const animation = element.animate([{ opacity: 0 }, { opacity: 0, offset: 0.9 }, { opacity: 1 }],
    { duration: 800, fill: 'forwards' });
  let timer;
  function reset() {
    animation.currentTime = 0;
    if (animation.playState !== 'running') animation.play();
  }
  function visibility() {
    clearInterval(timer);
    if (document.hidden) animation.cancel();
    else {
      reset();
      timer = setInterval(reset, 300);
    }
  }
  visibility();
  document.addEventListener('visibilitychange', visibility);
  return () => {
    clearInterval(timer);
    document.removeEventListener('visibilitychange', visibility);
    animation.cancel();
  };
}

export function AppActivity({ t, task }) {
  const background = useSyncExternalStore(subscribe, snapshot);
  const label = task || background;
  const fallback = useRef(null);
  useEffect(() => {
    if (!label) return armActivityFallback(fallback.current);
  }, [label]);
  return createPortal(label
    ? <div key="active" className="app-activity" role="status" aria-live="polite">
        <span>{t[label]}</span>
      </div>
    : <div key="fallback" ref={fallback} className="app-activity app-activity-fallback" aria-hidden="true">
        <span>{t.profileSyncBusy}</span>
      </div>, document.body);
}
