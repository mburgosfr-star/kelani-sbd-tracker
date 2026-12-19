import { vi } from 'vitest';
import { exerciseCalendar } from '../.github/ios-smoke.mjs';
import {
  isNativeCalendarAvailable, getCalendarPermissionState, requestCalendarPermission,
  getWritableDeviceCalendars, upsertDeviceWorkoutEvent, deleteDeviceWorkoutEvent,
  ensureDeviceWorkoutEventReminder, getManagedDeviceWorkoutEvents,
} from './calendarNative';

const bridge = vi.hoisted(() => ({
  platform: 'ios', available: true, calendarAccess: vi.fn(), allowCalendarAccess: vi.fn(),
  getWritableCalendars: vi.fn(), upsertWorkoutEvent: vi.fn(), deleteWorkoutEvent: vi.fn(),
  ensureWorkoutEventReminder: vi.fn(), getManagedWorkoutEvents: vi.fn(),
  checkPermissions: vi.fn(), requestPermissions: vi.fn(),
}));
vi.mock('@capacitor/core', () => ({
  Capacitor: {
    getPlatform: () => bridge.platform,
    isNativePlatform: () => bridge.platform !== 'web',
    isPluginAvailable: name => name === 'CalendarIntegration' && bridge.available,
  },
  registerPlugin: name => name === 'CalendarIntegration' ? bridge : null,
}));

beforeEach(() => {
  vi.clearAllMocks();
  bridge.available = true;
  bridge.platform = 'ios';
});

test('iPhone checks access without prompting and only requests on explicit action', async () => {
  bridge.calendarAccess.mockResolvedValue({ calendar: 'prompt' });
  bridge.allowCalendarAccess.mockResolvedValue({ calendar: 'denied' });
  expect(isNativeCalendarAvailable()).toBe(true);
  expect(await getCalendarPermissionState()).toBe('prompt');
  expect(bridge.allowCalendarAccess).not.toHaveBeenCalled();
  expect(await requestCalendarPermission()).toBe('denied');
  expect(bridge.requestPermissions).not.toHaveBeenCalled();
  expect(bridge.getWritableCalendars).not.toHaveBeenCalled();
});

test('iPhone without plugin and web cannot use the calendar, Android keeps its permission flow', async () => {
  bridge.available = false;
  expect(await requestCalendarPermission()).toBe('unavailable');
  expect(await getWritableDeviceCalendars()).toEqual([]);
  bridge.platform = 'web';
  expect(isNativeCalendarAvailable()).toBe(false);
  bridge.platform = 'android';
  bridge.requestPermissions.mockResolvedValue({ calendar: 'granted' });
  expect(await requestCalendarPermission()).toBe('granted');
  expect(bridge.requestPermissions).toHaveBeenCalledWith({ permissions: ['calendar'] });
  expect(bridge.allowCalendarAccess).not.toHaveBeenCalled();
});

test('simulator scenario checks identity, rescheduling, duplicate prevention and cleanup', async () => {
  const events = new Map();
  bridge.calendarAccess.mockResolvedValue({ calendar: 'granted' });
  bridge.getWritableCalendars.mockResolvedValue({ calendars: [{ id: 'local-id', accountType: '0' }] });
  bridge.getManagedWorkoutEvents.mockImplementation(async () => ({ events: [...events.values()] }));
  bridge.upsertWorkoutEvent.mockImplementation(async spec => {
    events.set('opaque-id', { ...spec, eventId: 'opaque-id' });
    return { eventId: 'opaque-id' };
  });
  bridge.deleteWorkoutEvent.mockImplementation(async spec => {
    if (events.get(spec.eventId)?.workoutId !== spec.workoutId) {
      throw Object.assign(new Error('Missing'), { code: 'EVENT_NOT_FOUND' });
    }
    events.delete(spec.eventId);
  });
  const commands = {
    calendarAccess: async () => ({ calendar: await getCalendarPermissionState() }),
    getWritableCalendars: async () => ({ calendars: await getWritableDeviceCalendars() }),
    getManagedWorkoutEvents: async options => ({ events: await getManagedDeviceWorkoutEvents(options) }),
    upsertWorkoutEvent: async options => ({ eventId: await upsertDeviceWorkoutEvent(options) }),
    ensureWorkoutEventReminder: ensureDeviceWorkoutEventReminder,
    deleteWorkoutEvent: deleteDeviceWorkoutEvent,
  };
  await exerciseCalendar((method, options) => commands[method](options));
  expect(bridge.ensureWorkoutEventReminder).toHaveBeenCalledOnce();
  expect(bridge.upsertWorkoutEvent).toHaveBeenCalledTimes(3);
  expect(bridge.deleteWorkoutEvent).toHaveBeenCalledTimes(2);
  expect(events.size).toBe(0);
});

test('simulator scenario stops on denied permission without touching any events', async () => {
  const denied = vi.fn(async () => ({ calendar: 'denied' }));
  await expect(exerciseCalendar(denied)).rejects.toThrow('Calendar access');
  expect(denied).toHaveBeenCalledOnce();
});
