import { act, render, renderHook } from '@testing-library/react';
import { Suspense, startTransition, useLayoutEffect } from 'react';
import { flushSync } from 'react-dom';
import { describe, expect, it, vi } from 'vitest';
import type { GestureOptions } from '../index.js';
import { captureTrace } from '../test-utils/capture-trace.js';
import { useGesture } from './index.js';

const options = (over: Partial<GestureOptions<string>> = {}): GestureOptions<string> => ({
  name: 'test',
  commit: () => {},
  ...over,
});

describe('useGesture', () => {
  it('carries out a target it cannot print', () => {
    captureTrace('dnd');
    const commit = vi.fn();
    const target = Object.create(null) as object;
    const { result } = renderHook(() => useGesture<object>({ name: 'preset', commit }));
    act(() => {
      result.current[0].begin();
      result.current[0].offer(target);
      result.current[0].release();
    });
    expect(commit).toHaveBeenCalledOnce();
  });

  it('rejects an async undo wrapper and cancels the deferred commit', async () => {
    const commit = vi.fn();
    const { result } = renderHook(() =>
      useGesture(
        options({
          commit,
          undo: {
            label: () => 'move pane',
            // @ts-expect-error Async adapters are forbidden and still guarded for JavaScript.
            transact: async (apply) => {
              await Promise.resolve();
              apply();
              throw new Error('Async undo rejected');
            },
          },
        }),
      ),
    );
    const [gesture] = result.current;
    await act(async () => {
      gesture.begin();
      gesture.offer('a');
      expect(() => gesture.release()).toThrow(/synchronous callback/);
    });
    expect(gesture.state().active).toBe(false);
    expect(commit).not.toHaveBeenCalled();
  });
  it('refuses an operation when its refusal callback unmounts the owner', () => {
    const commit = vi.fn();
    const { result, unmount } = renderHook(() =>
      useGesture(
        options({
          commit,
          refuse: () => {
            flushSync(unmount);
            return null;
          },
        }),
      ),
    );
    const [gesture] = result.current;
    expect(gesture.begin()).toBe(false);
    gesture.offer('gone');
    gesture.release();
    expect(commit).not.toHaveBeenCalled();
  });

  it('allows a descendant to begin again in its layout effect after a Suspense reveal', () => {
    const began: boolean[] = [];
    const pending = new Promise<void>(() => {});
    type TestGesture = ReturnType<typeof useGesture<string>>[0];
    let saved!: TestGesture;
    function Child({ gesture, suspend }: { gesture: TestGesture; suspend: boolean }) {
      useLayoutEffect(() => {
        saved = gesture;
        began.push(gesture.begin());
      }, [gesture]);
      if (suspend) throw pending;
      return <span>ready</span>;
    }
    function Host({ suspend }: { suspend: boolean }) {
      const [gesture] = useGesture(options());
      return <Child gesture={gesture} suspend={suspend} />;
    }
    function Tree({ suspend }: { suspend: boolean }) {
      return (
        <Suspense fallback="loading">
          <Host suspend={suspend} />
        </Suspense>
      );
    }
    const { rerender, getByText } = render(<Tree suspend={false} />);
    rerender(<Tree suspend />);
    expect(getByText('loading')).not.toBeNull();
    expect(saved.begin()).toBe(false);
    rerender(<Tree suspend={false} />);
    expect(began).toEqual([true, true]);
  });

  it('lets an interruptible commit cancel the release through committed options', () => {
    const onEnd = vi.fn();
    const { result, rerender } = renderHook(
      (current: GestureOptions<string>) => useGesture(current),
      {
        initialProps: options({ onEnd }),
      },
    );
    const [gesture] = result.current;
    rerender(
      options({ onEnd, interruptibleCommit: true, commit: () => gesture.cancel('refused') }),
    );
    act(() => {
      gesture.begin();
      gesture.offer('pane');
      expect(gesture.release()).toBe(false);
    });
    expect(onEnd).toHaveBeenCalledWith('cancel');
  });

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
    expect(second).toHaveBeenCalledWith('a', expect.any(Function));
    expect(result.current[1].active).toBe(false);
  });

  it('uses the new callbacks when a descendant releases in its layout effect', () => {
    const first = vi.fn();
    const second = vi.fn();
    type TestGesture = ReturnType<typeof useGesture<string>>[0];
    let captured: TestGesture | undefined;
    function Child({ gesture, release }: { gesture: TestGesture; release: boolean }) {
      useLayoutEffect(() => {
        captured = gesture;
        if (release) gesture.release();
      }, [gesture, release]);
      return null;
    }
    function Host({ release }: { release: boolean }) {
      const [gesture] = useGesture(options({ commit: release ? second : first }));
      return <Child gesture={gesture} release={release} />;
    }
    const { rerender } = render(<Host release={false} />);
    act(() => {
      captured?.begin();
      captured?.offer('a');
    });

    rerender(<Host release />);
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledWith('a', expect.any(Function));
  });

  it('cancels an unmounted gesture before its parent layout effect releases it', () => {
    const commit = vi.fn();
    let held: ReturnType<typeof useGesture<string>>[0] | undefined;
    function Seam() {
      const [gesture] = useGesture(options({ commit }));
      useLayoutEffect(() => {
        held = gesture;
      }, [gesture]);
      return null;
    }
    function Host({ show }: { show: boolean }) {
      useLayoutEffect(() => {
        if (!show) held?.release();
      }, [show]);
      return show ? <Seam /> : null;
    }
    const { rerender } = render(<Host show />);
    act(() => {
      held?.begin();
      held?.offer('a');
    });
    rerender(<Host show={false} />);
    expect(commit).not.toHaveBeenCalled();
  });

  it('uses committed options while a transition suspends', () => {
    const committed = vi.fn();
    const pending = vi.fn();
    const suspended = vi.fn();
    const never = new Promise<never>(() => {});
    const ready = vi.fn<(gesture: ReturnType<typeof useGesture<string>>[0]) => void>();
    function Probe({ suspend }: { suspend?: boolean }) {
      const [gesture] = useGesture(options({ commit: suspend ? pending : committed }));
      useLayoutEffect(() => ready(gesture), [gesture]);
      if (suspend) {
        suspended();
        throw never;
      }
      return null;
    }
    const { rerender } = render(
      <Suspense fallback={null}>
        <Probe />
      </Suspense>,
    );
    const gesture = ready.mock.calls[0]![0];
    act(() => {
      gesture.begin();
      gesture.offer('a');
    });
    act(() => {
      startTransition(() => {
        rerender(
          <Suspense fallback={null}>
            <Probe suspend />
          </Suspense>,
        );
      });
    });
    expect(suspended).toHaveBeenCalled();
    act(() => gesture.release());
    expect(committed).toHaveBeenCalledWith('a', expect.any(Function));
    expect(pending).not.toHaveBeenCalled();
  });

  it('wraps the commit in the undo transaction a later render supplies', () => {
    const transact = vi.fn((fn: () => void): undefined => {
      fn();
    });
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
    expect(commit).toHaveBeenCalledWith('a', expect.any(Function));
  });

  it('uses the undo transaction that selected the release label across a synchronous render', () => {
    const commit = vi.fn();
    const settle = vi.fn(() => false);
    const next = {
      commit: vi.fn(),
      settle: vi.fn(() => false),
      undo: { transact: vi.fn(), label: () => undefined },
    };
    const transact = vi.fn((apply: () => void): undefined => {
      expect(commit).not.toHaveBeenCalled();
      apply();
      expect(commit).toHaveBeenCalledWith('a', expect.any(Function));
    });
    const initial = options({
      commit,
      settle,
      undo: {
        transact,
        label: () => {
          flushSync(() => rerender(options(next)));
          return 'close pane';
        },
      },
    });
    const { result, rerender } = renderHook((settings) => useGesture(settings), {
      initialProps: initial,
    });
    act(() => {
      const [gesture] = result.current;
      gesture.begin();
      gesture.offer('a');
      expect(gesture.release()).toBe(true);
    });
    expect(transact).toHaveBeenCalledExactlyOnceWith(expect.any(Function), 'close pane');
    expect(settle).toHaveBeenCalledOnce();
    expect(next.commit).not.toHaveBeenCalled();
    expect(next.settle).not.toHaveBeenCalled();
    expect(next.undo.transact).not.toHaveBeenCalled();
  });

  it('refuses a reentrant begin during teardown and through the retained handle', () => {
    const outcomes: boolean[] = [];
    const commit = vi.fn();
    const onEnd = vi.fn(() => {
      outcomes.push(gesture.begin());
    });
    const { result, unmount } = renderHook(() => useGesture(options({ commit, onEnd })));
    const [gesture] = result.current;
    act(() => {
      gesture.begin();
      gesture.offer('editor');
    });

    unmount();

    expect(outcomes).toEqual([false]);
    expect(gesture.state()).toMatchObject({ active: false, armed: null });
    expect(gesture.begin()).toBe(false);
    expect(gesture.offer('replacement')).toBe(false);
    expect(gesture.release()).toBe(false);
    expect(commit).not.toHaveBeenCalled();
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
