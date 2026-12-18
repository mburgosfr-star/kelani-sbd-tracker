import { useEffect, useRef } from 'react';
import { Capacitor } from '@capacitor/core';
import { requestPlayReview } from './updateChannel';

function isFifthTraining(history, cycle, workout) {
  if (workout.type !== 'training' || !workout.completed) return false;
  const previous = new Set();
  for (const entry of history) {
    const snapshot = entry?.workoutSnapshot;
    if (entry?.manualMax || entry?.seedMax || !snapshot?.completed ||
        snapshot.type !== 'training' || !(entry.cycle > 0 && entry.workoutNumber > 0)) continue;
    previous.add(`${entry.cycle}:${entry.workoutNumber}`);
    if (previous.size > 4) return false;
  }
  return previous.size === 4 && !previous.has(`${cycle}:${workout.number}`);
}

// Only a local completion can arm the prompt. Loading history or reopening a
// saved summary cannot trigger it. The native installation owns the one-shot flag.
export function usePlayReview(screen, channel) {
  const pending = useRef(false);
  const previousScreen = useRef(screen);
  useEffect(() => {
    const closed = previousScreen.current === 'completed' && screen !== 'completed';
    previousScreen.current = screen;
    if (!closed || !pending.current) return;
    pending.current = false;
    if (channel === 'play') {
      requestPlayReview().catch(error => console.warn('Play review unavailable', error));
    }
  }, [screen, channel]);

  return (history, cycle, workout) => {
    pending.current = Capacitor.getPlatform() === 'android' &&
      isFifthTraining(history, cycle, workout);
  };
}
