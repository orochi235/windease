import {
  useCallback,
  useInsertionEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { Gesture, type GestureOptions, type GestureState } from '../gesture.js';

const noSettlement = () => false;

/**
 * One {@link Gesture} for the life of the component, run by the options of the
 * latest committed render, and its state as React state. Unmounting mid-gesture cancels
 * it, so an armed target is disarmed rather than left marked.
 * If a child starts the gesture from an effect, call `begin()` in `useEffect`.
 * During an effect reconnect, the child's layout effect can run while the
 * owner's gesture is still disconnected.
 *
 * @group Hooks
 */
export function useGesture<T>(options: GestureOptions<T>): [Gesture<T>, GestureState<T>] {
  const latest = useRef(options);
  const mounted = useRef(false);
  useInsertionEffect(() => {
    latest.current = options;
    // A descendant can begin in its layout effect before this hook's own
    // layout effect runs, including when Suspense reveals a new commit.
    mounted.current = true;
  });
  const [gesture] = useState(
    () =>
      new Gesture<T>({
        get name() {
          return latest.current.name;
        },
        get interruptibleCommit() {
          return latest.current.interruptibleCommit ?? false;
        },
        refuse: () => {
          if (!mounted.current) return 'unmounted';
          const refusal = latest.current.refuse?.() ?? null;
          return mounted.current ? refusal : 'unmounted';
        },
        permits: (target) => latest.current.permits?.(target) ?? true,
        get commit() {
          return latest.current.commit;
        },
        get undo() {
          return latest.current.undo;
        },
        get settle() {
          return latest.current.settle ?? noSettlement;
        },
        describe: (target) => latest.current.describe?.(target) ?? '',
        same: (a, b) => (latest.current.same ?? Object.is)(a, b),
        get show() {
          return latest.current.show;
        },
        onArm: (target) => latest.current.onArm?.(target),
        onEnd: (how) => latest.current.onEnd?.(how),
      }),
  );
  const subscribe = useCallback((fn: () => void) => gesture.subscribe(fn), [gesture]);
  const read = useCallback(() => gesture.state(), [gesture]);
  const state = useSyncExternalStore(subscribe, read, read);
  // Suspense disconnects layout effects while preserving the subtree.
  useLayoutEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      gesture.cancel('unmount');
    };
  }, [gesture]);
  return [gesture, state];
}
