import { createProfileSyncService } from './profileSyncService';

const origin = 'https://fictional.supabase.co';
const key = 'sb_publishable_fixture';

test('starting offline or creating a configured service makes no sync request', () => {
  const fetcher = vi.fn();
  expect(createProfileSyncService(undefined, undefined, fetcher)).toBeNull();
  expect(createProfileSyncService(origin, key, fetcher)).toHaveProperty('requestCode');
  expect(() => createProfileSyncService(origin, undefined, fetcher)).toThrow();
  expect(() => createProfileSyncService(origin + '/other', key, fetcher)).toThrow();
  expect(fetcher).not.toHaveBeenCalled();
});

test('only the verified account session authenticates the profile request', async () => {
  const replies = [{}, { user: { id: 'account' }, access_token: 'fixture-token' }, { revision: 0, mode: 'empty' }];
  const fetcher = vi.fn(async () => ({ ok: true, json: async () => replies.shift() }));
  const service = createProfileSyncService(origin, key, fetcher);
  await service.requestCode('lifter@example.test');
  const session = await service.verifyCode('lifter@example.test', '123456');
  expect(await service.readInitialProfile(session)).toBeNull();
  const [request, verify, read] = fetcher.mock.calls;
  expect(request[0]).toBe(origin + '/auth/v1/otp');
  expect(JSON.parse(request[1].body)).toEqual({ email: 'lifter@example.test', create_user: false });
  expect(verify[0]).toBe(origin + '/auth/v1/verify');
  expect(request[1].headers.Authorization).toBeUndefined();
  expect(verify[1].headers.Authorization).toBeUndefined();
  expect(read[1].headers.Authorization).toBe('Bearer fixture-token');
  expect(JSON.parse(read[1].body)).toMatchObject({ p_account: 'account', p_action: 'read' });
});

test('only explicit registration permits a new email account to be created', async () => {
  const fetcher = vi.fn(async () => ({ ok: true, json: async () => ({}) }));
  const service = createProfileSyncService(origin, key, fetcher);
  await service.requestRegistrationCode('new@example.test');
  expect(fetcher).toHaveBeenCalledTimes(1);
  const [url, options] = fetcher.mock.calls[0];
  expect(url).toBe(origin + '/auth/v1/otp');
  expect(JSON.parse(options.body)).toEqual({ email: 'new@example.test', create_user: true });
});

test('refresh rotates the session and logout scopes the request to this device', async () => {
  const fetcher = vi.fn()
    .mockResolvedValueOnce({ ok: true, json: async () => ({
      user: { id: 'account' }, access_token: 'access-new', refresh_token: 'refresh-new', expires_at: 12345,
    }) })
    .mockResolvedValueOnce({ ok: true, status: 204 });
  const service = createProfileSyncService(origin, key, fetcher);
  const session = await service.refreshSession('refresh-before');
  expect(session).toEqual({ account: 'account', token: 'access-new', refreshToken: 'refresh-new', expiresAt: 12345000 });
  await expect(service.signOutDevice(session.token)).resolves.toBeNull();

  const [[refreshUrl, refresh], [logoutUrl, logout]] = fetcher.mock.calls;
  expect(refreshUrl).toBe(origin + '/auth/v1/token?grant_type=refresh_token');
  expect(JSON.parse(refresh.body)).toEqual({ refresh_token: 'refresh-before' });
  expect(logoutUrl).toBe(origin + '/auth/v1/logout?scope=local');
  expect(logout.headers.Authorization).toBe('Bearer access-new');
});

test('an unchanged revision reuses the downloaded profile and a newer revision replaces it', async () => {
  const page = (revision, items) => ({ revision, items, next: null, mode: 'records' });
  const profile = language => ({ key: 'profile', value: { language } });
  const replies = [page(1, [profile('nl')]), page(1, []), page(2, [profile('en')])];
  const fetcher = vi.fn(async () => ({ ok: true, json: async () => replies.shift() }));
  const service = createProfileSyncService(origin, key, fetcher);
  const session = { account: 'account', token: 'fixture-token' };

  const first = await service.readInitialProfile(session);
  expect(first.profile.language).toBe('nl');
  expect(await service.readInitialProfile(session)).toBe(first);
  expect(await service.readInitialProfile(session)).toMatchObject({
    revision: 2, profile: { language: 'en' },
  });
  expect(JSON.parse(fetcher.mock.calls[1][1].body).p_since).toBe(1);
});

test('only the closed registration response maps to signup_disabled', async () => {
  const fetcher = vi.fn(async () => ({
    ok: false, status: 403,
    json: async () => ({ error_code: 'unknown', msg: 'Registration is closed.' }),
  }));
  const service = createProfileSyncService(origin, key, fetcher);
  await expect(service.requestRegistrationCode('new@example.test')).rejects.toMatchObject({ code: 'signup_disabled' });
  await expect(service.requestCode('existing@example.test')).rejects.toMatchObject({ code: 'unknown' });
  fetcher.mockResolvedValueOnce({ ok: false, status: 403, json: async () => ({ error_code: 'forbidden' }) });
  await expect(service.requestRegistrationCode('new@example.test')).rejects.toMatchObject({ code: 'forbidden' });
});

test.each(['fetch', 'body'])('a stalled %s cannot deliver stale profile data after retry', async stage => {
  vi.useFakeTimers();
  try {
    let finish;
    const stalled = new Promise(resolve => { finish = resolve; });
    const lateRead = vi.fn(() => stalled);
    const fetcher = vi.fn()
      .mockImplementationOnce(() => stage === 'fetch' ? stalled : { ok: true, json: lateRead })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ revision: 0, mode: 'empty' }) });
    const service = createProfileSyncService(origin, key, fetcher);
    const session = { account: 'account', token: 'fixture' };
    const apply = vi.fn();
    const first = service.readInitialProfile(session).then(apply);
    const expired = expect(first).rejects.toMatchObject({ name: 'TimeoutError' });
    await vi.advanceTimersByTimeAsync(10000);
    await expired;
    expect(fetcher.mock.calls[0][1].signal.aborted).toBe(true);
    await expect(service.readInitialProfile(session)).resolves.toBeNull();
    finish(stage === 'fetch' ? { ok: true, json: lateRead } : { revision: 1 });
    await vi.advanceTimersByTimeAsync(1);
    expect(apply).not.toHaveBeenCalled();
    expect(lateRead).toHaveBeenCalledTimes(stage === 'fetch' ? 0 : 1);
    expect(vi.getTimerCount()).toBe(0);
  } finally {
    vi.useRealTimers();
  }
});
