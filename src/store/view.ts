import type { Machine } from '../fsm.js';
import type { LockAxis, LockSet } from '../lock.js';
import type { Node, NodeId } from '../node.js';
import { coreOf, type StoreCore } from './core.js';
import * as reads from './reads.js';
import type { Store } from './store.js';

/**
 * One tree to read from. A throttled store holds two, `store.truth` and
 * `store.published`, and without a throttle they hold the same records. A
 * computation takes a view rather than the store, so everything it reads
 * describes one moment.
 *
 * @group Store
 */
export interface StoreView {
  /** Which tree this is. */
  readonly view: 'truth' | 'published';
  /** For what no tree holds: policies, hosts, and commands. Read records from the view. */
  readonly store: Store;
  readonly nodes: ReadonlyMap<NodeId, Node>;
  readonly rootIds: readonly NodeId[];
  readonly focusedId: NodeId | null;
  getNode(id: NodeId): Node | undefined;
  /** Every child in `childOrder`, whatever its lifecycle state. */
  getChildren(parentId: NodeId): readonly Node[];
  getParent(id: NodeId): Node | undefined;
  /** The path from the root down to `id`, `id` included. */
  getAncestors(id: NodeId): readonly Node[];
  /** The root `id` sits under, or `id` itself when it is one. */
  getRoot(id: NodeId): Node | undefined;
  getContainerView(id: NodeId): reads.ContainerView | null;
  getContainerState(id: NodeId): unknown;
  getPlacement(id: NodeId): Readonly<Record<string, unknown>>;
  getPinnedIndex(id: NodeId): number | null;
  getMeta(id: NodeId): Readonly<Record<string, unknown>>;
  getActivity(id: NodeId): Readonly<Record<string, unknown>>;
  getLock(id: NodeId): Readonly<LockSet>;
  /** False for every lock while `withLocksSuspended` runs. */
  isLocked(id: NodeId, axis: LockAxis): boolean;
  isContainer(id: NodeId): boolean;
  isMember(id: NodeId): boolean;
  /** Whether the node has the focus capability, not whether it is focused. */
  canFocus(id: NodeId): boolean;
  /**
   * The state a machine is in. The records a trial leaves hold the live
   * machines, whose states were taken back, so read a state through this.
   */
  stateOf<S extends string>(machine: { readonly state: S }): S;
}

/** Exactly what the last mutation wrote, or what a trial would have written. */
export interface TruthView extends StoreView {
  readonly view: 'truth';
}

/** What subscribers last saw, which a throttle can hold behind truth. */
export interface PublishedView extends StoreView {
  readonly view: 'published';
}

/** Every read a view answers, over wherever its records come from. */
abstract class View {
  readonly store: Store;
  protected readonly core: StoreCore;

  constructor(c: StoreCore) {
    this.core = c;
    this.store = c.store;
  }

  protected abstract get lookup(): reads.NodeLookup;

  getNode(id: NodeId): Node | undefined {
    return this.lookup.get(id);
  }

  getChildren(parentId: NodeId): readonly Node[] {
    return reads.getChildren(this.lookup, parentId);
  }

  getParent(id: NodeId): Node | undefined {
    return reads.getParent(this.lookup, id);
  }

  getAncestors(id: NodeId): readonly Node[] {
    return reads.getAncestors(this.lookup, id);
  }

  getRoot(id: NodeId): Node | undefined {
    return reads.getAncestors(this.lookup, id)[0];
  }

  getContainerView(id: NodeId): reads.ContainerView | null {
    return reads.getContainerView(this.lookup, id);
  }

  getContainerState(id: NodeId): unknown {
    return this.lookup.get(id)?.container?.state;
  }

  getPlacement(id: NodeId): Readonly<Record<string, unknown>> {
    return this.lookup.get(id)?.membership?.placement ?? {};
  }

  getPinnedIndex(id: NodeId): number | null {
    return reads.getPinnedIndex(this.lookup, id);
  }

  getMeta(id: NodeId): Readonly<Record<string, unknown>> {
    return this.lookup.get(id)?.meta ?? {};
  }

  getActivity(id: NodeId): Readonly<Record<string, unknown>> {
    return this.lookup.get(id)?.activity ?? {};
  }

  getLock(id: NodeId): Readonly<LockSet> {
    return this.lookup.get(id)?.lock ?? {};
  }

  isLocked(id: NodeId, axis: LockAxis): boolean {
    return this.core.locksSuspended === 0 && this.lookup.get(id)?.lock?.[axis] === true;
  }

  isContainer(id: NodeId): boolean {
    return !!this.lookup.get(id)?.container;
  }

  isMember(id: NodeId): boolean {
    return !!this.lookup.get(id)?.membership;
  }

  canFocus(id: NodeId): boolean {
    return !!this.lookup.get(id)?.focus;
  }

  stateOf<S extends string>(machine: { readonly state: S }): S {
    return machine.state;
  }
}

/** @internal `store.truth`. */
export class LiveTruth extends View implements TruthView {
  readonly view = 'truth';

  protected get lookup(): reads.NodeLookup {
    return this.core.nodes;
  }

  get nodes(): ReadonlyMap<NodeId, Node> {
    return this.core.nodes;
  }

  get rootIds(): readonly NodeId[] {
    return this.core.rootIds;
  }

  get focusedId(): NodeId | null {
    return this.core.focusedId;
  }
}

/** @internal `store.published`. */
export class LastPublished extends View implements PublishedView {
  readonly view = 'published';

  protected get lookup(): reads.NodeLookup {
    return this.core.publisher.nodes;
  }

  get nodes(): ReadonlyMap<NodeId, Node> {
    return this.core.publisher.nodes;
  }

  get rootIds(): readonly NodeId[] {
    return this.core.publisher.rootIds;
  }

  get focusedId(): NodeId | null {
    return this.core.publisher.focusedId;
  }
}

/**
 * @internal `base` with some records replaced: `read` answers for every node, or undefined for one
 * that is gone. For asking what a tree would answer partway through an operation.
 */
export class ProjectedView extends View implements StoreView {
  readonly view: StoreView['view'];
  readonly #base: StoreView;
  protected readonly lookup: reads.NodeLookup;

  constructor(base: StoreView, read: (id: NodeId) => Node | undefined) {
    super(coreOf(base.store));
    this.#base = base;
    this.view = base.view;
    this.lookup = { get: read };
  }

  get nodes(): ReadonlyMap<NodeId, Node> {
    return new Map(
      [...this.#base.nodes.keys()].flatMap((id) => {
        const node = this.lookup.get(id);
        return node ? [[id, node] as const] : [];
      }),
    );
  }

  get rootIds(): readonly NodeId[] {
    return this.#base.rootIds.filter((id) => this.lookup.get(id));
  }

  get focusedId(): NodeId | null {
    return this.#base.focusedId;
  }

  override stateOf<S extends string>(machine: { readonly state: S }): S {
    return this.#base.stateOf(machine);
  }
}

/** What a trial wrote, copied before it was taken back. */
export interface TrialRecords {
  readonly written: ReadonlyMap<NodeId, Node | undefined>;
  /** The written ids that come last in the store's map, in order. */
  readonly fresh: readonly NodeId[];
  readonly machines: ReadonlyMap<object, Machine<string, string>>;
  readonly rootIds: readonly NodeId[];
  readonly focusedId: NodeId | null;
}

/**
 * @internal Truth as a trial left it. Records the trial did not write are read
 * from the store, so the answers hold while the store's version is the one the
 * trial ran at.
 */
export class TrialTruth extends View implements TruthView {
  readonly view = 'truth';
  readonly rootIds: readonly NodeId[];
  readonly focusedId: NodeId | null;
  protected readonly lookup: reads.NodeLookup;
  readonly #records: TrialRecords;
  #nodes: ReadonlyMap<NodeId, Node> | undefined;
  readonly #projected = new Map<NodeId, Node>();

  constructor(c: StoreCore, records: TrialRecords) {
    super(c);
    const { written } = records;
    this.#records = records;
    this.rootIds = records.rootIds;
    this.focusedId = records.focusedId;
    this.lookup = {
      get: (id) => {
        const node = written.has(id) ? written.get(id) : c.nodes.get(id);
        return node && this.#project(node);
      },
    };
  }

  #project(node: Node): Node {
    const { machines } = this.#records;
    if (machines.size === 0) return node;
    const cached = this.#projected.get(node.id);
    if (cached) return cached;
    const snapshot = <T extends object>(machine: T): T =>
      (machines.get(machine) as T | undefined) ?? machine;
    const lifecycle = snapshot(node.lifecycle);
    const focus = node.focus && snapshot(node.focus);
    const transit = node.membership && snapshot(node.membership.transit);
    const projected =
      lifecycle === node.lifecycle && focus === node.focus && transit === node.membership?.transit
        ? node
        : {
            ...node,
            lifecycle,
            ...(focus ? { focus } : {}),
            ...(node.membership && transit ? { membership: { ...node.membership, transit } } : {}),
          };
    this.#projected.set(node.id, projected);
    return projected;
  }

  /** Every record, in the order the commit would leave the store's map. Built on first read. */
  get nodes(): ReadonlyMap<NodeId, Node> {
    if (this.#nodes) return this.#nodes;
    const { written, fresh } = this.#records;
    const last = new Set(fresh);
    const nodes = new Map<NodeId, Node>();
    for (const [id, node] of this.core.nodes) {
      if (last.has(id)) continue;
      const now = written.has(id) ? written.get(id) : node;
      if (now) nodes.set(id, this.#project(now));
    }
    for (const id of fresh) nodes.set(id, this.#project(written.get(id)!));
    this.#nodes = nodes;
    return nodes;
  }

  override stateOf<S extends string>(machine: { readonly state: S }): S {
    return (this.#records.machines.get(machine)?.state as S | undefined) ?? machine.state;
  }
}
