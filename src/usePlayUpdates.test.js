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
  act(() => view.result.current.dismiss());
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
  view.rerender(true);
  expect(view.result.current.notice).toBe(false);
  expect(checkPlayUpdate).toHaveBeenCalledTimes(1);
});
