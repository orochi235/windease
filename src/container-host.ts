import { type CollapseDrag, resolveCollapse } from './collapse.js';
import { checkStrategyConfig } from './layout/config-check.js';
import { splitPreviewPlacements } from './layout/split-preview.js';
import {
  childToLayoutItem,
  getPublishedChildren,
  nodeToLayoutItem,
  runStrategyForContainer,
} from './layout-node-adapter.js';
import type {
  Affordance,
  LayoutEvent,
  LayoutItem,
  LayoutPreview,
  LayoutResult,
  LayoutStrategy,
  Overflow,
  PlacedRect,
  PlacementProposal,
  Size,
  StickyInset,
  StrategyCommand,
  StrategyRegistry,
} from './layout-types.js';
import type { ContainerCap, NodeId } from './node.js';
import { SPLIT_STRATEGY_ID, type Store } from './store.js';
import { trace } from './trace.js';
import { IDENTITY_VIEW, type View } from './view.js';
import { layoutPointIn } from './view-dom.js';

/**
 * One layout pass's result as a host consumes it: where each child goes, what
 * is grabbable, what didn't fit, and the viewport it was computed against.
 * `viewport` is null before the host has reported a size, when `placements`
 * is empty rather than guessed.
 */
export interface ContainerLayout {
  placements: Map<NodeId, PlacedRect>;
  affordances: Affordance[];
  unplaced: NodeId[];
  viewport: { w: number; h: number } | null;
  /** True when these placements came from a `preview` input. */
  isPreview: boolean;
  /**
   * How far the placed content exceeds the viewport per axis, absent when it
   * fits. A binding sizes its inner box to `viewport + overflow` so a
   * scrolling wrapper has something to scroll, and offsets it by `left` / `top`
   * so content at negative coordinates lands inside that wrapper too.
   */
  overflow?: Overflow;
  /**
   * `'placed'` when these came from a strategy run, `'flow'` when the container
   * declared `hints.render: 'flow'` and the browser arranges its children. A
   * flow layout carries no placements, affordances or overflow — a binding
   * renders the children in order and lets CSS position them.
   */
  mode: 'placed' | 'flow';
  /**
   * Per-placement values the strategy attached and the core never read. Absent
   * unless the strategy emitted some. See `LayoutResult.channels`.
   */
  channels?: Map<NodeId, Record<string, number>>;
  /**
   * Placements that stay in view while the container scrolls, with the inset
   * each holds from the visible edge. Absent unless the strategy emitted some.
   * A binding shows a listed child at `stuckRect(placement, inset, scroll)`.
   */
  sticky?: Map<NodeId, StickyInset>;
  /**
   * How far this container's content is scrolled away from its origin. Zero
   * unless a host reports otherwise through `setScroll`.
   *
   * Placements are unscrolled — the strategy lays out the whole extent and
   * knows nothing about what is on screen. A binding that needs a pane's
   * *visible* position subtracts this: each container answers for its own
   * scroll and the composition of the chain gives one space for the tree.
   */
  scroll: { x: number; y: number };
  /**
   * The pan and zoom this container is shown at. Identity unless a host
   * reports otherwise through `setView`.
   *
   * Like `scroll`, a presentation transform: placements are in layout pixels
   * whatever the view, and a binding scales the box it draws them in. A pointer
   * delta in screen pixels divides by `scale` before it reaches a strategy.
   */
  view: View;
}

/** What produced a controlled child's proposed placement. */
export interface PlacementChange {
  /** The affordance whose gesture produced it. */
  affordanceId: string;
  /** The container the gesture ran in. */
  parentId: NodeId;
}

/**
 * Receives the placement a gesture *would* have written, for a child whose
 * placement the host owns. Registering one makes that child controlled: the
 * gesture no longer writes to the store, and the host commits by re-rendering.
 *
 * The bag is the whole placement as it would have stood, not just the keys the
 * gesture touched — a host that stored a patch would drift from the store's
 * copy on the first key a later gesture removes.
 */
export type PlacementCommit = (
  nextPlacement: Readonly<Record<string, unknown>>,
  change: PlacementChange,
) => void;

/** `affects` carries only real child ids, so a miss resolves to false rather than throwing. */
function affectsResizeLocked(store: Store, affects: Affordance['affects']): boolean {
  return affects?.some((cid) => store.isLocked(cid as NodeId, 'resize')) === true;
}

/** Placement bags are JSON-safe by contract and a few keys wide, so comparing
 *  by value costs nothing measurable. Identity would report every gesture as a
 *  change: a strategy rebuilds `size` as a fresh object on each write. */
function placementEqual(
  a: Readonly<Record<string, unknown>>,
  b: Readonly<Record<string, unknown>>,
): boolean {
  const ka = Object.keys(a);
  if (ka.length !== Object.keys(b).length) return false;
  for (const k of ka) {
    if (!(k in b)) return false;
    const va = a[k];
    const vb = b[k];
    if (va === vb) continue;
    if (typeof va !== 'object' || typeof vb !== 'object' || va === null || vb === null)
      return false;
    if (JSON.stringify(va) !== JSON.stringify(vb)) return false;
  }
  return true;
}

function patchedPlacement(
  placement: Readonly<Record<string, unknown>>,
  patch: Readonly<Record<string, unknown>>,
): Record<string, unknown> {
  const next: Record<string, unknown> = { ...placement };
  for (const [key, value] of Object.entries(patch)) {
    if (value === undefined) delete next[key];
    else next[key] = value;
  }
  return next;
}

const NO_SCROLL = { x: 0, y: 0 } as const;

interface NaturalObservation {
  key: string;
  element: Element;
}

const EMPTY: ContainerLayout = {
  placements: new Map(),
  affordances: [],
  unplaced: [],
  viewport: null,
  isPreview: false,
  mode: 'placed',
  scroll: NO_SCROLL,
  view: IDENTITY_VIEW,
};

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
  readonly #store: Store;
  readonly #parentId: NodeId;
  readonly #registry: StrategyRegistry;
  readonly #listeners = new Set<() => void>();
  readonly #unsubs: Array<() => void> = [];
  readonly #placementControls = new Map<NodeId, PlacementCommit>();

  #viewport: { w: number; h: number } | null = null;
  #scroll: { x: number; y: number } = NO_SCROLL;
  #view: View = IDENTITY_VIEW;
  #scrollTeardown: (() => void) | null = null;
  #pointerTeardown: (() => void) | null = null;
  #checkedConfig: { strategy: LayoutStrategy<unknown>; config: unknown } | undefined;
  #preview: LayoutPreview | null = null;
  #pointer: { x: number; y: number } | null = null;
  #drag: CollapseDrag | null = null;
  #collapsed = '';
  #observer: ResizeObserver | null = null;
  readonly #natural = new Map<string, { w: number; h: number }>();
  #naturalObserver: ResizeObserver | null = null;
  readonly #naturalTargets = new Map<Element, NaturalObservation>();
  readonly #naturalOwners = new Map<string, NaturalObservation>();
  #cache: ContainerLayout | null = null;
  #cachedChildren: ReadonlySet<NodeId> = new Set();
  #dirty = false;
  #containerRef: ContainerCap | undefined;
  #destroyed: boolean;

  constructor(
    store: Store,
    parentId: NodeId,
    registry: StrategyRegistry,
    options?: { detached?: boolean },
  ) {
    this.#store = store;
    this.#parentId = parentId;
    this.#registry = registry;
    this.#destroyed = options?.detached ?? false;
    if (!this.#destroyed) this.#wire();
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
    if (!this.#destroyed) return;
    this.#destroyed = false;
    this.#wire();
    this.#invalidate();
  }

  #wire(): void {
    const store = this.#store;
    this.#containerRef = store.getNode(this.#parentId)?.container;
    let publishedChild = false;

    // Mirrors what the React hook watched: the parent node's container
    // reference, plus two events whose effects that reference cannot show.
    this.#unsubs.push(
      store.subscribe(() => {
        const next = this.#store.getNode(this.#parentId)?.container;
        if (next !== this.#containerRef || publishedChild) {
          this.#containerRef = next;
          publishedChild = false;
          this.#invalidate();
        }
        this.#recollapse();
      }),
    );
    // A child empties or fills through its own children, which no listener
    // below hears about: they watch this container and its children only.
    for (const name of [
      'node.registered',
      'node.unregistered',
      'node.moved',
      'node.transitioned',
      'node.cascadeDestroyed',
    ] as const) {
      this.#unsubs.push(store.events.on(name, () => this.#recollapse()));
    }
    // `store.subscribe` above notifies on a later tick, so on its own it
    // leaves a window where a read taken right after a mutation sees the old
    // snapshot. These events fire synchronously and close it. The catch-all
    // stays as the backstop: anything not enumerated here is still caught,
    // just a tick late.
    const self = (e: { id: NodeId }) => e.id === this.#parentId;
    const child = (e: { id: NodeId }) =>
      this.#store.getChildren(this.#parentId).some((c) => c.id === e.id);
    // An unregistered child has already left `childOrder` when its event fires.
    const formerChild = (e: { id: NodeId }) => this.#cachedChildren.has(e.id);
    // A truth event may have invalidated a layout that was read again while
    // publication was still held. Invalidate when that child actually lands.
    this.#unsubs.push(
      store.events.on('throttle.published', (e) => {
        if (child(e) || formerChild(e)) publishedChild = true;
      }),
    );

    for (const name of [
      'container.stateChanged',
      'container.configChanged',
      'container.strategyChanged',
    ] as const) {
      this.#unsubs.push(store.events.on(name, (e) => self(e) && this.#invalidate()));
    }
    this.#unsubs.push(
      store.events.on('node.unregistered', (e) => {
        this.#forgetNatural(e.id);
        if (self(e) || formerChild(e)) this.#invalidate();
      }),
    );
    for (const name of [
      'node.registered',
      'node.placementChanged',
      'node.pinnedChanged',
      'node.metaChanged',
      'node.hintsChanged',
    ] as const) {
      this.#unsubs.push(store.events.on(name, (e) => (self(e) || child(e)) && this.#invalidate()));
    }
    // Lifecycle decides which children are visible, so it changes the item set.
    this.#unsubs.push(
      store.events.on('node.transitioned', (e) => {
        if (e.machine !== 'lifecycle') return;
        if (
          e.to === 'destroyed' &&
          store.getNodeTruth(e.id)?.membership?.parentId === this.#parentId
        )
          this.#depart(e.id);
        if (self(e) || child(e)) this.#invalidate();
      }),
    );
    this.#unsubs.push(
      store.events.on('node.reordered', (e) => {
        if (e.parentId === this.#parentId) this.#invalidate();
      }),
    );
    this.#unsubs.push(
      store.events.on('node.moved', (e) => {
        if (e.fromParentId === this.#parentId && e.toParentId !== this.#parentId) {
          this.#forgetNatural(e.id);
          this.#depart(e.id);
        }
        if (e.fromParentId === this.#parentId || e.toParentId === this.#parentId) {
          this.#invalidate();
        }
      }),
    );
    this.#unsubs.push(
      store.events.on('node.cascadeDestroyed', (e) => {
        if (e.parentId === this.#parentId) this.#invalidate();
      }),
    );
    // `node.moved` fires mid-move; the transit settling to idle is its end.
    const arriving = new Set<NodeId>();
    this.#unsubs.push(
      store.events.on('node.moved', (e) => {
        if (e.toParentId === this.#parentId && e.fromParentId !== this.#parentId) {
          arriving.add(e.id);
        }
      }),
    );
    this.#unsubs.push(
      store.events.on('node.transitioned', (e) => {
        if (e.machine === 'transit' && e.to === 'idle' && arriving.delete(e.id))
          this.#land(e.id, arriving);
      }),
    );
    // A resize lock lands on a *child*, leaving the parent's reference
    // untouched — without the child clause the layout goes stale holding
    // affordances the lock forbids.
    this.#unsubs.push(
      store.events.on('node.lockChanged', (e) => {
        if (
          e.id === this.#parentId ||
          this.#store.getChildren(this.#parentId).some((c) => c.id === e.id)
        ) {
          this.#invalidate();
        }
      }),
    );
  }

  /** Measure `el` and keep measuring it. Returns a teardown.
   *
   *  A binding with no fixed viewport (`<Panel container>`) reaches this on
   *  every mount, so an environment without ResizeObserver has to hold at the
   *  last known viewport rather than throw — same contract as `observeNatural`. */
  observe(el: Element): () => void {
    if (typeof ResizeObserver === 'undefined') return () => {};
    this.#observer?.disconnect();
    const ro = new ResizeObserver((entries) => {
      const r = entries[0]?.contentRect;
      if (r) this.setViewport({ w: r.width, h: r.height });
    });
    ro.observe(el);
    this.#observer = ro;
    return () => {
      ro.disconnect();
      if (this.#observer === ro) this.#observer = null;
    };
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
    this.#writeNatural(String(id), size);
  }

  #writeNatural(key: string, size: { w: number; h: number } | null): void {
    const prev = this.#natural.get(key);
    if (size === null) {
      if (!prev) return;
      this.#natural.delete(key);
      this.#invalidate();
      return;
    }
    if (prev && Math.abs(prev.w - size.w) < 0.5 && Math.abs(prev.h - size.h) < 0.5) return;
    this.#natural.set(key, size);
    trace('layout', `natural: ${key} → ${Math.round(size.w)}×${Math.round(size.h)}`);
    this.#invalidate();
  }

  #forgetNatural(key: string): void {
    const binding = this.#naturalOwners.get(key);
    if (binding) {
      this.#naturalOwners.delete(key);
      this.#naturalTargets.delete(binding.element);
      this.#naturalObserver?.unobserve(binding.element);
    }
    this.#writeNatural(key, null);
  }

  /**
   * Measure `el` as `id`'s content extent and keep measuring it. Returns a
   * teardown. The DOM convenience over `setNaturalSize`, mirroring
   * `observe` / `setViewport`.
   *
   * `el` must not be the element the layout sizes, or the measurement is of
   * the extent just written and the two never converge — pass an inner element
   * whose height is its content's.
   */
  observeNatural(id: NodeId, el: Element): () => void {
    const key = String(id);
    // A content-sized pane reaches this on every mount, unlike `observe`,
    // which a fixed viewport skips. Environments without ResizeObserver (jsdom)
    // must render the fallback size rather than throw.
    if (typeof ResizeObserver === 'undefined') return () => {};
    this.#naturalObserver ??= new ResizeObserver((entries) => {
      for (const entry of entries) {
        const owner = this.#naturalTargets.get(entry.target);
        if (!owner) continue;
        const r = entry.contentRect;
        this.#writeNatural(owner.key, { w: r.width, h: r.height });
      }
    });
    const previous = this.#naturalTargets.get(el);
    if (previous && previous.key !== key) this.#forgetNatural(previous.key);
    if (this.#naturalOwners.has(key)) this.#forgetNatural(key);
    const binding = { key, element: el };
    this.#naturalTargets.set(el, binding);
    this.#naturalOwners.set(key, binding);
    this.#naturalObserver.observe(el);
    return () => {
      if (this.#naturalOwners.get(key) === binding) this.#forgetNatural(key);
    };
  }

  /** Set the viewport directly. The headless path — no DOM required. */
  setViewport(v: { w: number; h: number }): void {
    if (this.#viewport && this.#viewport.w === v.w && this.#viewport.h === v.h) return;
    this.#viewport = v;
    this.#invalidate();
  }

  /**
   * Report how far this container's content is scrolled. The headless path —
   * a canvas host panning its own surface has no DOM scroll box to read, and
   * says so here. `observeScroll` is the DOM convenience over it.
   *
   * Does not re-run the strategy. Scroll moves where placements are shown, not
   * what they are, and a scroll event arrives per frame; the cached result is
   * republished with the new offset instead.
   */
  setScroll(s: { x: number; y: number }): void {
    if (this.#scroll.x === s.x && this.#scroll.y === s.y) return;
    this.#scroll = s;
    trace('layout', `scroll: ${this.#parentId} → ${Math.round(s.x)},${Math.round(s.y)}`);
    this.#republish();
  }

  /**
   * Track `el`'s scroll offset and keep tracking it. Returns a teardown.
   *
   * `el` is whichever element actually scrolls for this container — usually
   * the wrapper the consumer put `overflow: auto` on, not the container box
   * itself, which is sized to `viewport + overflow` precisely so it does not.
   */
  observeScroll(el: Element): () => void {
    const previous = this.#scrollTeardown;
    this.#scrollTeardown = null;
    previous?.();
    const read = () => this.setScroll({ x: el.scrollLeft, y: el.scrollTop });
    el.addEventListener('scroll', read, { passive: true });
    const off = () => {
      el.removeEventListener('scroll', read);
      if (this.#scrollTeardown !== off) return;
      this.#scrollTeardown = null;
      this.setScroll(NO_SCROLL);
    };
    this.#scrollTeardown = off;
    read();
    return off;
  }

  /**
   * Set the pan and zoom this container is shown at. The headless path — a
   * canvas host says what it draws at, and a DOM binding applies it as a CSS
   * transform on the laid-out box.
   *
   * Does not re-run the strategy, for the reason `setScroll` does not. A scale
   * that is not a positive finite number is refused with a `layout` trace.
   */
  setView(v: View): void {
    if (!(Number.isFinite(v.scale) && v.scale > 0) || !Number.isFinite(v.x + v.y)) {
      trace('layout', `view: ${this.#parentId} refused ${v.x},${v.y}@${v.scale}`);
      return;
    }
    const cur = this.#view;
    if (cur.x === v.x && cur.y === v.y && cur.scale === v.scale) return;
    this.#view = { x: v.x, y: v.y, scale: v.scale };
    trace('layout', `view: ${this.#parentId} → ${Math.round(v.x)},${Math.round(v.y)}@${v.scale}`);
    this.#republish();
  }

  /** The view last set, the identity until then. */
  view(): View {
    return this.#view;
  }

  /** Hand listeners the cached layout with the current scroll and view, without
   *  re-running the strategy — neither moves a placement. */
  #republish(): void {
    if (this.#destroyed) return;
    if (this.#cache && !this.#dirty) {
      this.#cache = { ...this.#cache, scroll: this.#scroll, view: this.#view };
      for (const fn of this.#listeners) fn();
      return;
    }
    this.#invalidate();
  }

  setPreview(p: LayoutPreview | null): void {
    const a = this.#preview;
    const same =
      (a === null && p === null) ||
      (a !== null &&
        p !== null &&
        a.insertId === p.insertId &&
        a.insertIndex === p.insertIndex &&
        a.reorder === p.reorder &&
        a.cursor.x === p.cursor.x &&
        a.cursor.y === p.cursor.y &&
        a.cell?.col === p.cell?.col &&
        a.cell?.row === p.cell?.row &&
        a.split?.ontoId === p.split?.ontoId &&
        a.split?.edge === p.split?.edge &&
        a.split?.axis === p.split?.axis &&
        placementEqual(a.split?.config ?? {}, p.split?.config ?? {}));
    if (same) return;
    this.#preview = p;
    this.#invalidate();
  }

  /**
   * The drag in flight, or `null` once it ends, for a collapse policy that
   * opens an empty child to take one. Re-runs the layout only when it changes
   * what the policy answers.
   */
  setDrag(drag: CollapseDrag | null): void {
    if (this.#drag === drag) return;
    this.#drag = drag;
    this.#recollapse();
  }

  /** Which children the collapse policy holds, and at what extent. */
  #collapseKey(): string {
    if (!this.#store.collapsePolicy) return '';
    const drag = this.#drag;
    let key = '';
    for (const child of this.#store.getChildren(this.#parentId)) {
      const input = { store: this.#store, id: child.id };
      const held = resolveCollapse(drag ? { ...input, drag } : input);
      if (held) key += `${child.id}:${held.extent};`;
    }
    return key;
  }

  /** Invalidate when the collapse policy's answers have moved since the last
   *  layout. Cheap to call often: with no policy it does nothing. */
  #recollapse(): void {
    if (!this.#store.collapsePolicy || this.#dirty) return;
    if (this.#collapseKey() !== this.#collapsed) this.#invalidate();
  }

  /**
   * Where the pointer is over this container, in container-relative px, or
   * `null` once it leaves. A strategy reads it as the `pointer` input.
   *
   * A host only calls this when its strategy reads the input: every change
   * re-runs the layout, which is the point and also the cost. `observePointer`
   * is the DOM convenience over it.
   */
  setPointer(p: { x: number; y: number } | null): void {
    const a = this.#pointer;
    if (a === p) return;
    if (a !== null && p !== null && a.x === p.x && a.y === p.y) return;
    this.#pointer = p;
    this.#invalidate();
  }

  /**
   * Feed {@link setPointer} from `el`'s own pointer events. Returns the
   * unsubscribe. The pure API is `setPointer`; this is the adapter over it,
   * the way `observe` is the adapter over `setViewport`.
   */
  observePointer(el: Element): () => void {
    const previous = this.#pointerTeardown;
    this.#pointerTeardown = null;
    previous?.();
    const move = (e: Event) => {
      const ev = e as PointerEvent;
      this.setPointer(layoutPointIn({ x: ev.clientX, y: ev.clientY }, el));
    };
    const leave = () => this.setPointer(null);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerleave', leave);
    el.addEventListener('pointercancel', leave);
    const off = () => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerleave', leave);
      el.removeEventListener('pointercancel', leave);
      if (this.#pointerTeardown !== off) return;
      this.#pointerTeardown = null;
      this.setPointer(null);
    };
    this.#pointerTeardown = off;
    this.setPointer(null);
    return off;
  }

  /**
   * The current layout. Identity-stable until something invalidates it, which
   * is what lets React use it as a `useSyncExternalStore` snapshot — returning
   * a fresh object per call loops the render forever.
   */
  layout = (): ContainerLayout => {
    if (this.#cache && !this.#dirty) return this.#cache;
    this.#cache = this.#compute();
    this.#dirty = false;
    return this.#cache;
  };

  /**
   * Notified when the layout goes stale. Notifications describe a transition
   * away from a value already read, so a listener that subscribes before the
   * first `layout()` hears nothing until it has read once — there is no
   * "changed" to report before then.
   */
  subscribe = (fn: () => void): (() => void) => {
    this.#listeners.add(fn);
    return () => {
      this.#listeners.delete(fn);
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
    this.#placementControls.set(id, commit);
    trace('layout', `registerPlacementControl: ${id} (total: ${this.#placementControls.size})`);
    return () => {
      if (this.#placementControls.get(id) === commit) this.#placementControls.delete(id);
    };
  }

  /**
   * Write a gesture's placement patch for child `id`: to the store, or, for a
   * controlled child, to its host as the whole placement it would make.
   */
  writePlacement(id: NodeId, patch: Record<string, unknown>, affordanceId: string): void {
    const commit = this.#placementControls.get(id);
    if (!commit) {
      this.#store.patchPlacement(id, patch);
      return;
    }
    const next = patchedPlacement(this.#store.getNodeTruth(id)?.membership?.placement ?? {}, patch);
    trace('layout', `placement write diverted to host: ${id} (${affordanceId})`);
    commit(next, { affordanceId, parentId: this.#parentId });
  }

  /** Apply the uncontrolled patches before notifying any placement owner. */
  #applyPlacements(proposals: readonly PlacementProposal[], affordanceId: string): void {
    const patches = new Map<NodeId, Record<string, unknown>>();
    for (const { id, patch } of proposals) patches.set(id, { ...patches.get(id), ...patch });
    const uncontrolled: PlacementProposal[] = [];
    const notices: { commit: PlacementCommit; next: Record<string, unknown> }[] = [];
    for (const [id, patch] of patches) {
      const membership = this.#store.getNodeTruth(id)?.membership;
      if (membership?.parentId !== this.#parentId) continue;
      const next = patchedPlacement(membership.placement, patch);
      if (placementEqual(membership.placement, next)) continue;
      if (
        ('size' in patch || 'span' in patch || 'share' in patch) &&
        this.#store.isLocked(id, 'resize')
      ) {
        trace(
          'layout',
          `affordance ${affordanceId}: resize proposal refused for locked child ${id}`,
        );
        return;
      }
      const commit = this.#placementControls.get(id);
      if (commit) notices.push({ commit, next });
      else uncontrolled.push({ id, patch });
    }
    const write = () => {
      for (const { id, patch } of uncontrolled) this.#store.patchPlacement(id, patch);
    };
    if (uncontrolled.length > 1) this.#store.transact(write, affordanceId);
    else write();
    for (const { commit, next } of notices)
      commit(next, { affordanceId, parentId: this.#parentId });
  }

  #incomingLayoutItem(id: NodeId): LayoutItem | undefined {
    const node = this.#store.getNodeTruth(id);
    if (!node || node.membership?.parentId === this.#parentId) return undefined;
    const item = nodeToLayoutItem(node);
    if (item.placement) delete item.placement.cell;
    return item;
  }

  /**
   * The empty cell under `point`, in this container's layout pixels, from the
   * strategy's `cellAt`. Undefined before the first measurement, for a
   * strategy without the hook, or where no free cell is.
   */
  cellAt(
    point: { x: number; y: number },
    sourceId?: NodeId,
  ): { col: number; row: number } | undefined {
    const container = this.#store.getNode(this.#parentId)?.container;
    const viewport = this.#viewport;
    if (!container || !viewport) return undefined;
    const strategy = this.#registry.get(container.strategyId);
    if (!strategy?.cellAt) return undefined;
    const incoming = sourceId === undefined ? undefined : this.#incomingLayoutItem(sourceId);
    return strategy.cellAt({
      items: this.#visibleItems(),
      container: viewport,
      options: (container.config ?? {}) as Record<string, unknown>,
      point,
      ...(sourceId !== undefined ? { sourceId } : {}),
      ...(incoming ? { insertItem: incoming } : {}),
      state: this.#store.getContainerState(this.#parentId),
    });
  }

  /**
   * Feed a strategy event (e.g. a gutter drag delta) into the container's
   * `reduce()` and persist the result. No-op when a lock forbids it.
   */
  dispatchAffordance(input: LayoutEvent): void {
    const event = this.#pointer ? { ...input, layoutPointer: this.#pointer } : input;
    const container = this.#store.getNodeTruth(this.#parentId)?.container;
    const viewport = this.#viewport;
    if (!container || !viewport) return;
    const strategy = this.#registry.get(container.strategyId);
    if (!strategy) return;
    if (this.#store.isLocked(this.#parentId, 'arrange')) {
      trace('layout', `dispatchAffordance ${this.#parentId}: REJECTED (lock.arrange)`);
      return;
    }
    const items = this.#visibleItems();
    const options = (container.config ?? {}) as Record<string, unknown>;
    const current = this.#currentState(strategy, items, options);
    const currentLayout = this.#run(viewport, strategy, current);
    const aff = currentLayout.affordances.find((a) => a.id === event.affordanceId);
    if (!aff) return;
    if (affectsResizeLocked(this.#store, aff.affects)) {
      trace('layout', `dispatchAffordance ${event.affordanceId}: REJECTED (pane lock.resize)`);
      return;
    }
    const proposed = strategy.dispatchAffordance?.({
      event,
      affordance: aff,
      store: this.#store,
      parentId: this.#parentId,
      container: viewport,
      options,
      items,
      state: current,
    });
    if (proposed?.length) this.#applyPlacements(proposed, event.affordanceId);
    if (!strategy.reduce) return;
    const next = strategy.reduce(current as never, event, { container: viewport, options, items });
    if (next === current) return;
    this.#store.setContainerState(this.#parentId, next);
  }

  /**
   * Send `cmd` to the strategy's `command` and store the state it returns: the
   * path for a keyboard shortcut or a button the strategy did not draw. A no-op
   * before a viewport is set, under `lock.arrange`, or when the strategy has no
   * `command`.
   */
  command(cmd: StrategyCommand): void {
    const container = this.#store.getNode(this.#parentId)?.container;
    const viewport = this.#viewport;
    if (!container || !viewport) return;
    const strategy = this.#registry.get(container.strategyId);
    if (!strategy?.command) {
      trace('layout', `command ${cmd.type} on ${this.#parentId}: strategy has no command`);
      return;
    }
    if (this.#store.isLocked(this.#parentId, 'arrange')) {
      trace('layout', `command ${cmd.type} on ${this.#parentId}: REJECTED (lock.arrange)`);
      return;
    }
    const items = this.#visibleItems();
    const options = (container.config ?? {}) as Record<string, unknown>;
    const current = this.#currentState(strategy, items, options);
    const next = strategy.command(current as never, cmd, { container: viewport, options, items });
    if (next === current) return;
    this.#store.setContainerState(this.#parentId, next);
  }

  #land(id: NodeId, arriving: ReadonlySet<NodeId>): void {
    if (this.#destroyed) return;
    const container = this.#store.getNodeTruth(this.#parentId)?.container;
    if (!container) return;
    const strategy = this.#registry.get(container.strategyId);
    if (!strategy?.land) return;
    const items = this.#visibleItems().filter((item) => !arriving.has(item.id as NodeId));
    const options = (container.config ?? {}) as Record<string, unknown>;
    const current = this.#currentState(strategy, items, options);
    const next = strategy.land({
      ids: [id],
      state: current as never,
      store: this.#store,
      parentId: this.#parentId,
      container: this.#viewport,
      options,
      items,
    });
    if (next === current || this.#store.isLocked(this.#parentId, 'arrange')) return;
    this.#store.setContainerState(this.#parentId, next);
  }

  #depart(id: NodeId): void {
    const container = this.#store.getNodeTruth(this.#parentId)?.container;
    if (container?.state === undefined) return;
    const strategy = this.#registry.get(container.strategyId);
    if (!strategy?.depart) return;
    const next = strategy.depart(id, container.state);
    if (next !== container.state)
      this.#store.setContainerState(this.#parentId, next, { force: true });
  }

  #currentState(
    strategy: LayoutStrategy<unknown, string, unknown>,
    items: LayoutItem[],
    options: Record<string, unknown>,
  ): unknown {
    return (
      this.#store.getContainerState(this.#parentId) ??
      (strategy.initialState ? strategy.initialState(items, options) : undefined)
    );
  }

  destroy(): void {
    if (this.#destroyed) return;
    this.#destroyed = true;
    this.#observer?.disconnect();
    this.#observer = null;
    this.#naturalObserver?.disconnect();
    this.#naturalObserver = null;
    this.#scrollTeardown?.();
    this.#pointerTeardown?.();
    this.#naturalTargets.clear();
    this.#naturalOwners.clear();
    this.#natural.clear();
    this.#placementControls.clear();
    for (const un of this.#unsubs) un();
    this.#unsubs.length = 0;
    this.#listeners.clear();
  }

  #visibleItems() {
    return getPublishedChildren(this.#store, this.#parentId)
      .filter((child) => child.lifecycle.state === 'visible')
      .map((child) =>
        childToLayoutItem(this.#store, child, this.#drag ?? undefined, this.#natural),
      );
  }

  // Coalesces: a mutation fires a synchronous `node.*` event and then, later,
  // the catch-all `store.subscribe`. Notifying once per read is enough — a
  // listener already told the layout is stale gains nothing from being told
  // again before it looks.
  #invalidate(): void {
    if (this.#destroyed || this.#dirty) return;
    this.#dirty = true;
    for (const fn of this.#listeners) fn();
  }

  /** Report config problems once per distinct config, not once per layout —
   *  `#compute` runs on every viewport change and every store notification. */
  #checkConfig(strategy: LayoutStrategy<unknown, string, unknown>, config: unknown): void {
    if (this.#checkedConfig?.strategy === strategy && this.#checkedConfig.config === config) return;
    this.#checkedConfig = { strategy, config };
    if (!strategy.configSpec) return;
    for (const problem of checkStrategyConfig(
      strategy.name,
      config,
      strategy.configSpec,
      strategy.configConflicts,
    )) {
      trace('layout', problem);
    }
  }

  /**
   * Replace the onto-child's slot with the two halves the prospective split
   * would produce. Mutates `placements` and reports whether it could: a
   * registry with no split strategy, or an onto-child the parent did not
   * place, leaves the un-split layout alone rather than a half-applied one.
   */
  #applySplitPreview(
    placements: Map<NodeId, PlacedRect>,
    sourceId: string,
    split: NonNullable<LayoutPreview['split']>,
  ): boolean {
    const slot = placements.get(split.ontoId as NodeId);
    if (!slot) {
      trace('layout', `split preview: ${split.ontoId} unplaced, showing the un-split layout`);
      return false;
    }
    const strategy = this.#registry.get(SPLIT_STRATEGY_ID);
    if (!strategy) {
      trace('layout', `split preview: no '${SPLIT_STRATEGY_ID}' strategy registered`);
      return false;
    }
    const halves = splitPreviewPlacements(
      slot,
      sourceId,
      split,
      strategy as LayoutStrategy<never, string, unknown>,
    );
    if (!halves) return false;
    for (const [id, rect] of halves) placements.set(id as NodeId, rect);
    trace('layout', `split preview: ${sourceId} into ${split.ontoId} ${split.axis}/${split.edge}`);
    return true;
  }

  /**
   * Suppress affordances the lock forbids so a gutter the user can see but
   * not drag never renders. Complements the dispatch guard, which also covers
   * a custom affordance renderer bypassing this path.
   */
  #permitted(affordances: Affordance[]): Affordance[] {
    return this.#store.isLocked(this.#parentId, 'arrange')
      ? []
      : affordances.filter((a) => !affectsResizeLocked(this.#store, a.affects));
  }

  #compute(): ContainerLayout {
    this.#collapsed = this.#collapseKey();
    this.#cachedChildren = new Set(this.#store.getChildren(this.#parentId).map((c) => c.id));
    const node = this.#store.getNodeTruth(this.#parentId);
    const container = node?.container;
    const viewport = this.#viewport;
    // A flow container needs no measurement or strategy result.
    const isFlow = node?.hints?.render === 'flow';
    const strategy =
      container && viewport && !isFlow ? this.#registry.get(container.strategyId) : undefined;
    if (!container || !viewport || !strategy) {
      return {
        ...EMPTY,
        viewport,
        mode: container && isFlow ? 'flow' : 'placed',
        scroll: this.#scroll,
        view: this.#view,
      };
    }
    this.#checkConfig(strategy, container.config);

    const projected = this.#preview;
    const incoming =
      projected && !projected.split
        ? (projected.insertItem ?? this.#incomingLayoutItem(projected.insertId as NodeId))
        : undefined;
    const preview = projected && incoming ? { ...projected, insertItem: incoming } : projected;
    const items = this.#visibleItems();
    const options = (container.config ?? {}) as Record<string, unknown>;
    const state = this.#currentState(strategy, items, options);
    if (preview && !preview.split && strategy.getDropPreview) {
      // A cell drop patches an existing child in place and appends an arrival.
      const from = preview.cell ? items.findIndex((item) => item.id === preview.insertId) : -1;
      const insertIndex = preview.cell ? (from < 0 ? undefined : from) : preview.insertIndex;
      const fast = strategy.getDropPreview({
        items,
        container: viewport,
        options,
        insertId: preview.insertId,
        insertIndex,
        cursor: preview.cursor,
        state,
        ...(preview.insertItem ? { insertItem: preview.insertItem } : {}),
        ...(preview.cell ? { cell: preview.cell } : {}),
        ...(this.#pointer ? { pointer: this.#pointer } : {}),
      });
      if (fast) {
        const out: ContainerLayout = {
          placements: fast.placements as Map<NodeId, PlacedRect>,
          affordances: this.#permitted(fast.affordances ?? []),
          unplaced: (fast.unplaced ?? []) as NodeId[],
          viewport,
          isPreview: fast.accepted,
          mode: 'placed',
          scroll: this.#scroll,
          view: this.#view,
        };
        if (fast.overflow) out.overflow = fast.overflow;
        if (fast.channels) out.channels = fast.channels as Map<NodeId, Record<string, number>>;
        if (fast.sticky) out.sticky = fast.sticky as Map<NodeId, StickyInset>;
        return out;
      }
    }

    let result = this.#run(viewport, strategy, state, preview ?? undefined);
    const split = preview?.split
      ? this.#applySplitPreview(result.placements, preview.insertId, preview.split)
      : true;
    if (!split) result = this.#run(viewport, strategy, state);
    const out: ContainerLayout = {
      placements: result.placements,
      affordances: this.#permitted(result.affordances),
      unplaced: result.unplaced ?? [],
      viewport,
      isPreview: split ? (result.isPreview ?? false) : false,
      mode: 'placed',
      scroll: this.#scroll,
      view: this.#view,
    };
    if (result.overflow) out.overflow = result.overflow;
    if (result.channels) out.channels = result.channels;
    if (result.sticky) out.sticky = result.sticky;
    return out;
  }

  #run(
    viewport: Size,
    strategy: LayoutStrategy<unknown>,
    state: unknown,
    preview?: LayoutPreview,
  ): LayoutResult<NodeId, unknown> {
    return runStrategyForContainer(
      this.#store,
      this.#parentId,
      viewport,
      strategy,
      state,
      preview,
      this.#natural,
      this.#pointer ?? undefined,
      this.#drag ?? undefined,
    );
  }
}
