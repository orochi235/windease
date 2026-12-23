import type { CollapseDrag } from '../collapse.js';
import { elementFrame, holdingAncestors, screenBox } from '../element-frame.js';
import { type PointerSession, startPointerSession } from '../gesture-dom.js';
import type { Size } from '../layout-types.js';
import type { NodeId } from '../node.js';
import type { PreviewOutcome } from '../preview-outcome.js';
import { sameConfig } from '../same-config.js';
import {
  onScreen,
  onScreenDelta,
  type ScreenPoint,
  type ScreenPointInput,
  type ScreenRect,
  screenPoint,
} from '../space.js';
import type { Store } from '../store/index.js';
import { preferDragMeasurements } from '../tear/hosts.js';
import { trace } from '../trace.js';
import { composedParent, contentBoxSize, elementScale, transformedBounds } from '../view-dom.js';
import {
  type AcceptPolicy,
  type ChildOrderCommit,
  type DragCancelReason,
  DragEngine,
  type DragEngineOptions,
  type DragState,
  type FrameScheduler,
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

function documentViewport(document: Document | undefined) {
  const view = document?.defaultView;
  const root = document?.compatMode === 'BackCompat' ? document.body : document?.documentElement;
  const w = root?.clientWidth || view?.innerWidth;
  const h = root?.clientHeight || view?.innerHeight;
  return w && h ? onScreen({ x: 0, y: 0, z: 0, w, h }) : undefined;
}

function clientViewport(el: Element): ScreenRect {
  const document = el.ownerDocument;
  const page = document?.scrollingElement === el ? documentViewport(document) : undefined;
  if (page) return page;
  return elementFrame(el).client;
}

function overflowOf(style: CSSStyleDeclaration, axis: 'x' | 'y'): string {
  return (axis === 'x' ? style.overflowX : style.overflowY) || style.overflow || 'visible';
}

/** CSS propagates body overflow to the viewport when the root leaves it visible. */
function bodyClips(element: Element, bodyStyle: CSSStyleDeclaration, view: Window): boolean {
  const root = element.ownerDocument.documentElement;
  if (!root) return true;
  const rootStyle = view.getComputedStyle(root);
  const contained = (style: CSSStyleDeclaration) =>
    Boolean(style.contain && style.contain !== 'none');
  return (
    contained(rootStyle) ||
    contained(bodyStyle) ||
    overflowOf(rootStyle, 'x') !== 'visible' ||
    overflowOf(rootStyle, 'y') !== 'visible'
  );
}

function overflowClipEdge(parent: Element, style: CSSStyleDeclaration) {
  const tokens = (style.getPropertyValue?.('overflow-clip-margin') ?? '').split(/\s+/);
  const { box, matrix, origin } = elementFrame(parent);
  const px = (size: string) => Number.parseFloat(size) || 0;
  const margin = px(tokens.find((token) => token.endsWith('px')) ?? '');
  if (tokens.includes('border-box')) {
    // Growing the local border box expands its screen bounds by the same
    // projected margin on each opposite edge.
    const { x, y, w, h } = transformedBounds(matrix, {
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
  const page =
    parent.ownerDocument?.scrollingElement === parent
      ? documentViewport(parent.ownerDocument)
      : undefined;
  if (page) {
    // The page scroller clips against the viewport in screen space.
    const { a, d } = matrix;
    return {
      x: page.x + ((a < 0 ? right : left) - margin) * Math.abs(a),
      y: page.y + ((d < 0 ? bottom : top) - margin) * Math.abs(d),
      w: page.w + (2 * margin - left - right) * Math.abs(a),
      h: page.h + (2 * margin - top - bottom) * Math.abs(d),
    };
  }
  const { x, y, w, h } = transformedBounds(matrix, {
    x: (parent.clientLeft ?? 0) + left - margin,
    y: (parent.clientTop ?? 0) + top - margin,
    w: Math.max(0, (parent.clientWidth ?? 0) - left - right) + 2 * margin,
    h: Math.max(0, (parent.clientHeight ?? 0) - top - bottom) + 2 * margin,
  });
  return { x: origin.x + x, y: origin.y + y, w, h };
}

function targetBounds(el: Element, scrollEl: Element | null | undefined) {
  const bounds = { ...screenBox(el) };
  const clip = (axis: 'x' | 'y', viewport: Pick<ScreenRect, 'x' | 'y' | 'w' | 'h'>) => {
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
  for (const { element: parent, style, holds } of holdingAncestors(el)) {
    if (style.display === 'none' || style.contentVisibility === 'hidden') return null;
    if (parent === scrollEl) {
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
    const paint =
      /\b(?:paint|strict|content)\b/.test(style.contain ?? '') ||
      style.contentVisibility === 'auto';
    const x = overflowOf(style, 'x');
    const y = overflowOf(style, 'y');
    if (x === 'visible' && y === 'visible' && !paint) continue;
    const edge = x === 'clip' || y === 'clip' ? overflowClipEdge(parent, style) : undefined;
    const viewport =
      (x !== 'clip' && (x !== 'visible' || paint)) || (y !== 'clip' && (y !== 'visible' || paint))
        ? clientViewport(parent)
        : undefined;
    const horizontal = x === 'clip' ? edge : x !== 'visible' || paint ? viewport : undefined;
    const vertical = y === 'clip' ? edge : y !== 'visible' || paint ? viewport : undefined;
    if (horizontal) clip('x', horizontal);
    if (vertical) clip('y', vertical);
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
  scrollToOffset(element, axis, key, next);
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

interface NaturalSizeReader {
  active: boolean;
  read: (id: NodeId) => Size | undefined;
  contains?: ((element: Element) => boolean) | undefined;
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
  private readonly engine: DragEngine;
  private readonly elements = new Map<NodeId, DropElementRegistration[]>();
  private stamped: Element | null = null;
  private pointerSession: PointerSession | null = null;
  private unbindScroll: (() => ShadowRoot[]) | null = null;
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
  private readonly frameChecks = new Set<() => void>();
  private frame: number | undefined;
  private readonly naturalReaders = new Map<NodeId, NaturalSizeReader[]>();
  private clearSourceMeasurements: (() => void) | undefined;

  constructor(
    private readonly store: Store,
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
      if (this.engine.state() !== state) return;
      if (state) {
        this.reflectHover(state);
        if (this.engine.state() !== state) return;
        this.followPointer();
        this.bindWindowScroll();
        this.scheduleFrameChecks();
      } else {
        if (this.frame !== undefined) rafScheduler.cancel(this.frame);
        this.frame = undefined;
        for (const layers of this.elements.values()) {
          for (const layer of layers) layer.clearScroll();
        }
        const pointerSession = this.pointerSession;
        const unbindScroll = this.unbindScroll;
        this.pointerSession = null;
        this.unbindScroll = null;
        this.syncShadowScroll = null;
        this.pointerId = undefined;
        this.pointerType = undefined;
        this.sourceElement = undefined;
        this.clearSourceMeasurements?.();
        this.clearSourceMeasurements = undefined;
        this.targetWindow = undefined;
        pointerSession?.end();
        const removed = unbindScroll?.();
        this.reflectHover(state);
        for (const root of removed ?? []) {
          for (const listener of this.dragShadowListeners) {
            if (this.dragShadows.has(root)) break;
            this.notifyDragShadow(listener, root, false);
          }
        }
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
    for (const root of this.dragShadows) this.notifyDragShadow(listener, root, true);
    return () => this.dragShadowListeners.delete(listener);
  }

  private publishDragShadow(root: ShadowRoot, present: boolean): void {
    if (present) this.dragShadows.add(root);
    else this.dragShadows.delete(root);
    for (const listener of this.dragShadowListeners) this.notifyDragShadow(listener, root, present);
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

  /**
   * @internal Run `check` once a frame while a drag is active, for a change no DOM
   * observer reports. Every check shares one loop, so keep each to a comparison.
   */
  addFrameCheck(check: () => void): () => void {
    this.frameChecks.add(check);
    this.scheduleFrameChecks();
    return () => this.frameChecks.delete(check);
  }

  private scheduleFrameChecks(): void {
    if (this.frame !== undefined || this.frameChecks.size === 0 || !this.engine.state()) return;
    this.frame = rafScheduler.request(() => {
      this.frame = undefined;
      for (const check of this.frameChecks) check();
      this.scheduleFrameChecks();
    });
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
  registerNaturalSizeReader(
    parentId: NodeId,
    read: (id: NodeId) => Size | undefined,
    contains?: (element: Element) => boolean,
  ): () => void {
    const readers = this.naturalReaders.get(parentId) ?? [];
    this.naturalReaders.set(parentId, readers);
    const registration = { read, contains, active: true };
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
          style?.display === 'none' ||
          style?.contentVisibility === 'hidden'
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
        return el ? screenBox(el) : null;
      },
      layoutExtent: () => {
        const el = registration.element();
        return el && (el.clientWidth || el.clientHeight) ? contentBoxSize(el) : null;
      },
      contentPoint: (point) => {
        const el = registration.element();
        return el ? elementFrame(el).toLayout(point) : { x: point.x, y: point.y };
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
      ...(options?.drawnPlacements ? { drawnPlacements: options.drawnPlacements } : {}),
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
          const local = elementFrame(box).toLayoutDelta(onScreenDelta(dx, dy));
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
      cursor?: ScreenPointInput;
      targetWindow?: Window | null;
      [observePointerDragStart]?: (session: CollapseDrag) => void;
      [pointerDragSource]?: Element;
    },
  ): boolean {
    if (this.state()) return false;
    // Set first: the engine notifies subscribers, which bind the safety net, inside tryBegin.
    this.pointerId = options?.pointerId;
    this.pointerType = options?.pointerType;
    const sourceElement = options?.[pointerDragSource];
    this.sourceElement = sourceElement;
    if (sourceElement) {
      const parent = this.store.truth.getNode(sourceId)?.membership?.parentId;
      if (parent !== undefined) {
        const readers = this.naturalReaders.get(parent);
        for (let index = (readers?.length ?? 0) - 1; index >= 0; index--) {
          const reader = readers?.[index];
          if (!reader?.contains?.(sourceElement)) continue;
          this.clearSourceMeasurements = preferDragMeasurements(this.store, parent, (id) =>
            reader.active ? reader.read(id) : undefined,
          );
          break;
        }
      }
    }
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
        this.clearSourceMeasurements?.();
        this.clearSourceMeasurements = undefined;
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
    if (this.engine.state() !== state) return;
    if (onlyIfElementChanged && this.stamped === el) return;
    const previous = this.stamped;
    if (previous !== null && previous !== el) {
      previous.removeAttribute('data-drop-target');
      if (this.engine.state() !== state) return;
      previous.removeAttribute('data-drop-rejected');
    }
    if (this.engine.state() !== state) return;
    this.stamped = el;
    if (!next || !el) return;
    el.setAttribute(next.accepted ? 'data-drop-target' : 'data-drop-rejected', 'true');
    if (this.engine.state() !== state) return;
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
      view?.removeEventListener('scroll', refresh, true);
      const removed = [...roots];
      roots.clear();
      for (const root of removed) root.removeEventListener('scroll', refresh, true);
      return removed;
    };
    this.syncShadowScroll();
  }
}
