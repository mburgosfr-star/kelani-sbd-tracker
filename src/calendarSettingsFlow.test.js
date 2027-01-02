import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { onTestFinished, vi } from 'vitest';
import App, { CalendarSettingsModal } from './App';
import { translations } from './translations';

const calendarMocks = vi.hoisted(() => ({
  deleteEvent: vi.fn().mockResolvedValue(undefined),
  permission: vi.fn().mockResolvedValue('granted'),
  requestPermission: vi.fn().mockResolvedValue('granted'),
  calendars: vi.fn().mockResolvedValue([
    { id: '7', name: 'Training', accountName: 'local' },
  ]),
}));

vi.mock('./calendarNative', () => ({
  isNativeCalendarAvailable: () => true,
  getCalendarPermissionState: calendarMocks.permission,
  requestCalendarPermission: calendarMocks.requestPermission,
  getManagedDeviceWorkoutEvents: async () => [],
  getWritableDeviceCalendars: calendarMocks.calendars,
  upsertDeviceWorkoutEvent: async () => '42',
  ensureDeviceWorkoutEventReminder: async () => {},
  deleteDeviceWorkoutEvent: calendarMocks.deleteEvent,
}));

const storageKey = 'kel-powerlifting-user-data-v1';

test.each(['nl', 'en', 'ca'])('calendar data disclosure precedes permission and calendar access in %s', async language => {
  const t = translations[language];
  calendarMocks.permission.mockResolvedValue('denied');
  calendarMocks.requestPermission.mockClear();
  calendarMocks.calendars.mockClear();
  try {
    render(<CalendarSettingsModal t={t} settings={{}} onChange={vi.fn()}
      onSync={vi.fn()} onPickerOpenChange={vi.fn()} onClose={vi.fn()} />);
    await waitFor(() => expect(calendarMocks.permission).toHaveReturned());
    const allow = screen.getByRole('button', { name: t.calendarAllowAccess });
    for (const text of [t.calendarSettingsIntro, t.calendarSyncPrivacy, t.calendarLocalPrivacy]) {
      const explanation = screen.getByText(text);
      expect(explanation).toBeVisible();
      expect(explanation.compareDocumentPosition(allow) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    }
    expect(calendarMocks.requestPermission).not.toHaveBeenCalled();
    expect(calendarMocks.calendars).not.toHaveBeenCalled();
    fireEvent.click(allow);
    expect(calendarMocks.requestPermission).toHaveBeenCalledTimes(1);
    await screen.findByRole('button', { name: t.calendarChoosePlaceholder });
    expect(calendarMocks.calendars).toHaveBeenCalledTimes(1);
  } finally {
    calendarMocks.permission.mockResolvedValue('granted');
  }
});

test('Calendar settings are available from Settings, persist and restore without a Program button', async () => {
  localStorage.clear();
  localStorage.setItem(storageKey, JSON.stringify({
    version: 1,
    showWhatsNewAfterUpdates: false,
    trainingModel: 'classic',
    currentCycle: 1,
    prs: { Squat: 100, Bench: 75, Deadlift: 125 },
    history: [],
  }));

  const view = render(<App />);
  fireEvent.click(await screen.findByRole('button', { name: 'Program' }, { timeout: 3000 }));
  expect(screen.queryByRole('button', { name: 'Calendar' })).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
  fireEvent.click(screen.getByRole('button', { name: 'Calendar' }));
  const calendarPicker = await screen.findByRole('button', { name: 'Choose a calendar' });
  expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
  fireEvent.click(calendarPicker);
  fireEvent.click(screen.getByRole('button', { name: 'Training (local)' }));
  fireEvent.change(screen.getByLabelText('Default start time'), { target: { value: '19:30' } });
  expect(screen.getByLabelText('Enable calendar integration')).toBeChecked();
  expect(screen.getByLabelText('Delete completed workouts from calendar')).not.toBeChecked();
  fireEvent.click(screen.getByLabelText('Delete completed workouts from calendar'));

  await waitFor(() => {
    expect(JSON.parse(localStorage.getItem(storageKey)).calendarIntegration).toMatchObject({
      enabled: true,
      deleteCompletedWorkouts: true,
      hasSynced: false,
      calendarId: '7',
      calendarName: 'Training',
      defaultStartTime: '19:30',
    });
  });

  fireEvent.click(screen.getByRole('button', { name: 'Sync now' }));
  await waitFor(() => {
    expect(JSON.parse(localStorage.getItem(storageKey)).calendarIntegration.hasSynced).toBe(true);
  });

  view.unmount();
  render(<App />);
  fireEvent.click(await screen.findByRole('button', { name: 'Settings' }, { timeout: 3000 }));
  fireEvent.click(screen.getByRole('button', { name: 'Calendar' }));
  expect(await screen.findByLabelText('Enable calendar integration')).toBeChecked();
  expect(screen.getByLabelText('Delete completed workouts from calendar')).toBeChecked();
  expect(screen.getByLabelText('Default start time')).toHaveValue('19:30');
}, 10000);

test('enabling completed cleanup automatically deletes a mapped completed workout from an older cycle', async () => {
  localStorage.clear();
  calendarMocks.deleteEvent.mockClear();
  localStorage.setItem('kelani-calendar-sync-consent-v1', '1');
  localStorage.setItem(storageKey, JSON.stringify({
    version: 1, showWhatsNewAfterUpdates: false, trainingModel: 'classic', currentCycle: 2,
    prs: { Squat: 100, Bench: 75, Deadlift: 125 },
    history: [{ cycle: 1, workoutNumber: 28, lift: 'Squat', weight: 100, reps: 1 }],
    calendarIntegration: {
      enabled: true, calendarId: '7', calendarName: 'Training', calendarAccountName: 'local',
      hasSynced: true, deleteCompletedWorkouts: false,
      eventMappings: [{ cycleId: 1, workoutId: 28, calendarId: '7', eventId: '42', syncedDate: '2026-01-01' }],
    },
  }));
  render(<App />);
  fireEvent.click(await screen.findByRole('button', { name: 'Settings' }, { timeout: 3000 }));
  fireEvent.click(screen.getByRole('button', { name: 'Calendar' }));
  const checkbox = await screen.findByLabelText('Delete completed workouts from calendar');
  await waitFor(() => expect(checkbox).not.toBeDisabled());
  expect(checkbox).not.toBeChecked();
  expect(calendarMocks.deleteEvent).not.toHaveBeenCalled();
  fireEvent.click(checkbox);
  await waitFor(() => expect(calendarMocks.deleteEvent).toHaveBeenCalledWith({
    cycleId: 1, workoutId: 28, calendarId: '7', eventId: '42',
  }));
  await waitFor(() => expect(JSON.parse(localStorage.getItem(storageKey)).calendarIntegration)
    .toMatchObject({ deleteCompletedWorkouts: true, eventMappings: [] }));
}, 10000);

async function openSavedCalendar() {
  localStorage.clear();
  localStorage.setItem(storageKey, JSON.stringify({
    version: 1, showWhatsNewAfterUpdates: false, trainingModel: 'classic', currentCycle: 1,
    prs: { Squat: 100, Bench: 75, Deadlift: 125 }, history: [],
    calendarIntegration: {
      enabled: true, calendarId: '7', calendarName: 'Training',
      calendarAccountName: 'local', hasSynced: false, eventMappings: [],
    },
  }));
  render(<App />);
  fireEvent.click(await screen.findByRole('button', { name: 'Settings' }, { timeout: 3000 }));
  fireEvent.click(screen.getByRole('button', { name: 'Calendar' }));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Sync now' })).not.toBeDisabled());
}

function expectPermissionWarning() {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  onTestFinished(() => {
    const calls = warn.mock.calls;
    warn.mockRestore();
    expect(calls).toEqual([['Could not synchronize workout calendar', new Error('Calendar permission unavailable')]]);
  });
}

test.each(['success', 'error'])('closing Calendar clears the %s message on reopening', async result => {
  await openSavedCalendar();
  if (result === 'error') expectPermissionWarning();
  if (result === 'error') calendarMocks.permission.mockResolvedValueOnce('denied');
  fireEvent.click(screen.getByRole('button', { name: 'Sync now' }));
  const message = result === 'success'
    ? translations.en.calendarClassicResult : 'Sync failed. Check the calendar and try again.';
  expect(await screen.findByText(message)).toBeInTheDocument();
  expect(screen.queryByText(translations.en.calendarSyncSuccess)).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Close' }));
  fireEvent.click(screen.getByRole('button', { name: 'Calendar' }));
  await screen.findByLabelText('Default start time');
  expect(screen.queryByText(message)).not.toBeInTheDocument();
}, 10000);

test.each(['granted', 'denied'])('a late sync result (%s) cannot appear in a reopened Calendar', async permission => {
  await openSavedCalendar();
  if (permission === 'denied') expectPermissionWarning();
  let finishPermission;
  calendarMocks.permission.mockImplementationOnce(() => new Promise(resolve => { finishPermission = resolve; }));
  fireEvent.click(screen.getByRole('button', { name: 'Sync now' }));
  fireEvent.click(screen.getByRole('button', { name: 'Close' }));
  fireEvent.click(screen.getByRole('button', { name: 'Calendar' }));
  await screen.findByLabelText('Default start time');
  await act(async () => { finishPermission(permission); });
  await waitFor(() => expect(screen.getByRole('button', { name: 'Sync now' })).not.toBeDisabled());
  expect(screen.queryByText(translations.en.calendarClassicResult)).not.toBeInTheDocument();
  expect(screen.queryByText('Calendar updated.')).not.toBeInTheDocument();
  expect(screen.queryByText('Sync failed. Check the calendar and try again.')).not.toBeInTheDocument();
}, 10000);

test('restoring missing appointments is an explicit one-time sync option', async () => {
  const t = translations.en;
  const onSync = vi.fn();
  render(<CalendarSettingsModal t={t} settings={{
    enabled: true, calendarId: '7', calendarName: 'Training', calendarAccountName: 'local',
    eventMappings: [{ cycleId: 5, workoutId: 18, eventId: '42', deletedExternally: true }],
  }} onChange={vi.fn()} onSync={onSync} onPickerOpenChange={vi.fn()} onClose={vi.fn()} />);
  const restore = await screen.findByRole('checkbox', { name: t.calendarRestoreMissingEvents });
  expect(restore).not.toBeChecked();
  fireEvent.click(restore);
  fireEvent.click(screen.getByRole('button', { name: t.calendarSyncNow }));
  expect(onSync).toHaveBeenCalledExactlyOnceWith(true);
  expect(restore).not.toBeChecked();
});

test('a saved calendar does not appear disabled while the device loads calendars', async () => {
  let finish;
  calendarMocks.calendars.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
  const t = translations.en;
  render(<CalendarSettingsModal t={t} settings={{ enabled: true, calendarId: '7',
    calendarName: 'Training', calendarAccountName: 'local' }} onChange={vi.fn()}
    onSync={vi.fn()} onPickerOpenChange={vi.fn()} onClose={vi.fn()} />);
  await waitFor(() => expect(finish).toBeDefined());
  expect(screen.getByText(t.calendarLoading)).toBeInTheDocument();
  expect(screen.queryByLabelText(t.calendarEnable)).not.toBeInTheDocument();
  expect(screen.queryByText(t.calendarSavedUnavailable)).not.toBeInTheDocument();
  await act(async () => finish([{ id: '7', name: 'Training', accountName: 'local' }]));
  expect(screen.getByLabelText(t.calendarEnable)).toBeChecked();
  expect(screen.queryByText(t.calendarLoading)).not.toBeInTheDocument();
});
