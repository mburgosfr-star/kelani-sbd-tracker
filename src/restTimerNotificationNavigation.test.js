import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, vi } from 'vitest';
import App from './App';
import { translations } from './translations';

const files = vi.hoisted(() => new Map());
const native = vi.hoisted(() => ({ callback: null, backCallback: null, appStateCallback: null, retained: null, remove: vi.fn() }));

vi.mock('@capacitor/core', async importOriginal => {
  const actual = await importOriginal();
  return {
    ...actual,
    Capacitor: { ...actual.Capacitor, isNativePlatform: () => true },
    registerPlugin: name => name === 'RestTimerAlarm' ? {
      addListener: async (event, callback) => {
        expect(event).toBe('notificationTapped');
        native.callback = callback;
        if (native.retained) {
          const retained = native.retained;
          native.retained = null;
          callback(retained);
        }
        return { remove: native.remove };
      },
      ensureChannel: async () => {},
      getPending: async () => ({ pending: false }),
      schedule: async () => ({ scheduled: true }),
      cancel: async () => {},
    } : actual.registerPlugin(name),
  };
});
vi.mock('@capacitor/app', () => ({ App: {
  addListener: async (event, callback) => {
    if (event === 'backButton') native.backCallback = callback;
    if (event === 'appStateChange') native.appStateCallback = callback;
    return { remove: vi.fn() };
  },
  getInfo: async () => ({ version: '2.0.47', build: '147' }),
} }));
vi.mock('./calendarNative', () => ({ isNativeCalendarAvailable: () => false }));
vi.mock('@capacitor/filesystem', async importOriginal => ({
  ...await importOriginal(),
  Filesystem: {
    async getUri({ path }) { return { uri: `file:///${path}` }; },
    async writeFile({ path, data }) { files.set(path, data); return { uri: path }; },
    async readFile({ path }) {
      if (!files.has(path)) throw Object.assign(new Error('Missing file'), { code: 'ENOENT' });
      return { data: files.get(path) };
    },
    async rename({ from, to }) {
      if (!files.has(from)) throw new Error('Missing source file');
      files.set(to, files.get(from));
      files.delete(from);
    },
    async deleteFile({ path }) { files.delete(path); },
    async readdir({ path }) {
      const prefix = path + '/';
      return { files: [...files.keys()].filter(key => key.startsWith(prefix)).map(key => ({ name: key.slice(prefix.length) })) };
    },
  },
}));

const navigationKey = 'kelani-sbd-tracker-navigation-state';
const dataKey = 'kel-powerlifting-user-data-v1';

beforeEach(() => {
  files.clear();
  native.callback = null;
  native.appStateCallback = null;
  native.retained = null;
  native.remove.mockClear();
  localStorage.clear();
  localStorage.setItem(dataKey, JSON.stringify({
    version: 1, trainingModel: 'classic', currentCycle: 1,
    prs: { Squat: 100, Bench: 75, Deadlift: 125 }, history: [],
    showWhatsNewAfterUpdates: false,
  }));
  localStorage.setItem(navigationKey, JSON.stringify({ screen: 'settings', selectedIndex: 5 }));
});

afterEach(() => {
  vi.restoreAllMocks();
});

function expectCurrentWorkout() {
  expect(JSON.parse(localStorage.getItem(navigationKey))).toEqual({ screen: 'current', selectedIndex: 0 });
}

test('tapping an expired rest alert opens the current Workout from Settings and dismisses Calendar', async () => {
  render(<App />);
  fireEvent.click(await screen.findByRole('button', { name: 'Calendar' }, { timeout: 3000 }));
  expect(screen.getByRole('button', { name: 'Close' })).toBeInTheDocument();
  await act(async () => { native.callback({ id: 1208 }); });
  await waitFor(expectCurrentWorkout);
  expect(screen.queryByRole('button', { name: 'Close' })).not.toBeInTheDocument();
  expect(JSON.parse(localStorage.getItem(dataKey)).history).toEqual([]);
});

test('a retained cold-start rest alert overrides restored Settings after loading the profile', async () => {
  native.retained = { id: 1208 };
  const view = render(<App />);
  await waitFor(expectCurrentWorkout);
  await screen.findByRole('button', { name: 'Workout' }, { timeout: 3000 });
  view.unmount();
  expect(native.remove).toHaveBeenCalled();
  expect(native.retained).toBeNull();
});

test('the diagnostic alert does not navigate away from Settings', async () => {
  render(<App />);
  await screen.findByRole('button', { name: 'Calendar' }, { timeout: 3000 });
  await act(async () => { native.callback({ id: 1209 }); });
  expect(JSON.parse(localStorage.getItem(navigationKey)).screen).toBe('settings');
});

test.each([true, false])('Android keeps the ready message when rest expires %s before backgrounding', async expiresBeforeBackground => {
  let now = Date.now();
  vi.spyOn(Date, 'now').mockImplementation(() => now);
  const timerKey = 'kelani-sbd-tracker-active-rest-timer';
  localStorage.setItem(timerKey, JSON.stringify({
    id: now,
    seconds: 60,
    endTime: now + 60_000,
    placement: { workoutNumber: 1, type: 'meetSet', liftIndex: 0, index: 0 },
  }));
  render(<App />);
  await screen.findByRole('button', { name: 'Workout' }, { timeout: 3000 });
  await waitFor(() => expect(native.appStateCallback).toBeTypeOf('function'));

  if (expiresBeforeBackground) {
    now += 61_000;
    fireEvent(document, new Event('visibilitychange'));
    expect(screen.getByText(translations.en.readyNextSet)).toBeInTheDocument();
  }
  await act(async () => native.appStateCallback({ isActive: false }));
  if (!expiresBeforeBackground) now += 61_000;
  await act(async () => {
    native.appStateCallback({ isActive: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  expect(localStorage.getItem(timerKey)).toBeNull();
  expect(screen.getByText(translations.en.readyNextSet)).toBeInTheDocument();

  // Repeated resume events must not consume the ready message either.
  await act(async () => native.appStateCallback({ isActive: true }));
  expect(screen.getByText(translations.en.readyNextSet)).toBeInTheDocument();
});


test('Android back cancels both cycle and delete confirmations without navigating or changing training data', async () => {
  render(<App />);
  fireEvent.click(await screen.findByRole('button', { name: 'New cycle', exact: true }, { timeout: 3000 }));
  expect(screen.getByRole('dialog', { name: translations.en.startNewCycleConfirmTitle })).toBeInTheDocument();
  const saved = localStorage.getItem(dataKey);
  await act(async () => { native.backCallback(); });
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(JSON.parse(localStorage.getItem(navigationKey)).screen).toBe('settings');
  expect(localStorage.getItem(dataKey)).toBe(saved);
  fireEvent.click(screen.getByRole('button', { name: 'Data & backups' }));
  fireEvent.click(screen.getByRole('button', { name: 'Delete all data' }));
  expect(screen.getByRole('heading', { name: translations.en.resetConfirmTitle })).toBeInTheDocument();
  await act(async () => { native.backCallback(); });
  expect(screen.queryByRole('heading', { name: translations.en.resetConfirmTitle })).not.toBeInTheDocument();
  expect(JSON.parse(localStorage.getItem(navigationKey)).screen).toBe('settings');
  expect(localStorage.getItem(dataKey)).toBe(saved);
});

test.each([false, true])('Android interruption preserves rest timing (paused: %s)', async paused => {
  let now = Date.now();
  vi.spyOn(Date, 'now').mockImplementation(() => now);
  const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(false);
  const timerKey = 'kelani-sbd-tracker-active-rest-timer';
  const timer = {
    id: now, seconds: 60, endTime: now + 60000,
    placement: { workoutNumber: 1, type: 'meetSet', liftIndex: 0, index: 0 },
  };
  localStorage.setItem(timerKey, JSON.stringify(timer));
  localStorage.setItem(navigationKey, JSON.stringify({ screen: 'current', selectedIndex: 0 }));
  render(<App />);
  const pause = await screen.findByRole('button', { name: translations.en.pauseRest }, { timeout: 5000 });
  if (paused) fireEvent.click(pause);
  hidden.mockReturnValue(true);
  await act(async () => {
    document.dispatchEvent(new Event('visibilitychange'));
    native.appStateCallback({ isActive: false });
  });
  now += paused ? 90000 : 23000;
  await act(async () => native.appStateCallback({ isActive: true }));
  hidden.mockReturnValue(false);
  await act(async () => {
    document.dispatchEvent(new Event('visibilitychange'));
    window.dispatchEvent(new Event('focus'));
  });
  expectCurrentWorkout();
  expect(screen.queryByText(translations.en.readyNextSet)).not.toBeInTheDocument();
  if (paused) {
    expect(JSON.parse(localStorage.getItem(timerKey)).pausedMs).toBe(60000);
    fireEvent.click(screen.getByRole('button', { name: translations.en.resumeRest }));
  }
  expect(JSON.parse(localStorage.getItem(timerKey)).endTime - now).toBe(paused ? 60000 : 37000);
  expect(screen.getByText(paused ? '1:00' : '0:37')).toBeVisible();
}, 10000);
