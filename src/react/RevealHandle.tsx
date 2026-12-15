import {
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
} from 'react';
import { shownChildren } from '../focus/strategy-visibility.js';
import { cancelOnEscape, watchRelease } from '../gesture-dom.js';
import {
  type Affordance,
  accessibleName,
  commitReveal,
  elementScale,
  type NodeId,
  type Rect,
  toLayoutDelta,
  trace,
  trackReveal,
} from '../index.js';
import type { Store } from '../store/index.js';
import { CLICK_RESET, hitArea } from './affordance-hit.js';
import { preventNativeDrag } from './dnd/nativeDrag.js';
import { useGesture } from './useGesture.js';

export interface RevealHandleProps {
  affordance: Affordance;
  store: Store;
  hitPad: number;
  clipHitArea?: ((hit: Rect) => Rect) | undefined;
  canCommit?: (() => boolean) | undefined;
  tabStop: boolean;
  label: string | undefined;
  onActiveChange: (active: boolean) => void;
}

function focusRevealed(store: Store, id: NodeId): boolean {
  const node = store.getNodeTruth(id);
  if (node?.lifecycle.state !== 'visible') return false;
  if (store.canFocus(id)) {
    store.focusNode(id);
    return true;
  }
  const shown = shownChildren(store, node);
  return store
    .getChildrenTruth(id)
    .some(
      (child) => (shown === undefined || shown.has(child.id)) && focusRevealed(store, child.id),
    );
}

/**
 * The handle over a hidden pane's slot. Dragged the way the pane opens it arms,
 * and releasing there shows the pane. Keyboard and assistive activation show
 * it outright, while a pointer must move far enough to arm it.
 * It sends the strategy nothing: there is no size to write until the pane is
 * back.
 */
export function RevealHandle({
  affordance,
  store,
  hitPad,
  clipHitArea,
  canCommit,
  tabStop,
  label,
  onActiveChange,
}: RevealHandleProps) {
  const reveal = affordance.reveal;
  const last = useRef<{ x: number; y: number } | null>(null);
  const press = useRef<{
    target: HTMLButtonElement;
    pointerId: number;
    store: Store;
    kind: string;
    pane: string;
    direction: 1 | -1;
    scale: ReturnType<typeof elementScale>;
  } | null>(null);
  const travel = useRef(0);
  const name = reveal ? accessibleName(store, reveal.id as NodeId) : '';
  const show = useCallback(() => {
    if (canCommit?.() ?? true) commitReveal(store, affordance);
  }, [store, affordance, canCommit]);
  const revealWithKeyboard = useCallback(() => {
    const id = reveal?.id as NodeId | undefined;
    if (id === undefined || store.getNodeTruth(id)?.lifecycle.state !== 'hidden') return;
    show();
    focusRevealed(store, id);
  }, [store, reveal, show]);
  const [gesture, { armed, message }] = useGesture<string>({
    name: `reveal ${affordance.id}`,
    permits: () => canCommit?.() ?? true,
    commit: show,
    describe: () => `${name} will show. Release to confirm, Escape to cancel.`,
    onEnd: () => {
      travel.current = 0;
      last.current = null;
    },
  });

  const endGesture = useCallback(
    (commit: boolean, reason = 'pointercancel') => {
      if (commit) gesture.release();
      else gesture.cancel(reason);
    },
    [gesture],
  );

  const step = useCallback(
    (clientX: number, clientY: number) => {
      const held = press.current;
      if (!last.current || !reveal || !held) return;
      const sx = clientX - last.current.x;
      const sy = clientY - last.current.y;
      last.current = { x: clientX, y: clientY };
      const { dx, dy } = toLayoutDelta(sx, sy, held.scale);
      const state = trackReveal({
        reveal,
        travel: travel.current,
        delta: affordance.kind === 'resize-y' ? dy : dx,
      });
      travel.current = state.travel;
      gesture.offer(state.armed ? reveal.id : null);
    },
    [reveal, affordance.kind, gesture],
  );
  const latestStep = useRef(step);
  useLayoutEffect(() => {
    latestStep.current = step;
  }, [step]);
  const unlisten = useRef<(() => void) | null>(null);
  // Whether the owner has been told this handle is dragging. Separate from
  // `last`, which the gesture's own unmount cancel clears first.
  const active = useRef(false);
  const setActive = useCallback(
    (on: boolean) => {
      active.current = on;
      onActiveChange(on);
    },
    [onActiveChange],
  );
  const finish = useCallback(
    (commit: boolean, reason?: string) => {
      const held = press.current;
      if (!held) return;
      press.current = null;
      unlisten.current?.();
      unlisten.current = null;
      try {
        held.target.releasePointerCapture(held.pointerId);
      } catch {
        // ignore
      }
      try {
        endGesture(commit, reason);
      } finally {
        setActive(false);
      }
    },
    [setActive, endGesture],
  );
  useLayoutEffect(() => {
    const held = press.current;
    if (
      held &&
      (held.store !== store ||
        held.kind !== affordance.kind ||
        held.pane !== reveal?.id ||
        held.direction !== reveal?.direction)
    ) {
      finish(false, 'reveal context changed');
    }
  }, [affordance.kind, reveal?.id, reveal?.direction, finish, store]);

  const latestActive = useRef(onActiveChange);
  latestActive.current = onActiveChange;
  useEffect(
    () => () => {
      unlisten.current?.();
      const held = press.current;
      press.current = null;
      if (held?.target.hasPointerCapture?.(held.pointerId))
        held.target.releasePointerCapture(held.pointerId);
      if (active.current) latestActive.current(false);
    },
    [],
  );

  const onPointerDown = useCallback(
    (e: ReactPointerEvent<HTMLButtonElement>) => {
      if (e.button > 0 || press.current || !reveal || !gesture.begin()) return;
      press.current = {
        target: e.currentTarget,
        pointerId: e.pointerId,
        store,
        kind: affordance.kind,
        pane: reveal.id,
        direction: reveal.direction,
        scale: elementScale(e.currentTarget),
      };
      last.current = { x: e.clientX, y: e.clientY };
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // jsdom or unsupported — ignore.
      }
      // WebKit gives a press in its overlay scrollbar's strip to the scrollbar: no capture or
      // pointermove follows and the pointerup can land elsewhere, so the release is read here.
      unlisten.current?.();
      const { pointerId, pointerType } = e;
      // Read off the window for the same reason, so a lost capture cannot
      // strand the drag. Losing capture is not itself a cancel: the WebKit
      // press above may lose it before the release it still has to commit.
      const targetWindow = e.currentTarget.ownerDocument.defaultView;
      const onMove = (move: PointerEvent) => {
        if (move.pointerId === pointerId) latestStep.current(move.clientX, move.clientY);
      };
      targetWindow?.addEventListener('pointermove', onMove, true);
      const stopEscape = cancelOnEscape(() => finish(false, 'escape'), targetWindow);
      const onBlur = () => finish(false, 'window blur');
      const onNextPress = (next: PointerEvent) => {
        if (next.pointerId === pointerId || (next.isPrimary && next.pointerType === pointerType)) {
          finish(false, 'new pointer press');
        }
      };
      targetWindow?.addEventListener('blur', onBlur);
      targetWindow?.addEventListener('pointerdown', onNextPress, true);
      const stopRelease = watchRelease(
        pointerId,
        {
          up: (up) => {
            latestStep.current(up.clientX, up.clientY);
            trace('dnd', `reveal release: ${affordance.id} travel ${travel.current}`);
            finish(true);
          },
          cancel: () => {
            trace('dnd', `reveal cancel: ${affordance.id}`);
            finish(false);
          },
        },
        { capture: true, targetWindow },
      );
      unlisten.current = () => {
        stopRelease();
        stopEscape();
        targetWindow?.removeEventListener('blur', onBlur);
        targetWindow?.removeEventListener('pointerdown', onNextPress, true);
        targetWindow?.removeEventListener('pointermove', onMove, true);
      };
      setActive(true);
    },
    [setActive, finish, affordance.id, affordance.kind, reveal, gesture, store],
  );
  const onKeyDown = useCallback(
    (e: ReactKeyboardEvent<HTMLButtonElement>) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      revealWithKeyboard();
    },
    [revealWithKeyboard],
  );

  const { outerStyle, innerStyle } = hitArea(affordance, hitPad, reveal?.direction, clipHitArea);

  return (
    <>
      <button
        type="button"
        className="windease-affordance-hit"
        style={{ ...CLICK_RESET, ...outerStyle }}
        data-affordance-hit={affordance.id}
        data-reveal-armed={armed !== null ? 'true' : undefined}
        onPointerDown={onPointerDown}
        draggable={false}
        onDragStart={preventNativeDrag}
        onClick={(event) => {
          if (event.detail === 0 && !press.current) revealWithKeyboard();
        }}
        onKeyDown={onKeyDown}
        tabIndex={tabStop ? 0 : -1}
        aria-label={label}
      >
        <span
          style={innerStyle}
          data-affordance={affordance.id}
          data-affordance-kind={affordance.kind}
        />
      </button>
      <div
        className="windease-live-region"
        aria-live="polite"
        aria-atomic="true"
        data-reveal-live=""
      >
        {message}
      </div>
    </>
  );
}
