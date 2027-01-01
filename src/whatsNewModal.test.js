import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { vi } from 'vitest';
import { WhatsNewModal } from './App';
import { translations } from './translations';
import { LATEST_WHATS_NEW_VERSION } from './whatsNew';

describe('WhatsNewModal', () => {
  test.each(['en', 'nl', 'ca'])('shows %s release highlights and exposes the automatic-display preference', language => {
    const t = translations[language];
    const onShowAfterUpdatesChange = vi.fn();
    const onClose = vi.fn();

    render(
      <WhatsNewModal
        t={t}
        version={LATEST_WHATS_NEW_VERSION}
        showAfterUpdates={true}
        onShowAfterUpdatesChange={onShowAfterUpdatesChange}
        onClose={onClose}
      />
    );

    expect(screen.getByText(t.whatsNewTitle)).toBeInTheDocument();
    expect(screen.getByText(`v${LATEST_WHATS_NEW_VERSION}`)).toBeInTheDocument();
    expect(screen.getAllByRole('listitem').map(item => item.textContent)).toEqual([
      t.whatsNewAutoReconnectItem,
      t.whatsNewPlayCheckItem,
      t.whatsNewStartingWeightsItem,
      t.whatsNewPlateLoadItem,
      t.whatsNewSoundControlsItem,
      t.whatsNewCorrectionWeightItem,
    ]);

    const checkbox = screen.getByLabelText(
      t.whatsNewShowAutomatically
    );
    expect(checkbox).toBeChecked();
    fireEvent.click(checkbox);
    expect(onShowAfterUpdatesChange).toHaveBeenCalledWith(false);

    fireEvent.click(screen.getByRole('button', { name: t.close }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

test('news opened from the app panel offers back instead of close', () => {
  const t = translations.nl;
  const onClose = vi.fn();
  render(<WhatsNewModal nested t={t} version={LATEST_WHATS_NEW_VERSION} onClose={onClose} />);
  expect(screen.queryByRole('button', { name: t.close })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: t.back }));
  expect(onClose).toHaveBeenCalledTimes(1);
});
