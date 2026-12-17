import type { CollapseDrag } from '../collapse.js';
import { cancelOnEscape, watchRelease } from '../gesture-dom.js';
import type { PreviewOutcome } from '../layout-tree.js';
import type { Size } from '../layout-types.js';
import type { NodeId } from '../node.js';
import { sameConfig } from '../same-config.js';
import type { Store } from '../store/index.js';
import { trace } from '../trace.js';
import { toLayoutDelta } from '../view.js';
import {
  composedParent,
  contentBoxSize,
  elementScale,
  establishesPositionedBlock,
  layoutContentPointIn,
} from '../view-dom.js';
import {
  type AcceptPolicy,
  type ChildOrderCommit,
  type DragCancelReason,
  DragEngine,
  type DragEngineOptions,
  type DragState,
  type FrameScheduler,
  type Point,
  type StrategyLookup,
} from './DragEngine/index.js';
import type { DropTarget, DropTargetRegistration } from './DragEngine/types.js';
import type { DropIntent } from './dropIntent.js';
import type { EdgeScrollOptions } from './edgeScroll.js';
import { topmostAt } from './paint-stack.js';

export type {
  ChildOrderChange,
  ChildOrderCommit,
  DragCancelReason,
  DragState,
  DropTarget,
  FrameScheduler,
  Point,
  StrategyLookup,
} from './DragEngine/index.js';

/**
 * How one element behaves as a drop target: which container it stands for,
 * which restructuring drops it permits, and any overrides of the built-in
 * hit-test and acceptance rules.
 */
export interface DropTargetOptions {
  /** Map cursor (viewport coords) → prospective insertion index (0-based).
   *  Return undefined to leave `insertIndex` unset. */
  getInsertionIndex?: (point: Point) => number | undefined;
  /** Map cursor → what kind of drop it is asking for. Takes precedence over
   *  `getInsertionIndex`. */
  getDropIntent?: (point: Point) => DropIntent | undefined;
  /** This target resolves `split` intents; see {@link DropTarget.splits}. */
  splits?: boolean;
  /** Gives a point up to an enclosing split; see {@link DropTarget.cedes}. */
  cedes?: (point: Point) => boolean;
  /** @internal The handoff belongs to this registration's resolver. */
  cedesWithResolver?: boolean;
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

function rectOf(el: Element): { x: number; y: number; z: number; w: number; h: number } {
  const r = el.getBoundingClientRect();
  return { x: r.left, y: r.top, z: 0, w: r.right - r.left, h: r.bottom - r.top };
}

function documentViewport(document: Document | undefined) {
  const view = document?.defaultView;
  const root = document?.compatMode === 'BackCompat' ? document.body : document?.documentElement;
  const w = root?.clientWidth || view?.innerWidth;
  const h = root?.clientHeight || view?.innerHeight;
  return w && h ? { x: 0, y: 0, z: 0, w, h } : undefined;
}

function clientViewport(el: Element) {
  const document = el.ownerDocument;
  const page = document?.scrollingElement === el ? documentViewport(document) : undefined;
  if (page) return page;
  const rect = rectOf(el);
  const scale = elementScale(el);
  const w = el.clientWidth * Math.abs(scale.x);
  const h = el.clientHeight * Math.abs(scale.y);
  return {
    x:
      scale.x < 0
        ? rect.x + rect.w + el.clientLeft * scale.x - w
        : rect.x + el.clientLeft * scale.x,
    y: scale.y < 0 ? rect.y + rect.h + el.clientTop * scale.y - h : rect.y + el.clientTop * scale.y,
    z: 0,
    w,
    h,
  };
}

function overflowOf(style: CSSStyleDeclaration, axis: 'x' | 'y'): string {
  return (axis === 'x' ? style.overflowX : style.overflowY) || style.overflow || 'visible';
}

/** CSS propagates body overflow to the viewport when the root leaves it visible. */
function bodyClips(element: Element, view: Window): boolean {
  const root = element.ownerDocument.documentElement;
  if (!root) return true;
  const style = view.getComputedStyle(root);
  return overflowOf(style, 'x') !== 'visible' || overflowOf(style, 'y') !== 'visible';
}

function overflowClipEdge(parent: Element, style: CSSStyleDeclaration) {
  const value = style.getPropertyValue?.('overflow-clip-margin') ?? '';
  const tokens = value.split(/\s+/);
  const scale = elementScale(parent);
  const edge = tokens.includes('border-box') ? rectOf(parent) : clientViewport(parent);
  const px = (size: string) => Number.parseFloat(size) || 0;
  if (tokens.includes('content-box')) {
    const left = px(scale.x < 0 ? style.paddingRight : style.paddingLeft);
    const right = px(scale.x < 0 ? style.paddingLeft : style.paddingRight);
    const top = px(scale.y < 0 ? style.paddingBottom : style.paddingTop);
    const bottom = px(scale.y < 0 ? style.paddingTop : style.paddingBottom);
    edge.x += left * Math.abs(scale.x);
    edge.y += top * Math.abs(scale.y);
    edge.w -= (left + right) * Math.abs(scale.x);
    edge.h -= (top + bottom) * Math.abs(scale.y);
  }
  const margin = px(tokens.find((token) => token.endsWith('px')) ?? '');
  const x = margin * Math.abs(scale.x);
  const y = margin * Math.abs(scale.y);
  return { x: edge.x - x, y: edge.y - y, w: edge.w + 2 * x, h: edge.h + 2 * y };
}

function targetBounds(el: Element, scrollEl: Element | null | undefined) {
  const bounds = rectOf(el);
  const clip = (
    axis: 'x' | 'y',
    viewport: Pick<ReturnType<typeof rectOf>, 'x' | 'y' | 'w' | 'h'>,
  ) => {
    const size = axis === 'x' ? 'w' : 'h';
    const start = Math.max(bounds[axis], viewport[axis]);
    bounds[size] = Math.min(bounds[axis] + bounds[size], viewport[axis] + viewport[size]) - start;
    bounds[axis] = start;
  };
  const clipViewport = (parent: Element) => {
    const viewport = clientViewport(parent);
    clip('x', viewport);
    clip('y', viewport);
  };
  const view = el.ownerDocument?.defaultView;
  const page = documentViewport(el.ownerDocument);
  if (page) {
    clip('x', page);
    clip('y', page);
  }
  if (scrollEl && (scrollEl === el || (!view && containsElement(scrollEl, el))))
    clipViewport(scrollEl);
  let position = view?.getComputedStyle(el).position;
  for (let parent = composedParent(el); view && parent; parent = composedParent(parent)) {
    const style = view.getComputedStyle(parent);
    if (style.display === 'none' || style.contentVisibility === 'hidden') return null;
    if (style.display === 'contents') continue;
    // A positioned pane can escape overflow clips below its containing block.
    if (
      (position === 'fixed' || position === 'absolute') &&
      !establishesPositionedBlock(parent, style) &&
      !(position === 'absolute' && style.position && style.position !== 'static')
    ) {
      continue;
    }
    position = style.position;
    if (parent === scrollEl) {
      clipViewport(parent);
      continue;
    }
    if (
      parent === el.ownerDocument.documentElement ||
      (parent === el.ownerDocument.body && !bodyClips(parent, view)) ||
      (style.display === 'inline' && parent.namespaceURI !== 'http://www.w3.org/2000/svg')
    )
      continue;
    const paint =
      /\b(?:paint|strict|content)\b/.test(style.contain ?? '') ||
      style.contentVisibility === 'auto';
    const x = overflowOf(style, 'x');
    const y = overflowOf(style, 'y');
    if (x === 'visible' && y === 'visible' && !paint) continue;
    const viewport = clientViewport(parent);
    const edge = x === 'clip' || y === 'clip' ? overflowClipEdge(parent, style) : viewport;
    if (x !== 'visible' || paint) clip('x', x === 'clip' ? edge : viewport);
    if (y !== 'visible' || paint) clip('y', y === 'clip' ? edge : viewport);
  }
  return bounds.w > 0 && bounds.h > 0 ? bounds : null;
}

function containsElement(parent: Element, el: Element): boolean {
  if (parent.contains?.(el)) return true;
  for (let child: Element | null = el; child; child = composedParent(child)) {
    if (child === parent) return true;
  }
  return false;
}

/** A sub-pixel step can round to zero while the scroller still has travel. */
function scrollAxis(element: Element, axis: 'x' | 'y', delta: number, held: number) {
  if (delta === 0) return { pending: 0, continues: false };
  const key = axis === 'x' ? 'scrollLeft' : 'scrollTop';
  const before = element[key];
  const amount = Math.sign(held) === Math.sign(delta) ? held + delta : delta;
  const next = before + amount;
  if (element.scrollTo) {
    element.scrollTo(
      axis === 'x' ? { left: next, behavior: 'instant' } : { top: next, behavior: 'instant' },
    );
  } else {
    element[key] = next;
  }
  if (element[key] !== before) return { pending: 0, continues: true };
  const length =
    axis === 'x'
      ? element.scrollWidth - element.clientWidth
      : element.scrollHeight - element.clientHeight;
  const style = element.ownerDocument?.defaultView?.getComputedStyle(element);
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
  // A snap point can refuse even a request all the way to the geometric limit.
  const pending = amount < 0 ? before > end && next > end : before < end && next < end;
  return { pending: pending ? amount : 0, continues: pending };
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

interface DropElementRegistration {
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
  private readonly engine: DragEngine;
  private readonly elements = new Map<NodeId, DropElementRegistration[]>();
  private stamped: Element | null = null;
  private unbindEscape: (() => void) | null = null;
  private unbindRelease: (() => void) | null = null;
  private unbindScroll: (() => void) | null = null;
  private syncShadowScroll: (() => void) | null = null;
  private readonly dragShadows = new Set<ShadowRoot>();
  private readonly dragShadowListeners = new Set<(root: ShadowRoot, present: boolean) => void>();
  private sourceElement: Element | undefined;
  /** The pointer that began the drag, when the host said which. The safety
   *  net ignores every other pointer's release. */
  private pointerId: number | undefined;
  private pointerType: string | undefined;
  private starting: ((session: CollapseDrag) => void) | undefined;
  private targetWindow: Window | null | undefined;
  private readonly naturalReaders = new Map<NodeId, { read: (id: NodeId) => Size | undefined }[]>();

  constructor(
    store: Store,
    getStrategy?: StrategyLookup,
    stackConfig?: Record<string, unknown>,
    splitConfig?: Record<string, unknown>,
  ) {
    const options: DragEngineOptions = {
      schedule: {
        ...rafScheduler,
        request: (cb) =>
          rafScheduler.request(() => {
            cb();
            this.syncShadowScroll?.();
            this.reflectHover(this.engine.state(), true);
          }),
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
      this.reflectHover(state);
      if (state) {
        this.unbindEscape ??= cancelOnEscape((event) => {
          event.preventDefault();
          this.cancel('escape');
        }, this.targetWindow);
        this.bindWindowUp();
        this.bindWindowScroll();
      } else {
        for (const layers of this.elements.values()) {
          for (const layer of layers) layer.clearScroll();
        }
        this.unbindEscape?.();
        this.unbindEscape = null;
        this.unbindRelease?.();
        this.unbindRelease = null;
        this.unbindScroll?.();
        this.unbindScroll = null;
        this.pointerId = undefined;
        this.pointerType = undefined;
        this.sourceElement = undefined;
        this.targetWindow = undefined;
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
    for (const root of this.dragShadows) listener(root, true);
    return () => this.dragShadowListeners.delete(listener);
  }

  private publishDragShadow(root: ShadowRoot, present: boolean): void {
    if (present) this.dragShadows.add(root);
    else this.dragShadows.delete(root);
    for (const listener of this.dragShadowListeners) listener(root, present);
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

  /** @internal Resample an active drop offer after its element changes. */
  refreshHoverGeometry(): void {
    this.engine.refreshHoverGeometry();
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
  registerNaturalSizeReader(parentId: NodeId, read: (id: NodeId) => Size | undefined): () => void {
    const readers = this.naturalReaders.get(parentId) ?? [];
    this.naturalReaders.set(parentId, readers);
    const registration = { read };
    readers.push(registration);
    return () => {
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
    const readElement = typeof element === 'function' ? element : () => element;
    let lastScroll: { layer: DropElementRegistration; box: Element } | undefined;
    let heldX = 0;
    let heldY = 0;
    const registration: DropElementRegistration = {
      readElement,
      element: () => {
        const el = readElement();
        const document = this.dragDocument;
        if (!el || el.isConnected === false || (document && el.ownerDocument !== document))
          return null;
        const style = el.ownerDocument?.defaultView?.getComputedStyle?.(el);
        if (
          style?.visibility === 'hidden' ||
          style?.visibility === 'collapse' ||
          style?.display === 'none'
        )
          return null;
        return el;
      },
      scrollElement: () => {
        const scroll = options?.scrollEl;
        return (typeof scroll === 'function' ? scroll() : scroll) ?? null;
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
          (owner === el || containsElement(box, el))
        ) {
          return { layer, box };
        }
      }
      return null;
    };
    const target = (): DropTarget => ({
      present: () => registration.element() !== null,
      bounds: () => {
        const el = registration.element();
        return el ? targetBounds(el, scrollingLayer(el)?.box) : null;
      },
      frame: () => {
        const el = registration.element();
        return el ? rectOf(el) : null;
      },
      layoutExtent: () => {
        const el = registration.element();
        return el && (el.clientWidth || el.clientHeight) ? contentBoxSize(el) : null;
      },
      contentPoint: (point) => {
        const el = registration.element();
        return el ? layoutContentPointIn(point, el) : point;
      },
      scale: () => {
        const el = registration.element();
        return el ? elementScale(el) : { x: 1, y: 1 };
      },
      depth: () => {
        const el = registration.element();
        return el ? ancestorDepth(el) : 0;
      },
      ...(options?.acceptPolicy ? { acceptPolicy: options.acceptPolicy } : {}),
      ...(options?.getInsertionIndex ? { getInsertionIndex: options.getInsertionIndex } : {}),
      ...(options?.getDropIntent ? { getDropIntent: options.getDropIntent } : {}),
      ...(options?.splits !== undefined ? { splits: options.splits } : {}),
      ...(options?.cedes ? { cedes: options.cedes } : {}),
      ...(options?.cedesWithResolver ? { cedesWithResolver: true } : {}),
      scroll: {
        bounds: () => {
          const box = scrollingLayer()?.box;
          return box ? clientViewport(box) : null;
        },
        // The rate is in screen pixels; the scroller moves in layout pixels.
        by: (dx, dy) => {
          const scroll = scrollingLayer();
          if (!scroll) return false;
          const { layer, box } = scroll;
          const local = toLayoutDelta(dx, dy, elementScale(box));
          if (layer !== lastScroll?.layer || box !== lastScroll.box) {
            registration.clearScroll();
            lastScroll = scroll;
          }
          const x = scrollAxis(box, 'x', local.dx, heldX);
          const y = scrollAxis(box, 'y', local.dy, heldY);
          heldX = x.pending;
          heldY = y.pending;
          return x.continues || y.continues;
        },
        reset: () => registration.clearScroll(),
        get options() {
          return scrollingLayer()?.layer.edgeScroll;
        },
      },
    });
    const off = this.engine.addDropTarget(id, target());
    this.syncShadowScroll?.();
    this.reflectHover(this.engine.state());
    const dispose = () => {
      const at = layers.indexOf(registration);
      if (at < 0) return;
      layers.splice(at, 1);
      registration.clearScroll();
      for (const remaining of layers) remaining.clearScroll(registration);
      if (layers.length === 0) this.elements.delete(id);
      this.syncShadowScroll?.();
      off();
      this.reflectHover(this.engine.state());
    };
    return Object.assign(dispose, {
      update: (next: DropTargetOptions | undefined) => {
        if (!layers.includes(registration)) return;
        options = next;
        off.update(target());
        this.syncShadowScroll?.();
        this.reflectHover(this.engine.state());
      },
    });
  }

  /** Start dragging `sourceId`. Pass the `pointerId` of the press that began
   *  it, so another pointer's release elsewhere does not end it. */
  tryBegin(
    sourceId: NodeId,
    options?: {
      pointerId?: number;
      pointerType?: string;
      cursor?: Point;
      targetWindow?: Window | null;
      [observePointerDragStart]?: (session: CollapseDrag) => void;
      [pointerDragSource]?: Element;
    },
  ): boolean {
    if (this.state()) return false;
    // Set first: the engine notifies subscribers, which bind the safety net, inside tryBegin.
    this.pointerId = options?.pointerId;
    this.pointerType = options?.pointerType;
    this.sourceElement = options?.[pointerDragSource];
    this.starting = options?.[observePointerDragStart];
    this.targetWindow =
      options?.targetWindow === undefined
        ? typeof window === 'undefined'
          ? undefined
          : window
        : options.targetWindow;
    try {
      return this.engine.tryBegin(sourceId, options?.cursor);
    } finally {
      this.starting = undefined;
      if (!this.state()) {
        this.pointerId = undefined;
        this.pointerType = undefined;
        this.sourceElement = undefined;
        this.targetWindow = undefined;
      }
    }
  }

  /** The drag in flight as a collapse policy is told about it. See
   *  `DragEngine.collapseDrag`. */
  collapseDrag(): CollapseDrag | null {
    return this.engine.collapseDrag();
  }

  /** Hand this container's child order to the host. See
   *  `DragEngine.registerOrderControl`. */
  registerOrderControl(id: NodeId, commit: ChildOrderCommit): () => void {
    return this.engine.registerOrderControl(id, commit);
  }

  updateHoverByPoint(x: number, y: number): void {
    this.engine.updateHoverByPoint(x, y);
  }

  drop(point?: Point): void {
    this.engine.drop(point);
  }

  cancel(reason: DragCancelReason = 'outside'): void {
    this.engine.cancel(reason);
  }

  /** The newest registration's element for `id` that is mounted. */
  private elementOf(id: NodeId): Element | null {
    const layers = this.elements.get(id) ?? [];
    for (let i = layers.length - 1; i >= 0; i--) {
      const el = layers[i]!.element();
      if (el) return el;
    }
    return null;
  }

  /** Stamp `data-drop-target` / `data-drop-rejected` onto the hovered element
   *  so CSS can paint affordances. Clears them on hover-leave / drop / cancel. */
  private reflectHover(state: DragState | null, onlyIfElementChanged = false): void {
    const next = state?.hover ?? null;
    const el = next ? this.elementOf(next.targetId) : null;
    if (onlyIfElementChanged && this.stamped === el) return;
    if (this.stamped !== null && this.stamped !== el) {
      this.stamped.removeAttribute('data-drop-target');
      this.stamped.removeAttribute('data-drop-rejected');
    }
    this.stamped = el;
    if (!next || !el) return;
    el.setAttribute(next.accepted ? 'data-drop-target' : 'data-drop-rejected', 'true');
    el.removeAttribute(next.accepted ? 'data-drop-rejected' : 'data-drop-target');
  }

  /** Window-level pointerup safety net. The DragHandle's onPointerUp is the
   *  primary drop trigger, but setPointerCapture can be silently lost (cursor
   *  leaves the window, the captured element gets unmounted by a re-render,
   *  browser edge cases). Without this fallback, a missed pointerup leaves
   *  the controller permanently active — ghost stuck, future drags rejected. */
  private bindWindowUp(): void {
    if (this.unbindRelease) return;
    const targetWindow =
      this.targetWindow === undefined
        ? typeof window === 'undefined'
          ? undefined
          : window
        : this.targetWindow;
    const stopRelease = watchRelease(
      this.pointerId,
      {
        up: (event) => {
          if (!this.state()) return;
          trace('dnd', 'window pointerup safety net fired — dispatching drop');
          this.drop({ x: event.clientX, y: event.clientY });
        },
        // The browser took the pointer away (a scroll, a system gesture), which
        // the user did not mean as a release, so nothing commits.
        cancel: () => {
          if (!this.state()) return;
          trace('dnd', 'window pointercancel safety net fired — dispatching cancel');
          this.cancel('outside');
        },
      },
      targetWindow ? { targetWindow } : { targetWindow: null },
    );
    const blur = () => this.cancel('outside');
    targetWindow?.addEventListener('blur', blur);
    this.unbindRelease = () => {
      stopRelease();
      targetWindow?.removeEventListener('blur', blur);
    };
  }

  private bindWindowScroll(): void {
    if (this.unbindScroll) return;
    const view =
      this.targetWindow === undefined
        ? typeof window === 'undefined'
          ? undefined
          : window
        : this.targetWindow;
    const refresh = () => {
      this.syncShadowScroll?.();
      this.engine.refreshHoverGeometry();
    };
    const roots = this.dragShadows;
    const sync = () => {
      const current = () => this.syncShadowScroll === sync;
      const wanted = new Set<ShadowRoot>();
      const addRoots = (element: Element | null | undefined) => {
        if (
          !element ||
          element.isConnected === false ||
          (view && element.ownerDocument !== view.document)
        )
          return;
        for (let node: Element | null = element; node; node = composedParent(node)) {
          const root = node.getRootNode?.();
          if (root && 'host' in root && (root as ShadowRoot).host.isConnected !== false) {
            wanted.add(root as ShadowRoot);
          }
        }
      };
      addRoots(this.sourceElement);
      for (const layers of this.elements.values()) {
        for (const layer of layers) {
          addRoots(layer.readElement());
          if (!current()) return;
          addRoots(layer.scrollElement());
          if (!current()) return;
        }
      }
      for (const root of roots) {
        if (!current()) return;
        if (wanted.has(root)) continue;
        root.removeEventListener('scroll', refresh, true);
        this.publishDragShadow(root, false);
      }
      for (const root of wanted) {
        if (!current()) return;
        if (roots.has(root)) continue;
        root.addEventListener('scroll', refresh, true);
        this.publishDragShadow(root, true);
      }
    };
    this.syncShadowScroll = sync;
    view?.addEventListener('scroll', refresh, true);
    this.unbindScroll = () => {
      this.syncShadowScroll = null;
      view?.removeEventListener('scroll', refresh, true);
      for (const root of roots) {
        root.removeEventListener('scroll', refresh, true);
        this.publishDragShadow(root, false);
      }
    };
    this.syncShadowScroll();
  }
}
