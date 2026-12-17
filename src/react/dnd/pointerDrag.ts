import type { CollapseDrag } from '../../collapse.js';
import {
  type DragController,
  observePointerDragStart,
  pointerDragSource,
} from '../../dnd/DragController.js';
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
import { composedParent } from '../../view-dom.js';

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
  /** The native path below currentTarget, captured during pointerdown. */
  path?: readonly Element[];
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
const CANCELED_RELEASE_TIMEOUT_MS = 30_000;
const CLICK_SLOP_PX = 4;

type ClickPoint = Pick<MouseEvent, 'clientX' | 'clientY'>;

const claimedPointerDown = new WeakSet<Event>();

/** Reserve a native press even if another React root can't see this grip. */
export function claimPointerDown(event: Event): boolean {
  if (claimedPointerDown.has(event)) return false;
  claimedPointerDown.add(event);
  return true;
}

/** The elements this handler can see below its grip, including closed slots. */
export function gripEventPath(event: Event, grip: Element): Element[] | null {
  const path = event.composedPath();
  const at = path.indexOf(grip);
  const ElementType = grip.ownerDocument.defaultView?.Element ?? Element;
  return at < 0
    ? null
    : path.slice(0, at).filter((entry): entry is Element => entry instanceof ElementType);
}

/** Check that the captured route still belongs to this grip. */
export function currentGripPath(path: readonly Element[], grip: Element): boolean {
  if (!grip.isConnected) return false;
  return path.every((element, index) => {
    if (!element.isConnected) return false;
    const parent = path[index + 1] ?? grip;
    return (
      composedParent(element) === parent ||
      (parent.localName === 'slot' && (parent as HTMLSlotElement).assignedNodes().includes(element))
    );
  });
}

/** The composed elements below the grip, or null when the press is elsewhere. */
export function insideGrip(target: Element | null, grip: Element): Element[] | null {
  const path: Element[] = [];
  for (let element = target; element; element = composedParent(element)) {
    if (element === grip) return path;
    path.push(element);
  }
  return null;
}

function closeTo(a: ClickPoint, b: ClickPoint): boolean {
  return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) <= CLICK_SLOP_PX;
}

/** A mouse chord may release its primary button without a pointerup. */
function watchPrimaryMouseUp(
  targetWindow: Window,
  release: (event: MouseEvent) => void,
): () => void {
  let pen: PointerEvent | undefined;
  let touched = false;
  const onForeignRelease = (event: PointerEvent) => {
    if (event.pointerType === 'touch' && event.type === 'pointerup') touched = true;
    if (event.pointerType === 'pen' && event.button === 0 && (event.buttons & 1) === 0) pen = event;
  };
  const onMouseUp = (event: MouseEvent) => {
    if (event.button !== 0) return;
    if ('pointerType' in event && event.pointerType && event.pointerType !== 'mouse') return;
    const capabilities = (
      event as MouseEvent & { sourceCapabilities?: { firesTouchEvents: boolean } }
    ).sourceCapabilities;
    if (capabilities?.firesTouchEvents) return;
    // A legacy touch mouseup may be delayed. Zero buttons is ambiguous once
    // a touch ended, and the real mouse's final release already has pointerup.
    if (
      !capabilities &&
      !('pointerType' in event && event.pointerType) &&
      touched &&
      !event.buttons
    )
      return;
    if (pen && event.timeStamp - pen.timeStamp < 64 && closeTo(event, pen)) return;
    release(event);
  };
  targetWindow.addEventListener('pointermove', onForeignRelease, true);
  targetWindow.addEventListener('pointerup', onForeignRelease, true);
  targetWindow.addEventListener('mouseup', onMouseUp, true);
  return () => {
    targetWindow.removeEventListener('pointermove', onForeignRelease, true);
    targetWindow.removeEventListener('pointerup', onForeignRelease, true);
    targetWindow.removeEventListener('mouseup', onMouseUp, true);
  };
}

/** Suppress the release click, which can arrive later on touch browsers. */
function swallowNextClick(targetWindow: Window, start: PressStart, point: ClickPoint): void {
  const touch = start.pointerType === 'touch';
  const laterPresses = new Map<number, string>();
  let laterTouchReleasedHere = false;
  let laterMouseReleasedHere = false;
  const dispose = () => {
    targetWindow.clearTimeout(expiry);
    targetWindow.removeEventListener('click', swallow, true);
    targetWindow.removeEventListener('pointerdown', onPress, true);
    targetWindow.removeEventListener('pointerup', onRelease, true);
    targetWindow.removeEventListener('pointercancel', onRelease, true);
    targetWindow.removeEventListener('blur', dispose);
  };
  const onPress = (event: PointerEvent) => {
    if (event.pointerId === start.pointerId) dispose();
    else if (touch) laterPresses.set(event.pointerId, event.pointerType);
  };
  const onRelease = (event: PointerEvent) => {
    const pointerType = laterPresses.get(event.pointerId);
    laterPresses.delete(event.pointerId);
    if (pointerType === undefined || event.type !== 'pointerup' || !closeTo(event, point)) return;
    if (pointerType === 'touch') laterTouchReleasedHere = true;
    else laterMouseReleasedHere = true;
  };
  const swallow = (event: MouseEvent) => {
    if (event.detail === 0) return;
    if ('pointerId' in event && event.pointerId !== start.pointerId) return;
    if (!closeTo(event, point)) return;
    const capabilities = (
      event as MouseEvent & { sourceCapabilities?: { firesTouchEvents: boolean } }
    ).sourceCapabilities;
    if (capabilities && capabilities.firesTouchEvents !== touch) return;
    if (
      !('pointerId' in event) &&
      (laterTouchReleasedHere || (!capabilities && laterMouseReleasedHere))
    ) {
      return;
    }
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
  if (touch) {
    targetWindow.addEventListener('pointerup', onRelease, true);
    targetWindow.addEventListener('pointercancel', onRelease, true);
  }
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
  const nativeDragRoot = grip?.getRootNode();
  const shadow = nativeDragRoot && 'host' in nativeDragRoot ? nativeDragRoot : undefined;
  const ElementType = (grip?.ownerDocument ?? targetWindow.document).defaultView?.Element;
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
  const suppressNativeDrag = (event: Event) => {
    const target = event.composedPath()[0] ?? event.target;
    if (!grip || !ElementType || !(target instanceof ElementType)) return;
    const origin = pressed instanceof ElementType ? pressed : grip;
    if (
      origin !== target &&
      target !== grip &&
      !start.path?.includes(target) &&
      !event.composedPath().includes(origin) &&
      !insideGrip(origin, target) &&
      !insideGrip(target, origin)
    )
      return;
    if (!begun && options?.canBegin?.() === false) return;
    event.preventDefault();
  };
  const suppressHoldMenu = (e: MouseEvent) => {
    if (!begun && options?.canBegin?.() === false) return;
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
        (e.button === 2 && capabilities?.firesTouchEvents !== true) ||
        capabilities?.firesTouchEvents === false ||
        Math.hypot(e.clientX - holdPoint.x, e.clientY - holdPoint.y) >
          (options?.touchHold?.slop ?? TOUCH_HOLD_SLOP)
      ) {
        return;
      }
    }
    e.preventDefault();
  };

  const suppressShadowMenu = (event: Event) => {
    if (event instanceof targetWindow.MouseEvent) suppressHoldMenu(event);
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
      ...(grip ? { [pointerDragSource]: grip } : {}),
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
  let releaseExpiry: number | undefined;
  const stopWatchingRelease = () => {
    consumeCanceledRelease = false;
    if (releaseExpiry !== undefined) targetWindow.clearTimeout(releaseExpiry);
    releaseExpiry = undefined;
    unbindMouse?.();
    unbindMouse = undefined;
    unbindRelease?.();
    unbindRelease = null;
    targetWindow.removeEventListener('blur', stopWatchingRelease);
    targetWindow.removeEventListener('pagehide', stopWatchingRelease);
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
    targetWindow.removeEventListener('pointerout', onOut, true);
    targetWindow.removeEventListener('pointerdown', onPendingPress, true);
    targetWindow.removeEventListener('touchstart', onTouchStart, true);
    if (consumeRelease && startSession) {
      // Cancellation may happen inside a preceding capture listener for
      // this very release. Keep the existing listener in that dispatch.
      consumeCanceledRelease = true;
      releaseExpiry = targetWindow.setTimeout(stopWatchingRelease, CANCELED_RELEASE_TIMEOUT_MS);
      targetWindow.addEventListener('blur', stopWatchingRelease);
      targetWindow.addEventListener('pagehide', stopWatchingRelease);
      targetWindow.addEventListener('pointerdown', onNewPress, true);
    } else stopWatchingRelease();
    targetWindow.removeEventListener('selectstart', suppress);
    targetWindow.removeEventListener('dragstart', suppressNativeDrag, true);
    shadow?.removeEventListener('dragstart', suppressNativeDrag, true);
    targetWindow.removeEventListener('contextmenu', suppressHoldMenu, true);
    shadow?.removeEventListener('contextmenu', suppressShadowMenu, true);
    targetWindow.removeEventListener('blur', onBlur);
    targetWindow.removeEventListener('pagehide', onPageHide);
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

  const onOut = (e: PointerEvent) => {
    if (!begun && same(e) && e.relatedTarget === null) stop('press left its document');
  };
  const onPendingPress = (e: PointerEvent) => {
    if (!begun && same(e)) stop('new press');
  };
  const crossedThreshold = (e: ClickPoint) =>
    Math.hypot(e.clientX - start.clientX, e.clientY - start.clientY) >= threshold;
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
      if (!crossedThreshold(e)) return;
      trace('dnd', `press on ${nodeId} reached its ${threshold}px drag threshold`);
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
    if (!begun && !hold && crossedThreshold(e)) begin(e.clientX, e.clientY);
    const dragging = ours();
    stop('pointer released');
    if (!dragging && startSession) swallowNextClick(targetWindow, start, e);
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
  const onPageHide = () => cancelPress('drag window left its page');
  const unbindEscape = cancelOnEscape((event) => {
    if (ours()) event.preventDefault();
    cancelPress('escape', true);
  }, targetWindow);
  targetWindow.addEventListener('blur', onBlur);
  targetWindow.addEventListener('pagehide', onPageHide);

  targetWindow.addEventListener('pointermove', onMove, true);
  targetWindow.addEventListener('pointerout', onOut, true);
  targetWindow.addEventListener('pointerdown', onPendingPress, true);
  targetWindow.addEventListener('dragstart', suppressNativeDrag, true);
  shadow?.addEventListener('dragstart', suppressNativeDrag, true);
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
    shadow?.addEventListener('contextmenu', suppressShadowMenu, true);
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
        (other.pointerType === 'touch' ? start.pointerId !== other.pointerId : hold !== null)
      );
    },
  };
}
