import {
  watchRememberedProfile,
  isInvalidProfileSyncSession, refreshProfileSyncSession, restoreProfileSyncSession, saveProfileSyncSession,
} from './profileSyncSession';

const previous = {
  account: 'fixture-account', email: 'lifter@example.test', token: 'access-before', refreshToken: 'refresh-before',
};
const refreshed = { account: previous.account, token: 'access-after', refreshToken: 'refresh-after' };

function credentialStore() {
  let saved;
  return {
    loadCredential: vi.fn(async () => ({ credential: saved })),
    saveCredential: vi.fn(async ({ credential }) => { saved = credential; }),
    clearCredential: vi.fn(async () => { saved = undefined; }),
  };
}

test('remembered sign-in restores after restart and stores the rotated refresh token only', async () => {
  const store = credentialStore();
  await saveProfileSyncSession(store, previous);
  const service = { refreshSession: vi.fn(async () => refreshed) };

  await expect(restoreProfileSyncSession({ store, service, account: previous.account })).resolves.toEqual({
    ...refreshed, email: previous.email, remembered: true,
  });
  expect(service.refreshSession).toHaveBeenCalledWith(previous.refreshToken);
  const { credential } = await store.loadCredential();
  expect(JSON.parse(credential)).toEqual({
    account: previous.account, email: previous.email, refreshToken: refreshed.refreshToken,
  });
});

test('connection loss keeps a saved session for the next attempt', async () => {
  const store = credentialStore();
  await saveProfileSyncSession(store, previous);
  const offline = new TypeError('Failed to fetch');
  const service = { refreshSession: vi.fn().mockRejectedValueOnce(offline).mockResolvedValueOnce(refreshed) };
  const options = { store, service, account: previous.account };

  await expect(restoreProfileSyncSession(options)).rejects.toBe(offline);
  expect(store.clearCredential).not.toHaveBeenCalled();
  expect(store.saveCredential).toHaveBeenCalledTimes(1);
  await expect(restoreProfileSyncSession(options)).resolves.toMatchObject(refreshed);
  expect(service.refreshSession).toHaveBeenNthCalledWith(2, previous.refreshToken);
});

test('a different account cannot restore a credential and an unsigned session stays empty', async () => {
  const store = credentialStore();
  await saveProfileSyncSession(store, previous);
  const service = { refreshSession: vi.fn() };
  const options = { store, service, account: 'other-account' };

  await expect(restoreProfileSyncSession(options)).resolves.toBeNull();
  expect(store.clearCredential).toHaveBeenCalledOnce();
  await expect(restoreProfileSyncSession(options)).resolves.toBeNull();
  expect(service.refreshSession).not.toHaveBeenCalled();
});

test('a saved token is never transmitted to a different configured project', async () => {
  const store = credentialStore();
  await saveProfileSyncSession(store, previous, 'https://first.example.test');
  const service = { sessionIssuer: 'https://second.example.test', refreshSession: vi.fn() };
  await expect(restoreProfileSyncSession({ store, service, account: previous.account })).resolves.toBeNull();
  expect(service.refreshSession).not.toHaveBeenCalled();
  expect(store.clearCredential).toHaveBeenCalledOnce();
});

test('only an expired or expiring access token refreshes during an active session', async () => {
  const service = { refreshSession: vi.fn(async () => refreshed) };
  const valid = { ...previous, expiresAt: Date.now() + 120000 };
  await expect(refreshProfileSyncSession({ service, session: valid })).resolves.toBe(valid);
  expect(service.refreshSession).not.toHaveBeenCalled();
  await expect(refreshProfileSyncSession({ service, session: { ...valid, expiresAt: 0 } })).resolves.toMatchObject(refreshed);
  expect(service.refreshSession).toHaveBeenCalledOnce();
  expect(isInvalidProfileSyncSession({ status: 400, code: 'refresh_token_not_found' })).toBe(true);
  expect(isInvalidProfileSyncSession({ status: 503 })).toBe(false);
});

test('opening the account during reconnect shares one refresh token rotation', async () => {
  const store = credentialStore();
  await saveProfileSyncSession(store, previous);
  const service = { refreshSession: vi.fn(async () => refreshed) };
  const options = { store, service, account: previous.account };
  const [automatic, manual] = await Promise.all([restoreProfileSyncSession(options), restoreProfileSyncSession(options)]);
  expect(automatic).toEqual(manual);
  expect(service.refreshSession).toHaveBeenCalledTimes(1);
  expect(JSON.parse((await store.loadCredential()).credential).refreshToken).toBe(refreshed.refreshToken);
});

describe('automatic sign-in after an offline restart', () => {
  let stop;
  afterEach(() => {
    stop?.();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  async function setup() {
    vi.useFakeTimers();
    const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    const store = credentialStore();
    await saveProfileSyncSession(store, previous);
    const service = { refreshSession: vi.fn(async () => refreshed) };
    const storage = { getItem: vi.fn(() => JSON.stringify({ enabled: true, account: previous.account })) };
    const onRestore = vi.fn();
    const onFailure = vi.fn();
    stop = watchRememberedProfile({ storage, store, service, onRestore, onFailure });
    await vi.advanceTimersByTimeAsync(0);
    expect(store.loadCredential).not.toHaveBeenCalled();
    online.mockReturnValue(true);
    return { service, storage, onRestore, onFailure };
  }

  test('recovers immediately on reconnect, even with simultaneous focus', async () => {
    const { service, onRestore } = await setup();
    window.dispatchEvent(new Event('online'));
    window.dispatchEvent(new Event('focus'));
    await vi.advanceTimersByTimeAsync(0);
    expect(onRestore).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(60000);
    expect(service.refreshSession).toHaveBeenCalledTimes(1);
  });

  test('reconnection and native resume before visibility restore the session only once', async () => {
    const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
    const { service, onRestore } = await setup();
    window.dispatchEvent(new Event('online'));
    window.dispatchEvent(new Event('kelani-app-resumed'));
    await vi.advanceTimersByTimeAsync(0);
    expect(service.refreshSession).not.toHaveBeenCalled();
    hidden.mockReturnValue(false);
    document.dispatchEvent(new Event('visibilitychange'));
    window.dispatchEvent(new Event('focus'));
    await vi.advanceTimersByTimeAsync(0);
    expect(onRestore).toHaveBeenCalledOnce();
    await vi.advanceTimersByTimeAsync(60000);
    expect(service.refreshSession).toHaveBeenCalledOnce();
  });

  test('native resume restores a hidden offline start without a browser event', async () => {
    const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
    const { service, onRestore } = await setup();
    await vi.advanceTimersByTimeAsync(30000);
    expect(service.refreshSession).not.toHaveBeenCalled();
    hidden.mockReturnValue(false);
    window.dispatchEvent(new Event('kelani-app-resumed'));
    await vi.advanceTimersByTimeAsync(0);
    expect(onRestore).toHaveBeenCalledOnce();
    window.dispatchEvent(new Event('kelani-app-resumed'));
    await vi.advanceTimersByTimeAsync(30000);
    expect(service.refreshSession).toHaveBeenCalledOnce();
  });

  test('an online signal during a failed refresh gives one immediate retry', async () => {
    const { service, onRestore } = await setup();
    let fail;
    service.refreshSession.mockReturnValueOnce(new Promise((_, reject) => { fail = reject; }));
    window.dispatchEvent(new Event('online'));
    await vi.advanceTimersByTimeAsync(0);
    window.dispatchEvent(new Event('online'));
    window.dispatchEvent(new Event('online'));
    expect(service.refreshSession).toHaveBeenCalledOnce();
    fail(new TypeError('offline'));
    await vi.advanceTimersByTimeAsync(1);
    expect(onRestore).toHaveBeenCalledOnce();
    expect(service.refreshSession).toHaveBeenCalledTimes(2);
  });

  test('detects missed online events and retries an early network failure without a tap', async () => {
    const { service, onRestore, onFailure } = await setup();
    service.refreshSession.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    await vi.advanceTimersByTimeAsync(5999);
    expect(service.refreshSession).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(onRestore).toHaveBeenCalledTimes(1);
    expect(onFailure).not.toHaveBeenCalled();
  });

  test('does not retry expired credentials on a timer', async () => {
    const { service, onFailure } = await setup();
    service.refreshSession.mockRejectedValueOnce({ code: 'session_expired', status: 401 });
    await vi.advanceTimersByTimeAsync(60000);
    expect(service.refreshSession).toHaveBeenCalledTimes(1);
    expect(onFailure).toHaveBeenCalledTimes(1);
  });

  test('turning sync off cancels the pending retry', async () => {
    const { service, storage, onRestore } = await setup();
    service.refreshSession.mockRejectedValueOnce({ status: 503 });
    await vi.advanceTimersByTimeAsync(3000);
    storage.getItem.mockReturnValue(null);
    await vi.advanceTimersByTimeAsync(30000);
    expect(service.refreshSession).toHaveBeenCalledTimes(1);
    expect(onRestore).not.toHaveBeenCalled();
  });
});
