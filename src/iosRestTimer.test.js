import { createIosRestTimer } from './iosRestTimer';

const id = 1208;
const request = { title: 'Done', body: 'Next set', at: Date.now() + 60000 };

function setup(display = 'granted') {
  const pending = new Map([[99, { id: 99 }]]);
  const api = {
    checkPermissions: async () => ({ display }),
    removeDeliveredNotificationsById: async ({ ids }) => expect(ids).toEqual([id]),
    schedule: async ({ notifications }) => {
      notifications.forEach(n => pending.set(n.id, n));
      return { notifications };
    },
    cancel: async ({ notifications }) => notifications.forEach(n => pending.delete(n.id)),
    getPending: async () => ({ notifications: [...pending.values()] }),
    addListener: (event, handler) => ({ event, handler }),
  };
  return { timer: createIosRestTimer(api, id), api, pending };
}

test('replaces only the rest alert and recovers its deadline across reloads', async () => {
  const { timer, pending, api } = setup();
  expect(await timer.schedule(request)).toMatchObject({ scheduled: true, id });
  const at = request.at + 30000;
  await timer.schedule({ ...request, at });
  expect(pending.size).toBe(2);
  expect(pending.get(id)).toMatchObject({ schedule: { at: new Date(at) }, sound: 'default', foreground: true });
  expect(await createIosRestTimer(api, id).getPending()).toEqual({ pending: true, at, id });
  await timer.cancel();
  expect([...pending.keys()]).toEqual([99]);
  expect((await timer.getPending()).pending).toBe(false);
});

test.each(['prompt', 'denied'])('does not prompt mid-set when permission is %s', async display => {
  const { timer, pending } = setup(display);
  expect((await timer.schedule(request)).scheduled).toBe(false);
  expect(pending.has(id)).toBe(false);
});

test('expired interval removes previous alert', async () => {
  const { timer, pending } = setup();
  await timer.schedule(request);
  await timer.schedule({ ...request, at: Date.now() - 1 });
  expect(pending.has(id)).toBe(false);
});

test('only taps on timer notifications open the workout', () => {
  const taps = [];
  const { event, handler } = setup().timer.addListener('notificationTapped', tap => taps.push(tap));
  expect(event).toBe('localNotificationActionPerformed');
  handler({ notification: { id: 99 } });
  handler({ notification: { id: String(id) } });
  expect(taps).toEqual([{ id }]);
});
