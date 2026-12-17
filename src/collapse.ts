import type { DepartureReplacement } from './drop-departure.js';
import { wrappedSelectionConfig } from './focus/strategy-visibility.js';
import { mergeConfigRecord } from './layout/inner-config.js';
import type { Node, NodeId } from './node.js';
import { preservePinsAfterRemoval } from './pinning.js';
import type { Store } from './store/index.js';
import { askPolicy } from './store/transaction.js';
import { trace } from './trace.js';

/** The main-axis extent an empty container is laid out at, in pixels. */
export interface CollapseAnswer {
  extent: number;
}

/**
 * A drag in flight, described by whoever knows about it. The store holds no
 * drag state, so a caller that runs layout during a drag passes this in.
 */
export interface CollapseDrag {
  /** The nodes being dragged. */
  ids: readonly NodeId[];
  /** Whether `targetId` would take them if they were dropped on it. */
  accepts(targetId: NodeId): boolean;
}

/** Input to a {@link CollapsePolicy}. */
export interface CollapseInput {
  store: Store;
  /** The empty container being asked about. */
  id: NodeId;
  /** The parent whose layout is being evaluated, including a prospective parent. */
  parentId?: NodeId;
  /** Strategy and config of the parent this layout is evaluating. */
  parent?: Pick<NonNullable<Node['container']>, 'strategyId' | 'config'>;
  /** The existing pane this child would share a new split group with. */
  splitWith?: NodeId;
  /** Read a node from the same record view used to decide whether the container is empty. */
  getNode(id: NodeId): Node | undefined;
  drag?: CollapseDrag;
}

type CollapseQuery = Omit<CollapseInput, 'getNode'>;

/**
 * Decides what an empty container does with the room it held. Return
 * `{ extent }` to lay it out at that many main-axis pixels, `null` to leave it
 * as it is, or `undefined` to let the built-in decide, which leaves it too.
 *
 * Asked on every layout of the parent, about each child that is a container
 * with nothing to show, so keep it pure and cheap. Nothing is stored: the
 * container's own `placement.size` stays where it was and takes over again as
 * soon as a child arrives. Read records through `input.getNode(id)` to use
 * the same published or live view as the caller's layout.
 */
export type CollapsePolicy = (input: CollapseInput) => CollapseAnswer | null | undefined;

/** Whether `id` is a container none of whose children would reach layout. */
export function isEmptyContainer(
  store: Store,
  id: NodeId,
  departing?: ReadonlySet<NodeId>,
): boolean {
  return emptyContainer((nodeId) => store.getNode(nodeId), id, departing);
}

function emptyContainer(
  read: (id: NodeId) => Node | undefined,
  id: NodeId,
  departing?: ReadonlySet<NodeId>,
): boolean {
  const container = read(id)?.container;
  if (!container) return false;
  // Runs for every target under the cursor on each hover sample, so it stops
  // at the first shown child rather than building the child list.
  for (const cid of container.childOrder) {
    if (departing?.has(cid)) continue;
    if (read(cid)?.lifecycle.state === 'visible') return false;
  }
  return true;
}

/** Guard recursive lookups of the same node while allowing nested lookups. */
const consulting = new WeakMap<Store, Set<NodeId>>();

/**
 * The extent `id` collapses to, or `null` when it keeps the extent it has.
 * Consults the store's `collapsePolicy`, and only about a parented container
 * that is empty; with no policy every container stays as it is.
 *
 * A policy that throws, or answers with an extent that is not a finite
 * non-negative number, is traced and read as `undefined`.
 */
export function resolveCollapse(
  input: CollapseQuery,
  departing?: ReadonlySet<NodeId>,
  replacement?: DepartureReplacement,
): CollapseAnswer | null {
  return resolveCollapseFor(
    input,
    projectCollapseNodes(
      input.store,
      (id) => input.store.getNode(id),
      departing,
      replacement,
      undefined,
      input.parentId === undefined ? undefined : input.id,
    ),
  );
}

/** @internal Match truth-based structural projections under publication throttling. */
export function resolveLiveCollapse(
  input: CollapseQuery,
  departing?: ReadonlySet<NodeId>,
  replacement?: DepartureReplacement,
): CollapseAnswer | null {
  return resolveCollapseFor(
    input,
    projectCollapseNodes(
      input.store,
      (id) => input.store.getNodeTruth(id),
      departing,
      replacement,
      undefined,
      input.parentId === undefined ? undefined : input.id,
    ),
  );
}

/** @internal Reuse projected records while laying out one prospective arrangement. */
export function liveCollapseProjection(
  store: Store,
  departing: ReadonlySet<NodeId>,
  replacement?: DepartureReplacement,
  arrival?: { parent: Node; child?: Node },
): (input: CollapseQuery) => CollapseAnswer | null {
  return collapseProjection(
    store,
    (id) => {
      if (id === arrival?.parent.id) return arrival.parent;
      if (id === arrival?.child?.id) return arrival.child;
      return store.getNodeTruth(id);
    },
    departing,
    replacement,
    arrival,
  );
}

/** @internal Consult the collapse policy against a caller's projected records. */
export function collapseProjection(
  store: Store,
  read: (id: NodeId) => Node | undefined,
  departing?: ReadonlySet<NodeId>,
  replacement?: DepartureReplacement,
  arrival?: { parent: Node; child?: Node },
): (input: CollapseQuery) => CollapseAnswer | null {
  const projected = projectCollapseNodes(store, read, departing, replacement, arrival);
  return (input) => resolveCollapseFor(input, projected);
}

function projectCollapseNodes(
  store: Store,
  read: (id: NodeId) => Node | undefined,
  departing?: ReadonlySet<NodeId>,
  replacement?: DepartureReplacement,
  arrival?: { parent: Node; child?: Node },
  preserve?: NodeId,
): (id: NodeId) => Node | undefined {
  if (!departing?.size && !replacement) return read;
  const cache = new Map<NodeId, Node | undefined>();
  return (id) => {
    if (cache.has(id)) return cache.get(id);
    const lifted = replacement?.survivor;
    if (
      !(
        id === lifted?.id ||
        id === preserve ||
        id === arrival?.child?.id ||
        (!departing?.has(id) && id !== replacement?.group.id)
      )
    ) {
      cache.set(id, undefined);
      return undefined;
    }
    const node =
      id === lifted?.id
        ? id === arrival?.parent.id && arrival.parent.container
          ? { ...lifted, container: arrival.parent.container }
          : lifted
        : read(id);
    const container = node?.container;
    if (!node || !container) {
      cache.set(id, node);
      return node;
    }
    const keep = id === arrival?.parent.id ? arrival.child?.id : undefined;
    const leaves = (child: NodeId) => child !== keep && departing?.has(child);
    const removed = container.childOrder.some(leaves);
    let childOrder = container.childOrder;
    if (removed || childOrder.some((child) => child === replacement?.group.id)) {
      childOrder = childOrder.flatMap((child) => {
        if (child === replacement?.group.id) return [replacement.survivor.id];
        return leaves(child) ? [] : [child];
      });
      if (removed && container.allowsPinning) {
        childOrder = preservePinsAfterRemoval(childOrder, (child) => {
          const record = child === lifted?.id ? lifted : read(child);
          const pinned = record?.membership?.placement.pinned;
          return typeof pinned === 'number' ? pinned : null;
        });
      }
    }
    let config = container.config;
    if (replacement && replacement.group.membership?.parentId === id) {
      const selection = wrappedSelectionConfig(store, node);
      if (selection) {
        const { group, survivor } = replacement;
        const patch = {
          ...(selection.stack && selection.options.activeId === group.id
            ? { activeId: survivor.id }
            : {}),
          ...(selection.options.zoom === group.id ? { zoom: survivor.id } : {}),
        };
        if (Object.keys(patch).length)
          config = mergeConfigRecord(selection.outer, selection.patch(patch));
      }
    }
    const projected =
      childOrder === container.childOrder && config === container.config
        ? node
        : { ...node, container: { ...container, childOrder, config } };
    cache.set(id, projected);
    return projected;
  };
}

function resolveCollapseFor(
  input: CollapseQuery,
  read: (id: NodeId) => Node | undefined,
): CollapseAnswer | null {
  const { store, id } = input;
  const policy = store.collapsePolicy;
  if (!policy) return null;
  const node = read(id);
  const parentId = input.parentId ?? node?.membership?.parentId;
  if (parentId === undefined || !emptyContainer(read, id)) return null;
  const membership = node?.membership;
  const projected =
    node && membership && membership.parentId !== parentId
      ? { ...node, membership: { ...membership, parentId } }
      : undefined;
  const getNode = projected ? (key: NodeId) => (key === id ? projected : read(key)) : read;

  let active = consulting.get(store);
  if (active?.has(id)) return null;
  if (!active) {
    active = new Set();
    consulting.set(store, active);
  }
  active.add(id);
  let chosen: CollapseAnswer | null | undefined;
  try {
    const config = read(parentId)?.container;
    const parent =
      input.parent ?? (config && { strategyId: config.strategyId, config: config.config });
    chosen = askPolicy(
      store,
      () => policy({ ...input, parentId, ...(parent ? { parent } : {}), getNode }),
      () => undefined,
    );
  } catch (err) {
    trace('layout', `collapse policy threw for ${id}, leaving it open`, err);
    chosen = undefined;
  } finally {
    active.delete(id);
  }
  if (chosen === undefined || chosen === null) return null;
  const extent = chosen.extent;
  if (typeof extent !== 'number' || !Number.isFinite(extent) || extent < 0) {
    trace('layout', `collapse policy returned unusable extent ${String(extent)} for ${id}`);
    return null;
  }
  return { extent };
}

/** The collapse policy that never collapses: an empty container keeps its extent. */
export const stay: CollapsePolicy = () => null;

/**
 * A collapse policy that takes every empty container to `to` pixels, zero by
 * default. With `dragTo`, a container opens to that extent while a drag it
 * would accept is in flight, which is how a pane gets back into one that
 * collapsed to nothing.
 */
export function collapse({
  to = 0,
  dragTo,
}: {
  to?: number;
  dragTo?: number;
} = {}): CollapsePolicy {
  return ({ id, drag }) =>
    dragTo !== undefined && drag?.accepts(id) ? { extent: dragTo } : { extent: to };
}
