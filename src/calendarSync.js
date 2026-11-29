import { normalizeCalendarIntegrationSettings } from './calendarIntegration';
import { parseWorkoutDateKey } from './workoutScheduleDates';

function workoutKey(cycleId, workoutId) {
  return `${Number(cycleId)}:${Number(workoutId)}`;
}

export async function syncWorkoutCalendar({
  settings,
  desiredEvents = [],
  completedWorkoutKeys = new Set(),
  today = new Date(),
  upsertEvent,
  deleteEvent,
  ensureReminder,
  readManagedEvents,
  restWorkoutKeys = new Set(),
  generatedTitleTemplates = [],
  restoreMissingEvents = false,
  onProgress = () => {},
}) {
  const normalized = normalizeCalendarIntegrationSettings(settings);
  const todayKey = parseWorkoutDateKey(today);
  if (!todayKey) throw new Error('Invalid calendar date');

  const plannedEvents = normalized.enabled
    ? desiredEvents.filter(event => event && event.dateKey >= todayKey &&
      !completedWorkoutKeys.has(workoutKey(event.cycleId, event.workoutId)))
    : [];
  const plannedKeys = new Set(plannedEvents.map(event => workoutKey(event.cycleId, event.workoutId)));
  const canRestore = mapping => restoreMissingEvents && mapping.deletedExternally &&
    plannedKeys.has(workoutKey(mapping.cycleId, mapping.workoutId));
  const desired = restoreMissingEvents ? plannedEvents : plannedEvents.filter(event =>
    !normalized.eventMappings.some(mapping => mapping.deletedExternally &&
      workoutKey(mapping.cycleId, mapping.workoutId) === workoutKey(event.cycleId, event.workoutId)));
  const desiredByKey = new Map(desired.map(event => [workoutKey(event.cycleId, event.workoutId), event]));
  let mappings = [...normalized.eventMappings];
  let created = 0;
  let updated = 0;
  let removed = 0;

  function recordProgress(nextMappings) {
    mappings = nextMappings;
    onProgress([...mappings]);
  }

  const obsoleteProviderEvents = [];

  // A legacy forecast may have left events with no saved mapping. Only reclaim
  // generated events for identities explicitly known to be rest days now.
  if (normalized.enabled && readManagedEvents && restWorkoutKeys.size) {
    const dayStart = new Date(`${todayKey}T00:00:00`).getTime();
    const providerEvents = await readManagedEvents({ calendarId: normalized.calendarId, fromMillis: dayStart });
    for (const event of providerEvents) {
      const key = workoutKey(event.cycleId, event.workoutId);
      if (String(event.calendarId) !== normalized.calendarId ||
        !restWorkoutKeys.has(key) || desiredByKey.has(key) ||
        !Number.isFinite(event.startMillis) || event.startMillis < dayStart ||
        mappings.some(mapping => String(mapping.eventId) === String(event.eventId) &&
          (mapping.calendarId || normalized.calendarId) === normalized.calendarId) ||
        !generatedTitleTemplates.some(template => String(template)
          .replace('{cycle}', String(event.cycleId))
          .replace('{workout}', String(event.workoutId)) === event.title)) continue;
      obsoleteProviderEvents.push(event);
    }
  }

  for (const event of desired) {
    const key = workoutKey(event.cycleId, event.workoutId);
    const mapping = mappings.find(item => !item.deletedExternally && workoutKey(item.cycleId, item.workoutId) === key &&
      (item.calendarId || normalized.calendarId) === normalized.calendarId);
    const timingUnchanged = mapping &&
      mapping.syncedDate === event.dateKey &&
      mapping.startTime === event.startTime &&
      mapping.durationMinutes === event.durationMinutes;
    const unchanged = timingUnchanged && (!mapping.provisional || mapping.identityVerified === true) &&
      Boolean(mapping.provisional) === Boolean(event.provisional) &&
      (!event.titleFormatVersion || mapping.titleFormatVersion === event.titleFormatVersion);
    const reconcileDuplicates = Boolean(event.alternateTitle) && mapping?.duplicateReconciliationVersion !== 2;
    if (unchanged && mapping.reminderInitialized && !reconcileDuplicates && !restoreMissingEvents) continue;

    const saveEvent = (eventId, preserveTiming) => upsertEvent({
      calendarId: normalized.calendarId,
      eventId,
      cycleId: event.cycleId,
      workoutId: event.workoutId,
      title: event.title,
      ...(event.generatedTitles ? { generatedTitles: event.generatedTitles } : {}),
      ...(event.alternateTitle ? { alternateTitle: event.alternateTitle, preserveTitle: Boolean(unchanged) } : {}),
      preserveTiming,
      startMillis: event.startMillis,
      endMillis: event.endMillis,
    });

    let eventId;
    try {
      eventId = unchanged && !reconcileDuplicates && !restoreMissingEvents
        ? mapping.eventId
        : await saveEvent(mapping?.eventId || null, Boolean(timingUnchanged));
      if (mapping && !mapping.reminderInitialized) {
        await ensureReminder({
          calendarId: normalized.calendarId,
          eventId: String(eventId),
          cycleId: event.cycleId,
          workoutId: event.workoutId,
        });
      }
    } catch (error) {
      if (!mapping || error?.code !== 'EVENT_NOT_FOUND') throw error;
      if (!restoreMissingEvents) {
        // Normal sync respects possible user deletions.
        recordProgress(mappings.map(item => item === mapping
          ? { ...mapping, deletedExternally: true } : item));
        continue;
      }
      eventId = await saveEvent(null, false);
    }
    const nextMapping = {
      cycleId: event.cycleId,
      workoutId: event.workoutId,
      calendarId: normalized.calendarId,
      eventId: String(eventId),
      syncedDate: event.dateKey,
      startTime: event.startTime,
      durationMinutes: event.durationMinutes,
      reminderMinutes: 0,
      reminderInitialized: true,
      identityVerified: true,
      ...(event.alternateTitle ? { duplicateReconciliationVersion: 2 } : {}),
      ...(event.titleFormatVersion ? { titleFormatVersion: event.titleFormatVersion } : {}),
      ...(event.provisional ? { provisional: true } : {}),
    };
    recordProgress([...mappings.filter(item => item !== mapping &&
      !(canRestore(item) && workoutKey(item.cycleId, item.workoutId) === key)), nextMapping]);
    if (mapping) updated += 1;
    else created += 1;
  }

  for (const event of obsoleteProviderEvents) {
    try {
      await deleteEvent({ calendarId: normalized.calendarId, eventId: String(event.eventId),
        cycleId: event.cycleId, workoutId: event.workoutId });
      removed += 1;
    } catch (error) {
      if (error?.code !== 'EVENT_NOT_FOUND') throw error;
    }
  }

  for (const mapping of [...mappings]) {
    // Keep the deletion decision even when the route, calendar or time changes.
    if (mapping.deletedExternally) continue;
    const key = workoutKey(mapping.cycleId, mapping.workoutId);
    const stillDesired = desiredByKey.has(key) &&
      (mapping.calendarId || normalized.calendarId) === normalized.calendarId;
    const completed = completedWorkoutKeys.has(key);
    const oldSlotIsRest = normalized.enabled && (mapping.calendarId || normalized.calendarId) === normalized.calendarId &&
      restWorkoutKeys.has(key) && !desiredByKey.has(key) && !completed;
    if (completed
      ? !normalized.deleteCompletedWorkouts
      : stillDesired || mapping.syncedDate < todayKey) continue;

    try {
      await deleteEvent({
        calendarId: mapping.calendarId || normalized.calendarId,
        eventId: mapping.eventId,
        cycleId: mapping.cycleId,
        workoutId: mapping.workoutId,
      });
    } catch (error) {
      if (error?.code !== 'EVENT_NOT_FOUND') throw error;
      // A planned rest already calls for removing this event. Its missing row
      // must not suppress a training session when the route reuses the slot.
      recordProgress(oldSlotIsRest
        ? mappings.filter(item => item !== mapping)
        : mappings.map(item => item === mapping ? { ...mapping, deletedExternally: true } : item));
      continue;
    }
    recordProgress(mappings.filter(item => item !== mapping));
    removed += 1;
  }

  return { mappings, created, updated, removed };
}
