import { replaceLift } from './variantLoads';
import { webcrypto } from 'node:crypto';
import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import App, { storeImportedBackup, validateImportedBackup } from './App';
import ProfileSyncSection from './ProfileSyncSection';
import { translations } from './translations';
import { applyInitialProfileBasis, getProfileSyncErrorKey, PROFILE_SYNC_RECOVERY_KEY, readProfileSyncRecovery, resolveProfileSyncRecords, synchronizeInitialProfile } from './initialProfileSync';
import { readProfileSyncPreference } from './profileSyncSession';
import { PROFILE_KEY, PROFILE_SYNC_BASE_KEY, readProfile, replaceProfile, saveProfile } from './workoutPersistence';
import { calculatePrsFromHistory, getCompletedWorkoutCount } from './workoutHistoryStats';

if (!globalThis.crypto.subtle) {
  Object.defineProperty(globalThis.crypto, 'subtle', { configurable: true, value: webcrypto.subtle });
}

const fixtureEmail = 'kelani-pilot@example.test';
const maxes = { Squat: 100, Bench: 75, Deadlift: 125 };
const date = '25-11-2026';
const workoutSnapshot = {
  type: 'training', number: 1, completed: true, lifts: [
    { lift: 'Squat', sets: [{ reps: 3, weight: 60, done: true }] },
    { lift: 'Bench', sets: [{ reps: 3, weight: 50, done: true }] },
  ],
};

const fixture = {
  version: 1,
  trainingModel: 'smart',
  currentCycle: 1,
  prs: maxes,
  oneRMs: maxes,
  history: workoutSnapshot.lifts.map(({ lift }) => ({
    date, cycle: 1, workoutNumber: 1, lift, workoutSnapshot,
  })),
  bodyWeights: [{ date, cycle: 1, workoutNumber: 1, bodyWeight: 80.2 }],
  restTimeSeconds: 480,
  restDurations: { work: 240 },
  showWhatsNewAfterUpdates: false,
};

const validateProfile = profile => validateImportedBackup({ storageKey: PROFILE_KEY, data: profile });

function startedService() {
  let snapshot = null;
  let tokenCounter = 0;
  const accounts = new Map();
  function ensureSession(session) {
    if (accounts.get(session.token) !== session.account) throw new Error('Invalid session');
  }
  return {
    requestRegistrationCode: vi.fn(async email => { expect(email).toBe(fixtureEmail); }),
    requestCode: vi.fn(async email => { expect(email).toBe(fixtureEmail); }),
    verifyCode: vi.fn(async (email, code) => {
      expect(email).toBe(fixtureEmail);
      expect(code).toBe('123456');
      const session = { account: 'fixture-account', token: 'fixture-token-' + (++tokenCounter) };
      accounts.set(session.token, session.account);
      return session;
    }),
    seedInitialProfile: vi.fn(async (session, value) => {
      ensureSession(session);
      snapshot ??= JSON.parse(JSON.stringify(value));
      // Server serialization may change the order of named fields.
      return { profile: Object.fromEntries(Object.entries(snapshot.profile).reverse()), formatVersion: 1 };
    }),
    readInitialProfile: vi.fn(async session => {
      ensureSession(session);
      return snapshot;
    }),
  };
}

async function signIn(dialog, action = 'Send sign-in code') {
  const enable = within(dialog).getByRole('checkbox', { name: 'Enable sync' });
  if (!enable.checked) fireEvent.click(enable);
  await within(dialog).findByLabelText('Email address');
  fireEvent.change(within(dialog).getByLabelText('Email address'), { target: { value: fixtureEmail } });
  fireEvent.click(within(dialog).getByRole('button', { name: action }));
  fireEvent.change(await within(dialog).findByLabelText('One-time code'), { target: { value: '123456' } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Sign in' }));
  return within(dialog).findByRole('button', { name: 'Sync your profile' });
}

afterEach(() => {
  cleanup();
  localStorage.clear();
});

test('the ordinary App transfers an existing profile into empty onboarding after separate opt-ins', async () => {
  const service = startedService();
  localStorage.clear();
  localStorage.setItem('language', 'en');
  replaceProfile(localStorage, fixture);
  const source = render(<App syncService={service} />);
  fireEvent.click(await screen.findByRole('button', { name: 'Settings' }, { timeout: 3500 }));
  fireEvent.click(screen.getByRole('button', { name: 'Kelani Account' }));
  let sourceDialog = screen.getByRole('dialog', { name: 'Kelani Account' });

  expect(within(sourceDialog).getByRole('checkbox', { name: 'Enable sync' })).not.toBeChecked();
  expect(within(sourceDialog).queryByLabelText('Email address')).not.toBeInTheDocument();
  expect(service.requestCode).not.toHaveBeenCalled();
  expect(service.readInitialProfile).not.toHaveBeenCalled();

  const before = readProfile(localStorage);
  const sourceSync = await signIn(sourceDialog, 'Create account');
  expect(within(sourceDialog).getByRole('checkbox', { name: translations.en.syncOpenWorkouts })).not.toBeChecked();
  expect(service.requestRegistrationCode).toHaveBeenCalledWith(fixtureEmail);
  expect(service.requestCode).not.toHaveBeenCalled();
  expect(service.readInitialProfile).not.toHaveBeenCalled();
  expect(service.seedInitialProfile).not.toHaveBeenCalled();
  expect(readProfile(localStorage)).toEqual(before);
  fireEvent.click(sourceSync);
  await within(sourceDialog).findByText(translations.en.profileSyncUploaded);
  expect(readProfile(localStorage)).toEqual(before);
  expect(service.seedInitialProfile.mock.calls[0][1].profile).toMatchObject({
    history: fixture.history,
    bodyWeights: [{ bodyWeight: 80.2 }],
  });
  for (const key of ['inProgress', 'restTimeSeconds', 'calendarIntegration']) {
    expect(service.seedInitialProfile.mock.calls[0][1].profile).not.toHaveProperty(key);
  }
  fireEvent.click(within(sourceDialog).getByRole('button', { name: 'Close' }));
  fireEvent.click(screen.getByRole('button', { name: 'Dashboard' }));
  fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
  fireEvent.click(screen.getByRole('button', { name: 'Kelani Account' }));
  sourceDialog = screen.getByRole('dialog', { name: 'Kelani Account' });
  fireEvent.click(within(sourceDialog).getByRole('button', { name: 'Sync your profile' }));
  await within(sourceDialog).findByText(translations.en.profileSyncUploaded);
  expect(service.requestRegistrationCode).toHaveBeenCalledTimes(1);
  expect(service.seedInitialProfile).toHaveBeenCalledTimes(1);
  fireEvent.click(within(sourceDialog).getByRole('checkbox', { name: 'Enable sync' }));
  expect(within(sourceDialog).queryByRole('button', { name: 'Sync your profile' })).not.toBeInTheDocument();
  expect(service.seedInitialProfile).toHaveBeenCalledTimes(1);
  expect(readProfile(localStorage)).toEqual(before);

  source.unmount();
  const readsBeforeRestart = service.readInitialProfile.mock.calls.length;
  const restarted = render(<App syncService={service} />);
  fireEvent.click(await screen.findByRole('button', { name: 'Settings' }, { timeout: 3500 }));
  fireEvent.click(screen.getByRole('button', { name: 'Kelani Account' }));
  const restartedDialog = screen.getByRole('dialog', { name: 'Kelani Account' });
  expect(within(restartedDialog).getByRole('checkbox', { name: 'Enable sync' })).not.toBeChecked();
  expect(service.readInitialProfile).toHaveBeenCalledTimes(readsBeforeRestart);
  expect(service.seedInitialProfile).toHaveBeenCalledTimes(1);
  expect(readProfile(localStorage)).toMatchObject({
    history: before.history, bodyWeights: before.bodyWeights, oneRMs: before.oneRMs,
    prs: before.prs, restTimeSeconds: before.restTimeSeconds,
  });
  restarted.unmount();
  localStorage.clear();
  localStorage.setItem('language', 'en');
  render(<App syncService={service} />);
  fireEvent.click(await screen.findByRole('button', { name: 'Sign in' }, { timeout: 3500 }));
  const targetDialog = screen.getByRole('dialog', { name: 'Sign in' });
  expect(readProfile(localStorage)).toBeNull();
  expect(readProfileSyncPreference(localStorage).enabled).toBe(false);
  fireEvent.change(within(targetDialog).getByLabelText('Email address'), { target: { value: fixtureEmail } });
  fireEvent.click(within(targetDialog).getByRole('button', { name: 'Send sign-in code' }));
  fireEvent.change(await within(targetDialog).findByLabelText('One-time code'), { target: { value: '123456' } });
  fireEvent.click(within(targetDialog).getByRole('button', { name: 'Sign in' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Sync your profile' }));
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Kelani Account' })).not.toBeInTheDocument());
  await screen.findByRole('button', { name: 'Settings' });
  const restored = readProfile(localStorage);
  expect(getCompletedWorkoutCount(restored.history, 1)).toBe(1);
  expect(restored.history.map(row => row.lift)).toEqual(['Squat', 'Bench']);
  expect(restored.bodyWeights).toMatchObject([{ bodyWeight: 80.2 }]);
  expect(restored.restDurations).toEqual({ work: 240 });
  expect(restored.restTimeSeconds).not.toBe(fixture.restTimeSeconds);
  expect(service.readInitialProfile.mock.calls.at(-1)[0].token).not.toBe(service.seedInitialProfile.mock.calls[0][0].token);
  expect(Object.values(localStorage).join(' ')).not.toMatch(/fixture-token/);
}, 12000);

test('a profile which appeared locally during the download is kept', async () => {
  localStorage.clear();
  const service = {
    async readInitialProfile() {
      replaceProfile(localStorage, fixture);
      return { formatVersion: 1, profile: { ...fixture, history: [] } };
    },
  };
  await expect(synchronizeInitialProfile({ storage: localStorage, session: {}, service, validateProfile }))
    .resolves.toBe('conflict');
  expect(readProfile(localStorage)).toEqual(fixture);
});

test('a malformed download or a conflicting remote profile preserves local storage', async () => {
  localStorage.clear();
  const service = {
    readInitialProfile: vi.fn()
      .mockResolvedValueOnce({ formatVersion: 2, profile: fixture })
      .mockResolvedValueOnce({ formatVersion: 1, profile: { ...fixture, history: [] } }),
    seedInitialProfile: vi.fn(),
  };
  const options = { storage: localStorage, session: {}, service, validateProfile };
  await expect(synchronizeInitialProfile(options)).rejects.toThrow(/Invalid initial sync profile/);
  expect(readProfile(localStorage)).toBeNull();
  replaceProfile(localStorage, fixture);
  await expect(synchronizeInitialProfile(options)).resolves.toBe('conflict');
  expect(service.seedInitialProfile).not.toHaveBeenCalled();
  expect(readProfile(localStorage)).toEqual(fixture);
});

test('an account created on another device during seeding is offered for comparison', async () => {
  replaceProfile(localStorage, fixture);
  const onConflict = vi.fn();
  const service = {
    readInitialProfile: vi.fn(async () => null),
    seedInitialProfile: vi.fn(async () => ({
      formatVersion: 1, profile: { ...fixture, currentCycle: 2, history: [] },
    })),
  };
  const options = { storage: localStorage, session: {}, service, validateProfile, onConflict };

  await expect(synchronizeInitialProfile(options)).resolves.toBe('conflict');
  expect(onConflict).toHaveBeenCalledWith(expect.objectContaining({
    requiresBasisChoice: true,
    profiles: {
      account: { cycle: 2, workouts: 0, weighings: 1, lastWorkoutDate: null },
      device: { cycle: 1, workouts: 1, weighings: 1, lastWorkoutDate: '2026-11-25' },
    },
  }), expect.objectContaining({ local: fixture }));
  expect(readProfile(localStorage)).toEqual(fixture);
});

test('two populated profiles can be reviewed and a basis selected without changing either copy', async () => {
  const service = startedService();
  const cloud = { ...fixture, currentCycle: 5 };
  const localDate = '12-9-2025';
  const device = {
    ...fixture, currentCycle: 3,
    history: fixture.history.map(row => ({ ...row, date: localDate, cycle: 3 })),
    bodyWeights: [{ date: localDate, cycle: 3, workoutNumber: 1, bodyWeight: 76 }],
  };
  const session = await service.verifyCode(fixtureEmail, '123456');
  const cloudSnapshot = await service.seedInitialProfile(session, { formatVersion: 1, profile: cloud });
  service.seedInitialProfile.mockClear();

  localStorage.setItem('language', 'en');
  replaceProfile(localStorage, device);
  render(<App syncService={service} />);
  fireEvent.click(await screen.findByRole('button', { name: 'Settings' }, { timeout: 3500 }));
  fireEvent.click(screen.getByRole('button', { name: 'Kelani Account' }));
  const dialog = screen.getByRole('dialog', { name: 'Kelani Account' });

  const sync = await signIn(dialog);
  const localBefore = readProfile(localStorage);
  fireEvent.click(sync);
  const review = await within(dialog).findByRole('region', { name: 'Compare Your Profiles' });
  expect(within(review).getByText(/Cycle 5 · Workouts: 1 · Weigh-ins: 1.*Last workout: Nov 25, 2026/)).toBeInTheDocument();
  expect(within(review).getByText(/Cycle 3 · Workouts: 1 · Weigh-ins: 1.*Last workout: Sep 12, 2025/)).toBeInTheDocument();

  const accountChoice = within(review).getByRole('radio', { name: /Account profile/ });
  const deviceChoice = within(review).getByRole('radio', { name: /Profile on this device/ });
  expect(accountChoice).not.toBeChecked();
  expect(deviceChoice).not.toBeChecked();
  fireEvent.click(accountChoice);
  expect(accountChoice).toBeChecked();
  fireEvent.click(deviceChoice);
  expect(deviceChoice).toBeChecked();
  expect(accountChoice).not.toBeChecked();

  expect(service.seedInitialProfile).not.toHaveBeenCalled();
  expect(readProfile(localStorage)).toEqual(localBefore);
  expect(await service.readInitialProfile(session)).toEqual(cloudSnapshot);
}, 12000);

test('the App only replaces the account after an explicit second confirmation', async () => {
  localStorage.setItem('language', 'en');
  replaceProfile(localStorage, fixture);
  const service = startedService();
  let account = { formatVersion: 1, profile: { ...fixture, currentCycle: 7 } };
  service.readInitialProfile.mockImplementation(async () => account);
  service.replaceInitialProfile = vi.fn(async (_session, { expected, replacement }) => {
    expect(expected).toEqual(account);
    account = replacement;
    return { applied: true, snapshot: account };
  });

  render(<App syncService={service} />);
  fireEvent.click(await screen.findByRole('button', { name: 'Settings' }, { timeout: 3500 }));
  fireEvent.click(screen.getByRole('button', { name: 'Kelani Account' }));
  const dialog = screen.getByRole('dialog', { name: 'Kelani Account' });
  fireEvent.click(await signIn(dialog));

  const review = await within(dialog).findByRole('region', { name: 'Compare Your Profiles' });
  const reviewButton = within(review).getByRole('button', { name: 'Review your choice' });
  expect(reviewButton).toBeDisabled();
  fireEvent.click(within(review).getByRole('radio', { name: /Account profile/ }));
  fireEvent.click(reviewButton);
  expect(within(review).getByText(/account profile will become active/)).toBeInTheDocument();
  fireEvent.click(within(review).getByRole('button', { name: 'Cancel' }));
  expect(service.replaceInitialProfile).not.toHaveBeenCalled();
  expect(within(review).getByRole('radio', { name: /Account profile/ })).not.toBeChecked();

  fireEvent.click(within(review).getByRole('radio', { name: /Profile on this device/ }));
  fireEvent.click(within(review).getByRole('button', { name: 'Review your choice' }));
  expect(service.replaceInitialProfile).not.toHaveBeenCalled();
  fireEvent.click(within(review).getByRole('button', { name: 'Confirm your choice' }));

  await within(dialog).findByText('This device’s profile is now in your account.');
  expect(service.replaceInitialProfile).toHaveBeenCalledTimes(1);
  expect(account.profile.currentCycle).toBe(1);
  const copies = within(dialog).getByRole('combobox', { name: 'Recovery Copies' });
  expect(within(copies).getByRole('option', { name: /Account profile/ })).toBeInTheDocument();
  expect(within(dialog).getByRole('button', { name: 'Download copy' })).toBeInTheDocument();
}, 12000);

test('the App loads the chosen account profile and exports the former local profile as a restorable backup', async () => {
  localStorage.setItem('language', 'en');
  replaceProfile(localStorage, fixture);
  const service = startedService();
  const account = { formatVersion: 1, profile: { ...fixture, currentCycle: 7 } };
  service.readInitialProfile.mockResolvedValue(account);
  service.replaceInitialProfile = vi.fn();

  render(<App syncService={service} />);
  const openAccount = async () => {
    fireEvent.click(await screen.findByRole('button', { name: 'Settings' }, { timeout: 3500 }));
    fireEvent.click(screen.getByRole('button', { name: 'Kelani Account' }));
    return screen.getByRole('dialog', { name: 'Kelani Account' });
  };
  const dialog = await openAccount();
  const sync = await signIn(dialog);
  const before = readProfile(localStorage);
  fireEvent.click(sync);
  const review = await within(dialog).findByRole('region', { name: 'Compare Your Profiles' });
  fireEvent.click(within(review).getByRole('radio', { name: /Account profile/ }));
  fireEvent.click(within(review).getByRole('button', { name: 'Review your choice' }));
  fireEvent.click(within(review).getByRole('button', { name: 'Confirm your choice' }));

  await waitFor(() => expect(readProfile(localStorage).currentCycle).toBe(7));
  expect(readProfile(localStorage).restTimeSeconds).toBe(before.restTimeSeconds);
  expect(service.replaceInitialProfile).not.toHaveBeenCalled();
  expect(readProfileSyncRecovery(localStorage, 'fixture-account')).toEqual([
    expect.objectContaining({ side: 'device', profile: before }),
  ]);

  const recoveryDialog = screen.queryByRole('dialog', { name: 'Kelani Account' }) ?? await openAccount();
  if (!within(recoveryDialog).queryByRole('button', { name: 'Download copy' })) {
    await signIn(recoveryDialog);
  }
  const exportButton = await within(recoveryDialog).findByRole('button', { name: 'Download copy' });
  const originalCreate = URL.createObjectURL;
  const originalRevoke = URL.revokeObjectURL;
  const create = vi.fn(() => 'blob:recovery-test');
  const revoke = vi.fn();
  URL.createObjectURL = create;
  URL.revokeObjectURL = revoke;
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  try {
    fireEvent.click(exportButton);
    await waitFor(() => expect(click).toHaveBeenCalledTimes(1));
    const backup = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(JSON.parse(reader.result));
      reader.onerror = reject;
      reader.readAsText(create.mock.calls[0][0]);
    });
    expect(validateImportedBackup(backup)).toBe(true);
    const other = new Map();
    const storage = {
      getItem: key => other.get(key) ?? null,
      setItem: (key, value) => other.set(key, value),
      removeItem: key => other.delete(key),
    };
    storeImportedBackup(storage, backup.data);
    expect(readProfile(storage)).toEqual(before);
    await waitFor(() => expect(revoke).toHaveBeenCalledWith('blob:recovery-test'), { timeout: 1800 });
  } finally {
    click.mockRestore();
    URL.createObjectURL = originalCreate;
    URL.revokeObjectURL = originalRevoke;
  }
}, 12000);

test('a rate-limited code request tells the user to wait and allows a later attempt', async () => {
  localStorage.setItem('language', 'en');
  const service = startedService();
  service.requestCode.mockRejectedValueOnce(Object.assign(new Error(), { status: 429 }));
  replaceProfile(localStorage, fixture);
  render(<App syncService={service} />);
  fireEvent.click(await screen.findByRole('button', { name: 'Settings' }, { timeout: 3500 }));
  fireEvent.click(await screen.findByRole('button', { name: 'Kelani Account' }, { timeout: 3500 }));
  const dialog = screen.getByRole('dialog', { name: 'Kelani Account' });
  fireEvent.click(within(dialog).getByRole('checkbox', { name: 'Enable sync' }));
  const email = within(dialog).getByLabelText('Email address');
  await waitFor(() => expect(email).toBeEnabled());
  fireEvent.change(email, { target: { value: fixtureEmail } });
  const actionRow = within(dialog).getByRole('button', { name: 'Create account' }).parentElement;
  expect(actionRow).toHaveClass('kelani-button-grid');
  expect(within(actionRow).getAllByRole('button').map(button => button.textContent)).toEqual([
    'Send sign-in code', 'Create account',
  ]);
  expect(within(dialog).getByRole('button', { name: 'Close' }).closest('.sheet-heading')).toBeInTheDocument();
  service.requestRegistrationCode.mockRejectedValueOnce(Object.assign(new Error(), { code: 'signup_disabled' }));
  fireEvent.click(within(dialog).getByRole('button', { name: 'Create account' }));
  expect(await within(dialog).findByRole('alert')).toHaveTextContent('Registration is currently closed.');
  expect(within(dialog).queryByLabelText('One-time code')).not.toBeInTheDocument();
  const send = within(dialog).getByRole('button', { name: 'Send sign-in code' });
  fireEvent.click(send);
  expect(await within(dialog).findByRole('alert')).toHaveTextContent('Wait before requesting another code.');
  expect(within(dialog).queryByLabelText('One-time code')).not.toBeInTheDocument();
  fireEvent.click(send);
  expect(await within(dialog).findByLabelText('One-time code')).toBeEnabled();
  expect(service.requestCode).toHaveBeenCalledTimes(2);
});

function sharedSyncService() {
  let snapshot = null;
  return {
    ...startedService(),
    readInitialProfile: vi.fn(async () => snapshot),
    seedInitialProfile: vi.fn(async (_session, initial) => {
      snapshot ??= { ...initial, revision: 1 };
      return snapshot;
    }),
    replaceInitialProfile: vi.fn(async (_session, { expected, replacement, isLocalCurrent }) => {
      if (snapshot.revision !== expected.revision || !isLocalCurrent()) return { applied: false, snapshot };
      snapshot = { ...replacement, revision: snapshot.revision + 1 };
      return { applied: true, snapshot };
    }),
  };
}

function newDevice(service, index, values = new Map()) {
  const storage = {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: key => values.delete(key),
  };
  const session = { account: 'fixture-shared-account', token: `fixture-device-${index}` };
  const options = { storage, session, service, validateProfile };
  return {
    options,
    restart: () => newDevice({ ...service }, index, new Map(values)),
    read: () => readProfile(storage),
    save: changes => replaceProfile(storage, { ...readProfile(storage), ...changes }),
    sync: overrides => synchronizeInitialProfile({ ...options, ...overrides }),
  };
}

function completedRows(number, lifts) {
  const snapshot = {
    ...workoutSnapshot, number,
    completedAt: `2026-11-${20 + number}T10:00:00.000Z`,
    lifts: workoutSnapshot.lifts.filter(row => lifts.includes(row.lift)),
  };
  return snapshot.lifts.map(({ lift }) => ({
    date: `${20 + number}-11-2026`, cycle: 1, workoutNumber: number, lift, workoutSnapshot: snapshot,
  }));
}

async function connectThreeDevices() {
  const service = sharedSyncService();
  const devices = [0, 1, 2].map(index => newDevice(service, index));
  replaceProfile(devices[0].options.storage, fixture);
  expect(await devices[0].sync()).toBe('uploaded');
  for (const device of devices.slice(1)) expect(await device.sync()).toBe('restored');
  return { service, devices };
}

test.each([[0, 1, 2], [2, 0, 1]])(
  'three offline installations converge with reconnect order %j, %j, %j',
  async (first, second, third) => {
    const { service, devices } = await connectThreeDevices();
    for (const [index, device] of devices.entries()) {
      const profile = device.read();
      device.save({
        restTimeSeconds: 240 + index,
        history: [...profile.history, ...completedRows(index + 2, ['Squat', 'Bench'])],
        bodyWeights: [...profile.bodyWeights, {
          date: `${26 + index}-11-2026`, cycle: 1, workoutNumber: index + 2, bodyWeight: 79 + index,
        }],
      });
    }
    const ordered = [first, second, third].map(index => devices[index]);
    const write = service.replaceInitialProfile.getMockImplementation();
    service.replaceInitialProfile.mockImplementationOnce(async (...args) => {
      expect((await write(...args)).applied).toBe(true);
      throw new Error('Response lost');
    });
    const unchanged = ordered[0].read();
    await expect(ordered[0].sync()).rejects.toThrow('Response lost');
    expect(ordered[0].read()).toEqual(unchanged);
    for (const device of ordered.slice(1)) expect(await device.sync()).toBe('received');
    expect(await service.readInitialProfile()).toHaveProperty('revision', 4);
    for (const device of devices) {
      await device.sync();
      const { history, bodyWeights, restTimeSeconds } = device.read();
      expect(getCompletedWorkoutCount(history, 1)).toBe(4);
      expect(history.filter(row => row.workoutNumber === 2).map(row => row.lift)).toEqual(['Squat', 'Bench']);
      expect(bodyWeights.map(row => row.bodyWeight)).toEqual([80.2, 79, 80, 81]);
      expect(restTimeSeconds).toBe(240 + devices.indexOf(device));
    }
    expect(await service.readInitialProfile()).toHaveProperty('revision', 4);
  },
);

test('a dated weigh-in conflict is resolved only against the reviewed copies and reaches a third device', async () => {
  const { service, devices: [a, b, c] } = await connectThreeDevices();
  const corrected = weight => [{ ...fixture.bodyWeights[0], bodyWeight: weight }];
  a.save({ bodyWeights: corrected(79.5) });
  b.save({ bodyWeights: corrected(81) });
  expect(await a.sync()).toBe('synced');
  const review = vi.fn();
  expect(await b.sync({ onMergeConflict: review })).toBe('merge-conflict');
  const [[comparison, expected]] = review.mock.calls;
  expect(comparison.weighingConflicts[0]).toMatchObject({
    key: '2026-11-25', account: [{ bodyWeight: 79.5 }], device: [{ bodyWeight: 81 }],
  });
  expect(b.read().bodyWeights[0].bodyWeight).toBe(81);

  c.save({ history: [...c.read().history, ...completedRows(2, ['Squat'])] });
  expect(await c.sync()).toBe('received');
  const choices = { weighings: { '2026-11-25': 'device' } };
  await expect(resolveProfileSyncRecords({ ...b.options, expected, choices })).resolves.toBe('changed');
  expect((await service.readInitialProfile()).profile.bodyWeights[0].bodyWeight).toBe(79.5);
  expect(await b.sync({ onMergeConflict: review })).toBe('merge-conflict');
  await expect(resolveProfileSyncRecords({
    ...b.options, expected: review.mock.lastCall[1], choices,
  })).resolves.toBe('received');
  expect(readProfileSyncRecovery(b.options.storage, b.options.session.account)).toMatchObject([
    { side: 'account', profile: { bodyWeights: [{ bodyWeight: 79.5 }] } },
  ]);
  for (const device of [a, b, c]) {
    await device.sync();
    expect(device.read().bodyWeights[0].bodyWeight).toBe(81);
    expect(getCompletedWorkoutCount(device.read().history, 1)).toBe(2);
  }
});

test('a started workout and separately completed versions of the same slot are kept intact', async () => {
  const { service, devices: [a, b, c] } = await connectThreeDevices();
  a.save({ history: [...a.read().history, ...completedRows(2, ['Squat'])] });
  expect(await a.sync()).toBe('synced');
  b.save({ inProgress: { currentCycle: 1, workouts: [{
    number: 2, sets: [{ done: true, weight: 60, reps: 3 }],
  }] } });
  c.save({ history: [...c.read().history, ...completedRows(2, ['Bench'])] });
  const savedB = b.read();
  const savedC = c.read();
  expect(await b.sync()).toBe('started-workout');
  expect(await c.sync()).toBe('merge-conflict');
  expect(b.read()).toEqual(savedB);
  expect(c.read()).toEqual(savedC);
  expect(await service.readInitialProfile()).toHaveProperty('revision', 2);
});

test('importing a backup removes its link to the previous sync baseline', async () => {
  const { devices: [a] } = await connectThreeDevices();
  const { storage } = a.options;
  expect(storage.getItem(PROFILE_SYNC_BASE_KEY)).not.toBeNull();
  storeImportedBackup(storage, { ...fixture, history: [] });
  expect(storage.getItem(PROFILE_SYNC_BASE_KEY)).toBeNull();
  expect(await a.sync()).toBe('conflict');
});

test('the normal App reviews a conflicting offline weighing and loads the chosen weight and incoming workout', async () => {
  localStorage.setItem('language', 'en');
  replaceProfile(localStorage, fixture);
  const service = sharedSyncService();
  render(<App syncService={service} />);
  fireEvent.click(await screen.findByRole('button', { name: 'Settings' }, { timeout: 3500 }));
  fireEvent.click(screen.getByRole('button', { name: 'Kelani Account' }));
  const dialog = screen.getByRole('dialog', { name: 'Kelani Account' });
  const sync = await signIn(dialog);
  const header = within(screen.getByTestId('app-header'));
  service.readInitialProfile.mockRejectedValueOnce(new DOMException('Timed out', 'TimeoutError'));
  fireEvent.click(sync);
  await within(dialog).findByText(translations.en.profileSyncTimeout);
  expect(header.getByRole('button', { name: translations.en.profileSyncError })).toHaveAttribute('data-error');

  fireEvent.click(within(dialog).getByRole('button', { name: translations.en.profileSyncRetry }));
  await within(dialog).findByText(translations.en.profileSyncUploaded);
  expect(header.getByRole('button', { name: translations.en.profileSyncHealthy })).toHaveAttribute('data-success');

  const common = await service.readInitialProfile();
  const local = readProfile(localStorage);
  const weighIn = (profile, bodyWeight) => [{ ...profile.bodyWeights[0], bodyWeight }];
  replaceProfile(localStorage, { ...local, bodyWeights: weighIn(local, 81) });
  await service.replaceInitialProfile({}, {
    expected: common, isLocalCurrent: () => true,
    replacement: { formatVersion: 1, profile: {
      ...common.profile,
      history: [...common.profile.history, ...completedRows(2, ['Squat'])],
      bodyWeights: weighIn(common.profile, 79.5),
    } },
  });
  fireEvent.click(sync);

  const review = await within(dialog).findByRole('region', { name: 'Review Weigh-Ins' });
  const confirm = within(review).getByRole('button', { name: 'Confirm weigh-ins' });
  expect(confirm).toBeDisabled();
  expect(within(review).getByRole('radio', { name: /Profile on this device.*81 kg/ })).not.toBeChecked();
  fireEvent.click(within(review).getByRole('radio', { name: /Account profile.*79[.,]5 kg/ }));
  fireEvent.click(confirm);
  expect(screen.queryByRole('dialog', { name: 'Kelani Account' })).not.toBeInTheDocument();
  await waitFor(() => {
    const saved = readProfile(localStorage);
    expect(saved.bodyWeights[0].bodyWeight).toBe(79.5);
    expect(getCompletedWorkoutCount(saved.history, 1)).toBe(2);
    expect(saved.restTimeSeconds).toBe(local.restTimeSeconds);
    expect(saved.inProgress.workouts.find(workout => workout.number === 2)?.completed).toBe(true);
  });
  expect(readProfileSyncRecovery(localStorage, 'fixture-account')).toMatchObject([
    { side: 'device', profile: { bodyWeights: [{ bodyWeight: 81 }] } },
  ]);
}, 12000);

function conflictingSquat(number, weight, { completion = '00', previous = null, failedWeight = null } = {}) {
  const rows = completedRows(number, ['Squat']);
  const [row] = rows;
  const sets = [{ label: 'TOP', reps: 1, weight, done: true }];
  if (failedWeight) sets.push({ label: 'TOP', reps: 1, weight: failedWeight, done: false, failed: true });
  const summary = { lift: 'Squat', oneRMToday: weight, e1RMToday: weight };
  if (previous) Object.assign(summary, {
    previousBest1RM: previous, previousBestE1RM: previous, best1RM: previous, bestE1RM: previous,
  });
  return {
    ...row, topWeight: weight, topReps: 1, e1rm: weight, oneRMToday: weight,
    workoutSnapshot: {
      ...row.workoutSnapshot,
      completedAt: row.workoutSnapshot.completedAt.replace('10:00:00.000Z', `10:00:${completion}.000Z`),
      lifts: [{ lift: 'Squat', sets }],
      completedSummary: { ...summary, results: [{ ...summary }] },
    },
  };
}

test('a failed connection preserves both workout edits until reconnect and conflict resolution', async () => {
  const { service, devices: [a, b] } = await connectThreeDevices();
  const remoteWorkout = conflictingSquat(2, 150);
  const localWorkout = conflictingSquat(2, 110, { completion: '01' });
  const networkError = new TypeError('Failed to fetch');
  const before = await service.readInitialProfile();

  const restDay = completedAt => ({
    cycle: 1, workoutNumber: 3, date: '23-11-2026', restDay: true,
    workoutSnapshot: { number: 3, type: 'rest', completed: true, completedAt },
  });
  const accountRest = restDay('2026-11-23T09:00:00Z');
  a.save({ history: [...a.read().history, remoteWorkout, accountRest] });
  b.save({ history: [...b.read().history, localWorkout, restDay('2026-11-23T09:15:00Z')] });
  service.readInitialProfile.mockRejectedValueOnce(networkError).mockRejectedValueOnce(networkError);

  await expect(a.sync()).rejects.toBe(networkError);
  await expect(b.sync()).rejects.toBe(networkError);
  expect(a.read().history).toContainEqual(remoteWorkout);
  expect(b.read().history).toContainEqual(localWorkout);
  expect(await service.readInitialProfile()).toEqual(before);

  expect(await a.sync()).toBe('synced');
  const review = vi.fn();
  expect(await b.sync({ onMergeConflict: review })).toBe('merge-conflict');
  expect(review.mock.lastCall[0].workoutConflicts.map(workout => workout.key)).toEqual(['1:2']);
  await expect(resolveProfileSyncRecords({
    ...b.options,
    choices: { workouts: { '1:2': 'device' } },
    expected: review.mock.lastCall[1],
  })).resolves.toBe('received');
  expect(await a.sync()).toBe('received');
  expect(a.read().history).toEqual(b.read().history);
  expect(b.read().history.filter(row => row.restDay)).toEqual([accountRest]);
  expect(b.read().history).toContainEqual(localWorkout);
  expect(readProfileSyncRecovery(b.options.storage, b.options.session.account)[0].profile.history)
    .toContainEqual(remoteWorkout);
});

test('choosing a workout removes the rejected PR and converges on three devices, including a stale confirmation', async () => {
  const { service, devices: [a, b, c] } = await connectThreeDevices();
  const rejected = conflictingSquat(2, 150);
  const selected = conflictingSquat(2, 110, { completion: '01', failedWeight: 190 });
  const later = conflictingSquat(3, 95, { previous: 150 });
  a.save({ history: [...a.read().history, rejected], prs: { ...maxes, Squat: 150 },
    oneRMs: { ...maxes, Squat: 150 }, restTimeSeconds: 240 });
  b.save({ history: [...b.read().history, selected], prs: { ...maxes, Squat: 110 },
    oneRMs: { ...maxes, Squat: 110 } });
  expect(await a.sync()).toBe('synced');
  expect(await c.sync()).toBe('received');
  const review = vi.fn();
  expect(await b.sync({ onMergeConflict: review })).toBe('merge-conflict');
  const initialExpected = review.mock.lastCall[1];

  c.save({ history: [...c.read().history, later], prs: { ...maxes, Squat: 150 },
    oneRMs: { ...maxes, Squat: 150 }, restTimeSeconds: 420 });
  expect(await c.sync()).toBe('synced');
  const choices = { workouts: { '1:2': 'device' } };
  await expect(resolveProfileSyncRecords({
    ...b.options, choices, expected: initialExpected,
  })).resolves.toBe('changed');
  expect((await service.readInitialProfile()).profile.history.find(row => row.workoutNumber === 2)).toEqual(rejected);

  expect(await b.sync({ onMergeConflict: review })).toBe('merge-conflict');
  await expect(resolveProfileSyncRecords({
    ...b.options, choices, expected: review.mock.lastCall[1],
  })).resolves.toBe('received');
  expect(readProfileSyncRecovery(b.options.storage, b.options.session.account)[0].profile.history).toContainEqual(rejected);

  for (const device of [a, c]) expect(await device.sync()).toBe('received');
  for (const [index, device] of [a, b, c].entries()) {
    const synced = device.read();
    expect(synced.history.filter(row => row.workoutNumber === 2)).toEqual([selected]);
    expect(synced.history.find(row => row.workoutNumber === 3).workoutSnapshot.completedSummary).not.toHaveProperty('previousBest1RM');
    expect(calculatePrsFromHistory(synced.history).Squat).toBe(110);
    expect(synced.prs.Squat).toBe(110);
    expect(synced.oneRMs.Squat).toBe(110);
    expect(synced.restTimeSeconds).toBe([240, undefined, 420][index]);
  }
  expect(readProfileSyncRecovery(c.options.storage, c.options.session.account)[0].profile.history).toContainEqual(rejected);
  expect((await service.readInitialProfile()).profile.history.filter(row => row.workoutNumber === 2)).toEqual([selected]);
});

test('a previously unseen workout from a third device still requires review', async () => {
  const { devices: [a, b, c] } = await connectThreeDevices();
  const [first, second, unseen] = [120, 110, 130].map((weight, index) =>
    conflictingSquat(2, weight, { completion: `0${index}` }));
  for (const [index, device] of [a, b, c].entries()) {
    device.save({ history: [...device.read().history, [first, second, unseen][index]] });
  }
  expect(await a.sync()).toBe('synced');
  const review = vi.fn();
  expect(await b.sync({ onMergeConflict: review })).toBe('merge-conflict');
  await expect(resolveProfileSyncRecords({
    ...b.options, choices: { workouts: { '1:2': 'account' } }, expected: review.mock.lastCall[1],
  })).resolves.toBe('received');
  expect(await c.sync({ onMergeConflict: review })).toBe('merge-conflict');
  expect(review.mock.lastCall[0].workoutConflicts).toMatchObject([{ account: [first], device: [unseen] }]);
});

test.each([
  [false, 'account'], [true, 'account'], [true, 'device'], [true, 'offline'],
])('the App confirms a workout conflict before replacing it (automatic: %s, choice: %s)', async (automatic, choice) => {
  localStorage.setItem('language', 'en');
  replaceProfile(localStorage, fixture);
  const service = { ...sharedSyncService(), progressPriority: automatic };
  render(<App syncService={service} />);
  fireEvent.click(await screen.findByRole('button', { name: 'Settings' }, { timeout: 3500 }));
  fireEvent.click(screen.getByRole('button', { name: 'Kelani Account' }));
  const dialog = screen.getByRole('dialog', { name: 'Kelani Account' });
  const sync = await signIn(dialog);
  fireEvent.click(sync);
  await within(dialog).findByText(translations.en.profileSyncUploaded);
  const header = within(screen.getByTestId('app-header'));
  const synced = header.getByRole('button', { name: translations.en.profileSyncHealthy });
  expect(synced).toHaveAttribute('data-success');
  expect(synced).toHaveTextContent('✓');

  const common = await service.readInitialProfile();
  const local = readProfile(localStorage);
  const winner = conflictingSquat(2, 110, { failedWeight: 190 });
  const discarded = conflictingSquat(2, 150, { completion: '01' });
  replaceProfile(localStorage, {
    ...local, history: [...local.history, discarded],
    prs: { ...local.prs, Squat: 150 }, oneRMs: { ...local.oneRMs, Squat: 150 },
  });
  await service.replaceInitialProfile({}, { expected: common, isLocalCurrent: () => true,
    replacement: { formatVersion: 1, profile: {
      ...common.profile, history: [...common.profile.history, winner],
    } } });
  let reviewDialog = dialog;
  if (automatic) {
    fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }));
    fireEvent.click(screen.getByRole('button', { name: 'Dashboard' }));
    fireEvent.focus(window);
    const notice = await header.findByRole('button', { name: 'Review differences' });
    expect(notice).not.toHaveAttribute('data-success');
    expect(screen.queryByText(translations.en.profileSyncBlockedRecords)).not.toBeInTheDocument();
    fireEvent.click(notice);
    reviewDialog = await screen.findByRole('dialog', { name: 'Kelani Account' });
    expect(screen.getByRole('button', { name: 'Dashboard' })).toHaveAttribute('aria-current', 'page');
    expect(within(reviewDialog).queryByRole('button', { name: 'Sync your profile' })).not.toBeInTheDocument();
  } else {
    fireEvent.click(sync);
  }

  const review = await within(reviewDialog).findByRole('region', { name: 'Review Workouts' });
  const confirm = within(review).getByRole('button', { name: 'Confirm your choices' });
  expect(confirm).toBeDisabled();
  expect(within(review).getByText('1 × 110 kg')).toBeInTheDocument();
  expect(within(review).getByText('1 × 150 kg')).toBeInTheDocument();
  expect(within(review).getByText(/1 × 190 kg.*Set not completed/)).toBeInTheDocument();
  const keepDevice = choice !== 'account';
  fireEvent.click(within(review).getByRole('radio', {
    name: keepDevice ? translations.en.profileSyncDeviceProfile : translations.en.profileSyncAccountProfile,
  }));
  expect(readProfile(localStorage).history).toContainEqual(discarded);
  let releaseRead;
  const delayedRead = new Promise(resolve => { releaseRead = resolve; });
  const snapshot = await service.readInitialProfile();
  service.readInitialProfile.mockImplementationOnce(async () => {
    await delayedRead;
    if (choice === 'offline') throw new Error('Offline');
    return snapshot;
  });
  fireEvent.click(confirm);
  expect(screen.queryByRole('dialog', { name: 'Kelani Account' })).not.toBeInTheDocument();
  releaseRead();
  if (choice === 'offline') {
    expect(await screen.findByText(translations.en.profileSyncApplyError)).toBeVisible();
    expect(readProfile(localStorage).history).toContainEqual(discarded);
    expect((await service.readInitialProfile()).profile.history).toContainEqual(winner);
    return;
  }
  if (keepDevice) {
    await waitFor(async () => {
      const account = await service.readInitialProfile();
      expect(account.profile.history.filter(row => row.workoutNumber === 2)).toEqual([discarded]);
    });
    await header.findByRole('button', { name: translations.en.profileSyncHealthy }, { timeout: 3500 });
    expect(screen.queryByRole('dialog', { name: 'Kelani Account' })).not.toBeInTheDocument();
    expect(readProfile(localStorage).history).toContainEqual(discarded);
    return;
  }
  await waitFor(() => {
    const saved = readProfile(localStorage);
    expect(saved.history.filter(row => row.workoutNumber === 2)).toEqual([winner]);
    expect(saved.prs.Squat).toBe(110);
    expect(saved.oneRMs.Squat).toBe(110);
    expect(saved.inProgress.workouts.find(workout => workout.number === 2)?.lifts?.[0].sets[0].weight).toBe(110);
  });
  expect(readProfileSyncRecovery(localStorage, 'fixture-account')[0].profile.history).toContainEqual(discarded);
  // Reloading a merged profile makes the indicator pending until the next automatic check.
  const resolved = await header.findByRole('button', { name: translations.en.profileSyncHealthy }, { timeout: 3500 });
  expect(resolved).toHaveTextContent('✓');
  fireEvent.click(resolved);
  expect(within(await screen.findByRole('dialog', { name: 'Kelani Account' }))
    .getByRole('status')).toHaveTextContent(translations.en.profileSyncHealthy);
  expect(screen.getByText('Last confirmed: cycle 1 · workout 2')).toBeInTheDocument();
}, 12000);


test('a long recovery list uses one picker and downloads the selected copy', async () => {
  const account = 'fixture-account';
  const records = Array.from({ length: 20 }, (_, index) => ({
    account,
    side: index % 2 ? 'account' : 'device',
    savedAt: new Date(Date.UTC(2026, 11, 15, 20 - index)).toISOString(),
    profile: { ...fixture, currentCycle: index + 1 },
  }));
  localStorage.setItem(PROFILE_SYNC_RECOVERY_KEY, JSON.stringify(records));
  const exportRecovery = vi.fn();
  render(<ProfileSyncSection
    session={{ account, email: fixtureEmail }}
    preference={{ enabled: true, account }}
    t={translations.en}
    language="en"
    service={{}}
    storage={localStorage}
    exportRecovery={exportRecovery}
    trigger={open => <button onClick={open}>Account</button>}
    Modal={({ children }) => children}
    buttonStyle={() => ({})}
  />);
  fireEvent.click(screen.getByRole('button', { name: 'Account' }));
  const picker = await screen.findByRole('combobox', { name: 'Recovery Copies' });
  expect(within(picker).getAllByRole('option')).toHaveLength(20);
  expect(picker).toHaveValue('0');
  fireEvent.change(picker, { target: { value: '19' } });
  fireEvent.click(screen.getByRole('button', { name: 'Download copy' }));
  await waitFor(() => expect(exportRecovery).toHaveBeenCalledExactlyOnceWith(records[19].profile, records[19].savedAt));
  expect(screen.getAllByRole('button', { name: 'Close' })).toHaveLength(1);
});

test('Android account restores the remembered session and signing out clears it before revocation', async () => {
  const account = 'fixture-account';
  let saved = JSON.stringify({ account, email: fixtureEmail, refreshToken: 'first-refresh' });
  const credentialStore = {
    loadCredential: vi.fn(async () => ({ credential: saved })),
    saveCredential: vi.fn(async ({ credential }) => { saved = credential; }),
    clearCredential: vi.fn(async () => { saved = undefined; }),
  };
  localStorage.setItem('kelani-profile-sync-v1', JSON.stringify({ enabled: true, account }));
  const service = {
    refreshSession: vi.fn(async () => ({ account, token: 'new-access', refreshToken: 'new-refresh' })),
    signOutDevice: vi.fn(async () => { expect(saved).toBeUndefined(); }),
  };

  function TestAccount() {
    const [session, setSession] = React.useState(null);
    const [preference, setPreference] = React.useState(() => readProfileSyncPreference(localStorage));
    return <ProfileSyncSection session={session} setSession={setSession} t={translations.en}
      preference={preference} setPreference={setPreference}
      service={service} storage={localStorage} credentialStore={credentialStore}
      trigger={open => <button onClick={open}>Account</button>}
      Modal={({ children }) => children} buttonStyle={() => ({})} />;
  }

  render(<TestAccount />);
  expect(service.refreshSession).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Account' }));
  const signOut = await screen.findByRole('button', { name: 'Sign out on this device' });
  expect(service.refreshSession).toHaveBeenCalledWith('first-refresh');
  expect(JSON.parse(saved).refreshToken).toBe('new-refresh');
  fireEvent.click(signOut);
  await screen.findByRole('button', { name: 'Send sign-in code' });
  expect(credentialStore.clearCredential).toHaveBeenCalledOnce();
  expect(service.signOutDevice).toHaveBeenCalledWith('new-access');
});

test('Android secure-storage availability responses skip recovery when unavailable', async () => {
  localStorage.setItem('kelani-profile-sync-v1', JSON.stringify({ enabled: true, account: 'fixture-account' }));
  const service = { refreshSession: vi.fn() };
  const credentialStore = {
    available: vi.fn(async () => ({ available: false })),
    loadCredential: vi.fn(),
  };

  function TestAccount() {
    const [session, setSession] = React.useState(null);
    const [preference, setPreference] = React.useState(() => readProfileSyncPreference(localStorage));
    return <ProfileSyncSection session={session} setSession={setSession} t={translations.en}
      preference={preference} setPreference={setPreference}
      service={service} storage={localStorage} credentialStore={credentialStore}
      trigger={open => <button onClick={open}>Account</button>}
      Modal={({ children }) => children} buttonStyle={() => ({})} />;
  }

  render(<TestAccount />);
  fireEvent.click(screen.getByRole('button', { name: 'Account' }));
  await screen.findByRole('textbox', { name: 'Email address' });
  expect(credentialStore.available).toHaveBeenCalledOnce();
  expect(credentialStore.loadCredential).not.toHaveBeenCalled();
  expect(service.refreshSession).not.toHaveBeenCalled();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

test.each([PROFILE_KEY, PROFILE_SYNC_BASE_KEY])('account takeover survives interruption before writing %s', async interruptedKey => {
  const local = { ...fixture, currentCycle: 2 };
  const remote = { formatVersion: 1, profile: { ...fixture, currentCycle: 7 } };
  replaceProfile(localStorage, local);
  const service = { readInitialProfile: vi.fn(async () => remote), replaceInitialProfile: vi.fn() };
  const options = { storage: localStorage, session: { account: 'retry-test' }, service, validateProfile };
  const expected = { local: readProfile(localStorage), snapshot: remote };
  const interruptedStorage = {
    getItem: key => localStorage.getItem(key),
    removeItem: key => localStorage.removeItem(key),
    setItem(key, value) {
      if (key === interruptedKey) throw new Error('interrupted');
      localStorage.setItem(key, value);
    },
  };
  await expect(applyInitialProfileBasis({ ...options, storage: interruptedStorage, basis: 'account', expected }))
    .rejects.toThrow('interrupted');
  if (interruptedKey === PROFILE_KEY) {
    expect(readProfile(localStorage)).toEqual(expected.local);
    expect(await applyInitialProfileBasis({ ...options, basis: 'account', expected })).toBe('restored');
  }
  expect(await synchronizeInitialProfile(options)).toBe('uploaded');
  expect(readProfile(localStorage)).toMatchObject({ currentCycle: 7, history: fixture.history });
  expect(readProfileSyncRecovery(localStorage, 'retry-test').map(entry => entry.profile)).toEqual([expected.local]);
  expect(service.replaceInitialProfile).not.toHaveBeenCalled();
});

test('completed work, strength peaks and changed training preferences reach an already linked installation', async () => {
  const { devices: [phone, web] } = await connectThreeDevices();
  const preferences = {
    language: 'ca',
    workoutSetup: { trainingApproach: 'powerbuilding', meetDayEnabled: false },
    weightLimits: { Deadlift: 140 }, weightRounding: { training: 0.5, meet: 0.5 },
    strengthRatioMaxes: { strengthMax: 4, eStrengthMax: 4.2 },
    checkForUpdatesAutomatically: true,
  };
  phone.save({ ...preferences, history: [...phone.read().history, ...completedRows(2, ['Deadlift', 'Squat'])] });
  await phone.sync();
  expect(await web.sync()).toBe('received');
  expect(web.read()).toMatchObject(preferences);
  expect(getCompletedWorkoutCount(web.read().history, 1)).toBe(2);
});

test('a recovery copy that only fits compressed remains readable after restoring the account', async () => {
  const local = { ...fixture, currentCycle: 2 };
  replaceProfile(localStorage, local);
  const remote = { formatVersion: 1, profile: { ...fixture, currentCycle: 7 } };
  const key = 'kelani-profile-sync-recovery-v1';
  const previous = { account: 'earlier', side: 'device', profile: fixture };
  localStorage.setItem(key, JSON.stringify([previous]));
  const storage = {
    getItem: name => localStorage.getItem(name),
    removeItem: name => localStorage.removeItem(name),
    setItem(name, value) {
      if (name === key && value.length > JSON.stringify([previous]).length) {
        throw new DOMException('Full', 'QuotaExceededError');
      }
      localStorage.setItem(name, value);
    },
  };
  await applyInitialProfileBasis({ storage, session: { account: 'current' }, validateProfile,
    service: { readInitialProfile: async () => remote, replaceInitialProfile: vi.fn() },
    expected: { local, snapshot: remote }, basis: 'account' });
  expect(storage.getItem(key)).toMatch(/^lz-utf16:/);
  expect(readProfileSyncRecovery(storage, 'earlier')).toEqual([previous]);
  expect(readProfileSyncRecovery(storage, 'current')[0].profile).toEqual(local);
});

test('language survives choosing an older device as basis and later changes in either direction', async () => {
  const { devices: [phone, web] } = await connectThreeDevices();
  phone.save({ language: 'en', checkForUpdatesAutomatically: true });
  await phone.sync();
  const expected = { local: web.read(), snapshot: await web.options.service.readInitialProfile(web.options.session) };
  expect(await applyInitialProfileBasis({ ...web.options, expected, basis: 'device' })).toBe('restored');
  expect(web.read()).toMatchObject({ language: 'en', checkForUpdatesAutomatically: true });
  web.save({ language: 'ca' });
  await web.sync();
  await phone.sync();
  expect(phone.read().language).toBe('ca');
  phone.save({ language: 'nl' });
  await phone.sync();
  await web.sync();
  expect(web.read().language).toBe('nl');
});

test('independent edits to two rest durations converge on both devices', async () => {
  const { devices: [phone, web] } = await connectThreeDevices();
  phone.save({ restDurations: { work: 300 } });
  web.save({ restDurations: { work: 240, top: 360 } });
  await phone.sync();
  await web.sync();
  await phone.sync();
  expect(web.read().restDurations).toEqual({ work: 300, top: 360 });
  expect(phone.read().restDurations).toEqual(web.read().restDurations);
});

test('first upload from a legacy profile retains its separately saved language', async () => {
  const service = sharedSyncService();
  const phone = newDevice(service, 0);
  const web = newDevice(service, 1);
  phone.save(fixture);
  phone.options.storage.setItem('language', 'ca');
  await phone.sync();
  await web.sync();
  expect(web.read().language).toBe('ca');
});

test('all portable preferences reach the receiving device without copying calendar access', async () => {
  const { devices: [phone, web] } = await connectThreeDevices();
  const settings = {
    language: 'nl', weightUnit: 'lb', restDurations: { work: 240 }, weightLimits: { Deadlift: 140 },
    workoutSetup: { meetDayEnabled: false }, weightRounding: { training: 0.5, meet: 0.5 },
    accessoryMode: 'off', preparationMode: 'off', cooldownMode: 'off',
    checkForUpdatesAutomatically: true, showWhatsNewAfterUpdates: false,
  };
  phone.save({ ...settings, calendarIntegration: { calendarId: 'private-test-calendar' } });
  await phone.sync();
  await web.sync();
  expect(web.read()).toMatchObject(settings);
  expect(web.read()).not.toHaveProperty('calendarIntegration');
});

test('cycle then completed workout decides which device automatically supplies the profile', async () => {
  const service = { ...sharedSyncService(), progressPriority: true };
  const phone = newDevice(service, 0), web = newDevice(service, 1);
  const auto = { automatic: true };
  phone.save({ ...fixture, language: 'en' });
  await phone.sync(auto);
  web.save({ ...fixture, language: 'nl', currentCycle: 2 });
  await web.sync(auto);
  expect(await phone.sync(auto)).toBe('restored');
  expect(phone.read()).toMatchObject({ currentCycle: 2, language: 'nl' });
  phone.save({ history: [...fixture.history, ...completedRows(2, ['Squat']).map(r => ({ ...r, cycle: 2 }))], language: 'ca' });
  expect(await phone.sync(auto)).toBe('uploaded');
  expect(await web.sync(auto)).toBe('restored');
  expect(web.read().language).toBe('ca');
  web.save({ language: 'en' });
  expect(await web.sync(auto)).toBe('uploaded');
  phone.save({ language: 'nl' });
  expect(await phone.sync(auto)).toBe('received');
  expect(phone.read().language).toBe('en');
});

test('automatic sync preserves and reports different logged workouts even when the account is ahead', async () => {
  const service = { ...sharedSyncService(), progressPriority: true };
  const account = newDevice(service, 0), browser = newDevice(service, 1);
  const good = conflictingSquat(2, 110);
  const test = conflictingSquat(2, 150);
  account.save({ ...fixture, history: [...fixture.history, good, ...completedRows(3, ['Squat'])] });
  browser.save({ ...fixture, history: [...fixture.history, test] });
  expect(await account.sync({ automatic: true })).toBe('uploaded');
  const onMergeConflict = vi.fn();
  expect(await browser.sync({ automatic: true, onMergeConflict })).toBe('merge-conflict');
  const [[review, expected]] = onMergeConflict.mock.calls;
  expect(review.workoutConflicts).toEqual([{ key: '1:2', account: [good], device: [test] }]);
  expect(browser.read().history).toContainEqual(test);
  expect(service.replaceInitialProfile).not.toHaveBeenCalled();
  expect(await resolveProfileSyncRecords({
    ...browser.options, expected, choices: { workouts: { '1:2': 'account' } },
  })).toBe('received');
  expect(browser.read().history).toContainEqual(good);
  expect(readProfileSyncRecovery(browser.options.storage, browser.options.session.account)[0].profile.history)
    .toContainEqual(test);
});

test('the header stays clear until sync has a linked account', async () => {
  localStorage.setItem('language', 'en');
  replaceProfile(localStorage, fixture);
  render(<App syncService={{ ...sharedSyncService(), progressPriority: true }} />);

  const header = within(await screen.findByTestId('app-header', {}, { timeout: 3500 }));
  const syncButton = () => header.queryByRole('button', { name: translations.en.profileSyncShort });
  expect(syncButton()).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'Settings', exact: true }));
  fireEvent.click(await screen.findByRole('button', { name: translations.en.profileSyncTitle }));
  const account = await screen.findByRole('dialog', { name: translations.en.profileSyncTitle });
  const toggle = within(account).getByRole('checkbox', { name: translations.en.profileSyncEnable });
  fireEvent.click(toggle);
  await waitFor(() => expect(toggle).toBeChecked());
  await waitFor(() => expect(toggle).toBeEnabled());
  expect(syncButton()).not.toBeInTheDocument();
  expect(readProfileSyncPreference(localStorage).enabled).toBe(true);

  fireEvent.click(toggle);
  await waitFor(() => expect(toggle).not.toBeChecked());
  expect(syncButton()).not.toBeInTheDocument();
  expect(readProfileSyncPreference(localStorage).enabled).toBe(false);
});

test('Sync opens the account while a remembered sign-in is unavailable', async () => {
  localStorage.setItem('language', 'en');
  replaceProfile(localStorage, fixture);
  localStorage.setItem('kelani-profile-sync-v1', JSON.stringify({ enabled: true, account: 'fixture-account' }));
  render(<App syncService={{ ...sharedSyncService(), progressPriority: true }} />);
  const header = within(await screen.findByTestId('app-header', {}, { timeout: 3500 }));
  const button = header.getByRole('button', { name: translations.en.profileSyncShort });
  expect(button).toHaveAttribute('data-neutral');
  fireEvent.click(button);
  const account = await screen.findByRole('dialog', { name: translations.en.profileSyncTitle });
  expect(within(account).getByLabelText('Email address')).toBeInTheDocument();
});

test.each(['phone', 'web', 'neither'])('independent weigh-ins reach both devices when %s is ahead', async ahead => {
  const service = { ...sharedSyncService(), progressPriority: true };
  const phone = newDevice(service, 0), web = newDevice(service, 1);
  const auto = { automatic: true };
  phone.save(fixture);
  await phone.sync(auto);
  await web.sync();
  const extra = completedRows(2, ['Squat']);
  const addWeighing = (device, date, weight, leading) => device.save({
    history: [...device.read().history, ...(leading ? extra : [])],
    bodyWeights: [...device.read().bodyWeights, { date, bodyWeight: weight, cycle: 1, workoutNumber: 2 }],
  });
  addWeighing(phone, '2026-11-29', 79, ahead === 'phone');
  addWeighing(web, '2026-11-28', 81, ahead === 'web');
  await web.sync(auto);
  const first = await phone.sync(auto);
  if (ahead === 'web') {
    expect(first).toBe('received-pending');
    expect((await service.readInitialProfile()).profile.bodyWeights).toHaveLength(2);
  }
  await phone.sync(auto);
  await web.sync(auto);
  for (const profile of [phone.read(), web.read(), (await service.readInitialProfile()).profile]) {
    expect(profile.bodyWeights.map(row => row.bodyWeight)).toEqual([80.2, 81, 79]);
    expect(profile.history).toHaveLength(fixture.history.length + (ahead === 'neither' ? 0 : extra.length));
  }
});

test('an unchanged server revision never hides a new local weighing or an edit during a read', async () => {
  let snapshot;
  const service = { ...sharedSyncService(), progressPriority: true,
    readInitialProfile: vi.fn(async () => snapshot),
  };
  const device = newDevice(service, 0);
  device.save(fixture);
  const options = { automatic: true, confirmation: { current: null }, validateProfile: vi.fn(validateProfile) };
  await device.sync(options);
  snapshot = { ...(await service.seedInitialProfile({}, {})), mode: 'records' };
  await device.sync(options);
  options.validateProfile.mockClear();
  expect(await device.sync(options)).toBe('uploaded');
  expect(options.validateProfile).not.toHaveBeenCalled();
  service.readInitialProfile.mockImplementationOnce(async () => {
    device.save({ bodyWeights: [...fixture.bodyWeights, { date: '2026-11-29', bodyWeight: 79 }] });
    return snapshot;
  });
  expect(await device.sync(options)).toBe('changed');
  expect(await device.sync(options)).toBe('synced');
  expect(options.validateProfile).toHaveBeenCalled();
});

test.each([1, 2])('appending a completed rest day uploads with full recovery storage in cycle %i', async currentCycle => {
  const service = { ...sharedSyncService(), progressPriority: true };
  const phone = newDevice(service, 0);
  phone.save(fixture);
  await phone.sync({ automatic: true });
  const storage = phone.options.storage;
  const originalSetItem = storage.setItem;
  const recoveryKey = 'kelani-profile-sync-recovery-v1';
  const existingArchive = '[]';
  originalSetItem(recoveryKey, existingArchive);
  storage.setItem = (key, value) => {
    if (key === recoveryKey) throw new DOMException('Recovery storage full', 'QuotaExceededError');
    originalSetItem(key, value);
  };

  const restDay = {
    cycle: 1, workoutNumber: 2, date: '26-11-2026', restDay: true,
    workoutSnapshot: { number: 2, type: 'rest', completed: true },
  };
  phone.save({ currentCycle, history: [...phone.read().history, restDay] });
  await expect(phone.sync({ automatic: true })).resolves.toBe('uploaded');
  expect((await service.readInitialProfile()).profile.currentCycle).toBe(currentCycle);
  expect((await service.readInitialProfile()).profile.history).toEqual([...fixture.history, restDay]);
  expect(storage.getItem(recoveryKey)).toBe(existingArchive);
});

test('a cycle-ending rest day still protects overwritten settings', async () => {
  const service = { ...sharedSyncService(), progressPriority: true };
  const phone = newDevice(service, 0);
  phone.save(fixture);
  await phone.sync({ automatic: true });
  const previous = (await service.readInitialProfile()).profile;
  phone.save({
    currentCycle: 2,
    restDurations: { work: 180 },
    history: [...fixture.history, {
      cycle: 1, workoutNumber: 2, date: '26-11-2026', restDay: true,
      workoutSnapshot: { number: 2, type: 'rest', completed: true },
    }],
  });
  expect(await phone.sync({ automatic: true })).toBe('uploaded');
  expect(readProfileSyncRecovery(phone.options.storage, phone.options.session.account)[0].profile)
    .toEqual(previous);
});

test('a local edit during archive compression supersedes the pending sync', async () => {
  const service = { ...sharedSyncService(), progressPriority: true };
  const phone = newDevice(service, 0);
  phone.save({ ...fixture, language: 'en' });
  await phone.sync({ automatic: true });
  phone.save({ language: 'nl' });
  const terminate = vi.fn();
  vi.stubGlobal('Worker', class {
    terminate = terminate;
    postMessage() {
      phone.save({ language: 'ca' });
      this.onmessage({ data: { result: 'stale' } });
    }
  });
  try {
    expect(await phone.sync({ automatic: true })).toBe('changed');
    expect(terminate).toHaveBeenCalledOnce();
    expect(phone.read().language).toBe('ca');
    expect((await service.readInitialProfile()).profile.language).toBe('en');
    expect(readProfileSyncRecovery(phone.options.storage, phone.options.session.account)).toEqual([]);
  } finally { vi.unstubAllGlobals(); }
});

test('set taps during a preference upload preserve the local workout and do not invalidate confirmation', async () => {
  const service = { ...sharedSyncService(), progressPriority: true };
  const device = newDevice(service, 0);
  const { storage } = device.options;
  const options = { automatic: true, confirmation: {}, validateProfile: vi.fn(validateProfile) };
  let data = { ...fixture, language: 'en', workoutSetup: { meetDayEnabled: false },
    inProgress: { workouts: [{ number: 2, done: false }] } };
  let saved = saveProfile(storage, data);
  expect(await device.sync(options)).toBe('uploaded');
  data = { ...data, language: 'nl' };
  saved = saveProfile(storage, data, saved);
  const replace = service.replaceInitialProfile;
  service.replaceInitialProfile = async (session, request) => {
    data = { ...data, inProgress: { workouts: [{ number: 2, done: true }] } };
    saved = saveProfile(storage, data, saved);
    return replace(session, request);
  };
  expect(await device.sync(options)).toBe('uploaded');
  expect(device.read()).toEqual(data);
  const remote = await service.readInitialProfile();
  expect(remote.profile.language).toBe('nl');
  expect(remote.profile.inProgress).toBeUndefined();
  remote.mode = 'records';
  await device.sync(options);
  options.validateProfile.mockClear();
  data = { ...data, inProgress: { workouts: [{ number: 2, done: false }] } };
  saved = saveProfile(storage, data, saved);
  expect(await device.sync(options)).toBe('uploaded');
  expect(options.validateProfile).not.toHaveBeenCalled();
  data = { ...data, workoutSetup: { meetDayEnabled: true, combinations: {
    'Squat+Deadlift': { order: ['deadBug', 'sidePlank'], preparation: { catCamel: 'Squat' } },
  } } };
  saved = saveProfile(storage, data, saved);
  expect(await device.sync(options)).toBe('uploaded');
  expect((await service.readInitialProfile()).profile.workoutSetup).toEqual(data.workoutSetup);
});

test('making room for a recovery copy does not cancel the pending completion upload', async () => {
  const service = { ...sharedSyncService(), progressPriority: true };
  const phone = newDevice(service, 0);
  const { storage } = phone.options;
  phone.save(fixture);
  await phone.sync({ automatic: true });
  const put = storage.setItem;
  storage.setItem = (key, value) => {
    if (key === PROFILE_SYNC_RECOVERY_KEY && !storage.getItem(PROFILE_KEY).startsWith('lz-utf16:')) {
      throw new DOMException('Full', 'QuotaExceededError');
    }
    put(key, value);
  };
  const history = [...fixture.history, ...completedRows(2, ['Squat', 'Bench'])];
  phone.save({ history, restDurations: { work: 160 } });
  expect(await phone.sync({ automatic: true })).toBe('uploaded');
  expect(phone.read().history).toEqual(history);
  expect((await service.readInitialProfile()).profile.history).toEqual(history);
  expect(readProfileSyncRecovery(storage, phone.options.session.account)).toHaveLength(1);
});

test('Close and Dashboard stay usable during a slow manual sync and focus cannot start a second read', async () => {
  localStorage.setItem('language', 'en');
  replaceProfile(localStorage, fixture);
  const service = { ...sharedSyncService(), progressPriority: true };
  let release;
  const delayed = new Promise(resolve => { release = resolve; });
  service.readInitialProfile.mockImplementationOnce(() => delayed);
  render(<App syncService={service} />);
  fireEvent.click(await screen.findByRole('button', { name: 'Settings' }, { timeout: 3500 }));
  fireEvent.click(screen.getByRole('button', { name: 'Kelani Account' }));
  const dialog = screen.getByRole('dialog', { name: 'Kelani Account' });
  fireEvent.click(await signIn(dialog));
  await waitFor(() => expect(service.readInitialProfile).toHaveBeenCalledTimes(1));
  const close = within(dialog).getByRole('button', { name: 'Close' });
  expect(close).toBeEnabled();
  fireEvent.click(close);
  expect(dialog).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Dashboard' }));
  fireEvent.focus(window);
  await new Promise(resolve => setTimeout(resolve, 50));
  expect(service.readInitialProfile).toHaveBeenCalledTimes(1);
  release(null);
  await waitFor(() => expect(service.seedInitialProfile).toHaveBeenCalledTimes(1));
  expect(screen.queryByRole('dialog', { name: 'Kelani Account' })).not.toBeInTheDocument();
}, 10000);


test('a local recovery timeout is distinguished from a server timeout', () => {
  expect(getProfileSyncErrorKey(new DOMException('archive', 'RecoveryTimeoutError'))).toBe('profileSyncRecoveryTimeout');
  expect(getProfileSyncErrorKey(new DOMException('fetch', 'TimeoutError'))).toBe('profileSyncTimeout');
});

function openDevice(service, index) {
  const device = newDevice(service, index);
  device.options.storage.setItem('kelani-profile-sync-v1', JSON.stringify({
    account: device.options.session.account, enabled: true, openWorkouts: true,
  }));
  return device;
}

const openPlan = (weight, done = false) => ({
  currentCycle: 1, currentIndex: 1, selectedIndex: 2, programVersion: 'kelani-program-profiles-v6',
  workouts: [workoutSnapshot, {
    type: 'training', number: 2, completed: false,
    lifts: [{ lift: 'Squat', sets: [{ reps: 3, weight, adjustedWeight: weight, done }] }],
  }, { type: 'training', number: 3 }],
});

test('open workouts transfer only the active slot and keep divergent offline edits for review', async () => {
  const service = { ...sharedSyncService(), progressPriority: true };
  const a = openDevice(service, 1);
  const b = openDevice(service, 2);
  a.save(fixture);
  await a.sync();
  expect(await b.sync()).toBe('restored');
  a.save({ inProgress: openPlan(55) });
  await a.sync({ automatic: true });
  const remote = (await service.readInitialProfile()).profile;
  expect(remote.inProgress).toBeUndefined();
  expect(remote.openWorkout.workout).toEqual(openPlan(55).workouts[1]);
  expect(await b.sync({ automatic: true })).toBe('received');
  expect(b.read().openWorkout).toEqual(remote.openWorkout);
  b.save({ inProgress: openPlan(55, true) });
  await b.sync({ automatic: true });
  expect(await a.sync({ automatic: true })).toBe('received');
  expect(a.read().openWorkout.workout.lifts[0].sets[0].done).toBe(true);
  a.save({ inProgress: openPlan(60) });
  b.save({ inProgress: openPlan(65) });
  await a.sync({ automatic: true });
  const onConflict = vi.fn();
  expect(await b.sync({ automatic: true, onConflict })).toBe('conflict');
  expect(onConflict.mock.calls[0][0].openWorkoutConflict).toBe(true);
  expect(b.read().inProgress).toEqual(openPlan(65));
  expect((await service.readInitialProfile()).profile.openWorkout.workout).toEqual(openPlan(60).workouts[1]);
  expect(await applyInitialProfileBasis({
    ...b.options, basis: 'account', expected: onConflict.mock.calls[0][1],
  })).toBe('restored');
  expect(b.read().openWorkout.workout).toEqual(openPlan(60).workouts[1]);
  expect(readProfileSyncRecovery(b.options.storage, b.options.session.account)[0].profile.inProgress)
    .toEqual(openPlan(65));
});

test('sync without open workout permission ignores the draft and keeps it on the account', async () => {
  const service = { ...sharedSyncService(), progressPriority: true };
  const a = openDevice(service, 1);
  const b = newDevice(service, 2);
  a.save({ ...fixture, inProgress: openPlan(55) });
  await a.sync();
  await b.sync();
  expect(b.read().openWorkout).toBeUndefined();
  b.save({ language: 'nl', inProgress: openPlan(70) });
  await b.sync({ automatic: true });
  expect((await service.readInitialProfile()).profile.openWorkout.workout).toEqual(openPlan(55).workouts[1]);
});

test('open workout resets explicitly and a completed workout retires an unchanged draft', async () => {
  const service = { ...sharedSyncService(), progressPriority: true };
  const a = openDevice(service, 1);
  const b = openDevice(service, 2);
  a.save({ ...fixture, inProgress: openPlan(55) });
  await a.sync();
  await b.sync();
  a.save({ inProgress: null });
  await a.sync({ automatic: true });
  expect(await b.sync({ automatic: true })).toBe('received');
  expect(b.read().openWorkout).toBeUndefined();
  a.save({ inProgress: openPlan(60, true) });
  await a.sync({ automatic: true });
  await b.sync({ automatic: true });
  a.save({ inProgress: null, history: [...fixture.history, ...completedRows(2, ['Squat'])] });
  await a.sync({ automatic: true });
  expect(await b.sync({ automatic: true })).toBe('restored');
  expect(b.read().openWorkout).toBeUndefined();
  expect(b.read().history.length).toBe(fixture.history.length + 1);
});

test('open workout received on an empty device is restored in the actual app', async () => {
  const service = { ...sharedSyncService(), progressPriority: true };
  const a = openDevice(service, 1);
  const b = openDevice(service, 2);
  a.save({ ...fixture, language: 'en', inProgress: openPlan(55, true) });
  await a.sync();
  expect(await b.sync()).toBe('restored');
  localStorage.clear();
  replaceProfile(localStorage, b.read());
  render(<App />);
  await screen.findByText('Resume workout', {}, { timeout: 5000 });
  const state = readProfile(localStorage).inProgress;
  expect(state.currentIndex).toBe(1);
  expect(state.workouts[1].lifts[0].sets[0]).toMatchObject({ weight: 55, done: true });
  expect(state.workouts[0].completed).toBe(true);
  localStorage.clear();
}, 10000);

test('open workout follow-up tap during commit survives and uploads on the next pass', async () => {
  const service = { ...sharedSyncService(), progressPriority: true };
  const a = openDevice(service, 1);
  a.save(fixture);
  await a.sync();
  const replace = service.replaceInitialProfile;
  let active = true;
  a.save({ inProgress: openPlan(55) });
  service.replaceInitialProfile = async (...args) => {
    const result = await replace(...args);
    a.save({ inProgress: openPlan(55, true) });
    active = false;
    return result;
  };
  expect(await a.sync({ automatic: true, isActive: () => active })).toBe('changed');
  expect(a.read().inProgress).toEqual(openPlan(55, true));
  service.replaceInitialProfile = replace;
  expect(await a.sync({ automatic: true })).toBe('uploaded');
  expect((await service.readInitialProfile()).profile.openWorkout.workout.lifts[0].sets[0].done).toBe(true);
});

test('open workout edits on another device cannot be overwritten by offline completion', async () => {
  const service = { ...sharedSyncService(), progressPriority: true };
  const a = openDevice(service, 1);
  const b = openDevice(service, 2);
  a.save({ ...fixture, inProgress: openPlan(55) });
  await a.sync();
  await b.sync();
  a.save({ inProgress: openPlan(60) });
  await a.sync();
  b.save({ openWorkout: null, history: [...fixture.history, ...completedRows(2, ['Squat'])] });
  expect(await b.sync({ automatic: true })).toBe('conflict');
  expect(b.read().history.length).toBe(fixture.history.length + 1);
  expect((await service.readInitialProfile()).profile.openWorkout.workout).toEqual(openPlan(60).workouts[1]);
});

test('lift priority syncs separately from route and clearing it propagates', async () => {
  const { devices: [phone, web] } = await connectThreeDevices();
  phone.save({ trainingFocus: 'practical', liftPriority: 'Deadlift' });
  await phone.sync();
  await web.sync();
  expect(web.read()).toMatchObject({ trainingFocus: 'practical', liftPriority: 'Deadlift' });
  web.save({ liftPriority: 'none' });
  await web.sync();
  await phone.sync();
  expect(phone.read()).toMatchObject({ trainingFocus: 'practical', liftPriority: 'none' });
});

async function editSquat(device, weight) {
  const { correctWorkout } = await import('./workoutCorrection');
  const profile = device.read();
  const original = profile.history[0].workoutSnapshot;
  const blocks = JSON.parse(JSON.stringify(original.lifts));
  blocks[0].sets[0].weight = weight;
  const { history, prs, oneRMs } = await correctWorkout({ ...profile, original, blocks,
    key: '1:1', notes: { 'lift:Squat:standard': 'test' } });
  device.save({ history, prs, oneRMs });
}

test('a saved workout correction syncs both ways but parallel corrections need review', async () => {
  const { devices: [phone, web, other] } = await connectThreeDevices();
  const started = { ...workoutSnapshot, completed: false, number: 2 };
  web.save({ inProgress: { currentCycle: 1, currentIndex: 1, workouts: [workoutSnapshot, started] } });
  await editSquat(phone, 135);
  await phone.sync();
  await web.sync();
  expect(web.read().oneRMs.Squat).toBe(135);
  expect(web.read().history[1].workoutSnapshot.exerciseNotes['lift:Squat:standard']).toBe('test');
  expect(web.read().inProgress.workouts).toEqual([web.read().history[0].workoutSnapshot, started]);
  await editSquat(web, 115);
  await web.sync();
  await phone.sync();
  expect(phone.read().oneRMs.Squat).toBe(115);
  expect(phone.read().prs.Squat).toBeCloseTo(126.5);
  await editSquat(other, 120);
  expect(await other.sync()).toBe('merge-conflict');
});

test('a scheduled program change syncs without replacing an open set or note', async () => {
  const service = { ...sharedSyncService(), progressPriority: true };
  const a = openDevice(service, 1);
  const b = openDevice(service, 2);
  const inProgress = openPlan(55, true);
  inProgress.workouts[1].exerciseNotes = { Squat: 'Keep' };
  a.save({ ...fixture, language: 'en', inProgress });
  await a.sync();
  await b.sync();
  b.save({ workoutSetup: { version: 1, progression: 'Bench', meetDayEnabled: false } });
  await b.sync();
  await a.sync();
  expect(a.read().workoutSetup.progression).toBe('Bench');
  localStorage.clear();
  replaceProfile(localStorage, a.read());
  render(<App />);
  await screen.findByText('Resume workout', {}, { timeout: 5000 });
  const result = readProfile(localStorage);
  expect(result.workoutSetup.progression).toBe('Bench');
  expect(result.inProgress.workouts[1].exerciseNotes).toEqual({ Squat: 'Keep' });
  expect(result.inProgress.workouts[1].lifts[0].sets[0]).toMatchObject({ weight: 55, done: true });
  localStorage.clear();
}, 10000);

test('progressive route survives a missing preference, completion and explicit switch back', async () => {
  const service = { ...sharedSyncService(), progressPriority: true };
  const web = openDevice(service, 1);
  const phone = openDevice(service, 2);
  const setup = { version: 1, meetDayEnabled: false, progression: 'none' };
  web.save({ ...fixture, language: 'en', trainingFocus: 'practical', workoutSetup: setup });
  await web.sync();
  await phone.sync();
  phone.save({ workoutSetup: { version: 1, meetDayEnabled: false } });
  await phone.sync({ automatic: true });
  expect((await service.readInitialProfile()).profile.workoutSetup.progression).toBe('none');
  await web.sync({ automatic: true });
  expect(web.read().workoutSetup.progression).toBe('none');
  phone.save({ workoutSetup: setup, history: [...fixture.history, ...completedRows(2, ['Squat'])] });
  await phone.sync({ automatic: true });
  expect((await service.readInitialProfile()).profile.workoutSetup.progression).toBe('none');
  await web.sync({ automatic: true });
  expect(web.read().workoutSetup.progression).toBe('none');
  expect(web.read().history).toHaveLength(3);
  expect(phone.read().workoutSetup.progression).toBe('none');
  web.save({ workoutSetup: { ...setup, progression: 'off' } });
  await web.sync({ automatic: true });
  await phone.sync({ automatic: true });
  expect(phone.read().workoutSetup.progression).toBe('off');
});

test('a newer workout from a legacy client does not reset a progressive route', async () => {
  const service = { ...sharedSyncService(), progressPriority: true };
  const web = newDevice(service, 1);
  const phone = newDevice(service, 2);
  web.save({ ...fixture, trainingFocus: 'practical', workoutSetup: { progression: 'Bench' } });
  await web.sync();
  await phone.sync();
  phone.save({ workoutSetup: { meetDayEnabled: true }, history: [...fixture.history, ...completedRows(2, ['Squat'])] });
  await phone.sync({ automatic: true });
  expect(phone.read().workoutSetup.progression).toBe('Bench');
  expect((await service.readInitialProfile()).profile.workoutSetup).toEqual({ progression: 'Bench', meetDayEnabled: true });
  await web.sync({ automatic: true });
  expect(web.read().workoutSetup.progression).toBe('Bench');
  expect(web.read().history).toHaveLength(3);
});

test('downloading later history preserves a local route omitted by an old phone', async () => {
  const service = { ...sharedSyncService(), progressPriority: true };
  const web = newDevice(service, 1);
  const phone = newDevice(service, 2);
  phone.save({ ...fixture, trainingFocus: 'practical', workoutSetup: { version: 1 } });
  await phone.sync();
  await web.sync();
  web.save({ workoutSetup: { version: 1, progression: 'none' } });
  phone.save({ history: [...fixture.history, ...completedRows(2, ['Squat'])] });
  await phone.sync({ automatic: true });
  await web.sync({ automatic: true });
  expect(web.read().history).toHaveLength(3);
  expect(web.read().workoutSetup.progression).toBe('none');
  await web.sync({ automatic: true });
  expect((await service.readInitialProfile()).profile.workoutSetup.progression).toBe('none');
});

test('open variant workout transfers to a second device and restores the original exercise', async () => {
  const service = { ...sharedSyncService(), progressPriority: true };
  const a = openDevice(service, 1);
  const b = openDevice(service, 2);
  a.save(fixture);
  await a.sync();
  expect(await b.sync()).toBe('restored');
  const plan = openPlan(55);
  const original = plan.workouts[1];
  plan.workouts[1] = replaceLift(original, 0, 'exerciseFrontSquat', [40]);
  a.save({ inProgress: plan });
  await a.sync({ automatic: true });
  expect(await b.sync({ automatic: true })).toBe('received');
  const draft = b.read().openWorkout;
  expect(draft.programVersion).not.toBe(plan.programVersion);
  expect(draft.workout.lifts[0].exerciseId).toBe('exerciseFrontSquat');
  const restored = replaceLift(draft.workout, 0, null);
  expect(restored.lifts[0]).toEqual(original.lifts[0]);
  b.save({ inProgress: { ...plan, workouts: [workoutSnapshot, restored] } });
  await b.sync({ automatic: true });
  expect(await a.sync({ automatic: true })).toBe('received');
  expect(a.read().openWorkout.workout.lifts[0]).toEqual(original.lifts[0]);
});

test('welcome registration on an empty device uploads the first completed onboarding profile', async () => {
  localStorage.clear();
  const service = { ...startedService(), progressPriority: true };
  render(<App syncService={service} />);
  const click = name => fireEvent.click(screen.getByRole('button', { name }));
  const change = (field, value) => fireEvent.change(field, { target: { value } });
  await screen.findByText('Get started', {}, { timeout: 5000 });
  click('Sign in');
  click('Create account');
  change(screen.getByLabelText('Email address'), fixtureEmail);
  click('Send registration code');
  change(await screen.findByLabelText('One-time code'), '123456');
  expect(readProfileSyncPreference(localStorage).enabled).toBe(false);
  click('Create account');
  await waitFor(() => expect(readProfileSyncPreference(localStorage).enabled).toBe(true));
  expect(service.requestRegistrationCode).toHaveBeenCalledWith(fixtureEmail);
  expect(service.requestCode).not.toHaveBeenCalled();
  expect(service.seedInitialProfile).not.toHaveBeenCalled();
  if (screen.queryByRole('dialog')) click('Close');
  click('Get started');
  change(screen.getByLabelText(/First name or nickname/), 'SampleNickname');
  click('Next');
  change(screen.getByLabelText('Body weight'), '80');
  for (const [lift, weight] of Object.entries(maxes)) {
    change(screen.getByRole('spinbutton',{name:lift+' Weight'}), String(weight));
  }
  click('Next');
  click('Next');
  click('Start training');
  await screen.findByText('Your program is ready');
  await waitFor(() => expect(service.seedInitialProfile).toHaveBeenCalledTimes(1), {timeout: 6000});
  const first = service.seedInitialProfile.mock.calls[0][1].profile;
  expect(first.prs).toMatchObject(maxes);
  expect(validateProfile(first)).toBe(true);
  expect(JSON.stringify(first)).not.toContain('SampleNickname');
}, 20000);

test('rest day correction syncs and survives backup restore with a started workout', async () => {
  const { correctRestDay } = await import('./workoutCorrection');
  const { devices: [phone, web, restored] } = await connectThreeDevices();
  const rest = { type: 'rest', completed: true, number: 2, completedAt: '2025-03-31T12:00:00Z' };
  const started = { ...workoutSnapshot, completed: false, number: 3 };
  phone.save({ history: [...phone.read().history, { cycle: 1, workoutNumber: 2, restDay: true,
    completionOnly: true, date: '31-3-2025', workoutSnapshot: rest }] });
  await phone.sync();
  await web.sync();
  web.save({ inProgress: { currentCycle: 1, currentIndex: 2, workouts: [workoutSnapshot, rest, started] } });
  const profile = phone.read();
  const { history } = await correctRestDay({ ...profile, key: '1:2', dateKey: '2025-03-30',
    original: profile.history.find(row => row.restDay).workoutSnapshot });
  phone.save({ history });
  await phone.sync();
  await web.sync();
  const backup = JSON.parse(JSON.stringify(web.read()));
  expect(validateProfile(backup)).toBeTruthy();
  storeImportedBackup(restored.options.storage, backup);
  const saved = restored.read();
  expect(saved.history.find(row => row.restDay).date).toBe('30-3-2025');
  expect(saved.inProgress.workouts).toEqual([workoutSnapshot, history.find(row => row.restDay).workoutSnapshot, started]);
});

test('date-only workout correction syncs all lifts while preserving strength and open sets', async () => {
  const { correctWorkout } = await import('./workoutCorrection');
  const { devices: [phone, web] } = await connectThreeDevices();
  const started = { ...workoutSnapshot, completed: false, number: 2 };
  web.save({ inProgress: { currentCycle: 1, currentIndex: 1, workouts: [workoutSnapshot, started] } });
  const profile = phone.read();
  const original = profile.history[0].workoutSnapshot;
  const { history } = await correctWorkout({ ...profile, original, blocks: original.lifts,
    key: '1:1', notes: {}, dateKey: '2025-03-30' });
  phone.save({ history });
  await phone.sync();
  await web.sync();
  const saved = web.read();
  expect(saved.history.map(row => row.date)).toEqual(original.lifts.map(() => '30-3-2025'));
  expect(saved.inProgress.workouts).toEqual([history[0].workoutSnapshot, started]);
  expect(saved.prs).toEqual(profile.prs);
  expect(saved.oneRMs).toEqual(profile.oneRMs);
});

test.each([[false, false], [true, false], [false, true], [true, true]])('offline sets survive a dropped upload (server applied: %s, restart: %s)', async (applied, restart) => {
  const service = { ...sharedSyncService(), progressPriority: true };
  const a = openDevice(service, 1);
  const b = openDevice(service, 2);
  a.save(fixture);
  await a.sync();
  await b.sync();
  const plan = count => {
    const data = openPlan(55);
    const lift = data.workouts[1].lifts[0];
    lift.sets = [0, 1, 2].map(i => ({ ...lift.sets[0], done: i < count }));
    return data;
  };
  a.save({ inProgress: plan(0) });
  await a.sync({ automatic: true });
  await b.sync({ automatic: true });
  const replace = service.replaceInitialProfile;
  a.save({ inProgress: plan(1) });
  service.replaceInitialProfile = async (...args) => {
    if (applied) expect((await replace(...args)).applied).toBe(true);
    expect(JSON.parse(a.options.storage.getItem(PROFILE_SYNC_BASE_KEY)).pendingDraft.draft.workout)
      .toEqual(plan(1).workouts[1]);
    a.save({ inProgress: plan(2) });
    throw new TypeError('Connection lost');
  };
  await expect(a.sync({ automatic: true })).rejects.toThrow('Connection lost');
  expect(a.read().inProgress).toEqual(plan(2));
  service.replaceInitialProfile = replace;
  const resumed = restart ? a.restart() : a;
  expect(await resumed.sync({ automatic: true })).toBe('uploaded');
  expect(await b.sync({ automatic: true })).toBe('received');
  expect(b.read().openWorkout.workout).toEqual(plan(2).workouts[1]);
  expect(JSON.parse(resumed.options.storage.getItem(PROFILE_SYNC_BASE_KEY)).pendingDraft).toBeUndefined();
  expect(resumed.read().inProgress).toEqual(plan(2));
});

test.each([false, true])('a different account draft after a lost response still requires review (completed: %s)', async completed => {
  const service = { ...sharedSyncService(), progressPriority: true };
  const a = openDevice(service, 1);
  const b = openDevice(service, 2);
  a.save(fixture);
  await a.sync();
  await b.sync();
  a.save({ inProgress: openPlan(55, true) });
  service.replaceInitialProfile.mockRejectedValueOnce(new TypeError('Connection lost'));
  await expect(a.sync({ automatic: true })).rejects.toThrow('Connection lost');
  const history = [...fixture.history, ...completedRows(2, ['Squat', 'Bench'])];
  a.save(completed ? { inProgress: null, history } : { inProgress: openPlan(60, true) });
  b.save({ inProgress: openPlan(65, true) });
  expect(await b.sync({ automatic: true })).toBe('uploaded');
  const resumed = a.restart();
  expect(await resumed.sync({ automatic: true })).toBe('conflict');
  if (completed) expect(resumed.read().history).toEqual(history);
  else expect(resumed.read().inProgress).toEqual(openPlan(60, true));
  expect((await service.readInitialProfile()).profile.openWorkout.workout).toEqual(openPlan(65, true).workouts[1]);
});

test.each(['offline', 'set', 'completion'])('offline completion survives restart after a lost %s response', async stage => {
  const service = { ...sharedSyncService(), progressPriority: true };
  const phone = openDevice(service, 1);
  const other = openDevice(service, 2);
  phone.save(fixture);
  await phone.sync();
  await other.sync();
  const dropReply = () => {
    const replace = service.replaceInitialProfile;
    service.replaceInitialProfile = async (...args) => {
      const result = await replace(...args);
      expect(result.applied).toBe(true);
      throw new TypeError('Lost response');
    };
    return () => { service.replaceInitialProfile = replace; };
  };
  if (stage === 'set') {
    phone.save({ inProgress: openPlan(60, true) });
    const restore = dropReply();
    await expect(phone.sync({ automatic: true })).rejects.toThrow('Lost response');
    restore();
  }
  const rows = completedRows(2, ['Squat', 'Bench']);
  phone.save({ inProgress: null, history: [...fixture.history, ...rows] });
  service.readInitialProfile.mockRejectedValueOnce(new TypeError('Offline'));
  await expect(phone.sync({ automatic: true })).rejects.toThrow('Offline');
  if (stage === 'completion') {
    const restore = dropReply();
    await expect(phone.sync({ automatic: true })).rejects.toThrow('Lost response');
    restore();
  }
  const resumed = phone.restart();
  expect(await resumed.sync({ automatic: true })).toBe('uploaded');
  await resumed.sync({ automatic: true });
  await other.sync({ automatic: true });
  for (const profile of [resumed.read(), other.read(), (await service.readInitialProfile()).profile]) {
    expect(profile.history.filter(row => row.workoutNumber === 2)).toEqual(rows);
    expect(profile.openWorkout ?? null).toBeNull();
  }
});

async function offlineDatePair(existingRest) {
  const service = { ...sharedSyncService(), progressPriority: true };
  const phone = openDevice(service, 1);
  const web = openDevice(service, 2);
  const rest = { cycle: 1, workoutNumber: 2, restDay: true, completionOnly: true, date: '28-11-2025',
    workoutSnapshot: { type: 'rest', number: 2, completed: true, completedAt: '2025-11-28T12:00:00Z' } };
  phone.save({ ...fixture, history: existingRest ? [...fixture.history, rest] : fixture.history });
  await phone.sync();
  await web.sync();
  return { service, phone, web, rest };
}

async function changeOfflineDate(device, number, dateKey) {
  const { correctWorkout, correctRestDay } = await import('./workoutCorrection');
  const profile = device.read();
  const original = profile.history.find(row => row.workoutNumber === number).workoutSnapshot;
  const correct = original.type === 'rest' ? correctRestDay : correctWorkout;
  const { history } = await correct({ ...profile, original, key: '1:' + number, dateKey,
    blocks: original.lifts, notes: {} });
  device.save({ history });
}

test.each(['new rest', 'new rest corrected offline', 'corrected rest', 'corrected workout'])('%s survives offline save, lost reply and two restarts', async scenario => {
  const newRest = scenario.startsWith('new rest');
  const { service, phone, web, rest } = await offlineDatePair(!newRest);
  const number = scenario === 'corrected workout' ? 1 : 2;
  if (newRest) phone.save({ history: [...phone.read().history, rest] });
  if (scenario !== 'new rest') await changeOfflineDate(phone, number, '2025-11-27');
  const expected = phone.read().history;
  service.readInitialProfile.mockRejectedValueOnce(new TypeError('Offline'));
  await expect(phone.sync({ automatic: true })).rejects.toThrow('Offline');
  const resumed = phone.restart();
  const replace = service.replaceInitialProfile;
  resumed.options.service.replaceInitialProfile = async (...args) => {
    expect((await replace(...args)).applied).toBe(true);
    throw new TypeError('Lost response');
  };
  await expect(resumed.sync({ automatic: true })).rejects.toThrow('Lost response');
  const reopened = resumed.restart();
  reopened.options.service.replaceInitialProfile = replace;
  const revision = (await service.readInitialProfile()).revision;
  expect(await reopened.sync({ automatic: true })).toBe('uploaded');
  await web.sync({ automatic: true });
  expect((await service.readInitialProfile()).revision).toBe(revision);
  for (const profile of [reopened.read(), web.read(), (await service.readInitialProfile()).profile]) {
    expect(profile.history).toEqual(expected);
    expect(profile.history.filter(row => row.workoutNumber === number).map(row => row.date))
      .toEqual(number === 1 ? ['27-11-2025', '27-11-2025'] : [scenario === 'new rest' ? rest.date : '27-11-2025']);
    expect(profile.prs).toEqual(fixture.prs);
  }
});

test.each([1, 2])('parallel offline date corrections require review after restart for slot %i', async number => {
  const { service, phone, web } = await offlineDatePair(true);
  await changeOfflineDate(phone, number, '2025-11-26');
  await changeOfflineDate(web, number, '2025-11-27');
  await web.sync({ automatic: true });
  const resumed = phone.restart();
  expect(await resumed.sync({ automatic: true })).toBe('merge-conflict');
  const dateOf = profile => profile.history.find(row => row.workoutNumber === number).date;
  expect(dateOf(resumed.read())).toBe('26-11-2025');
  expect(dateOf((await service.readInitialProfile()).profile)).toBe('27-11-2025');
});

test.each([true, false])('offline load corrections survive stale reconnect and lost response (stale first: %s)', async staleFirst => {
  const { service, devices: [phone, web, tablet] } = await connectThreeDevices();
  await editSquat(phone, 135);
  await phone.sync();
  await web.sync();
  await tablet.sync();
  await editSquat(phone, 125);
  await editSquat(phone, 115);
  web.save({ restTimeSeconds: 180, restDurations: { work: 180 } });
  if (staleFirst) await web.sync();
  const resumed = phone.restart();
  const replace = service.replaceInitialProfile;
  resumed.options.service.replaceInitialProfile = async (...args) => {
    expect((await replace(...args)).applied).toBe(true);
    throw new TypeError('Lost response');
  };
  await expect(resumed.sync()).rejects.toThrow('Lost response');
  const reopened = resumed.restart();
  reopened.options.service.replaceInitialProfile = replace;
  await web.sync();
  await reopened.sync();
  await tablet.sync();
  for (const device of [web, reopened, tablet]) {
    const saved = device.restart().read();
    expect(saved.restDurations.work).toBe(180);
    expect(saved.restTimeSeconds).toBe(device === web ? 180 : device === reopened ? 480 : undefined);
    expect(saved.history).toHaveLength(2);
    expect(saved.oneRMs.Squat).toBe(115);
    expect(saved.prs.Squat).toBeCloseTo(126.5);
    expect(calculatePrsFromHistory(saved.history).Squat).toBeCloseTo(126.5);
    for (const row of saved.history) {
      expect(row.workoutSnapshot.lifts[0].sets[0].weight).toBe(115);
      expect(row.workoutSnapshot.lifts[1].sets[0].weight).toBe(50);
    }
  }
});

test.each(['account', 'device'])('conflicting load edits respect the %s choice and allow a later correction', async side => {
  const { devices: [phone, web, tablet] } = await connectThreeDevices();
  await editSquat(phone, 140);
  await editSquat(web, 110);
  await phone.sync();
  const review = vi.fn();
  expect(await web.sync({ onMergeConflict: review })).toBe('merge-conflict');
  expect(web.read().oneRMs.Squat).toBe(110);
  expect(phone.read().oneRMs.Squat).toBe(140);
  await resolveProfileSyncRecords({ ...web.options, expected: review.mock.lastCall[1],
    choices: { workouts: { '1:1': side } } });
  const selected = side === 'account' ? 140 : 110;
  for (const device of [phone, web, tablet]) {
    await device.sync();
    expect(device.read().oneRMs.Squat).toBe(selected);
    expect(device.read().prs.Squat).toBeCloseTo(selected * 1.1);
  }
  await editSquat(tablet, 120);
  await tablet.sync();
  for (const device of [phone, web, tablet]) {
    await device.sync();
    const profile = device.restart().read();
    expect(profile.oneRMs.Squat).toBe(120);
    expect(profile.prs.Squat).toBeCloseTo(132);
    expect(profile.history[0].workoutSnapshot.lifts[0].sets[0].weight).toBe(120);
  }
});

test('offline rest duration survives restart and can be reverted without editing history', async () => {
  const { service, devices: [phone, web] } = await connectThreeDevices();
  const before = phone.read();
  phone.save({ restDurations: { ...before.restDurations, work: 270 } });
  service.readInitialProfile.mockRejectedValueOnce(new TypeError('Offline'));
  await expect(phone.sync({ automatic: true })).rejects.toThrow('Offline');
  const resumed = phone.restart();
  expect(resumed.read().restDurations.work).toBe(270);
  expect(web.read().restDurations.work).toBe(240);
  await resumed.sync({ automatic: true });
  await web.sync();
  expect(web.read().restDurations.work).toBe(270);
  resumed.save({ restDurations: before.restDurations });
  await resumed.sync();
  await web.sync();
  for (const device of [resumed, web]) {
    const saved = device.restart().read();
    expect(saved.restDurations).toEqual(before.restDurations);
    expect(saved.history).toEqual(before.history);
    expect(saved.oneRMs).toEqual(before.oneRMs);
    expect(saved.prs).toEqual(before.prs);
  }
});

test('offline restart reaches a green sync status without opening the account after a failed reconnect', async () => {
  const account = 'fixture-account';
  const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
  const credential = JSON.stringify({ account, email: fixtureEmail, refreshToken: 'first-refresh' });
  vi.stubGlobal('kelaniDesktop', { profileSyncCredential: {
    loadCredential: async () => ({ credential }), saveCredential: vi.fn(),
  } });
  try {
    localStorage.setItem('language', 'en');
    replaceProfile(localStorage, fixture);
    localStorage.setItem('kelani-profile-sync-v1', JSON.stringify({ enabled: true, account }));
    const service = { ...sharedSyncService(), progressPriority: true,
      refreshSession: vi.fn(async () => ({ account, token: 'access', refreshToken: 'rotated' }))
        .mockRejectedValueOnce(new TypeError('Failed to fetch')),
    };
    render(<App syncService={service} />);
    const header = within(await screen.findByTestId('app-header', {}, { timeout: 3500 }));
    expect(header.getByRole('button', { name: translations.en.profileSyncShort })).toHaveAttribute('data-neutral');
    online.mockReturnValue(true);
    fireEvent(window, new Event('online'));
    await header.findByRole('button', { name: translations.en.profileSyncHealthy }, { timeout: 5500 });
    expect(service.refreshSession).toHaveBeenCalledTimes(2);
    expect(service.seedInitialProfile).toHaveBeenCalledTimes(1);

    // Stay signed in, lose connectivity again and miss the online event.
    online.mockReturnValue(false);
    fireEvent(window, new Event('offline'));
    expect(header.getByRole('button', { name: translations.en.profileSyncShort })).toHaveAttribute('data-neutral');
    const reads = service.readInitialProfile.mock.calls.length;
    online.mockReturnValue(true);
    await header.findByRole('button', { name: translations.en.profileSyncHealthy }, { timeout: 4500 });
    expect(service.readInitialProfile.mock.calls.length).toBeGreaterThan(reads);

    // Android may resume without a WebView visibility or focus event.
    online.mockReturnValue(false);
    fireEvent(window, new Event('offline'));
    const beforeResume = service.readInitialProfile.mock.calls.length;
    online.mockReturnValue(true);
    fireEvent(window, new Event('kelani-app-resumed'));
    await header.findByRole('button', { name: translations.en.profileSyncHealthy });
    expect(service.readInitialProfile).toHaveBeenCalledTimes(beforeResume + 1);

    // The session is healthy but the first profile read after reconnect fails.
    // Retry the read without signing in again or repeating the initial upload.
    online.mockReturnValue(false);
    fireEvent(window, new Event('offline'));
    service.readInitialProfile.mockRejectedValueOnce(Object.assign(new Error('Unavailable'), { status: 503 }));
    online.mockReturnValue(true);
    fireEvent(window, new Event('online'));
    await header.findByRole('button', { name: translations.en.profileSyncError });
    await header.findByRole('button', { name: translations.en.profileSyncHealthy }, { timeout: 4500 });
    expect(service.refreshSession).toHaveBeenCalledTimes(2);
    expect(service.seedInitialProfile).toHaveBeenCalledTimes(1);
  } finally {
    cleanup();
    online.mockRestore();
    vi.unstubAllGlobals();
  }
}, 21000);
