import type { DragController } from '../../dnd/DragController.js';
import { startTouchHold, type TouchHold, type TouchHoldOptions } from '../../dnd/touchHold.js';
import { claimTouchMoves, retainTouchMoveGuard } from '../../dnd/touchHold-dom.js';
import { watchRelease } from '../../gesture-dom.js';
import type { NodeId } from '../../index.js';
import { trace } from '../../index.js';

/** Where and with which pointer a press began. */
export interface PressStart {
  clientX: number;
  clientY: number;
  pointerId: number;
  pointerType?: string;
}

/** How {@link trackPress} starts a drag beyond the travel threshold. */
export interface TrackPressOptions {
  /** A touch press must hold still this long before it drags; moving first
   *  leaves it to the browser as a scroll. Mouse and pen are unaffected. */
  touchHold?: TouchHoldOptions;
}

function preventDefault(e: Event): void {
  e.preventDefault();
}

/** The click a browser fires after a release belongs to the drag, not to
 *  whatever sits under the cursor where it ended. It is dispatched in the same
 *  task as the pointerup, so a zero timeout outlives it and nothing later. */
function swallowNextClick(): void {
  const swallow = (e: Event) => {
    e.preventDefault();
    e.stopPropagation();
  };
  window.addEventListener('click', swallow, { capture: true, once: true });
  setTimeout(() => window.removeEventListener('click', swallow, { capture: true }), 0);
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
): () => void {
  if (typeof window === 'undefined') return () => {};
  let begun = false;
  let stopped = false;
  let hold: TouchHold | null = null;
  let unbindState: (() => void) | null = null;
  let releaseGuard: (() => void) | null = null;
  let releaseClaim: (() => void) | null = null;
  let touchId: number | undefined;

  const onTouchStart = (event: TouchEvent) => {
    // Pointer IDs and Touch identifiers are separate. The touch at the
    // initiating press coordinates is the one that may claim its moves.
    const touch = Array.from(event.changedTouches ?? []).find(
      (touch) =>
        Math.abs(touch.clientX - start.clientX) < 1 && Math.abs(touch.clientY - start.clientY) < 1,
    );
    if (!touch) return;
    touchId = touch.identifier;
    window.removeEventListener('touchstart', onTouchStart, true);
  };

  const same = (e: PointerEvent) =>
    e.pointerId === undefined || start.pointerId === undefined || e.pointerId === start.pointerId;
  const ours = () => !stopped && begun && controller.state()?.draggingId === nodeId;

  const begin = (x: number, y: number): boolean => {
    const options = {
      cursor: { x, y },
      ...(start.pointerId !== undefined ? { pointerId: start.pointerId } : {}),
    };
    if (
      stopped ||
      !controller.tryBegin(nodeId, options) ||
      controller.state()?.draggingId !== nodeId
    )
      return false;
    begun = true;
    unbindState = controller.subscribe((state) => {
      if (!state || state.draggingId !== nodeId) stop('drag ended');
    });
    window.getSelection?.()?.removeAllRanges();
    window.addEventListener('selectstart', preventDefault);
    return true;
  };

  let unbindRelease: (() => void) | null = null;
  const stop = (reason: string) => {
    if (stopped) return;
    stopped = true;
    hold?.cancel(reason);
    unbindState?.();
    unbindState = null;
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('touchstart', onTouchStart, true);
    unbindRelease?.();
    unbindRelease = null;
    window.removeEventListener('selectstart', preventDefault);
    window.removeEventListener('contextmenu', preventDefault);
    releaseClaim?.();
    releaseClaim = null;
    releaseGuard?.();
    releaseGuard = null;
  };

  const onMove = (e: PointerEvent) => {
    if (stopped || !same(e)) return;
    if (hold) {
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

  const onUp = (e: PointerEvent) => {
    const dragging = ours();
    stop('released before the hold — left as a click');
    if (!begun) {
      if (!hold) trace('dnd', `press on ${nodeId} released under the threshold — left as a click`);
      return;
    }
    if (!dragging) return;
    trace('dnd', `pointerUp at (${e.clientX},${e.clientY}) — dispatching drop`);
    controller.drop({ x: e.clientX, y: e.clientY });
    swallowNextClick();
  };

  const onCancel = () => {
    const dragging = ours();
    stop('pointercancel — the browser scrolled');
    if (dragging) {
      trace('dnd', 'pointerCancel — dispatching cancel');
      controller.cancel('outside');
    }
  };

  window.addEventListener('pointermove', onMove);
  // Register before even an immediate drag begins, so this handles the
  // release and consumes the click before the controller's fallback.
  unbindRelease = watchRelease(start.pointerId, { up: onUp, cancel: onCancel }, { capture: true });
  if (options?.touchHold && start.pointerType === 'touch') {
    hold = startTouchHold(
      start.clientX,
      start.clientY,
      () => {
        if (!begin(start.clientX, start.clientY)) {
          stop('drag was refused');
          return;
        }
        releaseClaim = claimTouchMoves(touchId);
      },
      { ...options.touchHold, label: String(nodeId) },
    );
    releaseGuard = retainTouchMoveGuard();
    window.addEventListener('touchstart', onTouchStart, { capture: true, passive: true });
    // A long press is the browser's context menu gesture too.
    window.addEventListener('contextmenu', preventDefault);
  } else if (threshold <= 0 && !begin(start.clientX, start.clientY)) {
    stop('drag was refused');
  }
  return () => {
    // Once active, the controller owns the drag even if its chrome moves
    // into a preview and unmounts. Only a pending press belongs to the grip.
    if (!begun) stop('press owner unmounted');
  };
}
