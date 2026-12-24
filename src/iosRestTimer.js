// Use the same identifier for every interval so iOS replaces the previous request.
export function createIosRestTimer(notifications, id) {
  const cancel = () => notifications.cancel({ notifications: [{ id }] });
  return {
    cancel,
    async schedule({ at, title, body, userStarted = false }) {
      let { display } = await notifications.checkPermissions();
      if (userStarted && at > Date.now() && (display === 'prompt' || display === 'prompt-with-rationale')) {
        ({ display } = await notifications.requestPermissions());
      }
      if (display !== 'granted' || at <= Date.now()) {
        await cancel();
        return { scheduled: false, id, at, reason: display !== 'granted' ? display : 'expired' };
      }
      await notifications.removeDeliveredNotificationsById({ ids: [id] });
      const result = await notifications.schedule({ notifications: [{
        id, title, body, schedule: { at: new Date(at) },
        extra: { endTime: at }, sound: 'default', foreground: true,
      }] });
      return { scheduled: result.notifications.some(item => Number(item.id) === id),
        id, at, method: 'ios-local' };
    },
    async getPending() {
      const result = await notifications.getPending();
      const item = result.notifications.find(entry => Number(entry.id) === id);
      return { pending: Boolean(item), id, at: item?.extra?.endTime };
    },
    addListener(event, handler) {
      if (event !== 'notificationTapped') throw new Error('Unsupported timer event');
      return notifications.addListener('localNotificationActionPerformed', ({ notification }) => {
        if (Number(notification.id) === id) handler({ id });
      });
    },
  };
}
