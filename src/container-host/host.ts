import type { CollapseDrag } from '../collapse.js';
import type { DragLog } from '../drag-log.js';
import { releasePlacementHandoff } from '../drag-log.js';
import type {
  Affordance,
  HostPreview,
  LayoutDropCell,
  LayoutEvent,
  Size,
  StrategyCommand,
  StrategyRegistry,
} from '../layout-types.js';
import type { NodeId } from '../node.js';
import type { LayoutPoint } from '../space.js';
import { coreOf, type StoreCore } from '../store/core.js';
import type { MutateOptions, Store } from '../store/index.js';
import { notifyNaturalSizeChange } from '../tear.js';
import type { View } from '../view.js';
import { currentLayout, undisplacedLayout } from './compute.js';
import {
  createDomBindings,
  type DomBindings,
  destroyDom,
  observe,
  observeNatural,
  observePointer,
  observePreviewScroll,
  observeScroll,
  setScrollOrigin,
} from './dom.js';
import {
  setDrag,
  setPointer,
  setPreview,
  setScroll,
  setView,
  setViewport,
  writeNatural,
} from './inputs.js';
import { registerPlacementControl, writePlacement } from './placement.js';
import {
  createHostState,
  type HostState,
  invalidate,
  NO_SCROLL,
  notifyListeners,
} from './state.js';
import {
  cellAt,
  command,
  dispatchAffordance,
  hasLiveBury,
  hasLiveReveal,
} from './strategy-calls.js';
import type { ContainerLayout, NaturalOptions, PlacementCommit, PointerOptions } from './types.js';
import { wire } from './wire.js';

/** Listen while a screen-space preview is bound to its drawing surface. */
export const previewScroll = Symbol('previewScroll');
/** Set the layout origin's offset from the DOM scroller's origin. */
export const scrollOrigin = Symbol('scrollOrigin');
/** Internal projection for drop hit tests while a preview displaces the DOM. */
export const layoutBeforePreview = Symbol('layoutBeforePreview');
/** Internal guard for committing a reveal against live layout inputs. */
export const permitsLiveReveal = Symbol('permitsLiveReveal');
export const permitsLiveBury = Symbol('permitsLiveBury');
/** Disconnect a hidden binding while retaining its external-store subscribers. */
export const detachLayoutHost = Symbol('detachLayoutHost');
export const updatePointerObservation = Symbol('updatePointerObservation');

/**
 * Owns one container's layout: viewport measurement, strategy resolution, the
 * layout run, lock-based affordance suppression, and affordance dispatch. No
 * framework and no rendering — a binding subscribes, reads `layout()`, and
 * turns rects into pixels.
 *
 * One host per container. Nesting is the binding's business: whoever renders a
 * child container constructs that child's host.
 */
export class ContainerHost {
  readonly #s: HostState;
  readonly #core: StoreCore;
  readonly #dom: DomBindings = createDomBindings();

  constructor(
    store: Store,
    parentId: NodeId,
    registry: StrategyRegistry,
    options?: { detached?: boolean; includeChild?: (node: import('../node.js').Node) => boolean },
  ) {
    this.#core = coreOf(store);
    this.#s = createHostState(
      store,
      parentId,
      registry,
      options?.detached ?? false,
      options?.includeChild,
    );
    if (!this.#s.destroyed) wire(this.#s, this);
  }

  /**
   * Wire a detached host or re-wire a host that `destroy()` tore down.
   *
   * React's StrictMode mounts effects, tears them down and mounts them again
   * against the same host, so without this the second mount runs on a host
   * with no subscriptions left — it renders once and then never hears about
   * another change.
   */
  attach(): void {
    if (!this.#s.destroyed) return;
    this.#s.destroyed = false;
    this.#s.placementControlsClosed = false;
    if (!wire(this.#s, this)) return;
    const wasDirty = this.#s.dirty;
    invalidate(this.#s);
    if (wasDirty) notifyListeners(this.#s, this.#s.listeners);
  }

  /** Measure `el` and keep measuring it. Returns a teardown.
   *
   *  A binding with no fixed viewport (`<Panel container>`) reaches this on
   *  every mount, so an environment without ResizeObserver has to hold at the
   *  last known viewport rather than throw — same contract as `observeNatural`. */
  observe(el: Element): () => void {
    return observe(this.#s, this.#dom, el);
  }

  /**
   * Report a child's measured content extent, or drop it with `null`. The
   * headless path for content sizing — no DOM required, and the counterpart to
   * `observeNatural`.
   *
   * Reaches only children whose `hints.sizing` asked to be measured; anything
   * else is stored and ignored. Sub-pixel changes are dropped: a measurement
   * feeds a layout that resizes the measured element, and float churn across
   * that cycle would never settle.
   */
  setNaturalSize(id: NodeId, size: { w: number; h: number } | null): void {
    // A report inside a transaction can arrive before the old pane’s removal event.
    const owner = this.#core.transaction ? this.#core.nodes.get(id)?.lifecycle : undefined;
    writeNatural(this.#s, String(id), size, owner);
  }

  /** The latest content measurement for this child, in layout pixels. */
  naturalSize(id: NodeId): Size | undefined {
    const size = this.#s.natural.get(String(id));
    return size && { ...size };
  }

  /**
   * Measure `el` as `id`'s content extent and keep measuring it. Returns a
   * teardown. The DOM convenience over `setNaturalSize`, mirroring
   * `observe` / `setViewport`.
   *
   * `el` must not be the element the layout sizes, or the measurement is of
   * the extent just written and the two never converge — pass an inner element
   * whose height is its content's. A child sized by its content's width passes
   * `{ width: 'max-content' }`, so `el` can wrap at the width it is given while
   * the report stays the unwrapped width. Open shadow roots are followed on
   * refresh. A root attached without an observable mutation is found on the
   * next refresh. Closed roots are inaccessible.
   * Rebind to measure after a stylesheet-only change that keeps the same box,
   * or supply the new extent through `setNaturalSize`.
   */
  observeNatural(id: NodeId, el: Element, chrome?: Element, options?: NaturalOptions): () => void {
    return observeNatural(this.#s, this.#dom, id, el, chrome, options);
  }

  /** Set the viewport directly, or clear it when no source reports a size. */
  setViewport(v: { w: number; h: number } | null): void {
    setViewport(this.#s, v);
  }

  /**
   * Report how far this container's content is scrolled. The headless path —
   * a canvas host panning its own surface has no DOM scroll box to read, and
   * says so here. `observeScroll` is the DOM convenience over it.
   *
   * Does not re-run the strategy. Scroll moves where placements are shown, not
   * what they are, and a scroll event arrives per frame; the cached result is
   * republished with the new offset instead.
   *
   * `clip` is the size of the frame the content scrolls in, in the pixels the
   * offset is in, so a zoomed container knows how much of its layout shows.
   * Each call states it: left out, the viewport is taken to be all in view.
   */
  setScroll(s: { x: number; y: number }, clip?: { w: number; h: number }): void {
    setScroll(this.#s, s, clip);
  }

  /**
   * Track `el`'s scroll offset and client size and keep tracking it. Returns a teardown.
   *
   * `el` is whichever element actually scrolls for this container — usually
   * the wrapper the consumer put `overflow: auto` on, not the container box
   * itself, which is sized to `viewport + overflow` precisely so it does not.
   */
  [scrollOrigin](x: number, y: number): void {
    setScrollOrigin(this.#s, this.#dom, x, y);
  }

  observeScroll(el: Element): () => void {
    return observeScroll(this.#s, this.#dom, el);
  }

  /**
   * Set the pan and zoom this container is shown at. The headless path — a
   * canvas host says what it draws at, and a DOM binding applies it as a CSS
   * transform on the laid-out box.
   *
   * An observed pointer is reprojected when the binding updates the layout
   * element. A scale that is not positive and finite is refused with a
   * `layout` trace.
   */
  setView(v: View): void {
    setView(this.#s, v);
  }

  /** A copy of the view last set, the identity until then. */
  view(): View {
    return { ...this.#s.view };
  }

  setPreview(p: HostPreview | null): void {
    setPreview(this.#s, p);
  }

  /**
   * The drag in flight, or `null` once it ends, for a collapse policy that
   * opens an empty child to take one. Re-runs the layout only when it changes
   * what the policy answers.
   */
  setDrag(drag: CollapseDrag | null): void {
    setDrag(this.#s, drag);
  }

  /**
   * Where the pointer is over this container, in container-relative px, or
   * `null` once it leaves. A strategy reads it as the `pointer` input.
   *
   * A host only calls this when its strategy reads the input: every change
   * re-runs the layout, which is the point and also the cost. `observePointer`
   * is the DOM convenience over it.
   */
  setPointer(p: LayoutPoint | null): void {
    setPointer(this.#s, p);
  }

  /**
   * Feed {@link setPointer} from `el`'s pointer and scroll events. Coordinates
   * are in the layout element's content, including its own scroll offset.
   * The pointer is absent outside `el`'s box, unless `options.over` is
   * `'panes'` and it is on a pane drawn past it. Returns the unsubscribe.
   */
  [previewScroll](el: Element, read: (scroller: Node) => void): () => void {
    return observePreviewScroll(this.#s, this.#dom, el, read);
  }

  observePointer(el: Element, options?: PointerOptions): () => void {
    return observePointer(this.#s, this.#dom, el, options);
  }

  [updatePointerObservation](over: NonNullable<PointerOptions['over']>): void {
    this.#dom.setPointerOver?.(over);
  }

  /**
   * The current layout. Identity-stable until something invalidates it, which
   * is what lets React use it as a `useSyncExternalStore` snapshot — returning
   * a fresh object per call loops the render forever.
   */
  layout = (): ContainerLayout => {
    return currentLayout(this.#s);
  };

  [layoutBeforePreview](): ContainerLayout {
    return undisplacedLayout(this.#s);
  }

  [permitsLiveBury](affordance: Affordance, victim: NodeId): boolean {
    return hasLiveBury(this.#s, affordance, victim);
  }

  [permitsLiveReveal](affordance: Affordance, travel?: number): boolean {
    return hasLiveReveal(this.#s, affordance, travel);
  }

  /**
   * Notified when the layout goes stale. Notifications describe a transition
   * away from a value already read, so a listener that subscribes before the
   * first `layout()` hears nothing until it has read once — there is no
   * "changed" to report before then.
   */
  subscribe = (fn: () => void): (() => void) => {
    this.#s.listeners.add(fn);
    return () => {
      this.#s.listeners.delete(fn);
    };
  };

  /**
   * Make `id`'s placement controlled: a gesture that would have written it
   * instead hands the bag to `commit` and the store is left untouched. Returns
   * a teardown that restores uncontrolled commits.
   *
   * Scoped to `placement` only. A strategy that keeps its arrangement in
   * container state (split's ratio) is unaffected — that state is not the
   * child's to own.
   */
  registerPlacementControl(id: NodeId, commit: PlacementCommit): () => void {
    return registerPlacementControl(this.#s, id, commit);
  }

  /**
   * Write a gesture's placement patch for child `id`: to the store, or, for a
   * controlled child, to its host as the whole placement it would make.
   */
  writePlacement(
    id: NodeId,
    patch: Record<string, unknown>,
    affordanceId: string,
    opts?: MutateOptions,
  ): void {
    writePlacement(this.#s, id, patch, affordanceId, opts);
  }

  /**
   * The drop cell under `point` in this container’s layout pixels. A strategy
   * can return a displacement priority for an occupied cell. Returns null
   * for a strategy without a cell hook, so callers can fall back to insertion.
   * Returns undefined before measurement or where the strategy offers no cell.
   */
  cellAt(point: { x: number; y: number }, sourceId?: NodeId): LayoutDropCell | null | undefined {
    return cellAt(this.#s, point, sourceId);
  }

  /**
   * Feed a strategy event (e.g. a gutter drag delta) into the container's
   * `reduce()` and persist the result. No-op when a lock forbids it.
   * `written` and `held` are filled synchronously and restored on rollback.
   * `onDispatched` runs after any enclosing transaction commits.
   */
  dispatchAffordance(
    input: LayoutEvent,
    written?: Set<NodeId>,
    held?: Set<NodeId>,
    permits?: (live: Affordance | undefined) => boolean,
    onDispatched?: (live: Affordance) => void,
    log?: DragLog,
  ): boolean {
    return dispatchAffordance(this.#s, input, written, held, permits, onDispatched, log);
  }

  /**
   * Send `cmd` to the strategy's `command` and store the state it returns: the
   * path for a keyboard shortcut or a button the strategy did not draw. A no-op
   * before a viewport is set, under `lock.arrange`, or when the strategy has no
   * `command`.
   */
  command(cmd: StrategyCommand): void {
    command(this.#s, cmd);
  }

  destroy(): void {
    this.#detach(false);
  }

  [detachLayoutHost](): void {
    this.#detach(true);
  }

  #detach(keepListeners: boolean): void {
    const s = this.#s;
    s.destroyed = true;
    s.placementControlsClosed ||= !keepListeners;
    s.preview = null;
    s.handTrials = undefined;
    s.handTrial = undefined;
    s.shownOutcome = undefined;
    s.attemptedOutcome = undefined;
    s.handPreflightCurrent = undefined;
    s.drag = null;
    s.pointer = null;
    destroyDom(this.#dom);
    s.scroll = NO_SCROLL;
    s.clip = null;
    s.naturalReleases.clear();
    const measured = [...s.natural.keys()];
    s.natural.clear();
    invalidate(s);
    for (const [id, control] of s.placementControls) releasePlacementHandoff(s.store, id, control);
    s.placementControls.clear();
    const { unsubs } = s;
    s.unsubs = [];
    if (!keepListeners) s.listeners.clear();
    for (const un of unsubs) un();
    for (const key of measured) notifyNaturalSizeChange(s.store, s.parentId, key);
  }
}
