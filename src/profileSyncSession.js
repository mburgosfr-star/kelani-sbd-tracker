export const PROFILE_SYNC_PREFERENCE_KEY = 'kelani-profile-sync-v1';

export function readProfileSyncPreference(storage) {
  try {
    const value = JSON.parse(storage.getItem(PROFILE_SYNC_PREFERENCE_KEY));
    return {
      enabled: value?.enabled === true,
      ...(value?.enabled && value?.openWorkouts === true && { openWorkouts: true }),
      account: typeof value?.account === 'string' ? value.account : null,
    };
  } catch {
    return { enabled: false, account: null };
  }
}

const invalidRefreshCodes = new Set([
  'refresh_token_not_found', 'refresh_token_already_used', 'session_not_found', 'session_expired',
]);

export function isInvalidProfileSyncSession(error) {
  return invalidRefreshCodes.has(error?.code);
}

export async function saveProfileSyncSession(store, session, issuer) {
  if (!store || !session.refreshToken) throw new Error('Secure sign-in storage unavailable');
  await store.saveCredential({
    credential: JSON.stringify({
      account: session.account, email: session.email, refreshToken: session.refreshToken, issuer,
    }),
  });
}

export async function refreshProfileSyncSession({ store, service, session, force = false }) {
  if (!force && !(session.expiresAt <= Date.now() + 30000)) return session;
  if (!session.refreshToken || typeof service.refreshSession !== 'function') return session;
  const refreshed = await service.refreshSession(session.refreshToken);
  if (refreshed.account !== session.account) throw new Error('Unexpected refreshed account');
  const next = { ...refreshed, email: session.email, remembered: session.remembered };
  if (next.remembered) await saveProfileSyncSession(store, next, service.sessionIssuer);
  return next;
}

async function restoreCredential({ store, service, account }) {
  const { credential } = await store.loadCredential();
  if (!credential) return null;
  let saved;
  try {
    saved = JSON.parse(credential);
  } catch {
    saved = null;
  }
  if (!saved || saved.account !== account || saved.issuer !== service.sessionIssuer ||
      typeof saved.refreshToken !== 'string' || !saved.refreshToken || typeof saved.email !== 'string') {
    await store.clearCredential();
    return null;
  }
  return refreshProfileSyncSession({
    store, service, session: { ...saved, remembered: true }, force: true,
  });
}

// Opening the account dialog can overlap automatic reconnect. A refresh
// token may rotate, so both callers must share the same in-flight restore.
const pendingRestores = new WeakMap();
export function restoreProfileSyncSession({ store, service, account }) {
  const prior = pendingRestores.get(store);
  if (prior?.service === service && prior.account === account) return prior.promise;
  const promise = restoreCredential({ store, service, account }).finally(() => {
    if (pendingRestores.get(store)?.promise === promise) pendingRestores.delete(store);
  });
  pendingRestores.set(store, { service, account, promise });
  return promise;
}

export function temporarySyncFailure(error) {
  return !isInvalidProfileSyncSession(error) && (error?.name === 'TimeoutError' ||
    error?.name === 'TypeError' || error?.name === 'NetworkError' ||
    error?.status === 408 || error?.status >= 500);
}

// A WebView can report online before the first network request succeeds.
// The regular profile poll only runs once a session has been restored.
export function watchRememberedProfile({ storage, store, service, onRestore, onFailure }) {
  let stopped = false;
  let running = false;
  let timer;
  let delay = 3000;
  let reconnected = false;
  function online() {
    if (running) reconnected = true;
    else restore();
  }
  const current = account => {
    const pref = readProfileSyncPreference(storage);
    return !stopped && pref.enabled && pref.account === account;
  };
  async function restore() {
    clearTimeout(timer);
    if (stopped || running || document.hidden) return;
    const { enabled, account } = readProfileSyncPreference(storage);
    if (!enabled || !account) return;
    if (!navigator.onLine) {
      timer = setTimeout(restore, 3000);
      return;
    }
    running = true;
    reconnected = false;
    try {
      const session = await restoreProfileSyncSession({ store, service, account });
      if (session && current(account)) {
        stop();
        onRestore(session);
      }
    } catch (error) {
      if (!current(account)) return;
      const retry = temporarySyncFailure(error);
      if (!retry || delay > 3000) onFailure(account, error);
      if (retry) {
        // Retry only once immediately, without racing a rotating refresh token.
        timer = setTimeout(restore, reconnected && delay === 3000 ? 0 : delay);
        delay = Math.min(30000, delay * 2);
      }
    } finally {
      running = false;
    }
  }
  function stop() {
    stopped = true;
    clearTimeout(timer);
    window.removeEventListener('online', online);
    window.removeEventListener('kelani-app-resumed', restore);
    window.removeEventListener('focus', restore);
    document.removeEventListener('visibilitychange', restore);
  }
  timer = setTimeout(restore, 0);
  window.addEventListener('online', online);
  window.addEventListener('kelani-app-resumed', restore);
  window.addEventListener('focus', restore);
  document.addEventListener('visibilitychange', restore);
  return stop;
}
