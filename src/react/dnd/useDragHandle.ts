import {
  type DragEvent,
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useContext,
  useLayoutEffect,
  useRef,
  useSyncExternalStore,
} from 'react';
import type { TouchScrollMode } from '../../container-config.js';
import { listenForGripTouch } from '../../dnd/touchHold-dom.js';
import { machineIdentity } from '../../fsm.js';
import type { NodeId } from '../../index.js';
import { trace } from '../../index.js';
import { screenPoint } from '../../space.js';
import type { StoreView } from '../../store/index.js';
import { useStore } from '../Provider.js';
import { DragThresholdContext, DragTouchHoldContext } from './DragContext.js';
import { isEditable } from './nativeDrag.js';
import {
  bindGripPresses,
  blockedByPendingPress,
  claimPointerDown,
  currentGripPath,
  gripEventPath,
  gripShows,
  replaceTrackedPress,
  retainGripPresses,
  type TrackedPress,
} from './pointerDrag.js';
import { bindHoldGrip } from './useReorderSources.js';
import { useStoreDragController } from './useStoreDragController.js';
import { watchDragLocks } from './watchDragLocks.js';

/**
 * Props to spread onto the drag grip. After pointerdown the gesture is
 * followed on window. The remaining pointer handlers are kept for existing grips.
 */
export interface DragHandleHandlers {
  /** Tracks presses in the window the grip mounts in, and its touches where a swipe drags.
   *  Compose this with any ref you supply. */
  ref?: typeof bindHoldGrip;
  onPointerDown: (e: ReactPointerEvent<Element>) => void;
  onPointerMove: (e: ReactPointerEvent<Element>) => void;
  onPointerUp: (e: ReactPointerEvent<Element>) => void;
  onPointerCancel: (e: ReactPointerEvent<Element>) => void;
  onDragStart?: (e: DragEvent<Element>) => void;
  draggable?: false;
  'data-windease-drag-handle'?: NodeId;
  'data-windease-touch-scroll'?: 'hold';
}

/** Options for {@link useDragHandle}. */
export interface DragHandleOptions {
  /** Leave the grip inert while preserving the element and its children. */
  enabled?: boolean;
  /** `'hold'` makes a touch press hold still before it drags, so a swipe on
   *  the element scrolls. The hook sets no `touch-action`; leave the element's
   *  default so the swipe can scroll. `true` leaves touch presses to scrolling.
   *  A scrollable element inside a grip still scrolls by touch. Give it
   *  `touch-action: none` to start a drag from a swipe there. */
  touchScroll?: boolean | TouchScrollMode;
}

const noop = () => {};

const bindClaimingGrip = bindGripPresses(listenForGripTouch);

const NOOP_HANDLERS: DragHandleHandlers = {
  onPointerDown: noop,
  onPointerMove: noop,
  onPointerUp: noop,
  onPointerCancel: noop,
};

function isGripOf(wrapper: Element, id: NodeId): boolean {
  return wrapper.getAttribute('data-windease-drag-handle') === id;
}

function ownsPress(path: readonly Element[], wrapper: Element, id: NodeId): boolean {
  if (!isGripOf(wrapper, id)) return false;
  return !path.some((element) =>
    element.matches(
      '[data-windease-drag-handle], [data-windease-reorder], [data-affordance], [data-affordance-hit]',
    ),
  );
}

function movablePane(view: StoreView, id: NodeId, locks = view) {
  const pane = view.getNode(id);
  const parent = pane?.membership?.parentId;
  return pane?.lifecycle.state === 'visible' &&
    parent !== undefined &&
    !locks.isLocked(id, 'move') &&
    !locks.isLocked(parent, 'dragOut') &&
    view
      .getAncestors(id)
      .every(({ lifecycle }) => lifecycle.state !== 'hidden' && lifecycle.state !== 'destroyed')
    ? pane
    : undefined;
}

/**
 * The handler props that make an element drag `nodeId`. The hook behind
 * {@link DragHandle}; use it directly to keep your own element and styling.
 * The drag starts once the press travels the `DragProvider`'s `dragThreshold`,
 * so a click on the element still clicks.
 * @group Hooks
 */
export function useDragHandle(nodeId: NodeId, options?: DragHandleOptions): DragHandleHandlers {
  const enabled = options?.enabled !== false;
  const controller = useStoreDragController();
  if (enabled && !controller) {
    throw new Error('useDragController must be used inside <DragProvider>');
  }
  const threshold = useContext(DragThresholdContext);
  const touchHold = useContext(DragTouchHoldContext);
  const store = useStore();
  const canPublishGrip = () =>
    Boolean(enabled && movablePane(store.published, nodeId, store.truth));
  const subscribe = useCallback(
    (changed: () => void) => {
      const unsubscribe = store.subscribe(changed);
      const unwatchLocks = watchDragLocks(
        store,
        (id) => id === nodeId || id === store.published.getNode(nodeId)?.membership?.parentId,
        changed,
      );
      return () => {
        unsubscribe();
        unwatchLocks();
      };
    },
    [store, nodeId],
  );
  const available = useSyncExternalStore(subscribe, canPublishGrip, canPublishGrip);
  const holds = enabled && options?.touchScroll === 'hold';
  const leavesTouch = options?.touchScroll === true;
  const press = useRef<TrackedPress | null>(null);

  // biome-ignore lint/correctness/useExhaustiveDependencies: changing the controller or node disposes its outstanding press.
  useLayoutEffect(
    () => () => {
      press.current?.dispose();
      press.current = null;
    },
    [controller, nodeId, enabled, threshold],
  );
  // biome-ignore lint/correctness/useExhaustiveDependencies: touch policy changes only invalidate a touch press.
  useLayoutEffect(
    () => () => {
      if (!press.current?.touch) return;
      press.current.dispose();
      press.current = null;
    },
    [holds, leavesTouch, touchHold],
  );

  const onPointerDown = useCallback(
    (e: ReactPointerEvent<Element>) => {
      if (!controller || e.button > 0) return;
      const grip = e.currentTarget;
      const path = gripEventPath(e.nativeEvent, grip);
      // Claimed before anything can refuse it: an outer source sees only a closed root's host,
      // not the grip that tells it to leave this press alone.
      if (!path || !isGripOf(grip, nodeId) || !claimPointerDown(e.nativeEvent)) return;
      if (!ownsPress(path, grip, nodeId) || isEditable(path, grip)) return;
      if (
        ((leavesTouch || !available) && e.pointerType === 'touch') ||
        controller.state() ||
        blockedByPendingPress(controller, e)
      )
        return;
      const target = path[0] ?? grip;
      const source = movablePane(store.published, nodeId, store.truth);
      const live = movablePane(store.truth, nodeId);
      if (!source || !live) return;
      const identity = machineIdentity(source.lifecycle);
      if (identity !== machineIdentity(live.lifecycle)) return;
      const pressParent = source.membership?.parentId;
      const at = screenPoint(e);
      trace('dnd', `pointerDown on handle for ${nodeId} at (${at.x},${at.y})`);
      replaceTrackedPress(
        press,
        controller,
        nodeId,
        { ...e, currentTarget: grip, target, path },
        threshold,
        {
          ...(holds ? { touchHold } : {}),
          canBegin: () => {
            const child = movablePane(store.truth, nodeId);
            const current = currentGripPath(path, grip);
            return (
              current !== null &&
              ownsPress(current, grip, nodeId) &&
              !isEditable(current, grip) &&
              child !== undefined &&
              machineIdentity(child.lifecycle) === identity &&
              child.membership?.parentId === pressParent &&
              gripShows(current, grip)
            );
          },
        },
      );
    },
    [controller, nodeId, threshold, touchHold, holds, leavesTouch, store, available],
  );

  if (!available) {
    return enabled
      ? {
          ...NOOP_HANDLERS,
          onPointerDown,
          ref: retainGripPresses,
          'data-windease-drag-handle': nodeId,
        }
      : NOOP_HANDLERS;
  }
  return {
    ...NOOP_HANDLERS,
    onPointerDown,
    draggable: false,
    'data-windease-drag-handle': nodeId,
    ref: holds ? bindHoldGrip : leavesTouch ? retainGripPresses : bindClaimingGrip,
    ...(holds ? { 'data-windease-touch-scroll': 'hold' } : {}),
  };
}
