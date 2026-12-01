import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { GestureOptions } from '../index.js';
import { useGesture } from './index.js';

const options = (over: Partial<GestureOptions<string>> = {}): GestureOptions<string> => ({
  name: 'test',
  commit: () => {},
  ...over,
});

describe('useGesture', () => {
  it('keeps one gesture across renders and draws its state', () => {
    const { result, rerender } = renderHook((o: GestureOptions<string>) => useGesture(o), {
      initialProps: options({ describe: (t) => `${t} armed` }),
    });
    const [gesture] = result.current;
    act(() => {
      gesture.begin();
      gesture.offer('a');
    });
    expect(result.current[1]).toEqual({ active: true, armed: 'a', message: 'a armed' });
    rerender(options());
    expect(result.current[0]).toBe(gesture);
  });

  it('commits through the options of the latest render', () => {
    const first = vi.fn();
    const second = vi.fn();
    const { result, rerender } = renderHook((o: GestureOptions<string>) => useGesture(o), {
      initialProps: options({ commit: first }),
    });
    rerender(options({ commit: second }));
    act(() => {
      result.current[0].begin();
      result.current[0].offer('a');
      result.current[0].release();
    });
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledWith('a');
    expect(result.current[1].active).toBe(false);
  });

  it('wraps the commit in the undo transaction a later render supplies', () => {
    const transact = vi.fn((fn: () => void) => fn());
    const commit = vi.fn();
    const { result, rerender } = renderHook((o: GestureOptions<string>) => useGesture(o), {
      initialProps: options({ commit }),
    });
    rerender(options({ commit, undo: { transact, label: (t) => `close ${t}` } }));
    act(() => {
      result.current[0].begin();
      result.current[0].offer('a');
      result.current[0].release();
    });
    expect(transact).toHaveBeenCalledWith(expect.any(Function), 'close a');
    expect(commit).toHaveBeenCalledWith('a');
  });

  it('cancels a gesture in flight on unmount, disarming its target', () => {
    const onArm = vi.fn();
    const onEnd = vi.fn();
    const commit = vi.fn();
    const { result, unmount } = renderHook(() => useGesture(options({ commit, onArm, onEnd })));
    act(() => {
      result.current[0].begin();
      result.current[0].offer('a');
    });
    unmount();
    expect(onArm).toHaveBeenLastCalledWith(null);
    expect(onEnd).toHaveBeenCalledWith('cancel');
    expect(commit).not.toHaveBeenCalled();
  });
});
