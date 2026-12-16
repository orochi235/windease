import type { CollapsePolicy } from '../collapse.js';
import { runSynchronous } from '../errors.js';
import type { TypedEmitter } from '../events.js';
import type { NavigationPolicy } from '../focus/resolve.js';
import { REGISTER_SNAPSHOT_NODE } from '../internal-snapshot-registration.js';
import type { LockAxis, LockSet } from '../lock.js';
import type { MembershipCap, Node, NodeHintsPatch, NodeId, NodeKind } from '../node.js';
import { splitNode, unsplitNode } from '../split.js';
import type { SplitInput } from '../split-types.js';
import {
  ASSERT_STRUCTURAL_CHANGE,
  ORDER_GRAFT_ROOT,
  RESTORE_REPLACEMENT_SLOT,
} from '../store-structure.js';
import {
  type PendingPublish,
  Publisher,
  type StoreOptions,
  systemClock,
} from '../throttle/index.js';
import { ChangeChannel } from './changes.js';
import * as container from './container.js';
import {
  assertStructuralChange,
  keepCore,
  runStoreCallback,
  runStructuralChange,
  type StoreCore,
  type SynchronousCallback,
} from './core.js';
import { StoreEmitter, type StoreEvents } from './events.js';
import * as focus from './focus/focus.js';
import * as lifecycle from './lifecycle.js';
import { moveNode } from './move/move-node.js';
import { moveNodes } from './move/move-nodes.js';
import { reorderInParent, setChildOrder } from './move/reorder.js';
import type { MoveOptions, MutateOptions, TurnOptions, UnregisterOptions } from './options.js';
import * as patches from './patches.js';
import * as pins from './pins.js';
import * as reads from './reads.js';
import {
  afterCommit,
  flushNow,
  holdDelivery,
  MACHINE,
  mutate,
  notifyAfterDelivery,
  resetPublished,
  transact,
} from './transaction.js';
import * as turn from './turn.js';
import { restoreWrappedSlot, type SplitWrapOptions, splitInto, stackNodes } from './wrap.js';
import { Journal, NodeRanks, noteMachine } from './write.js';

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

  constructor(options: StoreOptions = {}) {
    this.navigationPolicy = options.navigationPolicy ?? options.resolveNavigation;
    this.collapsePolicy = options.collapsePolicy;
    const nodes = new Map<NodeId, Node>();
    const ranks = new NodeRanks();
    const subscribers = new Set<() => void>();
    const c: StoreCore = {
      store: this,
      nodes,
      ranks,
      journal: new Journal(() => ranks.settle(nodes)),
      rootIds: [],
      focusedId: null,
      transaction: null,
      delivery: null,
      question: null,
      changes: new ChangeChannel(),
      // Assigned below: a getter here would slow every read of the core.
      emitter: undefined as never,
      machineOwner: {
        around: (machine, advance) =>
          mutate(c, () => {
            noteMachine(c, machine);
            advance();
          }),
        defer: (deliver) => afterCommit(c, MACHINE, () => runStoreCallback(c, deliver)),
      },
      focusNotifications: null,
      focusDepartures: [],
      coalescing: false,
      subscribers,
      publisher: new Publisher({
        truth: nodes,
        policy: options.throttle,
        clock: options.clock ?? systemClock,
        readGlobals: () => ({ rootIds: c.rootIds, focusedId: c.focusedId }),
        notify: () => {
          const report = (err: unknown) => console.error('[windease] store subscriber threw', err);
          for (const fn of [...subscribers]) {
            if (!subscribers.has(fn)) continue;
            try {
              const result: unknown = runStoreCallback(c, fn);
              if (result != null && typeof (result as PromiseLike<unknown>).then === 'function') {
                void Promise.resolve(result).catch(report);
              }
            } catch (err) {
              report(err);
            }
          }
        },
        onPending: (payload) => this.events.emit('throttle.pending', payload),
        onPublished: (payload) => this.events.emit('throttle.published', payload),
        batchEvents: (enqueue) => holdDelivery(c, enqueue),
        afterEvents: (notify) => notifyAfterDelivery(c, notify),
      }),
      locksSuspended: 0,
      callbackDepth: 0,
      structuralCallbackDepth: null,
      publicationHoldDepth: 0,
      pendingStructuralFlush: false,
      turning: new Map(),
      turnTickGeneration: 0,
      populating: new Set(),
      lifecycleSubscriptions: new Map(),
      successorPolicy: options.successorPolicy ?? options.chooseSuccessor,
      pinnedIndexOf: (id) => this.getPinnedIndex(id),
    };
    this.#c = c;
    keepCore(this, c);
    c.emitter = new StoreEmitter(c);
    this.events = c.emitter;
  }

  // ===== Read =====
  //
  // `nodes` / `rootIds` / `focusedId` / `getNode` return the PUBLISHED view:
  // what subscribers and the React layer see, which may lag truth when a
  // throttle policy is configured. The `*Truth` variants return the exact
  // current state and are what snapshot and history read.
  //
  // With no throttle policy the two are identity-equal.

  get nodes(): ReadonlyMap<NodeId, Node> {
    return this.#c.publisher.nodes;
  }

  /** Truth: unlagged, exactly what the last mutation wrote. */
  get nodesTruth(): ReadonlyMap<NodeId, Node> {
    return this.#c.nodes;
  }

  get rootIds(): readonly NodeId[] {
    return this.#c.publisher.rootIds;
  }

  /** Truth: unlagged root id list. */
  get rootIdsTruth(): readonly NodeId[] {
    return this.#c.rootIds;
  }

  get focusedId(): NodeId | null {
    return this.#c.publisher.focusedId;
  }

  /** Truth: unlagged focused id. */
  get focusedIdTruth(): NodeId | null {
    return this.#c.focusedId;
  }

  getNode(id: NodeId): Node | undefined {
    return this.#c.publisher.nodes.get(id);
  }

  /** Truth: unlagged node record. */
  getNodeTruth(id: NodeId): Node | undefined {
    return this.#c.nodes.get(id);
  }

  /**
   * What throttling is currently withholding for `id`, or `null` if
   * nothing is. Always `null` on a store with no `throttle` policy — an
   * un-throttled store tracks nothing and withholds nothing.
   *
   * `eligibleAt` on the result is when the node's gate opens, not when it
   * will publish: `notifyMs` and stagger waves can defer the flush past
   * it. Pair with the `throttle.pending` / `throttle.published` events to
   * observe the transitions rather than poll.
   */
  getPending(id: NodeId): PendingPublish | null {
    return this.#c.publisher.getPending(id);
  }

  getChildren(parentId: NodeId): readonly Node[] {
    return reads.getChildren(this.#c.publisher.nodes, parentId);
  }

  /** Truth: unlagged tree. */
  getChildrenTruth(parentId: NodeId): readonly Node[] {
    return reads.getChildren(this.#c.nodes, parentId);
  }

  getParent(id: NodeId): Node | undefined {
    return reads.getParent(this.#c.publisher.nodes, id);
  }

  /** Truth: unlagged tree. */
  getParentTruth(id: NodeId): Node | undefined {
    return reads.getParent(this.#c.nodes, id);
  }

  getAncestors(id: NodeId): readonly Node[] {
    return reads.getAncestors(this.#c.publisher.nodes, id);
  }

  /** Truth: unlagged tree. */
  getAncestorsTruth(id: NodeId): readonly Node[] {
    return reads.getAncestors(this.#c.nodes, id);
  }

  /** The root `id` sits under: the ancestor with no parent, or `id`
   *  itself when it is a root. Undefined for an unknown id. */
  getRoot(id: NodeId): Node | undefined {
    return this.getAncestors(id)[0];
  }

  /** Truth: unlagged root of the node. */
  getRootTruth(id: NodeId): Node | undefined {
    return this.getAncestorsTruth(id)[0];
  }

  isContainer(id: NodeId): boolean {
    return !!this.#c.nodes.get(id)?.container;
  }

  isMember(id: NodeId): boolean {
    return !!this.#c.nodes.get(id)?.membership;
  }

  /** Whether the node has the focus capability — *not* whether it is focused.
   *  For that, compare `store.focusedId`. */
  canFocus(id: NodeId): boolean {
    return !!this.#c.nodes.get(id)?.focus;
  }

  /** The container settings and child order in the published tree. */
  getContainerView(id: NodeId): reads.ContainerView | null {
    return reads.getContainerView(this.#c.publisher.nodes, id);
  }

  /** Truth: the container settings and unlagged child order. */
  getContainerViewTruth(id: NodeId): reads.ContainerView | null {
    return reads.getContainerView(this.#c.nodes, id);
  }

  // ===== Register / unregister =====

  registerNode(node: Node): void {
    mutate(this.#c, () => lifecycle.registerNode(this.#c, node));
  }

  [REGISTER_SNAPSHOT_NODE](node: Node, activate: boolean): void {
    mutate(this.#c, () => lifecycle.registerSnapshotNode(this.#c, node, activate));
  }

  unregisterNode(id: NodeId, opts?: UnregisterOptions): void {
    mutate(this.#c, () =>
      runStructuralChange(this.#c, 'unregisterNode', () =>
        lifecycle.unregisterNode(this.#c, id, opts),
      ),
    );
  }

  // ===== Move / reorder =====

  [ASSERT_STRUCTURAL_CHANGE](operation: string): void {
    assertStructuralChange(this.#c, operation);
  }

  moveNode(id: NodeId, newParentId: NodeId, at?: number, opts?: MoveOptions): void {
    mutate(this.#c, () =>
      runStructuralChange(this.#c, 'moveNode', () => moveNode(this.#c, id, newParentId, at, opts)),
    );
  }

  /**
   * Move a set of nodes into one parent as a single operation.
   *
   * The whole set is validated before anything mutates: `transact` does not
   * roll back, so a lock found halfway down the list would otherwise leave the
   * earlier nodes moved. Repeated ids are dropped, and a node whose ancestor is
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
    mutate(this.#c, () =>
      runStructuralChange(this.#c, 'moveNodes', () =>
        moveNodes(this.#c, ids, toParentId, at, opts),
      ),
    );
  }

  reorderInParent(id: NodeId, at: number, opts?: MoveOptions): void {
    mutate(this.#c, () => reorderInParent(this.#c, id, at, opts));
  }

  [ORDER_GRAFT_ROOT](id: NodeId, at: number): void {
    // Graft has already checked the target parent; the restored move lock
    // governs moves after the root has reached its initial slot.
    mutate(this.#c, () => reorderInParent(this.#c, id, at, { force: true }, true));
  }

  /** Insert a replacement after its predecessor has left the slot, keeping
   *  that slot's cell and the remaining pins. */
  [RESTORE_REPLACEMENT_SLOT](
    parentId: NodeId,
    replacementId: NodeId,
    originalOrder: readonly NodeId[],
    at: number,
    inheritedPin: number | null,
  ): void {
    mutate(this.#c, () =>
      restoreWrappedSlot(this.#c, parentId, replacementId, originalOrder, at, inheritedPin),
    );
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
    return this.#c.nodes.get(id)?.membership?.placement ?? {};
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

  getMeta(id: NodeId): Record<string, unknown> {
    return this.#c.nodes.get(id)?.meta ?? {};
  }

  // ===== Activity =====

  setActivity(id: NodeId, value: Record<string, unknown>): void {
    mutate(this.#c, () => patches.setActivity(this.#c, id, value));
  }

  patchActivity(id: NodeId, patch: Record<string, unknown>): void {
    mutate(this.#c, () => patches.patchActivity(this.#c, id, patch));
  }

  getActivity(id: NodeId): Record<string, unknown> {
    return this.#c.nodes.get(id)?.activity ?? {};
  }

  // ===== Container config =====

  updateContainerConfig(id: NodeId, patch: unknown, opts?: MutateOptions): void {
    mutate(this.#c, () => container.updateContainerConfig(this.#c, id, patch, opts));
  }

  /**
   * Show `childId` in `id`'s stack, by writing `activeId` into the container
   * config. No lock gates it: `arrange` governs how children are arranged, and
   * which one a stack shows is not an arrangement — a stack locked against
   * rearrangement still switches tabs.
   */
  setActiveChild(id: NodeId, childId: NodeId, opts?: MutateOptions): void {
    mutate(this.#c, () => container.setActiveChild(this.#c, id, childId, opts));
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
    return this.#c.nodes.get(id)?.container?.state;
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
    return this.#c.nodes.get(id)?.lock ?? {};
  }

  isLocked(id: NodeId, axis: LockAxis): boolean {
    if (this.#c.locksSuspended > 0) return false;
    return this.#c.nodes.get(id)?.lock?.[axis] === true;
  }

  /** Run `fn` with every lock ignored. Used internally by `deserialize`'s
   *  in-place restore; a caller-side history restore should wrap itself the same way. */
  withLocksSuspended<T>(fn: SynchronousCallback<T>): T {
    this.#c.locksSuspended += 1;
    try {
      return runSynchronous('withLocksSuspended', fn);
    } finally {
      this.#c.locksSuspended -= 1;
    }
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

  getPinnedIndex(id: NodeId): number | null {
    return reads.getPinnedIndex(this.#c, id);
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
   * Move `id` last in its parent's `childOrder`, where a strategy that stacks
   * by order (desktop, floating) draws it on top. A pinned child keeps its
   * slot, and other pins are routed around. Gated by the parent's `arrange`.
   * Container config `raise` does this on focus; call it to raise without
   * focusing.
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
    mutate(this.#c, () =>
      runStructuralChange(this.#c, 'split', () => splitNode(this.#c, id, input)),
    );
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
