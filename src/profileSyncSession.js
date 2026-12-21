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

// A late refresh must not put a credential back after sign-out.
const generations = new WeakMap();
export async function clearProfileSyncSession(store) {
  if (!store) return;
  generations.set(store, (generations.get(store) || 0) + 1);
  pendingRestores.delete(store);
  await store.clearCredential();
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
  const generation = generations.get(store);
  const refreshed = await service.refreshSession(session.refreshToken);
  if (generation !== generations.get(store)) throw new Error('Session cleared during refresh');
  if (refreshed.account !== session.account) throw new Error('Unexpected refreshed account');
  const next = { ...refreshed, email: session.email, remembered: session.remembered };
  if (next.remembered) await saveProfileSyncSession(store, next, service.sessionIssuer);
  return next;
}

async function restoreCredential({ store, service, account }) {
  const generation = generations.get(store);
  const { credential } = await store.loadCredential();
  if (generation !== generations.get(store)) return null;
  if (!credential) return null;
  let saved;
  try {
    saved = JSON.parse(credential);
  } catch {
    saved = null;
  }
  if (!saved || saved.account !== account || saved.issuer !== service.sessionIssuer ||
      typeof saved.refreshToken !== 'string' || !saved.refreshToken || typeof saved.email !== 'string') {
    await clearProfileSyncSession(store);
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
