import { act, renderHook } from '@testing-library/react';
import { vi } from 'vitest';
import { usePlayUpdates } from './usePlayUpdates';
import { checkPlayUpdate } from './updateChannel';

vi.mock('./updateChannel', () => ({ checkPlayUpdate: vi.fn() }));
beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers();
  checkPlayUpdate.mockReset().mockResolvedValue(true);
});
afterEach(() => vi.useRealTimers());

test('only checks on a safe Play dashboard and respects Later across remounts', async () => {
  const view = renderHook(([play, safe]) => usePlayUpdates(play, safe), { initialProps: [false, true] });
  view.rerender([true, false]);
  expect(checkPlayUpdate).not.toHaveBeenCalled();
  await act(async () => view.rerender([true, true]));
  expect(view.result.current.notice).toBe(true);
  act(() => view.result.current.later());
  view.unmount();
  const next = renderHook(() => usePlayUpdates(true, true));
  await act(async () => vi.advanceTimersByTimeAsync(86400000 - 1));
  expect(checkPlayUpdate).toHaveBeenCalledTimes(1);
  expect(next.result.current.notice).toBe(false);
  await act(async () => vi.advanceTimersByTimeAsync(1));
  expect(checkPlayUpdate).toHaveBeenCalledTimes(2);
});

test('opt-out persists and manual checks remain available without prompting', async () => {
  const view = renderHook(() => usePlayUpdates(true, false));
  expect(view.result.current.enabled).toBe(true);
  act(() => view.result.current.change(false));
  view.unmount();
  const next = renderHook(() => usePlayUpdates(true, true));
  expect(checkPlayUpdate).not.toHaveBeenCalled();
  await act(async () => next.result.current.check());
  expect(next.result.current.status).toBe('playAvailable');
  expect(next.result.current.notice).toBe(false);
});

test('an update arriving after leaving the dashboard never interrupts a workout', async () => {
  let finish;
  checkPlayUpdate.mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
  const view = renderHook(safe => usePlayUpdates(true, safe), { initialProps: true });
  view.rerender(false);
  await act(async () => finish(true));
  expect(view.result.current.notice).toBe(false);
  view.rerender(true);
  expect(view.result.current.notice).toBe(true);
  expect(checkPlayUpdate).toHaveBeenCalledTimes(1);
});

test('a fresh launch checks again even after a recent negative check or closing with X', async () => {
  localStorage.setItem('kelani-play-update-attempt', String(Date.now()));
  checkPlayUpdate.mockResolvedValueOnce(false);
  for (const available of [false, true, true]) {
    const view = renderHook(() => usePlayUpdates(true, true));
    await act(async () => {});
    expect(view.result.current.notice).toBe(available);
    act(() => view.result.current.dismiss());
    view.unmount();
  }
  expect(checkPlayUpdate).toHaveBeenCalledTimes(3);
});

test('manual checks during Later do not extend the 24 hours', async () => {
  const view = renderHook(() => usePlayUpdates(true, true));
  await act(async () => {});
  act(() => view.result.current.later());
  await act(async () => vi.advanceTimersByTimeAsync(3600000));
  await act(async () => view.result.current.check());
  expect(view.result.current.notice).toBe(false);
  await act(async () => vi.advanceTimersByTimeAsync(23 * 3600000));
  expect(view.result.current.notice).toBe(true);
  expect(checkPlayUpdate).toHaveBeenCalledTimes(3);
});

test.each(['online', 'timeout'])('failed automatic check retries on %s', async mode => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  checkPlayUpdate.mockRejectedValueOnce(new Error('offline'));
  const view = renderHook(() => usePlayUpdates(true, true));
  await act(async () => vi.advanceTimersByTimeAsync(299999));
  expect(view.result.current.status).toBe('error');
  await act(async () => {
    if (mode === 'online') window.dispatchEvent(new Event('online'));
    else await vi.advanceTimersByTimeAsync(1);
  });
  expect(checkPlayUpdate).toHaveBeenCalledTimes(2);
  expect(view.result.current.notice).toBe(true);
  warn.mockRestore();
});

test('another dialog delays the reminder without another Play request', async () => {
  const dialog = document.createElement('dialog');
  dialog.open = true;
  document.body.append(dialog);
  const view = renderHook(() => usePlayUpdates(true, true));
  await act(async () => {});
  expect(view.result.current.notice).toBe(false);
  await act(async () => dialog.remove());
  expect(view.result.current.notice).toBe(true);
  expect(checkPlayUpdate).toHaveBeenCalledTimes(1);
});

test('returning to a workout recap defers the update until the dashboard is clear', async () => {
  const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(false);
  const dialog = document.createElement('dialog');
  try {
    let finish;
    checkPlayUpdate.mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
    const view = renderHook(safe => usePlayUpdates(true, safe), { initialProps: true });
    hidden.mockReturnValue(true);
    await act(async () => finish(true));
    expect(view.result.current.notice).toBe(false);
    view.rerender(false);
    hidden.mockReturnValue(false);
    act(() => document.dispatchEvent(new Event('visibilitychange')));
    expect(view.result.current.notice).toBe(false);
    dialog.open = true;
    document.body.append(dialog);
    view.rerender(true);
    expect(view.result.current.notice).toBe(false);
    await act(async () => dialog.remove());
    expect(view.result.current.notice).toBe(true);
    expect(checkPlayUpdate).toHaveBeenCalledTimes(1);
  } finally {
    dialog.remove();
    hidden.mockRestore();
  }
});

test('resuming after a negative check refreshes only after an hour and on a clear dashboard', async () => {
  checkPlayUpdate.mockResolvedValueOnce(false);
  const view = renderHook(safe => usePlayUpdates(true, safe), { initialProps: true });
  await act(async () => {});
  const resume = () => document.dispatchEvent(new Event('visibilitychange'));
  await act(async () => vi.advanceTimersByTimeAsync(3599999));
  await act(async () => { resume(); });
  expect(checkPlayUpdate).toHaveBeenCalledTimes(1);
  view.rerender(false);
  await act(async () => vi.advanceTimersByTimeAsync(1));
  await act(async () => { resume(); });
  expect(checkPlayUpdate).toHaveBeenCalledTimes(1);
  await act(async () => view.rerender(true));
  expect(checkPlayUpdate).toHaveBeenCalledTimes(2);
  expect(view.result.current.notice).toBe(true);
  act(() => view.result.current.later());
  await act(async () => vi.advanceTimersByTimeAsync(3600000));
  await act(async () => { resume(); });
  expect(checkPlayUpdate).toHaveBeenCalledTimes(2);
});
