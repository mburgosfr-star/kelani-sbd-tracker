import { render } from '@testing-library/react';
import { checkRecovery } from '../.github/ios-recovery.mjs';
import App from './App';
import { exercise } from '../.github/ios-smoke.mjs';

test('simulator flow restores the first set after a fresh mount', async () => {
  localStorage.clear();
  let credential = '';
  const invoke = async (method, options) => {
    if (method === 'loadCredential') return { credential };
    if (method === 'saveCredential') credential = options.credential;
    else if (method === 'clearCredential') credential = '';
    else throw new Error('Unexpected Keychain operation');
  };
  const view = render(<App />);
  expect(await exercise(invoke)).toBe('Workout started');
  expect(credential).toBeTruthy();
  const files = new Map();
  const io = {
    write: async (path, json) => files.set(path, json),
    read: async path => files.get(path),
  };
  await checkRecovery(false, io);
  view.unmount();
  render(<App />);
  expect(await exercise(invoke)).toBe('Progress restored');
  expect(credential).toBe('');
  await checkRecovery(true, io);
  await expect(checkRecovery(true, { read: async () => '{}' })).rejects.toThrow('Invalid simulator backup');
}, 45000);
