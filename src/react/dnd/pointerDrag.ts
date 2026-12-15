import type { DragController } from '../../dnd/DragController.js';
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

const dragOrigins = new WeakMap<DragController, { document: Document }>();

/** The active pointer and its cursor are measured in this document. */
export function documentForDrag(controller: DragController): Document | undefined {
  return dragOrigins.get(controller)?.document;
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
    targetWindow.removeEventListener('pointerdown', dispose, true);
    targetWindow.removeEventListener('blur', dispose);
  };
  const swallow = (event: MouseEvent) => {
    if (touch) {
      if (event.detail === 0) return;
      if ('pointerId' in event && event.pointerId !== start.pointerId) return;
      if (Math.hypot(event.clientX - point.clientX, event.clientY - point.clientY) > 4) return;
    }
    dispose();
    event.preventDefault();
    event.stopPropagation();
  };
  const expiry = targetWindow.setTimeout(dispose, touch ? TOUCH_CLICK_DELAY_MS : 0);
  targetWindow.addEventListener('click', swallow, true);
  targetWindow.addEventListener('pointerdown', dispose, true);
  targetWindow.addEventListener('blur', dispose);
}

/** Preserve only click suppression after a canceled drag. */
function consumeReleaseClick(start: PressStart, targetWindow: Window): void {
  const dispose = () => {
    unbind();
    unbindMouse?.();
    targetWindow.removeEventListener('blur', dispose);
    targetWindow.removeEventListener('pointerdown', onPress, true);
  };
  const onPress = (event: PointerEvent) => {
    if (event.pointerId === start.pointerId) dispose();
  };
  const up = (event: MouseEvent) => {
    dispose();
    swallowNextClick(targetWindow, start, event);
  };
  const unbind = watchRelease(
    start.pointerId,
    {
      up,
      cancel: dispose,
    },
    { capture: true, targetWindow },
  );
  const unbindMouse =
    start.pointerType === 'mouse' ? watchPrimaryMouseUp(targetWindow, up) : undefined;
  targetWindow.addEventListener('blur', dispose);
  targetWindow.addEventListener('pointerdown', onPress, true);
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
  const origin = { document: targetWindow.document };
  const captureTarget = origin.document.documentElement;
  let begun = false;
  let stopped = false;
  let hold: TouchHold | null = null;
  let unbindState: (() => void) | null = null;
  let releaseGuard: (() => void) | null = null;
  let releaseClaim: (() => void) | null = null;
  let touchId: number | undefined;
  let holdPoint = { x: start.clientX, y: start.clientY };
  const suppress = (e: Event) => e.preventDefault();
  const suppressHoldMenu = (e: MouseEvent) => {
    const target = e.target;
    const pressed = start.target ?? start.currentTarget;
    if (
      !target ||
      !('nodeType' in target) ||
      !pressed ||
      !('nodeType' in pressed) ||
      !(pressed as Node).contains(target as Node)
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
  const ours = () => !stopped && begun && controller.state()?.draggingId === nodeId;

  const begin = (x: number, y: number): boolean => {
    if (stopped || controller.state() || options?.canBegin?.() === false) return false;
    const beginOptions = {
      cursor: { x, y },
      targetWindow,
      ...(start.pointerId !== undefined ? { pointerId: start.pointerId } : {}),
    };
    dragOrigins.set(controller, origin);
    if (!controller.tryBegin(nodeId, beginOptions) || controller.state()?.draggingId !== nodeId) {
      if (dragOrigins.get(controller) === origin) dragOrigins.delete(controller);
      return false;
    }
    begun = true;
    if (start.pointerType === 'mouse') {
      // A stable element keeps the pointer in this document even when the grip
      // moves into a preview or the pointer crosses an iframe.
      try {
        captureTarget.setPointerCapture?.(start.pointerId);
      } catch {
        // The browser may already have ended this press.
      }
    }
    unbindState = controller.subscribe((state) => {
      if (!state || state.draggingId !== nodeId) stop('drag ended', true);
    });
    targetWindow.getSelection?.()?.removeAllRanges();
    targetWindow.addEventListener('selectstart', suppress);
    return true;
  };

  let unbindRelease: (() => void) | null = null;
  let unbindMouse: (() => void) | undefined;
  const stop = (reason: string, consumeRelease = false) => {
    if (stopped) return;
    stopped = true;
    hold?.cancel(reason);
    unbindState?.();
    unbindState = null;
    targetWindow.removeEventListener('pointermove', onMove, true);
    unbindMouse?.();
    unbindMouse = undefined;
    targetWindow.removeEventListener('touchstart', onTouchStart, true);
    unbindRelease?.();
    unbindRelease = null;
    targetWindow.removeEventListener('selectstart', suppress);
    targetWindow.removeEventListener('contextmenu', suppressHoldMenu);
    targetWindow.removeEventListener('blur', onBlur);
    unbindEscape();
    if (consumeRelease && begun) consumeReleaseClick(start, targetWindow);
    releaseClaim?.();
    releaseClaim = null;
    releaseGuard?.();
    releaseGuard = null;
    if (begun) {
      if (captureTarget.hasPointerCapture?.(start.pointerId)) {
        captureTarget.releasePointerCapture?.(start.pointerId);
      }
      queueMicrotask(() => {
        if (dragOrigins.get(controller) === origin) dragOrigins.delete(controller);
      });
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
        stop('drag was refused');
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
    if ((e.pointerType === 'mouse' || e.pointerType === 'pen') && e.button > 0) {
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
  const onCancel = () => cancelPress('pointercancel — the browser scrolled');
  const onBlur = () => cancelPress('drag window blurred');
  const unbindEscape = cancelOnEscape(() => cancelPress('escape', true), targetWindow);
  targetWindow.addEventListener('blur', onBlur);

  targetWindow.addEventListener('pointermove', onMove, true);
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
          stop('drag was refused');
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
    targetWindow.addEventListener('contextmenu', suppressHoldMenu);
  } else if (threshold <= 0) {
    if (begin(start.clientX, start.clientY))
      controller.updateHoverByPoint(start.clientX, start.clientY);
    else stop('drag was refused');
  }
  return {
    dispose() {
      // Once active, the controller owns the drag even if its grip unmounts.
      if (!begun) stop('press owner unmounted');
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
