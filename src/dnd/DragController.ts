import { bodyClips, containsPaint, documentViewport, overflowOf } from '../clip-box.js';
import type { CollapseDrag } from '../collapse.js';
import {
  type AcceptPolicy,
  type ChildOrderCommit,
  type DragCancelReason,
  DragEngine,
  type DragEngineOptions,
  type DragState,
  type FrameScheduler,
  type StrategyLookup,
} from '../drag-engine/index.js';
import { mergedTarget } from '../drag-engine/targets.js';
import {
  type DropTarget,
  type DropTargetRegistration,
  type TargetClip,
  withDropScope,
} from '../drag-engine/types.js';
import {
  dropRect,
  elementBorder,
  elementFrame,
  holdingAncestors,
  screenRectOf,
} from '../element-frame.js';
import { type PointerSession, startPointerSession } from '../gesture-dom.js';
import type { Size } from '../layout-types.js';
import type { NodeId } from '../node.js';
import type { PreviewOutcome } from '../preview-outcome.js';
import { sameConfig } from '../same-config.js';
import {
  onScreenDelta,
  type ScreenPoint,
  type ScreenPointInput,
  type ScreenRect,
  screenPoint,
} from '../space.js';
import type { Store } from '../store/index.js';
import { trace } from '../trace.js';
import {
  availableDropElement,
  collectShadowRoots,
  composedParent,
  contentBoxSize,
  isNativeModal,
  isTopLayer,
  nativeModalAt,
  svgLayoutExtent,
  transformedBounds,
} from '../view-dom.js';
import type { DropIntent, SplitPreviewMode } from './dropIntent.js';
import type { EdgeScrollOptions } from './edgeScroll.js';
import { topmostAt } from './paint-stack.js';

export type {
  ChildOrderChange,
  ChildOrderCommit,
  DragCancelReason,
  DragState,
  DropTarget,
  FrameScheduler,
  StrategyLookup,
} from '../drag-engine/index.js';

/**
 * How one element behaves as a drop target: which container it stands for,
 * which restructuring drops it permits, and any overrides of the built-in
 * hit-test and acceptance rules.
 */
export interface DropTargetOptions {
  /** Map cursor (viewport coords) → prospective insertion index (0-based).
   *  Return undefined to leave `insertIndex` unset. */
  getInsertionIndex?: (point: ScreenPoint) => number | undefined;
  /** Map cursor → what kind of drop it is asking for. Takes precedence over
   *  `getInsertionIndex`. */
  getDropIntent?: (point: ScreenPoint) => DropIntent | undefined;
  /** This target resolves `split` intents; see {@link DropTarget.splits}. */
  splits?: boolean;
  /** Gives a point up to an enclosing split; see {@link DropTarget.cedes}. */
  cedes?: (point: ScreenPoint) => boolean;
  /** @internal The handoff belongs to this registration's resolver. */
  cedesWithResolver?: boolean;
  /** @internal Undisplaced body sizes in this view. */
  drawnPlacements?: (() => ReadonlyMap<NodeId, Size> | undefined) | undefined;
  /** @internal See {@link DropTarget.childPoints}. */
  childPoints?: DropTarget['childPoints'];
  /**
   * The element that scrolls this target's content — the wrapper carrying
   * `overflow: auto`. Dragging toward its edge scrolls it. If this wrapper
   * contains the target, its viewport also clips the target's hit bounds.
   */
  scrollEl?: Element | null | (() => Element | null);
  /** Ramp shape for that scrolling. See `edgeScrollDelta`. */
  edgeScroll?: EdgeScrollOptions | undefined;
  /** Overrides `strategy.canAccept` for this target. See `DropTarget.acceptPolicy`. */
  acceptPolicy?: AcceptPolicy;
}

function pageClipFor(el: Element, style?: CSSStyleDeclaration): ScreenRect | undefined {
  const document = el.ownerDocument;
  if (document?.scrollingElement !== el) return undefined;
  const view = document.defaultView;
  if (el === document.body && view && bodyClips(el, style ?? view.getComputedStyle(el), view))
    return undefined;
  return documentViewport(document);
}

function clientViewport(el: Element): ScreenRect {
  const page = pageClipFor(el);
  if (page) return page;
  return elementFrame(el).client;
}

function overflowClipEdge(
  parent: Element,
  style: CSSStyleDeclaration,
  { box, frame }: ReturnType<typeof elementBorder>,
) {
  const tokens = (style.getPropertyValue?.('overflow-clip-margin') ?? '').split(/\s+/);
  const px = (size: string) => Number.parseFloat(size) || 0;
  const margin = px(tokens.find((token) => token.endsWith('px')) ?? '');
  if (tokens.includes('border-box')) {
    // Growing the local border box expands its screen bounds by the same
    // projected margin on each opposite edge.
    const { x, y, w, h } = transformedBounds(frame, {
      x: -margin,
      y: -margin,
      w: 2 * margin,
      h: 2 * margin,
    });
    return { x: box.x + x, y: box.y + y, w: box.w + w, h: box.h + h };
  }
  const content = tokens.includes('content-box');
  const left = content ? px(style.paddingLeft) : 0;
  const right = content ? px(style.paddingRight) : 0;
  const top = content ? px(style.paddingTop) : 0;
  const bottom = content ? px(style.paddingBottom) : 0;
  const page = pageClipFor(parent, style);
  if (page) {
    // The page scroller clips against the viewport in screen space.
    const { a, d } = frame;
    return {
      x: page.x + ((a < 0 ? right : left) - margin) * Math.abs(a),
      y: page.y + ((d < 0 ? bottom : top) - margin) * Math.abs(d),
      w: page.w + (2 * margin - left - right) * Math.abs(a),
      h: page.h + (2 * margin - top - bottom) * Math.abs(d),
    };
  }
  const { x, y, w, h } = transformedBounds(frame, {
    x: (parent.clientLeft ?? 0) + left - margin,
    y: (parent.clientTop ?? 0) + top - margin,
    w: Math.max(0, (parent.clientWidth ?? 0) - left - right) + 2 * margin,
    h: Math.max(0, (parent.clientHeight ?? 0) - top - bottom) + 2 * margin,
  });
  return { x: frame.x + x, y: frame.y + y, w, h };
}

function targetBounds(el: Element, scrollEl: Element | null | undefined, rect: DOMRect) {
  const bounds = { ...screenRectOf(rect) };
  const drawn = eachClip(el, scrollEl, (axis, viewport) => {
    const size = axis === 'x' ? 'w' : 'h';
    const start = Math.max(bounds[axis], viewport[axis]);
    bounds[size] = Math.min(bounds[axis] + bounds[size], viewport[axis] + viewport[size]) - start;
    bounds[axis] = start;
  });
  return drawn && bounds.w > 0 && bounds.h > 0 ? bounds : null;
}

/** The clips `targetBounds` applies, each with the pane whose movement carries its box. */
function targetClips(
  el: Element,
  scrollEl: Element | null | undefined,
  viewOf: (pane: NodeId, box: Element) => DropTarget | undefined,
): TargetClip[] | null {
  const clips: TargetClip[] = [];
  const drawn = eachClip(el, scrollEl, (axis, viewport, box) => {
    const start = viewport[axis];
    const end = start + viewport[axis === 'x' ? 'w' : 'h'];
    const within = box && paneHolding(box);
    clips.push({
      axis,
      start,
      end,
      within,
      withinView: within && box ? viewOf(within, box) : undefined,
    });
  });
  return drawn ? clips : null;
}

/** The nearest pane `el` is drawn in, or is. */
function paneHolding(el: Element): NodeId | undefined {
  for (let node: Element | null = el; node; node = composedParent(node)) {
    const id =
      node.getAttribute?.('data-placement-box') ?? node.getAttribute?.('data-node') ?? undefined;
    if (id !== undefined) return id as NodeId;
  }
  return undefined;
}

/** Hand `clip` everything that cuts `el` off, with the box that does it, or none
 *  for the page. False when an ancestor leaves `el` undrawn. */
function eachClip(
  el: Element,
  scrollEl: Element | null | undefined,
  clip: (axis: 'x' | 'y', viewport: Pick<ScreenRect, 'x' | 'y' | 'w' | 'h'>, box?: Element) => void,
): boolean {
  const clipViewport = (parent: Element) => {
    const viewport = clientViewport(parent);
    clip('x', viewport, parent);
    clip('y', viewport, parent);
  };
  const view = el.ownerDocument?.defaultView;
  const page = documentViewport(el.ownerDocument);
  if (page) {
    clip('x', page);
    clip('y', page);
  }
  if (scrollEl && (scrollEl === el || (!view && containsElement(scrollEl, el))))
    clipViewport(scrollEl);
  for (const { element: parent, style, holds, aboveTopLayer } of holdingAncestors(el)) {
    if (style.display === 'none' || style.contentVisibility === 'hidden') return false;
    if (parent === scrollEl && !aboveTopLayer) {
      clipViewport(parent);
      continue;
    }
    // A positioned pane can escape implicit overflow clips below its containing block.
    if (!holds) continue;
    if (
      parent === el.ownerDocument.documentElement ||
      (view && parent === el.ownerDocument.body && !bodyClips(parent, style, view)) ||
      (style.display === 'inline' && parent.namespaceURI !== 'http://www.w3.org/2000/svg')
    )
      continue;
    const paint = containsPaint(style);
    const x = overflowOf(style, 'x');
    const y = overflowOf(style, 'y');
    if (x === 'visible' && y === 'visible' && !paint) continue;
    const border = x === 'clip' || y === 'clip' ? elementBorder(parent) : undefined;
    const edge = border && overflowClipEdge(parent, style, border);
    const clipsViewport =
      (x !== 'clip' && (x !== 'visible' || paint)) || (y !== 'clip' && (y !== 'visible' || paint));
    // A quirks-mode body that clips as its own box is not the page scroller here.
    const pageClip = pageClipFor(parent, style);
    const frame = clipsViewport && !pageClip ? elementFrame(parent) : undefined;
    const viewport = clipsViewport ? (pageClip ?? frame?.client) : undefined;
    const horizontal = x === 'clip' ? edge : x !== 'visible' || paint ? viewport : undefined;
    const vertical = y === 'clip' ? edge : y !== 'visible' || paint ? viewport : undefined;
    const matrix = border?.frame ?? frame?.matrix;
    if (pageClip || !matrix) {
      if (horizontal) clip('x', horizontal, parent);
      if (vertical) clip('y', vertical, parent);
      continue;
    }
    const { a, b, c, d } = matrix;
    const epsilon = 1e-10;
    if (Math.abs(a) < epsilon && Math.abs(d) < epsilon) {
      if (horizontal) clip('y', horizontal, parent);
      if (vertical) clip('x', vertical, parent);
    } else {
      if (horizontal && (vertical || Math.abs(c) < epsilon)) clip('x', horizontal, parent);
      if (vertical && (horizontal || Math.abs(b) < epsilon)) clip('y', vertical, parent);
    }
  }
  return true;
}

function containsElement(parent: Element, el: Element): boolean {
  if (parent.contains?.(el)) return true;
  for (let child: Element | null = el; child; child = composedParent(child)) {
    if (child === parent) return true;
  }
  return false;
}

/** Whether a scroller sits above the top layer that carries the target. */
function behindTopLayer(box: Element, target: Element): boolean {
  for (let el: Element | null = target; el && el !== box; el = composedParent(el)) {
    if (isTopLayer(el)) return !containsElement(el, box);
  }
  return false;
}

/** A sub-pixel step can round to zero while the scroller still has travel. */
function scrollAxis(
  element: Element,
  axis: 'x' | 'y',
  delta: number,
  held: number,
  style: CSSStyleDeclaration | undefined,
  bodyStyle: CSSStyleDeclaration | undefined,
) {
  const overflow = overflowOf(style, axis);
  const bodyOverflow = overflowOf(bodyStyle, axis);
  if (delta === 0 || overflow === 'hidden' || overflow === 'clip' ||
      bodyOverflow === 'hidden' || bodyOverflow === 'clip')
    return { pending: 0, continues: false };
  const key = axis === 'x' ? 'scrollLeft' : 'scrollTop';
  const before = element[key];
  const amount = Math.sign(held) === Math.sign(delta) ? held + delta : delta;
  const next = before + amount;
  scrollToOffset(element, axis, key, next);
  if (element[key] !== before) return { pending: 0, continues: true };
  const length =
    axis === 'x'
      ? element.scrollWidth - element.clientWidth
      : element.scrollHeight - element.clientHeight;
  const flex = style?.display === 'flex' || style?.display === 'inline-flex';
  const writing = style?.writingMode ?? '';
  const vertical = /^(vertical|sideways)-/.test(writing);
  const inline = axis === (vertical ? 'y' : 'x');
  const reversedWriting = inline
    ? (style?.direction === 'rtl') !== (writing === 'sideways-lr')
    : axis === 'x' && writing.endsWith('-rl');
  const reversedFlex = flex && style?.flexDirection === (inline ? 'row-reverse' : 'column-reverse');
  const reversed = reversedWriting !== reversedFlex;
  const end = amount < 0 ? (reversed ? -length : 0) : reversed ? 0 : length;
  if (amount < 0 ? next > end : next < end) return { pending: amount, continues: true };
  // Client and scroll extents round to integers. Let the browser clamp a
  // request past that uncertainty and stop if the edge or a snap point holds.
  const probe = end + Math.sign(amount);
  if (amount < 0 ? probe < before : probe > before) scrollToOffset(element, axis, key, probe);
  return { pending: 0, continues: element[key] !== before };
}

function scrollToOffset(
  element: Element,
  axis: 'x' | 'y',
  key: 'scrollLeft' | 'scrollTop',
  offset: number,
): void {
  if (element.scrollTo) {
    element.scrollTo(
      axis === 'x' ? { left: offset, behavior: 'instant' } : { top: offset, behavior: 'instant' },
    );
  } else {
    element[key] = offset;
  }
}

const rafScheduler: FrameScheduler = {
  request(cb) {
    if (typeof requestAnimationFrame !== 'undefined') return requestAnimationFrame(() => cb());
    return setTimeout(cb, 16) as unknown as number;
  },
  cancel(handle) {
    if (typeof cancelAnimationFrame !== 'undefined') cancelAnimationFrame(handle);
    else clearTimeout(handle as unknown as ReturnType<typeof setTimeout>);
  },
};

function relatedViews(a: Element, b: Element): boolean {
  return containsElement(a, b) || containsElement(b, a);
}

function ancestorDepth(el: Element): number {
  let n = 0;
  let cur: Element | null = el;
  while (cur) {
    n++;
    const parent: Element | null = cur.assignedSlot ?? cur.parentElement;
    const root: Node | null | undefined = parent ? null : cur.getRootNode?.();
    cur = parent ?? (root && 'host' in root ? (root as ShadowRoot).host : null);
  }
  return n;
}

const unchangedChildPoint: ReturnType<NonNullable<DropTarget['childPoints']>> = (_, point) => point;

interface DropElementRegistration {
  target?: DropTarget;
  readonly childPoints: DropTarget['childPoints'];
  readonly drawnPlacements: DropTarget['drawnPlacements'];
  readElement(): Element | null;
  element(): Element | null;
  scrollElement(): Element | null;
  edgeScroll: EdgeScrollOptions | undefined;
  clearScroll(owner?: DropElementRegistration): void;
}

/** @internal Observe the session before consumer listeners can veto it. */
export const observePointerDragStart = Symbol('observePointerDragStart');

/** @internal The position in the composed tree where a pointer drag started. */
export const pointerDragSource = Symbol('pointerDragSource');

interface NaturalSizeReader {
  active: boolean;
  read: (id: NodeId) => Size | undefined;
  contains?: ((element: Element) => boolean) | undefined;
  surface?: (() => Element | null) | undefined;
}

/**
 * The DOM host for `DragEngine`: element rects instead of `bounds()`, window
 * listeners for the gestures the handle can miss, `data-drop-*` attributes for
 * CSS, and per-frame coalescing of pointer samples. The engine underneath owns
 * ownership and acceptance and never touches any of this.
 *
 * One controller per `<DragProvider>`; consumers subscribe via `useDragState`.
 * Hit-testing is consumer-driven — `useDropTarget` registers element rects,
 * and pointermove walks the registry to find the deepest match.
 */
export class DragController {
  /**
   * The `<DragProvider splitConfig>` this controller commits a split with.
   * Public because `<Container splitPreview="layout">` lays the preview out
   * with it — reading the same object is what stops the preview and the drop
   * from disagreeing over `gap`.
   */
  get splitConfig(): Record<string, unknown> | undefined {
    return this.engine.splitConfig;
  }
  private stackConfig: Record<string, unknown> | undefined;
  private retired = false;
  private readonly engine: DragEngine;
  private readonly elements = new Map<NodeId, DropElementRegistration[]>();
  private dropModal: Element | undefined;
  private dropSample = 0;
  private activeDropSample = 0;
  private reflection = 0;
  private stamped: Element | null = null;
  private pointerSession: PointerSession | null = null;
  /** The roots followed now, each with a token for the notification that added it. */
  private readonly dragShadows = new Map<ShadowRoot, object>();
  private readonly dragShadowHosts = new Map<Element, ShadowRoot>();
  private readonly shadowAtHost = (host: Element) => this.dragShadowHosts.get(host);
  private readonly dragShadowListeners = new Set<(root: ShadowRoot, present: boolean) => void>();
  private sourceElement: Element | undefined;
  /** The pointer that began the drag, when the host said which. The safety
   *  net ignores every other pointer's release. */
  private pointerId: number | undefined;
  private pointerType: string | undefined;
  private starting: ((session: CollapseDrag) => void) | undefined;
  private targetWindow: Window | null | undefined;
  private frame: number | undefined;
  private readonly scheduler: FrameScheduler = {
    request: (callback) => {
      const window = this.targetWindow;
      return window?.requestAnimationFrame
        ? window.requestAnimationFrame(callback)
        : rafScheduler.request(callback);
    },
    cancel: (handle) => {
      const window = this.targetWindow;
      if (window?.requestAnimationFrame) window.cancelAnimationFrame(handle);
      else rafScheduler.cancel(handle);
    },
  };
  private readonly naturalReaders = new Map<NodeId, NaturalSizeReader[]>();
  private clearSourceMeasurements: (() => void) | undefined;

  constructor(
    private readonly store: Store,
    getStrategy?: StrategyLookup,
    stackConfig?: Record<string, unknown>,
    splitConfig?: Record<string, unknown>,
  ) {
    const options: DragEngineOptions = {
      schedule: this.scheduler,
      [withDropScope]: (point, sample) => {
        const document = this.dragDocument;
        this.dropModal = document && nativeModalAt(document, point.x, point.y, this.shadowAtHost);
        const previous = this.activeDropSample;
        this.activeDropSample = ++this.dropSample;
        try {
          return sample();
        } finally {
          this.activeDropSample = previous;
        }
      },
      naturalSizeOf: (parentId, id) => this.naturalSizeOf(parentId, id),
      topmost: (ids, point) => topmostAt(ids, point.x, point.y, (id) => this.elementOf(id)),
    };
    this.stackConfig = stackConfig;
    if (getStrategy) options.getStrategy = getStrategy;
    if (stackConfig) options.stackConfig = stackConfig;
    if (splitConfig) options.splitConfig = splitConfig;
    this.engine = new DragEngine(store, options);
    // First subscriber, so attributes and window listeners are settled before
    // any consumer listener sees the new state.
    this.engine.subscribe((state) => {
      if (state && this.starting) {
        const observe = this.starting;
        this.starting = undefined;
        const session = this.engine.collapseDrag();
        if (session) observe(session);
      }
      if (this.engine.state() !== state) return;
      if (state) {
        this.reflectHover(state);
        if (this.engine.state() !== state) return;
        this.followPointer();
        if (this.frame === undefined) {
          // Scheduled first: an observer can end this drag and start one with a loop of its own.
          this.requestFrame();
          this.syncDragShadows();
        }
      } else {
        if (this.frame !== undefined) this.scheduler.cancel(this.frame);
        this.frame = undefined;
        this.dropModal = undefined;
        for (const layers of this.elements.values()) {
          for (const layer of layers) layer.clearScroll();
        }
        const pointerSession = this.pointerSession;
        this.pointerSession = null;
        this.pointerId = undefined;
        this.pointerType = undefined;
        this.sourceElement = undefined;
        this.clearSourceMeasurements?.();
        this.clearSourceMeasurements = undefined;
        this.targetWindow = undefined;
        pointerSession?.end();
        const removed = [...this.dragShadows.keys()];
        this.dragShadows.clear();
        this.dragShadowHosts.clear();
        this.reflectHover(state);
        for (const root of removed) this.announceDragShadow(root, undefined);
      }
    });
  }

  /** @internal Keep creation defaults current without replacing a drag session. */
  setCreationConfig(
    stackConfig: Record<string, unknown> | undefined,
    splitConfig: Record<string, unknown> | undefined,
  ): void {
    if (sameConfig(this.stackConfig, stackConfig) && sameConfig(this.splitConfig, splitConfig))
      return;
    this.stackConfig = stackConfig;
    this.engine.setCreationConfig(stackConfig, splitConfig);
  }

  /** @internal Watch shadow roots used by the source and registered drop layers. */
  watchDragShadows(listener: (root: ShadowRoot, present: boolean) => void): () => void {
    this.dragShadowListeners.add(listener);
    for (const [root, token] of [...this.dragShadows]) {
      if (this.dragShadows.get(root) === token) this.notifyDragShadow(listener, root, true);
    }
    return () => this.dragShadowListeners.delete(listener);
  }

  private publishDragShadow(root: ShadowRoot, present: boolean): void {
    const token = present ? {} : undefined;
    if (token) {
      this.dragShadows.set(root, token);
      this.dragShadowHosts.set(root.host, root);
    } else {
      this.dragShadows.delete(root);
      this.dragShadowHosts.delete(root.host);
    }
    this.announceDragShadow(root, token);
  }

  /** Tell every observer, until one of them changes whether the root is followed: that change
   *  has already been announced to all of them. */
  private announceDragShadow(root: ShadowRoot, token: object | undefined): void {
    for (const listener of [...this.dragShadowListeners]) {
      if (this.dragShadows.get(root) !== token) return;
      if (!this.dragShadowListeners.has(listener)) continue;
      this.notifyDragShadow(listener, root, token !== undefined);
    }
  }

  private notifyDragShadow(
    listener: (root: ShadowRoot, present: boolean) => void,
    root: ShadowRoot,
    present: boolean,
  ): void {
    try {
      listener(root, present);
    } catch (error) {
      trace('dnd', `drag shadow observer failed: ${error}`);
    }
  }

  /** @internal The wrapper reserved by the engaged split, if any. */
  get splitWrapperId(): NodeId | undefined {
    return this.engine.splitWrapperId;
  }

  /** @internal The tree the accepted hover's drop leaves, for the destination's hosts. */
  get previewOutcome(): PreviewOutcome | undefined {
    return this.engine.previewOutcome;
  }

  state(): DragState | null {
    return this.engine.state();
  }

  /** The document whose coordinates the current pointer drag uses. */
  get dragDocument(): Document | undefined {
    return this.targetWindow?.document;
  }

  /** @internal The element that supplied the active press. */
  get dragSourceElement(): Element | undefined {
    return this.sourceElement;
  }

  /** @internal The current drag's initiating pointer. */
  get dragPointerType(): string | undefined {
    return this.pointerType;
  }

  subscribe(fn: (state: DragState | null) => void): () => void {
    return this.engine.subscribe(fn);
  }

  /** Look again at the drag once a frame until it ends, since no DOM event
   *  reports everything that can change what a resting pointer is over. */
  private requestFrame(): void {
    this.frame = this.scheduler.request(() => {
      this.frame = undefined;
      try {
        this.engine.sampleFrame();
        this.syncDragShadows();
        this.reflectHover(this.engine.state(), true);
      } catch (error) {
        trace('dnd', `drag frame failed: ${error}`);
      }
      if (this.engine.state() && this.frame === undefined) this.requestFrame();
    });
  }

  /** Resolve the live layered policy for a destination, including keyboard moves. */
  acceptPolicyFor(id: NodeId): AcceptPolicy | undefined {
    return this.engine.acceptPolicyFor(id);
  }

  /** The host callback currently responsible for committing the parent's order. */
  orderControlFor(id: NodeId): ChildOrderCommit | undefined {
    return this.engine.orderControlFor(id);
  }

  /** Read the content size last measured by this pane's current host. */
  naturalSizeOf(parentId: NodeId, id: NodeId): Size | undefined {
    return this.naturalReaders.get(parentId)?.at(-1)?.read(id);
  }

  /** Read prospective drag sizes even from hosts that do not accept drops. */
  registerNaturalSizeReader(
    parentId: NodeId,
    read: (id: NodeId) => Size | undefined,
    contains?: (element: Element) => boolean,
    surface?: () => Element | null,
  ): () => void {
    const readers = this.naturalReaders.get(parentId) ?? [];
    this.naturalReaders.set(parentId, readers);
    const registration = { read, contains, surface, active: true };
    readers.push(registration);
    return () => {
      registration.active = false;
      const index = readers.indexOf(registration);
      if (index !== -1) readers.splice(index, 1);
      if (readers.length === 0 && this.naturalReaders.get(parentId) === readers) {
        this.naturalReaders.delete(parentId);
      }
    };
  }

  registerDropTarget(
    id: NodeId,
    element: Element | (() => Element | null),
    options?: DropTargetOptions,
  ): DropTargetRegistration<DropTargetOptions | undefined> {
    const layers = this.elements.get(id) ?? [];
    const readRawElement = typeof element === 'function' ? element : () => element;
    let resolvedAt = 0;
    let resolved: Element | null = null;
    const readElement = () => {
      const sample = this.activeDropSample;
      if (sample && resolvedAt === sample) return resolved;
      const root = this.dragDocument;
      const scoped = this.dropModal;
      const raw = readRawElement();
      const element =
        root && raw?.ownerDocument !== root
          ? null
          : availableDropElement(raw, scoped && isNativeModal(scoped) ? scoped : undefined);
      if (sample) {
        resolvedAt = sample;
        resolved = element;
      }
      return element;
    };
    let lastScroll: { layer: DropElementRegistration; box: Element } | undefined;
    let heldX = 0;
    let heldY = 0;
    const registration: DropElementRegistration = {
      readElement: readRawElement,
      element: readElement,
      scrollElement: () => {
        const scroll = options?.scrollEl;
        return (typeof scroll === 'function' ? scroll() : scroll) ?? null;
      },
      get drawnPlacements() {
        return options?.drawnPlacements;
      },
      get childPoints() {
        return options?.childPoints;
      },
      get edgeScroll() {
        return options?.edgeScroll;
      },
      clearScroll(owner) {
        if (owner !== undefined && lastScroll?.layer !== owner) return;
        lastScroll = undefined;
        heldX = 0;
        heldY = 0;
      },
    };
    layers.push(registration);
    this.elements.set(id, layers);
    const scrollingLayer = (el = registration.element()) => {
      if (!el) return null;
      const document = this.dragDocument;
      for (let i = layers.length - 1; i >= 0; i--) {
        const layer = layers[i]!;
        const owner = layer.element();
        const box = layer.scrollElement();
        if (
          owner &&
          box &&
          (!document || box.ownerDocument === document) &&
          (owner === el || containsElement(box, el)) &&
          !behindTopLayer(box, el)
        ) {
          return { layer, box };
        }
      }
      return null;
    };
    const viewOf = (pane: NodeId, el: Element) => {
      const parent = this.store.truth.getNode(pane)?.membership?.parentId;
      return parent === undefined ? undefined : this.containingView(parent, el);
    };
    const scroll: NonNullable<DropTarget['scroll']> = {
        bounds: () => {
          const box = scrollingLayer()?.box;
          return box ? clientViewport(box) : null;
        },
        within: () => {
          const box = scrollingLayer()?.box;
          return box && paneHolding(box);
        },
        withinView: (pane) => {
          const box = scrollingLayer()?.box;
          return box ? viewOf(pane, box) : undefined;
        },
        // The rate is in screen pixels; the scroller moves in layout pixels.
        by: (dx, dy) => {
          const scroll = scrollingLayer();
          if (!scroll) return false;
          const { layer, box } = scroll;
          const local = elementFrame(box).toLayoutDelta(onScreenDelta(dx, dy));
          if (layer !== lastScroll?.layer || box !== lastScroll.box) {
            registration.clearScroll();
            lastScroll = scroll;
          }
          const document = box.ownerDocument;
          const view = document?.defaultView;
          const style = view?.getComputedStyle(box);
          let bodyStyle: CSSStyleDeclaration | undefined;
          if (view && box === document.scrollingElement && box !== document.body && document.body) {
            const body = view.getComputedStyle(document.body);
            if (!bodyClips(document.body, body, view)) bodyStyle = body;
          }
          const x = scrollAxis(box, 'x', local.dx, heldX, style, bodyStyle);
          const y = scrollAxis(box, 'y', local.dy, heldY, style, bodyStyle);
          heldX = x.pending;
          heldY = y.pending;
          return x.continues || y.continues;
        },
        reset: () => registration.clearScroll(),
        get options() {
          return scrollingLayer()?.layer.edgeScroll;
        },
      };
    const target = (): DropTarget => ({
      present: () => registration.element() !== null,
      mayContain: ({ x, y }) => {
        const el = readElement();
        const rect = el && dropRect(el);
        if (!rect) return false;
        const box = screenRectOf(rect);
        return x >= box.x && x <= box.x + box.w && y >= box.y && y <= box.y + box.h;
      },
      geometryCarrier: () => {
        const el = registration.element();
        return el && this.geometryCarrier(id, el);
      },
      containingView: (container) => {
        const el = registration.element();
        return el ? this.containingView(container, el) : undefined;
      },
      bounds: () => {
        const el = registration.element();
        const rect = el && dropRect(el);
        return el && rect ? targetBounds(el, scrollingLayer(el)?.box, rect) : null;
      },
      frame: () => {
        const el = registration.element();
        const rect = el && dropRect(el);
        return rect ? screenRectOf(rect) : null;
      },
      clips: () => {
        const el = registration.element();
        return el ? targetClips(el, scrollingLayer(el)?.box, viewOf) : null;
      },
      layoutExtent: () => {
        const el = registration.element();
        if (el && (el.localName === 'svg' || el.namespaceURI === 'http://www.w3.org/2000/svg'))
          return svgLayoutExtent(el);
        return el && (el.clientWidth || el.clientHeight) ? contentBoxSize(el) : null;
      },
      contentPoint: (point) => {
        const el = registration.element();
        const rect = el && dropRect(el);
        return el && rect ? elementFrame(el, rect).toLayout(point) : { x: point.x, y: point.y };
      },
      scale: () => {
        const el = registration.element();
        const rect = el && dropRect(el);
        return el && rect ? elementFrame(el, rect).scale : { x: 1, y: 1 };
      },
      depth: () => {
        const el = registration.element();
        return el ? ancestorDepth(el) : 0;
      },
      ...(options?.acceptPolicy ? { acceptPolicy: options.acceptPolicy } : {}),
      ...(options?.getInsertionIndex ? { getInsertionIndex: options.getInsertionIndex } : {}),
      ...(options?.getDropIntent ? { getDropIntent: options.getDropIntent } : {}),
      ...(options?.splits !== undefined ? { splits: options.splits } : {}),
      drawnPlacements: () => {
        if (registration.drawnPlacements) return registration.drawnPlacements();
        const el = registration.element();
        if (!el) return undefined;
        // A layer on this very element answers before one that holds it or sits inside it.
        let related: DropElementRegistration | undefined;
        for (let i = layers.length - 1; i >= 0; i--) {
          const layer = layers[i]!;
          if (!layer.drawnPlacements) continue;
          const owner = layer.element();
          if (owner === el) return layer.drawnPlacements();
          if (owner && !related && relatedViews(owner, el)) related = layer;
        }
        return related?.drawnPlacements?.();
      },
      childPoints: () => {
        if (registration.childPoints) return registration.childPoints();
        const el = registration.element();
        if (!el) return unchangedChildPoint;
        for (let i = layers.length - 1; i >= 0; i--) {
          const layer = layers[i]!;
          if (!layer.childPoints) continue;
          const owner = layer.element();
          if (owner && relatedViews(owner, el)) return layer.childPoints();
        }
        return unchangedChildPoint;
      },
      ...(options?.cedes ? { cedes: options.cedes } : {}),
      ...(options?.cedesWithResolver ? { cedesWithResolver: true } : {}),
      scroll,
    });
    registration.target = target();
    const off = this.engine.addDropTarget(id, registration.target);
    this.syncDragShadows();
    this.reflectHover(this.engine.state());
    const dispose = () => {
      const at = layers.indexOf(registration);
      if (at < 0) return;
      layers.splice(at, 1);
      delete registration.target;
      registration.clearScroll();
      for (const remaining of layers) remaining.clearScroll(registration);
      if (layers.length === 0) this.elements.delete(id);
      off();
      this.syncDragShadows();
      this.reflectHover(this.engine.state());
    };
    return Object.assign(dispose, {
      update: (next: DropTargetOptions | undefined) => {
        if (!layers.includes(registration)) return;
        options = next;
        registration.target = target();
        off.update(registration.target);
        this.syncDragShadows();
        this.reflectHover(this.engine.state());
      },
    });
  }

  private containingView(id: NodeId, el: Element): DropTarget | undefined {
    const layers = this.elements.get(id);
    if (!layers || layers.length < 2 || !el.ownerDocument?.defaultView) return undefined;
    for (const { element, holds } of holdingAncestors(el)) {
      if (!holds) continue;
      let nearest: Element | undefined;
      let target: DropTarget | undefined;
      for (let i = layers.length - 1; i >= 0; i--) {
        const layer = layers[i]!;
        const owner = layer.element();
        if (owner === element) return layer.target;
        if (!owner || owner === nearest || !containsElement(owner, element)) continue;
        if (nearest && !containsElement(nearest, owner)) continue;
        nearest = owner;
        target = layer.target;
      }
      if (target) return target;
    }
    return undefined;
  }

  /** The actual slot that moves this element. A marker on the target itself
   *  needs a containing layout for its logical parent before it denotes a slot. */
  private geometryCarrier(id: NodeId, el: Element): NodeId | null | undefined {
    if (!el.ownerDocument?.defaultView) return undefined;
    const parent = this.store.truth.getNode(id)?.membership?.parentId;
    const views = parent === undefined ? undefined : this.elements.get(parent);
    for (const { element, holds } of holdingAncestors(el)) {
      if (!holds) continue;
      if (parent !== undefined) {
        if (views?.some((view) => view.element() === element)) return id;
        if (element.getAttribute?.('data-node-container') === parent) return undefined;
      }
      const pane =
        element.getAttribute?.('data-placement-box') ?? element.getAttribute?.('data-node');
      if (pane != null && pane !== id) return pane as NodeId;
    }
    return null;
  }

  /** @internal Whether this controller belongs to the current React store. */
  usesStore(store: Store | null): boolean {
    return this.store === store;
  }

  /** @internal End the drag and refuse new ones: its provider is gone. */
  retire(): void {
    this.retired = true;
    this.cancel();
  }

  /** @internal Accept drags again, when React brings the same provider back. */
  revive(): void {
    this.retired = false;
  }

  /** Start dragging `sourceId`. Pass the press's `pointerId` and `pointerType`
   *  to distinguish it from the releases of other pointers. */
  tryBegin(
    sourceId: NodeId,
    options?: {
      pointerId?: number;
      pointerType?: string;
      cursor?: ScreenPointInput;
      targetWindow?: Window | null;
      [observePointerDragStart]?: (session: CollapseDrag) => void;
      [pointerDragSource]?: Element;
    },
  ): boolean {
    if (this.retired) {
      trace('dnd', `begin ${sourceId}: REJECTED (its DragProvider unmounted)`);
      return false;
    }
    if (this.state()) return false;
    // Set first: the engine notifies subscribers, which bind the safety net, inside tryBegin.
    this.pointerId = options?.pointerId;
    this.pointerType = options?.pointerType;
    const sourceElement = options?.[pointerDragSource];
    this.sourceElement = sourceElement;
    try {
      if (sourceElement) {
        const parent = this.store.truth.getNode(sourceId)?.membership?.parentId;
        if (parent !== undefined) {
          this.preferSourceView(parent, sourceId, sourceElement);
        }
      }
      this.starting = options?.[observePointerDragStart];
      this.targetWindow =
        options?.targetWindow === undefined
          ? typeof window === 'undefined'
            ? undefined
            : window
          : options.targetWindow;
      return this.engine.tryBegin(sourceId, options?.cursor);
    } finally {
      this.starting = undefined;
      if (!this.state()) {
        this.pointerId = undefined;
        this.pointerType = undefined;
        this.sourceElement = undefined;
        this.clearSourceMeasurements?.();
        this.clearSourceMeasurements = undefined;
        this.targetWindow = undefined;
      }
    }
  }

  private preferSourceView(parent: NodeId, source: NodeId, grip: Element): void {
    const ancestors = new Map<Element, number>();
    for (let el: Element | null = grip; el; el = composedParent(el)) {
      ancestors.set(el, ancestors.size);
    }
    const distance = (surface: Element): number => {
      for (let el: Element | null = surface; el; el = composedParent(el)) {
        const rank = ancestors.get(el);
        if (rank !== undefined) return el === surface ? rank : ancestors.size + rank;
      }
      return Infinity;
    };
    const elementOf = (layer: DropElementRegistration) => {
      try {
        return layer.element();
      } catch (error) {
        trace('dnd', `source drop target element for ${parent} failed: ${error}`);
        return null;
      }
    };
    let view: Element | undefined;
    let closest = Infinity;
    for (const layer of this.elements.get(parent) ?? []) {
      const element = elementOf(layer);
      if (!element) continue;
      const rank = distance(element);
      if (rank !== Infinity && rank <= closest) {
        view = element;
        closest = rank;
      }
    }
    let reader: NaturalSizeReader | undefined;
    let readerSurface: Element | undefined;
    let nearest = Infinity;
    for (const candidate of this.naturalReaders.get(parent) ?? []) {
      const surface = candidate.surface?.() ?? (candidate.contains?.(grip) ? grip : undefined);
      if (!surface) continue;
      const rank = distance(surface);
      if (
        rank !== Infinity &&
        (rank < nearest ||
          (rank === nearest &&
            (!view ||
              relatedViews(view, surface) ||
              !readerSurface ||
              !relatedViews(view, readerSurface))))
      ) {
        reader = candidate;
        readerSurface = surface;
        nearest = rank;
      }
    }
    if (readerSurface && nearest < closest) view = readerSurface;
    if (view && readerSurface && !relatedViews(view, readerSurface)) reader = undefined;
    const measuredView = reader !== undefined;
    let releaseTarget: (() => void) | undefined;
    let releaseMeasurements: (() => void) | undefined;
    this.clearSourceMeasurements = () => {
      releaseTarget?.();
      releaseMeasurements?.();
    };
    if (view) {
      const surface = view;
      let targets: DropTarget[] = [];
      let merged: DropTarget | null = null;
      releaseTarget = this.engine.preferSourceTarget(parent, () => {
        const layers = this.elements.get(parent) ?? [];
        let owner: Element | null = null;
        let rank = Infinity;
        for (const layer of layers) {
          const element = elementOf(layer);
          if (!element || !relatedViews(element, surface)) continue;
          const next = element === surface ? -1 : distance(element);
          if (next <= rank) {
            rank = next;
            owner = element;
          }
        }
        if (!owner) return measuredView ? null : undefined;
        let selected = 0;
        let changed = false;
        for (const layer of layers) {
          if (layer.target && elementOf(layer) === owner)
            changed = targets[selected++] !== layer.target || changed;
        }
        if (changed || selected !== targets.length) {
          targets = layers.flatMap((layer) =>
            layer.target && elementOf(layer) === owner ? [layer.target] : [],
          );
          merged = mergedTarget(targets);
        }
        return merged ?? undefined;
      });
    }

    if (reader) {
      const chosen = reader;
      releaseMeasurements = this.engine.preferSourceMeasurements({
        source,
        parentId: parent,
        read: (id) => (chosen.active ? chosen.read(id) : undefined),
      });
    }
  }

  /** The drag in flight as a collapse policy is told about it. See
   *  `DragEngine.collapseDrag`. */
  collapseDrag(): CollapseDrag | null {
    return this.engine.collapseDrag();
  }

  /** @internal Register the preview policy of a mounted container. */
  registerSplitPreview(id: NodeId, mode: SplitPreviewMode): () => void {
    return this.engine.registerSplitPreview(id, mode);
  }

  /** Hand this container's child order to the host. See
   *  `DragEngine.registerOrderControl`. */
  registerOrderControl(id: NodeId, commit: ChildOrderCommit): () => void {
    return this.engine.registerOrderControl(id, commit);
  }

  updateHoverByPoint(x: number, y: number): void {
    this.engine.updateHoverByPoint(x, y);
  }

  drop(point?: ScreenPointInput): void {
    this.engine.drop(point);
  }

  cancel(reason: DragCancelReason = 'outside'): void {
    this.engine.cancel(reason);
  }

  /** The newest registration's element for `id` that is mounted. */
  private elementOf(id: NodeId): Element | null {
    const layers = this.elements.get(id) ?? [];
    for (let i = layers.length - 1; i >= 0; i--) {
      try {
        const el = layers[i]!.element();
        if (el) return el;
      } catch (error) {
        trace('dnd', `drop target element for ${id} failed: ${error}`);
      }
    }
    return null;
  }

  /** Stamp `data-drop-target` / `data-drop-rejected` onto the hovered element
   *  so CSS can paint affordances. Clears them on hover-leave / drop / cancel. */
  private reflectHover(state: DragState | null, onlyIfElementChanged = false): void {
    const before = this.reflection;
    const next = state?.hover ?? null;
    const el = next ? this.elementOf(next.targetId) : null;
    if (this.reflection !== before || this.engine.state() !== state) return;
    if (onlyIfElementChanged && this.stamped === el) return;
    const reflection = ++this.reflection;
    const previous = this.stamped;
    if (previous !== null && previous !== el) {
      previous.removeAttribute('data-drop-target');
      if (this.reflection !== reflection || this.engine.state() !== state) return;
      previous.removeAttribute('data-drop-rejected');
    }
    if (this.reflection !== reflection || this.engine.state() !== state) return;
    this.stamped = el;
    if (!next || !el) return;
    el.setAttribute(next.accepted ? 'data-drop-target' : 'data-drop-rejected', 'true');
    if (this.reflection !== reflection || this.engine.state() !== state) return;
    el.removeAttribute(next.accepted ? 'data-drop-rejected' : 'data-drop-target');
  }

  /** The controller's own session on the dragging pointer. A grip that tracks
   *  its press ends the drag first; a drag begun through `tryBegin` alone has
   *  only this, and without it a missed pointerup would leave the controller
   *  permanently active — ghost stuck, future drags rejected. */
  private followPointer(): void {
    this.pointerSession ??= startPointerSession(
      { pointerId: this.pointerId, pointerType: this.pointerType },
      {
        targetWindow: this.targetWindow,
        onLostCapture: 'continue',
        nativeDrag: 'caller',
        release: (event) => {
          trace('dnd', 'controller saw the pointer release — dispatching drop');
          this.drop(screenPoint(event));
        },
        cancel: (reason, event) => {
          if (reason === 'escape') event.preventDefault();
          this.cancel(reason === 'escape' ? 'escape' : 'outside');
        },
      },
    );
  }

  /** Follow the shadow roots the source and the registered layers are drawn in. */
  private syncDragShadows(): void {
    const drag = this.engine.collapseDrag();
    if (!drag) return;
    // An observer can end the drag, or end it and start another.
    const current = () => this.engine.collapseDrag() === drag;
    const view =
      this.targetWindow === undefined
        ? typeof window === 'undefined'
          ? undefined
          : window
        : this.targetWindow;
    const wanted = new Set<ShadowRoot>();
    const addRoots = (element: Element | null | undefined) => {
      if (
        !element ||
        element.isConnected === false ||
        (view && element.ownerDocument !== view.document)
      )
        return;
      collectShadowRoots(wanted, element, true);
    };
    // A layer that cannot be read must not hide the roots of the others.
    const addRootsOf = (read: () => Element | null) => {
      try {
        addRoots(read());
      } catch (error) {
        trace('dnd', `drop layer could not be read for its shadow roots: ${error}`);
      }
    };
    addRoots(this.sourceElement);
    for (const layers of this.elements.values()) {
      for (const layer of layers) {
        addRootsOf(layer.readElement);
        if (!current()) return;
        addRootsOf(layer.scrollElement);
        if (!current()) return;
      }
    }
    for (const root of this.dragShadows.keys()) {
      if (!current()) return;
      if (!wanted.has(root)) this.publishDragShadow(root, false);
    }
    for (const root of wanted) {
      if (!current()) return;
      if (!this.dragShadows.has(root)) this.publishDragShadow(root, true);
    }
  }
}
