import { beforePromotion, type DepartureReplacement } from './drop-departure.js';
import { arrangementOf } from './focus/arrangement.js';
import {
  containerStrategy,
  focusLayoutInputs,
  reachesLayout,
} from './focus/strategy-visibility.js';
import { mergeConfigRecord } from './layout/inner-config.js';
import { layoutRow } from './layout-node-adapter.js';
import type { DepartureLayout, LayoutStrategy } from './layout-types.js';
import type { Node, NodeId } from './node.js';
import { arrangeOrder } from './pinning.js';
import { strategyOptions } from './same-config.js';
import { effectiveStackActive, recentAfter } from './store/fallback.js';
import type { Store } from './store/index.js';
import { captureStandings, departureSelection } from './store/move/settle.js';
import { departStrategies } from './store/participants.js';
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

type CollapseAdmission = typeof reachesLayout;

function emptyContainer(
  view: StoreView,
  read: (id: NodeId) => Node | undefined,
  id: NodeId,
  departing?: ReadonlySet<NodeId>,
  admits: CollapseAdmission = reachesLayout,
): boolean {
  const node = read(id);
  const container = node?.container;
  if (!container) return false;
  // Runs for every target under the cursor on each hover sample, so it stops
  // at the first child drawn rather than building the child list.
  for (const cid of container.childOrder) {
    if (departing?.has(cid)) continue;
    const child = read(cid);
    if (child && view.stateOf(child.lifecycle) === 'visible' && admits(view.store, node, child))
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

/** @internal Collapse from an explicit headless rendering, whose visible children are admitted. */
export function resolveHeadlessCollapse(
  view: StoreView,
  input: CollapseQuery,
): CollapseAnswer | null {
  return resolveCollapseFor(
    view,
    input,
    (id) => view.getNode(id),
    () => true,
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
    const beforeOrder = removed
      ? container.childOrder.filter((child) => !leaves(child))
      : container.childOrder;
    const departed =
      removed && departing
        ? projectContainerDeparture(view, read, node, beforeOrder, departing, leaves)
        : container;
    let { config, state, recentIds } = departed;
    if (replacement && replacement.group.membership?.parentId === id) {
      const renamed = projectedRename(
        view,
        read,
        { ...node, container: departed },
        departing,
        replacement,
      );
      const beforeConfig = config;
      if (renamed.options) config = mergeConfigRecord(strategyOptions(config), renamed.options);
      if ('state' in renamed) state = renamed.state;
      state = replacement.floatRestored
        ? replacement.parentState
        : projectedDepartureState(
            view,
            { ...node, container: departed },
            state,
            replacement.group.id,
          );
      if (recentIds?.includes(replacement.group.id)) {
        recentIds = recentIds.map((child) =>
          child === replacement.group.id ? replacement.survivor.id : child,
        );
      }
      if (config !== beforeConfig && recentIds?.length) {
        const next = { ...node, container: { ...departed, config, state, childOrder } };
        const after = new ProjectedView(view, (key) =>
          key === id ? next : key === replacement.survivor.id ? replacement.survivor : read(key),
        );
        const from = projectedShownTab(view, { ...node, container: departed });
        const to = projectedShownTab(after, next);
        const former = from === replacement.group.id ? replacement.survivor.id : from;
        if (former !== to) recentIds = recentAfter(recentIds, former, to);
      }
    }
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
 * `supplied` is the strategy a caller laid it out with, for a parent nothing else names one for.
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
  const readBefore = beforePromotion(view, read, departing, replacement);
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
    return { ...placed, ...captureRow(before, parent, group.id, survivor.id, lookup)?.rename() };
  } finally {
    if (apart) {
      beforeReplacement.delete(store);
      if (outer) consulting.set(store, outer);
      else consulting.delete(store);
    }
  }
}

function projectedShownTab(view: StoreView, node: Node): NodeId | undefined {
  const stack = arrangementOf(view, node);
  if (stack?.arranges !== 'stack' || stack.options.fallback !== 'recent') return undefined;
  const order = node.container?.childOrder ?? [];
  const visible = stack.members(
    order.flatMap((id) => {
      const child = view.getNode(id);
      return child && view.stateOf(child.lifecycle) === 'visible' ? [child] : [];
    }),
  );
  return effectiveStackActive(
    stack.options,
    order,
    (id) => visible.has(id),
    zoomIsOpenIn(view, node.id),
  );
}

/** The strategy state a settled departure leaves, shared with the focus projection. */
export function projectedDepartureState(
  view: StoreView,
  parent: Node,
  state: unknown,
  id: NodeId,
  departureLayout?: () => DepartureLayout | undefined,
): unknown {
  if (state === undefined) return state;
  const strategies = departStrategies(view.store, parent.id);
  if (strategies.length === 0) return state;
  const context = departureLayout
    ? departureLayout()
    : (() => {
        const inputs = focusLayoutInputs(view.store, parent);
        const { viewport, pointer } = inputs;
        if (!viewport) return undefined;
        const row = layoutRow(view, parent.id, inputs, {
          children: (parent.container?.childOrder ?? []).flatMap(
            (child) => view.getNode(child) ?? [],
          ),
        });
        return {
          items: row.items,
          container: viewport,
          options: strategyOptions(parent.container?.config),
          ...(pointer ? { pointer } : {}),
          ...(row.hidden.length ? { hidden: row.hidden } : {}),
        };
      })();
  for (const strategy of strategies) {
    try {
      return strategy.depart?.(id, state, context);
    } catch (error) {
      trace('workspace', `${strategy.name}.depart threw during departure projection: ${error}`);
    }
  }
  return state;
}

/** The container as a departure leaves it, before any surviving child takes its slot. */
export function projectContainerDeparture(
  view: StoreView,
  read: (id: NodeId) => Node | undefined,
  node: Node & { container?: NonNullable<Node['container']> },
  childOrder: NonNullable<Node['container']>['childOrder'],
  departing: ReadonlySet<NodeId>,
  leaves: (id: NodeId) => boolean | undefined,
): NonNullable<Node['container']> {
  const container = node.container!;
  const before = new ProjectedView(view, (id) => (id === node.id ? node : read(id)));
  const leaving = container.childOrder.filter(leaves).flatMap((id) => read(id) ?? []);
  const departed = captureStandings(before, node, leaving);
  const selected = departureSelection(before, node, departed, container.childOrder, departing);
  const config = selected
    ? mergeConfigRecord(strategyOptions(container.config), selected.patch)
    : container.config;
  let { state, recentIds } = container;
  for (const child of leaving) state = projectedDepartureState(before, node, state, child.id);
  if (recentIds?.some(leaves)) recentIds = recentIds.filter((id) => !leaves(id));
  if (selected && recentIds && selected.mode === 'recent') {
    recentIds = recentAfter(
      recentIds,
      childOrder.includes(selected.from) ? selected.from : undefined,
      selected.activeId,
    );
  }
  return { ...container, childOrder, config, state, ...(recentIds ? { recentIds } : {}) };
}

function resolveCollapseFor(
  view: StoreView,
  input: CollapseQuery,
  read: (id: NodeId) => Node | undefined,
  admits?: CollapseAdmission,
): CollapseAnswer | null {
  const { store } = view;
  const { id } = input;
  const policy = store.collapsePolicy;
  if (!policy) return null;
  const node = read(id);
  const parentId = input.parentId ?? node?.membership?.parentId;
  if (parentId === undefined || !emptyContainer(view, read, id, undefined, admits)) return null;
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
