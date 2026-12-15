import { useEffect, useState, useSyncExternalStore } from 'react';

const tasks = new Map();
const listeners = new Set();
const subscribe = listener => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
const snapshot = () => tasks.values().next().value;

export function useAppActivity(task) {
  const background = useSyncExternalStore(subscribe, snapshot);
  const label = task || background;
  const active = Boolean(label);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!active) {
      setVisible(false);
      return;
    }
    const timer = setTimeout(() => setVisible(true), 350);
    return () => clearTimeout(timer);
  }, [active]);
  return active && visible ? label : null;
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
