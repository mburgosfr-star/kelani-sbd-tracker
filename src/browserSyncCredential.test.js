// @vitest-environment node
import { webcrypto } from 'node:crypto';
import { createBrowserCredentialStore } from './browserSyncCredential';
import { saveProfileSyncSession, restoreProfileSyncSession } from './profileSyncSession';

test('a fresh browser store restores the account with a non-exportable key, rotates and forgets it', async () => {
  const db = new Map();
  const access = async op => op({ count: () => db.size, put: (v,k) => db.set(k,structuredClone(v)),
    get: k => db.get(k), delete: k => db.delete(k) });
  const first = createBrowserCredentialStore(webcrypto, access);
  expect(await first.available()).toBe(true);
  await saveProfileSyncSession(first, {account:'a', email:'a@example.test', refreshToken:'first'}, 'example');
  expect(db.get('current').key.extractable).toBe(false);
  expect(Object.keys(db.get('current'))).toEqual(['key','iv','data']);
  const next = createBrowserCredentialStore(webcrypto, access);
  const service = {sessionIssuer:'example',refreshSession:vi.fn(async () => ({account:'a',refreshToken:'second'}))};
  expect(await restoreProfileSyncSession({store:next,service,account:'a'})).toMatchObject({remembered:true});
  expect(service.refreshSession).toHaveBeenCalledWith('first');
  expect(JSON.parse((await first.loadCredential()).credential).refreshToken).toBe('second');
  await next.clearCredential();
  expect(await first.loadCredential()).toEqual({});
});
