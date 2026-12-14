import { type CollapseDrag, resolveCollapse } from '../../collapse.js';
import { Gesture } from '../../gesture.js';
import type { LayoutStrategy } from '../../layout-types.js';
import type { NodeId } from '../../node.js';
import type { Store } from '../../store/index.js';
import { trace } from '../../trace.js';
import type { ChildOrderCommit } from '../controlledOrder.js';
import type { DropIntent } from '../dropIntent.js';
import { checkAccept } from './accept/check.js';
import { commitDrop, createIdMaker, type GroupMakers } from './commit/drop.js';
import { sameCandidate, traceHover, withHover } from './hover.js';
import { immediate, SampleQueue } from './samples.js';
import { candidateFor, hitTargetAt, mergedTarget, scrollStepFor } from './targets.js';
import { tearStrategyFor } from './tree.js';
import type {
  DragCancelReason,
  DragEngineOptions,
  DragState,
  DropCandidate,
  DropTarget,
  DropWorld,
  Listener,
  Point,
} from './types.js';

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
  private readonly samples: SampleQueue;
  private readonly world: DropWorld;
  private readonly makers: GroupMakers;
  private autoScrolling = false;
  private scrollTargetId: NodeId | undefined;

  constructor(
    private readonly store: Store,
    options: DragEngineOptions = {},
  ) {
    this.samples = new SampleQueue(options.schedule ?? immediate, (p) => {
      if (this.active) this.sample(p.x, p.y);
    });
    this.world = {
      store,
      getStrategy: options.getStrategy,
      dropTargets: this.dropTargets,
      orderControls: this.orderControls,
    };
    this.makers = {
      makeStackId: options.makeStackId ?? createIdMaker(store, 'stack'),
      stackConfig: options.stackConfig,
      makeSplitId: options.makeSplitId ?? createIdMaker(store, 'split'),
      splitConfig: options.splitConfig,
    };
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

  acceptPolicyFor(id: NodeId): DropTarget['acceptPolicy'] {
    return this.dropTargets.get(id)?.acceptPolicy;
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
    const merged = mergedTarget(this.targetLayers.get(id) ?? []);
    if (merged) {
      this.dropTargets.set(id, merged);
      return;
    }
    this.targetLayers.delete(id);
    this.dropTargets.delete(id);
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
    this.samples.push({ x, y });
  }

  /** Sample again where the cursor last was, unless a newer point is queued.
   *  Deferred like any sample, so a target that unregisters and re-registers
   *  in one render is back before it runs. */
  private resample(): void {
    if (!this.active) return;
    this.samples.pushUnlessQueued(this.active.cursor);
  }

  private sample(x: number, y: number, scrolling = true): void {
    const gesture = this.gesture;
    if (!this.active || !gesture) return;
    const point = { x, y };
    const hitAtPoint = () => hitTargetAt(this.world, x, y, (id) => this.shut(id));
    let hit = hitAtPoint();
    if (hit) this.scrollTargetId = hit.id;
    const scrollId = this.scrollTargetId;
    const target =
      scrollId === undefined || this.shut(scrollId) ? undefined : this.dropTargets.get(scrollId);
    const scrolled = scrolling && this.autoScroll(target, point, hit === null);
    if (this.gesture !== gesture || !this.active) return;
    if (scrolled) hit = hitAtPoint();
    if (hit) {
      this.scrollTargetId = hit.id;
      const candidate = candidateFor(
        this.world,
        this.active.draggingId,
        hit,
        this.dropTargets.get(hit.id),
        point,
      );
      this.offer(candidate, point);
    } else {
      gesture.offer(null);
      this.setHover(null, point);
    }
    if (scrolled && this.gesture === gesture) {
      // Inline schedulers offer the fresh hover, but must not recurse into
      // another scroll step. Deferred schedulers continue on the next frame.
      this.autoScrolling = true;
      try {
        this.samples.pushUnlessQueued(point);
      } finally {
        this.autoScrolling = false;
      }
    }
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
  private autoScroll(target: DropTarget | undefined, point: Point, pastEdgeOnly: boolean): boolean {
    if (this.autoScrolling) return false;
    const step = scrollStepFor(target, point, pastEdgeOnly);
    if (!step) return false;
    this.autoScrolling = true;
    try {
      return step.scroll.by(step.dx, step.dy) !== false;
    } finally {
      this.autoScrolling = false;
    }
  }

  private tearStrategy(targetId: NodeId): LayoutStrategy<unknown, string, unknown> | undefined {
    return tearStrategyFor(this.world, this.active?.draggingId, targetId);
  }

  private checkAccept(targetId: NodeId, intent?: DropIntent, tear = false): boolean {
    return checkAccept(this.world, this.active?.draggingId, targetId, intent, tear);
  }

  private setHover(hover: NonNullable<DragState['hover']> | null, cursor: Point): void {
    if (!this.active) return;
    const next = withHover(this.active, hover, cursor);
    if (!next) return;
    const previous = this.active.hover;
    this.active = next;
    traceHover(previous, next.hover, cursor);
    this.emit();
  }

  drop(point?: Point): void {
    const gesture = this.gesture;
    if (!this.active || !gesture) return;
    const before = this.active.hover?.targetId;
    // Resolve the release even if the cursor stayed still: targets and their
    // intents can change between the last move and the release.
    const latest =
      point ?? this.samples.queued() ?? (before === undefined ? null : this.active.cursor);
    this.samples.clear();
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

  private commitDrop(hover: DropCandidate): void {
    if (!this.active) return;
    commitDrop(this.world, this.makers, this.active.draggingId, this.active.cursor, hover);
  }

  cancel(reason: DragCancelReason = 'outside'): void {
    if (!this.active) return;
    this.samples.clear();
    this.gesture?.cancel(reason);
  }

  private clear(): void {
    this.samples.clear();
    this.active = null;
    this.inFlight = null;
    this.gesture = null;
    this.scrollTargetId = undefined;
    this.emit();
  }

  private emit(): void {
    for (const fn of this.listeners) fn(this.active);
  }
}
