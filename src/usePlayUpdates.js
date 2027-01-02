import { useCallback, useEffect, useRef, useState } from 'react';
import { checkPlayUpdate } from './updateChannel';

const preference = 'kelani-play-auto-updates';
const postponed = 'kelani-play-update-later';
const day = 86400000;
const resumeInterval = 5 * 60 * 1000;
const retryDelay = 5 * 60 * 1000;

// Closing the reminder postpones automatic checks across restarts.
export function usePlayUpdates(play, safeToNotify, loaded = safeToNotify) {
  const [enabled, setEnabled] = useState(() => localStorage.getItem(preference) !== 'false');
  const [status, setStatus] = useState('idle');
  const [notice, setNotice] = useState(false);
  const [nextCheck, setNextCheck] = useState(0);
  const [pending, setPending] = useState(false);
  const lastNegative = useRef(null);
  const busy = useRef(false);
  const eligible = play && enabled && loaded;
  const canNotify = eligible && safeToNotify;
  const ready = useRef(eligible);
  ready.current = eligible;

  const dismiss = useCallback(() => setNotice(false), []);
  const later = useCallback(() => {
    const until = Date.now() + day;
    localStorage.setItem(postponed, String(until));
    setNextCheck(until);
    dismiss();
  }, [dismiss]);
  const change = value => {
    localStorage.setItem(preference, String(value));
    setEnabled(value);
    setPending(false);
    dismiss();
  };
  const check = useCallback(async (automatic = false) => {
    if (!play || busy.current) return;
    if (automatic && (!ready.current || document.hidden)) return;
    busy.current = true;
    // The scheduler stops listening while a request is in flight.
    let reconnected = false;
    const onReconnect = () => { reconnected = true; };
    if (automatic) window.addEventListener('online', onReconnect);
    setStatus('checking');
    try {
      const available = await checkPlayUpdate();
      if (automatic && localStorage.getItem(preference) === 'false') {
        setStatus('idle');
        return;
      }
      lastNegative.current = available ? null : Date.now();
      setStatus(available ? 'playAvailable' : 'upToDate');
      if (!automatic) {
        setPending(false);
        return;
      }
      setPending(available);
      setNextCheck(Date.now() + day);
    } catch (error) {
      lastNegative.current = null;
      console.warn('Google Play update check failed', error);
      setStatus('error');
      if (automatic) setNextCheck(reconnected ? 0 : Date.now() + retryDelay);
    } finally {
      if (automatic) window.removeEventListener('online', onReconnect);
      busy.current = false;
    }
  }, [play]);

  // A warm start can precede the daily timer, even when returning to a workout.
  useEffect(() => {
    if (!play || !enabled) return;
    function resume() {
      if (!document.hidden && lastNegative.current !== null &&
          Date.now() - lastNegative.current >= resumeInterval) {
        setNextCheck(0);
      }
    }
    document.addEventListener('visibilitychange', resume);
    window.addEventListener('kelani-app-resumed', resume);
    return () => {
      document.removeEventListener('visibilitychange', resume);
      window.removeEventListener('kelani-app-resumed', resume);
    };
  }, [play, enabled]);

  // Keep the result while a workout or another panel occupies the screen.
  useEffect(() => {
    if (!pending || !canNotify) return;
    function showWhenClear() {
      if (document.hidden || document.querySelector('dialog[open], [role="dialog"], [aria-modal="true"]')) return;
      setPending(false);
      setNotice(true);
    }
    const observer = new MutationObserver(showWhenClear);
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['open', 'role', 'aria-modal'] });
    document.addEventListener('visibilitychange', showWhenClear);
    showWhenClear();
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', showWhenClear);
    };
  }, [pending, canNotify]);

  useEffect(() => {
    if (!eligible) {
      dismiss();
      return;
    }
    if (notice || status === 'checking') return;
    let timer;
    function schedule() {
      clearTimeout(timer);
      if (document.hidden) return;
      const now = Date.now();
      const until = Number(localStorage.getItem(postponed));
      const remaining = Math.max(until > now && until <= now + day ? until - now : 0,
        Math.min(day, nextCheck - now));
      if (remaining > 0) timer = setTimeout(schedule, remaining);
      else check(true);
    }
    function reconnect() {
      if (status === 'error') setNextCheck(0);
    }
    schedule();
    document.addEventListener('visibilitychange', schedule);
    window.addEventListener('online', reconnect);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', schedule);
      window.removeEventListener('online', reconnect);
    };
  }, [eligible, check, dismiss, nextCheck, notice, status]);
  return { enabled, change, status, check, notice: canNotify && notice, dismiss, later };
}
