import { type CollapseDrag, resolveCollapse } from '../collapse.js';
import { Gesture } from '../gesture.js';
import { placementOf } from '../layout/placement-of.js';
import { nodeToLayoutItem } from '../layout-node-adapter.js';
import type { LayoutItem, LayoutStrategy, Rect, Size } from '../layout-types.js';
import type { NodeId } from '../node.js';
import { placeRespectingPins } from '../pinning.js';
import { STACK_STRATEGY_ID, type Store } from '../store.js';
import { containerStateFor, dockNode, floatAncestor, floatNode } from '../tear.js';
import { trace } from '../trace.js';
import { type AxisScale, toLayoutDelta, toLocalPoint } from '../view.js';
import { acceptsConfigAdmits } from './acceptsConfig.js';
import { type ChildOrderCommit, commitControlled } from './controlledOrder.js';
import type { DropIntent } from './dropIntent.js';
import { type EdgeScrollOptions, edgeScrollDelta } from './edgeScroll.js';
import { orderIndexOfSeam, seamOfOrderIndex } from './seamIndex.js';
import { dropSplit, dropStack } from './structuralDrop.js';

export type { ChildOrderChange, ChildOrderCommit } from './controlledOrder.js';

/** Looks up a strategy by id. The engine uses it to consult
 *  `strategy.canAccept` on the prospective post-drop child list. */
export type StrategyLookup = (id: string) => LayoutStrategy<unknown, string, unknown> | undefined;

/**
 * Why a drag ended without a drop: the target refused it, the cursor left every
 * target, the user pressed Escape, or the target went away mid-drag.
 */
export type DragCancelReason = 'rejected' | 'outside' | 'escape' | 'unregistered';

/** A cursor position. Which space it is in depends on the call — hover
 *  samples are viewport coordinates, scroll deltas are pixels per tick. */
export interface Point {
  x: number;
  y: number;
}

/** The engine's public view of a drag in progress: what is moving, what is
 *  under the cursor, and whether that target would take it. */
export interface DragState {
  draggingId: NodeId;
  /** Latest cursor position, in whatever space the host samples in. Always
   *  present during a drag, even when the cursor is outside every registered
   *  drop target. Used by `<DragProvider>` to position the ghost overlay. */
  cursor: Point;
  hover: {
    targetId: NodeId;
    accepted: boolean;
    /** 0-based prospective insertion index, counted among the target's
     *  `visible` children with the dragged node left out — the children a host
     *  renders. The drop translates it to a `childOrder` position, past any
     *  hidden or never-shown children. Undefined when the strategy
     *  gives no positional answer (e.g. splits) or when the target didn't
     *  register a `getInsertionIndex`. */
    insertIndex?: number;
    /** What kind of drop this is, for a target that resolves one. Absent for a
     *  target registering only `getInsertionIndex`. */
    intent?: DropIntent;
    /** The drop tears a tab out of a stack with `tear: 'float'` and floats it
     *  in this target, the stack's nearest floating ancestor. A tear carries
     *  no `intent` or `insertIndex`: the child lands at the cursor. */
    tear?: true;
  } | null;
}

type AcceptItem = LayoutItem & { id: NodeId };

/** What a drop target's `acceptPolicy` is asked about: the child list
 *  `strategy.canAccept` would see for this drop, plus who is being dropped.
 *  A stack or split intent that wraps the onto-child shows no new child: the
 *  source is absent, and the onto-child stands for the group taking its slot. */
export interface AcceptContext {
  items: AcceptItem[];
  options: Record<string, unknown>;
  sourceId: NodeId;
}

/**
 * Overrides `strategy.canAccept` for one drop target. `true` accepts even
 * where the strategy would refuse, `false` refuses, `undefined` defers to it.
 * One that throws is traced and read as `undefined`.
 *
 * Runs on every drag `pointermove` — keep it O(items.length) or smaller.
 */
export type AcceptPolicy = (ctx: AcceptContext) => boolean | undefined;

/**
 * A registered drop target, as data. The host supplies geometry; the engine
 * never measures. `bounds` and `depth` are read once per hover sample, so keep
 * both cheap.
 */
export interface DropTarget {
  /** Where the target is, in the space the host samples cursors in. Null while
   *  the target has no geometry — it is skipped. */
  bounds(): Rect | null;
  /** Screen pixels per layout pixel, when the target is in a scaled view. */
  scale?(): AxisScale;
  /** Innermost-wins tiebreak between overlapping targets: the largest depth
   *  claims the hover. Absent counts as 0. */
  depth?(): number;
  /** Replaces `strategy.canAccept` for this target. `true` accepts even where
   *  the strategy would refuse, `false` refuses, `undefined` defers to it.
   *
   *  Checks run in order `lock.accept`, `config.accepts`, this, then
   *  `strategy.canAccept`. The first two only refuse, so `true` here cannot
   *  override them. */
  acceptPolicy?: AcceptPolicy;
  /** The seam under `point`, counted as `DragState.hover.insertIndex` is. */
  getInsertionIndex?(point: Point): number | undefined;
  /** What kind of drop the cursor is asking for. Takes precedence over
   *  `getInsertionIndex`, which stays for targets that answer only "which
   *  seam". */
  getDropIntent?(point: Point): DropIntent | undefined;
  /** This target resolves `split` intents, so an inner target that cedes can
   *  hand it the hover. */
  splits?: boolean;
  /** Whether this target, resolving no split of its own, gives `point` up to
   *  an enclosing target whose intent there is a split. A stack cedes over
   *  its body and keeps its tab band. */
  cedes?(point: Point): boolean;
  /**
   * The scrolling box this target lives in, if it has one. The engine works
   * out the rate and calls `by`; the host does the scrolling, since what
   * scrolls is a DOM concern. Absent means the target never auto-scrolls.
   */
  scroll?: {
    bounds(): Rect | null;
    /** Return false when the scroller cannot move any farther. */
    by(dx: number, dy: number): boolean | void;
    options?: EdgeScrollOptions;
  };
}

/** Coalesces hover samples. The DOM host schedules per animation frame; a
 *  headless caller can run them synchronously. */
export interface FrameScheduler {
  request(cb: () => void): number;
  cancel(handle: number): void;
}

/** Construction options for {@link DragEngine}. */
export interface DragEngineOptions {
  getStrategy?: StrategyLookup;
  schedule?: FrameScheduler;
  /** Id for a container a stack drop creates, or `drop.wrap` puts a
   *  split-dropped pane in. Defaults to `stack-N`, skipping any id the store
   *  already holds. */
  makeStackId?: () => NodeId;
  /** Container config for a stack a drop creates — `headerSize` above all,
   *  since the strip it reserves room for is the host's to draw and its height
   *  is the host's to know. */
  stackConfig?: Record<string, unknown>;
  /** Id for a container a split drop creates. Defaults to `split-N`, skipping
   *  any id the store already holds. */
  makeSplitId?: () => NodeId;
  /** Container config for the strip a split drop creates, merged over its
   *  `axis` and `fill` and over the `reorder`, `touchScroll`, and `drop` it
   *  takes from the container it splits. */
  splitConfig?: Record<string, unknown>;
}

const immediate: FrameScheduler = {
  request(cb) {
    cb();
    return 0;
  },
  cancel() {},
};

type Listener = (state: DragState | null) => void;

function contains(r: Rect, x: number, y: number): boolean {
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

function sameIntent(a: DropIntent | undefined, b: DropIntent | undefined): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  if (a.kind !== b.kind) return false;
  if (a.kind === 'insert' && b.kind === 'insert') return a.index === b.index;
  if (a.kind === 'cell' && b.kind === 'cell') {
    return a.cell.col === b.cell.col && a.cell.row === b.cell.row;
  }
  if (a.kind === 'stack' && b.kind === 'stack') return a.ontoId === b.ontoId;
  if (a.kind === 'split' && b.kind === 'split') {
    return a.ontoId === b.ontoId && a.edge === b.edge && a.axis === b.axis;
  }
  return false;
}

function sameHover(a: DragState['hover'], b: DragState['hover']): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return a.accepted === b.accepted && sameCandidate(a, b);
}

/** A hover before the accept check has answered: where the drop would land. */
type DropCandidate = Omit<NonNullable<DragState['hover']>, 'accepted'> & { asked?: number };

function sameCandidate(a: DropCandidate, b: DropCandidate): boolean {
  return (
    a.targetId === b.targetId &&
    a.insertIndex === b.insertIndex &&
    a.tear === b.tear &&
    sameIntent(a.intent, b.intent)
  );
}

/**
 * Tracks the active drag and dispatches `store.moveNode` on drop. Ownership,
 * acceptance and hit-testing only — no pointers, no elements, no listeners.
 * A host samples the cursor into `updateHoverByPoint` and calls `drop` /
 * `cancel`; `DragController` is the DOM host that does that.
 */
export class DragEngine {
  private active: DragState | null = null;
  private gesture: Gesture<DropCandidate> | null = null;
  private inFlight: CollapseDrag | null = null;
  private readonly listeners = new Set<Listener>();
  private readonly dropTargets = new Map<NodeId, DropTarget>();
  private targetLayers = new Map<NodeId, DropTarget[]>();
  private readonly orderControls = new Map<NodeId, ChildOrderCommit>();
  private readonly schedule: FrameScheduler;
  private readonly getStrategy: StrategyLookup | undefined;
  private readonly makeStackId: () => NodeId;
  private readonly stackConfig: Record<string, unknown> | undefined;
  private readonly makeSplitId: () => NodeId;
  private readonly splitConfig: Record<string, unknown> | undefined;
  private stackSeq = 0;
  private splitSeq = 0;
  private pendingPoint: Point | null = null;
  private frame: number | null = null;
  private scheduled = false;
  private autoScrolling = false;

  constructor(
    private readonly store: Store,
    options: DragEngineOptions = {},
  ) {
    this.getStrategy = options.getStrategy;
    this.schedule = options.schedule ?? immediate;
    this.makeStackId = options.makeStackId ?? (() => this.nextStackId());
    this.stackConfig = options.stackConfig;
    this.makeSplitId = options.makeSplitId ?? (() => this.nextSplitId());
    this.splitConfig = options.splitConfig;
  }

  state(): DragState | null {
    return this.active;
  }

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  /**
   * Registrations for one id stack: the target the engine asks is the latest,
   * with each field it leaves out answered by the one before. So a host that
   * registers only an `acceptPolicy` for a container keeps the insertion index
   * that container's own registration computes. `getInsertionIndex` and
   * `getDropIntent` go together: giving either replaces both. Removing a
   * registration leaves the rest.
   */
  addDropTarget(id: NodeId, target: DropTarget): () => void {
    const layers = this.targetLayers.get(id) ?? [];
    this.targetLayers.set(id, layers);
    layers.push(target);
    this.mergeTarget(id);
    trace(
      'dnd',
      `registerDropTarget: ${id}${layers.length > 1 ? ` (over ${layers.length - 1} earlier)` : ''} (total: ${this.dropTargets.size})`,
    );
    return () => {
      const at = layers.indexOf(target);
      if (at >= 0) layers.splice(at, 1);
      this.mergeTarget(id);
      trace('dnd', `unregisterDropTarget: ${id} (total: ${this.dropTargets.size})`);
      if (this.active?.hover?.targetId === id && !this.dropTargets.has(id)) {
        trace('dnd', `hovered target ${id} unregistered mid-drag — re-sampling at the cursor`);
        this.resample();
      }
    };
  }

  private mergeTarget(id: NodeId): void {
    const layers = this.targetLayers.get(id) ?? [];
    if (layers.length === 0) {
      this.targetLayers.delete(id);
      this.dropTargets.delete(id);
      return;
    }
    const merged: Record<string, unknown> = {};
    for (const layer of layers) {
      // Where a drop lands is one question with two forms of answer; a layer
      // that gives either replaces both.
      if (layer.getInsertionIndex || layer.getDropIntent) {
        delete merged.getInsertionIndex;
        delete merged.getDropIntent;
      }
      const keys = [
        'bounds',
        'scale',
        'depth',
        'acceptPolicy',
        'getInsertionIndex',
        'getDropIntent',
        'splits',
        'cedes',
        'scroll',
      ] as const;
      for (const key of keys) {
        const value = layer[key];
        if (value !== undefined)
          merged[key] = typeof value === 'function' ? value.bind(layer) : value;
      }
    }
    this.dropTargets.set(id, merged as never as DropTarget);
  }

  /**
   * Declare that `id`'s child order is owned by the host. A drop that would
   * change it calls `commit` with the prospective order instead of mutating
   * the store — the controlled half of `preserveStoreOrder`.
   *
   * Kept in its own registry rather than on `addDropTarget`: it is declared
   * by a different component, on its own lifetime.
   */
  registerOrderControl(id: NodeId, commit: ChildOrderCommit): () => void {
    this.orderControls.set(id, commit);
    trace('dnd', `registerOrderControl: ${id} (total: ${this.orderControls.size})`);
    return () => {
      if (this.orderControls.get(id) === commit) this.orderControls.delete(id);
      trace('dnd', `unregisterOrderControl: ${id} (total: ${this.orderControls.size})`);
    };
  }

  /**
   * The drag in flight as a collapse policy is told about it, or `null` when
   * nothing is being dragged. One object per drag, so `ContainerHost.setDrag`
   * can be handed it on every hover sample and re-run nothing.
   */
  collapseDrag(): CollapseDrag | null {
    return this.inFlight;
  }

  /** Whether the store's collapse policy holds `id` at no extent for this drag.
   *  Such a target has bounds, a line, and nothing to drop on. */
  private shut(id: NodeId): boolean {
    if (!this.store.collapsePolicy) return false;
    const input = { store: this.store, id };
    const drag = this.inFlight;
    return resolveCollapse(drag ? { ...input, drag } : input)?.extent === 0;
  }

  tryBegin(sourceId: NodeId, cursor: Point = { x: 0, y: 0 }): boolean {
    if (this.active) {
      trace(
        'dnd',
        `tryBegin ${sourceId}: REJECTED (drag already active for ${this.active.draggingId})`,
      );
      return false;
    }
    const node = this.store.getNode(sourceId);
    const parentId = node?.membership?.parentId;
    const gesture = new Gesture<DropCandidate>({
      name: `drag ${sourceId}`,
      refuse: () =>
        parentId === undefined
          ? 'no membership'
          : this.store.isLocked(sourceId, 'move')
            ? 'lock.move'
            : this.store.isLocked(parentId, 'dragOut')
              ? 'parent lock.dragOut'
              : null,
      permits: (c) => this.checkAccept(c.targetId, c.intent, c.tear === true),
      commit: (c) => this.commitDrop(c),
      undo: {
        transact: (fn, label) => this.store.transact(fn, label),
        // A cell drop is a move and a placement patch; every other drop is one
        // store call that is its own undo step already.
        label: (c) => (c.intent?.kind === 'cell' ? 'drop to cell' : undefined),
      },
      same: sameCandidate,
      show: (c) => `${c.targetId}@${c.insertIndex ?? c.intent?.kind ?? (c.tear ? 'tear' : '-')}`,
      onEnd: () => this.clear(),
    });
    if (!gesture.begin()) return false;
    this.gesture = gesture;
    this.active = { draggingId: sourceId, cursor, hover: null };
    this.inFlight = {
      ids: [sourceId],
      accepts: (targetId) =>
        this.checkAccept(targetId, undefined, this.tearStrategy(targetId) !== undefined),
    };
    trace(
      'dnd',
      `drag start: ${sourceId} (from parent ${parentId}; ${this.dropTargets.size} drop targets registered)`,
    );
    this.emit();
    return true;
  }

  updateHoverByPoint(x: number, y: number): void {
    if (!this.active) return;
    this.pendingPoint = { x, y };
    this.requestSample();
  }

  /** Sample again where the cursor last was, unless a newer point is queued.
   *  Deferred like any sample, so a target that unregisters and re-registers
   *  in one render is back before it runs. */
  private resample(): void {
    if (!this.active) return;
    this.pendingPoint ??= this.active.cursor;
    this.requestSample();
  }

  private requestSample(): void {
    if (this.scheduled) return;
    this.scheduled = true;
    const handle = this.schedule.request(() => {
      this.scheduled = false;
      this.frame = null;
      const p = this.pendingPoint;
      this.pendingPoint = null;
      if (!p || !this.active) return;
      this.sample(p.x, p.y);
    });
    // A scheduler that runs the callback inline has already cleared the flag,
    // and the handle is stale — keeping it would cancel someone else's frame.
    if (this.scheduled) this.frame = handle;
  }

  private sample(x: number, y: number, scrolling = true): void {
    if (!this.active) return;
    // Cursor always updates, regardless of hover target. The ghost overlay
    // follows the cursor even when over no drop target.
    const under: { id: NodeId; depth: number; target: DropTarget }[] = [];
    for (const [id, target] of this.dropTargets) {
      const r = target.bounds();
      if (!r || !contains(r, x, y) || this.shut(id)) continue;
      under.push({ id, depth: target.depth?.() ?? 0, target });
    }
    if (under.length === 0) {
      this.gesture?.offer(null);
      this.setHover(null, { x, y });
      return;
    }
    // Innermost wins; the first of equal depths, as registration order had it.
    let best = under[0]!;
    for (const u of under) if (u.depth > best.depth) best = u;
    let ceded: DropIntent | undefined;
    if (!best.target.splits && best.target.cedes?.({ x, y })) {
      const outer = under
        .filter((u) => u.depth < best.depth && u.target.splits && this.isWithin(best.id, u.id))
        .sort((a, b) => b.depth - a.depth);
      for (const u of outer) {
        const asked = u.target.getDropIntent?.({ x, y });
        if (asked?.kind !== 'split') continue;
        trace('dnd', `hover: ${best.id} cedes to ${u.id}'s split of ${asked.ontoId}`);
        best = u;
        ceded = asked;
        break;
      }
    }
    const target = this.dropTargets.get(best.id);
    if (scrolling) this.autoScroll(target, x, y);
    if (this.tearStrategy(best.id)) {
      this.offer({ targetId: best.id, tear: true }, { x, y });
      return;
    }
    const intent = ceded ?? target?.getDropIntent?.({ x, y });
    // An intent that names a seam is the authority on the index too, so the
    // two answers cannot disagree about where the drop lands.
    const asked =
      intent === undefined
        ? target?.getInsertionIndex?.({ x, y })
        : intent.kind === 'insert'
          ? intent.index
          : undefined;
    const insertIndex = asked === undefined ? undefined : this.landingIndex(best.id, asked);
    const candidate: DropCandidate = { targetId: best.id };
    if (insertIndex !== undefined) candidate.insertIndex = insertIndex;
    if (asked !== undefined) candidate.asked = asked;
    if (intent !== undefined) candidate.intent = intent;
    this.offer(candidate, { x, y });
  }

  /** Hover `candidate`, armed if the accept checks let it be dropped there. */
  private offer(candidate: DropCandidate, cursor: Point): void {
    const accepted = this.gesture?.offer(candidate) ?? false;
    this.setHover({ ...candidate, accepted }, cursor);
  }

  /**
   * Scroll the hovered target's box toward a cursor held near its edge, and
   * ask for another frame so it keeps going while the cursor stays there —
   * a pointermove alone would scroll one step and stop.
   *
   * The re-entrancy guard is what keeps an inline scheduler (the default, and
   * what the headless tests use) from recursing: it takes one step per real
   * sample instead of looping.
   */
  private autoScroll(target: DropTarget | undefined, x: number, y: number): void {
    const scroll = target?.scroll;
    if (!scroll || this.autoScrolling) return;
    const box = scroll.bounds();
    if (!box) return;
    const d = edgeScrollDelta(box, { x, y }, scroll.options);
    if (d.x === 0 && d.y === 0) return;
    this.autoScrolling = true;
    try {
      if (scroll.by(d.x, d.y) !== false) this.updateHoverByPoint(x, y);
    } finally {
      this.autoScrolling = false;
    }
  }

  /**
   * `targetId`'s strategy when dropping the active drag there is a tear: the
   * source sits in a stack whose config sets `tear: 'float'`, and `targetId`
   * is that stack's nearest ancestor with a strategy that floats children.
   */
  private tearStrategy(targetId: NodeId): LayoutStrategy<unknown, string, unknown> | undefined {
    if (!this.active || !this.getStrategy) return undefined;
    const stackId = this.store.getNode(this.active.draggingId)?.membership?.parentId;
    if (stackId === undefined || stackId === targetId) return undefined;
    const config = this.store.getNode(stackId)?.container?.config as { tear?: unknown } | undefined;
    if (config?.tear !== 'float') return undefined;
    if (floatAncestor(this.store, this.getStrategy, stackId) !== targetId) return undefined;
    const strategyId = this.store.getNode(targetId)?.container?.strategyId;
    return strategyId ? this.getStrategy(strategyId) : undefined;
  }

  private checkAccept(targetId: NodeId, intent?: DropIntent, tear = false): boolean {
    if (!this.active) return false;
    const draggingId = this.active.draggingId;
    const parentId = this.store.getNodeTruth(draggingId)?.membership?.parentId;
    if (
      parentId === undefined ||
      this.store.isLocked(draggingId, 'move') ||
      this.store.isLocked(parentId, 'dragOut')
    ) {
      return false;
    }
    const specialized = tear || (intent !== undefined && intent.kind !== 'insert');
    if (specialized && this.orderControls.has(parentId)) return false;
    if (intent && !this.checkIntent(targetId, draggingId, intent)) return false;
    if (intent?.kind === 'stack' || intent?.kind === 'split') {
      const parent = this.store.getNodeTruth(intent.ontoId as NodeId)?.membership?.parentId;
      if (parent === undefined || (parent !== targetId && !this.checkAccept(parent, intent, tear)))
        return false;
    }
    if (tear && this.store.isLocked(targetId, 'arrange')) {
      trace('dnd', `checkAccept ${targetId}: REJECT (tear into lock.arrange)`);
      return false;
    }
    if (tear && this.orderControls.has(targetId)) {
      trace('dnd', `checkAccept ${targetId}: REJECT (tear into a controlled parent)`);
      return false;
    }
    const container = this.store.getNodeTruth(targetId)?.container;
    if (!container || targetId === draggingId || this.isWithin(targetId, draggingId)) {
      trace('dnd', `checkAccept ${targetId}: REJECT (missing container or cyclic drop)`);
      return false;
    }

    if (this.store.isLocked(targetId, 'accept')) {
      trace('dnd', `checkAccept ${targetId}: REJECT (lock.accept)`);
      return false;
    }

    const target = this.dropTargets.get(targetId);
    const options = (container.config ?? {}) as Record<string, unknown>;
    // A drop within the source's own parent never adds a child, so it cannot
    // make a list the container already holds any worse, even one over capacity.
    const withinParent = parentId === targetId;
    // Building the prospective child list is O(children) on the pointermove
    // path, so only pay for it when something will actually read it, and once.
    let items: AcceptItem[] | undefined;
    const prospective = (): AcceptItem[] => {
      items ??= this.prospectiveItems(targetId, draggingId, tear, intent);
      return items;
    };

    if (
      !acceptsConfigAdmits({
        store: this.store,
        targetId,
        draggingId,
        accepts: options.accepts,
        withinParent,
        prospectiveCount: () => prospective().length,
        tear,
      })
    ) {
      return false;
    }

    const strategy = this.getStrategy?.(container.strategyId);

    if (target?.acceptPolicy || strategy?.canAccept) {
      const items = prospective();

      let verdict: boolean | undefined;
      try {
        verdict = target?.acceptPolicy?.({ items, options, sourceId: draggingId });
      } catch (err) {
        // A policy that throws must not kill the drag; the strategy decides.
        trace('dnd', `checkAccept ${targetId}: acceptPolicy threw, deferring: ${err}`);
        verdict = undefined;
      }
      if (verdict === false) {
        trace('dnd', `checkAccept ${targetId}: REJECT (acceptPolicy said no)`);
        return false;
      }
      if (
        verdict !== true &&
        !withinParent &&
        strategy?.canAccept &&
        !strategy.canAccept(items, options, {
          state: this.store.getContainerState(targetId),
          sourceId: draggingId,
        })
      ) {
        trace(
          'dnd',
          `checkAccept ${targetId}: REJECT (strategy ${strategy.name}.canAccept said no for ${items.length} items)`,
        );
        return false;
      }
      if (verdict === true && strategy?.canAccept) {
        trace('dnd', `checkAccept ${targetId}: acceptPolicy overrode ${strategy.name}.canAccept`);
      }
    }

    return true;
  }

  /** The children `targetId` would hold after the drop, as layout sees them:
   *  spans and placement carried, the source appended if it is new here. A
   *  torn-out source carries the placement its float would write, so a
   *  strategy that tiles some children does not count it among them. A drop
   *  that wraps the onto-child leaves the source out: it lands in the new
   *  group, which takes the onto-child's slot and placement. */
  private prospectiveItems(
    targetId: NodeId,
    draggingId: NodeId,
    tear = false,
    intent?: DropIntent,
  ): AcceptItem[] {
    const items: AcceptItem[] = [];
    const wrap = intent !== undefined && this.wraps(intent);
    let alreadyChild = wrap;
    for (const child of this.store.getChildren(targetId)) {
      if (child.id === draggingId) {
        if (wrap) continue;
        alreadyChild = true;
      }
      if (child.lifecycle.state !== 'visible') continue;
      const item = nodeToLayoutItem(child) as AcceptItem;
      if (child.id === draggingId && intent?.kind === 'cell') {
        item.placement = { ...placementOf(item), cell: intent.cell };
        item.meta = item.placement;
      }
      items.push(item);
    }
    if (!alreadyChild) {
      const source = this.store.getNode(draggingId);
      const item = (source ? nodeToLayoutItem(source) : { id: draggingId }) as AcceptItem;
      if (intent?.kind === 'cell') {
        item.placement = { ...placementOf(item), cell: intent.cell };
        item.meta = item.placement;
      } else if (item.placement?.cell !== undefined) {
        delete item.placement.cell;
      }
      const strategy = tear ? this.tearStrategy(targetId) : undefined;
      if (strategy?.float) {
        const options = (this.store.getNode(targetId)?.container?.config ?? {}) as Record<
          string,
          unknown
        >;
        const { placement } = strategy.float.place({
          id: draggingId,
          at: { x: 0, y: 0 },
          state: containerStateFor(this.store, targetId, strategy),
          options,
        });
        item.placement = { ...placementOf(item), ...placement };
        item.meta = item.placement;
      }
      items.push(item);
    }
    return items;
  }

  /**
   * The seam a drop asked for at `seam` in `targetId` will land at once the
   * pinned children there have kept their slots. Reported on the hover, so the
   * insertion preview shows the slot the drop takes, not one a pin refuses.
   * Pins hold `childOrder` slots, so the check runs there and the answer is
   * counted back in rendered children.
   */
  private landingIndex(targetId: NodeId, seam: number): number {
    const dragging = this.active?.draggingId;
    const order = this.store.getNode(targetId)?.container?.childOrder;
    if (dragging === undefined || !order) return seam;
    const pinnedIndexOf = (id: NodeId) => this.store.getPinnedIndex(id);
    if (!order.some((id) => id !== dragging && pinnedIndexOf(id) !== null)) return seam;
    const spliced = order.filter((id) => id !== dragging);
    const at = Math.max(
      0,
      Math.min(orderIndexOfSeam(this.store, targetId, dragging, seam), spliced.length),
    );
    spliced.splice(at, 0, dragging);
    const landed = placeRespectingPins(spliced, dragging, at, pinnedIndexOf).indexOf(dragging);
    const back = landed === at ? seam : seamOfOrderIndex(this.store, targetId, dragging, landed);
    if (back !== seam) trace('dnd', `hover ${targetId}: index ${seam} → ${back} (pinned)`);
    return back;
  }

  /** Where in `targetId`'s `childOrder` a drop at `seam` inserts. The one
   *  translation every insert commit goes through. */
  private orderIndex(targetId: NodeId, seam: number | undefined): number | undefined {
    const dragging = this.active?.draggingId;
    if (seam === undefined || dragging === undefined) return seam;
    const at = orderIndexOfSeam(this.store, targetId, dragging, seam);
    if (at !== seam)
      trace('dnd', `drop ${targetId}: seam ${seam} → childOrder ${at} (unrendered children)`);
    return at;
  }

  /** Whether committing `intent` wraps the onto-child in a new group, rather
   *  than adding the source to the hovered target's own children. A stack onto
   *  a child of a stack is the exception: `stackNodes` moves the source in. */
  private wraps(intent: DropIntent): boolean {
    if (intent.kind === 'insert' || intent.kind === 'cell') return false;
    if (intent.kind === 'split') return true;
    const parentId = this.store.getNode(intent.ontoId as NodeId)?.membership?.parentId;
    const strategyId =
      parentId === undefined ? undefined : this.store.getNode(parentId)?.container?.strategyId;
    return strategyId !== STACK_STRATEGY_ID;
  }

  /**
   * Whether a non-`insert` intent can commit. The ordinary target checks can't
   * answer these: until now the hovered target *was* the destination, and both
   * a stack and a split reparent the onto-child instead.
   */
  private checkIntent(targetId: NodeId, draggingId: NodeId, intent: DropIntent): boolean {
    if (intent.kind === 'insert') return true;
    if (intent.kind === 'cell') {
      // The host commits a controlled parent's order later, and that move
      // would release the cell written here.
      if (!this.orderControls.has(targetId)) return true;
      trace('dnd', `checkAccept ${targetId}: REJECT (cell drop into a controlled parent)`);
      return false;
    }
    const ontoId = intent.ontoId as NodeId;
    if (ontoId === draggingId) {
      trace('dnd', `checkAccept ${targetId}: REJECT (${intent.kind} onto the dragged node)`);
      return false;
    }
    const onto = this.store.getNodeTruth(ontoId)?.membership;
    if (!onto) return false;
    const wraps = this.wraps(intent);
    if (wraps && this.store.isLocked(ontoId, 'move')) {
      trace(
        'dnd',
        `checkAccept ${targetId}: REJECT (${intent.kind} onto ${ontoId} with lock.move)`,
      );
      return false;
    }
    if (
      this.store.isLocked(onto.parentId, 'arrange') ||
      (wraps && this.store.isLocked(onto.parentId, 'dragOut'))
    ) {
      return false;
    }
    if (intent.kind === 'split') {
      const sourcePlacement = this.store.getNodeTruth(draggingId)?.membership?.placement ?? {};
      if (
        ('size' in sourcePlacement || 'share' in sourcePlacement) &&
        this.store.isLocked(draggingId, 'resize')
      )
        return false;
      if (
        ('size' in onto.placement || 'share' in onto.placement) &&
        this.store.isLocked(ontoId, 'resize')
      )
        return false;
    }
    if (this.isWithin(ontoId, draggingId)) {
      trace(
        'dnd',
        `checkAccept ${targetId}: REJECT (${intent.kind} onto own descendant ${ontoId})`,
      );
      return false;
    }
    // A wrap creates a node the host never asked for, so it cannot be handed to
    // a parent that owns its own child order.
    if (this.orderControls.has(targetId)) {
      trace('dnd', `checkAccept ${targetId}: REJECT (${intent.kind} into a controlled parent)`);
      return false;
    }
    return true;
  }

  /** Whether `id` sits anywhere under `ancestor`. */
  private isWithin(id: NodeId, ancestor: NodeId): boolean {
    let cursor = this.store.getNode(id)?.membership?.parentId;
    while (cursor !== undefined) {
      if (cursor === ancestor) return true;
      cursor = this.store.getNode(cursor)?.membership?.parentId;
    }
    return false;
  }

  private nextStackId(): NodeId {
    let candidate: NodeId;
    do {
      this.stackSeq += 1;
      candidate = `stack-${this.stackSeq}` as NodeId;
    } while (this.store.getNode(candidate) !== undefined);
    return candidate;
  }

  private nextSplitId(): NodeId {
    let candidate: NodeId;
    do {
      this.splitSeq += 1;
      candidate = `split-${this.splitSeq}` as NodeId;
    } while (this.store.getNode(candidate) !== undefined);
    return candidate;
  }

  private setHover(hover: NonNullable<DragState['hover']> | null, cursor: Point): void {
    if (!this.active) return;
    const next: DragState['hover'] = hover
      ? {
          targetId: hover.targetId,
          accepted: hover.accepted,
          ...(hover.insertIndex !== undefined ? { insertIndex: hover.insertIndex } : {}),
          ...(hover.intent !== undefined ? { intent: hover.intent } : {}),
          ...(hover.tear ? { tear: true as const } : {}),
        }
      : null;
    const cursorChanged = this.active.cursor.x !== cursor.x || this.active.cursor.y !== cursor.y;
    if (sameHover(this.active.hover, next) && !cursorChanged) return;
    const previous = this.active.hover;
    this.active = { ...this.active, cursor, hover: next };
    if (next) {
      const prevDesc = previous ? `${previous.targetId}` : 'none';
      trace(
        'dnd',
        `hover: ${prevDesc} → target=${next.targetId} accepted=${next.accepted} insertIndex=${next.insertIndex ?? '-'}${next.tear ? ' tear' : ''} cursor=(${cursor.x},${cursor.y})`,
      );
    } else if (previous) {
      trace(
        'dnd',
        `hover: ${previous.targetId} → none (cursor outside all targets, now (${cursor.x},${cursor.y}))`,
      );
    }
    this.emit();
  }

  drop(point?: Point): void {
    const gesture = this.gesture;
    if (!this.active || !gesture) return;
    const before = this.active.hover?.targetId;
    // Resolve the release even if the cursor stayed still: targets and their
    // intents can change between the last move and the release.
    const latest = point ?? this.pendingPoint ?? (before === undefined ? null : this.active.cursor);
    this.dropPending();
    if (latest) this.sample(latest.x, latest.y, false);
    if (!this.active || this.gesture !== gesture) return;
    const hover = this.active.hover;
    if (!hover || !this.dropTargets.has(hover.targetId)) {
      const previous = hover?.targetId ?? before;
      this.cancel(
        previous !== undefined && !this.dropTargets.has(previous) ? 'unregistered' : 'outside',
      );
      return;
    }
    if (!hover.accepted) {
      this.cancel('rejected');
      return;
    }
    gesture.release();
  }

  /** Carry out the drop the gesture armed. A store refusal is traced, not
   *  thrown: the drag ends either way. */
  private commitDrop(hover: DropCandidate): void {
    if (!this.active) return;
    const { draggingId, cursor } = this.active;
    if (hover.tear) {
      this.dropTear(draggingId, hover.targetId, cursor);
      return;
    }
    if (hover.intent?.kind === 'stack') {
      const ontoId = hover.intent.ontoId as NodeId;
      const parent = this.store.getNodeTruth(ontoId)?.membership?.parentId;
      const from =
        parent !== undefined && !this.wraps(hover.intent)
          ? this.dockingFrom(draggingId, parent)
          : undefined;
      if (parent !== undefined && from) {
        try {
          this.store.transact(() => {
            dockNode(this.store, draggingId, parent, { from });
            this.store.setActiveChild(parent, draggingId);
          }, 'dockStack');
        } catch (err) {
          trace('dnd', `drop failed: ${(err as Error).message}`);
        }
        return;
      }
      dropStack(this.store, draggingId, ontoId, this.makeStackId(), this.stackConfig);
      return;
    }
    if (hover.intent?.kind === 'split') {
      const { ontoId, edge, axis } = hover.intent;
      const parent = this.store.getNodeTruth(ontoId as NodeId)?.membership?.parentId;
      if (parent === undefined) return;
      dropSplit(this.store, {
        draggingId,
        targetId: parent,
        ontoId: ontoId as NodeId,
        axis,
        edge,
        id: this.makeSplitId(),
        wrapId: () => this.makeStackId(),
        splitConfig: this.splitConfig,
      });
      return;
    }
    if (hover.intent?.kind === 'cell') {
      const { cell } = hover.intent;
      const targetId = hover.targetId;
      try {
        // The move releases any cell the child held, and the patch names the
        // new one.
        if (this.store.getNode(draggingId)?.membership?.parentId !== targetId) {
          this.store.moveNode(draggingId, targetId);
        }
        this.store.patchPlacement(draggingId, { cell });
        trace('dnd', `drop: ${draggingId} → ${targetId} cell ${cell.col},${cell.row}`);
      } catch (err) {
        trace('dnd', `drop failed: ${(err as Error).message}`);
      }
      return;
    }
    const at = this.orderIndex(hover.targetId, hover.asked);
    if (commitControlled(this.store, this.orderControls, draggingId, hover.targetId, at)) return;
    try {
      const from = this.dockingFrom(draggingId, hover.targetId);
      if (from) {
        dockNode(this.store, draggingId, hover.targetId, {
          ...(at !== undefined ? { at } : {}),
          from,
        });
      } else {
        this.store.moveNode(draggingId, hover.targetId, at, { clearCell: true });
      }
      trace(
        'dnd',
        `drop: ${draggingId} → ${hover.targetId}@${at ?? 'append'}${from ? ' (dock)' : ''}`,
      );
    } catch (err) {
      trace('dnd', `drop failed: ${(err as Error).message}`);
    }
  }

  /** Float the source in `targetId` with its top-left corner at the cursor. */
  private dropTear(draggingId: NodeId, targetId: NodeId, cursor: Point): void {
    const strategy = this.tearStrategy(targetId);
    const target = this.dropTargets.get(targetId);
    const box = target?.bounds();
    if (!strategy || !box) {
      trace('dnd', `drop failed: tear into ${targetId} lost its strategy or bounds`);
      return;
    }
    const scale = target?.scale?.();
    const at = scale
      ? toLocalPoint(cursor, box, scale)
      : { x: cursor.x - box.x, y: cursor.y - box.y };
    const size = this.tornSize(draggingId);
    try {
      const extent = scale ? toLayoutDelta(box.w, box.h, scale) : { dx: box.w, dy: box.h };
      const from = this.sourceFloatStrategy(draggingId, targetId);
      floatNode(this.store, strategy, draggingId, targetId, {
        at,
        container: { w: extent.dx, h: extent.dy },
        ...(size ? { size } : {}),
        ...(from ? { from } : {}),
      });
      trace('dnd', `drop: tear ${draggingId} → ${targetId} at (${at.x}, ${at.y})`);
    } catch (err) {
      trace('dnd', `drop failed: ${(err as Error).message}`);
    }
  }

  /**
   * The size a torn-out tab floats at: the stack's `tearSize`, else the rect
   * the stack's strategy gives its body at the stack's registered bounds.
   * Undefined when the stack has neither, which leaves the node's hints alone.
   */
  private tornSize(draggingId: NodeId): Size | undefined {
    const stackId = this.store.getNode(draggingId)?.membership?.parentId;
    const container = stackId === undefined ? undefined : this.store.getNode(stackId)?.container;
    if (stackId === undefined || !container) return undefined;
    const config = (container.config ?? {}) as Record<string, unknown>;
    const fixed = config.tearSize as Partial<Size> | undefined;
    if (typeof fixed?.w === 'number' && typeof fixed.h === 'number' && fixed.w > 0 && fixed.h > 0) {
      return { w: fixed.w, h: fixed.h };
    }
    const target = this.dropTargets.get(stackId);
    const box = target?.bounds();
    const strategy = this.getStrategy?.(container.strategyId);
    if (!box || !strategy) return undefined;
    const scale = target?.scale?.();
    const extent = scale ? toLayoutDelta(box.w, box.h, scale) : { dx: box.w, dy: box.h };
    const items = this.store
      .getChildren(stackId)
      .filter((c) => c.lifecycle.state === 'visible')
      .map(nodeToLayoutItem);
    const { placements } = strategy.layout({
      items,
      container: { w: extent.dx, h: extent.dy },
      state: containerStateFor(this.store, stackId, strategy),
      options: config,
    });
    const body = placements.get(draggingId) ?? placements.values().next().value;
    return body && body.w > 0 && body.h > 0 ? { w: body.w, h: body.h } : undefined;
  }

  /** The strategy of the source's floating parent, when this drop docks it
   *  into a stack whose config sets `tear`. */
  private dockingFrom(
    draggingId: NodeId,
    targetId: NodeId,
  ): LayoutStrategy<unknown, string, unknown> | undefined {
    const config = this.store.getNode(targetId)?.container?.config as
      | { tear?: unknown }
      | undefined;
    return config?.tear === 'float' ? this.sourceFloatStrategy(draggingId, targetId) : undefined;
  }

  private sourceFloatStrategy(draggingId: NodeId, targetId: NodeId) {
    const parentId = this.store.getNodeTruth(draggingId)?.membership?.parentId;
    if (parentId === undefined || parentId === targetId) return undefined;
    const strategyId = this.store.getNodeTruth(parentId)?.container?.strategyId;
    const strategy = strategyId ? this.getStrategy?.(strategyId) : undefined;
    return strategy?.float ? strategy : undefined;
  }

  cancel(reason: DragCancelReason = 'outside'): void {
    if (!this.active) return;
    this.dropPending();
    this.gesture?.cancel(reason);
  }

  private dropPending(): void {
    if (this.frame !== null) {
      this.schedule.cancel(this.frame);
      this.frame = null;
    }
    this.scheduled = false;
    this.pendingPoint = null;
  }

  private clear(): void {
    this.dropPending();
    this.active = null;
    this.inFlight = null;
    this.gesture = null;
    this.emit();
  }

  private emit(): void {
    for (const fn of this.listeners) fn(this.active);
  }
}
