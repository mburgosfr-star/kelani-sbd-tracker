import { vi } from 'vitest';
import { syncWorkoutCalendar as syncCalendar } from './calendarSync';

const syncWorkoutCalendar = options => syncCalendar({ ensureReminder: vi.fn().mockResolvedValue(undefined), ...options });

const event = {
  cycleId: 5,
  workoutId: 18,
  dateKey: '2026-10-02',
  startTime: '19:30',
  durationMinutes: 90,
  startMillis: new Date(2026, 9, 2, 19, 30).getTime(),
  endMillis: new Date(2026, 9, 2, 21).getTime(),
  title: 'Kelani C5W18',
};
const today = new Date(2026, 9, 2, 12);
const settings = { enabled: true, calendarId: '7', calendarName: 'Training', hasSynced: true };

test('first sync creates one event and later syncs are idempotent', async () => {
  const upsertEvent = vi.fn().mockResolvedValue('42');
  const deleteEvent = vi.fn();
  const first = await syncWorkoutCalendar({ settings, desiredEvents: [event], today, upsertEvent, deleteEvent });
  expect(first).toMatchObject({ created: 1, updated: 0, removed: 0 });
  expect(first.mappings[0]).toMatchObject({ calendarId: '7', eventId: '42', syncedDate: '2026-10-02' });

  const second = await syncWorkoutCalendar({
    settings: { ...settings, eventMappings: first.mappings },
    desiredEvents: [event], today, upsertEvent, deleteEvent,
  });
  expect(second).toMatchObject({ created: 0, updated: 0, removed: 0 });
  expect(upsertEvent).toHaveBeenCalledTimes(1);
  expect(deleteEvent).not.toHaveBeenCalled();
});

test('reschedules only its mapped event and removes it when disabled', async () => {
  const oldMapping = {
    cycleId: 5, workoutId: 18, calendarId: '7', eventId: '42',
    syncedDate: '2026-10-02', startTime: '18:00', durationMinutes: 90,
  };
  const upsertEvent = vi.fn().mockResolvedValue('42');
  const deleteEvent = vi.fn().mockResolvedValue(undefined);
  const next = await syncWorkoutCalendar({
    settings: { ...settings, eventMappings: [oldMapping] },
    desiredEvents: [event], today, upsertEvent, deleteEvent,
  });
  expect(next.updated).toBe(1);
  expect(upsertEvent).toHaveBeenCalledWith(expect.objectContaining({ eventId: '42', calendarId: '7' }));

  const disabled = await syncWorkoutCalendar({
    settings: { ...settings, enabled: false, eventMappings: next.mappings },
    desiredEvents: [event], today, upsertEvent, deleteEvent,
  });
  expect(disabled.removed).toBe(1);
  expect(deleteEvent).toHaveBeenCalledWith(expect.objectContaining({ eventId: '42', calendarId: '7' }));
  expect(disabled.mappings).toEqual([]);
});

test('changing the default time updates every planned linked workout without duplicates or reminder resets', async () => {
  const desiredEvents = [event, { ...event, workoutId: 19 }].map(item => ({
    ...item, startTime: '10:00',
    startMillis: new Date(2026, 9, 2, 10).getTime(),
    endMillis: new Date(2026, 9, 2, 11, 30).getTime(),
  }));
  const eventMappings = desiredEvents.map((item, index) => ({
    cycleId: item.cycleId, workoutId: item.workoutId, calendarId: '7', eventId: String(42 + index),
    syncedDate: item.dateKey, startTime: '09:00', durationMinutes: 90, reminderInitialized: true,
  }));
  const upsertEvent = vi.fn().mockImplementation(async item => item.eventId);
  const ensureReminder = vi.fn();
  const deleteEvent = vi.fn();
  const result = await syncWorkoutCalendar({
    settings: { ...settings, eventMappings }, desiredEvents, today, upsertEvent, ensureReminder, deleteEvent,
  });
  expect(result).toMatchObject({ created: 0, updated: 2, removed: 0 });
  expect(upsertEvent.mock.calls.map(([item]) => item.eventId)).toEqual(['42', '43']);
  expect(upsertEvent.mock.calls.every(([item]) => item.startMillis === desiredEvents[0].startMillis)).toBe(true);
  expect(result.mappings.every(item => item.startTime === '10:00')).toBe(true);
  expect(ensureReminder).not.toHaveBeenCalled();
  expect(deleteEvent).not.toHaveBeenCalled();
});

test('completed workouts are kept as history while unrelated events are never queried', async () => {
  const mapping = {
    cycleId: 5, workoutId: 18, calendarId: '7', eventId: '42',
    syncedDate: '2026-10-02', startTime: '19:30', durationMinutes: 90,
  };
  const deleteEvent = vi.fn();
  const result = await syncWorkoutCalendar({
    settings: { ...settings, enabled: false, eventMappings: [mapping] },
    completedWorkoutKeys: new Set(['5:18']), today,
    upsertEvent: vi.fn(), deleteEvent,
  });
  expect(result.mappings).toHaveLength(1);
  expect(deleteEvent).not.toHaveBeenCalled();
});

test('persists successful operations before a later native failure', async () => {
  const onProgress = vi.fn();
  const upsertEvent = vi.fn()
    .mockResolvedValueOnce('42')
    .mockRejectedValueOnce(new Error('Calendar unavailable'));
  await expect(syncWorkoutCalendar({
    settings,
    desiredEvents: [event, { ...event, workoutId: 19 }],
    today, upsertEvent, deleteEvent: vi.fn(), onProgress,
  })).rejects.toThrow('Calendar unavailable');
  expect(onProgress).toHaveBeenCalledWith([expect.objectContaining({ eventId: '42' })]);
});

test('opted-in cleanup deletes completed mapped workouts across dates and cycles without recreating them', async () => {
  const completedMapping = {
    cycleId: 5, workoutId: 18, calendarId: '7', eventId: '42',
    syncedDate: '2026-10-02', startTime: '19:30', durationMinutes: 90,
  };
  const pastCompletedMapping = { ...completedMapping, cycleId: 4, workoutId: 28, eventId: '41', syncedDate: '2026-09-30' };
  const pastUnfinishedMapping = { ...completedMapping, workoutId: 17, eventId: '40', syncedDate: '2026-09-30' };
  const upsertEvent = vi.fn();
  const deleteEvent = vi.fn().mockResolvedValue(undefined);
  const onProgress = vi.fn();
  const result = await syncWorkoutCalendar({
    settings: { ...settings, deleteCompletedWorkouts: true, eventMappings: [completedMapping, pastCompletedMapping, pastUnfinishedMapping] },
    desiredEvents: [event], completedWorkoutKeys: new Set(['5:18', '4:28']),
    today, upsertEvent, deleteEvent, onProgress,
  });
  expect(deleteEvent.mock.calls.map(([args]) => args.eventId)).toEqual(['42', '41']);
  expect(result).toMatchObject({ created: 0, updated: 0, removed: 2 });
  expect(result.mappings).toEqual([expect.objectContaining({ eventId: '40' })]);
  expect(onProgress).toHaveBeenCalledTimes(2);
  expect(upsertEvent).not.toHaveBeenCalled();

  const repeat = await syncWorkoutCalendar({
    settings: { ...settings, deleteCompletedWorkouts: true, eventMappings: result.mappings },
    desiredEvents: [event], completedWorkoutKeys: new Set(['5:18', '4:28']),
    today, upsertEvent, deleteEvent,
  });
  expect(repeat.removed).toBe(0);
  expect(deleteEvent).toHaveBeenCalledTimes(2);
});

test('completed cleanup retains mappings when the native bridge refuses ownership', async () => {
  const onProgress = vi.fn();
  const deleteEvent = vi.fn().mockRejectedValue(Object.assign(new Error('Not managed'), { code: 'EVENT_NOT_MANAGED' }));
  await expect(syncWorkoutCalendar({
    settings: { ...settings, deleteCompletedWorkouts: true, eventMappings: [{
      cycleId: 5, workoutId: 18, calendarId: '7', eventId: '42', syncedDate: '2026-10-01',
    }] },
    completedWorkoutKeys: new Set(['5:18']), today, upsertEvent: vi.fn(), deleteEvent, onProgress,
  })).rejects.toMatchObject({ code: 'EVENT_NOT_MANAGED' });
  expect(onProgress).not.toHaveBeenCalled();
});

test('completed cleanup remembers a prior manual deletion', async () => {
  const deleteEvent = vi.fn().mockRejectedValue(Object.assign(new Error('Gone'), { code: 'EVENT_NOT_FOUND' }));
  const result = await syncWorkoutCalendar({
    settings: { ...settings, deleteCompletedWorkouts: true, eventMappings: [{
      cycleId: 5, workoutId: 18, calendarId: '7', eventId: '42', syncedDate: '2026-10-01',
    }] },
    completedWorkoutKeys: new Set(['5:18']), today, upsertEvent: vi.fn(), deleteEvent,
  });
  expect(result).toMatchObject({ mappings: [expect.objectContaining({ eventId: '42', deletedExternally: true })], removed: 0 });
});

test('does not silently recreate an event removed in the calendar', async () => {
  const mapping = {
    cycleId: 5, workoutId: 18, calendarId: '7', eventId: '42',
    syncedDate: '2026-10-02', startTime: '18:00', durationMinutes: 90,
  };
  const onProgress = vi.fn();
  const missing = Object.assign(new Error('Gone'), { code: 'EVENT_NOT_FOUND' });
  const upsertEvent = vi.fn().mockRejectedValue(missing);
  const result = await syncWorkoutCalendar({
    settings: { ...settings, eventMappings: [mapping] },
    desiredEvents: [event], today, upsertEvent, deleteEvent: vi.fn(), onProgress,
  });
  expect(result.mappings[0]).toMatchObject({ eventId: '42', deletedExternally: true });
  expect(onProgress).toHaveBeenCalledWith([expect.objectContaining({ deletedExternally: true })]);
  expect(upsertEvent).toHaveBeenCalledTimes(1);

  upsertEvent.mockClear();
  const deleteEvent = vi.fn();
  for (const changedSettings of [{}, { enabled: false }, { calendarId: '8', enabled: true }]) {
    const repeat = await syncWorkoutCalendar({
      settings: { ...settings, eventMappings: JSON.parse(JSON.stringify(result.mappings)), ...changedSettings },
      desiredEvents: [{ ...event, startTime: '10:00', dateKey: '2026-10-03' }],
      today, upsertEvent, deleteEvent,
    });
    expect(repeat.mappings[0].deletedExternally).toBe(true);
  }
  expect(upsertEvent).not.toHaveBeenCalled();
  expect(deleteEvent).not.toHaveBeenCalled();
});

test('a deleted workout does not block synchronizing the remaining planned workouts', async () => {
  const mapping = { cycleId: 5, workoutId: 18, calendarId: '7', eventId: '42',
    syncedDate: event.dateKey, startTime: '09:00', durationMinutes: 90, reminderInitialized: true };
  const upsertEvent = vi.fn()
    .mockRejectedValueOnce(Object.assign(new Error('Gone'), { code: 'EVENT_NOT_FOUND' }))
    .mockResolvedValueOnce('43');
  const result = await syncWorkoutCalendar({
    settings: { ...settings, eventMappings: [mapping] },
    desiredEvents: [event, { ...event, workoutId: 19 }], today, upsertEvent, deleteEvent: vi.fn(),
  });
  expect(result).toMatchObject({ created: 1, updated: 0 });
  expect(result.mappings).toEqual([
    expect.objectContaining({ eventId: '42', deletedExternally: true }),
    expect.objectContaining({ eventId: '43', workoutId: 19 }),
  ]);
});

test('missing events during reminder migration remain deleted on later syncs', async () => {
  const mapping = { cycleId: 5, workoutId: 18, calendarId: '7', eventId: '42',
    syncedDate: event.dateKey, startTime: event.startTime, durationMinutes: event.durationMinutes };
  const upsertEvent = vi.fn();
  const result = await syncWorkoutCalendar({
    settings: { ...settings, eventMappings: [mapping] }, desiredEvents: [event], today,
    upsertEvent, deleteEvent: vi.fn(),
    ensureReminder: vi.fn().mockRejectedValue(Object.assign(new Error('Gone'), { code: 'EVENT_NOT_FOUND' })),
  });
  expect(result.mappings[0].deletedExternally).toBe(true);
  await syncWorkoutCalendar({
    settings: { ...settings, eventMappings: result.mappings }, desiredEvents: [event], today,
    upsertEvent, deleteEvent: vi.fn(),
  });
  expect(upsertEvent).not.toHaveBeenCalled();
});

test('permission and ownership failures do not mark an event as manually deleted', async () => {
  const mapping = { cycleId: 5, workoutId: 18, calendarId: '7', eventId: '42', syncedDate: event.dateKey };
  for (const code of ['PERMISSION_DENIED', 'EVENT_NOT_MANAGED', 'SAVE_FAILED']) {
    const onProgress = vi.fn();
    await expect(syncWorkoutCalendar({
      settings: { ...settings, eventMappings: [mapping] }, desiredEvents: [event], today,
      upsertEvent: vi.fn().mockRejectedValue(Object.assign(new Error('Failure'), { code })),
      deleteEvent: vi.fn(), onProgress,
    })).rejects.toMatchObject({ code });
    expect(onProgress).not.toHaveBeenCalled();
  }
});


test('migrates reminders once without rewriting a manually moved event', async () => {
  const mapping = { cycleId: 5, workoutId: 18, calendarId: '7', eventId: '42',
    syncedDate: event.dateKey, startTime: event.startTime, durationMinutes: event.durationMinutes };
  const ensureReminder = vi.fn().mockResolvedValue(undefined);
  const upsertEvent = vi.fn();
  const result = await syncWorkoutCalendar({ settings: { ...settings, eventMappings: [mapping] },
    desiredEvents: [event], today, upsertEvent, deleteEvent: vi.fn(), ensureReminder });
  expect(upsertEvent).not.toHaveBeenCalled();
  expect(ensureReminder).toHaveBeenCalledWith({ calendarId: '7', eventId: '42', cycleId: 5, workoutId: 18 });
  expect(result.mappings[0].reminderInitialized).toBe(true);
  await syncWorkoutCalendar({ settings: { ...settings, eventMappings: result.mappings },
    desiredEvents: [{ ...event, startTime: '20:00' }], today,
    upsertEvent: vi.fn().mockResolvedValue('42'), deleteEvent: vi.fn(), ensureReminder });
  expect(ensureReminder).toHaveBeenCalledTimes(1);
});

test('does not persist reminder migration when ownership or provider validation fails', async () => {
  const mapping = { cycleId: 5, workoutId: 18, calendarId: '7', eventId: '42',
    syncedDate: event.dateKey, startTime: event.startTime, durationMinutes: event.durationMinutes };
  const onProgress = vi.fn();
  await expect(syncWorkoutCalendar({ settings: { ...settings, eventMappings: [mapping] },
    desiredEvents: [event], today, upsertEvent: vi.fn(), deleteEvent: vi.fn(), onProgress,
    ensureReminder: vi.fn().mockRejectedValue(Object.assign(new Error('Not managed'), { code: 'EVENT_NOT_MANAGED' }))
  })).rejects.toMatchObject({ code: 'EVENT_NOT_MANAGED' });
  expect(onProgress).not.toHaveBeenCalled();
});


test('promotes a provisional event in place without changing its manually adjusted time or reminders', async () => {
  const upsertEvent = vi.fn().mockResolvedValue('42');
  const deleteEvent = vi.fn();
  const provisional = { ...event, provisional: true, title: 'Provisional workout' };
  const forecast = await syncWorkoutCalendar({ settings, desiredEvents: [provisional], today, upsertEvent, deleteEvent });
  upsertEvent.mockClear();
  const result = await syncWorkoutCalendar({
    settings: { ...settings, eventMappings: forecast.mappings },
    desiredEvents: [event], today, upsertEvent, deleteEvent,
  });
  expect(result).toMatchObject({ created: 0, updated: 1, removed: 0 });
  expect(upsertEvent).toHaveBeenCalledWith(expect.objectContaining({ eventId: '42', title: event.title, preserveTiming: true }));
  expect(result.mappings[0].provisional).toBeUndefined();
  expect(deleteEvent).not.toHaveBeenCalled();
});

test('deleted provisional events stay deleted when their cycle becomes current', async () => {
  const upsertEvent = vi.fn();
  const deleteEvent = vi.fn();
  const result = await syncWorkoutCalendar({
    settings: { ...settings, eventMappings: [{ ...event, eventId: '42', calendarId: '7', provisional: true, deletedExternally: true }] },
    desiredEvents: [event], today, upsertEvent, deleteEvent,
  });
  expect(result.mappings[0].deletedExternally).toBe(true);
  expect(upsertEvent).not.toHaveBeenCalled();
  expect(deleteEvent).not.toHaveBeenCalled();
});


test('reconciles legacy provisional identities once while preserving calendar timing', async () => {
  const provisional = { ...event, provisional: true };
  const mapping = { ...event, calendarId: '7', eventId: '42', syncedDate: event.dateKey,
    provisional: true, reminderInitialized: true };
  const upsertEvent = vi.fn().mockResolvedValue('42');
  const result = await syncWorkoutCalendar({ settings: { ...settings, eventMappings: [mapping] },
    desiredEvents: [provisional], today, upsertEvent, deleteEvent: vi.fn() });
  expect(upsertEvent).toHaveBeenCalledWith(expect.objectContaining({ eventId: '42', preserveTiming: true }));
  expect(result.mappings[0].identityVerified).toBe(true);
  await syncWorkoutCalendar({ settings: { ...settings, eventMappings: result.mappings },
    desiredEvents: [provisional], today, upsertEvent, deleteEvent: vi.fn() });
  expect(upsertEvent).toHaveBeenCalledTimes(1);
});

test('rechecks an already verified linked event once for provisional-title duplicates without changing its manual title or timing', async () => {
  const planned = { ...event, alternateTitle: 'Kelani workout (provisional) · C6W27' };
  const mapping = { ...event, calendarId: '7', eventId: '42', syncedDate: event.dateKey,
    reminderInitialized: true, identityVerified: true };
  const upsertEvent = vi.fn().mockResolvedValue('42');
  const ensureReminder = vi.fn();
  const deleteEvent = vi.fn();
  const result = await syncWorkoutCalendar({ settings: { ...settings, eventMappings: [mapping] },
    desiredEvents: [planned], today, upsertEvent, ensureReminder, deleteEvent });
  expect(upsertEvent).toHaveBeenCalledWith(expect.objectContaining({
    eventId: '42', alternateTitle: planned.alternateTitle, preserveTiming: true, preserveTitle: true,
  }));
  expect(result.mappings[0].duplicateReconciliationVersion).toBe(2);
  expect(ensureReminder).not.toHaveBeenCalled();
  expect(deleteEvent).not.toHaveBeenCalled();
  await syncWorkoutCalendar({ settings: { ...settings, eventMappings: result.mappings },
    desiredEvents: [planned], today, upsertEvent, ensureReminder, deleteEvent });
  expect(upsertEvent).toHaveBeenCalledTimes(1);
});

test('removes an unmapped forecast event when its workout has become a rest day', async () => {
  const orphan = { calendarId: '7', eventId: '90', cycleId: 8, workoutId: 12,
    title: 'Kelani workout (provisional) · C8W12', startMillis: event.startMillis };
  const readManagedEvents = vi.fn().mockResolvedValue([orphan]);
  const deleteEvent = vi.fn().mockResolvedValue(undefined);
  const options = { settings, today, desiredEvents: [event], readManagedEvents,
    restWorkoutKeys: new Set(['8:12']),
    generatedTitleTemplates: ['Kelani workout · C{cycle}W{workout}', 'Kelani workout (provisional) · C{cycle}W{workout}'],
    upsertEvent: vi.fn().mockResolvedValue('42'), deleteEvent };
  const first = await syncWorkoutCalendar(options);
  expect(first.removed).toBe(1);
  expect(deleteEvent).toHaveBeenCalledWith({ calendarId: '7', eventId: '90', cycleId: 8, workoutId: 12 });
  readManagedEvents.mockResolvedValue([]);
  const second = await syncWorkoutCalendar({ ...options, settings: { ...settings, eventMappings: first.mappings } });
  expect(second.removed).toBe(0);
  expect(deleteEvent).toHaveBeenCalledTimes(1);
});

test('orphan cleanup preserves past, custom, unknown, desired and other-calendar events', async () => {
  const orphan = { calendarId: '7', eventId: '90', cycleId: 8, workoutId: 12,
    title: 'Kelani workout · C8W12', startMillis: event.startMillis };
  const deleteEvent = vi.fn();
  await syncWorkoutCalendar({ settings, today, desiredEvents: [event],
    restWorkoutKeys: new Set(['8:12', '5:18']),
    generatedTitleTemplates: ['Kelani workout · C{cycle}W{workout}'],
    readManagedEvents: async () => [
      { ...orphan, startMillis: new Date(2026, 8, 30).getTime() },
      { ...orphan, title: 'My own appointment' },
      { ...orphan, cycleId: 9 },
      { ...orphan, calendarId: '8' },
      { ...orphan, cycleId: event.cycleId, workoutId: event.workoutId, title: event.title },
    ], upsertEvent: async () => '42', deleteEvent });
  expect(deleteEvent).not.toHaveBeenCalled();
});

test('provider failure during orphan discovery is reported without deleting or creating events', async () => {
  const deleteEvent = vi.fn();
  const upsertEvent = vi.fn();
  await expect(syncWorkoutCalendar({ settings, today, desiredEvents: [event],
    restWorkoutKeys: new Set(['8:12']), readManagedEvents: async () => { throw new Error('Provider unavailable'); },
    deleteEvent, upsertEvent })).rejects.toThrow('Provider unavailable');
  expect(deleteEvent).not.toHaveBeenCalled();
  expect(upsertEvent).not.toHaveBeenCalled();
});

test('title migration updates each linked event once, preserving timing and deletion choices', async () => {
  const desired = { ...event, title: 'C5W18 Kelani', titleFormatVersion: 1,
    alternateTitle: 'C5W18 Kelani', generatedTitles: ['Kelani workout · C5W18', 'C5W18 Kelani'] };
  const old = { cycleId: 5, workoutId: 18, calendarId: '7', eventId: '42',
    syncedDate: event.dateKey, startTime: event.startTime, durationMinutes: event.durationMinutes,
    reminderInitialized: true, identityVerified: true, duplicateReconciliationVersion: 2 };
  const upsertEvent = vi.fn().mockResolvedValue('42');
  const deleteEvent = vi.fn();
  const result = await syncWorkoutCalendar({ settings: { ...settings, eventMappings: [old] },
    desiredEvents: [desired], today, upsertEvent, deleteEvent });
  expect(upsertEvent).toHaveBeenCalledWith(expect.objectContaining({ eventId: '42', title: 'C5W18 Kelani',
    preserveTiming: true, generatedTitles: desired.generatedTitles }));
  const restored = JSON.parse(JSON.stringify({ ...settings, eventMappings: result.mappings }));
  await syncWorkoutCalendar({ settings: restored, desiredEvents: [desired], today, upsertEvent, deleteEvent });
  expect(upsertEvent).toHaveBeenCalledTimes(1);
  expect(deleteEvent).not.toHaveBeenCalled();
  await syncWorkoutCalendar({ settings: { ...restored, eventMappings: [{ ...old, deletedExternally: true }] },
    desiredEvents: [desired], today, upsertEvent, deleteEvent });
  expect(upsertEvent).toHaveBeenCalledTimes(1);
});

test('a missing event during rest cleanup does not suppress training if that slot is reused', async () => {
  const firstMapping = { ...event, syncedDate: event.dateKey, calendarId: '7', eventId: '42' };
  const upcoming = { ...event, workoutId: 19 };
  const upsertEvent = vi.fn().mockResolvedValueOnce('43').mockResolvedValueOnce('44');
  const deleteEvent = vi.fn().mockRejectedValue(Object.assign(new Error('Gone'), { code: 'EVENT_NOT_FOUND' }));
  const restDaySync = await syncWorkoutCalendar({
    settings: { ...settings, eventMappings: [firstMapping] },
    desiredEvents: [upcoming], restWorkoutKeys: new Set(['5:18']), today, upsertEvent, deleteEvent,
  });
  expect(upsertEvent.mock.invocationCallOrder[0]).toBeLessThan(deleteEvent.mock.invocationCallOrder[0]);
  expect(restDaySync.mappings.map(({ workoutId }) => workoutId)).toEqual([19]);

  const newPlan = await syncWorkoutCalendar({
    settings: { ...settings, eventMappings: restDaySync.mappings }, desiredEvents: [event, upcoming],
    today, upsertEvent, deleteEvent,
  });
  expect(newPlan.created).toBe(1);
  expect(upsertEvent).toHaveBeenLastCalledWith(expect.objectContaining({ workoutId: 18, eventId: null }));
});

test('explicit repair restores only missing appointments still in the future plan', async () => {
  const missing = { ...event, syncedDate: event.dateKey, calendarId: '7', eventId: '42', deletedExternally: true };
  const past = { ...missing, workoutId: 17, syncedDate: '2026-09-30', eventId: '41' };
  const rest = { ...missing, workoutId: 19, eventId: '43' };
  const options = { settings: { ...settings, eventMappings: [missing, past, rest] },
    desiredEvents: [event, { ...event, dateKey: past.syncedDate, workoutId: 17 }],
    restWorkoutKeys: new Set(['5:19']), today, deleteEvent: vi.fn() };
  const upsertEvent = vi.fn().mockResolvedValue('44');
  const result = await syncWorkoutCalendar({ ...options, upsertEvent, restoreMissingEvents: true });
  expect(upsertEvent).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ workoutId: 18, eventId: null }));
  expect(result.mappings).toEqual([
    expect.objectContaining({ workoutId: 17, deletedExternally: true }),
    expect.objectContaining({ workoutId: 19, deletedExternally: true }),
    expect.objectContaining({ workoutId: 18, eventId: '44' }),
  ]);
  expect(options.deleteEvent).not.toHaveBeenCalled();
});

test('explicit repair also restores a missing event whose existing mapping looked up to date', async () => {
  const mapping = { ...event, syncedDate: event.dateKey, calendarId: '7', eventId: '42', reminderInitialized: true };
  const upsertEvent = vi.fn()
    .mockRejectedValueOnce(Object.assign(new Error('Gone'), { code: 'EVENT_NOT_FOUND' }))
    .mockResolvedValueOnce('44');
  const result = await syncWorkoutCalendar({
    settings: { ...settings, eventMappings: [mapping] }, desiredEvents: [event],
    today, restoreMissingEvents: true, upsertEvent, deleteEvent: vi.fn(),
  });
  expect(upsertEvent.mock.calls.map(([input]) => [input.eventId, input.preserveTiming]))
    .toEqual([['42', true], [null, false]]);
  expect(result.mappings).toEqual([expect.objectContaining({ eventId: '44' })]);
});
