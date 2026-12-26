import { renderHook } from '@testing-library/react';
import { vi } from 'vitest';
import { usePlayReview } from './usePlayReview';

const native = vi.hoisted(() => ({ platform: 'android', request: vi.fn() }));
vi.mock('@capacitor/core', () => ({ Capacitor: { getPlatform: () => native.platform } }));
vi.mock('./updateChannel', () => ({ requestPlayReview: native.request }));

const session = (number, type = 'training') => ({
  cycle: 1, workoutNumber: number, workoutSnapshot: { completed: true, type, number },
});
const history = [session(1), session(1), session(2, 'rest'), session(3), session(4),
  session(5, 'meet'), session(6), { ...session(7), manualMax: true }, { ...session(8), seedMax: true }];
beforeEach(() => {
  native.platform = 'android';
  native.request.mockReset().mockResolvedValue(undefined);
});

test('counts distinct training days across cycles and waits for summary dismissal', () => {
  const { result, rerender } = renderHook(screen => usePlayReview(screen, 'play'), { initialProps: 'current' });
  result.current(history, 2, session(1).workoutSnapshot);
  rerender('completed');
  expect(native.request).not.toHaveBeenCalled();
  rerender('all');
  expect(native.request).toHaveBeenCalledTimes(1);
  rerender('completed');
  rerender('all');
  expect(native.request).toHaveBeenCalledTimes(1);
});

test.each([
  ['android', 'direct', history, session(9)],
  ['android', 'unknown', history, session(9)],
  ['web', 'play', history, session(9)],
  ['android', 'play', history, session(6)],
  ['android', 'play', history, session(9, 'rest')],
  ['android', 'play', history.slice(0, 6), session(9)],
  ['android', 'play', [...history, session(8)], session(8)],
])('skips ineligible summary %s %s %#', (platform, channel, entries, next) => {
  native.platform = platform;
  const { result, rerender } = renderHook(screen => usePlayReview(screen, channel), { initialProps: 'current' });
  result.current(entries, 1, next.workoutSnapshot);
  rerender('completed');
  rerender('all');
  expect(native.request).not.toHaveBeenCalled();
});

test('existing users retry only on a later completion after a technical failure', async () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  native.request.mockRejectedValueOnce(new Error('offline'));
  const { result, rerender } = renderHook(screen => usePlayReview(screen, 'play'), { initialProps: 'current' });
  const entries = [...history, session(8)];
  try {
    for (const number of [9, 10, 11]) {
      rerender('current');
      result.current(entries, 1, session(number).workoutSnapshot);
      rerender('completed');
      rerender('all');
      await Promise.resolve();
      entries.push(session(number));
      expect(native.request).toHaveBeenCalledTimes(number === 9 ? 1 : 2);
    }
    expect(warn).toHaveBeenCalledTimes(1);
  } finally {
    warn.mockRestore();
  }
});
