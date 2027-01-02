import fs from 'node:fs';
import path from 'node:path';
import { normalizeCalendarIntegrationSettings } from './calendarIntegration';
import {
  AUTO_BACKUP_PATH,
  writeAutomaticBackup,
  buildBackupPayload,
  buildBackupSummary,
  buildManualBackupFilename,
  createBodyDataEntry,
  formatAutomaticBackupTimestamp,
  formatLocalIsoTimestamp,
  isVerifiedAutomaticBackupStatus,
  isVerifiedManualBackupStatus,
  removeLegacyBrowserAutomaticBackup,
  replaceBodyDataEntryForDay,
  shouldRetryAutomaticBackup,
  storeImportedBackup,
  validateBackupPayload,
  validateImportedBackup,
} from './App';

test('uses a v2-specific automatic backup filename that cannot collide with the legacy app', () => {
  expect(AUTO_BACKUP_PATH).toBe(
    'Kelani SBD Tracker/Automatic Backups/kelani-sbd-tracker-v2-autosave.json'
  );
});

test('keeps the Documents backup compatible with Android 10 and older only', () => {
  const manifest = fs.readFileSync(
    path.resolve(process.cwd(), 'android/app/src/main/AndroidManifest.xml'),
    'utf8'
  );

  expect(manifest).toMatch(
    /android\.permission\.READ_EXTERNAL_STORAGE"\s+android:maxSdkVersion="29"/
  );
  expect(manifest).toMatch(
    /android\.permission\.WRITE_EXTERNAL_STORAGE"\s+android:maxSdkVersion="29"/
  );
});

test('uses the local wall-clock time in manual backup filenames and records the offset', () => {
  const localDate = new Date(2030, 3, 5, 9, 7, 15, 570);
  const data = makeStoredData();
  const backup = buildBackupPayload(data, { now: localDate, appVersion: 'test' });

  expect(buildManualBackupFilename(localDate)).toBe(
    'kelani-sbd-tracker-backup-2030-04-05-0907.json'
  );
  expect(backup.exportedAt).toBe(localDate.toISOString());
  expect(backup.exportedAtLocal).toBe(formatLocalIsoTimestamp(localDate));
  expect(backup.exportedAtLocal).toMatch(
    /^2030-04-05T09:07:15\.570[+-]\d{2}:\d{2}$/
  );
});

test('recognizes only a verified manual export status', () => {
  expect(isVerifiedManualBackupStatus({
    ok: true,
    source: 'manual',
    verified: true,
    exportedAt: '2030-04-05T07:07:15.570Z',
  })).toBe(true);
  expect(isVerifiedManualBackupStatus({
    ok: true,
    source: 'automatic',
    verified: true,
    exportedAt: '2030-04-05T07:07:15.570Z',
  })).toBe(false);
  expect(isVerifiedManualBackupStatus({
    ok: true,
    source: 'manual',
    verified: false,
    exportedAt: '2030-04-05T07:07:15.570Z',
  })).toBe(false);
});

test('an import invalidates the previous automatic backup status', () => {
  const values = new Map([
    ['kelani-sbd-tracker-auto-backup-status', '{"ok":true}'],
    ['kelani-sbd-tracker-manual-backup-status', '{"ok":true}'],
  ]);
  const storage = {
    setItem: (key, value) => values.set(key, value),
    removeItem: key => values.delete(key),
  };
  const importedData = makeStoredData({ currentCycle: 4 });

  storeImportedBackup(storage, importedData);

  expect(JSON.parse(values.get('kel-powerlifting-user-data-v1'))).toEqual(importedData);
  expect(values.has('kelani-sbd-tracker-auto-backup-status')).toBe(false);
  expect(values.has('kelani-sbd-tracker-manual-backup-status')).toBe(true);
});

test('export and import preserve manually deleted calendar workouts', () => {
  const data = makeStoredData({ calendarIntegration: normalizeCalendarIntegrationSettings({
    enabled: true, calendarId: '7', eventMappings: [{
      cycleId: 8, workoutId: 12, calendarId: '7', eventId: '42', deletedExternally: true,
    }],
  }) });
  const exported = JSON.parse(JSON.stringify(buildBackupPayload(data)));
  expect(validateImportedBackup(exported)).toBe(true);
  const values = new Map();
  storeImportedBackup({ setItem: (key, value) => values.set(key, value), removeItem: key => values.delete(key) }, exported.data);
  const restored = JSON.parse(values.get('kel-powerlifting-user-data-v1'));
  expect(normalizeCalendarIntegrationSettings(restored.calendarIntegration).eventMappings[0])
    .toMatchObject({ cycleId: 8, workoutId: 12, eventId: '42', deletedExternally: true });
});

test('removes the obsolete full browser backup mirror before canonical persistence', () => {
  const storage = {
    values: new Map([
      ['kelani-sbd-tracker-autosave', '{large backup}'],
      ['kelani-sbd-tracker-auto-backup-status', '{"ok":false}'],
    ]),
    getItem(key) {
      return this.values.has(key) ? this.values.get(key) : null;
    },
    removeItem(key) {
      this.values.delete(key);
    },
  };

  expect(removeLegacyBrowserAutomaticBackup(storage, false)).toBe(true);
  expect(storage.getItem('kelani-sbd-tracker-autosave')).toBeNull();
  expect(storage.getItem('kelani-sbd-tracker-auto-backup-status')).toBeNull();
});

test('clears a stale failed browser-backup status even when its large mirror is already gone', () => {
  const values = new Map([
    ['kelani-sbd-tracker-auto-backup-status', '{"ok":false}'],
  ]);
  const storage = {
    getItem: key => values.has(key) ? values.get(key) : null,
    removeItem: key => values.delete(key),
  };

  expect(removeLegacyBrowserAutomaticBackup(storage, false)).toBe(true);
  expect(values.size).toBe(0);
});

test('never removes browser storage while running in the native shell', () => {
  const removeItem = jest.fn();
  const storage = {
    getItem: () => '{backup}',
    removeItem,
  };

  expect(removeLegacyBrowserAutomaticBackup(storage, true)).toBe(false);
  expect(removeItem).not.toHaveBeenCalled();
});

function makeStoredData(overrides = {}) {
  return {
    version: 1,
    history: [
      {
        cycle: 3,
        workoutNumber: 12,
        lift: 'Deadlift',
        topWeight: 140,
      },
    ],
    prs: {
      Squat: 145,
      Bench: 97.5,
      Deadlift: 180,
    },
    accessoryPRs: {},
    currentCycle: 3,
    bodyWeights: [],
    weightUnit: 'kg',
    meetPlannerAttempts: {},
    meetPrepChecklist: {},
    restTimeSeconds: 300,
    trainingModel: 'smart',
    programProfile: 'kelaniSbd',
    accessoryMode: 'off',
    preparationMode: 'off',
    cooldownMode: 'off',
    squatVariant: 'standard',
    deadliftVariant: 'standard',
    benchPressVariant: 'standard',
    inProgress: {
      programVersion: 'test-program',
      currentCycle: 3,
      currentIndex: 12,
      selectedIndex: 12,
      workouts: Array.from({ length: 13 }, (_, index) => ({ number: index + 1 })),
    },
    ...overrides,
  };
}

test('verifies an automatic backup only when the stored data matches exactly', () => {
  const data = makeStoredData();
  const backup = buildBackupPayload(data);

  expect(validateBackupPayload(backup, data)).toBe(true);
});

test('rejects an automatic backup containing stale workout progress', () => {
  const currentData = makeStoredData();
  const staleData = makeStoredData({
    currentCycle: 2,
    inProgress: {
      ...currentData.inProgress,
      currentCycle: 2,
      currentIndex: 4,
      selectedIndex: 4,
    },
  });
  const staleBackup = buildBackupPayload(staleData);

  expect(validateBackupPayload(staleBackup, currentData)).toBe(false);
});

test('a body update during C4W17 replaces the earlier daily point and is included in the backup', () => {
  const earlierEntry = {
    cycle: 4,
    workoutNumber: 15,
    date: '5-4-2030',
    timestamp: '2030-04-05T07:00:00.000Z',
    bodyWeight: 82.8,
  };
  const currentEntry = createBodyDataEntry({
    data: {
      bodyWeight: 82.6,
      bodyFat: 16.9,
      bodyWater: 55.4,
    },
    currentCycle: 4,
    workoutNumber: 17,
    now: new Date(2030, 3, 5, 13, 27, 35),
  });
  const bodyWeights = replaceBodyDataEntryForDay(
    [{ ...earlierEntry, date: currentEntry.date }],
    currentEntry
  );
  const data = makeStoredData({
    currentCycle: 4,
    bodyWeights,
    inProgress: {
      programVersion: 'test-program',
      currentCycle: 4,
      currentIndex: 16,
      selectedIndex: 16,
      workouts: Array.from({ length: 17 }, (_, index) => ({ number: index + 1 })),
    },
  });
  const backup = buildBackupPayload(data);

  expect(bodyWeights).toHaveLength(1);
  expect(backup.data.bodyWeights).toEqual([
    expect.objectContaining({
      cycle: 4,
      workoutNumber: 17,
      bodyWeight: 82.6,
      bodyFat: 16.9,
      bodyWater: 55.4,
    }),
  ]);
  expect(backup.summary).toMatchObject({
    currentCycle: 4,
    currentWorkout: 17,
    bodyDataEntries: 1,
    latestBodyDataTimestamp: currentEntry.timestamp,
    latestBodyDataCycle: 4,
    latestBodyDataWorkout: 17,
  });
  expect(validateBackupPayload(backup, data)).toBe(true);
});

test('accepts a well-formed legacy-compatible manual backup', () => {
  const data = makeStoredData({
    inProgress: undefined,
    bodyWeights: undefined,
  });

  expect(validateImportedBackup({
    storageKey: 'kel-powerlifting-user-data-v1',
    data,
  })).toBe(true);
  expect(validateImportedBackup({
    storageKey: 'kel-powerlifting-user-data-v1',
    data: { ...data, trainingFocus: 'beginnerSquat' },
  })).toBe(true);
  for (const liftPriority of ['none', 'Squat', 'Bench', 'Deadlift', 'invalid']) {
    expect(validateImportedBackup({
      storageKey: 'kel-powerlifting-user-data-v1',
      data: { ...data, trainingFocus: 'practical', liftPriority },
    })).toBe(liftPriority !== 'invalid');
  }
});

test('rejects malformed manual backup data before it can replace saved data', () => {
  const validEnvelope = {
    storageKey: 'kel-powerlifting-user-data-v1',
    data: makeStoredData(),
  };

  expect(validateImportedBackup({
    ...validEnvelope,
    data: { ...validEnvelope.data, history: {} },
  })).toBe(false);
  expect(validateImportedBackup({
    ...validEnvelope,
    data: { ...validEnvelope.data, prs: { Squat: 145, Bench: 97.5 } },
  })).toBe(false);
  expect(validateImportedBackup({
    ...validEnvelope,
    data: { ...validEnvelope.data, inProgress: { workouts: 'invalid' } },
  })).toBe(false);
  expect(validateImportedBackup({
    ...validEnvelope,
    data: { ...validEnvelope.data, currentCycle: 0 },
  })).toBe(false);
  expect(validateImportedBackup({
    ...validEnvelope,
    data: { ...validEnvelope.data, trainingFocus: 'unknown' },
  })).toBe(false);
  expect(validateImportedBackup({
    ...validEnvelope,
    data: {
      ...validEnvelope.data,
      cycleE1RMs: { Squat: 145, Bench: 97.5 },
    },
  })).toBe(true);
  expect(validateImportedBackup({
    ...validEnvelope,
    data: {
      ...validEnvelope.data,
      smartIdealRouteStartCycle: 0,
    },
  })).toBe(false);
  expect(validateImportedBackup({
    ...validEnvelope,
    data: {
      ...validEnvelope.data,
      strengthRatioMaxes: { eStrengthMax: -1 },
    },
  })).toBe(false);
  expect(validateImportedBackup({
    ...validEnvelope,
    data: {
      ...validEnvelope.data,
      checkForUpdatesAutomatically: 'yes',
    },
  })).toBe(false);
  expect(validateImportedBackup({
    ...validEnvelope,
    data: {
      ...validEnvelope.data,
      calendarIntegration: { enabled: true, calendarId: '7', defaultStartTime: '19:30' },
    },
  })).toBe(true);
  expect(validateImportedBackup({
    ...validEnvelope,
    data: { ...validEnvelope.data, calendarIntegration: [] },
  })).toBe(false);
});

test('does not treat failures, manual exports or unverified records as automatic backups', () => {
  expect(isVerifiedAutomaticBackupStatus({
    ok: true,
    source: 'automatic',
    verified: true,
    exportedAt: '2026-07-12T10:00:00.000Z',
  })).toBe(true);

  expect(isVerifiedAutomaticBackupStatus({
    ok: false,
    source: 'automatic',
    verified: false,
    attemptedAt: '2026-07-12T10:00:00.000Z',
  })).toBe(false);

  expect(isVerifiedAutomaticBackupStatus({
    ok: true,
    source: 'manual',
    verified: true,
    exportedAt: '2026-07-12T10:00:00.000Z',
  })).toBe(false);

  expect(isVerifiedAutomaticBackupStatus({
    ok: true,
    source: 'automatic',
    exportedAt: '2026-07-12T10:00:00.000Z',
  })).toBe(false);
});


test('formats the automatic backup timestamp compactly without seconds or year', () => {
  const localDate = new Date(2026, 6, 12, 10, 53, 37);

  expect(formatAutomaticBackupTimestamp(localDate.toISOString())).toBe('12-07 10:53');
  expect(formatAutomaticBackupTimestamp('invalid')).toBeNull();
});


test('retries missing, failed or legacy-path automatic backups', () => {
  const currentPath = 'Kelani SBD Tracker/Automatic Backups/kelani-sbd-tracker-autosave.json';

  expect(shouldRetryAutomaticBackup(null, currentPath)).toBe(true);
  expect(shouldRetryAutomaticBackup({
    ok: false,
    source: 'automatic',
    verified: false,
    attemptedAt: '2026-07-12T10:00:00.000Z',
  }, currentPath)).toBe(true);
  expect(shouldRetryAutomaticBackup({
    ok: true,
    source: 'automatic',
    verified: true,
    exportedAt: '2026-07-12T10:00:00.000Z',
    path: 'Kelani/kelani-sbd-tracker-autosave.json',
  }, currentPath)).toBe(true);
  expect(shouldRetryAutomaticBackup({
    ok: true,
    source: 'automatic',
    verified: true,
    exportedAt: '2026-07-12T10:00:00.000Z',
    path: currentPath,
  }, currentPath)).toBe(false);
});

test('refreshes a verified automatic backup when local body data is newer', () => {
  const currentPath = AUTO_BACKUP_PATH;
  const olderData = makeStoredData({
    bodyWeights: [{
      cycle: 4,
      workoutNumber: 15,
      timestamp: '2030-04-05T08:00:00.000Z',
      bodyWeight: 82.8,
    }],
  });
  const currentData = makeStoredData({
    bodyWeights: [{
      cycle: 4,
      workoutNumber: 17,
      timestamp: '2030-04-05T13:27:35.000Z',
      bodyWeight: 82.6,
    }],
  });
  const currentSummary = buildBackupSummary(currentData);
  const olderStatus = {
    ok: true,
    source: 'automatic',
    verified: true,
    exportedAt: '2030-04-05T08:00:01.000Z',
    path: currentPath,
    summary: buildBackupSummary(olderData),
  };
  const currentStatus = {
    ...olderStatus,
    exportedAt: '2030-04-05T13:27:36.000Z',
    summary: currentSummary,
  };

  expect(shouldRetryAutomaticBackup(
    olderStatus,
    currentPath,
    currentSummary
  )).toBe(true);
  expect(shouldRetryAutomaticBackup(
    currentStatus,
    currentPath,
    currentSummary
  )).toBe(false);
});


test('automatic backup archives an older latest copy and prunes only after the new latest is verified', async () => {
  localStorage.clear();
  const old = buildBackupPayload(makeStoredData(), { now: new Date(2020, 0, 1) });
  const files = new Map([['latest', JSON.stringify(old)]]);
  const events = [];
  window.kelaniDesktop = { platform: 'desktop',
    writeBackup: async json => { events.push('latest'); files.set('latest', json); return { data: json, path: 'Backups/latest.json' }; },
    backupHistory: async request => {
      events.push(`${request.action}:${request.name || ''}`);
      if (request.action === 'read') return files.get(request.name) || null;
      if (request.action === 'list') return [...files.keys()].filter(name => name !== 'latest');
      if (request.action === 'write') files.set(request.name, request.json);
      if (request.action === 'remove') files.delete(request.name);
    },
  };
  try {
    const current = makeStoredData({ currentCycle: 4 });
    const result = await writeAutomaticBackup(current);
    expect(result.data).toEqual(current);
    expect(events.indexOf('write:kelani-day-2020-01-01.json')).toBeLessThan(events.indexOf('latest'));
    expect(events.indexOf('remove:kelani-day-2020-01-01.json')).toBeGreaterThan(events.indexOf('latest'));
    expect(JSON.parse(files.get('latest')).data).toEqual(current);
    expect(JSON.parse(localStorage.getItem('kelani-sbd-tracker-auto-backup-status')).verified).toBe(true);
  } finally { delete window.kelaniDesktop; localStorage.clear(); }
});

test('a failed latest backup keeps the earlier backup and prevents cleanup', async () => {
  localStorage.clear();
  const previous = JSON.stringify(buildBackupPayload(makeStoredData(), { now: new Date(2020, 0, 1) }));
  const removals = [];
  const files = new Map([['latest', previous]]);
  window.kelaniDesktop = { platform: 'desktop', writeBackup: async () => { throw new Error('Disk full'); },
    backupHistory: async request => {
      if (request.action === 'read') return files.get(request.name) || null;
      if (request.action === 'write') files.set(request.name, request.json);
      if (request.action === 'remove') removals.push(request.name);
      if (request.action === 'list') return [...files.keys()];
    },
  };
  try {
    await expect(writeAutomaticBackup(makeStoredData())).rejects.toThrow('Disk full');
    expect(files.get('latest')).toBe(previous);
    expect(removals).toEqual([]);
    expect(JSON.parse(localStorage.getItem('kelani-sbd-tracker-auto-backup-status')).ok).toBe(false);
  } finally { delete window.kelaniDesktop; localStorage.clear(); }
});


test('backup export/import preserves the level migration floor and workout state', () => {
  const data = makeStoredData({
    strengthRatioMaxes: {
      strengthMax: 3.3, eStrengthMax: 3.5,
      athleteLevelThresholdVersion: 2, athleteLevelFloor: 'intermediate',
    },
  });
  data.inProgress.workouts[12] = {
    number: 13, type: 'training',
    exerciseNotes: { 'lift:Squat:standard': 'Same stance' },
    lifts: [{ lift: 'Squat', sets: [
      { weight: 100, reps: 3, done: true },
      { weight: 92.5, reps: 5, done: false },
    ] }],
  };
  const expectedProgress = structuredClone(data.inProgress);
  const backup = JSON.parse(JSON.stringify(buildBackupPayload(data)));
  expect(validateImportedBackup(backup)).toBe(true);
  const values = new Map();
  const storage = { setItem: (key, value) => values.set(key, value), removeItem: key => values.delete(key) };
  storeImportedBackup(storage, backup.data);
  const restored = JSON.parse(values.get('kel-powerlifting-user-data-v1'));
  expect(restored.strengthRatioMaxes).toEqual(data.strengthRatioMaxes);
  expect(restored.inProgress).toEqual(expectedProgress);
  for (const policy of [
    { athleteLevelThresholdVersion: 2, athleteLevelFloor: 'invalid' },
    { athleteLevelThresholdVersion: 2 },
    { athleteLevelFloor: 'elite' },
  ]) {
    expect(validateImportedBackup(buildBackupPayload(makeStoredData({
      strengthRatioMaxes: { eStrengthMax: 3.5, ...policy },
    })))).toBe(false);
  }
});

test('half-kilogram manual loads and attempts survive backup validation and import', () => {
  const data = makeStoredData({ meetPlannerAttempts: { Bench: { opener: 90.5, secondAttempt: 99.5, thirdAttempt: 104 } } });
  data.inProgress.workouts = [{ number: 1, type: 'meet', lifts: [{ lift: 'Bench',
    sets: [{ labelKey: 'thirdAttempt', weight: 104, originalWeight: 105, reps: 1, adjustedFromOriginal: true, done: false }] }] }];
  const backup = JSON.parse(JSON.stringify(buildBackupPayload(data)));
  expect(validateImportedBackup(backup)).toBe(true);
  const values = new Map();
  storeImportedBackup({ setItem: (key, value) => values.set(key, value), removeItem: key => values.delete(key) }, backup.data);
  const restored = JSON.parse(values.get('kel-powerlifting-user-data-v1'));
  expect(restored.meetPlannerAttempts).toEqual(data.meetPlannerAttempts);
  expect(restored.inProgress.workouts[0].lifts[0].sets[0].weight).toBe(104);
});

test('unestablished starting lifts survive backup while missing and negative maxes are rejected', () => {
  const values = { Squat: 0, Bench: 15, Deadlift: 0 };
  const data = makeStoredData({ prs: values, oneRMs: values, history: [] });
  const backup = JSON.parse(JSON.stringify(buildBackupPayload(data)));
  expect(validateImportedBackup(backup)).toBe(true);
  for (const field of ['prs', 'oneRMs']) {
    for (const invalid of [-1, null, '', false, undefined]) {
      const bad = { ...backup.data, [field]: { ...values, Squat: invalid } };
      expect(validateImportedBackup({ ...backup, data: bad })).toBe(false);
    }
  }
});

test('combined training preferences survive export and import', () => {
  const workoutSetup = { combinations: {
    'Squat+Deadlift': { preparation: { catCamel: 'Deadlift' }, order: ['deadBug', 'sidePlank'] },
  } };
  const exported = JSON.parse(JSON.stringify(buildBackupPayload(makeStoredData({ workoutSetup }))));
  expect(validateImportedBackup(exported)).toBe(true);
  const values = new Map();
  storeImportedBackup({ setItem: (key, value) => values.set(key, value), removeItem: key => values.delete(key) }, exported.data);
  expect(JSON.parse(values.get('kel-powerlifting-user-data-v1')).workoutSetup).toEqual(workoutSetup);
});

test('program choice survives backup and rejects unknown priorities before import', () => {
  const workoutSetup = { progression: 'Deadlift' };
  const exported = JSON.parse(JSON.stringify(buildBackupPayload(makeStoredData({ workoutSetup }))));
  expect(validateImportedBackup(exported)).toBe(true);
  const values = new Map();
  storeImportedBackup({ setItem: (key, value) => values.set(key, value), removeItem: key => values.delete(key) }, exported.data);
  expect(JSON.parse(values.get('kel-powerlifting-user-data-v1')).workoutSetup).toEqual(workoutSetup);
  exported.data.workoutSetup.progression = 'unknown';
  expect(validateImportedBackup(exported)).toBe(false);
});
