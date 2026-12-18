import {
  type DragEvent,
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useContext,
  useLayoutEffect,
  useRef,
} from 'react';
import type { TouchScrollMode } from '../../container-config.js';
import type { NodeId } from '../../index.js';
import { trace } from '../../index.js';
import { screenPoint } from '../../space.js';
import { useNode } from '../hooks.js';
import { useStore } from '../Provider.js';
import { DragContext, DragThresholdContext, DragTouchHoldContext } from './DragProvider.js';
import {
  claimPointerDown,
  currentGripPath,
  gripEventPath,
  type TrackedPress,
  trackPress,
} from './pointerDrag.js';
import { bindHoldGrip } from './useReorderSources.js';

/**
 * Props to spread onto the drag grip. After pointerdown the gesture is
 * followed on window. The remaining pointer handlers are kept for existing grips.
 */
export interface DragHandleHandlers {
  /** Retains the hold gesture's touch listener on the grip's owning window. */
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
   *  default so the swipe can scroll. `true` leaves touch presses to scrolling. */
  touchScroll?: boolean | TouchScrollMode;
}

const noop = () => {};

const NOOP_HANDLERS: DragHandleHandlers = {
  onPointerDown: noop,
  onPointerMove: noop,
  onPointerUp: noop,
  onPointerCancel: noop,
};

function ownsPress(path: readonly Element[], wrapper: Element, id: NodeId): boolean {
  if (wrapper.getAttribute('data-windease-drag-handle') !== id) return false;
  return !path.some((element) =>
    element.matches(
      '[data-windease-drag-handle], [data-windease-reorder], [data-affordance], [data-affordance-hit]',
    ),
  );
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
  const controller = useContext(DragContext);
  if (enabled && !controller) {
    throw new Error('useDragController must be used inside <DragProvider>');
  }
  const threshold = useContext(DragThresholdContext);
  const touchHold = useContext(DragTouchHoldContext);
  const node = useNode(nodeId);
  const parentId = node?.membership?.parentId;
  // A change to the parent’s dragOut lock does not republish this node.
  useNode(parentId ?? nodeId);
  const store = useStore();
  const holds = enabled && options?.touchScroll === 'hold';
  const leavesTouch = options?.touchScroll === true;
  const press = useRef<TrackedPress | null>(null);

  // biome-ignore lint/correctness/useExhaustiveDependencies: changing the controller or node disposes its outstanding press.
  useLayoutEffect(
    () => () => {
      press.current?.dispose();
      press.current = null;
    },
    [controller, nodeId, enabled, holds, leavesTouch, threshold, touchHold],
  );

  const onPointerDown = useCallback(
    (e: ReactPointerEvent<Element>) => {
      if (!controller || e.button > 0) return;
      const grip = e.currentTarget;
      const path = gripEventPath(e.nativeEvent, grip);
      if (!path || !ownsPress(path, grip, nodeId) || !claimPointerDown(e.nativeEvent)) return;
      if (
        (leavesTouch && e.pointerType === 'touch') ||
        controller.state() ||
        press.current?.blocksTouch(e)
      )
        return;
      const target = path[0] ?? grip;
      const source = store.truth.getNode(nodeId);
      const pressParent = source?.membership?.parentId;
      if (
        source?.lifecycle.state !== 'visible' ||
        pressParent === undefined ||
        store.truth.isLocked(nodeId, 'move') ||
        store.truth.isLocked(pressParent, 'dragOut')
      )
        return;
      const at = screenPoint(e);
      trace('dnd', `pointerDown on handle for ${nodeId} at (${at.x},${at.y})`);
      press.current?.dispose();
      press.current = trackPress(
        controller,
        nodeId,
        { ...e, currentTarget: grip, target, path },
        threshold,
        {
          ...(holds ? { touchHold } : {}),
          canBegin: () => {
            const child = store.truth.getNode(nodeId);
            return (
              currentGripPath(path, grip) &&
              ownsPress(path, grip, nodeId) &&
              child?.lifecycle === source.lifecycle &&
              child.lifecycle.state === 'visible' &&
              child.membership?.parentId === pressParent &&
              !store.truth.isLocked(nodeId, 'move') &&
              !store.truth.isLocked(pressParent, 'dragOut')
            );
          },
        },
      );
    },
    [controller, nodeId, threshold, touchHold, holds, leavesTouch, store],
  );

  const available =
    enabled &&
    node?.lifecycle.state === 'visible' &&
    parentId !== undefined &&
    !store.truth.isLocked(nodeId, 'move') &&
    !store.truth.isLocked(parentId, 'dragOut');
  if (!available) {
    return enabled
      ? { ...NOOP_HANDLERS, onPointerDown, 'data-windease-drag-handle': nodeId }
      : NOOP_HANDLERS;
  }
  return {
    ...NOOP_HANDLERS,
    onPointerDown,
    draggable: false,
    'data-windease-drag-handle': nodeId,
    ...(holds ? { ref: bindHoldGrip, 'data-windease-touch-scroll': 'hold' } : {}),
  };
}
