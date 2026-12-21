import SheetHeader from './SheetHeader';
import { beginActivity } from './AppActivity';
import React, { useEffect, useRef, useState } from 'react';
import {
  applyInitialProfileBasis, getProfileSyncErrorKey, lastConfirmedWorkout, loadProfileSyncRecovery, resolveProfileSyncRecords, synchronizeInitialProfile,
} from './initialProfileSync';
import { canChooseWeighing, canChooseWorkout } from './profileSyncMerge';
import { parseWorkoutDateKey, workoutScheduleLocale } from './workoutScheduleDates';
import { getSmartLiftSetsFromSnapshot } from './workoutHistoryStats';
import { formatWeightFromKg } from './workoutUnits';

import {
  PROFILE_SYNC_PREFERENCE_KEY, clearProfileSyncSession, readProfileSyncPreference, isInvalidProfileSyncSession, refreshProfileSyncSession,
  restoreProfileSyncSession, saveProfileSyncSession,
} from './profileSyncSession';

function ProfileSyncReview({ t, language, comparison, onApply, buttonStyle }) {
  const [basis, setBasis] = useState('');
  const [confirming, setConfirming] = useState(false);
  const profileLabels = { account: t.profileSyncAccountProfile, device: t.profileSyncDeviceProfile };
  const formatDate = new Intl.DateTimeFormat(workoutScheduleLocale(language), { dateStyle: 'medium' });
  const profileSummary = ({ cycle, workouts, weighings, lastWorkoutDate }) => <>
    {t.profileSyncProfileSummary
      .replace('{cycle}', cycle).replace('{workouts}', workouts).replace('{weighings}', weighings)}
    {lastWorkoutDate && <><br />{t.profileSyncLastWorkout.replace(
      '{date}', formatDate.format(new Date(lastWorkoutDate + 'T12:00:00')),
    )}</>}
  </>;
  const profiles = Object.entries(comparison.profiles);

  return <section aria-label={t.profileSyncCompareTitle}>
    <h3>{t.profileSyncCompareTitle}</h3>
    <p role="status">{comparison.openWorkoutConflict ? t.openWorkoutConflict : comparison.requiresBasisChoice
      ? t.profileSyncNoSharedHistory
      : t.profileSyncConflict}</p>
    {comparison.requiresBasisChoice && confirming ? <>
      <p>{basis === 'account' ? t.profileSyncConfirmAccount : t.profileSyncConfirmDevice}</p>
      <div className="kelani-button-grid">
        <button type="button" onClick={() => onApply(basis)} style={buttonStyle('primary')}>
          {t.profileSyncApplyBasis}
        </button>
        <button type="button" onClick={() => { setConfirming(false); setBasis(''); }} style={buttonStyle()}>
          {t.cancel}
        </button>
      </div>
    </> : comparison.requiresBasisChoice ? <fieldset>
      <legend>{t.profileSyncChooseBasis}</legend>
      {profiles.map(([side, profile]) => <label key={side}
        style={{ display: 'flex', gap: 10, alignItems: 'center', minHeight: 48 }}>
        <input type="radio" name="profile-sync-basis" value={side} checked={basis === side}
          onChange={() => setBasis(side)} />
        <span><strong>{profileLabels[side]}</strong><br />{profileSummary(profile)}
          {comparison.openWorkoutConflict && <><br />{t.workout} {profile.openNumber ?? '–'}</>}
        </span>
      </label>)}
      {onApply ? <button type="button" disabled={!basis} onClick={() => setConfirming(true)} style={buttonStyle()}>
        {t.profileSyncReviewChoice}
      </button> : <p>{t.profileSyncChoicePreview}</p>}
    </fieldset> : <>
      <dl>
        {profiles.map(([side, profile]) => <React.Fragment key={side}>
          <dt><strong>{profileLabels[side]}</strong></dt>
          <dd>{profileSummary(profile)}</dd>
        </React.Fragment>)}
      </dl>
      <table style={{ width: '100%', textAlign: 'start' }}>
        <thead>
          <tr><td></td><th scope="col">{t.profileSyncWorkouts}</th><th scope="col">{t.profileSyncWeighings}</th></tr>
        </thead>
        <tbody>
          {[
            ['shared', t.profileSyncShared],
            ['account-only', t.profileSyncOnlyAccount],
            ['device-only', t.profileSyncOnlyDevice],
            ['conflict', t.profileSyncDifferent],
          ].map(([status, label]) => <tr key={status}>
            <th scope="row" style={{ textAlign: 'start' }}>{label}</th>
            <td>{comparison.workouts.filter(group => group.status === status).length}</td>
            <td>{comparison.weighings.filter(group => group.status === status).length}</td>
          </tr>)}
        </tbody>
      </table>
    </>}
  </section>;
}

function WorkoutVersion({ rows, t, weightUnit, date }) {
  const snapshot = rows[0].workoutSnapshot;
  const dateKey = parseWorkoutDateKey(rows[0].date ?? snapshot.completedAt);
  const lifts = [...new Set(rows.map(row => row.lift).filter(Boolean))];
  const formatLoad = weight => formatWeightFromKg(weight, weightUnit, { recorded: true });
  return <div>
    {dateKey && <p>{date.format(new Date(dateKey + 'T12:00:00'))}</p>}
    {snapshot.type === 'rest' && <p>{t.restDayCompleted}</p>}
    {lifts.map(lift => {
      const liftBlock = snapshot.lifts?.find(block => block.lift === lift) ?? snapshot;
      const sets = [...(liftBlock.warmups ?? []).map(set => ({ ...set, warmup: true })),
        ...getSmartLiftSetsFromSnapshot(snapshot, lift)];
      if (!sets.length) {
        const row = rows.find(value => value.lift === lift);
        if (row.topReps > 0) sets.push({ reps: row.topReps, weight: row.topWeight, done: true });
      }
      return <div key={lift}>
        <strong>{t[lift.toLowerCase()] ?? lift}</strong>
        <ul>{sets.map((set, index) => <li key={index}>
          {set.warmup || set.isWarmup ? `${t.warmup} · ` : ''}
          {set.reps} × {formatLoad(set.weight)}
          {(set.failed || set.skipped || set.done === false) ? ` · ${t.setNotCompleted}` : ''}
        </li>)}</ul>
      </div>;
    })}
    {snapshot.accessories?.length > 0 && <>
      <strong>{t.accessories}</strong>
      <ul>{snapshot.accessories.map((accessory, index) => {
        const name = t[accessory.key] ?? accessory.name ?? accessory.key;
        const weights = (accessory.weights ?? []).map(formatLoad);
        return <li key={index}>{[name, ...weights].filter(Boolean).join(' · ')}</li>;
      })}</ul>
    </>}
  </div>;
}

function ProfileMergeReview({ t, language, weightUnit, merged, onApply, buttonStyle }) {
  const [choices, setChoices] = useState({ workouts: {}, weighings: {} });
  const { workoutConflicts, weighingConflicts } = merged;
  if (!workoutConflicts.every(canChooseWorkout) || !weighingConflicts.every(canChooseWeighing)) {
    return <><p role="alert">{t.profileSyncBlockedRecords}</p></>;
  }
  if (!workoutConflicts.length && !weighingConflicts.length) return null;

  const locale = workoutScheduleLocale(language);
  const date = new Intl.DateTimeFormat(locale, { dateStyle: 'medium' });
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 4 });
  const describe = row => [
    [t.bodyweight, row.bodyWeight, value => formatWeightFromKg(value, weightUnit, { body: true, recorded: true })],
    [t.bodyFatPercent, row.bodyFat, value => number.format(value) + '%'],
    [t.bodyWaterPercent, row.bodyWater, value => number.format(value) + '%'],
    [t.visceralFatRating, row.visceralFat, value => number.format(value)],
    [t.leanMassKg, row.leanMass, value => formatWeightFromKg(value, weightUnit, { body: true, recorded: true })],
    [t.physiqueRating, row.physiqueRating, value => number.format(value)],
  ].filter(([, value]) => value !== null && value !== undefined)
    .map(([label, value, format]) => `${label} ${format(value)}`).join(' · ');

  const choose = (type, key, side) => setChoices(current => ({
    ...current, [type]: { ...current[type], [key]: side },
  }));
  const title = workoutConflicts.length ? t.profileSyncWorkoutReview : t.profileSyncWeighingReview;
  return <section aria-label={title}>
    <h3>{title}</h3>
    {workoutConflicts.length > 0 && <p>{t.profileSyncWorkoutReviewHelp}</p>}
    {workoutConflicts.map(({ key, account, device }) => {
      const [cycle, workout] = key.split(':');
      return <fieldset key={key} className="kelani-sync-comparison">
        <legend>{t.profileSyncWorkoutSlot.replace('{cycle}', cycle).replace('{workout}', workout)}</legend>
        <div className="kelani-sync-options">
          {[
            ['account', t.profileSyncAccountProfile, account],
            ['device', t.profileSyncDeviceProfile, device],
          ].map(([side, label, rows]) => <div key={side} className="kelani-sync-option"
            data-selected={choices.workouts[key] === side}>
            <label>
              <input type="radio" name={`profile-sync-workout-${key}`}
                checked={choices.workouts[key] === side} onChange={() => choose('workouts', key, side)} />
              <strong>{label}</strong>
            </label>
            <WorkoutVersion rows={rows} t={t} weightUnit={weightUnit} date={date} />
          </div>)}
        </div>
      </fieldset>;
    })}
    {weighingConflicts.length > 0 && <p>{t.profileSyncWeighingReviewHelp}</p>}
    {weighingConflicts.map(({ key, account, device }) => <fieldset key={key} className="kelani-sync-comparison">
      <legend>{date.format(new Date(key + 'T12:00:00'))}</legend>
      <div className="kelani-sync-options">
        {[
          ['account', t.profileSyncAccountProfile, account[0]],
          ['device', t.profileSyncDeviceProfile, device[0]],
        ].map(([side, label, row]) => <label key={side} className="kelani-sync-option"
          data-selected={choices.weighings[key] === side}>
          <input type="radio" name={`profile-sync-weighing-${key}`} checked={choices.weighings[key] === side}
            onChange={() => choose('weighings', key, side)} />
          <span><strong>{label}</strong><br />{describe(row)}</span>
        </label>)}
      </div>
    </fieldset>)}
    <div className="kelani-button-grid">
      <button type="button" disabled={Object.keys(choices.workouts).length !== workoutConflicts.length ||
        Object.keys(choices.weighings).length !== weighingConflicts.length}
        onClick={() => onApply(choices)} style={buttonStyle('primary')}>
        {workoutConflicts.length ? t.profileSyncConfirmRecords : t.profileSyncConfirmWeighings}
      </button>
    </div>
  </section>;
}

function RecoveryCopies({ records, language, t, onDownload, busy, buttonStyle }) {
  const [selection, setSelection] = useState(null);
  const selectedIndex = Math.max(0, records.indexOf(selection));
  const dateFormat = new Intl.DateTimeFormat(workoutScheduleLocale(language), {
    dateStyle: 'short',
    timeStyle: 'medium',
  });
  return (
    <section>
      <div className="kelani-backup-selection">
        <label>
          <strong>{t.profileSyncRecoveryTitle}</strong>
          <select value={selectedIndex} disabled={busy}
            onChange={event => setSelection(records[Number(event.target.value)])}>
            {records.map(({ side, savedAt }, index) => {
              const profile = side === 'account' ? t.profileSyncAccountProfile : t.profileSyncDeviceProfile;
              return <option key={index} value={index}>{profile} · {dateFormat.format(new Date(savedAt))}</option>;
            })}
          </select>
        </label>
      </div>
      <div className="kelani-button-grid" style={{ marginTop: 14 }}>
        <button type="button" disabled={busy} style={buttonStyle()}
          onClick={() => onDownload(records[selectedIndex])}>
          {t.profileSyncExportRecovery}
        </button>
      </div>
    </section>
  );
}

function WelcomeDialog({ dialog, children, onKeyDown, title }) {
  React.useLayoutEffect(() => {
    const node = dialog.current;
    if (node.showModal) node.showModal();
    else node.open = true;
    return () => node.close?.();
  }, [dialog]);
  return <dialog ref={dialog} className="welcome-auth" aria-label={title}
    onCancel={event => event.preventDefault()} onKeyDown={onKeyDown}>{children}</dialog>;
}

export default function ProfileSyncSection({
  welcome = false,
  session, setSession, t, language, weightUnit, service, storage, credentialStore, validateProfile,
  preference, setPreference, syncRunning, automaticBusy = false, onSyncReview,
  onRestored, onSyncResolved, onSyncUnconfirmed, onSyncFailed, reviewRequest, onReviewOpened, exportRecovery, trigger, Modal, buttonStyle, inputStyle,
}) {
  const [open, setOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [noticeOnly, setNoticeOnly] = useState(false);
  const [email, setEmail] = useState('');
  const [remember, setRemember] = useState(false);
  const [secureStorage, setSecureStorage] = useState(Boolean(credentialStore && !credentialStore.available));
  const [pendingEmail, setPendingEmail] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [review, setReview] = useState(null);
  const [mergeReview, setMergeReview] = useState(null);
  const [recoveries, setRecoveries] = useState([]);
  const canApplyBasis = typeof service.replaceInitialProfile === 'function';
  const pending = useRef(false);
  const dialog = useRef(null);

  const recoveryAccount = open && preference.enabled && !noticeOnly ? session?.account : null;
  useEffect(() => {
    let active = true;
    setRecoveries([]);
    if (!recoveryAccount) return;
    const finish = beginActivity('backupHistoryLoading');
    loadProfileSyncRecovery(storage, recoveryAccount).then(records => {
      if (active) setRecoveries(records);
    }, () => {
      if (active) setError(t.profileSyncRecoveryReadError);
    }).finally(finish);
    return () => { active = false; finish(); };
  }, [storage, recoveryAccount, t.profileSyncRecoveryReadError]);

  useEffect(() => {
    if (!reviewRequest) return;
    if (pending.current === true) { onReviewOpened?.(); return; }
    if (reviewRequest.result === 'account' || !preference.enabled || !session) {
      openAccount();
      onReviewOpened?.();
      return;
    }
    setOpen(true);
    setNoticeOnly(!['synced', 'error'].includes(reviewRequest.result));
    setError(reviewRequest.result === 'error' ? t[reviewRequest.errorKey] || t.profileSyncError
      : reviewRequest.result === 'started-workout' ? t.profileSyncStartedWorkout : '');
    setMessage(reviewRequest.result === 'synced' ? t.profileSyncHealthy : '');
    setMergeReview(reviewRequest.result === 'merge-conflict' ? reviewRequest : null);
    setReview(reviewRequest.result === 'conflict' ? reviewRequest : null);
    onReviewOpened?.();
  }, [reviewRequest, preference.enabled, session, onReviewOpened, t]);

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement;
    dialog.current?.focus();
    const dismiss = event => {
      if (event.type === 'keydown' && event.key !== 'Escape') return;
      event.preventDefault();
      if (pending.current !== true) setOpen(false);
    };
    window.addEventListener('kelani-data-back', dismiss);
    document.addEventListener('keydown', dismiss);
    return () => {
      window.removeEventListener('kelani-data-back', dismiss);
      document.removeEventListener('keydown', dismiss);
      if (previous?.isConnected) previous.focus();
    };
  }, [open]);

  function persist(next) {
    storage.setItem(PROFILE_SYNC_PREFERENCE_KEY, JSON.stringify(next));
    setPreference(next);
  }

  async function perform(action, errorText, backgroundSync = false) {
    // A confirmed conflict no longer needs a dialog. Keep the header activity
    // and lock until the write finishes, and reopen only if input is needed.
    const resolving = Boolean(mergeReview || (noticeOnly && review)) && !backgroundSync;
    const ownsSync = backgroundSync || resolving;
    if (pending.current || (ownsSync && syncRunning?.current)) return;
    if (ownsSync && syncRunning) syncRunning.current = true;
    if (resolving) setOpen(false);
    pending.current = backgroundSync ? 'sync' : true;
    const finish = beginActivity('profileSyncBusy');
    setBusy(true);
    setError('');
    setMessage('');
    setReview(null);
    setMergeReview(null);
    try {
      await action();
    } catch (failure) {
      if (resolving) setOpen(true);
      if (isInvalidProfileSyncSession(failure) || failure?.code === 'credential_invalid') {
        setSession(null);
        setRecoveries([]);
        try {
          await clearProfileSyncSession(credentialStore);
        } catch {
          setError(t.profileSyncRememberError);
          return;
        }
      } else if (failure?.status === 401 && session) {
        setSession(null);
      }
      setError(typeof errorText === 'function' ? errorText(failure) : errorText);
    } finally {
      finish();
      if (ownsSync && syncRunning) syncRunning.current = false;
      pending.current = false;
      setBusy(false);
    }
  }

  function resetWelcome(register = false) {
    setCreating(register);
    setPendingEmail('');
    setCode('');
    setError('');
    setMessage('');
  }

  function openAccount() {
    if (pending.current === true) return;
    if (welcome) {
      resetWelcome();
      setEmail('');
      setRemember(false);
    }
    setNoticeOnly(false);
    if (!open) {
      setReview(null);
      setMergeReview(null);
      setError('');
    }
    setOpen(true);
    if (!credentialStore) return;
    perform(async () => {
      const availability = credentialStore.available ? await credentialStore.available() : true;
      const available = typeof availability === 'boolean'
        ? availability
        : availability?.available === true;
      setSecureStorage(available);
      if (!available || !preference.enabled || !preference.account || session) return;
      const restored = await restoreProfileSyncSession({ store: credentialStore, service, account: preference.account });
      if (restored) {
        setSession(restored);
      }
    }, t.profileSyncRestoreSignInError);
  }

  async function forgetSession() {
    try {
      await clearProfileSyncSession(credentialStore);
    } catch {
      setError(t.profileSyncRememberError);
      return;
    }
    setSession(null);
    setRecoveries([]);
    setRemember(false);
    setPendingEmail('');
    setCode('');
    if (session?.token && service.signOutDevice) {
      const current = await refreshProfileSyncSession({ service, session: { ...session, remembered: false } });
      await service.signOutDevice(current.token);
    }
  }

  function changeEnabled(event) {
    const enabled = event.target.checked;
    perform(async () => {
      if (!enabled) {
        if (credentialStore) await clearProfileSyncSession(credentialStore);
        setSession(null);
        setRecoveries([]);
        setRemember(false);
      }
      persist({ ...preference, enabled, ...(!enabled && { openWorkouts: false }) });
      setPendingEmail('');
      setCode('');
      if (!enabled && session?.token && service.signOutDevice) await service.signOutDevice(session.token);
    }, t.profileSyncSaveError);
  }

  async function usableSession() {
    const current = await refreshProfileSyncSession({ store: credentialStore, service, session });
    if (current !== session) setSession(current);
    return current;
  }

  function changeEmail(event) {
    setEmail(event.target.value);
    setPendingEmail('');
    setCode('');
    setMessage('');
    setError('');
  }

  function requestCode(event) {
    event.preventDefault();
    if (!welcome && !preference.enabled) return;
    const registering = welcome ? creating : event.nativeEvent.submitter?.value === 'register';
    perform(async () => {
      const address = email.trim();
      if (registering) await service.requestRegistrationCode(address);
      else await service.requestCode(address);
      setCode('');
      setPendingEmail(address);
      setMessage(t.profileSyncCodeSent);
    }, failure => {
      if (registering && failure?.code === 'signup_disabled') return t.profileSyncRegistrationClosed;
      return failure?.status === 429 || failure?.code === 'over_email_send_rate_limit' ||
      failure?.code === 'over_request_rate_limit' ? t.profileSyncSendRateLimited : t.profileSyncSendError;
    });
  }

  function verifyCode(event) {
    event.preventDefault();
    if ((!welcome && !preference.enabled) || !pendingEmail) return;
    perform(async () => {
      const verified = await service.verifyCode(pendingEmail, code.trim());
      if (typeof verified?.account !== 'string' || !verified.account) throw new Error('Invalid account');
      if (preference.account && preference.account !== verified.account) {
        setError(t.profileSyncAccountMismatch);
        return;
      }
      if (!welcome) persist({ ...preference, account: verified.account });
      const signedIn = { ...verified, email: pendingEmail, remembered: Boolean(secureStorage && remember) };
      if (signedIn.remembered) {
        try {
          await saveProfileSyncSession(credentialStore, signedIn, service.sessionIssuer);
        } catch {
          await clearProfileSyncSession(credentialStore);
          signedIn.remembered = false;
          setError(t.profileSyncRememberError);
        }
      } else if (credentialStore && (!credentialStore.browser || secureStorage)) {
        await clearProfileSyncSession(credentialStore);
      }
      if (welcome) persist({ ...preference, enabled: true, account: verified.account });
      setSession(signedIn);
      setPendingEmail('');
      setCode('');
    }, t.profileSyncVerifyError);
  }

  function showReview(comparison, expected) {
    if (pending.current === true) setOpen(true);
    setReview({ comparison, expected });
  }

  function showMergeReview(merged, expected) {
    if (pending.current === true) setOpen(true);
    setMergeReview({ merged, expected });
  }

  function showMergeResult(result) {
    if (result === 'received') {
      setOpen(false);
      onRestored();
    } else if (result === 'synced') {
      onSyncResolved?.();
      setMessage(t.profileSyncMerged);
    }
    else if (result === 'changed') setError(t.profileSyncProfilesChanged);
    else if (result === 'started-workout') setError(t.profileSyncStartedWorkout);
  }

  function sync() {
    if (!preference.enabled || !session) return;
    perform(async () => {
      onSyncUnconfirmed?.();
      const current = await usableSession();
      let compared = false;
      const isActive = () => {
        if (!syncRunning) return true;
        const pref = readProfileSyncPreference(storage);
        return pref.enabled && pref.account === current.account;
      };
      if (!isActive()) return;
      const result = await synchronizeInitialProfile({
        storage, session: current, service, validateProfile, isActive,
        onConflict: (comparison, expected) => {
          compared = true;
          onSyncReview?.('conflict', { comparison, expected });
          showReview(comparison, expected);
        },
        onMergeConflict: (merged, expected) => {
          onSyncReview?.('merge-conflict', { merged, expected });
          showMergeReview(merged, expected);
        },
      });
      if (!isActive()) return;
      if (result === 'started-workout') onSyncReview?.(result);
      if (result === 'restored' || result === 'received-pending') onRestored(result !== 'received-pending');
      else if (result === 'conflict') {
        if (!compared) setError(t.profileSyncConflict);
      } else if (result === 'empty') setMessage(t.profileSyncEmpty);
      else if (result === 'uploaded') {
        onSyncResolved?.();
        setMessage(t.profileSyncUploaded);
      }
      else showMergeResult(result);
    }, failure => {
      const errorKey = getProfileSyncErrorKey(failure);
      onSyncFailed?.(errorKey);
      return t[errorKey];
    }, true);
  }

  function applyRecords(choices) {
    if (!preference.enabled || !session || !mergeReview || !canApplyBasis) return;
    perform(async () => {
      const current = await usableSession();
      let result;
      try {
        result = await resolveProfileSyncRecords({
          storage, session: current, service, validateProfile, choices, expected: mergeReview.expected,
          onMergeConflict: showMergeReview,
        });
      } finally {
        setRecoveries(await loadProfileSyncRecovery(storage, session.account));
      }
      if (result === 'changed' || result === 'started-workout') setOpen(true);
      showMergeResult(result);
    }, t.profileSyncApplyError);
  }

  function applyBasis(basis) {
    if (!preference.enabled || !session || !review || !canApplyBasis) return;
    perform(async () => {
      const current = await usableSession();
      let result;
      try {
        result = await applyInitialProfileBasis({
          storage, session: current, service, validateProfile, basis, expected: review.expected, onConflict: showReview,
        });
      } finally {
        setRecoveries(await loadProfileSyncRecovery(storage, session.account));
      }
      if (result === 'restored' || result === 'received-pending') onRestored(result !== 'received-pending');
      else if (result === 'changed') { setOpen(true); setError(t.profileSyncProfilesChanged); }
      else {
        onSyncResolved?.();
        setMessage(t.profileSyncBasisApplied);
      }
    }, t.profileSyncApplyError);
  }

  function trapFocus(event) {
    if (event.key !== 'Tab') return;
    const controls = [...dialog.current.querySelectorAll('input:not(:disabled), select:not(:disabled), button:not(:disabled), a[href]')];
    const first = controls[0];
    const last = controls.at(-1);
    if (event.shiftKey && (document.activeElement === first || document.activeElement === dialog.current)) {
      event.preventDefault();
      last?.focus();
    } else if (!event.shiftKey && (document.activeElement === last || document.activeElement === dialog.current)) {
      event.preventDefault();
      first?.focus();
    }
  }

  const fieldsStyle = { display: 'grid', gap: 8 };
  // Dismissing a profile check leaves it running in the persistent app shell.
  // Keep confirmation and sign-in operations protected until they finish.
  const closeBlocked = busy && pending.current !== 'sync';
  const confirmed = open && message && session && [t.profileSyncHealthy, t.profileSyncMerged, t.profileSyncUploaded].includes(message)
    ? lastConfirmedWorkout(storage, session.account) : null;
  const focusedReview = Boolean(review || mergeReview || noticeOnly);
  if (welcome && open && !session && !focusedReview) {
    const title = creating ? t.profileSyncCreateAccount : t.profileSyncSignIn;
    const back = () => {
      if (pendingEmail) resetWelcome(creating);
      else if (creating) resetWelcome();
      else setOpen(false);
    };
    return <>
      {trigger(openAccount)}
      <WelcomeDialog dialog={dialog} title={title} onKeyDown={trapFocus}>
        <header>
          <button type="button" className="auth-link" data-kelani-button-size="contextual"
            disabled={busy} onClick={back} aria-label={t.onboardingBack}>‹</button>
          <img src="/kelani-wordmark.png" alt={t.appName} />
        </header>
        <form onSubmit={pendingEmail ? verifyCode : requestCode}>
          <h1>{pendingEmail ? t.welcomeCheckEmail : creating ? title : t.welcomeBackTitle}</h1>
          <p>{pendingEmail ? pendingEmail : t.welcomeSyncHint}</p>
          {pendingEmail ? <label key="otp">{t.profileSyncCode}
            <input type="text" autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6,10}"
              required maxLength={10} disabled={busy} value={code} onChange={e => setCode(e.target.value)} />
          </label> : <label key="address">{t.profileSyncEmail}
            <input type="email" autoComplete="email" required disabled={busy} value={email} onChange={changeEmail} />
          </label>}
          {secureStorage && <label className="auth-remember">
            <input type="checkbox" checked={remember} disabled={busy} onChange={e => setRemember(e.target.checked)} />
            {credentialStore?.browser === true ? t.profileSyncRememberBrowser : t.profileSyncRemember}
          </label>}
          {error && <p role="alert">{error}</p>}
          {message && <p role="status">{message}</p>}
          <div className="auth-footer">
            <button type="submit" className="welcome-start" disabled={busy || (pendingEmail ? !code.trim() : !email.trim())}>
              {busy ? t.profileSyncBusy : pendingEmail ? title : creating ? t.welcomeRegisterCode : t.profileSyncRequestCode}
            </button>
            {pendingEmail ? <button type="button" className="auth-link" data-kelani-button-size="contextual"
              disabled={busy} onClick={requestCode}>{t.welcomeResend}</button> :
              service.requestRegistrationCode && !preference.account && <div>
                {creating ? t.welcomeHasAccount : t.welcomeNewAccount}{' '}
                <button type="button" className="auth-link" data-kelani-button-size="contextual"
                  disabled={busy} onClick={() => resetWelcome(!creating)}>
                  {creating ? t.profileSyncSignIn : t.profileSyncCreateAccount}
                </button>
              </div>}
            <a href="mailto:mburgosfr@gmail.com?subject=Kelani">{t.welcomeHelp}</a>
          </div>
        </form>
      </WelcomeDialog>
    </>;
  }
  return <>
    {trigger(openAccount)}
    {open && <Modal onClose={() => { if (!closeBlocked) setOpen(false); }}>
      <section ref={dialog} role="dialog" aria-modal="true" aria-label={t.profileSyncTitle}
        tabIndex={-1} onKeyDown={trapFocus} style={{ outline: 'none' }}>
        <SheetHeader title={t.profileSyncTitle} closeLabel={t.close} disabled={closeBlocked} onClose={() => setOpen(false)} />
        {!focusedReview && <>
          <p>{t.profileSyncScope}</p>
          <label style={{ display: 'flex', gap: 10, alignItems: 'center', minHeight: 44 }}>
            <input type="checkbox" checked={preference.enabled} disabled={busy} onChange={changeEnabled} />
            <span>{t.profileSyncEnable}</span>
          </label>
          {preference.enabled && !session && <>
            {secureStorage && <label style={{ display: 'flex', gap: 10, alignItems: 'center', minHeight: 44 }}>
              <input type="checkbox" checked={remember} disabled={busy} onChange={event => setRemember(event.target.checked)} />
              <span>{credentialStore?.browser === true ? t.profileSyncRememberBrowser : t.profileSyncRemember}</span>
            </label>}
            <form onSubmit={requestCode} style={fieldsStyle}>
              <label>
                {t.profileSyncEmail}
                <input style={inputStyle} type="email" autoComplete="email" required
                  disabled={busy} value={email} onChange={changeEmail} />
              </label>
              <div className="kelani-button-grid">
                <button type="submit" disabled={busy} style={buttonStyle()}>
                  {t.profileSyncRequestCode}
                </button>
                {service.requestRegistrationCode && !preference.account && (
                  <button type="submit" value="register" disabled={busy} style={buttonStyle()}>
                    {t.profileSyncCreateAccount}
                  </button>
                )}
              </div>
            </form>
            {pendingEmail && <form onSubmit={verifyCode} style={fieldsStyle}>
              <label>
                {t.profileSyncCode}
                <input style={inputStyle} type="text" autoComplete="one-time-code" inputMode="numeric"
                  pattern="[0-9]{6,10}" maxLength={10} required disabled={busy}
                  value={code} onChange={event => setCode(event.target.value)} />
              </label>
              <div className="kelani-button-grid">
                <button type="submit" disabled={busy} style={buttonStyle()}>
                  {t.profileSyncSignIn}
                </button>
              </div>
            </form>}
          </>}
          {preference.enabled && session && <>
            <label style={{ display: 'flex', alignItems: 'center', gap: 10, minHeight: 48 }}>
              <input type="checkbox" checked={Boolean(preference.openWorkouts)} disabled={busy || automaticBusy}
                onChange={event => {
                  const openWorkouts = event.target.checked;
                  perform(async () => {
                    persist({ ...preference, openWorkouts });
                    onSyncUnconfirmed?.();
                  }, t.profileSyncSaveError);
                }} />
              {t.syncOpenWorkouts}
            </label>
            <p>{t.profileSyncSignedIn.replace('{email}', session.email)}</p>
            <div className="kelani-button-grid">
              <button type="button" disabled={busy || automaticBusy} onClick={sync} style={buttonStyle('primary')}>
                {t.profileSyncStart}
              </button>
              {(credentialStore || service.signOutDevice) && <button type="button" disabled={busy}
                onClick={() => perform(forgetSession, t.profileSyncSignOutError)} style={buttonStyle()}>
                {t.profileSyncSignOutDevice}
              </button>}
            </div>
          </>}
          <p>
            <a href="mailto:mburgosfr@gmail.com?subject=Kelani%20Account%20Deletion">
              {t.profileSyncRequestDeletion}
            </a>
          </p>
        </>}
        {message && <p role="status">{message}
          {confirmed && <><br /><strong>{t.profileSyncLastConfirmed
            .replace('{cycle}', confirmed.cycle).replace('{workout}', confirmed.workout)}</strong></>}
        </p>}
        {error && <p role="alert">{error}</p>}
        {review && <ProfileSyncReview t={t} language={language} comparison={review.comparison}
          onApply={canApplyBasis ? applyBasis : undefined} buttonStyle={buttonStyle} />}
        {mergeReview && <ProfileMergeReview t={t} language={language} weightUnit={weightUnit}
          merged={mergeReview.merged} onApply={applyRecords} buttonStyle={buttonStyle} />}
        {!focusedReview && preference.enabled && session && recoveries.length > 0 &&
          <RecoveryCopies records={recoveries} language={language} t={t} busy={busy}
            buttonStyle={buttonStyle} onDownload={selection => perform(async () => {
              const profile = await loadProfileSyncRecovery(storage, session.account, selection);
              await exportRecovery(profile, selection.savedAt);
            }, t.exportDataError)} />}
      </section>
    </Modal>}
  </>;
}
