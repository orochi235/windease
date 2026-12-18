import type { DepartureReplacement } from './drop-departure.js';
import { arrangementOf } from './focus/arrangement.js';
import { mergeConfigRecord } from './layout/inner-config.js';
import type { Node, NodeId } from './node.js';
import { arrangeOrder } from './pinning.js';
import { strategyOptions } from './same-config.js';
import { effectiveStackActive } from './store/fallback.js';
import type { Store } from './store/index.js';
import { departureSelection } from './store/move/settle.js';
import { askPolicy } from './store/transaction.js';
import type { StoreView } from './store/view.js';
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
  /** Read a node from the same record view used to decide whether the container is empty. */
  getNode(id: NodeId): Node | undefined;
  drag?: CollapseDrag;
}

/** What {@link resolveCollapse} is asked about a container. */
export type CollapseQuery = Omit<CollapseInput, 'store' | 'getNode'>;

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
  view: StoreView,
  id: NodeId,
  departing?: ReadonlySet<NodeId>,
): boolean {
  return emptyContainer(view, (nodeId) => view.getNode(nodeId), id, departing);
}

function emptyContainer(
  view: StoreView,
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
    const child = read(cid);
    if (child && view.stateOf(child.lifecycle) === 'visible') return false;
  }
  return true;
}

/** Guard recursive lookups of the same node while allowing nested lookups. */
const consulting = new WeakMap<Store, Set<NodeId>>();

/**
 * The extent `input.id` collapses to in `view`, or `null` when it keeps the
 * extent it has. Consults the store's `collapsePolicy`, and only about a
 * parented container that is empty; with no policy every container stays as it
 * is.
 *
 * A policy that throws, or answers with an extent that is not a finite
 * non-negative number, is traced and read as `undefined`.
 */
export function resolveCollapse(
  view: StoreView,
  input: CollapseQuery,
  departing?: ReadonlySet<NodeId>,
  replacement?: DepartureReplacement,
): CollapseAnswer | null {
  return resolveCollapseFor(
    view,
    input,
    projectCollapseNodes(
      view,
      (id) => view.getNode(id),
      departing,
      replacement,
      undefined,
      input.parentId === undefined ? undefined : input.id,
    ),
  );
}

/** @internal Consult the collapse policy against a caller's records laid over `view`. */
export function collapseProjection(
  view: StoreView,
  read: (id: NodeId) => Node | undefined,
  departing?: ReadonlySet<NodeId>,
  replacement?: DepartureReplacement,
  arrival?: { parent: Node; child?: Node },
): (input: CollapseQuery) => CollapseAnswer | null {
  const projected = projectCollapseNodes(view, read, departing, replacement, arrival);
  return (input) => resolveCollapseFor(view, input, projected);
}

function projectCollapseNodes(
  view: StoreView,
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
      childOrder = childOrder.map((child) =>
        child === replacement?.group.id ? replacement.survivor.id : child,
      );
      if (removed) {
        childOrder = arrangeOrder(
          childOrder,
          { remove: new Set(childOrder.filter(leaves)) },
          (child) => {
            const record = child === lifted?.id ? lifted : read(child);
            return record?.membership?.placement.pinned === true;
          },
        );
      }
    }
    let config = container.config;
    if (removed && departing) {
      for (const child of container.childOrder.filter(leaves)) {
        const leaving = read(child);
        const candidate =
          config === container.config ? node : { ...node, container: { ...container, config } };
        const selected = departureSelection(
          view,
          candidate,
          child,
          container.childOrder,
          departing,
          leaving !== undefined && view.stateOf(leaving.lifecycle) === 'visible',
        );
        if (selected) config = mergeConfigRecord(strategyOptions(config), selected.patch);
      }
    }
    if (replacement && replacement.group.membership?.parentId === id) {
      const candidate =
        config === container.config ? node : { ...node, container: { ...container, config } };
      const selection = arrangementOf(view, candidate);
      if (selection) {
        const { group, survivor } = replacement;
        const candidates = view
          .getChildren(id)
          .filter((child) => view.stateOf(child.lifecycle) === 'visible');
        const members = selection.members(candidates);
        const active =
          selection.options.activeId ??
          effectiveStackActive(selection.options, container.childOrder, (child) =>
            members.has(child),
          );
        const patch = {
          ...(selection.arranges === 'stack' && active === group.id
            ? { activeId: survivor.id }
            : {}),
          ...(selection.options.zoom === group.id &&
          resolveCollapse(view, { id: group.id, parentId: id }) === null
            ? { zoom: survivor.id }
            : {}),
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
  view: StoreView,
  input: CollapseQuery,
  read: (id: NodeId) => Node | undefined,
): CollapseAnswer | null {
  const { store } = view;
  const { id } = input;
  const policy = store.collapsePolicy;
  if (!policy) return null;
  const node = read(id);
  const parentId = input.parentId ?? node?.membership?.parentId;
  if (parentId === undefined || !emptyContainer(view, read, id)) return null;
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
      () => policy({ ...input, store, parentId, ...(parent ? { parent } : {}), getNode }),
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
