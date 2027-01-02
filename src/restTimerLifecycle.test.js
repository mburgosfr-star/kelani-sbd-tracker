import { useState } from "react";
import { vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import {
  CurrentWorkout, RestTimer, RestSoundOutput, RestDurationSection, RestAlertsPanel, adjustRestTimer, toggleRestPause,
  classifyRestTimerTestStatus,
  createRestTimerNotificationQueue,
  getRestTimerNotificationChannelStatus,
  hasPendingNativeRestTimerAlarm,
  hasMoreWorkAfterMainSet,
  hasMoreMeetSets,
  normalizePersistedNavigationState,
  normalizePersistedRestTimerState,
  normalizeRestTimerDoNotDisturbStatus,
  resolveRestoredNavigationState,
  scheduleNativeRestTimerAlarmWithPermissions,
  shouldPlayRestTimerInAppAlert,
  shouldTriggerRestTimerWebAlert,
} from './App';
import { translations } from './translations';

test('active rest timers survive reloads but expired or malformed timers do not', () => {
  expect(normalizePersistedRestTimerState({
    id: 10,
    seconds: 180,
    endTime: 20_000,
    placement: { workoutNumber: 8, liftIndex: 0, setIndex: 1 },
  }, 10_000)).toEqual({
    id: 10,
    seconds: 180,
    endTime: 20_000,
    placement: { workoutNumber: 8, liftIndex: 0, setIndex: 1 },
  });

  expect(normalizePersistedRestTimerState({
    id: 10,
    seconds: 180,
    endTime: 10_000,
  }, 10_000)).toBeNull();
  expect(normalizePersistedRestTimerState('{broken json', 10_000)).toBeNull();
});

test('only stable main screens are restored and workout indexes stay in range', () => {
  expect(normalizePersistedNavigationState({
    screen: 'stats',
    selectedIndex: 7,
  }, 10)).toEqual({
    screen: 'stats',
    selectedIndex: 7,
  });

  expect(normalizePersistedNavigationState({
    screen: 'completed',
    selectedIndex: 99,
  }, 10)).toEqual({
    screen: 'dashboard',
    selectedIndex: 9,
  });
});

test('an active timer restores its workout instead of the dashboard', () => {
  expect(resolveRestoredNavigationState({
    navigation: { screen: 'dashboard', selectedIndex: 0 },
    activeTimer: {
      id: 10,
      seconds: 180,
      endTime: 20_000,
      placement: { workoutNumber: 8 },
    },
    workouts: [{ number: 7 }, { number: 8 }, { number: 9 }],
    fallbackSelectedIndex: 0,
  })).toEqual({
    screen: 'current',
    selectedIndex: 1,
  });
});

test('native alarm verification requires the Kelani id and exact deadline', () => {
  expect(hasPendingNativeRestTimerAlarm({
    pending: true,
    id: 1208,
    at: 20_000,
  }, 20_000)).toBe(true);
  expect(hasPendingNativeRestTimerAlarm({
    pending: true,
    id: 1208,
    at: 19_000,
  }, 20_000)).toBe(false);
  expect(hasPendingNativeRestTimerAlarm({
    pending: true,
    id: 99,
    at: 20_000,
  }, 20_000)).toBe(false);
  expect(hasPendingNativeRestTimerAlarm({
    pending: false,
    id: 1208,
    at: 20_000,
  }, 20_000)).toBe(false);
});

test('native rest timer scheduling is the first and only operation when permissions exist', async () => {
  const events = [];
  const result = await scheduleNativeRestTimerAlarmWithPermissions({
    nativeRequest: { at: 20_000 },
    scheduleAlarm: async request => {
      events.push(['schedule', request.at]);
      return { scheduled: true };
    },
    requestNotificationPermission: async () => {
      events.push(['notification-permission']);
      return { display: 'granted' };
    },
    requestExactAlarmPermission: async () => {
      events.push(['exact-alarm-permission']);
    },
  });

  expect(result).toEqual({ scheduled: true });
  expect(events).toEqual([['schedule', 20_000]]);
});

test('a fresh Android install can grant both permissions and then schedule', async () => {
  const events = [];
  let scheduleAttempt = 0;
  const result = await scheduleNativeRestTimerAlarmWithPermissions({
    nativeRequest: { at: 20_000 },
    scheduleAlarm: async () => {
      scheduleAttempt += 1;
      events.push(`schedule-${scheduleAttempt}`);
      if (scheduleAttempt === 1) {
        throw { code: 'NOTIFICATION_PERMISSION_REQUIRED' };
      }
      if (scheduleAttempt === 2) {
        throw { code: 'EXACT_ALARM_PERMISSION_REQUIRED' };
      }
      return { scheduled: true };
    },
    requestNotificationPermission: async () => {
      events.push('notification-permission');
      return { display: 'granted' };
    },
    requestExactAlarmPermission: async () => {
      events.push('exact-alarm-permission');
    },
  });

  expect(result).toEqual({ scheduled: true });
  expect(events).toEqual([
    'schedule-1',
    'notification-permission',
    'schedule-2',
    'exact-alarm-permission',
    'schedule-3',
  ]);
});

test('a missing Android exact-alarm settings screen stops retries without another permission prompt', async () => {
  const missingPermission = { code: 'EXACT_ALARM_PERMISSION_REQUIRED' };
  const scheduleAlarm = jest.fn().mockRejectedValue(missingPermission);
  const requestExactAlarmPermission = jest.fn().mockResolvedValue({ exact_alarm: 'unavailable' });
  const requestNotificationPermission = jest.fn();

  await expect(scheduleNativeRestTimerAlarmWithPermissions({
    nativeRequest: { at: 20_000 },
    scheduleAlarm,
    requestExactAlarmPermission,
    requestNotificationPermission,
  })).rejects.toBe(missingPermission);

  expect(scheduleAlarm).toHaveBeenCalledTimes(1);
  expect(requestExactAlarmPermission).toHaveBeenCalledTimes(1);
  expect(requestNotificationPermission).not.toHaveBeenCalled();
});

test('native alert self-test distinguishes scheduled, delivered and missed alarms', () => {
  const scheduled = {
    id: 1209,
    pending: true,
    scheduledAt: 10_000,
    targetAt: 25_000,
    deliveredAt: 0,
  };

  expect(classifyRestTimerTestStatus(scheduled, 15_000)).toBe('scheduled');
  expect(classifyRestTimerTestStatus({
    ...scheduled,
    pending: false,
    delivered: true,
    deliveredAt: 25_100,
  }, 26_000)).toBe('delivered');
  expect(classifyRestTimerTestStatus({
    ...scheduled,
    pending: false,
  }, 31_000)).toBe('not-delivered');
  expect(classifyRestTimerTestStatus({
    ...scheduled,
    id: 1208,
  }, 15_000)).toBe('idle');
});

test('web rest timer alerts depend on the deadline and visibility, not the active screen', () => {
  const timer = { id: 44, endTime: 10_000 };

  expect(shouldTriggerRestTimerWebAlert({
    timer,
    now: 10_000,
    isNativePlatform: false,
    isDocumentHidden: false,
  })).toBe(true);
  expect(shouldTriggerRestTimerWebAlert({
    timer,
    now: 10_000,
    isNativePlatform: false,
    isDocumentHidden: true,
  })).toBe(false);
  expect(shouldTriggerRestTimerWebAlert({
    timer,
    now: 10_000,
    isNativePlatform: true,
    isDocumentHidden: false,
  })).toBe(false);
  expect(shouldTriggerRestTimerWebAlert({
    timer,
    alertedTimerId: 44,
    now: 10_000,
    isNativePlatform: false,
    isDocumentHidden: false,
  })).toBe(false);
  expect(shouldTriggerRestTimerWebAlert({
    timer,
    now: 9_999,
    isNativePlatform: false,
    isDocumentHidden: false,
  })).toBe(false);
});

test('rest timer diagnostics report the actual Android channel settings', () => {
  expect(getRestTimerNotificationChannelStatus([
    {
      id: 'kelani_rest_timer_v5',
      sound: 'android.resource://com.kelani.sbdtracker/raw/kelani_rest_timer_quiet',
      vibration: true,
      importance: 5,
    },
  ])).toEqual({
    found: true,
    soundEnabled: true,
    vibrationEnabled: true,
    importance: 5,
    importanceSufficient: true,
  });
});

test('rest timer diagnostics expose muted or missing Android channels', () => {
  expect(getRestTimerNotificationChannelStatus([
    {
      id: 'kelani_rest_timer_v5',
      sound: null,
      vibration: false,
      importance: 2,
    },
  ])).toEqual({
    found: true,
    soundEnabled: false,
    vibrationEnabled: false,
    importance: 2,
    importanceSufficient: false,
  });

  expect(getRestTimerNotificationChannelStatus([])).toEqual({
    found: false,
    soundEnabled: null,
    vibrationEnabled: null,
    importance: null,
    importanceSufficient: null,
  });
});

test('rest timer diagnostics identify active Android Do Not Disturb modes', () => {
  expect(normalizeRestTimerDoNotDisturbStatus({
    available: true,
    interruptionFilter: 'all',
    channelCanBypassDoNotDisturb: false,
  })).toEqual({
    available: true,
    filter: 'all',
    active: false,
    channelCanBypassDoNotDisturb: false,
  });

  expect(normalizeRestTimerDoNotDisturbStatus({
    available: true,
    interruptionFilter: 'priority',
  })).toEqual({
    available: true,
    filter: 'priority',
    active: true,
    channelCanBypassDoNotDisturb: null,
  });

  expect(normalizeRestTimerDoNotDisturbStatus(null)).toEqual({
    available: false,
    filter: 'unknown',
    active: null,
    channelCanBypassDoNotDisturb: null,
  });
});

test.each(['nl', 'en', 'ca'])('rest timer channel diagnostics are translated in %s', language => {
  expect(translations[language]).toMatchObject({
    restTimerNotificationsLabel: expect.any(String),
    restTimerExactAlarmsLabel: expect.any(String),
    restTimerChannelLabel: expect.any(String),
    restTimerSoundLabel: expect.any(String),
    restTimerVibrationLabel: expect.any(String),
    restTimerImportanceLabel: expect.any(String),
    restTimerDndLabel: expect.any(String),
    restTimerDndOff: expect.any(String),
    restTimerDndPriority: expect.any(String),
    restTimerDndAlarms: expect.any(String),
    restTimerDndNone: expect.any(String),
    restTimerDndWarning: expect.any(String),
    restTimerOpenDndSettings: expect.any(String),
    restTimerStatusOn: expect.any(String),
    restTimerStatusOff: expect.any(String),
    restTimerStatusMissing: expect.any(String),
    restTimerStatusUnknown: expect.any(String),
    restTimerTestAlert: expect.any(String),
    restTimerTestNotificationTitle: expect.any(String),
    restTimerTestNotificationBody: expect.any(String),
    restTimerTestScheduled: expect.any(String),
    restTimerTestDelivered: expect.any(String),
    restTimerTestNotDelivered: expect.any(String),
    restTimerTestFailedToSchedule: expect.any(String),
  });
});

test('Android uses only its notification sound while visible web uses the in-app alert', () => {
  expect(shouldPlayRestTimerInAppAlert({
    isNativePlatform: true,
    isDocumentHidden: false,
  })).toBe(false);
  expect(shouldPlayRestTimerInAppAlert({
    isNativePlatform: true,
    isDocumentHidden: true,
  })).toBe(false);
  expect(shouldPlayRestTimerInAppAlert({
    isNativePlatform: false,
    isDocumentHidden: false,
  })).toBe(true);
  expect(shouldPlayRestTimerInAppAlert({
    isNativePlatform: false,
    isDocumentHidden: true,
  })).toBe(false);
});

test('finishing a lift does not start rest before the next lift', () => {
  const workout = {
    lifts: [
      {
        lift: 'Bench',
        sets: [{ done: true }, { done: false }],
      },
      {
        lift: 'Squat',
        warmups: [{ done: false }],
        sets: [{ done: false }],
      },
    ],
    accessories: [],
  };

  expect(hasMoreMeetSets(workout, 0, 1)).toBe(false);
});

test('rest starts only when the same lift still has another main set', () => {
  const workout = {
    lifts: [
      { lift: 'Bench', sets: [{ done: false }, { done: false }] },
      {
        lift: 'Squat',
        prepItems: [{ done: false }],
        warmups: [{ done: false }],
        sets: [{ done: false }],
      },
    ],
    accessories: [{ done: [false, false] }],
  };

  expect(hasMoreMeetSets(workout, 0, 0)).toBe(true);
  expect(hasMoreMeetSets(workout, 0, 1)).toBe(false);
});

test('a flat workout also stops rest after its final main set', () => {
  const workout = {
    sets: [{ done: false }, { done: false }],
    accessories: [{ done: [false, false] }],
  };

  expect(hasMoreWorkAfterMainSet(workout, 0)).toBe(true);
  expect(hasMoreWorkAfterMainSet(workout, 1)).toBe(false);
});

test('notification scheduling and cancellation cannot overtake each other', async () => {
  const queue = createRestTimerNotificationQueue();
  const events = [];
  let releaseSchedule;
  let markScheduleStarted;
  const scheduleGate = new Promise(resolve => {
    releaseSchedule = resolve;
  });
  const scheduleStarted = new Promise(resolve => {
    markScheduleStarted = resolve;
  });

  const scheduling = queue(async () => {
    events.push('schedule-start');
    markScheduleStarted();
    await scheduleGate;
    events.push('schedule-finish');
  });
  const cancelling = queue(async () => {
    events.push('cancel');
  });

  await scheduleStarted;
  expect(events).toEqual(['schedule-start']);

  releaseSchedule();
  await Promise.all([scheduling, cancelling]);

  expect(events).toEqual(['schedule-start', 'schedule-finish', 'cancel']);
});

test('adjusting a break preserves elapsed time, placement and the restored deadline', () => {
  const timer = { id: 8, endTime: 61000, seconds: 60, placement: { index: 2 } };
  const changed = adjustRestTimer(timer, 10, 34567);
  expect(changed).toEqual({ ...timer, seconds: 70, endTime: 71000 });
  expect(normalizePersistedRestTimerState(JSON.stringify(changed), 62000)).toEqual(changed);
  expect(adjustRestTimer(changed, -10, 35000)).toEqual(timer);
  expect(adjustRestTimer(timer, -10, 51000)).toBe(timer);
  expect(adjustRestTimer(timer, 10, 61000)).toBe(timer);
});

test.each(['nl', 'en', 'ca'])('inline rest controls handle repeated taps and expiry in %s', language => {
  vi.useFakeTimers();
  const t = translations[language];
  function Break() {
    const [timer, update] = useState({ seconds: 30, endTime: Date.now() + 30000 });
    return <RestTimer {...timer} t={t} onAdjust={delta => update(adjustRestTimer(timer, delta))} />;
  }
  try {
    render(<Break />);
    const add = screen.getByRole('button', { name: t.extendRest });
    const subtract = screen.getByRole('button', { name: t.shortenRest });
    act(() => vi.advanceTimersByTime(20000));
    expect(subtract.disabled).toBe(true);
    fireEvent.click(add);
    fireEvent.click(add);
    expect(screen.getByText('0:30')).toBeTruthy();
    fireEvent.click(subtract);
    act(() => vi.advanceTimersByTime(10000));
    expect(screen.getByText('0:10')).toBeTruthy();
    act(() => vi.advanceTimersByTime(10000));
    expect(screen.getByText(t.readyNextSet)).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  } finally {
    vi.useRealTimers();
  }
});

test('paused rest survives reload without an active deadline or web alert', () => {
  const running = { id: 8, seconds: 60, endTime: 61000, placement: { workoutNumber: 3 } };
  const paused = toggleRestPause(running, 50450);
  expect(paused.pausedMs).toBe(10550);
  expect(paused.endTime).toBeUndefined();
  expect(normalizePersistedRestTimerState(JSON.stringify(paused), 90000)).toEqual(paused);
  expect(shouldTriggerRestTimerWebAlert({timer: paused, now: 90000, isNativePlatform: false, isDocumentHidden: false})).toBe(false);
  expect(toggleRestPause(paused, 90000)).toEqual({...running, endTime: 100550});
  expect(toggleRestPause(running, 61000)).toBe(running);
  for (const pausedMs of [0, -1, 60001, '5000', NaN]) {
    expect(normalizePersistedRestTimerState({...paused, pausedMs})).toBeNull();
  }
});

test.each(['nl','en','ca'])('pause, adjust and resume the countdown in %s', language => {
  vi.useFakeTimers();
  const t = translations[language];
  function Break() {
    const [timer, update] = useState({seconds: 30, endTime: Date.now() + 30000});
    return <RestTimer {...timer} t={t} onPause={() => update(toggleRestPause(timer))}
      onAdjust={delta => update(adjustRestTimer(timer, delta))} />;
  }
  try {
    render(<Break />);
    const button = name => screen.getByRole('button', {name});
    act(() => vi.advanceTimersByTime(20000));
    fireEvent.click(button(t.pauseRest));
    act(() => vi.advanceTimersByTime(60000));
    expect(screen.getByText('0:10')).toBeVisible();
    expect(button(t.shortenRest)).toBeDisabled();
    fireEvent.click(button(t.extendRest));
    expect(screen.getByText('0:20')).toBeVisible();
    fireEvent.click(button(t.shortenRest));
    fireEvent.click(button(t.resumeRest));
    act(() => vi.advanceTimersByTime(9000));
    expect(screen.getByText('0:01')).toBeVisible();
    act(() => vi.advanceTimersByTime(1000));
    expect(screen.getByText(t.readyNextSet)).toBeVisible();
  } finally { vi.useRealTimers(); }
});

test('the pinned timer releases its space at expiration, including after a pause', () => {
  vi.useFakeTimers();
  const t = translations.en;
  function Break() {
    const [timer, update] = useState({seconds: 30, endTime: Date.now() + 30000});
    return <RestTimer pinned {...timer} t={t} onPause={() => update(toggleRestPause(timer))}
      onAdjust={delta => update(adjustRestTimer(timer, delta))} />;
  }
  try {
    const { container } = render(<Break />);
    const click = name => fireEvent.click(screen.getByRole('button', { name }));
    act(() => vi.advanceTimersByTime(5000));
    click(t.pauseRest);
    act(() => vi.advanceTimersByTime(40000));
    expect(screen.getByText('0:25')).toBeVisible();
    click(t.extendRest);
    expect(screen.getByText('0:35')).toBeVisible();
    click(t.shortenRest);
    click(t.resumeRest);
    act(() => vi.advanceTimersByTime(25000));
    expect(container).toBeEmptyDOMElement();
  } finally { vi.useRealTimers(); }
});

test.each(['nl', 'en', 'ca'])('skip a paused rest without resuming or adjusting it in %s', language => {
  const t = translations[language];
  const resume = vi.fn();
  const adjust = vi.fn();
  function PausedBreak() {
    const [active, setActive] = useState(true);
    return active && <RestTimer pinned seconds={60} pausedMs={30000} onPause={resume}
      onAdjust={adjust} onSkip={() => setActive(false)} t={t} />;
  }
  const { container } = render(<PausedBreak />);
  expect(screen.getByRole('button', { name: t.resumeRest })).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: t.skipRest }));
  expect(container).toBeEmptyDOMElement();
  expect(resume).not.toHaveBeenCalled();
  expect(adjust).not.toHaveBeenCalled();
});

test.each(['nl','en','ca'])('rest timer alerts open as a separate settings panel in %s', async language => {
  const t = translations[language];
  render(<RestDurationSection t={t} values={{}} onChange={vi.fn()} soundPlugin={null} />);
  fireEvent.click(screen.getByRole('button', { name: t.restTimerSettings }));
  const alerts = screen.getByRole('button', { name: t.restTimerAlerts });
  expect(alerts).toHaveAttribute('aria-haspopup', 'dialog');
  expect(alerts.closest('.kelani-button-grid')).toBeNull();
  fireEvent.click(alerts);
  expect(await screen.findByText(t.restTimerHelp)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: t.back }));
  expect(screen.queryByText(t.restTimerHelp)).toBeNull();
  expect(alerts).toBeInTheDocument();
});

test.each(['nl','en','ca'])('rest sound output persists on this device and reports save errors in %s', async language => {
  const t = translations[language];
  let output = 'alarm';
  const plugin = {
    ensureChannel: async () => ({ output }),
    setSoundOutput: vi.fn(async request => { output = request.output; }),
  };
  const view = render(<RestSoundOutput t={t} plugin={plugin} />);
  const alarm = () => screen.getByRole('button', { name: t.restSoundAlarm });
  const media = () => screen.getByRole('button', { name: t.restSoundMedia });
  expect(media().disabled).toBe(true);
  await screen.findByText(t.restSoundAlarmHint);
  expect(alarm().getAttribute('aria-pressed')).toBe('true');
  fireEvent.click(alarm());
  expect(plugin.setSoundOutput).not.toHaveBeenCalled();
  fireEvent.click(media());
  expect(alarm().disabled).toBe(true);
  await screen.findByText(t.restSoundMediaHint);
  view.unmount();
  render(<RestSoundOutput t={t} plugin={plugin} />);
  await screen.findByText(t.restSoundMediaHint);
  plugin.setSoundOutput.mockRejectedValueOnce(new Error('unavailable'));
  fireEvent.click(alarm());
  await screen.findByText(t.restSoundError);
  expect(media().getAttribute('aria-pressed')).toBe('true');
  fireEvent.click(alarm());
  await screen.findByText(t.restSoundAlarmHint);
  expect(output).toBe('alarm');
});

test('diagnostics follow the selected rest sound channel', () => {
  const media = 'kelani_rest_timer_media_v1';
  const channels = [{ id: 'kelani_rest_timer_v5', sound: 'bell' }, { id: media, sound: null }];
  expect(getRestTimerNotificationChannelStatus(channels).soundEnabled).toBe(true);
  expect(getRestTimerNotificationChannelStatus(channels, media).soundEnabled).toBe(false);
});

test.each(['en', 'nl', 'ca'])('Android alert diagnostics and actions in %s', language => {
  const t = translations[language];
  const now = Date.now();
  const props = {
    t, alertTestNow: now, onCheck: vi.fn(), onOpenDnd: vi.fn(), onTest: vi.fn(), onClose: vi.fn(),
    alertStatus: { native: true, display: 'granted', exactAlarm: 'granted',
      channel: { found: true, soundEnabled: true, vibrationEnabled: false, importance: 4, importanceSufficient: true },
      doNotDisturb: { available: true, active: true, filter: 'priority' } }
  };
  const view = render(<RestAlertsPanel {...props} />);
  expect(screen.getAllByRole('term')).toHaveLength(7);
  expect(screen.getByText(t.restTimerDndWarning)).toBeInTheDocument();
  for (const [label, handler] of [[t.check, props.onCheck], [t.restTimerOpenDndSettings, props.onOpenDnd],
    [t.restTimerTestAlert, props.onTest]]) {
    fireEvent.click(screen.getByRole('button', { name: label }));
    expect(handler).toHaveBeenCalledTimes(1);
  }
  view.rerender(<RestAlertsPanel {...props} alertTestStatus={{ id: 1209, scheduledAt: now, targetAt: now + 10000 }} />);
  expect(screen.getByRole('button', { name: t.restTimerTestAlert })).toBeDisabled();
  fireEvent(window, new Event('kelani-data-back'));
  expect(props.onClose).toHaveBeenCalledTimes(1);
});
