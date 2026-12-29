const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
const marker = 'simulator-expected-set';

async function waitFor(name, probe) {
  for (let attempt = 0; attempt < 80; attempt++) {
    const result = probe();
    if (result) return result;
    await delay(100);
  }
  throw new Error(name);
}

async function press(text) {
  const button = await waitFor(text, () => [...document.querySelectorAll('button:enabled')]
    .find(el => el.textContent.trim().startsWith(text)));
  button.click();
  await delay(150);
}

async function checkRecords() {
  await press('Statistics');
  const achievements = await waitFor('Achievements tab', () =>
    document.querySelector('button[aria-label="Achievements"]'));
  achievements.click();
  const rows = await waitFor('Records table', () => {
    const records = document.querySelectorAll('.achievement-record-row');
    return records.length === 4 && records;
  });
  const expected = [45, 35, 62.5, 142.5];
  for (const [index, row] of rows.entries()) {
    if (parseFloat(row.querySelector('td').textContent) !== expected[index]) {
      throw new Error('Unexpected starting record ' + index);
    }
  }
  rows[0].querySelector('button').click();
  const tabs = await waitFor('Record details', () => document.querySelector('.record-tabs'));
  for (const lift of ['Squat', 'Bench', 'Deadlift', 'Total']) {
    const tab = [...tabs.querySelectorAll('button')].find(item => item.textContent.trim() === lift);
    if (!tab) throw new Error('Missing record tab ' + lift);
    tab.click();
    await waitFor(lift + ' records', () => tab.getAttribute('aria-pressed') === 'true');
  }
  tabs.closest('dialog').querySelector('button[aria-label="Close"]').click();
  await waitFor('Close records', () => !document.querySelector('.record-tabs'));
  await press('Dashboard');
}

function circles() {
  return [...document.querySelectorAll('[data-testid="workout-lift-Squat"] [data-workout-circle-item] button[title]')]
    .filter(button => button.querySelector('[data-testid="workout-circle-reps"]'));
}

// Only injected into the disposable simulator build. Never touch an existing entry.
const nativeCredential = (method, options = {}) =>
  window.Capacitor.nativePromise('ProfileSyncCredential', method, options);

async function checkKeychain(restarted, invoke) {
  const sample = 'simulator-only-keychain-test';
  const existing = (await invoke('loadCredential')).credential;
  if (!restarted) {
    if (existing) throw new Error('Expected empty simulator Keychain');
    await invoke('saveCredential', { credential: sample });
    return;
  }
  if (existing !== sample) throw new Error('Keychain restart');
  await invoke('saveCredential', { credential: sample + '-updated' });
  if ((await invoke('loadCredential')).credential !== sample + '-updated') throw new Error('Keychain update');
  await invoke('clearCredential');
  if ((await invoke('loadCredential')).credential) throw new Error('Keychain removal');
}

async function checkRestTimer(restarted) {
  const control = label => document.querySelector(`button[aria-label="${label}"]`);
  const pause = () => control('Pause rest timer');
  const resume = () => control('Resume');
  const button = await waitFor('Pinned rest timer', restarted ? resume : pause);
  const list = circles()[0]?.closest('[data-testid="screen-scroll-content"]');
  if (!list || list.contains(button)) throw new Error('Timer inside workout list');
  if (list.scrollHeight > list.clientHeight && list.clientHeight > 0) {
    const top = button.getBoundingClientRect().top;
    list.scrollTop = list.scrollHeight;
    await delay(250);
    if (!list.scrollTop || top < 0 || Math.abs(button.getBoundingClientRect().top - top) > 1)
      throw new Error('Timer moved during scroll');
    list.scrollTop = 0;
  }
  button.click();
  await waitFor(restarted ? 'Resume rest' : 'Pause rest', restarted ? pause : resume);
}

export async function exercise(invoke = nativeCredential) {
  const expected = localStorage.getItem(marker);
  await checkKeychain(Boolean(expected), invoke);
  if (expected) {
    await waitFor('Workout or dashboard', () => circles().length || document.querySelector('.dashboard-resume'));
    if (!circles().length) await press('Resume workout');
    await waitFor('Restored set', () => circles().some(button =>
      button.title === expected && button.textContent.includes('✓')));
    await checkRestTimer(true);
    const skip = await waitFor('Skip restored rest', () =>
      document.querySelector('button[aria-label="Skip rest"]'));
    const progress = () => circles().filter(b => b.textContent.includes('✓')).map(b => b.title);
    const before = progress();
    if (!before.includes(expected)) throw new Error('Missing completed set before skip');
    skip.click();
    await waitFor('Rest cleared', () =>
      !document.querySelector('button[aria-label="Skip rest"]') &&
      !localStorage.getItem('kelani-sbd-tracker-active-rest-timer'));
    if (JSON.stringify(progress()) !== JSON.stringify(before)) throw new Error('Skip changed set progress');
    return 'Progress restored';
  }

  await press('Get started');
  await press('Skip');
  for (const [field, value] of [['Body',55], ['Squat',45], ['Bench',35], ['Deadlift',62.5]]) {
    const selector = field === 'Body' ? '#onboarding-bodyweight' : 'input[aria-label="' + field + ' Weight"]';
    const input = await waitFor(field, () => document.querySelector(selector));
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, String(value));
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await delay(100);
  }
  await press('Next');
  await press('Practical SBD Route');
  await press('Next');
  await press('Start training');
  await checkRecords();
  await press('Start workout');
  const next = () => circles().find(el => !el.disabled && !el.textContent.includes("✓"));
  const workSet = el => el.closest('[data-testid^="workout-set-group-item-"]');
  for (let i = 0; i < 12; i++) {
    const current = await waitFor("Next circle", next);
    if (workSet(current)) break;
    current.click();
    await waitFor("Advance", () => next() !== current);
  }
  const first = await waitFor("First work set", () => next() && workSet(next()) && next());
  if (!first.title || first.textContent.includes('✓')) throw new Error('Invalid first set');
  const label = first.title;
  first.click();
  await waitFor('Completed set', () => circles().some(el => el.title === label && el.textContent.includes('✓')));
  await delay(1000);
  await checkRestTimer(false);
  localStorage.setItem(marker, label);
  return 'Workout started';
}

// Invoked only by the disposable iOS simulator workflow, never by the app.
export async function exerciseCalendar(invoke = (method, options = {}) =>
  window.Capacitor.nativePromise('CalendarIntegration', method, options)) {
  if ((await invoke('calendarAccess')).calendar !== 'granted') throw new Error('Calendar access');
  const { calendars } = await invoke('getWritableCalendars');
  const local = calendars.find(calendar => calendar.accountType === '0');
  if (!local) throw new Error('No local test calendar');
  const calendarId = local.id;
  const startMillis = Math.ceil(Date.now() / 60000) * 60000 + 86400000;
  const event = { calendarId, cycleId: 99999, workoutId: 12, title: 'Simulator workout',
    startMillis, endMillis: startMillis + 3600000 };
  const lookup = async () => {
    const { events } = await invoke('getManagedWorkoutEvents', { calendarId, fromMillis: startMillis - 60000 });
    return events.filter(row => row.cycleId === event.cycleId && row.workoutId === event.workoutId);
  };
  if ((await lookup()).length) throw new Error('Expected empty test slot');
  const { eventId } = await invoke('upsertWorkoutEvent', event);
  if (!eventId) throw new Error('Calendar create');
  const linked = { ...event, eventId };
  try {
    await invoke('ensureWorkoutEventReminder', linked);
    const again = await invoke('upsertWorkoutEvent', event);
    if (again.eventId !== eventId) throw new Error('Calendar duplicate');
    try {
      await invoke('deleteWorkoutEvent', { ...linked, workoutId: 13 });
      throw new Error('Calendar identity mismatch accepted');
    } catch (error) {
      if (error.code !== 'EVENT_NOT_FOUND') throw error;
    }
    const moved = startMillis + 1800000;
    await invoke('upsertWorkoutEvent', { ...linked, startMillis: moved });
    const rows = await lookup();
    if (rows.length !== 1 || rows[0].startMillis !== moved) throw new Error('Calendar update');
  } finally {
    await invoke('deleteWorkoutEvent', linked);
  }
  if ((await lookup()).length) throw new Error('Calendar removal');
}
