import { type ClientPoint, screenDistance } from './space.js';
import { trace } from './trace.js';

/**
 * Cancel a gesture when Escape is pressed anywhere in the window, until the
 * returned function is called. Bound only while a pointer gesture is in
 * flight: the pressed element may not hold focus, so its own key handler
 * would never see the key.
 *
 * @group Drag and drop
 */
export function cancelOnEscape(
  cancel: (event: KeyboardEvent) => void,
  targetWindow: Window | null | undefined = typeof window === 'undefined' ? undefined : window,
): () => void {
  if (!targetWindow) return () => {};
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') cancel(e);
  };
  targetWindow.addEventListener('keydown', onKey, true);
  return () => targetWindow.removeEventListener('keydown', onKey, true);
}

/** The press a {@link startPointerSession} follows. A `PointerEvent` fits.
 *  @group Drag and drop */
export interface PointerPress {
  /** The press origin when supplying metadata instead of the pointerdown event. */
  target?: EventTarget | null | undefined;
  currentTarget?: EventTarget | null | undefined;
  nativeEvent?: PointerEvent | undefined;
  composedPath?: () => EventTarget[];
  pointerId?: number | undefined;
  pointerType?: string | undefined;
  /** The button that went down, as `PointerEvent.button` counts them. The press ends
   *  when this one is let go. Default 0, the primary button; negative means the same. */
  button?: number | undefined;
}

function resolvePress(press: PointerPress): PointerPress {
  const native = press.nativeEvent;
  if (!native) return press;
  return {
    currentTarget: press.currentTarget ?? native.currentTarget,
    target: press.target ?? native.target,
    pointerId: press.pointerId ?? native.pointerId,
    pointerType: press.pointerType ?? native.pointerType,
    button: press.button ?? native.button,
    composedPath: press.composedPath?.bind(press) ?? native.composedPath.bind(native),
  };
}

/** The bit `buttons` holds for a `button`: the two count middle and right in opposite orders. */
const buttonBit = (button: number): number => (button === 1 ? 4 : button === 2 ? 2 : 1 << button);

/** Whether `e` can come from `press`: neither the pointer nor its type says otherwise.
 *  What either side leaves unsaid counts as a match. */
function comesFrom(press: PointerPress, e: PointerEvent): boolean {
  const { pointerId, pointerType } = press;
  if (pointerId !== undefined && e.pointerId !== undefined && e.pointerId !== pointerId)
    return false;
  return !pointerType || !e.pointerType || e.pointerType === pointerType;
}

/** What {@link watchRelease} calls on the watched pointer's release or cancel.
 *  @group Drag and drop */
export interface ReleaseHandlers {
  up(e: PointerEvent): void;
  cancel(e: PointerEvent): void;
}

/**
 * Read one pointer's release and cancel off the window until the returned
 * function is called, so a lost pointer capture cannot strand a gesture.
 * Uses capture by default so a descendant stopping propagation cannot hide
 * the release. Pass `capture: false` to listen during bubbling.
 * Either side not naming a pointer or its type counts as a match; any other
 * pointer's events are ignored.
 *
 * @group Drag and drop
 */
export function watchRelease(
  press: PointerPress,
  on: ReleaseHandlers,
  options?: { capture?: boolean; targetWindow?: Window | null },
): () => void {
  const targetWindow =
    options?.targetWindow === undefined
      ? typeof window === 'undefined'
        ? undefined
        : window
      : options.targetWindow;
  if (!targetWindow) return () => {};
  press = resolvePress(press);
  const capture = options?.capture ?? true;
  const ours = (e: PointerEvent) => {
    if (comesFrom(press, e)) return true;
    trace(
      'dnd',
      `window ${e.type} from ${e.pointerType} pointer ${e.pointerId} ignored (watching ${press.pointerType} pointer ${press.pointerId})`,
    );
    return false;
  };
  const onUp = (e: PointerEvent) => {
    if (ours(e)) on.up(e);
  };
  const onCancel = (e: PointerEvent) => {
    if (ours(e)) on.cancel(e);
  };
  targetWindow.addEventListener('pointerup', onUp, capture);
  targetWindow.addEventListener('pointercancel', onCancel, capture);
  return () => {
    targetWindow.removeEventListener('pointerup', onUp, capture);
    targetWindow.removeEventListener('pointercancel', onCancel, capture);
  };
}

/** Why a {@link startPointerSession} session was canceled.
 *  @group Drag and drop */
export type PointerSessionCancel =
  | 'pointercancel'
  | 'lost pointer capture'
  | 'escape'
  | 'window blur'
  | 'page hidden'
  | 'new pointer press'
  /** The button the session follows, the primary one by default, was found already up. */
  | 'primary button lost';

/** Where a press was let go. A mouse chord can report it as a `mouseup`.
 *  @group Drag and drop */
export type PointerRelease = PointerEvent | MouseEvent;

/** What a {@link startPointerSession} session calls, and what ends it.
 *  @group Drag and drop */
export interface PointerSessionOptions {
  /** The window the press happened in: `element.ownerDocument.defaultView`.
   *  Defaults to the global window; `null` listens to nothing. */
  targetWindow?: Window | null | undefined;
  /** Whether losing the capture {@link PointerSession.capture} took cancels
   *  the session. Default `'cancel'`. */
  onLostCapture?: 'cancel' | 'continue';
  /** Who prevents native drag and text selection in the window and the press and capture shadow roots. Default 'session'. */
  nativeDrag?: 'session' | 'caller';
  move?(e: PointerEvent): void;
  release(e: PointerRelease): void;
  cancel(reason: PointerSessionCancel, e: Event): void;
}

/** One press in flight, from {@link startPointerSession}.
 *  @group Drag and drop */
export interface PointerSession {
  readonly active: boolean;
  /** Capture the pointer to `el` until the session ends. False when the
   *  browser refused; the session follows the window either way. */
  capture(el: Element): boolean;
  /**
   * Stop following the press without calling `release` or `cancel`. The button
   * may still be down: `afterRelease` hears the release that follows, once,
   * unless something shows it is not coming. It may also be passed from inside
   * `cancel`; inside `release` there is none left to hear. Calling `end()` during
   * a pending release wait drops the callback and the listeners.
   */
  end(afterRelease?: (e: PointerRelease) => void): void;
}

const LATE_RELEASE_TIMEOUT_MS = 30_000;
const CLICK_SLOP_PX = 4;

/** Whether two events are near enough to belong to one click. */
export function closeTo(a: ClientPoint, b: ClientPoint): boolean {
  return screenDistance(a, b) <= CLICK_SLOP_PX;
}

/** A mouse chord may release one button without a pointerup. */
function watchMouseUp(
  targetWindow: Window,
  followed: PointerPress,
  button: number,
  release: (event: MouseEvent) => void,
): () => void {
  const bit = buttonBit(button);
  const unbound = followed.pointerId === undefined && !followed.pointerType;
  let pen: PointerEvent | undefined;
  let touched = false;
  let mouseId: number | undefined;
  const observePointer = (event: PointerEvent) => {
    if (event.pointerType === 'mouse') mouseId = event.pointerId;
    if (event.pointerType === 'touch' && event.type === 'pointerup') touched = true;
    if (event.pointerType === 'pen' && event.button === button && !(event.buttons & bit))
      pen = event;
  };
  const onMouseUp = (event: MouseEvent) => {
    if (event.button !== button || (unbound && !event.buttons)) return;
    if (followed.pointerType && followed.pointerType !== 'mouse') return;
    if (followed.pointerId !== undefined && mouseId !== undefined && mouseId !== followed.pointerId)
      return;
    const type = 'pointerType' in event ? event.pointerType : undefined;
    if (type && type !== 'mouse') return;
    const identified = type === 'mouse';
    const capabilities = (
      event as MouseEvent & { sourceCapabilities?: { firesTouchEvents: boolean } }
    ).sourceCapabilities;
    if (capabilities?.firesTouchEvents) return;
    // A legacy touch mouseup may be delayed. Zero buttons is ambiguous once
    // a touch ended, and the real mouse's final release already has pointerup.
    if (!capabilities && !identified && touched && !event.buttons) return;
    if (
      !identified &&
      pen &&
      // A legacy mouseup may omit the buttons the pen still holds.
      (!event.buttons || event.buttons === pen.buttons) &&
      event.timeStamp >= pen.timeStamp &&
      event.timeStamp - pen.timeStamp < 64 &&
      closeTo(event, pen)
    )
      return;
    release(event);
  };
  targetWindow.addEventListener('pointerdown', observePointer, true);
  targetWindow.addEventListener('pointermove', observePointer, true);
  targetWindow.addEventListener('pointerup', observePointer, true);
  targetWindow.addEventListener('mouseup', onMouseUp, true);
  return () => {
    targetWindow.removeEventListener('pointerdown', observePointer, true);
    targetWindow.removeEventListener('pointermove', observePointer, true);
    targetWindow.removeEventListener('pointerup', observePointer, true);
    targetWindow.removeEventListener('mouseup', onMouseUp, true);
  };
}

/**
 * Follow one press from `pointerdown` until it ends, reading everything off
 * the window so an element that moves, unmounts or loses its capture cannot
 * strand the gesture. It ends exactly once, by one of:
 *
 * - `release`: the pointer came up, or a mouse chord let the pressed button go.
 * - `cancel`: Escape, `pointercancel`, a lost capture, the window blurring or
 *   its page going away, the button found already up, or a new press that
 *   shows this one's release was missed.
 * - {@link PointerSession.end}, when the owner stops it.
 *
 * The capture and session listeners are removed before notifying the owner.
 * After Escape or capture loss, release tracking stays available so the cancel
 * callback can register a late release with `end(afterRelease)`.
 *
 * @group Drag and drop
 */
export function startPointerSession(
  press: PointerPress,
  options: PointerSessionOptions,
): PointerSession {
  press = resolvePress(press);
  const { pointerId, pointerType } = press;
  const button = Math.max(0, press.button ?? 0);
  const bit = buttonBit(button);
  const followed: PointerPress = { pointerId, pointerType };
  const bound = pointerId !== undefined || !!pointerType;
  const ours = (e: PointerEvent): boolean => {
    if (!comesFrom(followed, e)) return false;
    if (
      !followed.pointerType &&
      pointerId !== undefined &&
      e.pointerId === pointerId &&
      e.pointerType
    )
      followed.pointerType = e.pointerType;
    return true;
  };
  const targetWindow =
    options.targetWindow === undefined
      ? typeof window === 'undefined'
        ? undefined
        : window
      : options.targetWindow;
  let active = true;
  // Whether the release was heard, or shown not to be coming.
  let settled = false;
  let waiting = true;
  let captured: Element | null = null;
  let captureDocument: Document | undefined;
  let afterRelease: ((e: PointerRelease) => void) | null = null;
  let expiry: number | undefined;

  const guardNative = targetWindow && options.nativeDrag !== 'caller';
  const pressRoots = guardNative ? new Set<ShadowRoot>() : undefined;
  let captureRoots: Set<ShadowRoot> | undefined;
  const refuseNative = (event: Event) => event.preventDefault();
  const guardRoot = (root: ShadowRoot) => {
    root.addEventListener('dragstart', refuseNative, true);
    root.addEventListener('selectstart', refuseNative, true);
  };
  const unguardRoot = (root: ShadowRoot) => {
    root.removeEventListener('dragstart', refuseNative, true);
    root.removeEventListener('selectstart', refuseNative, true);
  };
  const collectRoots = (roots: Set<ShadowRoot>, origin: EventTarget | null | undefined) => {
    if (!origin || !('getRootNode' in origin)) return;
    let root = (origin as Node).getRootNode();
    while (root.nodeType === 11 && 'host' in root) {
      const shadow = root as ShadowRoot;
      roots.add(shadow);
      root = shadow.host.getRootNode();
    }
  };
  if (guardNative && pressRoots) {
    const path = press.composedPath?.();
    if (path) for (const origin of path) collectRoots(pressRoots, origin);
    collectRoots(pressRoots, press.currentTarget);
    collectRoots(pressRoots, press.target);
    for (const root of pressRoots) guardRoot(root);
    targetWindow.addEventListener('dragstart', refuseNative, true);
    targetWindow.addEventListener('selectstart', refuseNative, true);
  }

  const detach = () => {
    if (guardNative && pressRoots) {
      if (captureRoots) {
        for (const root of captureRoots) if (!pressRoots.has(root)) unguardRoot(root);
        captureRoots = undefined;
      }
      for (const root of pressRoots) unguardRoot(root);
      pressRoots.clear();
      targetWindow.removeEventListener('dragstart', refuseNative, true);
      targetWindow.removeEventListener('selectstart', refuseNative, true);
    }
    active = false;
    targetWindow?.removeEventListener('lostpointercapture', onLostCapture, true);
    stopEscape();
    const held = captured;
    watchCapture(null);
    if (held && pointerId !== undefined) {
      try {
        if (held.hasPointerCapture?.(pointerId)) held.releasePointerCapture(pointerId);
      } catch {
        // The browser already ended this pointer.
      }
    }
  };
  // Outlives `detach`, since an ended session can still owe its late release.
  const stopWaiting = () => {
    if (!waiting) return;
    waiting = false;
    afterRelease = null;
    targetWindow?.removeEventListener('pointermove', onMove, true);
    if (expiry !== undefined) targetWindow?.clearTimeout(expiry);
    expiry = undefined;
    stopRelease();
    stopMouseUp?.();
    targetWindow?.removeEventListener('pointerdown', onPress, true);
    targetWindow?.removeEventListener('blur', onBlur);
    targetWindow?.removeEventListener('pagehide', onPageHide);
    targetWindow?.removeEventListener('visibilitychange', onVisibility, true);
  };
  const settle = (call: () => void) => {
    detach();
    if (settled) {
      stopWaiting();
      call();
      return;
    }
    try {
      call();
    } finally {
      if (!afterRelease) stopWaiting();
    }
  };
  const cancel = (reason: PointerSessionCancel, e: Event) => {
    if (!active) {
      stopWaiting();
      return;
    }
    trace('dnd', `pointer ${pointerId} session canceled: ${reason}`);
    // Only these two leave the button down with its release still to come.
    settled = reason !== 'escape' && reason !== 'lost pointer capture';
    settle(() => options.cancel(reason, e));
  };
  const release = (e: PointerRelease) => {
    if (active) {
      settled = true;
      settle(() => options.release(e));
      return;
    }
    const late = afterRelease;
    stopWaiting();
    late?.(e);
  };

  const onMove = (e: PointerEvent) => {
    if (!ours(e)) return;
    const buttoned = e.pointerType === 'mouse' || e.pointerType === 'pen';
    if (buttoned && (e.buttons & bit) === 0 && (bound || e.button === button)) {
      // A move that names the pressed button is a chord letting go of it. One
      // that names none came back from wherever the release went unseen.
      if (e.button === button) release(e);
      else cancel('primary button lost', e);
      return;
    }
    if (active) options.move?.(e);
  };
  const onUp = (e: PointerEvent) => {
    const buttoned = e.pointerType === 'mouse' || e.pointerType === 'pen';
    if (buttoned && e.button >= 0 && e.button !== button) cancel('primary button lost', e);
    else release(e);
  };
  const onLostCapture = (e: PointerEvent) => {
    if (!captured || !ours(e) || options.onLostCapture === 'continue') return;
    // A closed shadow root names its host for an inner element's loss, so the browser
    // is asked first: it still holds a capture that only moved between them.
    if (captured.hasPointerCapture?.(e.pointerId ?? pointerId)) return;
    // Removal can report loss on the document even if the element was reparented meanwhile.
    const target = e.composedPath()[0] ?? e.target;
    if (target !== captured && target !== captureDocument) return;
    cancel('lost pointer capture', e);
  };
  // The window sees only the host of a closed shadow root, so the element listens too.
  const watchCapture = (el: Element | null) => {
    const listener = onLostCapture as EventListener;
    captured?.removeEventListener('lostpointercapture', listener, true);
    captured = el;
    captureDocument = el?.ownerDocument;
    if (targetWindow) captured?.addEventListener('lostpointercapture', listener, true);
  };
  const onPress = (e: PointerEvent) => {
    // A pointer id pressed again was let go, whatever type it has now.
    const again =
      pointerId !== undefined && (e.pointerId === undefined || e.pointerId === pointerId);
    if (again || (e.isPrimary && followed.pointerType && e.pointerType === followed.pointerType)) {
      cancel('new pointer press', e);
    }
  };
  const onBlur = (e: Event) => cancel('window blur', e);
  const onPageHide = (e: Event) => cancel('page hidden', e);
  const onVisibility = (e: Event) => {
    if (targetWindow?.document.visibilityState === 'hidden') onPageHide(e);
  };

  const stopEscape = cancelOnEscape((e) => cancel('escape', e), targetWindow ?? null);
  const stopRelease = watchRelease(
    followed,
    { up: onUp, cancel: (e) => cancel('pointercancel', e) },
    { targetWindow: targetWindow ?? null },
  );
  const couldBeMouse = !followed.pointerType || followed.pointerType === 'mouse';
  const stopMouseUp =
    targetWindow && couldBeMouse ? watchMouseUp(targetWindow, followed, button, release) : null;
  targetWindow?.addEventListener('pointermove', onMove, true);
  targetWindow?.addEventListener('lostpointercapture', onLostCapture, true);
  targetWindow?.addEventListener('pointerdown', onPress, true);
  targetWindow?.addEventListener('blur', onBlur);
  targetWindow?.addEventListener('pagehide', onPageHide);
  // Captured on the window, which sees the document's event without needing its document.
  targetWindow?.addEventListener('visibilitychange', onVisibility, true);

  return {
    get active() {
      return active;
    },
    capture(el) {
      if (!active) return false;
      if (pointerId === undefined) return false;
      try {
        el.setPointerCapture(pointerId);
        if (el.hasPointerCapture?.(pointerId) === false) return false;
      } catch {
        // Detached, or the browser already ended this pointer.
        return false;
      }
      watchCapture(el);
      if (pressRoots) {
        const next = new Set<ShadowRoot>();
        collectRoots(next, el);
        for (const root of next) {
          if (!pressRoots.has(root) && !captureRoots?.has(root)) guardRoot(root);
        }
        if (captureRoots) {
          for (const root of captureRoots) {
            if (!pressRoots.has(root) && !next.has(root)) unguardRoot(root);
          }
        }
        captureRoots = next;
      }
      return true;
    },
    end(after) {
      if (!waiting) return;
      if (active) detach();
      if (after && targetWindow && !settled) {
        afterRelease = after;
        expiry ??= targetWindow.setTimeout(stopWaiting, LATE_RELEASE_TIMEOUT_MS);
      } else stopWaiting();
    },
  };
}
