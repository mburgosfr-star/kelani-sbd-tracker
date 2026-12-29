import CycleCompletedScreen from './CycleCompletedScreen';
import React from 'react';
import { act, renderHook, render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { vi, onTestFinished } from 'vitest';
import { Capacitor } from '@capacitor/core';
import { Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import AchievementShareModal, { shareAchievementImage, shareAppLink, useResultShare } from './AchievementShareModal';
import { renderAchievementCard, buildAchievementCard } from './achievementShare';
import { translations } from './translations';
vi.mock('./achievementShare', async importOriginal => ({ ...await importOriginal(), renderAchievementCard: vi.fn() }));
vi.mock('@capacitor/core', async importOriginal => {
  const core = await importOriginal();
  return { ...core, Capacitor: {
    ...core.Capacitor, getPlatform: vi.fn(() => 'web'), isNativePlatform: vi.fn(() => false),
  } };
});
vi.mock('@capacitor/filesystem', () => ({ Filesystem: { writeFile: vi.fn(), readdir: vi.fn(async () => ({ files: [] })), deleteFile: vi.fn() }, Directory: { Cache: 'CACHE' } }));
vi.mock('@capacitor/share', () => ({ Share: { share: vi.fn() } }));
const image = 'data:image/png;base64,YWJj';
const card = buildAchievementCard({ t: translations.en });
const Modal = ({ title, children }) => <section><h3>{title}</h3>{children}</section>;
beforeEach(() => { vi.clearAllMocks(); Capacitor.getPlatform.mockReturnValue('web'); Capacitor.isNativePlatform.mockReturnValue(false); renderAchievementCard.mockResolvedValue(image); });

test('opening a preview never sends anything; the shown image is the shared image', async () => {
  Capacitor.isNativePlatform.mockReturnValue(true);
  Filesystem.writeFile.mockResolvedValue({ uri: 'file:///cache/card.png' });
  Share.share.mockResolvedValue({});
  const close = vi.fn();
  render(<AchievementShareModal card={card} t={translations.en} onClose={close} Modal={Modal} buttonStyle={() => ({})} />);
  expect(Share.share).not.toHaveBeenCalled();
  expect(await screen.findByAltText(translations.en.sharePreviewAlt)).toHaveAttribute('src', image);
  expect(screen.queryByRole('link')).toBeNull();
  expect(screen.queryByText(translations.en.sharePrivacyHint)).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Close' }).closest('header')).toContainElement(screen.getByRole('button', { name: 'Share' }));
  expect(screen.queryByText(card.title)).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Share' }));
  await waitFor(() => expect(Share.share).toHaveBeenCalledWith(expect.objectContaining({ files: ['file:///cache/card.png'], text: expect.stringContaining(card.url) })));
  expect(Filesystem.writeFile).toHaveBeenCalledWith(expect.objectContaining({ data: 'YWJj', directory: 'CACHE' }));
  fireEvent.click(screen.getByRole('button', { name: 'Close' }));
  expect(close).toHaveBeenCalledOnce();
});

test('native cancellation is quiet, real errors are actionable', async () => {
  Capacitor.isNativePlatform.mockReturnValue(true);
  Filesystem.writeFile.mockResolvedValue({ uri: 'file:///cache/card.png' });
  Share.share.mockRejectedValueOnce(new Error('Share canceled')).mockRejectedValueOnce(new Error('Unavailable'));
  render(<AchievementShareModal card={card} t={translations.en} onClose={() => {}} Modal={Modal} buttonStyle={() => ({})} />);
  await screen.findByAltText(translations.en.sharePreviewAlt);
  fireEvent.click(screen.getByRole('button', { name: 'Share' }));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Share' })).toBeEnabled());
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Share' }));
  expect(await screen.findByRole('alert')).toHaveTextContent(translations.en.shareError);
});

test('failed rendering disables sharing and shows a localized error', async () => {
  renderAchievementCard.mockRejectedValue(new Error('Canvas failed'));
  render(<AchievementShareModal card={card} t={translations.ca} onClose={() => {}} Modal={Modal} buttonStyle={() => ({})} />);
  expect(await screen.findByRole('alert')).toHaveTextContent(translations.ca.shareImageError);
  expect(screen.getByRole('button', { name: translations.ca.shareAction })).toBeDisabled();
});

test('web sharing sends a PNG file plus a clickable download URL', async () => {
  vi.stubGlobal('navigator', { canShare: () => true, share: vi.fn().mockResolvedValue({}) });
  onTestFinished(() => vi.unstubAllGlobals());
  expect(await shareAchievementImage(card, image)).toBe('shared');
  expect(navigator.share).toHaveBeenCalledWith(expect.objectContaining({ files: [expect.any(File)], text: expect.stringContaining(card.url) }));
});

test('nested sharing returns to the parent without sharing', async () => {
  const close = vi.fn();
  render(<AchievementShareModal nested card={card} t={translations.en} onClose={close} Modal={Modal} buttonStyle={() => ({})} />);
  await screen.findByAltText(translations.en.sharePreviewAlt);
  const back = screen.getByRole('button', { name: 'Back' });
  expect(back.closest('.sheet-heading')).toHaveAttribute('data-back', 'true');
  expect(screen.queryByRole('button', { name: 'Close' })).toBeNull();
  fireEvent.click(back);
  expect(close).toHaveBeenCalledOnce();
  expect(Share.share).not.toHaveBeenCalled();
});

test('earned medals open a private preview and return to the collection one level at a time', async () => {
  const { default: TrainingAchievements } = await import('./TrainingAchievements');
  const t = translations.en;
  const history = Array.from({ length: 100 }, (_, i) => ({
    cycle: 1, workoutNumber: i + 1, date: '2025-01-03', lift: 'Squat', topWeight: 70, notes: 'PRIVATE',
  }));
  render(<TrainingAchievements t={t} history={history} unit="kg" actual={{}} estimated={{}} />);
  const medal = n => screen.getByRole('button', { name: [t.viewMedal, t.trainingCount, n].join(' · ') });
  fireEvent.click(medal(100));
  expect(screen.getByText(t.medalTitle)).toBeVisible();
  expect(screen.queryByRole('link')).toBeNull();
  expect(await screen.findByAltText('100 · ' + t.trainingCount)).toBeVisible();
  expect(screen.getByText(t.medalTitle).closest('header')).toContainElement(screen.getByRole('button', { name: t.shareAction }));
  fireEvent.click(screen.getByRole('button', { name: t.close }));
  expect(screen.queryByRole('dialog')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: t.allMedals + ' · ' + t.trainingCount }));
  for (const dismiss of [
    () => fireEvent.click(screen.getByRole('button', { name: t.back })),
    () => fireEvent.keyDown(document, { key: 'Escape' }),
    () => fireEvent(window, new Event('kelani-data-back', { cancelable: true })),
  ]) {
    fireEvent.click(medal(1));
    expect(await screen.findByAltText('1 · ' + t.firstWorkoutMedal)).toBeVisible();
    expect(screen.getByText(t.medalTitle).closest('header')).toContainElement(screen.getByRole('button', { name: t.shareAction }));
    dismiss();
    expect(screen.getByText(t.medalShareHint)).toBeVisible();
  }
  fireEvent(window, new Event('kelani-data-back', { cancelable: true }));
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(Share.share).not.toHaveBeenCalled();
  expect(Filesystem.writeFile).not.toHaveBeenCalled();
  expect(JSON.stringify(renderAchievementCard.mock.calls)).not.toMatch(/PRIVATE|2025|Squat/);
});

test.each(['nl','en','ca'])('direct record shares preserve the original gain and stay on the same lift in %s', async language => {
  const { default: TrainingAchievements } = await import('./TrainingAchievements');
  const download = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  onTestFinished(() => download.mockRestore());
  const t = translations[language];
  const history = [70, 80, 77, 80].map((weight, i) => ({
    cycle: 1, workoutNumber: i + 1, lift: 'Bench', notes: 'PRIVATE',
    workoutSnapshot: { completed: true, type: 'training', lift: 'Bench', sets: [
      { reps: 3, weight, done: true }, { reps: 3, weight: 79, failed: true, done: true },
      { reps: 5, weight: 60, done: true },
    ] },
  })).reverse();
  render(<TrainingAchievements t={t} history={history} unit="kg" actual={{}} estimated={{}} />);
  const button = name => screen.getByRole('button', { name });
  fireEvent.click(button(t.bench + ' · ' + t.guideRepBests));
  const preview = async set => {
    fireEvent.click(button([t.shareAction, t.bench, set].join(' · ')));
    await waitFor(() => expect(button(t.bench)).toBeEnabled());
    expect(screen.queryByAltText(t.sharePreviewAlt)).toBeNull();
    return renderAchievementCard.mock.calls.at(-1)[0];
  };
  const result = await preview('3 × 80 kg');
  expect(result.title).toBe(t.repPersonalBest);
  expect(result.rows[0].gain).toBe('+10 kg');
  expect(result.rows[1].value).toBe('3 × 70 kg');
  expect(result.context).toEqual([]);
  expect(JSON.stringify(result)).not.toContain('PRIVATE');
  expect(download).toHaveBeenCalledOnce();
  expect(button(t.bench)).toHaveAttribute('aria-pressed', 'true');
  const first = await preview('5 × 60 kg');
  expect(first.rows).toHaveLength(1);
  expect(first.rows[0].gain).toBeUndefined();
  expect(download).toHaveBeenCalledTimes(2);
  expect(button(t.bench)).toHaveAttribute('aria-pressed', 'true');
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(Share.share).not.toHaveBeenCalled();
  expect(Filesystem.writeFile).not.toHaveBeenCalled();
});

test.each(['nl','en','ca'])('record totals and list sharing in %s', async language => {
  const { default: TrainingAchievements } = await import('./TrainingAchievements');
  const download = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  onTestFinished(() => download.mockRestore());
  const t = translations[language];
  const history = [['Squat', 100, 3], ['Deadlift', 150, 3], ['Bench', 75, 3], ['Bench', 65, 5], ['Squat', 90, 5], ['Deadlift', 130, 5]]
    .map(([lift, weight, reps], i) => ({ cycle: 1, workoutNumber: i + 1, lift, notes: 'PRIVATE',
      workoutSnapshot: { lift, completed: true, type: 'training', sets: [{ weight, reps, done: true, skipped: i === 5 }] } }));
  render(<TrainingAchievements t={t} history={history} unit="kg"
    actual={{ Squat: 120, Bench: 85, Deadlift: 170 }} estimated={{ Squat: 125, Bench: 91, Deadlift: 180 }} />);
  expect(screen.getByText('375 kg')).toBeVisible();
  expect(screen.getByText('396 kg')).toBeVisible();
  const click = name => fireEvent.click(screen.getByRole('button', { name }));
  click(t.total + ' · ' + t.guideRepBests);
  expect(screen.getByText('3 × 325 kg')).toBeVisible();
  expect(screen.queryByText('5 × 285 kg')).toBeNull();
  const share = async label => {
    click(label);
    await waitFor(() => expect(screen.getByRole('button', { name: label })).toBeEnabled());
    expect(screen.queryByAltText(t.sharePreviewAlt)).toBeNull();
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    return renderAchievementCard.mock.calls.at(-1)[0];
  };
  expect((await share(t.shareRepList + " · " + t.total)).rows).toEqual([{ label: '3', values: ['325'] }]);
  click(t.bench);
  expect((await share(t.shareRepList + " · " + t.bench)).rows.map(r => r.values)).toEqual([['75'], ['65']]);
  const all = await share(t.shareAllLifts);
  expect(download).toHaveBeenCalledTimes(3);
  expect(all.rows).toEqual([{ label: '3', values: ['100','75','150','325'] }, { label: '5', values: ['90','65','–','–'] }]);
  expect(JSON.stringify(all)).not.toContain('PRIVATE');
  expect(Share.share).not.toHaveBeenCalled();
});

test('Share Kelani sends only the app link on Android', async () => {
  Capacitor.isNativePlatform.mockReturnValue(true);
  Share.share.mockResolvedValue({});
  await shareAppLink();
  expect(Share.share.mock.calls).toEqual([[{ url: 'https://kelani.app/' }]]);
  expect(Filesystem.writeFile).not.toHaveBeenCalled();
  expect(renderAchievementCard).not.toHaveBeenCalled();
});

test('a browser without sharing copies only the app link', async () => {
  const writeText = vi.fn();
  vi.stubGlobal('navigator', { clipboard: { writeText } });
  try {
    expect(await shareAppLink()).toBe('copied');
    expect(writeText.mock.calls).toEqual([['https://kelani.app/']]);
  } finally {
    vi.unstubAllGlobals();
  }
});

test.each(['consistency', 'plan', 'recap', 'rest', 'workout', 'volume', 'cycle', 'meet', 'milestone', 'repRecord'])(
  '%s preview has only the header share icon and close control', async kind => {
  const t = translations.en;
  render(<AchievementShareModal card={{ ...card, kind, title: 'Preview' }} t={t} onClose={vi.fn()} Modal={Modal} />);
  await screen.findByRole('img');
  expect(screen.queryByRole('link')).toBeNull();
  expect(screen.getAllByRole('button')).toHaveLength(2);
  expect(screen.getByText(kind === 'consistency' ? t.streakTitle : 'Preview').closest('header')).toContainElement(screen.getByRole('button', { name: t.shareAction }));
});

test.each(['recap', 'repRecord', 'plan'])('Android cancellation keeps the %s preview open for retry', async kind => {
  const t = translations.en;
  Capacitor.isNativePlatform.mockReturnValue(true);
  Filesystem.writeFile.mockResolvedValue({ uri: 'file:///cache/card.png' });
  Share.share.mockRejectedValueOnce(new Error('Share canceled')).mockResolvedValueOnce({});
  const close = vi.fn();
  const nested = kind !== 'plan';
  render(<AchievementShareModal nested={nested} card={{ ...card, kind, title: 'Preview' }} t={t} onClose={close} Modal={Modal} />);
  await screen.findByRole('img');
  const share = screen.getByRole('button', { name: t.shareAction });
  fireEvent.click(share);
  expect(share).toBeDisabled();
  await waitFor(() => expect(share).toBeEnabled());
  expect(screen.queryByRole('alert')).toBeNull();
  expect(close).not.toHaveBeenCalled();
  fireEvent.click(share);
  await waitFor(() => expect(share).toBeEnabled());
  expect(Share.share).toHaveBeenCalledTimes(2);
  expect(Share.share.mock.calls[1]).toEqual(Share.share.mock.calls[0]);
  fireEvent.click(screen.getByRole('button', { name: nested ? t.back : t.close }));
  expect(close).toHaveBeenCalledOnce();
});

test.each(['en', 'nl', 'ca'])('Android shares only the selected record or list directly (%s)', async language => {
  const { default: TrainingAchievements } = await import('./TrainingAchievements');
  Capacitor.getPlatform.mockReturnValue('android');
  Capacitor.isNativePlatform.mockReturnValue(true);
  Filesystem.writeFile.mockResolvedValue({ uri: 'file:///cache/card.png' });
  Share.share.mockRejectedValueOnce(new Error('Share canceled')).mockResolvedValue({});
  const t = translations[language];
  const history = [['Squat',100], ['Deadlift',150], ['Bench',70], ['Bench',80]].map(([lift,weight],i) => ({
    cycle: 1, workoutNumber: i+1, lift, notes: 'PRIVATE',
    workoutSnapshot: { lift, completed: true, type: 'training', sets: [{weight,reps:3,done:true}] },
  }));
  render(<TrainingAchievements t={t} history={history} unit="kg" actual={{}} estimated={{}} />);
  const button = name => screen.getByRole('button', { name });
  const click = name => fireEvent.click(button(name));
  click(t.squat + ' · ' + t.guideRepBests);
  const first = button([t.shareAction, t.squat, '3 × 100 kg'].join(' · '));
  fireEvent.click(first);
  fireEvent.click(first);
  await waitFor(() => expect(first).toBeEnabled());
  expect(Share.share).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole('alert')).toBeNull();
  expect(screen.queryByAltText(t.sharePreviewAlt)).toBeNull();
  for (const lift of [t.squat, t.total]) {
    click(lift);
    const list = button(t.shareRepList + ' · ' + lift);
    fireEvent.click(list);
    await waitFor(() => expect(list).toBeEnabled());
    expect(renderAchievementCard.mock.calls.at(-1)[0].columns.map(c => c.label)).toEqual([lift]);
  }
  expect(Share.share).toHaveBeenCalledTimes(3);
  expect(JSON.stringify(Share.share.mock.calls)).not.toContain('PRIVATE');
  click(t.shareAllLifts);
  await waitFor(() => expect(button(t.bench)).toBeEnabled());
  expect(screen.queryByAltText(t.sharePreviewAlt)).toBeNull();
  click(t.bench);
  click([t.shareAction, t.bench, '3 × 80 kg'].join(' · '));
  await waitFor(() => expect(button(t.bench)).toBeEnabled());
  expect(screen.queryByAltText(t.sharePreviewAlt)).toBeNull();
  expect(Share.share).toHaveBeenCalledTimes(5);
  let resolve;
  Filesystem.writeFile.mockImplementationOnce(() => new Promise(done => { resolve = done; }));
  click(t.shareRepList + ' · ' + t.bench);
  await waitFor(() => expect(resolve).toBeDefined());
  click(t.close);
  resolve({ uri: 'file:///cache/card.png' });
  await Promise.resolve();
  expect(Share.share).toHaveBeenCalledTimes(5);
});

test.each(['android', 'web', 'download'])('shares the displayed PR without another preview on %s', async (platform) => {
  const { CurrentWorkout } = await import('./App');
  const t = translations.en;
  const native = platform === 'android';
  Capacitor.getPlatform.mockReturnValue(platform);
  Capacitor.isNativePlatform.mockReturnValue(native);
  Filesystem.writeFile.mockResolvedValue({ uri: 'file:///cache/card.png' });
  const send = native ? Share.share : vi.fn();
  const download = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  if (!native) vi.stubGlobal('navigator', { canShare: () => platform === 'web', share: send });
  if (platform !== 'download') send.mockRejectedValueOnce(new Error('Share canceled'));
  const drawImage = vi.fn();
  const context = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ drawImage });
  const png = vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue(image);
  vi.stubGlobal('Image', class { async decode() {} });
  onTestFinished(() => {
    download.mockRestore();
    context.mockRestore();
    png.mockRestore();
    vi.unstubAllGlobals();
  });
  const history = [{ cycle: 1, workoutNumber: 1, lift: 'Bench', workoutSnapshot: {
    completed: true, lifts: [{ lift: 'Bench', sets: [{ reps: 3, weight: 80, done: true }] }],
  } }];
  const view = done => <CurrentWorkout t={t} currentCycle={1} totalWorkouts={12}
    trainingModel="smart" workout={{ type: 'training', number: 2, lifts: [{ lift: 'Bench',
      warmups: [], sets: [{ reps: 3, weight: 85, done }, { reps: 5, weight: 70 }] }] }}
    onToggleMeetSet={vi.fn()} isReadOnly={false} history={history} />;
  const { rerender } = render(view(false));
  fireEvent(window, new Event('kelani-data-back', { cancelable: true }));
  fireEvent.click(screen.getByText('3').closest('button'));
  rerender(view(true));
  const result = screen.getByRole('dialog', { name: t.repRecordWon });
  const button = screen.getByRole('button', { name: t.shareAction });
  expect(button.nextElementSibling).toBe(within(result).getByRole('button', { name: t.close }));
  expect(button).toHaveTextContent(/^$/);
  fireEvent.click(button);
  await waitFor(() => expect(button).toBeEnabled());
  expect(renderAchievementCard).not.toHaveBeenCalled();
  const artwork = within(result).getByRole('img');
  const source = decodeURIComponent(drawImage.mock.calls[0][0].src.split(',')[1]);
  expect(new DOMParser().parseFromString(source, "image/svg+xml").documentElement.localName).toBe("svg");
  expect(source).toBe(new XMLSerializer().serializeToString(artwork));
  expect(artwork).toHaveTextContent('+5 kg');
  expect(artwork).toHaveTextContent('3 × 85 kg');
  expect(artwork).toHaveTextContent('80 kg');
  expect(platform === 'download' ? download : send).toHaveBeenCalledTimes(1);
  if (native) expect(Filesystem.writeFile).toHaveBeenCalledWith(expect.objectContaining({ data: 'YWJj' }));
  if (platform === 'web') expect(send.mock.calls[0][0].files[0].type).toBe('image/png');
  expect(result).toBeVisible();
  expect(button).toBeEnabled();
  expect(screen.queryByAltText(t.sharePreviewAlt)).toBeNull();
  expect(screen.queryByRole('alert')).toBeNull();
});

test.each(['en', 'nl', 'ca'])('Android previews current plans and shares future plans directly in %s', async language => {
  const { CurrentWorkout } = await import('./App');
  const t = translations[language];
  Capacitor.getPlatform.mockReturnValue('android');
  Capacitor.isNativePlatform.mockReturnValue(true);
  Filesystem.writeFile.mockResolvedValue({ uri: 'file:///cache/card.png' });
  Share.share.mockRejectedValueOnce(new Error('Share canceled')).mockRejectedValueOnce(new Error('Unavailable'));
  const preview = vi.fn();
  const workout = { type: 'training', number: 2, exerciseNotes: { Bench: 'PRIVATE' },
    lifts: [{ lift: 'Bench', warmups: [{ weight: 20, reps: 8 }], sets: [{ reps: 3, weight: 85 }] }],
    accessories: [{ nameKey: 'sidePlank', perSide: true, done: [false, false], bodyweight: true, durationSeconds: 30 }] };
  const view = future => <CurrentWorkout t={t} currentCycle={1} totalWorkouts={12} language={language}
    trainingModel="smart" workout={workout} isReadOnly={future} history={[]} scheduledDateKey="2027-01-03"
    weightUnit="kg" onShareWorkoutCard={preview} />;
  const { rerender } = render(view(false));
  const button = () => screen.getByRole('button', { name: t.shareWorkoutPlan });
  expect(button().textContent).toBe(t.shareAction);
  fireEvent.click(button());
  expect(preview).toHaveBeenCalledTimes(1);
  expect(Share.share).not.toHaveBeenCalled();
  rerender(view(true));
  expect(button().textContent).toBe(t.shareWorkoutPlan);
  fireEvent.click(button());
  fireEvent.click(button());
  await waitFor(() => expect(button()).toBeEnabled());
  expect(Share.share).toHaveBeenCalledTimes(1);
  expect(preview).toHaveBeenCalledTimes(1);
  const plan = renderAchievementCard.mock.calls[0][0];
  expect(plan).toEqual(preview.mock.calls[0][0]);
  expect(plan.subtitle).toContain('2027');
  expect(plan.rows).toHaveLength(2);
  expect(JSON.stringify(plan)).not.toMatch(/PRIVATE|20 kg/);
  expect(screen.queryByRole('alert')).toBeNull();
  fireEvent.click(button());
  expect(await screen.findByRole('alert')).toHaveTextContent(t.shareError);
});

test('strength sharing stays separate from clickable record cells on a fresh profile', async () => {
  const { default: TrainingAchievements } = await import('./TrainingAchievements');
  const t = translations.en;
  const share = vi.fn();
  const values = { Squat: 100, Bench: 75, Deadlift: 125 };
  render(<TrainingAchievements t={t} history={[]} unit="kg" actual={values} estimated={values} onShareStrength={share} />);
  fireEvent.click(screen.getByRole('button', { name: t.shareStrengthRecords }));
  expect(share).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole('dialog')).toBeNull();
  fireEvent.click(screen.getAllByText('300 kg')[1]);
  expect(screen.getByRole('button', { name: t.total, pressed: true })).toBeVisible();
  expect(share).toHaveBeenCalledTimes(1);
});

test.each(['en', 'nl', 'ca'])('a delayed Android reader gets the completed workout even after a plan is shared in %s', async language => {
  const { default: WorkoutRecap } = await import('./WorkoutRecap');
  const t = translations[language];
  const workout = { completed: true, number: 2, type: 'training',
    lifts: [{ lift: 'Bench', sets: [{ done: true, reps: 3, weight: 85 }] }] };
  const preview = vi.fn();
  render(<WorkoutRecap {...{ workout, t, language }} cycle={1} unit="kg" history={[]}
    onShare={preview} accent={() => '#fff'} renderSets={() => null} />);
  fireEvent.click(screen.getByRole('button', { name: t.shareWorkout }));
  const result = preview.mock.calls[0][0];
  expect(result).toMatchObject({ kind: 'recap', title: t.workoutCompleted });
  expect(result.rows[0].value).toContain('85 kg');
  const plan = buildAchievementCard({ kind: 'plan', t, plan: { groups: [], accessories: [], dateLabel: '2027' } });
  expect(plan.title).toBe(t.plannedWorkoutTitle);
  Capacitor.isNativePlatform.mockReturnValue(true);
  Capacitor.getPlatform.mockReturnValue('android');
  const files = new Map();
  const write = async ({ path, data }) => {
    const uri = 'file:///cache/' + path;
    files.set(uri, data);
    return { uri };
  };
  Filesystem.writeFile.mockImplementationOnce(write).mockImplementationOnce(write);
  Share.share.mockResolvedValue({});
  await shareAchievementImage(result, image);
  await shareAchievementImage(plan, 'data:image/png;base64,cGxhbg==');
  const [first, second] = Share.share.mock.calls.map(([payload]) => payload);
  expect(first.title).toBe(t.workoutCompleted);
  expect(files.get(first.files[0])).toBe('YWJj');
  expect(files.get(second.files[0])).toBe('cGxhbg==');
});

test('only expired generated share images are removed', async () => {
  Capacitor.isNativePlatform.mockReturnValue(true);
  Filesystem.writeFile.mockResolvedValueOnce({ uri: 'file:///cache/card.png' });
  const old = { type: 'file', name: 'a'.repeat(32) + '.png', mtime: Date.now() - 90000000 };
  Filesystem.readdir.mockResolvedValueOnce({ files: [
    old, { ...old, name: 'other.png' }, { ...old, name: 'b'.repeat(32) + '.png', mtime: Date.now() },
  ] });
  await shareAchievementImage(card, image);
  expect(Filesystem.deleteFile).toHaveBeenCalledTimes(1);
  expect(Filesystem.deleteFile).toHaveBeenCalledWith({ directory: 'CACHE', path: 'kelani-shares/' + old.name });
});

test.each(['milestone', 'cycle', 'meet'])('Android shares a %s once without a preview and handles cancellation', async kind => {
  Capacitor.getPlatform.mockReturnValue('android');
  Capacitor.isNativePlatform.mockReturnValue(true);
  Filesystem.writeFile.mockResolvedValue({ uri: 'file:///cache/result.png' });
  Share.share.mockRejectedValueOnce(new Error('Share canceled'));
  const resultCard = buildAchievementCard({ t: translations.en, kind,
    workout: { lifts: [] }, celebration: { achievements: [{ type: 'level', value: 'advanced' }] } });
  const { result } = renderHook(() => useResultShare('completed'));
  await act(async () => {
    await Promise.all([result.current.shareResult(resultCard), result.current.shareResult(resultCard)]);
  });
  expect(renderAchievementCard).toHaveBeenCalledWith(resultCard);
  expect(Share.share).toHaveBeenCalledTimes(1);
  expect(Share.share).toHaveBeenCalledWith(expect.objectContaining({
    title: resultCard.title, files: ['file:///cache/result.png'],
  }));
  expect(result.current.failed).toBe(false);
  expect(result.current.sharing).toBe(false);
});

test('leaving results aborts a pending render and clears a previous failure', async () => {
  Capacitor.getPlatform.mockReturnValue('android');
  Capacitor.isNativePlatform.mockReturnValue(true);
  const { result, rerender } = renderHook(screen => useResultShare(screen), { initialProps: 'completed' });
  renderAchievementCard.mockRejectedValueOnce(new Error('render failed'));
  await act(async () => { await result.current.shareResult(card); });
  expect(result.current.failed).toBe(true);
  rerender('dashboard');
  expect(result.current.failed).toBe(false);
  rerender('completed');
  let finish;
  renderAchievementCard.mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
  let pending;
  act(() => { pending = result.current.shareResult(card); });
  rerender('dashboard');
  await act(async () => { finish(image); await pending; });
  expect(Filesystem.writeFile).not.toHaveBeenCalled();
  expect(Share.share).not.toHaveBeenCalled();
});

test.each(['web', 'ios', 'download'])('%s shares results without a second modal', async platform => {
  Capacitor.getPlatform.mockReturnValue(platform);
  Capacitor.isNativePlatform.mockReturnValue(platform === 'ios');
  const send = vi.fn();
  const download = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  vi.stubGlobal('navigator', { canShare: () => platform === 'web', share: send });
  onTestFinished(() => { download.mockRestore(); vi.unstubAllGlobals(); });
  Filesystem.writeFile.mockResolvedValue({ uri: 'file:///cache/result.png' });
  const { result } = renderHook(() => useResultShare('completed'));
  await act(async () => { await result.current.shareResult(card); });
  expect(send).toHaveBeenCalledTimes(platform === 'web' ? 1 : 0);
  expect(Share.share).toHaveBeenCalledTimes(platform === 'ios' ? 1 : 0);
  expect(download).toHaveBeenCalledTimes(platform === 'download' ? 1 : 0);
});

test('cycle and meet downloads give distinct feedback in place without another dialog', async () => {
  const t = translations.nl;
  Capacitor.isNativePlatform.mockReturnValue(false);
  vi.stubGlobal('navigator', { canShare: () => false });
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  onTestFinished(() => { click.mockRestore(); vi.unstubAllGlobals(); });
  renderAchievementCard.mockResolvedValue(image);
  function Results() {
    const { shareResult, download, sharing } = useResultShare('completed');
    return <CycleCompletedScreen t={t} currentCycle={1} history={[]} theme={{}} weightUnit="kg"
      download={download} sharing={sharing} onShare={() => shareResult({ ...card, kind: 'cycle' })}
      onShareMeet={() => shareResult({ ...card, kind: 'meet' })} />;
  }
  render(<Results />);
  for (const [name, kind] of [[t.shareCycle, 'cycle'], [t.shareMeetResults, 'meet']]) {
    fireEvent.click(screen.getByRole('button', { name }));
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('kelani-' + kind + '.png'));
    expect(click.mock.contexts.at(-1).download).toBe('kelani-' + kind + '.png');
    expect(screen.queryByRole('dialog')).toBeNull();
  }
});
