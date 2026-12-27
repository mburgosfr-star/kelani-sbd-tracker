import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { vi } from 'vitest';
import { Capacitor } from '@capacitor/core';
import { Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import AchievementShareModal, { shareAchievementImage } from './AchievementShareModal';
import { renderAchievementCard, buildAchievementCard } from './achievementShare';
import { translations } from './translations';
vi.mock('./achievementShare', async importOriginal => ({ ...await importOriginal(), renderAchievementCard: vi.fn() }));
vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: vi.fn(() => false) } }));
vi.mock('@capacitor/filesystem', () => ({ Filesystem: { writeFile: vi.fn() }, Directory: { Cache: 'CACHE' } }));
vi.mock('@capacitor/share', () => ({ Share: { share: vi.fn() } }));
const image = 'data:image/png;base64,YWJj';
const card = buildAchievementCard({ t: translations.en });
const Modal = ({ title, children }) => <section><h3>{title}</h3>{children}</section>;
beforeEach(() => { vi.clearAllMocks(); Capacitor.isNativePlatform.mockReturnValue(false); renderAchievementCard.mockResolvedValue(image); });

test('opening a preview never sends anything; the shown image is the shared image', async () => {
  Capacitor.isNativePlatform.mockReturnValue(true);
  Filesystem.writeFile.mockResolvedValue({ uri: 'file:///cache/card.png' });
  Share.share.mockResolvedValue({});
  const close = vi.fn();
  render(<AchievementShareModal card={card} t={translations.en} onClose={close} Modal={Modal} buttonStyle={() => ({})} />);
  expect(Share.share).not.toHaveBeenCalled();
  expect(await screen.findByAltText(translations.en.sharePreviewAlt)).toHaveAttribute('src', image);
  expect(screen.getByRole('link', { name: translations.en.shareDownload })).toHaveAttribute('href', card.url);
  expect(screen.queryByText(translations.en.sharePrivacyHint)).not.toBeInTheDocument();
  expect(screen.getByRole('link').parentElement).toContainElement(screen.getByRole('button', { name: 'Share' }));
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
  Object.defineProperty(navigator, 'canShare', { configurable: true, value: vi.fn(() => true) });
  Object.defineProperty(navigator, 'share', { configurable: true, value: vi.fn().mockResolvedValue({}) });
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
  const medal = n => screen.getByRole('button', { name: [t.shareMedal, t.trainingCount, n].join(' · ') });
  fireEvent.click(medal(100));
  expect(await screen.findByAltText('100 · ' + t.trainingCount)).toBeVisible();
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
    dismiss();
    expect(screen.getByText(t.medalShareHint)).toBeVisible();
  }
  fireEvent(window, new Event('kelani-data-back', { cancelable: true }));
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(Share.share).not.toHaveBeenCalled();
  expect(Filesystem.writeFile).not.toHaveBeenCalled();
  expect(JSON.stringify(renderAchievementCard.mock.calls)).not.toMatch(/PRIVATE|2025|Squat/);
});

test.each(['nl','en','ca'])('historical rep previews preserve the original gain and return to the same lift in %s', async language => {
  const { default: TrainingAchievements } = await import('./TrainingAchievements');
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
    expect(await screen.findByAltText(t.sharePreviewAlt)).toBeVisible();
    return renderAchievementCard.mock.calls.at(-1)[0];
  };
  const result = await preview('3 × 80 kg');
  expect(result.title).toBe(t.repPersonalBest);
  expect(result.rows[0].gain).toBe('+10 kg');
  expect(result.rows[1].value).toBe('3 × 70 kg');
  expect(result.context).toEqual([]);
  expect(JSON.stringify(result)).not.toContain('PRIVATE');
  fireEvent.click(button(t.back));
  expect(button(t.bench)).toHaveAttribute('aria-pressed', 'true');
  const first = await preview('5 × 60 kg');
  expect(first.rows).toHaveLength(1);
  expect(first.rows[0].gain).toBeUndefined();
  fireEvent(window, new Event('kelani-data-back', { cancelable: true }));
  expect(button(t.bench)).toHaveAttribute('aria-pressed', 'true');
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(Share.share).not.toHaveBeenCalled();
  expect(Filesystem.writeFile).not.toHaveBeenCalled();
});

test.each(['nl','en','ca'])('record totals and list sharing in %s', async language => {
  const { default: TrainingAchievements } = await import('./TrainingAchievements');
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
    await screen.findByAltText(t.sharePreviewAlt);
    const result = renderAchievementCard.mock.calls.at(-1)[0];
    click(t.back);
    return result;
  };
  expect((await share(t.shareRepList)).rows).toEqual([{ label: '3', values: ['325'] }]);
  click(t.bench);
  expect((await share(t.shareRepList)).rows.map(r => r.values)).toEqual([['75'], ['65']]);
  const all = await share(t.shareAllLifts);
  expect(all.rows).toEqual([{ label: '3', values: ['100','75','150','325'] }, { label: '5', values: ['90','65','–','–'] }]);
  expect(JSON.stringify(all)).not.toContain('PRIVATE');
  expect(Share.share).not.toHaveBeenCalled();
});
