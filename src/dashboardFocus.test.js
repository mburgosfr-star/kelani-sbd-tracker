import { generateWorkoutsForTrainingModel } from './smartTrainingEngine';
import { readProfile } from './workoutPersistence';
import { act, fireEvent, render, screen } from '@testing-library/react';
import App, { CurrentWorkout, DashboardFocus, DashboardWorkoutAction, Onboarding } from './App';
import { translations } from './translations';

// jsdom exposes the element but does not implement native modal methods.
const dialogPrototype = HTMLDialogElement.prototype;
if (!dialogPrototype.showModal) {
  beforeAll(() => {
    dialogPrototype.showModal = function () { this.open = true; };
    dialogPrototype.close = function () { this.open = false; };
  });
  afterAll(() => {
    delete dialogPrototype.showModal;
    delete dialogPrototype.close;
  });
}

test.each(['nl', 'en', 'ca'])('focus toggles independently and groups lifts by role in %s', language => {
  const t = translations[language];
  const workout = { type: 'training', lifts: [
    { lift: 'Squat', intensityRole: 'heavy', sets: [{ done: true }, { done: false }] },
    { lift: 'Bench', intensityRole: 'medium' },
    { lift: 'Deadlift', intensityRole: 'medium' },
  ] };
  render(<DashboardFocus workout={workout} t={t} />);
  const button = screen.getByRole('button', { name: new RegExp(t.dashboardFocusTitle) });
  expect(button.getAttribute('aria-expanded')).toBe('false');
  expect(screen.queryByRole('dialog')).toBeNull();
  fireEvent.click(button);
  const panel = screen.getByRole('dialog', { name: t.dashboardFocusTitle });
  expect(panel.id).toBe(button.getAttribute('aria-controls'));
  expect(panel.textContent).toContain(t.dashboardFocusHeavy);
  expect(panel.textContent.split(t.dashboardFocusMedium)).toHaveLength(2);
  expect(panel.textContent).toContain(t.dashboardFocusProgress);
  fireEvent.click(screen.getByRole('button', { name: t.close }));
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(document.activeElement).toBe(button);
});

test.each([
  ['rest', {}, 'dashboardFocusRest'],
  ['rest', { stage: 'post-meet' }, 'smartPostMeetRecoveryAfterMeet'],
  ['rest', { adjustmentReason: 'too-hard-recovery' }, 'dashboardFocusExtraRest'],
  ['training', { stage: 'taper' }, 'dashboardFocusTaper'],
  ['training', {}, 'dashboardFocusGeneral'],
])('focus explains %s %j', (type, smartIdealRoute, key) => {
  const t = translations.nl;
  render(<DashboardFocus t={t} workout={{ type, smartIdealRoute }} />);
  fireEvent.click(screen.getByRole('button'));
  expect(screen.getByText(t[key])).toBeTruthy();
});

test('no focus on meet days or completed workouts', () => {
  const { rerender } = render(<DashboardFocus workout={{ type: 'meet' }} t={translations.en} />);
  expect(screen.queryByRole('button')).toBeNull();
  rerender(<DashboardFocus workout={{ completed: true }} t={translations.en} />);
  expect(screen.queryByRole('button')).toBeNull();
});

test('Escape and Android back dismiss the sheet without navigating', () => {
  render(<DashboardFocus workout={{ type: 'rest' }} t={translations.nl} />);
  const button = screen.getByRole('button');
  fireEvent.click(button);
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(screen.queryByRole('dialog')).toBeNull();
  fireEvent.click(button);
  const back = new Event('kelani-data-back', { cancelable: true });
  act(() => { window.dispatchEvent(back); });
  expect(back.defaultPrevented).toBe(true);
  expect(screen.queryByRole('dialog')).toBeNull();
});

test.each(['nl', 'en', 'ca'])('dashboard action follows current session state in %s', language => {
  const t = translations[language];
  let opened = 0;
  const action = workout => <DashboardWorkoutAction workout={workout} t={t} onOpen={() => opened++} />;
  const { rerender } = render(action({ type: 'training', sets: [{ weight: 55 }] }));
  fireEvent.click(screen.getByRole('button', { name: t.dashboardStartWorkout }));
  rerender(action({ type: 'training', exerciseNotes: { Squat: 'test' }, sets: [{ adjustedWeight: 60, extraWorkSet: true }] }));
  expect(screen.getByRole('button', { name: t.dashboardStartWorkout })).toBeTruthy();
  rerender(action({ type: 'training', lifts: [{ prepItems: [{ done: true }] }] }));
  fireEvent.click(screen.getByRole('button', { name: t.dashboardResumeWorkout }));
  const partial = { type: 'training', prepItems: [{ done: true }],
    lifts: [{ warmups: [{ done: true }], sets: [{ skipped: true }] }, { sets: [{}] }],
    accessories: [{ done: [false, true] }], cooldownItems: [{ done: false }] };
  rerender(action(partial));
  const resume = screen.getByRole('button', { name: t.dashboardResumeWorkout });
  expect(resume.textContent).toContain('4/7');
  expect(resume.getAttribute('aria-description')).toBe(t.dashboardCircleProgress(4, 7));
  rerender(<DashboardWorkoutAction workout={partial} t={t} preview />);
  expect(screen.queryByText('4/7')).toBeNull();
  rerender(action({ type: 'training', sets: [{ done: true }] }));
  expect(screen.getByText('1/1')).toBeTruthy();
  rerender(action({ type: 'rest' }));
  fireEvent.click(screen.getByRole('button', { name: t.dashboardOpenRest }));
  expect(opened).toBe(3);
  for (const workout of [null, { type: 'meet' }, { completed: true }]) {
    rerender(action(workout));
    expect(screen.queryByRole('button')).toBeNull();
  }
});

test('dashboard start button opens the current session outside the scroll area', async () => {
  localStorage.clear();
  localStorage.setItem('language', 'en');
  localStorage.setItem('kel-powerlifting-user-data-v1', JSON.stringify({
    version: 1, trainingModel: 'smart', currentCycle: 1,
    prs: { Squat: 100, Bench: 75, Deadlift: 125 }, history: [],
  }));
  render(<App />);
  fireEvent.click(await screen.findByRole('button', { name: 'Dashboard' }, { timeout: 3000 }));
  const start = screen.getByRole('button', { name: 'Start workout' });
  expect(screen.getByTestId('screen-scroll-content').contains(start)).toBe(false);
  fireEvent.click(start);
  expect(screen.getByRole('button', { name: 'Complete workout' })).toBeTruthy();
  localStorage.clear();
});

test('dashboard previews planned days without advancing the active training', async () => {
  localStorage.clear();
  localStorage.setItem('language', 'en');
  localStorage.setItem('kel-powerlifting-user-data-v1', JSON.stringify({
    version: 1, trainingModel: 'smart', currentCycle: 1,
    prs: { Squat: 50, Bench: 35, Deadlift: 65 }, bodyWeights: [{ bodyWeight: 55 }], history: [],
  }));
  render(<App />);
  fireEvent.click(await screen.findByRole('button', { name: 'Dashboard' }, { timeout: 3000 }));
  const button = name => screen.getByRole('button', { name });
  const date = () => screen.getByTestId('dashboard-workout-schedule-date').textContent;
  const initial = date();
  expect(button('Previous day').disabled).toBe(true);
  fireEvent.click(button('Next day'));
  await screen.findByText('TOMORROW', {}, { timeout: 3000 });
  expect(date()).toBe('TOMORROW');
  expect(screen.queryByText('Start workout')).toBeNull();
  fireEvent.click(button('Next day'));
  expect(date()).not.toBe('TOMORROW');
  expect(screen.queryByText('Preview')).toBeNull();
  expect(screen.getByTestId('dashboard-workout-schedule-date').firstElementChild.style.textTransform).toBe('uppercase');
  fireEvent.click(button('Previous day'));
  expect(date()).toBe('TOMORROW');
  fireEvent.click(screen.getByText('Back to current workout'));
  expect(date()).toBe(initial);
  fireEvent.click(button('Next day'));
  await screen.findByText('TOMORROW');
  fireEvent.click(screen.getByTestId('dashboard-workout-schedule-date'));
  expect(date()).toBe(initial);
  expect(button('Start workout')).toBeTruthy();
  fireEvent.click(button('Next day'));
  await screen.findByText('TOMORROW');
  fireEvent.click(button(translations.en.restAndRecovery));
  expect(button(translations.en.previewNotCompletable)).toBeDisabled();
  fireEvent.click(button('Dashboard'));
  expect(date()).toBe(initial);
  expect(button('Start workout')).toBeTruthy();
  localStorage.clear();
}, 12000);

test.each(['nl', 'en', 'ca'])('starting weight help preserves onboarding input in %s', language => {
  const t = translations[language];
  render(<Onboarding t={t} onWelcome={vi.fn()} onStart={vi.fn()} />);
  fireEvent.click(screen.getByRole('button', { name: t.actionSkip }));
  const weight = screen.getAllByRole('spinbutton')[1];
  fireEvent.change(weight, { target: { value: '40' } });
  const trigger = screen.getByText(t.strengthHelpTitle).closest('button');
  fireEvent.click(trigger);
  const sheet = screen.getByRole('dialog', { name: t.strengthHelpTitle });
  expect(sheet).toHaveTextContent(t.strengthHelpExample.replace('{unit}', 'kg'));
  expect(sheet).toHaveTextContent(t.strengthHelpZero);
  fireEvent(window, new Event('kelani-data-back', { cancelable: true }));
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(document.activeElement).toBe(trigger);
  expect(weight).toHaveValue(40);
  expect(screen.getByText(t.strengthQuestion)).toBeVisible();
});

test('exercise notes survive a reload before the first set', async () => {
  localStorage.clear();
  localStorage.setItem('language', 'en');
  localStorage.setItem('kel-powerlifting-user-data-v1', JSON.stringify({
    version: 1, trainingModel: 'smart', currentCycle: 1,
    prs: { Squat: 100, Bench: 75, Deadlift: 125 }, history: [],
  }));
  async function openNote() {
    const view = render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: 'Workout' }, { timeout: 5000 }));
    fireEvent.click(screen.getByRole('button', { name: 'Squat · Note' }));
    return view;
  }
  const view = await openNote();
  fireEvent.change(screen.getByRole('textbox', { name: 'Note' }), { target: { value: 'Pause at depth' } });
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(readProfile(localStorage).inProgress.workouts[0].exerciseNotes).toEqual({ "lift:Squat:standard": "Pause at depth" });
  view.unmount();
  await openNote();
  expect(screen.getByRole('textbox', { name: 'Note' })).toHaveValue('Pause at depth');
  localStorage.clear();
}, 15000);

test('completed notes are read-only and the latest matching note stays separate from a new entry', () => {
  const block = { lift: 'Squat', warmups: [], sets: [{ reps: 5, weight: 40 }] };
  const workout = { type: 'training', number: 2, lifts: [block] };
  const finished = { ...workout, completed: true, exerciseNotes: { 'lift:Squat:standard': 'Use a pause' } };
  const props = { currentCycle: 2, totalWorkouts: 20, t: translations.en, trainingModel: 'smart' };
  const view = render(<CurrentWorkout {...props} isReadOnly workout={finished} />);
  expect(screen.getByText('Use a pause')).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Squat · Note' })).toBeNull();
  const onNoteChange = vi.fn();
  const history = [{ cycle: 1, workoutNumber: 2, workoutSnapshot: finished },
    { cycle: 1, workoutNumber: 1, workoutSnapshot: { ...finished, exerciseNotes: { 'lift:Squat:standard': 'Earlier' } } }];
  view.rerender(<CurrentWorkout {...props} workout={workout} history={history} onNoteChange={onNoteChange} />);
  fireEvent.click(screen.getByRole('button', { name: 'Squat · Note' }));
  expect(screen.getByText('Use a pause')).toBeVisible();
  const input = screen.getByRole('textbox', { name: 'Note' });
  expect(input).toHaveValue('');
  fireEvent.change(input, { target: { value: 'New' } });
  expect(onNoteChange).toHaveBeenCalledWith('lift:Squat:standard', 'New');
});

test.each(['en', 'nl', 'ca'])('progressive focus follows the planned lifts in %s', language => {
  const t = translations[language];
  const days = generateWorkoutsForTrainingModel('smart', {
    programProfile: 'kelaniSbd', athleteLevel: 'intermediate', currentCycle: 1, currentIndex: 0,
    history: [], idealRouteEnabled: true, squat: 150, bench: 100, deadlift: 180,
    workoutSetup: { progression: 'none', meetDayEnabled: false },
  });
  const { unmount } = render(<DashboardFocus workout={days[8]} t={t} />);
  fireEvent.click(screen.getByRole('button'));
  expect(screen.queryByText(t.dashboardFocusGeneral)).toBeNull();
  expect(screen.getByText(t.dashboardFocusMain).closest('section').textContent).toContain('3 ×');
  expect(screen.getByText(t.dashboardFocusTechnique)).toBeTruthy();
  unmount();
  render(<DashboardFocus workout={days[7]} t={t} />);
  fireEvent.click(screen.getByRole('button'));
  expect(screen.getByText(t.dashboardFocusVolume)).toBeTruthy();
});
