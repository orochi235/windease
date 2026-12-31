import { beforePromotion, type DepartureReplacement } from './drop-departure.js';
import { arrangementOf } from './focus/arrangement.js';
import { containerStrategy, reachesLayout } from './focus/strategy-visibility.js';
import { mergeConfigRecord } from './layout/inner-config.js';
import type { LayoutStrategy } from './layout-types.js';
import type { Node, NodeId } from './node.js';
import { arrangeOrder } from './pinning.js';
import { strategyOptions } from './same-config.js';
import type { Store } from './store/index.js';
import { captureStandings, departureSelection } from './store/move/settle.js';
import { type CapturedRow, captureRow } from './store/replace-slot.js';
import { askPolicy } from './store/transaction.js';
import { ProjectedView, type StoreView } from './store/view.js';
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
  const node = read(id);
  const container = node?.container;
  if (!container) return false;
  // Runs for every target under the cursor on each hover sample, so it stops
  // at the first child drawn rather than building the child list.
  for (const cid of container.childOrder) {
    if (departing?.has(cid)) continue;
    const child = read(cid);
    if (
      child &&
      view.stateOf(child.lifecycle) === 'visible' &&
      reachesLayout(view.store, node, child)
    )
      return false;
  }
  return true;
}

/** Guard recursive lookups of the same node while allowing nested lookups. */
const consulting = new WeakMap<Store, Set<NodeId>>();
/** Stores being asked about the tree before a replacement, whose lookups are guarded apart. */
const beforeReplacement = new WeakSet<Store>();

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

/** @internal Whether a zoom of `parentId` onto `id` is drawn: one held collapsed is not. */
export function zoomIsOpenIn(view: StoreView, parentId: NodeId): (id: NodeId) => boolean {
  return (id) => resolveCollapse(view, { id, parentId }) === null;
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
      const leaving = container.childOrder.filter(leaves).flatMap((child) => read(child) ?? []);
      const departed = captureStandings(view, node, leaving);
      const selected = departureSelection(view, node, departed, container.childOrder, departing);
      if (selected) config = mergeConfigRecord(strategyOptions(config), selected.patch);
    }
    let state = container.state;
    if (replacement && replacement.group.membership?.parentId === id) {
      const renamed = projectedRename(
        view,
        read,
        {
          ...node,
          container: {
            ...container,
            config,
            childOrder: container.childOrder.filter((child) => !leaves(child)),
          },
        },
        departing,
        replacement,
      );
      if (renamed.options) config = mergeConfigRecord(strategyOptions(config), renamed.options);
      if ('state' in renamed) state = renamed.state;
    }
    const recentIds = projectedRecentIds(view, node, config, leaves, replacement);
    const projected =
      childOrder === container.childOrder &&
      config === container.config &&
      state === container.state &&
      recentIds === container.recentIds
        ? node
        : {
            ...node,
            container: {
              ...container,
              childOrder,
              config,
              ...(state !== container.state ? { state } : {}),
              ...(recentIds ? { recentIds } : {}),
            },
          };
    cache.set(id, projected);
    return projected;
  };
}

/**
 * What `parent`'s strategy renames once the survivor has the group's slot, asked as the unsplit
 * asks it. `parent` is as the unsplit finds it, its config settled after the departure.
 * The placement patch goes to the projected survivor. `supplied` names a strategy where the
 * parent has none registered.
 */
export function projectedRename(
  view: StoreView,
  read: (id: NodeId) => Node | undefined,
  parent: Node,
  departing: ReadonlySet<NodeId> | undefined,
  replacement: DepartureReplacement,
  supplied?: LayoutStrategy<unknown, string, unknown>,
): ReturnType<CapturedRow['rename']> {
  const { store } = view;
  const { group, survivor } = replacement;
  const lookup = supplied && { supplied: () => supplied };
  // The position a float hook keeps in the state stands unless renaming carries it.
  const placed =
    replacement.parentState === undefined ? undefined : { state: replacement.parentState };
  if (!containerStrategy(store, parent, lookup)?.renameChild) return { ...placed };
  const readBefore = beforePromotion(read, departing, replacement);
  const before = new ProjectedView(view, (id) => (id === parent.id ? parent : readBefore(id)));
  // This tree holds no replacement, so asking about a pane in it cannot come back here. A pane
  // whose collapse is being resolved in the tree after the unsplit still gets its answer in this one.
  // A policy that itself asks for another such projection stays under the guard, and ends there.
  const outer = consulting.get(store);
  const apart = !beforeReplacement.has(store);
  if (apart) {
    beforeReplacement.add(store);
    consulting.delete(store);
  }
  try {
    const renamed = captureRow(before, parent, group.id, survivor.id, lookup)?.rename();
    return renamed?.placement ? renamed : { ...placed, ...renamed };
  } finally {
    if (apart) {
      beforeReplacement.delete(store);
      if (outer) consulting.set(store, outer);
      else consulting.delete(store);
    }
  }
}

/** The tabs a stack goes back to, once the departed have left it, the survivor
 *  has the group's place, and `config` has selected its tab. */
function projectedRecentIds(
  view: StoreView,
  node: Node,
  config: unknown,
  leaves: (child: NodeId) => boolean | undefined,
  replacement: DepartureReplacement | undefined,
): readonly NodeId[] | undefined {
  const recentIds = node.container?.recentIds;
  if (!recentIds?.length) return recentIds;
  let next = recentIds;
  if (next.some(leaves)) next = next.filter((id) => !leaves(id));
  if (replacement && next.includes(replacement.group.id)) {
    const { group, survivor } = replacement;
    next = next.map((id) => (id === group.id ? survivor.id : id));
  }
  if (config !== node.container?.config) {
    const options = arrangementOf(view, node, config)?.options;
    // The tab shown is not one to go back to.
    if (options?.fallback === 'recent' && next.some((id) => id === options.activeId))
      next = next.filter((id) => id !== options.activeId);
  }
  return next;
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
