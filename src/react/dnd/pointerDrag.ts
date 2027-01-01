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
import { closeTo, type PointerRelease, startPointerSession } from '../../gesture-dom.js';
import type { NodeId } from '../../index.js';
import { trace } from '../../index.js';
import { type ClientPoint, screenDistance, screenPoint } from '../../space.js';
import {
  collectShadowRoots,
  composedContains,
  composedParent,
  isElement,
  isNativeModal,
  isOrdinaryInline,
  nativeModalAt,
  renderedChildren,
} from '../../view-dom.js';
import { isVisibleFocusTarget } from '../focus/domFocusAdapter.js';
import { isEditable } from './nativeDrag.js';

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
  /** The pressed grip, when currentTarget is a wrapper around it. */
  modalGrip?: Element;
  /** Claim the touch even where CSS would: the browser read `touch-action` before a newly
   *  discovered grip received its policy. */
  lateTouchGrip?: Element;
  onStop?: () => void;
}

const TOUCH_CLICK_DELAY_MS = 500;

/**
 * Whether the press lands on a `touch-action: none` the browser ignores, because the element
 * that sets it has no box: ordinary inline, or `display: contents`. `grip` is the element that
 * listens for the touch, so a `contents` one never hears it and its swipe scrolls; a `contents`
 * handle inside a listening pane still drags. A scroller reached first keeps its touches.
 */
function boxlessTouchClaim(path: readonly Element[], grip: Element, lateGrip?: Element): boolean {
  for (const element of [...path, grip]) {
    const style = element.ownerDocument.defaultView?.getComputedStyle(element);
    if (!style) return false;
    const boxless = style.display === 'contents' || isOrdinaryInline(element, style);
    if (element === lateGrip) return true;
    if (!lateGrip && style.touchAction === 'none')
      return boxless && !(element === grip && style.display === 'contents');
    if (!boxless && /auto|scroll/.test(`${style.overflowX} ${style.overflowY}`)) return false;
    if (style.touchAction === 'none' && boxless) return true;
  }
  return false;
}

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
  return at < 0 ? null : path.slice(0, at).filter(isElement);
}

/**
 * Check that the captured route still belongs to this grip. An element removed since the press
 * says nothing about who owns it: a grip may replace the icon that was pressed.
 */
export function currentGripPath(path: readonly Element[], grip: Element): Element[] | null {
  if (!grip.isConnected) return null;
  const current: Element[] = [];
  let element = path.find((entry) => entry.isConnected) ?? grip;
  while (element !== grip) {
    current.push(element);
    const parent = element.parentElement;
    const at = path.indexOf(element);
    const captured = at < 0 ? undefined : (path[at + 1] ?? grip);
    const slot =
      element.assignedSlot ??
      (captured?.localName === 'slot' &&
      (captured as HTMLSlotElement).assignedNodes().includes(element)
        ? captured
        : null);
    if (!slot && parent?.shadowRoot) return null;
    if (parent?.localName === 'slot' && (parent as HTMLSlotElement).assignedNodes().length)
      return null;
    // A closed host does not expose its slot. An unslotted light child has no rendered box.
    if (
      !slot &&
      parent &&
      typeof element.ownerDocument.elementFromPoint === 'function' &&
      !element.getClientRects().length
    ) {
      const display = element.ownerDocument.defaultView?.getComputedStyle(element).display;
      if (display !== 'none' && display !== 'contents') return null;
    }
    const next = slot ?? composedParent(element);
    if (!next) return null;
    element = next;
  }
  return current;
}

/**
 * A grip can supply its own box after replacing the pressed icon. A boxless grip instead
 * can also use visible content currently rendered under it. Ancestors do not count.
 */
export function gripShows(path: readonly Element[], grip: Element): boolean {
  if (isVisibleFocusTarget(grip)) return true;
  for (const element of path) {
    if (element === grip) break;
    if (element.isConnected && isVisibleFocusTarget(element)) return true;
  }
  return renderedGripContent(grip);
}

function renderedGripContent(holder: Element): boolean {
  const view = holder.ownerDocument.defaultView;
  if (view?.getComputedStyle(holder).display !== 'contents') return false;
  for (const node of renderedChildren(holder)) {
    if (node.nodeType === 1) {
      const child = node as Element;
      if (isVisibleFocusTarget(child) || renderedGripContent(child)) return true;
    }
    if (node.nodeType !== 3 || !node.textContent?.trim() || !isVisibleFocusTarget(holder, true))
      continue;
    const range = holder.ownerDocument.createRange();
    range.selectNodeContents(node);
    if (range.getClientRects?.().length) return true;
  }
  return false;
}

/**
 * Whether a modal has opened over a pressed grip since the press. It makes the grip inert, and
 * no attribute says so. The grip was interactive when pressed, so any such modal that does not
 * hold the grip is over it.
 */
function watchModals(
  grip: Element,
  at: ClientPoint,
  pressed: Element | undefined,
  fallback: Element,
) {
  const doc = grip.ownerDocument;
  const view = doc.defaultView;
  const viewport = () => ({
    w: doc.documentElement.clientWidth || view?.innerWidth || 0,
    h: doc.documentElement.clientHeight || view?.innerHeight || 0,
  });
  // A closed-root backdrop can retarget every viewport hit to its host.
  const cornerHost = (root: Document | ShadowRoot, w: number, h: number) => {
    if (!root.elementFromPoint || !w || !h) return undefined;
    const hit = root.elementFromPoint(0, 0);
    return hit &&
      !hitsGrip(hit) &&
      root.elementFromPoint(w - 1, 0) === hit &&
      root.elementFromPoint(0, h - 1) === hit &&
      root.elementFromPoint(w - 1, h - 1) === hit
      ? hit
      : undefined;
  };
  const hitsGrip = (hit: Element | null | undefined) => !!hit && composedContains(grip, hit);
  const rootsAroundGrip = () => {
    const roots = new Set<Document | ShadowRoot>([grip.ownerDocument]);
    for (let element: Element | null = grip; element; element = composedParent(element)) {
      const root = element.getRootNode();
      if ('host' in root) roots.add(root as ShadowRoot);
    }
    return roots;
  };
  let pressBox = grip.getBoundingClientRect();
  const fallbackBox = fallback === grip ? pressBox : fallback.getBoundingClientRect();
  const pressedBox = pressed?.getBoundingClientRect();
  const baseline = new Map<
    Document | ShadowRoot,
    { host?: Element; proven: boolean; stack: boolean }
  >();
  const initial = viewport();
  for (const root of rootsAroundGrip()) {
    if (!root.elementFromPoint) continue;
    const stack = root.elementsFromPoint?.(at.clientX, at.clientY).some(hitsGrip) ?? false;
    const host = cornerHost(root, initial.w, initial.h);
    baseline.set(root, {
      ...(host ? { host } : {}),
      proven: stack || hitsGrip(root.elementFromPoint(at.clientX, at.clientY)),
      stack,
    });
  }
  const pressPoint = () => {
    const { w, h } = viewport();
    const usePressed = pressed?.isConnected && pressedBox;
    const now = (usePressed ? pressed : grip)!.getBoundingClientRect();
    const then = usePressed || pressBox;
    const x = at.clientX + now.x - then.x;
    const y = at.clientY + now.y - then.y;
    return x >= 0 && x < w && y >= 0 && y < h ? { x, y } : undefined;
  };
  const closedModalAt = (
    root: Document | ShadowRoot,
    point: { x: number; y: number } | undefined,
  ) => {
    const { w, h } = viewport();
    const host = cornerHost(root, w, h);
    if (!host) return false;
    const prior = baseline.get(root);
    const hit = point && root.elementFromPoint?.(point.x, point.y);
    if (prior?.stack) return hit === host && host !== prior.host;
    if (!composedContains(host, grip)) return false;
    if (prior?.proven) {
      if (hitsGrip(hit)) return false;
      if (hit === host) return true;
    }
    return host !== prior?.host;
  };
  const elsewhere = function* (roots: Iterable<Document | ShadowRoot>) {
    for (const root of roots) {
      for (const dialog of root.querySelectorAll('dialog[open]'))
        if (isNativeModal(dialog) && !composedContains(dialog, grip)) yield dialog;
    }
  };
  let around: Element | null = grip;
  while (around && !isNativeModal(around)) around = composedParent(around);
  // A grip hit at press time can have a rear modal even when its slot is closed.
  const reachable = around || [...baseline.values()].some(({ stack }) => stack);
  const behind = new Set(reachable ? elsewhere(rootsAroundGrip()) : []);
  const Observer = grip.ownerDocument.defaultView?.MutationObserver;
  const forgetReopened = (changes: MutationRecord[]) => {
    for (const change of changes)
      if (change.oldValue === null) behind.delete(change.target as Element);
  };
  const observer = behind.size && Observer ? new Observer(forgetReopened) : undefined;
  for (const modal of behind)
    observer?.observe(modal, { attributeFilter: ['open'], attributeOldValue: true });
  return {
    blocks() {
      if (!grip.isConnected) {
        grip = fallback;
        pressBox = fallbackBox;
      }
      if (observer) forgetReopened(observer.takeRecords());
      const roots = rootsAroundGrip();
      const shadows = new Map<Element, ShadowRoot>();
      for (const root of roots) if ('host' in root) shadows.set(root.host, root);
      const front = nativeModalAt(grip.ownerDocument, at.clientX, at.clientY, (host) =>
        shadows.get(host),
      );
      const point = pressPoint();
      const ownRoot = grip.getRootNode() as Document | ShadowRoot;
      const inStack =
        point !== undefined &&
        [...roots].some((root) => root.elementsFromPoint?.(point.x, point.y).some(hitsGrip));
      const directHit = point && hitsGrip(ownRoot.elementFromPoint?.(point.x, point.y));
      if (front && !composedContains(front, grip) && !(inStack && behind.has(front))) return true;
      for (const root of roots) {
        if (!inStack && !directHit && closedModalAt(root, point)) return true;
        // Some roots provide their own hit test without a document-level hit.
        const local =
          !front && root !== grip.ownerDocument
            ? nativeModalAt(root, at.clientX, at.clientY)
            : undefined;
        if (local && !composedContains(local, grip) && !(inStack && behind.has(local))) return true;
      }
      for (const modal of elsewhere(roots)) if (!behind.has(modal)) return true;
      return false;
    },
    dispose: () => observer?.disconnect(),
  };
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

/** A pointer that may make a click of its own after the drag's release. */
interface LaterTap {
  id: number;
  touch: boolean;
  at: ClientPoint;
  /** Its touch events. Preventing any one of them stops the tap's click. */
  touches: TouchEvent[];
}

/**
 * Stop the click a drag's release makes, which can arrive later on touch browsers. A touch whose
 * `touchend` is prevented makes none. Watching for the click itself has to guess which pointer
 * an unlabeled one came from, so that is left to a release with no `touchend` to prevent.
 */
function swallowNextClick(
  targetWindow: Window,
  start: PressStart,
  point: ClientPoint,
  touchId: number | undefined,
): void {
  const touch = start.pointerType === 'touch';
  const laterPresses = new Map<number, LaterTap>();
  const laterReleases: LaterTap[] = [];
  const dispose = () => {
    targetWindow.clearTimeout(expiry);
    targetWindow.removeEventListener('click', swallow, true);
    targetWindow.removeEventListener('pointerdown', onPress, true);
    targetWindow.removeEventListener('pointerup', onRelease, true);
    targetWindow.removeEventListener('pointercancel', onRelease, true);
    targetWindow.removeEventListener('touchstart', onTouch, true);
    targetWindow.removeEventListener('touchend', onTouch, true);
    targetWindow.removeEventListener('touchend', onOwnTouchEnd, true);
    targetWindow.removeEventListener('blur', dispose);
  };
  // `touchend` follows the `pointerup` this runs in.
  const onOwnTouchEnd = (event: TouchEvent) => {
    const ours = Array.from(event.changedTouches ?? []).some((t) => t.identifier === touchId);
    if (!ours || !event.cancelable) return;
    event.preventDefault();
    trace('dnd', `touch ${touchId} ended its drag — its click is prevented`);
    dispose();
  };
  const onPress = (event: PointerEvent) => {
    if (event.pointerId === start.pointerId) dispose();
    else if (touch)
      laterPresses.set(event.pointerId, {
        id: event.pointerId,
        touch: event.pointerType === 'touch',
        at: event,
        touches: [],
      });
  };
  const onRelease = (event: PointerEvent) => {
    const tap = laterPresses.get(event.pointerId);
    laterPresses.delete(event.pointerId);
    if (event.pointerId === start.pointerId || event.type !== 'pointerup' || !closeTo(event, point))
      return;
    laterReleases.push({
      id: event.pointerId,
      touch: event.pointerType === 'touch',
      at: event,
      touches: tap?.touches ?? [],
    });
  };
  // Each touch event follows its pointer event, at the same position.
  const onTouch = (event: TouchEvent) => {
    const taps = event.type === 'touchstart' ? [...laterPresses.values()] : laterReleases;
    for (const touch of Array.from(event.changedTouches ?? [])) {
      for (let i = taps.length - 1; i >= 0; i--) {
        const tap = taps[i];
        if (!tap?.touch || !closeTo(touch, tap.at)) continue;
        tap.touches.push(event);
        break;
      }
    }
  };
  const swallow = (event: MouseEvent) => {
    if (event.detail === 0) return;
    if (!closeTo(event, point)) return;
    const pointerId = 'pointerId' in event ? event.pointerId : undefined;
    const capabilities = (
      event as MouseEvent & { sourceCapabilities?: { firesTouchEvents: boolean } }
    ).sourceCapabilities;
    const later = laterReleases.findIndex((release) =>
      pointerId !== undefined
        ? release.id === pointerId
        : (!capabilities || release.touch === capabilities.firesTouchEvents) &&
          // Read now: the app's own listeners run after ours.
          !release.touches.some((event) => event.defaultPrevented),
    );
    if (later >= 0) {
      laterReleases.splice(later, 1);
      return;
    }
    if (pointerId !== undefined && pointerId !== start.pointerId) return;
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
  if (touch) {
    targetWindow.addEventListener('pointerup', onRelease, true);
    targetWindow.addEventListener('pointercancel', onRelease, true);
    targetWindow.addEventListener('touchstart', onTouch, { capture: true, passive: true });
    targetWindow.addEventListener('touchend', onTouch, { capture: true, passive: true });
  }
  if (touchId !== undefined)
    targetWindow.addEventListener('touchend', onOwnTouchEnd, { capture: true, passive: false });
  targetWindow.addEventListener('blur', dispose);
}

export interface TrackedPress {
  readonly touch: boolean;
  dispose(): void;
  /** Whether this press is still undecided and `other` comes from another pointer. */
  blocks(other: PressStart): boolean;
}

const pendingPresses = new WeakMap<DragController, Set<TrackedPress>>();

/** A press that may yet drag keeps its claim until its own pointer ends it. */
export function blockedByPendingPress(controller: DragController, start: PressStart): boolean {
  return [...(pendingPresses.get(controller) ?? [])].some((press) => press.blocks(start));
}

export function replaceTrackedPress(
  owner: { current: TrackedPress | null },
  ...[controller, id, start, threshold, options]: Parameters<typeof trackPress>
): void {
  owner.current?.dispose();
  let next: TrackedPress | undefined;
  let stopped = false;
  next = trackPress(controller, id, start, threshold, {
    ...options,
    onStop: () => {
      stopped = true;
      if (owner.current === next) owner.current = null;
    },
  });
  owner.current = stopped ? null : next;
}

const activePointers = new WeakMap<
  Window,
  { owners: number; paths: Map<number, EventTarget[]>; dispose: () => void }
>();

/** Record presses even before a grip starts tracking its own pointer. */
export function retainPointerPresses(view: Window): () => void {
  let tracking = activePointers.get(view);
  if (!tracking) {
    const paths = new Map<number, EventTarget[]>();
    const remember = (event: PointerEvent) => paths.set(event.pointerId, event.composedPath());
    const forget = (event: PointerEvent) => paths.delete(event.pointerId);
    const clear = () => paths.clear();
    view.addEventListener('pointerdown', remember, true);
    view.addEventListener('pointerup', forget, true);
    view.addEventListener('pointercancel', forget, true);
    view.addEventListener('blur', clear);
    tracking = {
      paths,
      owners: 0,
      dispose: () => {
        view.removeEventListener('pointerdown', remember, true);
        view.removeEventListener('pointerup', forget, true);
        view.removeEventListener('pointercancel', forget, true);
        view.removeEventListener('blur', clear);
        paths.clear();
      },
    };
    activePointers.set(view, tracking);
  }
  tracking.owners++;
  return () => {
    if (--tracking.owners === 0) {
      tracking.dispose();
      activePointers.delete(view);
    }
  };
}

/** Retain press tracking in the document where this grip mounts. */
export function retainGripPresses(grip: Element | null): (() => void) | undefined {
  const view = grip?.ownerDocument.defaultView;
  return view ? retainPointerPresses(view) : undefined;
}

export function bindGripPresses(bind: typeof retainGripPresses): typeof retainGripPresses {
  return (grip) => {
    const release = retainGripPresses(grip);
    const unbind = bind(grip);
    return () => {
      unbind?.();
      release?.();
    };
  };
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
  const touch = start.pointerType === 'touch';
  if (!targetWindow) return { touch, dispose() {}, blocks: () => false };
  const captureTarget = targetWindow.document.documentElement;
  const grip = start.currentTarget;
  const target = start.target;
  // What the press began on, or the grip once that has been replaced.
  const pressed = () => (target && 'isConnected' in target && !target.isConnected ? grip : target);
  const modalGrip = options?.modalGrip ?? grip;
  const underModal = modalGrip && watchModals(modalGrip, start, start.path?.[0], grip ?? modalGrip);
  const eligible = () => options?.canBegin?.() !== false && !underModal?.blocks();
  const shadows = new Set<ShadowRoot>();
  collectShadowRoots(shadows, grip);
  collectShadowRoots(shadows, target);
  if (start.path) for (const origin of start.path) collectShadowRoots(shadows, origin);
  let begun = false;
  let startSession: CollapseDrag | null = null;
  let stopped = false;
  let hold: TouchHold | null = null;
  let unbindState: (() => void) | null = null;
  let releaseGuard: (() => void) | null = null;
  let releaseClaim: (() => void) | null = null;
  let touchId: number | undefined;
  let heldAt: ClientPoint = start;
  const pending = pendingPresses.get(controller) ?? new Set<TrackedPress>();
  pendingPresses.set(controller, pending);
  const tracked: TrackedPress = {
    touch,
    dispose() {
      // An active drag still belongs to the controller after its grip unmounts.
      if (!startSession) stop('press owner unmounted');
    },
    blocks(other) {
      return !stopped && !begun && start.pointerId !== other.pointerId;
    },
  };
  pending.add(tracked);
  const editable = grip && isEditable(start.path ?? [], grip);
  let releasePresses = grip ? retainPointerPresses(targetWindow) : undefined;
  const stopTrackingOtherPointers = () => {
    releasePresses?.();
    releasePresses = undefined;
  };
  const eventElement = (event: Event) => {
    const source = event.composedPath()[0] ?? event.target;
    return source && 'nodeType' in source && source.nodeType === 3
      ? (source as Text).parentElement
      : source;
  };
  const anotherPointer = (target: EventTarget | null) => {
    if (!grip || !isElement(target)) return false;
    const paths = activePointers.get(targetWindow)?.paths;
    if (paths) {
      for (const [id, path] of paths) {
        if (id !== start.pointerId && path.includes(target)) return true;
      }
    }
    return false;
  };
  const suppressSelection = (event: Event) => {
    if (begun || (!editable && !anotherPointer(eventElement(event)) && eligible()))
      event.preventDefault();
  };
  const suppressNativeDrag = (event: Event) => {
    if (begun) {
      event.preventDefault();
      return;
    }
    const target = eventElement(event);
    if (!grip || !isElement(target) || anotherPointer(target) || !eligible()) return;
    if (start.pointerType === 'mouse' || start.pointerType === 'pen') {
      event.preventDefault();
      return;
    }
    const from = pressed();
    const origin = isElement(from) ? from : grip;
    if (
      origin !== target &&
      target !== grip &&
      !start.path?.includes(target) &&
      !event.composedPath().includes(origin) &&
      !insideGrip(origin, target) &&
      !insideGrip(target, origin)
    )
      return;
    event.preventDefault();
  };
  const suppressHoldMenu = (e: MouseEvent) => {
    if ('pointerId' in e && typeof e.pointerId === 'number' && e.pointerId < 0) return;
    if (!begun && !eligible()) return;
    if (!begun) {
      const path = e.composedPath();
      const target = path[0] ?? e.target;
      const owner = pressed() ?? grip;
      if (
        !target ||
        !('nodeType' in target) ||
        !owner ||
        !('nodeType' in owner) ||
        !(path.includes(owner) || (owner as Node).contains(target as Node))
      ) {
        return;
      }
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
        screenDistance(e, heldAt) > (options?.touchHold?.slop ?? TOUCH_HOLD_SLOP)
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
    // initiating press coordinates is this press's.
    const touch = Array.from(event.changedTouches ?? []).find(
      (touch) => screenDistance(touch, start) < 1,
    );
    if (!touch) return;
    touchId = touch.identifier;
    if (
      !options?.touchHold &&
      grip &&
      boxlessTouchClaim(start.path ?? [], grip, options?.lateTouchGrip)
    ) {
      trace('dnd', `press on ${nodeId} claims touch ${touchId} from scrolling`);
      releaseClaim = claimTouchMovesFor(targetWindow, touchId);
    }
    targetWindow.removeEventListener('touchstart', onTouchStart, true);
  };

  // Started before even an immediate drag begins, so this handles the release
  // and consumes the click before the controller's own session.
  const session = startPointerSession(start, {
    targetWindow,
    nativeDrag: 'caller',
    move: (e) => onMove(e),
    release: (e) => onUp(e),
    cancel: (reason, e) => {
      if (reason === 'escape' && ours()) e.preventDefault();
      cancelPress(reason, reason === 'escape' || reason === 'lost pointer capture');
    },
  });

  const same = (e: PointerEvent) =>
    e.pointerId === undefined || start.pointerId === undefined || e.pointerId === start.pointerId;
  const ours = () => !stopped && begun && controller.collapseDrag() === startSession;

  const hoverAt = (at: ClientPoint) => {
    const { x, y } = screenPoint(at);
    controller.updateHoverByPoint(x, y);
  };
  const begin = (at: ClientPoint): boolean => {
    if (stopped || controller.state() || !eligible()) return false;
    const accepted = controller.tryBegin(nodeId, {
      cursor: screenPoint(at),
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
    stopTrackingOtherPointers();
    underModal?.dispose();
    pending.delete(tracked);
    unbindState = controller.subscribe(() => {
      if (controller.collapseDrag() !== startSession) stop('drag ended', true);
    });
    targetWindow.getSelection?.()?.removeAllRanges();
    // A stable element keeps sending events to this document after the
    // original grip moves or unmounts, across iframe boundaries too.
    session.capture(captureTarget);
    return true;
  };

  const stop = (reason: string, consumeRelease = false) => {
    if (stopped) return;
    stopped = true;
    stopTrackingOtherPointers();
    underModal?.dispose();
    pending.delete(tracked);
    options?.onStop?.();
    hold?.cancel(reason);
    unbindState?.();
    unbindState = null;
    targetWindow.removeEventListener('pointerout', onOut, true);
    targetWindow.removeEventListener('touchstart', onTouchStart, true);
    // A drag that ended early still has its button down, and the click its
    // release makes is not one the user meant.
    session.end(
      consumeRelease && startSession
        ? (e) => swallowNextClick(targetWindow, start, e, touchId)
        : undefined,
    );
    targetWindow.removeEventListener('selectstart', suppressSelection, true);
    for (const shadow of shadows)
      shadow.removeEventListener('selectstart', suppressSelection, true);
    targetWindow.removeEventListener('dragstart', suppressNativeDrag, true);
    for (const shadow of shadows) shadow.removeEventListener('dragstart', suppressNativeDrag, true);
    targetWindow.removeEventListener('contextmenu', suppressHoldMenu, true);
    for (const shadow of shadows)
      shadow.removeEventListener('contextmenu', suppressShadowMenu, true);
    releaseClaim?.();
    releaseClaim = null;
    releaseGuard?.();
    releaseGuard = null;
  };

  const onOut = (e: PointerEvent) => {
    if (!begun && same(e) && e.relatedTarget === null) stop('press left its document');
  };
  const crossedThreshold = (e: ClientPoint) => screenDistance(e, start) >= threshold;
  const onMove = (e: PointerEvent) => {
    if (stopped) return;
    if (hold) {
      heldAt = e;
      const { x, y } = screenPoint(e);
      if (!hold.move(x, y)) stop('left to scroll');
      if (!begun) return;
    } else if (!begun) {
      if (!crossedThreshold(e)) return;
      trace('dnd', `press on ${nodeId} reached its ${threshold}px drag threshold`);
      if (!begin(e)) {
        stop('drag was refused', true);
        return;
      }
    }
    // Escape, or anything else, may have ended the drag under us.
    if (!ours()) {
      stop('drag ended');
      return;
    }
    hoverAt(e);
  };

  const onUp = (e: PointerRelease) => {
    let dragging: boolean;
    try {
      if (!begun && !hold && crossedThreshold(e)) begin(e);
      dragging = ours();
    } finally {
      stop('pointer released');
    }
    if (!dragging && startSession) swallowNextClick(targetWindow, start, e, touchId);
    if (!begun) {
      if (!hold) trace('dnd', `press on ${nodeId} released under the threshold — left as a click`);
      return;
    }
    if (!dragging) return;
    const at = screenPoint(e);
    trace('dnd', `pointerUp at (${at.x},${at.y}) — dispatching drop`);
    swallowNextClick(targetWindow, start, e, touchId);
    controller.drop(at);
  };
  const cancelPress = (reason: string, consumeRelease = false) => {
    const dragging = ours();
    stop(reason, consumeRelease);
    if (dragging) controller.cancel(reason === 'escape' ? 'escape' : 'outside');
  };
  targetWindow.addEventListener('pointerout', onOut, true);
  targetWindow.addEventListener('selectstart', suppressSelection, true);
  for (const shadow of shadows) shadow.addEventListener('selectstart', suppressSelection, true);
  targetWindow.addEventListener('dragstart', suppressNativeDrag, true);
  for (const shadow of shadows) shadow.addEventListener('dragstart', suppressNativeDrag, true);
  if (start.pointerType === 'touch') {
    targetWindow.addEventListener('touchstart', onTouchStart, { capture: true, passive: true });
  }
  if (options?.touchHold && start.pointerType === 'touch') {
    const { x, y } = screenPoint(start);
    hold = startTouchHold(
      x,
      y,
      () => {
        if (!begin(heldAt)) {
          stop('drag was refused', true);
          return;
        }
        releaseClaim = claimTouchMovesFor(targetWindow, touchId);
        hoverAt(heldAt);
      },
      { ...options.touchHold, label: String(nodeId) },
    );
    releaseGuard = retainTouchMoveGuardFor(targetWindow);
    // A long press is the browser's context menu gesture too.
    targetWindow.addEventListener('contextmenu', suppressHoldMenu, true);
    for (const shadow of shadows) shadow.addEventListener('contextmenu', suppressShadowMenu, true);
  } else if (threshold <= 0) {
    if (begin(start)) hoverAt(start);
    else stop('drag was refused', true);
  }
  return tracked;
}
