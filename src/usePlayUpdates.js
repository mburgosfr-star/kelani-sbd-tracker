import { useCallback, useEffect, useRef, useState } from 'react';
import { checkPlayUpdate } from './updateChannel';

const preference = 'kelani-play-auto-updates';
const lastAttempt = 'kelani-play-update-attempt';
const day = 86400000;

// Device-local, independent of the GitHub preference in older backups.
export function usePlayUpdates(play, safeDashboard) {
  const [enabled, setEnabled] = useState(() => localStorage.getItem(preference) !== 'false');
  const [status, setStatus] = useState('idle');
  const [notice, setNotice] = useState(false);
  const busy = useRef(false);
  const eligible = play && enabled && safeDashboard;
  const ready = useRef(eligible);
  ready.current = eligible;

  const dismiss = useCallback(() => setNotice(false), []);
  const change = value => {
    localStorage.setItem(preference, String(value));
    setEnabled(value);
    dismiss();
  };
  const check = useCallback(async (automatic = false) => {
    if (!play || busy.current) return;
    if (automatic && (!ready.current || document.hidden)) return;
    busy.current = true;
    setStatus('checking');
    try {
      localStorage.setItem(lastAttempt, String(Date.now()));
      const available = await checkPlayUpdate();
      setStatus(available ? 'playAvailable' : 'upToDate');
      if (available && automatic && ready.current && !document.hidden &&
          !document.querySelector('dialog[open], [role="dialog"], [aria-modal="true"]')) {
        setNotice(true);
      }
    } catch (error) {
      console.warn('Google Play update check failed', error);
      setStatus('error');
    } finally {
      busy.current = false;
    }
  }, [play]);

  useEffect(() => {
    if (!eligible) {
      dismiss();
      return;
    }
    let timer;
    function schedule() {
      clearTimeout(timer);
      if (document.hidden) return;
      const previous = Number(localStorage.getItem(lastAttempt));
      const age = Date.now() - previous;
      const remaining = previous && age >= 0 && age < day ? day - age : 0;
      if (!remaining) check(true);
      timer = setTimeout(schedule, remaining || day);
    }
    schedule();
    document.addEventListener('visibilitychange', schedule);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', schedule);
    };
  }, [eligible, check, dismiss]);
  return { enabled, change, status, check, notice: eligible && notice, dismiss };
}
