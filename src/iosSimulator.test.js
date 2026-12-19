import { render } from '@testing-library/react';
import App from './App';
import { exercise } from '../.github/ios-smoke.mjs';

test('simulator flow restores the first set after a fresh mount', async () => {
  localStorage.clear();
  const view = render(<App />);
  expect(await exercise()).toBe('Workout started');
  view.unmount();
  render(<App />);
  expect(await exercise()).toBe('Progress restored');
}, 45000);
