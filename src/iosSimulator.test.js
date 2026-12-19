import { render } from '@testing-library/react';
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
  view.unmount();
  render(<App />);
  expect(await exercise(invoke)).toBe('Progress restored');
  expect(credential).toBe('');
}, 45000);
