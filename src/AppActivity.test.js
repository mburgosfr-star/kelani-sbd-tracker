import React from 'react';
import { act, render, screen } from '@testing-library/react';
import { vi } from 'vitest';
import { armActivityFallback, beginActivity } from './AppActivity';
import { translations } from './translations';

test('overlapping tasks share the header and disappear after the final task', async () => {
  const { AppHeader } = await import('./App');
  const t = translations.nl;
  vi.useFakeTimers();
  let first, second;
  try {
    const view = render(<AppHeader t={t} />);
    act(() => {
      first = beginActivity('calendarSyncing');
      second = beginActivity('savingWorkoutOptions');
      vi.advanceTimersByTime(0);
    });
    act(() => vi.advanceTimersByTime(400));
    const status = view.getByRole('status', { name: t.calendarSyncing });
    expect(status.closest('header')).toBe(view.getByTestId('app-header'));
    act(first);
    expect(view.getByRole('status', { name: t.savingWorkoutOptions })).toBeVisible();
    act(second);
    expect(view.queryByRole('status')).toBeNull();
  } finally { first?.(); second?.(); vi.useRealTimers(); }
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
    render(<AppHeader t={t} syncStatus="synced" onOpenSync={open} />);
    act(() => { end = beginActivity('profileSync'); });
    const button = screen.getByRole('button', { name: t.profileSyncHealthy });
    expect(button).not.toHaveAttribute('aria-busy');
    act(() => vi.advanceTimersByTime(400));
    expect(button).toHaveAttribute('aria-busy', 'true');
    expect(button).toHaveTextContent(t.profileSyncShort);
    expect(button).not.toHaveAttribute('data-success');
    expect(screen.getByRole('status')).toHaveTextContent(t.calendarSyncing);
    button.click();
    expect(open).toHaveBeenCalledOnce();
    act(end);
    expect(button).toHaveAttribute('data-success');
  } finally { end?.(); vi.useRealTimers(); }
});
