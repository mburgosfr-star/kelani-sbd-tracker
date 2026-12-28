import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { vi } from 'vitest';
import { PlayUpdateNotice, UpdateAvailableModal, UpdatesSettingsModal } from './App';
import { GITHUB_RELEASES_URL } from './appUpdates';
import { translations } from './translations';
import { GOOGLE_PLAY_URL } from './updateChannel';

describe('app update modals', () => {
  test.each(['en', 'nl', 'ca'])('Play updates bypass cached GitHub availability and direct downloads (%s)', language => {
    const t = translations[language];
    const onOpenLink = vi.fn();
    const onCheck = vi.fn();
    render(<UpdatesSettingsModal t={t} currentVersion="2.0.71" latestVersion="9.0.0"
      checkStatus="available" checkAutomatically={true} updateChannel="play"
      onCheckAutomaticallyChange={vi.fn()} onCheck={onCheck} onOpenWhatsNew={vi.fn()}
      onOpenLink={onOpenLink} onClose={vi.fn()} />);
    expect(screen.getByText(t.updateViaGooglePlay)).toBeInTheDocument();
    expect(screen.getByRole('checkbox')).toBeChecked();
    expect(screen.queryByText('9.0.0')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: t.updateDownloadGitHub })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /IzzyOnDroid/i })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: t.updateCheckNow }));
    expect(onCheck).toHaveBeenCalledTimes(1);
    expect(onOpenLink).not.toHaveBeenCalled();
  });

  test.each(['en', 'nl', 'ca'])('Play action and reminder use only the store (%s)', language => {
    const t = translations[language];
    const openStore = vi.fn();
    const dismiss = vi.fn();
    const view = render(<UpdatesSettingsModal t={t} currentVersion="2.0.71" checkStatus="playAvailable"
      checkAutomatically={false} updateChannel="play" onOpenLink={openStore} />);
    fireEvent.click(screen.getByRole('button', { name: t.playUpdateAction }));
    expect(openStore).toHaveBeenCalledWith(GOOGLE_PLAY_URL);
    view.unmount();
    openStore.mockClear();
    render(<PlayUpdateNotice t={t} dismiss={dismiss} openStore={openStore} />);
    fireEvent.click(screen.getByRole('button', { name: t.later }));
    expect(dismiss).toHaveBeenCalledTimes(1);
    expect(openStore).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: t.playUpdateAction }));
    expect(openStore).toHaveBeenCalledWith(GOOGLE_PLAY_URL);
  });

  test('pending and unknown sources never offer an APK fallback or claim an available version', () => {
    const t = translations.en;
    const props = { t, currentVersion: '2.0.71', latestVersion: '9.0.0', checkStatus: 'available',
      checkAutomatically: true, onCheckAutomaticallyChange: vi.fn(), onCheck: vi.fn(),
      onOpenWhatsNew: vi.fn(), onOpenLink: vi.fn(), onClose: vi.fn() };
    const { rerender } = render(<UpdatesSettingsModal {...props} updateChannel="pending" />);
    expect(screen.getByRole('button', { name: t.updateCheckNow })).toBeDisabled();
    expect(screen.queryByText(t.updateChannelChecking)).not.toBeInTheDocument();
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    rerender(<UpdatesSettingsModal {...props} updateChannel="unknown" />);
    expect(screen.getByText(t.updateChannelUnknown)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: t.updateDownloadGitHub })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: t.updateOpenGooglePlay })).toBeEnabled();
    rerender(<UpdateAvailableModal {...props} updateChannel="play" />);
    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
  });

  test('shows a newer version with trusted download choices and a positive preference', () => {
    const onCheckAutomaticallyChange = vi.fn();
    const onOpenLink = vi.fn();
    const onClose = vi.fn();

    render(
      <UpdateAvailableModal
        t={translations.en}
        currentVersion="2.0.41"
        latestVersion="2.0.42"
        checkAutomatically={true}
        onCheckAutomaticallyChange={onCheckAutomaticallyChange}
        onOpenLink={onOpenLink}
        onClose={onClose}
      />
    );

    expect(screen.getByRole('heading', { name: 'New Version Available' })).toBeInTheDocument();
    expect(screen.getByText('2.0.41')).toBeInTheDocument();
    expect(screen.getByText('2.0.42')).toBeInTheDocument();

    const checkbox = screen.getByLabelText('Automatically check for updates');
    expect(checkbox).toBeChecked();
    fireEvent.click(checkbox);
    expect(onCheckAutomaticallyChange).toHaveBeenCalledWith(false);

    fireEvent.click(screen.getByRole('button', { name: 'Download from GitHub' }));
    expect(onOpenLink).toHaveBeenCalledWith(GITHUB_RELEASES_URL);
    expect(screen.queryByRole('button', { name: /IzzyOnDroid/i })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Later' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test('keeps What’s New and opt-in update checking together in Settings', () => {
    const onCheck = vi.fn();
    const onOpenWhatsNew = vi.fn();

    render(
      <UpdatesSettingsModal
        t={translations.en}
        currentVersion="2.0.41"
        latestVersion={null}
        checkStatus="idle"
        checkAutomatically={false}
        onCheckAutomaticallyChange={() => {}}
        onCheck={onCheck}
        onOpenWhatsNew={onOpenWhatsNew}
        onOpenLink={() => {}}
        onClose={() => {}}
      />
    );

    expect(screen.getByText('Not checked yet')).toBeInTheDocument();
    expect(screen.getByLabelText('Automatically check for updates')).not.toBeChecked();
    fireEvent.click(screen.getByRole('button', { name: translations.en.whatsNewView }));
    expect(onOpenWhatsNew).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Check now' }));
    expect(onCheck).toHaveBeenCalledTimes(1);
  });
});

test.each(['en', 'nl', 'ca'])('iPhone ignores saved update settings and cached releases (%s)', language => {
  const t = translations[language];
  const close = vi.fn();
  render(<UpdatesSettingsModal t={t} currentVersion="2.7.0" latestVersion="9.0.0"
    checkStatus="available" checkAutomatically={true} updateChannel="ios"
    onCheckAutomaticallyChange={vi.fn()} onCheck={vi.fn()} onOpenWhatsNew={vi.fn()}
    onOpenLink={vi.fn()} onClose={close} />);
  expect(screen.getByText(t.updateViaApple)).toBeInTheDocument();
  expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
  expect(screen.queryByText(/9\.0\.0|Google Play|GitHub|Izzy/i)).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: t.updateCheckNow })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: t.close }));
  expect(close).toHaveBeenCalledOnce();
});

test('Play dashboard offers a single reminder and dismisses it with Android back', async () => {
  const { default: App } = await import('./App');
  const channel = await import('./updateChannel');
  const resolve = vi.spyOn(channel, 'resolveUpdateChannel').mockResolvedValue('play');
  const check = vi.spyOn(channel, 'checkPlayUpdate').mockResolvedValue(true);
  localStorage.clear();
  try {
    localStorage.setItem('language', 'en');
    localStorage.setItem('kelani-sbd-tracker-navigation-state', JSON.stringify({ screen: 'dashboard', selectedIndex: 0 }));
    const maxes = { Squat: 100, Bench: 75, Deadlift: 125 };
    localStorage.setItem('kel-powerlifting-user-data-v1', JSON.stringify({
      version: 1, trainingModel: 'smart', currentCycle: 1, showWhatsNewAfterUpdates: false,
      checkForUpdatesAutomatically: false, prs: maxes, oneRMs: maxes, history: [],
    }));
    render(<App />);
    expect(await screen.findByText(translations.en.playUpdateMessage, {}, { timeout: 6000 })).toBeVisible();
    fireEvent(window, new Event('kelani-data-back', { cancelable: true }));
    expect(screen.queryByText(translations.en.playUpdateMessage)).not.toBeInTheDocument();
    expect(check).toHaveBeenCalledTimes(1);
  } finally {
    resolve.mockRestore();
    check.mockRestore();
    localStorage.clear();
  }
}, 10000);

test.each(['close', 'Escape'])('Play reminder dismisses via %s without opening the store', action => {
  const openStore = vi.fn();
  function Reminder() {
    const [open, setOpen] = React.useState(true);
    return open ? <PlayUpdateNotice t={translations.en} dismiss={() => setOpen(false)} openStore={openStore} /> : null;
  }
  render(<Reminder />);
  if (action === 'Escape') fireEvent.keyDown(document, { key: 'Escape' });
  else fireEvent.click(screen.getByRole('button', { name: translations.en.close }));
  expect(screen.queryByText(translations.en.playUpdateMessage)).not.toBeInTheDocument();
  expect(openStore).not.toHaveBeenCalled();
});
