import {
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useLayoutEffect,
  useRef,
} from 'react';
import { elementFrame } from '../element-frame.js';
import { type PointerSession, startPointerSession } from '../gesture-dom.js';
import {
  type Affordance,
  accessibleName,
  commitReveal,
  type NodeId,
  type Rect,
  trace,
  trackReveal,
} from '../index.js';
import { type ScreenPoint, screenDelta, screenPoint } from '../space.js';
import { type Store, whenTransactionSettles } from '../store/index.js';
import { CLICK_RESET, hitArea } from './affordance-hit.js';
import { preventNativeDrag } from './dnd/nativeDrag.js';
import { type PressBinding, sameBinding } from './press-binding.js';
import { revealAndFocus } from './reveal-focus.js';
import { useGesture } from './useGesture.js';

export interface RevealHandleProps {
  affordance: Affordance;
  binding: PressBinding;
  store: Store;
  parentId?: NodeId | undefined;
  hitPad: number;
  clipHitArea?: ((hit: Rect) => Rect) | undefined;
  /** Whether the live layout still offers this reveal, for the pane this was rendered for. */
  canCommit?: ((travel?: number) => boolean) | undefined;
  tabStop: boolean;
  label: string | undefined;
  onActiveChange: (active: boolean) => void;
  /** Cancels a pending focus handoff when the handle's owner leaves this store. */
  holdHandoff?: ((cancel: () => void) => () => void) | undefined;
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
  binding,
  store,
  parentId,
  hitPad,
  clipHitArea,
  canCommit,
  tabStop,
  label,
  onActiveChange,
  holdHandoff,
}: RevealHandleProps) {
  const reveal = affordance.reveal;
  const last = useRef<ScreenPoint | null>(null);
  const press = useRef<{
    session: PointerSession;
    /** Lets the browser drag and select text again. */
    binding: PressBinding;
    target: HTMLButtonElement;
  } | null>(null);
  const travel = useRef(0);
  const name = reveal ? accessibleName(store.published, reveal.id as NodeId) : '';
  const show = useCallback(
    (distance?: number) => {
      if (canCommit?.(distance) ?? true) commitReveal(store, affordance, parentId);
    },
    [store, affordance, parentId, canCommit],
  );
  const revealWithKeyboard = useCallback(
    (button: HTMLButtonElement) => {
      const id = reveal?.id as NodeId | undefined;
      if (id === undefined || store.truth.getNode(id)?.lifecycle.state !== 'hidden') return;
      revealAndFocus(store, id, button, () => show(), holdHandoff);
    },
    [store, reveal, show, holdHandoff],
  );
  const [gesture, { armed, message }] = useGesture<PressBinding>({
    name: `reveal ${affordance.id}`,
    permits: (held) => sameBinding(held, binding) && (canCommit?.(travel.current) ?? true),
    commit: (held) => {
      if (sameBinding(held, binding)) show(travel.current);
    },
    settle: (done) => whenTransactionSettles(store, done),
    show: () => reveal?.id ?? affordance.id,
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
    (at: ScreenPoint, releasing = false) => {
      const held = press.current;
      if (!last.current || !reveal || !held) return;
      // Measured per sample: the view can be rescaled while the handle is held.
      const { dx, dy } = elementFrame(held.target).toLayoutDelta(screenDelta(last.current, at));
      last.current = at;
      const state = trackReveal({
        reveal,
        travel: travel.current,
        delta: affordance.kind === 'resize-y' ? dy : dx,
      });
      travel.current = state.travel;
      const armed = releasing ? (canCommit?.(state.travel) ?? state.armed) : state.armed;
      gesture.offer(armed ? held.binding : null);
    },
    [reveal, affordance.kind, gesture, canCommit],
  );
  const latestStep = useRef(step);
  useLayoutEffect(() => {
    latestStep.current = step;
  }, [step]);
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
      held.session.end();
      try {
        endGesture(commit, reason);
      } finally {
        setActive(false);
      }
    },
    [setActive, endGesture],
  );
  const latestFinish = useRef(finish);
  useLayoutEffect(() => {
    latestFinish.current = finish;
  }, [finish]);
  useLayoutEffect(() => {
    const held = press.current;
    if (held && !sameBinding(held.binding, binding)) finish(false, 'reveal context changed');
  }, [binding, finish]);

  const latestActive = useRef(onActiveChange);
  useLayoutEffect(() => {
    latestActive.current = onActiveChange;
  }, [onActiveChange]);
  useLayoutEffect(
    () => () => {
      press.current?.session.end();
      press.current = null;
      if (active.current) {
        active.current = false;
        latestActive.current(false);
      }
    },
    [],
  );

  const onPointerDown = useCallback(
    (e: ReactPointerEvent<HTMLButtonElement>) => {
      if (e.button > 0 || press.current || !reveal) return;
      if (store.truth.getNode(reveal.id as NodeId)?.lifecycle.state !== 'hidden') return;
      if (!gesture.begin()) return;
      // WebKit gives a press in its overlay scrollbar's strip to the scrollbar: no capture or
      // pointermove follows and the pointerup can land elsewhere. So losing capture is not a
      // cancel here, since that press may lose it before the release it still has to commit.
      const session = startPointerSession(e, {
        targetWindow: e.currentTarget.ownerDocument.defaultView,
        onLostCapture: 'continue',
        move: (move) => latestStep.current(screenPoint(move)),
        release: (up) => {
          let sampled = false;
          try {
            latestStep.current(screenPoint(up), true);
            sampled = true;
            trace('dnd', `reveal release: ${affordance.id} travel ${travel.current}`);
          } finally {
            latestFinish.current(sampled);
          }
        },
        cancel: (reason, event) => {
          if (reason === 'escape') event.preventDefault();
          latestFinish.current(false, reason);
        },
      });
      press.current = {
        session,
        binding,
        target: e.currentTarget,
      };
      last.current = screenPoint(e);
      session.capture(e.currentTarget);
      setActive(true);
    },
    [setActive, affordance.id, binding, reveal, gesture, store],
  );
  const onKeyDown = useCallback(
    (e: ReactKeyboardEvent<HTMLButtonElement>) => {
      if (e.defaultPrevented || (e.key !== 'Enter' && e.key !== ' ')) return;
      e.preventDefault();
      if (!e.repeat && !press.current) revealWithKeyboard(e.currentTarget);
    },
    [revealWithKeyboard],
  );

  const { outerStyle, innerStyle } = hitArea(affordance, hitPad, reveal?.direction, clipHitArea);

  return (
    <>
      <button
        type="button"
        className="windease-affordance-hit"
        style={{
          ...CLICK_RESET,
          ...outerStyle,
          ...(outerStyle.width === 0 || outerStyle.height === 0 ? { pointerEvents: 'none' } : {}),
        }}
        data-affordance-hit={affordance.id}
        data-reveal-armed={armed !== null ? 'true' : undefined}
        onPointerDown={onPointerDown}
        draggable={false}
        onDragStart={preventNativeDrag}
        onClick={(event) => {
          if (!event.defaultPrevented && event.detail === 0 && !press.current)
            revealWithKeyboard(event.currentTarget);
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
