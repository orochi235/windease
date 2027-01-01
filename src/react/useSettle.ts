import {
  useCallback,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import type { NodeId } from '../node.js';
import type { Store } from '../store/index.js';
import { Context as StoreContext } from './Provider.js';
import { ResizeGestureContext } from './resize-gesture.js';

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';

function subscribeReducedMotion(cb: () => void): () => void {
  if (typeof matchMedia !== 'function') return () => {};
  const mql = matchMedia(REDUCED_MOTION);
  mql.addEventListener?.('change', cb);
  return () => mql.removeEventListener?.('change', cb);
}

function readReducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia(REDUCED_MOTION).matches;
}

/** Whether the user asked for reduced motion, re-rendering when that changes. */
function useReducedMotion(): boolean {
  return useSyncExternalStore(subscribeReducedMotion, readReducedMotion, () => false);
}

/**
 * Whether a viewport change or the end of a resize still needs to paint.
 * The release itself can update placement, so hold the resize suppression
 * until those final sizes are styled too.
 *
 * A resize moves every placement at once and keeps moving it while the
 * edge is dragged, so easing toward each new rect only makes the tiles trail the
 * edge. A rearrange landing in the same render as a resize goes unanimated too.
 *
 * Held for two frames, not one render: the browser compares styles only when it
 * next computes them, so a render that restores the transition before then has
 * the resize animate after all. A resize committed outside a frame's
 * ResizeObserver delivery is styled in the next frame, after its rAF callbacks.
 */
export interface FinalResize {
  readonly store: Store | null;
  readonly revision: number;
  readonly affected: readonly NodeId[];
}

export function recordFinalResize(
  current: FinalResize,
  store: Store | null,
  affected: readonly NodeId[],
): FinalResize {
  const pending =
    current.store === store ? current.affected.filter((id) => store?.getPending(id)) : [];
  return {
    store,
    revision: current.revision + 1,
    affected: [...new Set([...pending, ...affected])],
  };
}

export function useResizePaintPending(
  viewport: { w: number; h: number } | null,
  resize: FinalResize,
): boolean {
  const store = useContext(StoreContext);
  const { revision: finalResize, affected } = resize;
  const pending = () =>
    resize.store === store && affected.some((id) => store?.getPending(id) != null);
  const subscribe = useCallback(
    (refresh: () => void) => store?.subscribe(refresh) ?? (() => {}),
    [store],
  );
  const awaiting = useSyncExternalStore(subscribe, pending, () => false);
  const committed = useRef({ store, viewport, finalResize });
  const held = useRef(false);
  const waiting = useRef(false);
  const [, publish] = useState(0);
  const frame = useRef(0);
  const sameStore = committed.current.store === store;
  const prev = sameStore ? committed.current.viewport : null;
  const resized =
    prev !== null && viewport !== null && (prev.w !== viewport.w || prev.h !== viewport.h);
  const finalChanged = resize.store === store && committed.current.finalResize !== finalResize;
  const needsPaint = resized || finalChanged || (sameStore && waiting.current && !awaiting);
  useLayoutEffect(() => {
    committed.current = { store, viewport, finalResize };
    if (!sameStore) {
      if (frame.current !== 0) cancelAnimationFrame(frame.current);
      frame.current = 0;
      waiting.current = false;
      held.current = false;
    }
    if ((finalChanged || waiting.current) && awaiting) {
      waiting.current = true;
      held.current = true;
      if (frame.current !== 0) cancelAnimationFrame(frame.current);
      frame.current = 0;
      return;
    }
    waiting.current = false;
    if (!needsPaint || typeof requestAnimationFrame !== 'function') return;
    held.current = true;
    if (frame.current !== 0) cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      frame.current = requestAnimationFrame(() => {
        held.current = false;
        frame.current = 0;
        publish((revision) => revision + 1);
      });
    });
  });
  useLayoutEffect(
    () => () => {
      if (frame.current !== 0) cancelAnimationFrame(frame.current);
      frame.current = 0;
      held.current = false;
    },
    [],
  );
  return needsPaint || (sameStore && (waiting.current || held.current));
}

/** What {@link useSettle} decides for one container's render. */
export interface Settle {
  /** The settle duration to animate children with this render; 0 for none. */
  settleMs: number;
  /** A local or ancestor resize is running or waiting for its final paint. */
  resizing: boolean;
  /** The affordance this container's own layer is dragging, or null. */
  draggingAffordanceId: string | null;
  /** Hand to the affordance layer's `onActiveChange`. */
  setDraggingAffordanceId: (
    id: string | null,
    finalResize?: boolean,
    affected?: readonly NodeId[],
  ) => void;
}

/**
 * The settle-animation rule every container host follows: animate children by
 * `settleMs`, except while a resize gesture runs here or in an ancestor (the
 * pointer is the motion), while the user prefers reduced motion, or on a render
 * whose viewport changed or still needs to paint the final resize.
 */
export function useSettle(settleMs: number, viewport: { w: number; h: number } | null): Settle {
  const [draggingAffordanceId, setDragging] = useState<string | null>(null);
  const store = useContext(StoreContext);
  const [finalResize, setFinalResize] = useState<FinalResize>({ store, revision: 0, affected: [] });
  const setDraggingAffordanceId = useCallback(
    (id: string | null, wroteFinalResize?: boolean, affected: readonly NodeId[] = []) => {
      setDragging(id);
      if (wroteFinalResize)
        setFinalResize((current) => recordFinalResize(current, store, affected));
    },
    [store],
  );
  const ancestorResizing = useContext(ResizeGestureContext);
  const reducedMotion = useReducedMotion();
  const resizePaintPending = useResizePaintPending(viewport, finalResize);
  const resizing = draggingAffordanceId !== null || ancestorResizing || resizePaintPending;
  return {
    settleMs: resizing || reducedMotion ? 0 : settleMs,
    resizing,
    draggingAffordanceId,
    setDraggingAffordanceId,
  };
}
