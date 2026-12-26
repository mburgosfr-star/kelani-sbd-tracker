import { useEffect, useRef } from 'react';
import { Capacitor } from '@capacitor/core';
import { requestPlayReview } from './updateChannel';

function isEligibleTraining(history, cycle, workout) {
  if (workout.type !== 'training' || !workout.completed) return false;
  const previous = new Set();
  for (const entry of history) {
    const snapshot = entry?.workoutSnapshot;
    if (entry?.manualMax || entry?.seedMax || !snapshot?.completed ||
        snapshot.type !== 'training' || !(entry.cycle > 0 && entry.workoutNumber > 0)) continue;
    if (Number(entry.cycle) === Number(cycle) && Number(entry.workoutNumber) === Number(workout.number)) return false;
    previous.add(`${entry.cycle}:${entry.workoutNumber}`);
  }
  return previous.size >= 4;
}

// Only a local completion can arm the prompt. Loading history or reopening a
// saved summary cannot trigger it. The native installation owns the one-shot flag.
export function usePlayReview(screen, channel) {
  const requested = useRef(false);
  const pending = useRef(false);
  const previousScreen = useRef(screen);
  useEffect(() => {
    const closed = previousScreen.current === 'completed' && screen !== 'completed';
    previousScreen.current = screen;
    if (!closed || !pending.current) return;
    pending.current = false;
    if (channel === 'play' && !requested.current) {
      requested.current = true;
      requestPlayReview().catch(error => {
        requested.current = false;
        console.warn('Play review unavailable', error);
      });
    }
  }, [screen, channel]);

  return (history, cycle, workout) => {
    pending.current = !requested.current && Capacitor.getPlatform() === 'android' &&
      isEligibleTraining(history, cycle, workout);
  };
}
