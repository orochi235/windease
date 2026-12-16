import type { CollapseDrag } from '../../collapse.js';
import { type DragController, observePointerDragStart } from '../../dnd/DragController.js';
import {
  startTouchHold,
  TOUCH_HOLD_SLOP,
  type TouchHold,
  type TouchHoldOptions,
} from '../../dnd/touchHold.js';
import { claimTouchMovesFor, retainTouchMoveGuardFor } from '../../dnd/touchHold-dom.js';
import { cancelOnEscape, watchRelease } from '../../gesture-dom.js';
import type { NodeId } from '../../index.js';
import { trace } from '../../index.js';

/** The active pointer and its cursor are measured in this document. */
export function documentForDrag(controller: DragController): Document | undefined {
  return controller.dragDocument;
}

/** Where and with which pointer a press began. */
export interface PressStart {
  clientX: number;
  clientY: number;
  pointerId: number;
  pointerType?: string;
  currentTarget?: Element;
  target?: EventTarget | null;
}

/** How {@link trackPress} starts a drag beyond the travel threshold. */
export interface TrackPressOptions {
  /** A touch press must hold still this long before it drags; moving first
   *  leaves it to the browser as a scroll. Mouse and pen are unaffected. */
  touchHold?: TouchHoldOptions;
  /** Recheck ownership when a pending press becomes a drag. */
  canBegin?: () => boolean;
}

const TOUCH_CLICK_DELAY_MS = 500;

type ClickPoint = Pick<MouseEvent, 'clientX' | 'clientY'>;

/** A mouse chord may release its primary button without a pointerup. */
function watchPrimaryMouseUp(
  targetWindow: Window,
  release: (event: MouseEvent) => void,
): () => void {
  let foreign: PointerEvent | undefined;
  const onPointerUp = (event: PointerEvent) => {
    if (event.pointerType && event.pointerType !== 'mouse') foreign = event;
  };
  const onMouseUp = (event: MouseEvent) => {
    if (event.button !== 0) return;
    if ('pointerType' in event && event.pointerType && event.pointerType !== 'mouse') return;
    const capabilities = (
      event as MouseEvent & { sourceCapabilities?: { firesTouchEvents: boolean } }
    ).sourceCapabilities;
    if (capabilities?.firesTouchEvents) return;
    // Some browsers report a pen's synthesized mouseup without its pointer type.
    if (
      foreign &&
      event.timeStamp >= foreign.timeStamp &&
      event.timeStamp - foreign.timeStamp < 64 &&
      event.clientX === foreign.clientX &&
      event.clientY === foreign.clientY
    )
      return;
    release(event);
  };
  targetWindow.addEventListener('pointerup', onPointerUp, true);
  targetWindow.addEventListener('mouseup', onMouseUp, true);
  return () => {
    targetWindow.removeEventListener('pointerup', onPointerUp, true);
    targetWindow.removeEventListener('mouseup', onMouseUp, true);
  };
}

/** Suppress the release click, which can arrive later on touch browsers. */
function swallowNextClick(targetWindow: Window, start: PressStart, point: ClickPoint): void {
  const touch = start.pointerType === 'touch';
  const dispose = () => {
    targetWindow.clearTimeout(expiry);
    targetWindow.removeEventListener('click', swallow, true);
    targetWindow.removeEventListener('pointerdown', onPress, true);
    targetWindow.removeEventListener('blur', dispose);
  };
  const onPress = (event: PointerEvent) => {
    if (event.pointerId === start.pointerId) dispose();
  };
  const swallow = (event: MouseEvent) => {
    if (event.detail === 0) return;
    if ('pointerId' in event && event.pointerId !== start.pointerId) return;
    if (Math.hypot(event.clientX - point.clientX, event.clientY - point.clientY) > 4) return;
    const capabilities = (
      event as MouseEvent & { sourceCapabilities?: { firesTouchEvents: boolean } }
    ).sourceCapabilities;
    if (capabilities && capabilities.firesTouchEvents !== touch) return;
    if (
      'pointerType' in event &&
      event.pointerType &&
      start.pointerType &&
      event.pointerType !== start.pointerType
    )
      return;
    dispose();
    event.preventDefault();
    event.stopPropagation();
  };
  const expiry = targetWindow.setTimeout(dispose, touch ? TOUCH_CLICK_DELAY_MS : 0);
  targetWindow.addEventListener('click', swallow, true);
  targetWindow.addEventListener('pointerdown', onPress, true);
  targetWindow.addEventListener('blur', dispose);
}

export interface TrackedPress {
  dispose(): void;
  blocksTouch(other: PressStart): boolean;
}

/**
 * Follow one press on `window` and turn it into a drag of `nodeId` once it has
 * traveled `threshold` pixels; a release before that leaves the click alone.
 * Listening on `window` rather than the pressed element keeps the gesture alive
 * when a drop preview re-renders or moves that element.
 */
export function trackPress(
  controller: DragController,
  nodeId: NodeId,
  start: PressStart,
  threshold: number,
  options?: TrackPressOptions,
): TrackedPress {
  const targetWindow =
    start.currentTarget?.ownerDocument?.defaultView ??
    (typeof window === 'undefined' ? undefined : window);
  if (!targetWindow) return { dispose() {}, blocksTouch: () => false };
  const captureTarget = targetWindow.document.documentElement;
  const grip = start.currentTarget;
  const pressed = start.target;
  let begun = false;
  let startSession: CollapseDrag | null = null;
  let stopped = false;
  let hold: TouchHold | null = null;
  let unbindState: (() => void) | null = null;
  let releaseGuard: (() => void) | null = null;
  let releaseClaim: (() => void) | null = null;
  let touchId: number | undefined;
  let holdPoint = { x: start.clientX, y: start.clientY };
  const suppress = (e: Event) => e.preventDefault();
  const suppressNativeDrag = (event: DragEvent) => {
    const path = event.composedPath();
    const target = path[0] ?? event.target;
    if (
      !grip ||
      !target ||
      !('nodeType' in target) ||
      !(path.includes(grip) || grip.contains(target as Node)) ||
      (pressed &&
        'nodeType' in pressed &&
        !path.includes(pressed) &&
        !(target as Node).contains(pressed as Node) &&
        !(pressed as Node).contains(target as Node)) ||
      (!begun && options?.canBegin?.() === false)
    )
      return;
    event.preventDefault();
  };
  const suppressHoldMenu = (e: MouseEvent) => {
    const path = e.composedPath();
    const target = path[0] ?? e.target;
    const owner = pressed ?? grip;
    if (
      !target ||
      !('nodeType' in target) ||
      !owner ||
      !('nodeType' in owner) ||
      !(path.includes(owner) || (owner as Node).contains(target as Node))
    ) {
      return;
    }
    if ('pointerType' in e && e.pointerType) {
      if (e.pointerType !== 'touch' || ('pointerId' in e && e.pointerId !== start.pointerId)) {
        return;
      }
    } else {
      const capabilities = (
        e as MouseEvent & { sourceCapabilities?: { firesTouchEvents: boolean } }
      ).sourceCapabilities;
      if (
        capabilities?.firesTouchEvents === false ||
        Math.hypot(e.clientX - holdPoint.x, e.clientY - holdPoint.y) >
          (options?.touchHold?.slop ?? TOUCH_HOLD_SLOP)
      ) {
        return;
      }
    }
    e.preventDefault();
  };

  const onTouchStart = (event: TouchEvent) => {
    // Pointer IDs and Touch identifiers are separate. The touch at the
    // initiating press coordinates is the one that may claim its moves.
    const touch = Array.from(event.changedTouches ?? []).find(
      (touch) =>
        Math.abs(touch.clientX - start.clientX) < 1 && Math.abs(touch.clientY - start.clientY) < 1,
    );
    if (!touch) return;
    touchId = touch.identifier;
    targetWindow.removeEventListener('touchstart', onTouchStart, true);
  };

  const same = (e: PointerEvent) =>
    e.pointerId === undefined || start.pointerId === undefined || e.pointerId === start.pointerId;
  const ours = () => !stopped && begun && controller.collapseDrag() === startSession;

  const begin = (x: number, y: number): boolean => {
    if (stopped || controller.state() || options?.canBegin?.() === false) return false;
    const accepted = controller.tryBegin(nodeId, {
      cursor: { x, y },
      targetWindow,
      ...(start.pointerId !== undefined ? { pointerId: start.pointerId } : {}),
      ...(start.pointerType ? { pointerType: start.pointerType } : {}),
      [observePointerDragStart]: (session) => {
        startSession = session;
      },
    });
    if (stopped || !accepted || controller.collapseDrag() !== startSession) return false;
    begun = true;
    unbindState = controller.subscribe(() => {
      if (controller.collapseDrag() !== startSession) stop('drag ended', true);
    });
    targetWindow.getSelection?.()?.removeAllRanges();
    targetWindow.addEventListener('selectstart', suppress);
    // A stable element keeps sending events to this document after the
    // original grip moves or unmounts, across iframe boundaries too.
    try {
      captureTarget.setPointerCapture?.(start.pointerId);
    } catch {
      // The browser may already have ended this press.
    }
    return true;
  };

  let unbindRelease: (() => void) | null = null;
  let unbindMouse: (() => void) | undefined;
  let consumeCanceledRelease = false;
  const stopWatchingRelease = () => {
    consumeCanceledRelease = false;
    unbindMouse?.();
    unbindMouse = undefined;
    unbindRelease?.();
    unbindRelease = null;
    targetWindow.removeEventListener('blur', stopWatchingRelease);
    targetWindow.removeEventListener('pointerdown', onNewPress, true);
  };
  const onNewPress = (event: PointerEvent) => {
    if (same(event)) stopWatchingRelease();
  };
  const stop = (reason: string, consumeRelease = false) => {
    if (stopped) return;
    stopped = true;
    hold?.cancel(reason);
    unbindState?.();
    unbindState = null;
    targetWindow.removeEventListener('pointermove', onMove, true);
    targetWindow.removeEventListener('touchstart', onTouchStart, true);
    if (consumeRelease && startSession) {
      // Cancellation may happen inside a preceding capture listener for
      // this very release. Keep the existing listener in that dispatch.
      consumeCanceledRelease = true;
      targetWindow.addEventListener('blur', stopWatchingRelease);
      targetWindow.addEventListener('pointerdown', onNewPress, true);
    } else stopWatchingRelease();
    targetWindow.removeEventListener('selectstart', suppress);
    targetWindow.removeEventListener('dragstart', suppressNativeDrag, true);
    targetWindow.removeEventListener('contextmenu', suppressHoldMenu, true);
    targetWindow.removeEventListener('blur', onBlur);
    unbindEscape();
    releaseClaim?.();
    releaseClaim = null;
    releaseGuard?.();
    releaseGuard = null;
    if (begun) {
      if (captureTarget.hasPointerCapture?.(start.pointerId)) {
        captureTarget.releasePointerCapture?.(start.pointerId);
      }
    }
  };

  const onMove = (e: PointerEvent) => {
    if (stopped || !same(e)) return;
    if ((e.pointerType === 'mouse' || e.pointerType === 'pen') && (e.buttons & 1) === 0) {
      if (begun && e.button === 0) onUp(e);
      else cancelPress('primary button released');
      return;
    }
    if (hold) {
      holdPoint = { x: e.clientX, y: e.clientY };
      if (!hold.move(e.clientX, e.clientY)) stop('left to scroll');
      if (!begun) return;
    } else if (!begun) {
      const traveled = Math.hypot(e.clientX - start.clientX, e.clientY - start.clientY);
      if (traveled < threshold) return;
      trace('dnd', `press on ${nodeId} traveled ${traveled.toFixed(1)}px ≥ ${threshold} — drag`);
      if (!begin(e.clientX, e.clientY)) {
        stop('drag was refused', true);
        return;
      }
    }
    // Escape, or anything else, may have ended the drag under us.
    if (!ours()) {
      stop('drag ended');
      return;
    }
    controller.updateHoverByPoint(e.clientX, e.clientY);
  };

  const onUp = (e: Pick<MouseEvent, 'clientX' | 'clientY'>) => {
    if (consumeCanceledRelease) {
      stopWatchingRelease();
      swallowNextClick(targetWindow, start, e);
      return;
    }
    const dragging = ours();
    stop('released before the hold — left as a click');
    if (!begun) {
      if (!hold) trace('dnd', `press on ${nodeId} released under the threshold — left as a click`);
      return;
    }
    if (!dragging) return;
    trace('dnd', `pointerUp at (${e.clientX},${e.clientY}) — dispatching drop`);
    swallowNextClick(targetWindow, start, e);
    controller.drop({ x: e.clientX, y: e.clientY });
  };
  const onPointerUp = (e: PointerEvent) => {
    if (
      !consumeCanceledRelease &&
      (e.pointerType === 'mouse' || e.pointerType === 'pen') &&
      e.button > 0
    ) {
      cancelPress('primary button already released');
      return;
    }
    onUp(e);
  };
  const cancelPress = (reason: string, consumeRelease = false) => {
    const dragging = ours();
    stop(reason, consumeRelease);
    if (dragging) controller.cancel(reason === 'escape' ? 'escape' : 'outside');
  };
  const onCancel = () => {
    if (consumeCanceledRelease) stopWatchingRelease();
    else cancelPress('pointercancel — the browser scrolled');
  };
  const onBlur = () => cancelPress('drag window blurred');
  const unbindEscape = cancelOnEscape(() => cancelPress('escape', true), targetWindow);
  targetWindow.addEventListener('blur', onBlur);

  targetWindow.addEventListener('pointermove', onMove, true);
  targetWindow.addEventListener('dragstart', suppressNativeDrag, true);
  if (start.pointerType === 'mouse') unbindMouse = watchPrimaryMouseUp(targetWindow, onUp);
  // Register before even an immediate drag begins, so this handles the
  // release and consumes the click before the controller's fallback.
  unbindRelease = watchRelease(
    start.pointerId,
    { up: onPointerUp, cancel: onCancel },
    { capture: true, targetWindow },
  );
  if (options?.touchHold && start.pointerType === 'touch') {
    hold = startTouchHold(
      start.clientX,
      start.clientY,
      () => {
        if (!begin(holdPoint.x, holdPoint.y)) {
          stop('drag was refused', true);
          return;
        }
        releaseClaim = claimTouchMovesFor(targetWindow, touchId);
        controller.updateHoverByPoint(holdPoint.x, holdPoint.y);
      },
      { ...options.touchHold, label: String(nodeId) },
    );
    releaseGuard = retainTouchMoveGuardFor(targetWindow);
    targetWindow.addEventListener('touchstart', onTouchStart, { capture: true, passive: true });
    // A long press is the browser's context menu gesture too.
    targetWindow.addEventListener('contextmenu', suppressHoldMenu, true);
  } else if (threshold <= 0) {
    if (begin(start.clientX, start.clientY))
      controller.updateHoverByPoint(start.clientX, start.clientY);
    else stop('drag was refused', true);
  }
  return {
    dispose() {
      // Once active, the controller owns the drag even if its grip unmounts.
      if (!startSession) stop('press owner unmounted');
    },
    blocksTouch(other) {
      return (
        !stopped &&
        !begun &&
        start.pointerType === 'touch' &&
        other.pointerType === 'touch' &&
        start.pointerId !== other.pointerId
      );
    },
  };
}
