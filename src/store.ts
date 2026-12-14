import type { CollapsePolicy } from './collapse.js';
import { createNode } from './constructors.js';
import {
  CapabilityMissingError,
  CycleError,
  DuplicateNodeError,
  InvariantViolationError,
  LockedError,
  NodeNotFoundError,
  PinIndexError,
} from './errors.js';
import { TypedEmitter } from './events.js';
import type { NavigationPolicy } from './focus/resolve.js';
import { chooseSuccessor, isFocusable, isWithin, type SuccessorPolicy } from './focus/successor.js';
import { REGISTER_SNAPSHOT_NODE } from './internal-snapshot-registration.js';
import { destroyBlockedBy, type LockAxis, type LockSet, resolveLock } from './lock.js';
import type { ContainerCap, FocusCap, MembershipCap, Node, NodeHints, NodeId } from './node.js';
import { placeRespectingPins, placeRunRespectingPins } from './pinning.js';
import { isRecord, sameConfig } from './same-config.js';
import { assertSplitIntoFits, splitNode, unsplitNode } from './split.js';
import type { SplitInput, SplitStrict } from './split-types.js';
import {
  type MachineName,
  type PendingPublish,
  Publisher,
  type StoreOptions,
  systemClock,
  type ThrottlePendingPayload,
  type ThrottlePublishedPayload,
} from './throttle.js';
import { trace } from './trace.js';

/** `container.strategyId` a stack carries. Named here because `stackNodes`
 *  recognises an existing stack by it. */
export const STACK_STRATEGY_ID = 'stack';
/**
 * The strategy `splitInto` gives the group it mints. Exported because the drop
 * preview runs it against the prospective slot; a preview that guessed a
 * different one would disagree with the layout the drop produces.
 */
export const SPLIT_STRATEGY_ID = 'strip';

/**
 * Every event the store emits, as name → payload. Subscribe with `store.events.on`.
 *
 * Mutation events are synchronous truth notifications. A throttled record
 * can still show its earlier state through `getNode` when these events fire.
 * Read `getNodeTruth` for the applied state, or subscribe to publication.
 */
export interface StoreEvents {
  'node.registered': { id: NodeId };
  'node.unregistered': { id: NodeId };
  'node.transitioned': {
    id: NodeId;
    machine: MachineName;
    from: string;
    to: string;
  };
  'node.moved': {
    id: NodeId;
    fromParentId: NodeId | null;
    toParentId: NodeId;
    fromIndex: number;
    toIndex: number;
  };
  'node.reordered': {
    parentId: NodeId;
    id: NodeId;
    fromIndex: number;
    toIndex: number;
  };
  'node.placementChanged': {
    id: NodeId;
    changes: Record<string, { from: unknown; to: unknown }>;
  };
  'node.metaChanged': {
    id: NodeId;
    changes: Record<string, { from: unknown; to: unknown }>;
  };
  'node.hintsChanged': {
    id: NodeId;
    changes: Record<string, { from: unknown; to: unknown }>;
  };
  'node.lockChanged': { id: NodeId; from: Readonly<LockSet>; to: Readonly<LockSet> };
  'node.pinnedChanged': { id: NodeId; from: number | null; to: number | null };
  'node.activityChanged': {
    id: NodeId;
    changes: Record<string, { from: unknown; to: unknown }>;
  };
  'node.cascadeDestroyed': {
    parentId: NodeId;
    descendantIds: readonly NodeId[];
  };
  /**
   * Something asked to close `id`: a desktop window's close box, or the host's
   * own `requestClose`. Nothing else happens — what closing means (hide,
   * unregister, ask first) is the listener's to decide and do.
   */
  'node.closeRequested': { id: NodeId; parentId: NodeId | null };
  'container.configChanged': { id: NodeId; from: unknown; to: unknown };
  'container.allowsPinningChanged': { id: NodeId; from: boolean; to: boolean };
  /**
   * Per-container strategy state (e.g. a resize ratio) changed. Stored on
   * `node.container.state`; round-trips through snapshot. By design this
   * field should NOT participate in undo/redo when v2 history lands —
   * resize gestures shouldn't pollute the timeline.
   */
  'container.stateChanged': { id: NodeId; from: unknown; to: unknown };
  'container.strategyChanged': { id: NodeId; from: string; to: string };
  /** A node that had no container gained one, via `ensureContainer`. Not
   *  emitted for a node registered with a container already on it. */
  'container.added': { id: NodeId; strategyId: string };
  /**
   * The store chose focus for you because the focused node went away. Never
   * emitted for an explicit `focusNode`. `to` is null when nothing remained.
   */
  'focus.successor': {
    from: NodeId;
    to: NodeId | null;
    reason: 'destroyed' | 'hidden' | 'moved';
  };
  /**
   * A composite operation started. Bracket history pushes on this pair to get
   * one undo step for the whole operation: the `node.*` events are synchronous
   * and per-mutation, so an unbracketed listener sees one `split` as many separate
   * changes.
   */
  'transaction.begin': { label?: string };
  /**
   * Closes a `transaction.begin`. Fires even when the callback threw, with
   * `threw: true`: the store keeps whatever the callback mutated before the
   * throw, so a history listener that commits here records that partial
   * state, and one undo still returns to the state before the transaction.
   */
  'transaction.end': { label?: string; threw?: true };
  /**
   * A turn was registered and is waiting for `tick`. A driver listens for this
   * to know it has frames to schedule; nothing moves until it ticks.
   */
  'turn.started': { id: NodeId };
  /**
   * A node started being withheld by throttling. Only ever emitted by a
   * store constructed with a `throttle` policy.
   */
  'throttle.pending': ThrottlePendingPayload;
  /**
   * A withheld node reached the published view. Pairs with
   * `throttle.pending` for the same id.
   */
  'throttle.published': ThrottlePublishedPayload;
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
  readonly events = new TypedEmitter<StoreEvents>();
  private readonly nodesMap = new Map<NodeId, Node>();
  private readonly rootIdsArr: NodeId[] = [];
  private focusedIdValue: NodeId | null = null;
  private coalescing = false;
  private readonly subscribers = new Set<() => void>();
  private readonly publisher: Publisher;
  private locksSuspended = 0;
  private txnDepth = 0;
  /** Turns `turnTo` registered and `tick` has not finished. Transient: never
   *  snapshotted, because a half-finished turn is not state worth restoring. */
  private readonly turning = new Map<NodeId, PendingTurn>();
  /** Containers registered in the current synchronous task whose `activeId`
   *  nothing has written since: a child registered into one is part of the
   *  build, not an arrival, so `show: 'dropped'` leaves the declared tab. */
  readonly #populating = new Set<NodeId>();
  private readonly successorPolicy: SuccessorPolicy | undefined;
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
    this.successorPolicy = options.successorPolicy ?? options.chooseSuccessor;
    this.navigationPolicy = options.navigationPolicy ?? options.resolveNavigation;
    this.collapsePolicy = options.collapsePolicy;
    this.publisher = new Publisher({
      truth: this.nodesMap,
      policy: options.throttle,
      clock: options.clock ?? systemClock,
      readGlobals: () => ({ rootIds: this.rootIdsArr, focusedId: this.focusedIdValue }),
      notify: () => {
        for (const fn of this.subscribers) {
          try {
            fn();
          } catch (err) {
            console.error('[windease] store subscriber threw', err);
          }
        }
      },
      onPending: (payload) => this.events.emit('throttle.pending', payload),
      onPublished: (payload) => this.events.emit('throttle.published', payload),
    });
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
    return this.publisher.nodes;
  }

  /** Truth: unlagged, exactly what the last mutation wrote. */
  get nodesTruth(): ReadonlyMap<NodeId, Node> {
    return this.nodesMap;
  }

  get rootIds(): readonly NodeId[] {
    return this.publisher.rootIds;
  }

  /** Truth: unlagged root id list. */
  get rootIdsTruth(): readonly NodeId[] {
    return this.rootIdsArr;
  }

  get focusedId(): NodeId | null {
    return this.publisher.focusedId;
  }

  /** Truth: unlagged focused id. */
  get focusedIdTruth(): NodeId | null {
    return this.focusedIdValue;
  }

  getNode(id: NodeId): Node | undefined {
    return this.publisher.nodes.get(id);
  }

  /** Truth: unlagged node record. */
  getNodeTruth(id: NodeId): Node | undefined {
    return this.nodesMap.get(id);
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
    return this.publisher.getPending(id);
  }

  getChildren(parentId: NodeId): readonly Node[] {
    const parent = this.nodesMap.get(parentId);
    if (!parent?.container) return [];
    const out: Node[] = [];
    for (const cid of parent.container.childOrder) {
      const c = this.nodesMap.get(cid);
      if (c) out.push(c);
    }
    return out;
  }

  getParent(id: NodeId): Node | undefined {
    const node = this.nodesMap.get(id);
    if (!node?.membership) return undefined;
    return this.nodesMap.get(node.membership.parentId);
  }

  getAncestors(id: NodeId): readonly Node[] {
    const chain: Node[] = [];
    let current = this.nodesMap.get(id);
    while (current?.membership) {
      const parent = this.nodesMap.get(current.membership.parentId);
      if (!parent) break;
      chain.unshift(parent);
      current = parent;
    }
    const self = this.nodesMap.get(id);
    if (self) chain.push(self);
    return chain;
  }

  /** The root `id` sits under: the ancestor with no parent, or `id`
   *  itself when it is a root. Undefined for an unknown id. */
  getRoot(id: NodeId): Node | undefined {
    return this.getAncestors(id)[0];
  }

  isContainer(id: NodeId): boolean {
    return !!this.nodesMap.get(id)?.container;
  }

  isMember(id: NodeId): boolean {
    return !!this.nodesMap.get(id)?.membership;
  }

  /** Whether the node has the focus capability — *not* whether it is focused.
   *  For that, compare `store.focusedId`. */
  canFocus(id: NodeId): boolean {
    return !!this.nodesMap.get(id)?.focus;
  }

  getContainerView(id: NodeId): {
    childOrder: readonly NodeId[];
    config: unknown;
    allowsPinning: boolean;
    autoUnsplit: boolean;
    autoPrune: boolean;
  } | null {
    const c = this.nodesMap.get(id)?.container;
    if (!c) return null;
    return {
      childOrder: c.childOrder,
      config: c.config,
      allowsPinning: c.allowsPinning,
      autoUnsplit: c.autoUnsplit ?? false,
      autoPrune: c.autoPrune ?? false,
    };
  }

  // ===== Register / unregister =====

  registerNode(node: Node): void {
    if (node.membership && 'pinned' in node.membership.placement) {
      throw new InvariantViolationError(
        'pinned-reserved',
        `registerNode cannot write 'pinned' directly on ${node.id}; use setPinned`,
        { id: node.id },
      );
    }
    this.#registerNode(node);
  }

  [REGISTER_SNAPSHOT_NODE](node: Node): void {
    this.#registerNode(node);
  }

  #registerNode(input: Node): void {
    let node = input;
    if (this.nodesMap.has(node.id)) {
      throw new DuplicateNodeError(node.id);
    }
    if (node.membership) {
      const parent = this.nodesMap.get(node.membership.parentId);
      if (!parent) throw new NodeNotFoundError(node.membership.parentId);
      if (!parent.container) {
        throw new InvariantViolationError(
          'parent-not-container',
          `parent ${node.membership.parentId} has no container capability`,
          { parentId: node.membership.parentId, childId: node.id },
        );
      }
      if ('pinned' in node.membership.placement) {
        const { pinned, ...placement } = node.membership.placement;
        if (parent.container.allowsPinning && (typeof pinned === 'number' || pinned === true)) {
          placement.pinned = parent.container.childOrder.length;
        }
        node = { ...node, membership: { ...node.membership, placement } };
      }
      this.nodesMap.set(node.id, node);
      this.publisher.markDirty(node.id, { bypass: true });
      this.replaceContainer(parent.id, (c) => ({
        ...c,
        childOrder: [...c.childOrder, node.id],
      }));
      this.publisher.markDirty(parent.id, { bypass: true });
    } else {
      this.nodesMap.set(node.id, node);
      this.publisher.markDirty(node.id, { bypass: true });
      this.rootIdsArr.push(node.id);
      this.publisher.markGlobalsDirty();
    }
    this.events.emit('node.registered', { id: node.id });
    trace('store', `register: ${node.id} (kind=${node.kind})`);
    if (node.container) this.#markPopulating(node.id);
    if (node.membership) this.#showArrival(node.membership.parentId, node.id, 'registered');
    this.scheduleNotify();
  }

  unregisterNode(id: NodeId, opts?: UnregisterOptions): void {
    const node = this.requireNode(id);
    if (node.lifecycle.state === 'destroyed') return;
    this.assertUnlocked(id, 'destroy', 'unregisterNode', opts);
    const rehome = opts?.rehome;
    const kids = rehome === undefined ? [] : [...(node.container?.childOrder ?? [])];
    if (rehome !== undefined) this.#assertRehome(id, rehome, kids, opts);
    // Rehomed children leave before the cascade, so only the node itself can block.
    if (opts?.force !== true && rehome === undefined) {
      const blocker = destroyBlockedBy(this, id);
      if (blocker !== null) throw new LockedError(blocker, 'destroy', 'unregisterNode');
    }
    const wasIn = node.membership?.parentId;
    this.transact(() => {
      if (rehome !== undefined && kids.length > 0) {
        trace('store', `rehome: ${kids.length} children of ${id} → ${rehome}`);
        this.moveNodes(kids, rehome, undefined, opts);
      }
      // Rehoming can empty an `autoPrune` node, which settle has then already removed.
      const live = this.nodesMap.get(id);
      if (live) this.#unregisterNodeInner(id, live);
      else trace('store', `unregister: ${id} already pruned after rehome`);
      if (wasIn) this.coalesceParent(wasIn);
    }, 'unregisterNode');
  }

  /** Everything `moveNodes` would refuse, checked before the transaction opens,
   *  since it does not roll back. */
  #assertRehome(id: NodeId, target: NodeId, kids: readonly NodeId[], opts?: MutateOptions): void {
    const to = this.requireNode(target);
    if (target === id || this.isDescendantOf(target, id)) throw new CycleError(id, target);
    if (!to.container) {
      throw new InvariantViolationError(
        'parent-not-container',
        `rehome target ${target} has no container capability`,
        { newParentId: target, id },
      );
    }
    if (kids.length === 0) return;
    this.assertUnlocked(target, 'accept', 'unregisterNode', opts);
    this.assertUnlocked(id, 'dragOut', 'unregisterNode', opts);
    for (const kid of kids) this.assertUnlocked(kid, 'move', 'unregisterNode', opts);
  }

  #unregisterNodeInner(id: NodeId, node: Node): void {
    // Before the cascade, so the successor is chosen outside a subtree that still exists.
    this.#succeedFocusLeaving(id, 'destroyed');
    const descendantIds: NodeId[] = [];
    if (node.container) {
      this.collectDescendants(id, descendantIds);
    }
    for (const did of descendantIds) {
      this.detachAndRemove(did);
      this.events.emit('node.unregistered', { id: did });
    }
    if (descendantIds.length > 0) {
      this.events.emit('node.cascadeDestroyed', { parentId: id, descendantIds });
      trace('store', `destroy cascade: ${id} → ${descendantIds.length} descendants`);
    }

    const parentId = node.membership?.parentId;
    const siblings = parentId ? this.nodesMap.get(parentId)?.container?.childOrder : undefined;
    this.detachAndRemove(id);
    if (parentId) {
      this.clampPins(parentId, true);
      this.#fallback(parentId, id, siblings ?? [], 'unregistered');
    }
    this.events.emit('node.unregistered', { id });
    trace('store', `unregister: ${id}`);
    this.scheduleNotify();
  }

  private collectDescendants(parentId: NodeId, out: NodeId[]): void {
    const parent = this.nodesMap.get(parentId);
    if (!parent?.container) return;
    for (const cid of parent.container.childOrder) {
      const child = this.nodesMap.get(cid);
      if (!child) continue;
      if (child.container) this.collectDescendants(cid, out);
      out.push(cid);
    }
  }

  /** End a node's lifecycle and remove just that record. */
  private detachAndRemove(id: NodeId): void {
    const node = this.nodesMap.get(id);
    if (!node) return;
    const from = node.lifecycle.state;
    if (node.lifecycle.send('destroy')) {
      this.events.emit('node.transitioned', { id, machine: 'lifecycle', from, to: 'destroyed' });
    }
    const membership = this.nodesMap.get(id)?.membership;
    if (membership) {
      const parent = this.nodesMap.get(membership.parentId);
      if (parent?.container) {
        this.replaceContainer(parent.id, (c) => ({
          ...c,
          childOrder: c.childOrder.filter((cid) => cid !== id),
        }));
        this.publisher.markDirty(parent.id, { bypass: true });
      }
    } else {
      const idx = this.rootIdsArr.indexOf(id);
      if (idx >= 0) this.rootIdsArr.splice(idx, 1);
    }
    this.forgetFocus(membership?.parentId, id);
    if (this.turning.delete(id)) trace('store', `turn: ${id} dropped mid-turn (unregistered)`);
    this.nodesMap.delete(id);
    this.publisher.markDirty(id, { bypass: true });
    this.publisher.markGlobalsDirty();
    if (this.focusedIdValue === id) this.focusedIdValue = null;
  }

  // ===== Move / reorder =====

  moveNode(id: NodeId, newParentId: NodeId, at?: number, opts?: MoveOptions): void {
    const node = this.requireNode(id);
    if (!node.membership) {
      throw new InvariantViolationError('move-unparented', `cannot move unparented node ${id}`, {
        id,
      });
    }
    this.#assertMoveUnlocked(id, node.membership.parentId, newParentId, 'moveNode', opts);
    const newParent = this.requireNode(newParentId);
    if (id === newParentId || this.isDescendantOf(newParentId, id)) {
      throw new CycleError(id, newParentId);
    }
    if (!newParent.container) {
      throw new InvariantViolationError(
        'parent-not-container',
        `target ${newParentId} has no container capability`,
        { newParentId, id },
      );
    }

    const fromParentId = node.membership.parentId;
    const fromContainer = this.nodesMap.get(fromParentId)?.container;
    if (!fromContainer) {
      throw new InvariantViolationError(
        'orphan-source',
        `node ${id} reports parent ${fromParentId} which is not a container`,
        { id, fromParentId },
      );
    }
    const fromIndex = fromContainer.childOrder.indexOf(id);

    // Transit: idle → releasing
    const transit = node.membership.transit;
    const transitPrev = transit.state;
    transit.send('beginRelease');
    this.replaceNode(id);
    this.events.emit('node.transitioned', {
      id,
      machine: 'transit',
      from: transitPrev,
      to: transit.state,
    });

    // Remove from old parent
    this.replaceContainer(fromParentId, (c) => ({
      ...c,
      childOrder: c.childOrder.filter((cid) => cid !== id),
    }));

    // Transit: releasing → claiming
    transit.send('settle');
    transit.send('beginClaim');
    this.replaceNode(id);
    this.events.emit('node.transitioned', {
      id,
      machine: 'transit',
      from: 'releasing',
      to: 'claiming',
    });

    // Add to new parent, set new parentId on the membership
    this.replaceMembership(id, (s) => ({ ...s, parentId: newParentId }));
    this.publisher.markDirty(fromParentId, { bypass: true });
    this.publisher.markDirty(newParentId, { bypass: true });
    const insertIndex = clampIndex(at, newParent.container.childOrder.length);
    this.replaceContainer(newParentId, (c) => {
      const spliced = [...c.childOrder];
      spliced.splice(insertIndex, 0, id);
      return {
        ...c,
        childOrder: placeRespectingPins(spliced, id, insertIndex, this.pinnedIndexOf),
      };
    });
    const toIndex =
      this.nodesMap.get(newParentId)?.container?.childOrder.indexOf(id) ?? insertIndex;
    if (opts?.clearCell || newParentId !== fromParentId || toIndex !== fromIndex) {
      this.releaseCell(id);
    }

    this.events.emit('node.moved', {
      id,
      fromParentId,
      toParentId: newParentId,
      fromIndex,
      toIndex,
    });
    trace('store', `move: ${id} ${fromParentId}@${fromIndex} → ${newParentId}@${toIndex}`);

    // Transit: claiming → idle
    transit.send('settle');
    this.replaceNode(id);
    this.publisher.markDirty(id, { machine: 'transit', bypass: true });
    this.events.emit('node.transitioned', {
      id,
      machine: 'transit',
      from: 'claiming',
      to: transit.state,
    });

    if (fromParentId !== newParentId) {
      this.#fallback(fromParentId, id, fromContainer.childOrder, 'moved');
    }
    // A move within one parent removes nothing from it, so nothing there coalesces.
    const removedFrom = fromParentId === newParentId ? [] : [fromParentId];
    this.settle({ removedFrom, addedTo: [newParentId], moved: [id] });
    if (fromParentId !== newParentId) this.#showArrival(newParentId, id);
  }

  /** The locks `moveNode` honors. Not the parent's `arrange`, even within one
   *  parent: freezing drag-reordering is `lock.move` on the children. */
  #assertMoveUnlocked(
    id: NodeId,
    fromParentId: NodeId,
    toParentId: NodeId,
    operation: string,
    opts?: MutateOptions,
  ): void {
    this.assertUnlocked(id, 'move', operation, opts);
    this.assertUnlocked(toParentId, 'accept', operation, opts);
    this.assertUnlocked(fromParentId, 'dragOut', operation, opts);
  }

  /**
   * Container config `fallback`: when the stack's active child `id` leaves or
   * is hidden, activate its nearest visible neighbor in `siblings` (the order
   * before it left) — after it for `'next'`, before it for `'prev'`, falling to
   * the other side at an end. `'first'` clears `activeId`, which a stack reads
   * as its first child. Without the key the stale id stays.
   */
  #fallback(
    parentId: NodeId,
    id: NodeId,
    siblings: readonly NodeId[],
    reason: 'unregistered' | 'hidden' | 'moved',
  ): void {
    const container = this.nodesMap.get(parentId)?.container;
    if (!container || configKey(container.config, 'activeId') !== id) return;
    const mode = configKey(container.config, 'fallback');
    // Opt-in, cleanup included: `stack.exotic.test.ts` pins the stale id as today's contract.
    if (mode !== 'next' && mode !== 'prev' && mode !== 'first') return;
    const present = new Set(container.childOrder);
    const eligible = (cid: NodeId) =>
      cid !== id && present.has(cid) && this.nodesMap.get(cid)?.lifecycle.state === 'visible';
    const at = siblings.indexOf(id);
    const after = siblings.slice(at + 1).filter(eligible);
    const before = siblings.slice(0, Math.max(at, 0)).filter(eligible).reverse();
    let to: NodeId | undefined;
    if (mode === 'next') to = after[0] ?? before[0];
    else if (mode === 'prev') to = before[0] ?? after[0];
    this.updateContainerConfig(parentId, { activeId: to }, { force: true });
    trace('store', `fallback: ${id} → ${to ?? '(first)'} in ${parentId} (${mode}, ${reason})`);
  }

  #markPopulating(id: NodeId): void {
    if (this.#populating.size === 0) queueMicrotask(() => this.#populating.clear());
    this.#populating.add(id);
  }

  /** Container config `show: 'dropped'`: a child arriving by move, or by
   *  registration after the stack's initial population, becomes the stack's
   *  active child. */
  #showArrival(parentId: NodeId, id: NodeId, how: 'moved' | 'registered' = 'moved'): void {
    const container = this.nodesMap.get(parentId)?.container;
    if (!container || configKey(container.config, 'show') !== 'dropped') return;
    if (how === 'registered' && this.#populating.has(parentId)) {
      trace('store', `show: ${id} in ${parentId} skipped (registered while the stack is built)`);
      return;
    }
    if (!container.childOrder.includes(id)) return;
    this.updateContainerConfig(parentId, { activeId: id }, { force: true });
    trace('store', `show: ${id} in ${parentId} (dropped)`);
  }

  /**
   * Move a set of nodes into one parent as a single operation.
   *
   * The whole set is validated before anything mutates: `transact` does not
   * roll back, so a lock found halfway down the list would otherwise leave the
   * earlier nodes moved. Repeated ids are dropped, and a node whose ancestor is
   * also in the set is dropped with it — moving the ancestor takes it along.
   *
   * The run arrives together, on consecutive slots at `at`, in source order
   * when every node comes from one parent and in the order given otherwise.
   * A node already under `toParentId` is repositioned into the run rather than
   * moved: it emits `node.reordered`, not `node.moved`, and runs no transit
   * cycle. Coalescing, pin clamping and focus bookkeeping happen once, after
   * the last node lands, so a source that dissolves cannot strand the rest.
   *
   * `placement` carries across the move, exactly as `moveNode` leaves it.
   */
  moveNodes(ids: readonly NodeId[], toParentId: NodeId, at?: number, opts?: MoveOptions): void {
    const target = this.requireNode(toParentId);
    if (!target.container) {
      throw new InvariantViolationError(
        'parent-not-container',
        `target ${toParentId} has no container capability`,
        { newParentId: toParentId },
      );
    }

    const unique: NodeId[] = [];
    const seen = new Set<NodeId>();
    for (const id of ids) {
      if (seen.has(id)) continue;
      seen.add(id);
      unique.push(id);
    }
    const run = unique.filter((id) => !unique.some((o) => o !== id && this.isDescendantOf(id, o)));
    if (run.length === 0) return;

    const sourceOf = new Map<NodeId, NodeId>();
    for (const id of run) {
      const node = this.requireNode(id);
      if (!node.membership) {
        throw new InvariantViolationError('move-unparented', `cannot move unparented node ${id}`, {
          id,
        });
      }
      if (id === toParentId || this.isDescendantOf(toParentId, id)) {
        throw new CycleError(id, toParentId);
      }
      const fromParentId = node.membership.parentId;
      if (!this.nodesMap.get(fromParentId)?.container) {
        throw new InvariantViolationError(
          'orphan-source',
          `node ${id} reports parent ${fromParentId} which is not a container`,
          { id, fromParentId },
        );
      }
      sourceOf.set(id, fromParentId);
    }
    this.assertUnlocked(toParentId, 'accept', 'moveNodes', opts);
    for (const id of run) {
      this.assertUnlocked(id, 'move', 'moveNodes', opts);
      this.assertUnlocked(sourceOf.get(id) as NodeId, 'dragOut', 'moveNodes', opts);
    }

    const sources = new Set(sourceOf.values());
    let ordered = run;
    if (sources.size === 1) {
      const [only] = sources;
      const order = this.nodesMap.get(only as NodeId)?.container?.childOrder ?? [];
      ordered = [...run].sort((a, b) => order.indexOf(a) - order.indexOf(b));
    }
    const moving = new Set(ordered);
    const crossing = ordered.filter((id) => sourceOf.get(id) !== toParentId);
    const insertAt = clampIndex(at, target.container.childOrder.length);
    const sourceOrders = new Map<NodeId, readonly NodeId[]>();
    for (const p of sources) sourceOrders.set(p, this.nodesMap.get(p)?.container?.childOrder ?? []);
    const fromIndexOf = new Map<NodeId, number>();
    for (const id of ordered) {
      const from = sourceOf.get(id) as NodeId;
      fromIndexOf.set(id, this.nodesMap.get(from)?.container?.childOrder.indexOf(id) ?? -1);
    }

    this.transact(() => {
      for (const id of crossing) {
        const transit = this.nodesMap.get(id)?.membership?.transit;
        if (!transit) continue;
        const prev = transit.state;
        transit.send('beginRelease');
        this.replaceNode(id);
        this.events.emit('node.transitioned', {
          id,
          machine: 'transit',
          from: prev,
          to: transit.state,
        });
      }

      for (const p of new Set([...sources, toParentId])) {
        this.replaceContainer(p, (c) => ({
          ...c,
          childOrder: c.childOrder.filter((cid) => !moving.has(cid)),
        }));
        this.publisher.markDirty(p, { bypass: true });
      }

      for (const id of crossing) {
        const transit = this.nodesMap.get(id)?.membership?.transit;
        if (transit) {
          transit.send('settle');
          transit.send('beginClaim');
          this.replaceNode(id);
          this.events.emit('node.transitioned', {
            id,
            machine: 'transit',
            from: 'releasing',
            to: 'claiming',
          });
        }
        this.replaceMembership(id, (m) => ({ ...m, parentId: toParentId }));
      }

      this.replaceContainer(toParentId, (c) => {
        const spliced = [...c.childOrder];
        const desired = Math.min(insertAt, spliced.length);
        spliced.splice(desired, 0, ...ordered);
        return {
          ...c,
          childOrder: placeRunRespectingPins(spliced, ordered, desired, this.pinnedIndexOf),
        };
      });

      const landed = this.nodesMap.get(toParentId)?.container?.childOrder ?? [];
      for (const id of ordered) {
        const from = sourceOf.get(id) as NodeId;
        const fromIndex = fromIndexOf.get(id) ?? -1;
        const toIndex = landed.indexOf(id);
        if (opts?.clearCell || from !== toParentId || toIndex !== fromIndex) this.releaseCell(id);
        if (from === toParentId) {
          this.events.emit('node.reordered', { parentId: toParentId, id, fromIndex, toIndex });
        } else {
          this.events.emit('node.moved', {
            id,
            fromParentId: from,
            toParentId,
            fromIndex,
            toIndex,
          });
        }
      }

      for (const id of crossing) {
        const transit = this.nodesMap.get(id)?.membership?.transit;
        if (!transit) continue;
        transit.send('settle');
        this.replaceNode(id);
        this.publisher.markDirty(id, { machine: 'transit', bypass: true });
        this.events.emit('node.transitioned', {
          id,
          machine: 'transit',
          from: 'claiming',
          to: transit.state,
        });
      }

      const from = [...sources].filter((p) => p !== toParentId);
      trace(
        'store',
        `moveNodes: ${ordered.length} → ${toParentId}@${insertAt} (from ${from.join(', ') || 'itself'})`,
      );
      for (const p of from) {
        const active = configKey(this.nodesMap.get(p)?.container?.config, 'activeId');
        if (moving.has(active as NodeId)) {
          this.#fallback(p, active as NodeId, sourceOrders.get(p) ?? [], 'moved');
        }
      }
      this.settle({ removedFrom: from, addedTo: [toParentId], moved: crossing });
      const [first] = crossing;
      if (first !== undefined) this.#showArrival(toParentId, first);
    }, 'moveNodes');
  }

  /**
   * Repair what a structural change disturbed, once, after the last node has
   * landed. Run per node inside a batch these interfere: the source dissolving
   * on node three invalidates the parent node four was about to leave.
   *
   * Only a parent something was *removed* from can coalesce — a destination
   * that just gained a child holding one child is a group mid-construction,
   * which `split` builds and must not have dissolved underneath it.
   */
  private settle(scope: {
    removedFrom: readonly NodeId[];
    addedTo: readonly NodeId[];
    moved: readonly NodeId[];
  }): void {
    const sources = [...new Set(scope.removedFrom)];
    // A dissolved parent hands its survivor up, so the grandparent's pins move too.
    const clampable = new Set([...sources, ...scope.addedTo]);
    for (const p of sources) {
      const up = this.nodesMap.get(p)?.membership?.parentId;
      if (up) clampable.add(up);
    }

    for (const p of sources) this.clearDepartedFocus(p);
    for (const p of sources) this.coalesceParent(p);
    for (const p of clampable) if (this.nodesMap.has(p)) this.clampPins(p, sources.includes(p));

    const focused = this.focusedIdValue;
    if (focused && scope.moved.some((id) => id === focused || this.isDescendantOf(focused, id))) {
      this.rememberFocus(focused);
    }
    this.scheduleNotify();
  }

  /**
   * Collapse `parentId` if it is an `autoUnsplit` container a removal has just
   * left holding exactly one child: the survivor is lifted into the
   * grandparent and this node destroyed.
   *
   * Fires only on that transition, not on any container that happens to hold
   * one child — otherwise a group could never be built up a child at a time.
   * It cannot cascade: `unsplit` replaces the group with its survivor, so the
   * grandparent's child count is unchanged.
   *
   * An `autoPrune` container left with none is removed instead, and that can
   * cascade: its parent has lost a child.
   *
   * Silent when a lock forbids it. The caller removed a node; a lock on the
   * group must not turn that into a failed removal.
   */
  private coalesceParent(parentId: NodeId): void {
    // `unsplit` unregisters the group, which re-enters here for its parent.
    if (this.coalescing) return;
    const node = this.nodesMap.get(parentId);
    const container = node?.container;
    // A root has no grandparent to lift into, nor a parent to be removed from.
    if (!node?.membership || !container) return;
    if (container.childOrder.length === 0 && container.autoPrune) {
      this.#prune(parentId, node.membership.parentId);
      return;
    }
    if (!container.autoUnsplit || container.childOrder.length !== 1) return;
    this.coalescing = true;
    try {
      this.unsplit(parentId);
    } catch (e) {
      if (!(e instanceof LockedError)) throw e;
      trace('store', `autoUnsplit: ${parentId} refused (${e.axis})`);
    } finally {
      this.coalescing = false;
    }
  }

  /** Remove an emptied `autoPrune` container, then settle the parent it left,
   *  which may now unsplit or be emptied in turn. */
  #prune(id: NodeId, parentId: NodeId): void {
    this.transact(() => {
      this.coalescing = true;
      try {
        this.unregisterNode(id);
      } catch (e) {
        if (!(e instanceof LockedError)) throw e;
        trace('store', `autoPrune: ${id} refused (${e.axis})`);
        return;
      } finally {
        this.coalescing = false;
      }
      trace('store', `autoPrune: removed emptied ${id} from ${parentId}`);
      this.coalesceParent(parentId);
    }, 'autoPrune');
  }

  reorderInParent(id: NodeId, at: number, opts?: MoveOptions): void {
    const node = this.requireNode(id);
    if (!node.membership) {
      throw new InvariantViolationError('reorder-unparented', `node ${id} not parented`, { id });
    }
    this.assertUnlocked(id, 'move', 'reorderInParent', opts);
    const parentId = node.membership.parentId;
    const parent = this.requireNode(parentId);
    if (!parent.container) {
      throw new InvariantViolationError(
        'parent-not-container',
        `parent ${parentId} has no container`,
        { parentId },
      );
    }
    this.assertUnlocked(parentId, 'arrange', 'reorderInParent', opts);
    const fromIndex = parent.container.childOrder.indexOf(id);
    if (fromIndex < 0) {
      throw new InvariantViolationError(
        'orphan-source',
        `node ${id} not found in parent ${parentId} childOrder`,
        { id, parentId },
      );
    }
    const targetIndex = clampIndex(at, parent.container.childOrder.length - 1);
    if (targetIndex === fromIndex && this.getPinnedIndex(id) === null) {
      if (opts?.clearCell && 'cell' in (node.membership.placement ?? {})) {
        this.releaseCell(id);
        this.scheduleNotify();
      }
      return;
    }
    this.replaceContainer(parentId, (c) => ({
      ...c,
      childOrder: placeRespectingPins(c.childOrder, id, targetIndex, this.pinnedIndexOf),
    }));
    this.publisher.markDirty(parentId, { bypass: true });
    const finalIndex =
      this.nodesMap.get(parentId)?.container?.childOrder.indexOf(id) ?? targetIndex;
    if (this.getPinnedIndex(id) !== null) this.changePin(id, finalIndex);
    if (opts?.clearCell || finalIndex !== fromIndex) this.releaseCell(id);
    this.events.emit('node.reordered', { parentId, id, fromIndex, toIndex: finalIndex });
    this.scheduleNotify();
  }

  setChildOrder(parentId: NodeId, orderedIds: readonly NodeId[], opts?: MutateOptions): void {
    this.assertUnlocked(parentId, 'arrange', 'setChildOrder', opts);
    const parent = this.requireNode(parentId);
    if (!parent.container) {
      throw new InvariantViolationError(
        'parent-not-container',
        `parent ${parentId} has no container`,
        { parentId },
      );
    }
    const current = parent.container.childOrder;
    if (orderedIds.length !== current.length) {
      throw new InvariantViolationError(
        'reorder-not-permutation',
        `setChildOrder requires a permutation of current childOrder (got ${orderedIds.length}, expected ${current.length})`,
        { parentId, orderedIds: [...orderedIds], current: [...current] },
      );
    }
    const seen = new Set<NodeId>();
    for (const id of orderedIds) {
      if (seen.has(id)) {
        throw new InvariantViolationError(
          'reorder-not-permutation',
          `setChildOrder requires a permutation; received duplicate id ${id}`,
          { parentId, id },
        );
      }
      seen.add(id);
      if (!current.includes(id)) {
        throw new InvariantViolationError(
          'reorder-not-permutation',
          `setChildOrder requires a permutation; id ${id} is not a child of ${parentId}`,
          { parentId, id, current: [...current] },
        );
      }
    }
    // No-op if already in order.
    let same = true;
    for (let i = 0; i < orderedIds.length; i++) {
      if (orderedIds[i] !== current[i]) {
        same = false;
        break;
      }
    }
    if (same) return;

    this.replaceContainer(parentId, (c) => ({ ...c, childOrder: [...orderedIds] }));
    this.publisher.markDirty(parentId, { bypass: true });
    this.clampPins(parentId);
    trace('store', `setChildOrder: ${parentId} → [${orderedIds.join(', ')}]`);
    this.scheduleNotify();
  }

  /** After a removal, keep each held slot that still exists. If a caller
   *  deliberately arranged the whole list, pins follow their children. */
  private clampPins(parentId: NodeId, preserveSlots = false): void {
    const parent = this.nodesMap.get(parentId);
    if (!parent?.container) return;
    const { allowsPinning, childOrder } = parent.container;
    let order = childOrder;
    if (
      allowsPinning &&
      preserveSlots &&
      childOrder.some((id) => this.getPinnedIndex(id) !== null)
    ) {
      order = placeRunRespectingPins(childOrder, [], 0, this.pinnedIndexOf);
      if (order.some((id, index) => id !== childOrder[index])) {
        this.replaceContainer(parentId, (c) => ({ ...c, childOrder: order }));
      }
    }
    order.forEach((id, index) => {
      if (this.getPinnedIndex(id) !== null) this.changePin(id, allowsPinning ? index : null);
    });
  }

  /**
   * Drops grid's `placement.cell`. A move or reorder commits an index, and a
   * cell would override it, so a dragged celled child would otherwise not
   * move at all; across parents the cell also names a cell in the old grid.
   */
  private releaseCell(id: NodeId): void {
    const placement = this.nodesMap.get(id)?.membership?.placement;
    if (!placement || !('cell' in placement)) return;
    const { cell, ...rest } = placement;
    this.replaceMembership(id, (m) => ({ ...m, placement: rest }));
    this.events.emit('node.placementChanged', {
      id,
      changes: { cell: { from: cell, to: undefined } },
    });
    trace('store', `move: ${id} released cell ${JSON.stringify(cell)}, flows from its index`);
  }

  private isDescendantOf(maybeDescendant: NodeId, ancestor: NodeId): boolean {
    let current = this.nodesMap.get(maybeDescendant);
    while (current?.membership) {
      if (current.membership.parentId === ancestor) return true;
      current = this.nodesMap.get(current.membership.parentId);
    }
    return false;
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
    const node = this.requireNode(id);
    if (!node.membership) {
      throw new CapabilityMissingError(id, 'membership', 'patchPlacement');
    }
    // `span` (grid cells) and `share` (a fraction of a strip) are `size` in
    // other units; all three are the resize axis.
    if ('size' in patch || 'span' in patch || 'share' in patch) {
      this.assertUnlocked(id, 'resize', 'patchPlacement', opts);
    }
    // Unlike `size`, a direct `pinned` write can't be lock-gated and allowed through:
    // it skips the bounds check and displacement routing, desyncing it from childOrder.
    if ('pinned' in patch) {
      throw new InvariantViolationError(
        'pinned-reserved',
        `patchPlacement cannot write 'pinned' directly on ${id}; use setPinned/unpin`,
        { id },
      );
    }
    return node.membership;
  }

  patchPlacement(id: NodeId, patch: Record<string, unknown>, opts?: MutateOptions): void {
    const prev = this.assertPlacementPatch(id, patch, opts).placement;
    const changes: Record<string, { from: unknown; to: unknown }> = {};
    const next: Record<string, unknown> = { ...prev };
    for (const [k, v] of Object.entries(patch)) {
      const from = prev[k];
      if (v === undefined) {
        if (k in next) {
          delete next[k];
          changes[k] = { from, to: undefined };
        }
      } else if (from !== v) {
        next[k] = v;
        changes[k] = { from, to: v };
      }
    }
    if (Object.keys(changes).length === 0) return;
    this.replaceMembership(id, (s) => ({ ...s, placement: next }));
    this.events.emit('node.placementChanged', { id, changes });
    this.scheduleNotify();
  }

  getPlacement(id: NodeId): Record<string, unknown> {
    return this.nodesMap.get(id)?.membership?.placement ?? {};
  }

  /**
   * Patch the layout hints a strategy reads (`minSize`, `sizing`, …). A patch
   * like `setMeta`, not a replace, so a binding can state one key without
   * knowing the rest.
   *
   * Values compare by value: a binding rebuilds `hints` from props on every
   * render, and identity would report a change on each one.
   */
  setHints(id: NodeId, patch: Record<string, unknown>): void {
    const node = this.requireNode(id);
    const prev = (node.hints ?? {}) as Record<string, unknown>;
    const changes: Record<string, { from: unknown; to: unknown }> = {};
    const next: Record<string, unknown> = { ...prev };
    for (const [k, v] of Object.entries(patch)) {
      const from = prev[k];
      if (v === undefined) {
        if (k in next) {
          delete next[k];
          changes[k] = { from, to: undefined };
        }
      } else if (JSON.stringify(from) !== JSON.stringify(v)) {
        next[k] = v;
        changes[k] = { from, to: v };
      }
    }
    if (Object.keys(changes).length === 0) return;
    this.replaceNode(id, (n) => ({ ...n, hints: next as NodeHints }));
    this.events.emit('node.hintsChanged', { id, changes });
    this.scheduleNotify();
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
    const node = this.requireNode(id);
    if (!Number.isFinite(deg)) return;
    const from = node.hints?.turn ?? 0;
    const ms = Number.isFinite(opts.ms) && (opts.ms ?? 0) > 0 ? (opts.ms as number) : 0;
    const existing = this.turning.get(id);
    if (ms === 0) {
      if (existing) this.commitTurn(id, existing, deg);
      else this.setHints(id, { turn: deg });
      return;
    }
    this.turning.set(id, {
      from,
      committed: existing ? existing.committed : node.hints?.turn,
      to: deg,
      ms,
      ease: opts.ease ?? easeInOutCubic,
      start: undefined,
    });
    trace('store', `turnTo: ${id} ${from.toFixed(1)}° → ${deg.toFixed(1)}° over ${ms}ms`);
    this.events.emit('turn.started', { id });
  }

  /**
   * Advances every turn `turnTo` is holding, to the wall-clock `now` the caller
   * supplies. Pure in the sense that matters: it reads no clock, so a test
   * advances it with whatever numbers it likes.
   *
   * Returns whether any turn is still running, so a driver knows to schedule
   * another frame.
   */
  tick(now: number): boolean {
    if (this.turning.size === 0 || !Number.isFinite(now)) return false;
    for (const [id, t] of [...this.turning]) {
      if (this.turning.get(id) !== t) continue;
      // The first tick establishes the epoch, so a turn registered between
      // frames still gets its whole duration.
      if (t.start === undefined) t.start = now;
      const elapsed = now - t.start;
      if (elapsed >= t.ms) {
        this.commitTurn(id, t, t.to);
        continue;
      }
      const p = Math.max(0, elapsed / t.ms);
      const angle = t.from + (t.to - t.from) * t.ease(p);
      if (this.turning.get(id) === t) this.writeTurnFrame(id, angle);
    }
    return this.turning.size > 0;
  }

  private writeTurnFrame(id: NodeId, angle: number): void {
    if (this.nodesMap.get(id)?.hints?.turn === angle) return;
    this.replaceNode(id, (node) => ({ ...node, hints: { ...node.hints, turn: angle } }));
    this.scheduleNotify();
  }

  private commitTurn(id: NodeId, turn: PendingTurn, angle: number): void {
    const commit = () => {
      if (this.turning.get(id) !== turn) return;
      this.turning.delete(id);
      this.writeTurnFrame(id, angle);
      if (turn.committed !== angle) {
        this.events.emit('node.hintsChanged', {
          id,
          changes: { turn: { from: turn.committed, to: angle } },
        });
      }
    };
    if (turn.committed === angle) commit();
    else this.transact(commit, 'turn');
  }

  /** @internal Read the settled hint for a history snapshot. */
  getCommittedTurn(id: NodeId): number | undefined {
    const turn = this.turning.get(id);
    return turn ? turn.committed : this.nodesMap.get(id)?.hints?.turn;
  }

  setMeta(id: NodeId, patch: Record<string, unknown>): void {
    const node = this.requireNode(id);
    const prev = node.meta ?? {};
    const changes: Record<string, { from: unknown; to: unknown }> = {};
    const next: Record<string, unknown> = { ...prev };
    for (const [k, v] of Object.entries(patch)) {
      const from = prev[k];
      if (v === undefined) {
        if (k in next) {
          delete next[k];
          changes[k] = { from, to: undefined };
        }
      } else if (from !== v) {
        next[k] = v;
        changes[k] = { from, to: v };
      }
    }
    if (Object.keys(changes).length === 0) return;
    this.replaceNode(id, (n) => ({ ...n, meta: next }));
    this.events.emit('node.metaChanged', { id, changes });
    this.scheduleNotify();
  }

  getMeta(id: NodeId): Record<string, unknown> {
    return this.nodesMap.get(id)?.meta ?? {};
  }

  // ===== Activity =====

  setActivity(id: NodeId, value: Record<string, unknown>): void {
    const node = this.requireNode(id);
    const prev = node.activity ?? {};
    const changes: Record<string, { from: unknown; to: unknown }> = {};
    for (const k of Object.keys(prev)) {
      if (!(k in value)) changes[k] = { from: prev[k], to: undefined };
    }
    for (const [k, v] of Object.entries(value)) {
      if (prev[k] !== v) changes[k] = { from: prev[k], to: v };
    }
    if (Object.keys(changes).length === 0) return;
    const nextActivity = Object.keys(value).length === 0 ? undefined : { ...value };
    this.replaceNode(id, (n) => {
      const next = { ...n };
      if (nextActivity === undefined) delete next.activity;
      else next.activity = nextActivity;
      return next;
    });
    this.events.emit('node.activityChanged', { id, changes });
    trace('store', `activity: ${id} changed: ${Object.keys(changes).join(',')}`);
    this.scheduleNotify();
  }

  patchActivity(id: NodeId, patch: Record<string, unknown>): void {
    const node = this.requireNode(id);
    const prev = node.activity ?? {};
    const changes: Record<string, { from: unknown; to: unknown }> = {};
    const next: Record<string, unknown> = { ...prev };
    for (const [k, v] of Object.entries(patch)) {
      const from = prev[k];
      if (v === undefined) {
        if (k in next) {
          delete next[k];
          changes[k] = { from, to: undefined };
        }
      } else if (from !== v) {
        next[k] = v;
        changes[k] = { from, to: v };
      }
    }
    if (Object.keys(changes).length === 0) return;
    const nextActivity = Object.keys(next).length === 0 ? undefined : next;
    this.replaceNode(id, (n) => {
      const out = { ...n };
      if (nextActivity === undefined) delete out.activity;
      else out.activity = nextActivity;
      return out;
    });
    this.events.emit('node.activityChanged', { id, changes });
    trace('store', `activity: ${id} changed: ${Object.keys(changes).join(',')}`);
    this.scheduleNotify();
  }

  getActivity(id: NodeId): Record<string, unknown> {
    return this.nodesMap.get(id)?.activity ?? {};
  }

  // ===== Container config =====

  updateContainerConfig(id: NodeId, patch: unknown, opts?: MutateOptions): void {
    this.assertUnlocked(id, 'arrange', 'updateContainerConfig', opts);
    const node = this.requireNode(id);
    if (!node.container) {
      throw new CapabilityMissingError(id, 'container', 'updateContainerConfig');
    }
    const from = node.container.config;
    // For object-shaped configs, merge-patch with undefined-deletes.
    // For non-object configs, the patch replaces.
    let next: unknown;
    if (isRecord(from) && isRecord(patch)) {
      const merged = { ...from };
      for (const [k, v] of Object.entries(patch)) {
        if (v === undefined) delete merged[k];
        else merged[k] = v;
      }
      next = merged;
    } else {
      next = patch;
    }
    if (isRecord(patch) && 'activeId' in patch) {
      this.#populating.delete(id);
    }
    // Value equality, not reference: the merge branch always allocates, so a
    // host recomputing config from a ResizeObserver would otherwise emit and
    // notify on every tick that changed nothing.
    if (sameConfig(next, from)) return;
    this.replaceContainer(id, (c) => ({ ...c, config: next }));
    this.events.emit('container.configChanged', { id, from, to: next });
    this.scheduleNotify();
  }

  /**
   * Show `childId` in `id`'s stack, by writing `activeId` into the container
   * config. No lock gates it: `arrange` governs how children are arranged, and
   * which one a stack shows is not an arrangement — a stack locked against
   * rearrangement still switches tabs.
   */
  setActiveChild(id: NodeId, childId: NodeId, opts?: MutateOptions): void {
    const node = this.requireNode(id);
    if (!node.container) throw new CapabilityMissingError(id, 'container', 'setActiveChild');
    if (!node.container.childOrder.includes(childId)) {
      throw new InvariantViolationError(
        'not-a-child',
        `setActiveChild: ${childId} is not a child of ${id}`,
        { id, childId },
      );
    }
    this.updateContainerConfig(id, { activeId: childId }, { ...opts, force: true });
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
    return this.nodesMap.get(id)?.container?.state;
  }

  /** Write strategy state for `id`'s container. Emits `container.stateChanged`
   * and schedules a notify. Throws if `id` has no container capability. */
  setContainerState(id: NodeId, state: unknown, opts?: MutateOptions): void {
    this.assertUnlocked(id, 'arrange', 'setContainerState', opts);
    const node = this.requireNode(id);
    if (!node.container) {
      throw new CapabilityMissingError(id, 'container', 'setContainerState');
    }
    const from = node.container.state;
    if (from === state) return;
    this.replaceContainer(id, (c) => ({ ...c, state }));
    this.events.emit('container.stateChanged', { id, from, to: state });
    this.scheduleNotify();
  }

  /**
   * Swap the layout strategy for `id`'s container. Drops the persisted
   * `state`, since it belongs to the outgoing strategy; the config is not
   * migrated — pass a matching one through `updateContainerConfig`.
   */
  setStrategy(id: NodeId, strategyId: string, opts?: MutateOptions): void {
    this.assertUnlocked(id, 'arrange', 'setStrategy', opts);
    const node = this.requireNode(id);
    if (!node.container) throw new CapabilityMissingError(id, 'container', 'setStrategy');
    const from = node.container.strategyId;
    if (from === strategyId) return;
    const priorState = node.container.state;
    this.replaceContainer(id, (c) => ({ ...c, strategyId, state: undefined }));
    this.events.emit('container.strategyChanged', { id, from, to: strategyId });
    if (priorState !== undefined) {
      this.events.emit('container.stateChanged', { id, from: priorState, to: undefined });
    }
    trace('store', `strategy: ${id} ${from} → ${strategyId} (state cleared)`);
    this.scheduleNotify();
  }

  /**
   * Give `id` a container capability if it has none. No-op when it already
   * has one — the existing `childOrder` and config are left alone.
   */
  ensureContainer(id: NodeId, strategyId: string, config: unknown, opts?: MutateOptions): void {
    this.assertUnlocked(id, 'arrange', 'ensureContainer', opts);
    const node = this.requireNode(id);
    if (node.container) return;
    this.nodesMap.set(id, {
      ...node,
      container: { strategyId, config, childOrder: [], allowsPinning: true },
    });
    this.publisher.markDirty(id, { bypass: true });
    this.events.emit('container.added', { id, strategyId });
    trace('store', `ensureContainer: ${id} (${strategyId})`);
    this.scheduleNotify();
  }

  setLock(id: NodeId, input: boolean | LockSet): void {
    const node = this.requireNode(id);
    const from = node.lock ?? {};
    const to = resolveLock(node, input);
    if (sameLock(from, to)) return;
    this.replaceNode(id, (n) => (Object.keys(to).length === 0 ? omitLock(n) : { ...n, lock: to }));
    this.events.emit('node.lockChanged', { id, from: { ...from }, to: { ...to } });
    trace('store', `setLock: ${id} → {${Object.keys(to).join(',')}}`);
    this.scheduleNotify();
  }

  getLock(id: NodeId): Readonly<LockSet> {
    return this.nodesMap.get(id)?.lock ?? {};
  }

  isLocked(id: NodeId, axis: LockAxis): boolean {
    if (this.locksSuspended > 0) return false;
    return this.nodesMap.get(id)?.lock?.[axis] === true;
  }

  /** Run `fn` with every lock ignored. Used internally by `deserialize`'s
   *  in-place restore; a caller-side history restore should wrap itself the same way. */
  withLocksSuspended<T>(fn: () => T): T {
    this.locksSuspended += 1;
    try {
      return fn();
    } finally {
      this.locksSuspended -= 1;
    }
  }

  private assertUnlocked(
    id: NodeId,
    axis: LockAxis,
    operation: string,
    opts?: MutateOptions,
  ): void {
    if (opts?.force === true) return;
    if (!this.isLocked(id, axis)) return;
    throw new LockedError(id, axis, operation);
  }

  /**
   * Turn on collapse-when-one-child for this container. See
   * `ContainerCap.autoUnsplit`. Gated by `arrange`: it changes what happens to
   * this container's children.
   */
  setAutoUnsplit(id: NodeId, enabled: boolean, opts?: MutateOptions): void {
    this.assertUnlocked(id, 'arrange', 'setAutoUnsplit', opts);
    const node = this.requireNode(id);
    if (!node.container) {
      throw new CapabilityMissingError(id, 'container', 'setAutoUnsplit');
    }
    if ((node.container.autoUnsplit ?? false) === enabled) return;
    this.replaceContainer(id, (c) => ({ ...c, autoUnsplit: enabled }));
    this.scheduleNotify();
  }

  /**
   * Turn on remove-when-emptied for this container. See `ContainerCap.autoPrune`.
   * Gated by `arrange`, as `setAutoUnsplit` is.
   */
  setAutoPrune(id: NodeId, enabled: boolean, opts?: MutateOptions): void {
    this.assertUnlocked(id, 'arrange', 'setAutoPrune', opts);
    const node = this.requireNode(id);
    if (!node.container) {
      throw new CapabilityMissingError(id, 'container', 'setAutoPrune');
    }
    if ((node.container.autoPrune ?? false) === enabled) return;
    this.replaceContainer(id, (c) => ({ ...c, autoPrune: enabled }));
    this.scheduleNotify();
  }

  setAllowsPinning(id: NodeId, allows: boolean, opts?: MutateOptions): void {
    this.assertUnlocked(id, 'arrange', 'setAllowsPinning', opts);
    const node = this.requireNode(id);
    if (!node.container) {
      throw new CapabilityMissingError(id, 'container', 'setAllowsPinning');
    }
    const from = node.container.allowsPinning;
    if (from === allows) return;
    this.replaceContainer(id, (c) => ({ ...c, allowsPinning: allows }));
    this.events.emit('container.allowsPinningChanged', { id, from, to: allows });
    if (!allows) {
      for (const cid of node.container.childOrder) this.changePin(cid, null);
    }
    this.scheduleNotify();
  }

  setPinned(id: NodeId, at?: number, opts?: MutateOptions): void {
    const node = this.requireNode(id);
    if (!node.membership) {
      throw new InvariantViolationError('pin-unparented', `node ${id} not parented`, { id });
    }
    const parentId = node.membership.parentId;
    const parent = this.requireNode(parentId);
    if (!parent.container) {
      throw new InvariantViolationError('parent-not-container', `parent ${parentId}`, {
        parentId,
      });
    }
    this.assertUnlocked(parentId, 'arrange', 'setPinned', opts);
    if (!parent.container.allowsPinning) {
      throw new InvariantViolationError(
        'pinning-not-allowed',
        `parent ${parentId} has allowsPinning: false`,
        { parentId },
      );
    }
    const length = parent.container.childOrder.length;
    const current = parent.container.childOrder.indexOf(id);
    const target = at ?? current;
    if (target < 0 || target >= length) throw new PinIndexError(id, target, length);

    const from = this.getPinnedIndex(id);
    if (target !== current) this.reorderInParent(id, target, { force: true });
    // reorderInParent may have already landed the node and recorded its
    // actual slot internally; only write here if that didn't happen.
    const actual = this.nodesMap.get(parentId)?.container?.childOrder.indexOf(id) ?? target;
    this.changePin(id, actual);
    if (from === actual) return;
    trace('store', `setPinned: ${id} @ ${actual}`);
    this.scheduleNotify();
  }

  unpin(id: NodeId, opts?: MutateOptions): void {
    const node = this.requireNode(id);
    const parentId = node.membership?.parentId;
    if (parentId) this.assertUnlocked(parentId, 'arrange', 'unpin', opts);
    const from = this.getPinnedIndex(id);
    if (from === null) return;
    this.writePin(id, null);
    this.events.emit('node.pinnedChanged', { id, from, to: null });
    this.scheduleNotify();
  }

  getPinnedIndex(id: NodeId): number | null {
    const raw = this.nodesMap.get(id)?.membership?.placement?.pinned;
    return typeof raw === 'number' ? raw : null;
  }

  private changePin(id: NodeId, to: number | null): void {
    const from = this.getPinnedIndex(id);
    if (from === to) return;
    this.writePin(id, to);
    this.events.emit('node.pinnedChanged', { id, from, to });
  }

  private writePin(id: NodeId, at: number | null): void {
    this.replaceMembership(id, (m) => {
      const placement = { ...m.placement };
      if (at === null) delete placement.pinned;
      else placement.pinned = at;
      return { ...m, placement };
    });
  }

  private pinnedIndexOf = (id: NodeId): number | null => this.getPinnedIndex(id);

  // ===== Lifecycle: show / hide =====

  showNode(id: NodeId): void {
    const node = this.requireNode(id);
    const prev = node.lifecycle.state;
    if (prev === 'visible') return;
    if (!node.lifecycle.send('show')) {
      throw new InvariantViolationError(
        'illegal-transition',
        `cannot show node ${id} from ${prev}`,
        { id, from: prev },
      );
    }
    this.replaceNode(id);
    this.publisher.markDirty(id, { machine: 'lifecycle' });
    this.events.emit('node.transitioned', {
      id,
      machine: 'lifecycle',
      from: prev,
      to: node.lifecycle.state,
    });
    this.scheduleNotify();
  }

  hideNode(id: NodeId, opts?: MutateOptions): void {
    const node = this.requireNode(id);
    const prev = node.lifecycle.state;
    if (prev === 'hidden') return;
    this.assertUnlocked(id, 'hide', 'hideNode', opts);
    if (!node.lifecycle.send('hide')) {
      throw new InvariantViolationError(
        'illegal-transition',
        `cannot hide node ${id} from ${prev}`,
        { id, from: prev },
      );
    }
    this.replaceNode(id);
    this.publisher.markDirty(id, { machine: 'lifecycle' });
    this.events.emit('node.transitioned', {
      id,
      machine: 'lifecycle',
      from: prev,
      to: node.lifecycle.state,
    });
    const parentId = node.membership?.parentId;
    if (parentId) {
      const siblings = this.nodesMap.get(parentId)?.container?.childOrder ?? [];
      this.#fallback(parentId, id, siblings, 'hidden');
    }
    this.#succeedFocusLeaving(id, 'hidden');
    this.scheduleNotify();
  }

  // ===== Focus =====

  /** Move focus out of `root`'s subtree when it holds it, choosing from outside. */
  #succeedFocusLeaving(root: NodeId, reason: 'destroyed' | 'hidden'): void {
    const focused = this.focusedIdValue;
    if (focused === null || !isWithin(this, focused, root)) return;
    if (focused !== root)
      trace('store', `focus successor: ${root} (${reason}) holds focused ${focused}`);
    this.succeedFocus(focused, reason, root);
  }

  /** `scope` is the subtree that is departing: `from` itself, or an ancestor
   *  of it. Nothing inside it is chosen, from the policy or the built-in. */
  private succeedFocus(
    from: NodeId,
    reason: 'destroyed' | 'hidden' | 'moved',
    scope: NodeId = from,
  ): void {
    if (this.focusedIdValue !== from) return;
    let chosen: NodeId | null | undefined;
    try {
      chosen = this.successorPolicy?.({ store: this, departing: from, reason });
    } catch (err) {
      trace('store', `successor policy threw, using built-in: ${err}`);
      chosen = undefined;
    }
    if (chosen && (isWithin(this, chosen, scope) || !isFocusable(this, chosen))) {
      trace('store', `successor policy returned unusable ${chosen}, using built-in`);
      chosen = undefined;
    }
    const to = chosen === undefined ? chooseSuccessor(this, scope) : chosen;
    this.blurAll();
    if (to) this.focusNode(to);
    this.events.emit('focus.successor', { from, to, reason });
    trace('store', `focus successor: ${from} → ${to ?? 'none'} (${reason})`);
  }

  private rememberFocus(id: NodeId): void {
    let cursor = this.nodesMap.get(id)?.membership?.parentId;
    while (cursor) {
      const parent = this.nodesMap.get(cursor);
      if (!parent?.container) break;
      this.replaceContainer(cursor, (c) => ({ ...c, lastFocusedId: id }));
      cursor = parent.membership?.parentId;
    }
  }

  /** A move can invalidate different remembered children at different levels. */
  private clearDepartedFocus(fromParentId: NodeId): void {
    let cursor: NodeId | undefined = fromParentId;
    while (cursor) {
      const parent = this.nodesMap.get(cursor);
      if (!parent?.container) break;
      const remembered = parent.container.lastFocusedId;
      if (remembered && !this.isDescendantOf(remembered, cursor)) {
        this.clearFocusMemory(cursor);
      }
      cursor = parent.membership?.parentId;
    }
  }

  private clearFocusMemory(id: NodeId): void {
    this.replaceContainer(id, ({ lastFocusedId: _dropped, ...rest }) => rest);
  }

  /** Drop `id` from every ancestor starting at `fromParentId` that remembers it. */
  private forgetFocus(fromParentId: NodeId | undefined, id: NodeId): void {
    let cursor = fromParentId;
    while (cursor) {
      const parent = this.nodesMap.get(cursor);
      if (!parent?.container) break;
      if (parent.container.lastFocusedId === id) {
        this.clearFocusMemory(cursor);
      }
      cursor = parent.membership?.parentId;
    }
  }

  focusNode(id: NodeId): void {
    const target = this.requireNode(id);
    if (!target.focus) {
      throw new CapabilityMissingError(id, 'focus', 'focusNode');
    }
    if (target.focus.state === 'focused') return;
    const raises = this.#pendingRaises(id);
    if (raises.length === 0) {
      this.#focusInner(id, target);
      return;
    }
    this.transact(() => {
      this.#focusInner(id, target);
      for (const [parentId, childId] of raises) this.#raiseIn(parentId, childId);
    }, 'raise');
  }

  /**
   * Focus `id` without the `raise` a container config would apply: a restored
   * snapshot already holds the order it was saved with. Called by `deserialize`.
   *
   * @internal
   */
  restoreFocus(id: NodeId): void {
    const target = this.requireNode(id);
    if (!target.focus || target.focus.state === 'focused') return;
    trace('store', `restoreFocus: ${id} (no raise)`);
    this.#focusInner(id, target);
  }

  /** Every `(container, child)` pair on `id`'s ancestor path whose container
   *  sets `raise` and would actually reorder, innermost first. */
  #pendingRaises(id: NodeId): [NodeId, NodeId][] {
    const out: [NodeId, NodeId][] = [];
    let child = this.nodesMap.get(id);
    while (child?.membership) {
      const parentId = child.membership.parentId;
      const container = this.nodesMap.get(parentId)?.container;
      if (!container) break;
      const raise = configKey(container.config, 'raise');
      if (
        (raise === 'click' || raise === 'focus') &&
        !this.isLocked(parentId, 'arrange') &&
        this.#raisedOrder(container.childOrder, child.id) !== null
      ) {
        out.push([parentId, child.id]);
      }
      child = this.nodesMap.get(parentId);
    }
    return out;
  }

  /** `order` with `id` moved last, routed around other pins; null when a pin
   *  holds `id` or it is already as high as it can go. */
  #raisedOrder(order: readonly NodeId[], id: NodeId): NodeId[] | null {
    if (this.getPinnedIndex(id) !== null) return null;
    const next = placeRespectingPins(order, id, order.length - 1, this.pinnedIndexOf);
    return next.indexOf(id) === order.indexOf(id) ? null : next;
  }

  /**
   * Move `id` last in its parent's `childOrder`, where a strategy that stacks
   * by order (desktop, floating) draws it on top. A pinned child keeps its
   * slot, and other pins are routed around. Gated by the parent's `arrange`.
   * Container config `raise` does this on focus; call it to raise without
   * focusing.
   */
  raise(id: NodeId, opts?: MutateOptions): void {
    const parentId = this.requireNode(id).membership?.parentId;
    if (!parentId) return;
    this.assertUnlocked(parentId, 'arrange', 'raise', opts);
    this.#raiseIn(parentId, id);
  }

  #raiseIn(parentId: NodeId, id: NodeId): void {
    const order = this.nodesMap.get(parentId)?.container?.childOrder;
    if (!order) return;
    const next = this.#raisedOrder(order, id);
    if (next === null) return;
    const fromIndex = order.indexOf(id);
    const toIndex = next.indexOf(id);
    this.replaceContainer(parentId, (c) => ({ ...c, childOrder: next }));
    this.publisher.markDirty(parentId, { bypass: true });
    this.events.emit('node.reordered', { parentId, id, fromIndex, toIndex });
    trace('store', `raise: ${id} in ${parentId} ${fromIndex} → ${toIndex}`);
    this.scheduleNotify();
  }

  #focusInner(id: NodeId, target: Node): void {
    if (!target.focus) return;
    if (this.focusedIdValue && this.focusedIdValue !== id) {
      this.blurAll();
      // A synchronous blur listener may have moved focus itself.
      if (this.focusedIdValue || !this.nodesMap.has(id)) return;
    }
    this.focusedIdValue = id;
    this.rememberFocus(id);
    this.publisher.markGlobalsDirty();
    target.focus.send('focus');
    this.replaceNode(id);
    this.publisher.markDirty(id, { machine: 'focus' });
    this.events.emit('node.transitioned', {
      id,
      machine: 'focus',
      from: 'blurred',
      to: 'focused',
    });
    this.scheduleNotify();
  }

  blurAll(): void {
    if (!this.focusedIdValue) return;
    const node = this.nodesMap.get(this.focusedIdValue);
    this.focusedIdValue = null;
    this.publisher.markGlobalsDirty();
    if (node?.focus) {
      node.focus.send('blur');
      this.replaceNode(node.id);
      this.publisher.markDirty(node.id, { machine: 'focus' });
      this.events.emit('node.transitioned', {
        id: node.id,
        machine: 'focus',
        from: 'focused',
        to: 'blurred',
      });
    }
    this.scheduleNotify();
  }

  // ===== Subscribe =====

  /** An arrow property, not a method: `useSyncExternalStore(store.subscribe, …)`
   *  passes it detached, and a prototype method loses `this` there. */
  subscribe = (fn: () => void): (() => void) => {
    this.subscribers.add(fn);
    return () => {
      this.subscribers.delete(fn);
    };
  };

  private scheduleNotify(): void {
    this.publisher.schedule();
  }

  /**
   * Publish every pending change synchronously, bypassing `notifyMs`,
   * dwell, and stagger alike. Subscribers are notified before this returns.
   *
   * Use at a synchronization point where pending latency is unwanted — an
   * explicit user gesture that must feel immediate, or a test assertion.
   */
  flushNow(): void {
    this.publisher.flushNow();
  }

  /**
   * Run `fn` as one logical change, emitting `transaction.begin` /
   * `transaction.end` around it. Re-entrant: only the outermost call emits.
   *
   * Does NOT roll back. If `fn` throws, the pair still closes and the throw
   * propagates, but whatever was already mutated stays mutated.
   */
  transact(fn: () => void, label?: string): void {
    const outermost = this.txnDepth === 0;
    this.txnDepth += 1;
    if (outermost) {
      const beginPayload = label === undefined ? {} : { label };
      this.events.emit('transaction.begin', beginPayload);
    }
    let threw = false;
    try {
      fn();
    } catch (e) {
      threw = true;
      throw e;
    } finally {
      this.txnDepth -= 1;
      if (outermost) {
        const endPayload: { label?: string; threw?: true } = label === undefined ? {} : { label };
        if (threw) endPayload.threw = true;
        this.events.emit('transaction.end', endPayload);
        trace('store', `transact: ${label ?? '(unlabeled)'}${threw ? ' (threw)' : ''}`);
      }
    }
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
    splitNode(this, id, input);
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
    unsplitNode(this, groupId, opts);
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
    const source = this.requireNode(sourceId);
    const onto = this.requireNode(ontoId);
    if (sourceId === ontoId) {
      throw new InvariantViolationError('stack-self', `cannot stack ${sourceId} onto itself`, {
        id: sourceId,
      });
    }
    if (this.isDescendantOf(ontoId, sourceId)) {
      throw new CycleError(sourceId, ontoId);
    }
    if (!onto.membership) {
      throw new CapabilityMissingError(ontoId, 'membership', 'stackNodes');
    }
    if (!source.membership) {
      throw new CapabilityMissingError(sourceId, 'membership', 'stackNodes');
    }
    const parentId = onto.membership.parentId;
    const parent = this.requireNode(parentId);

    if (parent.container?.strategyId === STACK_STRATEGY_ID) {
      // Checked here, not by the move: `transact` does not roll back. The
      // activeId write is ungated, as `setActiveChild` is.
      this.#assertMoveUnlocked(sourceId, source.membership.parentId, parentId, 'stackNodes', opts);
      this.transact(() => {
        this.moveNode(sourceId, parentId, undefined, opts);
        this.updateContainerConfig(parentId, { activeId: sourceId }, { ...opts, force: true });
      }, 'stackNodes');
      trace('store', `stack: ${sourceId} into existing ${parentId}`);
      return;
    }

    // Everything the transaction needs, checked before it opens: `transact`
    // does not roll back, so a throw from inside leaves a half-built stack.
    if (this.nodesMap.has(opts.id)) throw new DuplicateNodeError(opts.id);
    if (!parent.container) {
      throw new InvariantViolationError(
        'parent-not-container',
        `parent ${parentId} has no container capability`,
        { parentId, childId: ontoId },
      );
    }
    this.assertUnlocked(sourceId, 'move', 'stackNodes', opts);
    this.assertUnlocked(ontoId, 'move', 'stackNodes', opts);
    this.assertUnlocked(parentId, 'arrange', 'stackNodes', opts);
    this.assertUnlocked(parentId, 'accept', 'stackNodes', opts);
    this.assertUnlocked(parentId, 'dragOut', 'stackNodes', opts);
    this.assertUnlocked(source.membership.parentId, 'dragOut', 'stackNodes', opts);
    this.#assertWrapKeepsTarget(sourceId, source.membership.parentId, ontoId, 'stackNodes');

    const originalOrder = parent.container.childOrder;
    const at = originalOrder.indexOf(ontoId);
    const placement = { ...onto.membership.placement };
    delete placement.pinned;
    const pinned = this.getPinnedIndex(ontoId);
    const force: MutateOptions = { force: opts.force === true };

    this.transact(() => {
      this.registerNode(
        createNode({
          id: opts.id,
          kind: 'group',
          parentId,
          placement,
          container: {
            strategyId: STACK_STRATEGY_ID,
            // The pane you just moved is the one you expect to be looking at.
            config: { ...opts.config, activeId: sourceId },
          },
        }),
      );
      this.showNode(opts.id);
      this.setAutoUnsplit(opts.id, true);
      this.moveNode(ontoId, opts.id, undefined, force);
      this.moveNode(sourceId, opts.id, undefined, force);
      this.unpin(ontoId, force);
      this.unpin(sourceId, force);
      this.#restoreWrappedSlot(parentId, opts.id, originalOrder, at, pinned);
    }, 'stackNodes');
    trace('store', `stack: ${sourceId} onto ${ontoId} in new ${opts.id}@${at}`);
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
  splitInto(
    sourceId: NodeId,
    ontoId: NodeId,
    opts: {
      id: NodeId;
      axis: 'x' | 'y';
      edge: 'start' | 'end';
      config?: Record<string, unknown>;
      /** Refuse a split that leaves either pane below its floor. See `SplitStrict`. */
      strict?: SplitStrict;
    } & MutateOptions,
  ): void {
    const source = this.requireNode(sourceId);
    const onto = this.requireNode(ontoId);
    if (sourceId === ontoId) {
      throw new InvariantViolationError('split-self', `cannot split ${sourceId} onto itself`, {
        id: sourceId,
      });
    }
    if (this.isDescendantOf(ontoId, sourceId)) {
      throw new CycleError(sourceId, ontoId);
    }
    if (!onto.membership) {
      throw new CapabilityMissingError(ontoId, 'membership', 'splitInto');
    }
    if (!source.membership) {
      throw new CapabilityMissingError(sourceId, 'membership', 'splitInto');
    }
    const parentId = onto.membership.parentId;
    const parent = this.requireNode(parentId);

    // Everything the transaction needs, checked before it opens: `transact`
    // does not roll back, so a throw from inside leaves a half-built group.
    if (this.nodesMap.has(opts.id)) throw new DuplicateNodeError(opts.id);
    if (!parent.container) {
      throw new InvariantViolationError(
        'parent-not-container',
        `parent ${parentId} has no container capability`,
        { parentId, childId: ontoId },
      );
    }
    this.assertUnlocked(sourceId, 'move', 'splitInto', opts);
    this.assertUnlocked(ontoId, 'move', 'splitInto', opts);
    this.assertUnlocked(parentId, 'arrange', 'splitInto', opts);
    this.assertUnlocked(parentId, 'accept', 'splitInto', opts);
    this.assertUnlocked(parentId, 'dragOut', 'splitInto', opts);
    this.assertUnlocked(source.membership.parentId, 'dragOut', 'splitInto', opts);
    this.#assertWrapKeepsTarget(sourceId, source.membership.parentId, ontoId, 'splitInto');
    for (const n of [source, onto]) {
      const p = n.membership?.placement ?? {};
      if ('size' in p || 'share' in p) this.assertUnlocked(n.id, 'resize', 'splitInto', opts);
    }
    if (opts.strict) {
      assertSplitIntoFits(this, sourceId, ontoId, opts.axis, opts.config, opts.strict);
    }

    const originalOrder = parent.container.childOrder;
    const at = originalOrder.indexOf(ontoId);
    const placement = { ...onto.membership.placement };
    delete placement.pinned;
    const pinned = this.getPinnedIndex(ontoId);
    const force: MutateOptions = { force: opts.force === true };

    this.transact(() => {
      this.registerNode(
        createNode({
          id: opts.id,
          kind: 'group',
          parentId,
          placement,
          container: {
            strategyId: SPLIT_STRATEGY_ID,
            config: { fill: true, ...opts.config, axis: opts.axis },
          },
        }),
      );
      this.showNode(opts.id);
      this.setAutoUnsplit(opts.id, true);
      const [first, second] = opts.edge === 'start' ? [sourceId, ontoId] : [ontoId, sourceId];
      this.moveNode(first, opts.id, undefined, force);
      this.moveNode(second, opts.id, undefined, force);
      // Both sizes were measured against the old parent's axis and mean nothing
      // against this one; the group carries the outer slot's size. A pin index
      // is likewise an index into the old parent's childOrder.
      const cleared = { size: undefined, share: undefined };
      this.patchPlacement(sourceId, cleared, { force: true });
      this.patchPlacement(ontoId, cleared, { force: true });
      this.unpin(sourceId, force);
      this.unpin(ontoId, force);
      this.#restoreWrappedSlot(parentId, opts.id, originalOrder, at, pinned);
    }, 'splitInto');
    trace(
      'store',
      `splitInto: ${sourceId} onto ${ontoId} ${opts.axis}/${opts.edge} as ${opts.id}@${at}`,
    );
  }

  /** Pulling a pane out of the target subtree must leave its containers
   *  intact while the two panes are being put in the wrapper. */
  #assertWrapKeepsTarget(
    sourceId: NodeId,
    fromId: NodeId,
    ontoId: NodeId,
    operation: string,
  ): void {
    if (!this.isDescendantOf(sourceId, ontoId)) return;
    const from = this.nodesMap.get(fromId);
    const container = from?.container;
    if (!container || !from.membership || this.isLocked(fromId, 'destroy')) return;
    const prunes = container.autoPrune && container.childOrder.length === 1;
    const dissolves =
      container.autoUnsplit &&
      container.childOrder.length === 2 &&
      !this.isLocked(fromId, 'dragOut') &&
      (fromId === ontoId || !this.isLocked(from.membership.parentId, 'arrange'));
    if (prunes || dissolves) {
      throw new InvariantViolationError(
        'wrap-coalesces-source-parent',
        `${operation}: moving ${sourceId} would dissolve ${fromId} inside ${ontoId}`,
        { sourceId, ontoId, fromParentId: fromId },
      );
    }
  }

  /** Insert the wrapper after both panes have left their old slots. This
   *  keeps the target's cell and leaves the remaining pins in place. */
  #restoreWrappedSlot(
    parentId: NodeId,
    wrapperId: NodeId,
    originalOrder: readonly NodeId[],
    at: number,
    inheritedPin: number | null,
  ): void {
    const parent = this.nodesMap.get(parentId)?.container;
    if (!parent || this.nodesMap.get(wrapperId)?.membership?.parentId !== parentId) return;
    const { childOrder, allowsPinning } = parent;
    const pin = allowsPinning ? inheritedPin : null;
    const stillThere = new Set(childOrder);
    const slot = originalOrder.slice(0, at).filter((id) => stillThere.has(id)).length;
    const order = placeRespectingPins(childOrder, wrapperId, pin ?? slot, this.pinnedIndexOf);
    const fromIndex = childOrder.indexOf(wrapperId);
    const toIndex = order.indexOf(wrapperId);
    if (fromIndex !== toIndex) {
      this.replaceContainer(parentId, (c) => ({ ...c, childOrder: order }));
      this.publisher.markDirty(parentId, { bypass: true });
      this.events.emit('node.reordered', { parentId, id: wrapperId, fromIndex, toIndex });
    }
    if (pin !== null) this.changePin(wrapperId, toIndex);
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
    this.publisher.reset();
  }

  // ===== Internal helpers =====

  private requireNode(id: NodeId): Node {
    const node = this.nodesMap.get(id);
    if (!node) throw new NodeNotFoundError(id);
    return node;
  }

  /** Replace the node entry with a fresh object so referential subscribers
   *  re-render. Optionally transforms the node. */
  private replaceNode(id: NodeId, fn?: (n: Node) => Node): void {
    const prev = this.nodesMap.get(id);
    if (!prev) return;
    const next = fn ? fn(prev) : { ...prev };
    this.nodesMap.set(id, next);
    this.publisher.markDirty(id);
  }

  private replaceContainer(id: NodeId, fn: (c: ContainerCap) => ContainerCap): void {
    const prev = this.nodesMap.get(id);
    if (!prev?.container) return;
    const nextContainer = fn(prev.container);
    this.nodesMap.set(id, { ...prev, container: nextContainer });
    this.publisher.markDirty(id);
  }

  private replaceMembership(id: NodeId, fn: (s: MembershipCap) => MembershipCap): void {
    const prev = this.nodesMap.get(id);
    if (!prev?.membership) return;
    const nextMembership = fn(prev.membership);
    this.nodesMap.set(id, { ...prev, membership: nextMembership });
    this.publisher.markDirty(id);
  }
}

function clampIndex(at: number | undefined, length: number): number {
  if (at === undefined) return length;
  if (at < 0) return 0;
  if (at > length) return length;
  return at;
}

/** Per-call overrides accepted by mutating store methods. */
export interface MutateOptions {
  /** Bypass lock guards for this call. */
  force?: boolean;
}

/** Options for moving or reordering nodes. */
export interface MoveOptions extends MutateOptions {
  /** Release a grid cell even when inserting at the existing child-order index. */
  clearCell?: boolean;
}

/** Options for {@link Store.unregisterNode}. */
export interface UnregisterOptions extends MutateOptions {
  /** Move the node's children here, in the same transaction, instead of
   *  destroying them with it. A lock that would refuse the move throws unless
   *  `force` is set, and nothing changes. */
  rehome?: NodeId;
}

/** How a turn is eased. `t` and the return are both 0…1. */
export type Ease = (t: number) => number;

export interface TurnOptions {
  /** Duration in ms. Absent, zero or unusable sets the angle outright. */
  ms?: number;
  /** Defaults to a cubic that starts and ends at rest. */
  ease?: Ease;
}

interface PendingTurn {
  from: number;
  committed: number | undefined;
  to: number;
  ms: number;
  ease: Ease;
  /** Set by the first `tick`, so a turn registered between frames keeps its
   *  whole duration however late the driver gets to it. */
  start: number | undefined;
}

/** Starts and ends at rest, which is what a card turning on a table does. */
const easeInOutCubic: Ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

/** A key from a container's config, when the config is an object. */
function configKey(config: unknown, key: string): unknown {
  return typeof config === 'object' && config !== null
    ? (config as Record<string, unknown>)[key]
    : undefined;
}

function sameLock(a: LockSet, b: LockSet): boolean {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  return [...keys].every((k) => !a[k as LockAxis] === !b[k as LockAxis]);
}

function omitLock(n: Node): Node {
  const { lock: _lock, ...rest } = n;
  return rest;
}

// Re-export commonly used types for convenience.
export type { ContainerCap, FocusCap, MembershipCap };
