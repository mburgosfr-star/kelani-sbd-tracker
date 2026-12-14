import React from 'react';
import { act, render, screen } from '@testing-library/react';
import { vi } from 'vitest';
import { AppActivity, armActivityFallback, beginActivity } from './AppActivity';
import { translations } from './translations';

test('overlapping tasks keep a status until the final task finishes', () => {
  render(<AppActivity t={translations.nl} />);
  let first, second;
  act(() => {
    first = beginActivity('calendarSyncing');
    second = beginActivity('savingWorkoutOptions');
  });
  expect(screen.getByRole('status')).toHaveTextContent(translations.nl.calendarSyncing);
  act(first);
  expect(screen.getByRole('status')).toHaveTextContent(translations.nl.savingWorkoutOptions);
  act(second);
  expect(screen.queryByRole('status')).toBeNull();
});

test('the fallback is armed before blocking and stops on unmount', () => {
  vi.useFakeTimers();
  try {
    const animation = { cancel: vi.fn(), play: vi.fn(), currentTime: 0 };
    const animate = vi.fn(() => animation);
    const stop = armActivityFallback({ animate });
    expect(animate).toHaveBeenCalledOnce();
    animation.currentTime = 500;
    vi.advanceTimersByTime(300);
    expect(animation.currentTime).toBe(0);
    stop();
    expect(animation.cancel).toHaveBeenCalled();
    animation.currentTime = 500;
    vi.advanceTimersByTime(900);
    expect(animation.currentTime).toBe(500);
  } finally { vi.useRealTimers(); }
});

test('slow profile sync stays inside the clickable header button and clears on completion', async () => {
  const { AppHeader } = await import('./App');
  const open = vi.fn();
  const t = translations.nl;
  vi.useFakeTimers();
  let end;
  try {
    render(<><AppHeader t={t} syncStatus="synced" onOpenSync={open} /><AppActivity t={t} /></>);
    act(() => { end = beginActivity('profileSync'); });
    const button = screen.getByRole('button', { name: t.profileSyncHealthy });
    expect(button).not.toHaveAttribute('aria-busy');
    act(() => vi.advanceTimersByTime(400));
    expect(button).toHaveAttribute('aria-busy', 'true');
    expect(button).toHaveTextContent(t.profileSyncShort);
    expect(button).not.toHaveAttribute('data-success');
    expect(screen.queryByRole('status')).toBeNull();
    button.click();
    expect(open).toHaveBeenCalledOnce();
    act(end);
    expect(button).toHaveAttribute('data-success');
  } finally { end?.(); vi.useRealTimers(); }
});
