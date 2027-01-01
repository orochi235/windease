import type { CollapsePolicy } from '../collapse.js';
import type { TypedEmitter } from '../events.js';
import type { NavigationPolicy } from '../focus/resolve.js';
import { REGISTER_SNAPSHOT_NODE } from '../internal-snapshot-registration.js';
import type { StrategyRegistry } from '../layout-types.js';
import type { LockAxis, LockSet } from '../lock.js';
import type { MembershipCap, Node, NodeHintsPatch, NodeId, NodeKind } from '../node.js';
import { publicationDrawnChildren, publicationLayoutInputs } from '../showing.js';
import { splitNode, unsplitNode } from '../split.js';
import type { SplitInput } from '../split-types.js';
import { ORDER_GRAFT_ROOT } from '../store-structure.js';
import {
  type PendingPublish,
  Publisher,
  type StoreOptions,
  systemClock,
} from '../throttle/index.js';
import { ChangeChannel } from './changes.js';
import * as container from './container.js';
import { keepCore, type StoreCore, type SynchronousCallback } from './core.js';
import { StoreEmitter, type StoreEvents } from './events.js';
import * as focus from './focus/focus.js';
import * as lifecycle from './lifecycle.js';
import { withLocksSuspended } from './locks.js';
import { moveNode } from './move/move-node.js';
import { moveNodes } from './move/move-nodes.js';
import { reorderInParent, setChildOrder } from './move/reorder.js';
import type { MoveOptions, MutateOptions, TurnOptions, UnregisterOptions } from './options.js';
import * as patches from './patches.js';
import * as pins from './pins.js';
import type { ContainerView } from './reads.js';
import { captureParentRecentTab, captureRecentTab, recordRecentTabChanges } from './recent-tabs.js';
import {
  afterCommit,
  deferStoppedNotification,
  flushNow,
  holdDelivery,
  MACHINE,
  mutate,
  notifyAfterDelivery,
  publicationFeedback,
  publicationStopped,
  resetPublished,
  transact,
  withPublicationResponses,
} from './transaction.js';
import * as turn from './turn.js';
import {
  LastPublished,
  LiveTruth,
  ProjectedView,
  type PublishedView,
  type TruthView,
} from './view.js';
import { type SplitWrapOptions, splitInto, stackNodes } from './wrap.js';
import { flushRemovedRoots, Journal, NodeRanks, noteMachine, TruthNodeMap } from './write.js';

function isRegistry(
  strategies: NonNullable<StoreOptions['strategies']>,
): strategies is StrategyRegistry {
  return typeof (strategies as Partial<StrategyRegistry>).get === 'function';
}

/**
 * Store — the unified-node-model store.
 *
 * Single `nodes` map; every mutation that touches a node produces a fresh
 * Node object (record replacement) so React's useSyncExternalStore detects
 * the change via referential equality. FSM transitions are paired with a
 * node-record swap.
 *
 * @group Store
 */
export class Store {
  readonly events: TypedEmitter<StoreEvents>;
  /** The tree exactly as the last mutation wrote it. Snapshots and history read this. */
  readonly truth: TruthView;
  /** The tree subscribers last saw, which a `throttle` can hold behind {@link Store.truth}. */
  readonly published: PublishedView;
  /** Everything else the store holds, shared with the modules beside this one. */
  readonly #c: StoreCore;
  /**
   * The navigation policy this store was constructed with, read by
   * `resolveNavigation`.
   *
   * @internal
   */
  readonly navigationPolicy: NavigationPolicy | undefined;
  /**
   * The collapse policy this store was constructed with, read by
   * `resolveCollapse`.
   *
   * @internal
   */
  readonly collapsePolicy: CollapsePolicy | undefined;
  /**
   * The strategies this store was constructed with, read by the one
   * container-strategy lookup (`containerStrategy`) where no mounted host
   * answers. Not part of any snapshot: a restore keeps them.
   *
   * @internal
   */
  readonly strategies: StrategyRegistry | undefined;

  constructor(options: StoreOptions = {}) {
    this.navigationPolicy = options.navigationPolicy;
    this.collapsePolicy = options.collapsePolicy;
    const strategies = options.strategies;
    this.strategies =
      strategies === undefined
        ? undefined
        : isRegistry(strategies)
          ? new Map(strategies)
          : new Map(Object.entries(strategies));
    const nodes = new TruthNodeMap();
    const ranks = new NodeRanks();
    const turning = new Map<NodeId, turn.PendingTurn>();
    const turnRanks = new NodeRanks();
    const subscribers = new Set<() => void>();
    const clock = options.clock ?? systemClock;
    const deferNotification = (run: () => void) => clock.setTimeout(run, 0);
    let rootOrder: readonly NodeId[] = [];
    const c: StoreCore = {
      store: this,
      nodes,
      ranks,
      journal: new Journal(() => {
        ranks.settle(nodes);
        turnRanks.settle(turning);
      }),
      get rootIds() {
        return c.rootRemovalBatch?.pending.size ? flushRemovedRoots(c, rootOrder) : rootOrder;
      },
      set rootIds(ids: readonly NodeId[]) {
        rootOrder = ids;
      },
      rootRemovalBatch: undefined,
      focusedId: null,
      transaction: null,
      delivery: null,
      question: null,
      trial: false,
      version: 0,
      nextVersion: 0,
      changes: new ChangeChannel(),
      // Assigned below: a getter here would slow every read of the core.
      emitter: undefined as never,
      recentTabChanges: undefined,
      captureRecentTab: (parent, host) => captureRecentTab(c, parent, host),
      captureParentRecentTab: (parentId) => captureParentRecentTab(c, parentId),
      recordRecentTabChanges: (fn) => recordRecentTabChanges(c, fn),
      machineOwner: {
        around: (machine, advance, next, id) =>
          mutate(c, () => {
            const node = c.nodes.get(id);
            if (node?.lifecycle === (machine as object))
              c.captureParentRecentTab(node.membership?.parentId);
            noteMachine(c, machine);
            if (next === 'destroyed' || next === 'hidden')
              lifecycle.withLifecycleDeparture(c, id, machine, advance, next === 'destroyed');
            else advance();
          }),
        defer: (deliver, dropped) =>
          afterCommit(c, MACHINE, () => deliver(c.delivery?.current?.responses ?? 0), dropped),
      },
      focusDepartures: [],
      coalescing: new Map(),
      subscribers,
      publisher: new Publisher({
        truth: nodes,
        policy: options.throttle,
        clock,
        readGlobals: () => ({ rootIds: c.rootIds, focusedId: c.focusedId }),
        shown: {
          version: () => c.version,
          inputs: (view, parentId) =>
            publicationLayoutInputs(
              view === 'truth' ? this.truth : this.published,
              (view === 'published' ? this.published : this.truth).getNode(parentId),
            ),
          drawn: (view, parentId, children) => {
            const base = view === 'truth' ? this.truth : this.published;
            const parent = (view === 'published' ? this.published : this.truth).getNode(parentId);
            if (!parent?.container) return undefined;
            const records = children
              ? new ProjectedView(base, (id) =>
                  children.has(id) ? this.truth.getNode(id) : base.getNode(id),
                )
              : base;
            return publicationDrawnChildren(records, parent);
          },
        },
        deferLayoutInputs: (parent) => {
          const tx = c.transaction;
          if (!tx) return false;
          tx.layoutChanges ??= new Set();
          tx.layoutChanges.add(parent);
          return true;
        },
        notify: () => {
          const report = (err: unknown) => console.error('[windease] store subscriber threw', err);
          for (const fn of [...subscribers]) {
            if (!subscribers.has(fn)) continue;
            try {
              const result: unknown = fn();
              if (result != null && typeof (result as PromiseLike<unknown>).then === 'function') {
                void Promise.resolve(result).catch(report);
              }
            } catch (err) {
              report(err);
            }
          }
        },
        onPending: (payload, dropped) => c.emitter.emitPending(payload, dropped),
        onPublished: (payload) => this.events.emit('throttle.published', payload),
        batchEvents: (enqueue) => holdDelivery(c, enqueue),
        afterTransaction: (publish) => {
          if (c.transaction) c.transaction.duePublication = publish;
          else publish();
        },
        publicationFeedback: () => publicationFeedback(c),
        runPublication: (responses, run) => withPublicationResponses(c, responses, run),
        publicationStopped: () => publicationStopped(c),
        afterEvents: (notify) => {
          if (!deferStoppedNotification(c, notify, deferNotification))
            notifyAfterDelivery(c, notify);
        },
      }),
      scheduledPublicationResponses: 0,
      locksSuspended: 0,
      turning,
      turnRanks,
      turnTickGeneration: 0,
      populating: new Map(),
      lifecycleSubscriptions: new Map(),
      successorPolicy: options.successorPolicy,
    };
    this.#c = c;
    keepCore(this, c);
    this.truth = new LiveTruth(c);
    this.published = new LastPublished(c);
    c.emitter = new StoreEmitter(c);
    this.events = c.emitter;
  }

  // ===== Read =====
  //
  // What an app reading its store wants, by the shortest name: records as
  // subscribers last saw them (`published`), and settings as last written
  // (`truth`). Library code names the view instead (scripts/one-store-view.grit).
  // With no throttle policy the two views are the same.

  get nodes(): ReadonlyMap<NodeId, Node> {
    return this.published.nodes;
  }

  get rootIds(): readonly NodeId[] {
    return this.published.rootIds;
  }

  get focusedId(): NodeId | null {
    return this.published.focusedId;
  }

  getNode(id: NodeId): Node | undefined {
    return this.published.getNode(id);
  }

  /**
   * What throttling is currently withholding for `id`, or `null` if
   * nothing is. Always `null` on a store with no `throttle` policy — an
   * un-throttled store tracks nothing and withholds nothing.
   *
   * `eligibleAt` on the result is when the node's gate opens, not when it
   * will publish: `notifyMs` and stagger waves can defer the flush past
   * it. Inside a transaction this reports the last committed episode.
   * Pair with the `throttle.pending` / `throttle.published` events to
   * observe the transitions rather than poll.
   */
  getPending(id: NodeId): PendingPublish | null {
    const { transaction, publisher } = this.#c;
    if (!transaction) return publisher.getPending(id);
    const pending = transaction.pending?.get(id);
    return pending ? { ...pending } : null;
  }

  getChildren(parentId: NodeId): readonly Node[] {
    return this.published.getChildren(parentId);
  }

  getParent(id: NodeId): Node | undefined {
    return this.published.getParent(id);
  }

  getAncestors(id: NodeId): readonly Node[] {
    return this.published.getAncestors(id);
  }

  /** The root `id` sits under: the ancestor with no parent, or `id`
   *  itself when it is a root. Undefined for an unknown id. */
  getRoot(id: NodeId): Node | undefined {
    return this.published.getRoot(id);
  }

  /** The container settings and child order in the published tree. */
  getContainerView(id: NodeId): ContainerView | null {
    return this.published.getContainerView(id);
  }

  isContainer(id: NodeId): boolean {
    return this.truth.isContainer(id);
  }

  isMember(id: NodeId): boolean {
    return this.truth.isMember(id);
  }

  /** Whether the node has the focus capability — *not* whether it is focused.
   *  For that, compare `store.focusedId`. */
  canFocus(id: NodeId): boolean {
    return this.truth.canFocus(id);
  }

  // ===== Register / unregister =====

  /** Register a node and take ownership of its state machines.
   *  Throws if another store owns any machine or still owes a delivery from it. */
  registerNode(node: Node): void {
    mutate(this.#c, () => lifecycle.registerNode(this.#c, node));
  }

  [REGISTER_SNAPSHOT_NODE](node: Node, activate: boolean, deferOrder = false): void {
    mutate(this.#c, () => lifecycle.registerSnapshotNode(this.#c, node, activate, deferOrder));
  }

  unregisterNode(id: NodeId, opts?: UnregisterOptions): void {
    mutate(this.#c, () => lifecycle.unregisterNode(this.#c, id, opts));
  }

  // ===== Move / reorder =====

  moveNode(id: NodeId, newParentId: NodeId, at?: number, opts?: MoveOptions): void {
    mutate(this.#c, () => moveNode(this.#c, id, newParentId, at, opts));
  }

  /**
   * Move a set of nodes into one parent as a single operation.
   *
   * Repeated ids are dropped, and a node whose ancestor is
   * also in the set is dropped with it — moving the ancestor takes it along.
   *
   * The run asks for consecutive slots at `at`. Destination pins can route it
   * to an earlier or later run, or split it across free slots if necessary.
   * It retains source order when every node comes from one parent and the
   * order given otherwise.
   * A node already under `toParentId` is repositioned into the run rather than
   * moved: it emits `node.reordered`, not `node.moved`, and runs no transit
   * cycle. Coalescing, pin clamping and focus bookkeeping happen once, after
   * the last node lands, so a source that dissolves cannot strand the rest.
   *
   * `placement` carries across as in `moveNode`. An `arrivalPlacement` patch
   * applies to every node in the run. A cell value puts them all on that cell.
   */
  moveNodes(ids: readonly NodeId[], toParentId: NodeId, at?: number, opts?: MoveOptions): void {
    mutate(this.#c, () => moveNodes(this.#c, ids, toParentId, at, opts));
  }

  reorderInParent(id: NodeId, at: number, opts?: MoveOptions): void {
    mutate(this.#c, () => reorderInParent(this.#c, id, at, opts));
  }

  [ORDER_GRAFT_ROOT](id: NodeId, at: number): void {
    // Graft has already checked the target parent; the restored move lock
    // governs moves after the root has reached its initial slot.
    mutate(this.#c, () => reorderInParent(this.#c, id, at, { force: true }, true));
  }

  setChildOrder(parentId: NodeId, orderedIds: readonly NodeId[], opts?: MutateOptions): void {
    mutate(this.#c, () => setChildOrder(this.#c, parentId, orderedIds, opts));
  }

  // ===== Placement / meta =====

  setPlacement(id: NodeId, key: string, value: unknown, opts?: MutateOptions): void {
    this.patchPlacement(id, { [key]: value }, opts);
  }

  /** @internal Validate before a multi-step mutation writes anything. */
  assertPlacementPatch(
    id: NodeId,
    patch: Record<string, unknown>,
    opts?: MutateOptions,
  ): MembershipCap {
    return patches.assertPlacementPatch(this.#c, id, patch, opts);
  }

  patchPlacement(id: NodeId, patch: Record<string, unknown>, opts?: MutateOptions): void {
    mutate(this.#c, () => patches.patchPlacement(this.#c, id, patch, opts));
  }

  getPlacement(id: NodeId): Readonly<Record<string, unknown>> {
    return this.truth.getPlacement(id);
  }

  /** Replace a node's kind label. Emits `node.kindChanged` when it changes. */
  setKind(id: NodeId, kind: NodeKind): void {
    mutate(this.#c, () => patches.setKind(this.#c, id, kind));
  }

  /**
   * Patch the layout hints a strategy reads (`minSize`, `sizing`, …). A patch
   * like `setMeta`, not a replace, so a binding can state one key without
   * knowing the rest.
   *
   * Values compare by value: a binding rebuilds `hints` from props on every
   * render, and identity would report a change on each one.
   */
  setHints(id: NodeId, patch: NodeHintsPatch): void {
    mutate(this.#c, () => patches.setHints(this.#c, id, patch));
  }

  /**
   * Eases `hints.turn` to `deg` over `ms`, without owning a clock: nothing
   * moves until someone calls {@link tick}. A consumer with its own loop drives
   * it from there; `driveWithRaf(store)` is the DOM convenience over the same
   * call.
   *
   * Frames update the rendered hint. The completed turn emits the committed
   * hint change in a single `'turn'` transaction for history.
   *
   * Re-targeting a turn already under way retimes it from where it is now, so
   * a card tapped and untapped mid-turn does not jump.
   */
  turnTo(id: NodeId, deg: number, opts: TurnOptions = {}): void {
    mutate(this.#c, () => turn.turnTo(this.#c, id, deg, opts));
  }

  /**
   * Advances every pending turn using the caller's clock. Pass a monotonic
   * timestamp such as a requestAnimationFrame timestamp. A backward sample
   * resets the clock baseline without rewinding the animation.
   *
   * Returns whether any turn is still running, so a driver knows to schedule
   * another frame.
   */
  tick(now: number): boolean {
    return turn.tick(this.#c, now);
  }

  /** @internal Whether a turn driver has a frame to schedule. */
  hasPendingTurns(): boolean {
    return this.#c.turning.size > 0;
  }

  /** @internal Read the settled hint for a history snapshot. */
  getCommittedTurn(id: NodeId): number | undefined {
    return turn.getCommittedTurn(this.#c, id);
  }

  setMeta(id: NodeId, patch: Record<string, unknown>): void {
    mutate(this.#c, () => patches.setMeta(this.#c, id, patch));
  }

  getMeta(id: NodeId): Readonly<Record<string, unknown>> {
    return this.truth.getMeta(id);
  }

  // ===== Activity =====

  setActivity(id: NodeId, value: Record<string, unknown>): void {
    mutate(this.#c, () => patches.setActivity(this.#c, id, value));
  }

  patchActivity(id: NodeId, patch: Record<string, unknown>): void {
    mutate(this.#c, () => patches.patchActivity(this.#c, id, patch));
  }

  getActivity(id: NodeId): Readonly<Record<string, unknown>> {
    return this.truth.getActivity(id);
  }

  // ===== Container config =====

  updateContainerConfig(id: NodeId, patch: unknown, opts?: MutateOptions): void {
    mutate(this.#c, () => container.updateContainerConfig(this.#c, id, patch, opts));
  }

  /**
   * Show `childId` in `id`'s stack, by writing `activeId` into the container
   * config. No lock gates it: `arrange` governs how children are arranged, and
   * which one a stack shows is not an arrangement — a stack locked against
   * rearrangement still switches tabs. A tab on another assigned page also
   * switches that pager to its page in the same operation.
   */
  setActiveChild(id: NodeId, childId: NodeId): void {
    mutate(this.#c, () => container.setActiveChild(this.#c, id, childId));
  }

  /**
   * Read the persisted strategy state for `id`'s container (e.g. a resize
   * ratio), or undefined if nothing has been written yet — in which case the
   * consumer initializes via `strategy.initialState`. Lives on
   * `node.container.state`, round-trips through snapshot/hydrate.
   *
   * NOT meant to feed undo/redo: when v2 history lands, this field should be
   * explicitly excluded — resize gestures should not pollute the timeline.
   */
  getContainerState(id: NodeId): unknown {
    return this.truth.getContainerState(id);
  }

  /** Write strategy state for `id`'s container. Emits `container.stateChanged`
   * and schedules a notify. Throws if `id` has no container capability. */
  setContainerState(id: NodeId, state: unknown, opts?: MutateOptions): void {
    mutate(this.#c, () => container.setContainerState(this.#c, id, state, opts));
  }

  /**
   * Swap the layout strategy for `id`'s container. Drops the persisted
   * `state`, since it belongs to the outgoing strategy; the config is not
   * migrated — pass a matching one through `updateContainerConfig`.
   */
  setStrategy(id: NodeId, strategyId: string, opts?: MutateOptions): void {
    mutate(this.#c, () => container.setStrategy(this.#c, id, strategyId, opts));
  }

  /**
   * Give `id` a container capability if it has none. No-op when it already
   * has one — the existing `childOrder` and config are left alone.
   */
  ensureContainer(id: NodeId, strategyId: string, config: unknown, opts?: MutateOptions): void {
    mutate(this.#c, () => container.ensureContainer(this.#c, id, strategyId, config, opts));
  }

  /** Remove an empty node's container capability. Throws if it has children. */
  removeContainer(id: NodeId, opts?: MutateOptions): void {
    mutate(this.#c, () => container.removeContainer(this.#c, id, opts));
  }

  setLock(id: NodeId, input: boolean | LockSet): void {
    mutate(this.#c, () => patches.setLock(this.#c, id, input));
  }

  getLock(id: NodeId): Readonly<LockSet> {
    return this.truth.getLock(id);
  }

  isLocked(id: NodeId, axis: LockAxis): boolean {
    return this.truth.isLocked(id, axis);
  }

  /** Run `fn` with every lock ignored. Used internally by `deserialize`'s
   *  in-place restore; a caller-side history restore should wrap itself the same way. */
  withLocksSuspended<T>(fn: SynchronousCallback<T>): T {
    return withLocksSuspended(this.#c, fn);
  }

  /**
   * Turn on collapse-when-one-child for this container. See
   * `ContainerCap.autoUnsplit`. Gated by `arrange`: it changes what happens to
   * this container's children.
   */
  setAutoUnsplit(id: NodeId, enabled: boolean, opts?: MutateOptions): void {
    mutate(this.#c, () => container.setAutoUnsplit(this.#c, id, enabled, opts));
  }

  /**
   * Turn on remove-when-emptied for this container. See `ContainerCap.autoPrune`.
   * Gated by `arrange`, as `setAutoUnsplit` is.
   */
  setAutoPrune(id: NodeId, enabled: boolean, opts?: MutateOptions): void {
    mutate(this.#c, () => container.setAutoPrune(this.#c, id, enabled, opts));
  }

  setAllowsPinning(id: NodeId, allows: boolean, opts?: MutateOptions): void {
    mutate(this.#c, () => container.setAllowsPinning(this.#c, id, allows, opts));
  }

  setPinned(id: NodeId, at?: number, opts?: pins.PinOptions): void {
    mutate(this.#c, () => pins.setPinned(this.#c, id, at, opts));
  }

  unpin(id: NodeId, opts?: MutateOptions): void {
    mutate(this.#c, () => pins.unpin(this.#c, id, opts));
  }

  /** The slot the pinned child holds in the published order. */
  getPinnedIndex(id: NodeId): number | null {
    return this.published.getPinnedIndex(id);
  }

  /** The slot the pinned child holds in the current truth order. */
  getPinnedIndexTruth(id: NodeId): number | null {
    return this.truth.getPinnedIndex(id);
  }

  // ===== Lifecycle: show / hide =====

  showNode(id: NodeId): void {
    mutate(this.#c, () => lifecycle.showNode(this.#c, id));
  }

  hideNode(id: NodeId, opts?: MutateOptions): void {
    mutate(this.#c, () => lifecycle.hideNode(this.#c, id, opts));
  }

  // ===== Focus =====

  focusNode(id: NodeId): void {
    mutate(this.#c, () => focus.focusNode(this.#c, id));
  }

  /**
   * Focus `id` without the `raise` a container config would apply: a restored
   * snapshot already holds the order it was saved with. Called by `deserialize`.
   *
   * @internal
   */
  restoreFocus(id: NodeId): void {
    mutate(this.#c, () => focus.restoreFocus(this.#c, id));
  }

  /**
   * Bring `id` to the front, subject to the parent's `arrange` lock.
   * Flow containers and desktops raise through the child's placement while
   * keeping child order. A pinned flow child can still be raised, while a
   * pinned desktop child keeps its depth. Other containers raise by moving an
   * unpinned child to the last available slot. Container config `raise`
   * applies this on focus.
   */
  raise(id: NodeId, opts?: MutateOptions): void {
    mutate(this.#c, () => focus.raise(this.#c, id, opts));
  }

  blurAll(): void {
    mutate(this.#c, () => focus.blurAll(this.#c));
  }

  // ===== Subscribe =====

  /** An arrow property, not a method: `useSyncExternalStore(store.subscribe, …)`
   *  passes it detached, and a prototype method loses `this` there. */
  subscribe = (fn: () => void): (() => void) => {
    const notify = () => fn();
    this.#c.subscribers.add(notify);
    return () => {
      this.#c.subscribers.delete(notify);
    };
  };

  /**
   * Publish every pending change synchronously, bypassing `notifyMs`,
   * dwell, and stagger alike. Inside a transaction it takes effect at commit,
   * and from a listener its subscribers hear once the events being delivered
   * are out. Otherwise subscribers are notified before this returns.
   *
   * In the final sweep after a feedback limit, writes stay pending for the
   * ordinary scheduler even if a subscriber calls this method.
   *
   * Use at a synchronization point where pending latency is unwanted — an
   * explicit user gesture that must feel immediate, or a test assertion.
   */
  flushNow(): void {
    flushNow(this.#c);
  }

  /**
   * Run `fn` as one logical change, emitting `transaction.begin` /
   * `transaction.end` around it. Re-entrant: only the outermost call emits.
   *
   * All or nothing. If `fn` throws, everything it wrote is undone, no listener
   * hears of it, and the error propagates. A nested call that throws, and whose
   * caller catches it, takes back only its own changes.
   */
  transact<T>(fn: SynchronousCallback<T>, label?: string): void {
    transact(this.#c, fn, label);
  }

  /**
   * Put this node's content in child 0 of a strip or grid container.
   *
   * Which of three things that means is forced by the node's position:
   * a node with a parent is **wrapped** in a new group; a node whose parent is
   * already a strip on the requested axis gets its new siblings **flattened**
   * in beside it; a root has nothing above it to interpose, so it **becomes**
   * the container.
   *
   * All ids are caller-supplied — the store has no id generator. Validation
   * runs before any mutation, so a rejected split leaves the store untouched.
   * Every node it registers is shown, unlike a bare `registerNode`.
   *
   * Runs inside `transact`, so a history integration bracketed on
   * `transaction.begin` / `transaction.end` records one undo step.
   */
  split(id: NodeId, input: SplitInput): void {
    mutate(this.#c, () => splitNode(this.#c, id, input));
  }

  /**
   * Dissolve a group into its parent: its children move up to the group's
   * index, in order, then the group is unregistered.
   *
   * Groups with `autoUnsplit` dissolve automatically when a removal leaves
   * exactly one child, if locks permit. Other groups stay until explicitly
   * dissolved.
   *
   * A sole surviving child inherits the group's placement (size, pin); with
   * several children the group's placement is simply dropped.
   */
  unsplit(groupId: NodeId, opts?: MutateOptions): void {
    mutate(this.#c, () => unsplitNode(this.#c, groupId, opts));
  }

  /**
   * Put `sourceId` and `ontoId` in one tabbed stack. When `ontoId` already
   * lives in a stack this is an ordinary move into it; otherwise a new stack
   * container takes `ontoId`'s slot — same parent, same index, inheriting its
   * placement — and both nodes become its children.
   *
   * The new container gets `autoUnsplit`, so removing one of its last two
   * children dissolves it again. `config` seeds a newly created stack and
   * is ignored when appending to an existing stack.
   */
  stackNodes(
    sourceId: NodeId,
    ontoId: NodeId,
    opts: { id: NodeId; config?: Record<string, unknown> } & MutateOptions,
  ): void {
    mutate(this.#c, () => stackNodes(this.#c, sourceId, ontoId, opts));
  }

  /**
   * Put `sourceId` and `ontoId` in one new strip, splitting the slot `ontoId`
   * occupied. The group takes that slot — same parent, same index, inheriting
   * its placement and its pin — and `edge: 'start'` puts the source first.
   *
   * `axis` is the new strip's axis, which the caller supplies because a drop
   * resolves it from geometry the store cannot see.
   *
   * The group gets `autoUnsplit`, so dragging either child out dissolves it.
   */
  splitInto(sourceId: NodeId, ontoId: NodeId, opts: SplitWrapOptions): void {
    mutate(this.#c, () => splitInto(this.#c, sourceId, ontoId, opts));
  }

  /**
   * Snap the published view to truth and cancel pending flushes. Called by
   * `deserialize`; consumers should not need this.
   *
   * `Publisher.reset()` notifies subscribers synchronously — do NOT add a
   * second notification here or after the call in `deserialize`.
   *
   * @internal
   */
  resetPublished(): void {
    resetPublished(this.#c);
  }
}
