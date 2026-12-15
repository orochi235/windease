import type { DepartureReplacement } from './drop-departure.js';
import type { Node, NodeId } from './node.js';
import type { Store } from './store/index.js';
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
  return resolveCollapseFor(input, (id) => input.store.getNode(id), departing, replacement);
}

/** @internal Match truth-based structural projections under publication throttling. */
export function resolveLiveCollapse(
  input: CollapseQuery,
  departing?: ReadonlySet<NodeId>,
  replacement?: DepartureReplacement,
): CollapseAnswer | null {
  return resolveCollapseFor(input, (id) => input.store.getNodeTruth(id), departing, replacement);
}

function resolveCollapseFor(
  input: CollapseQuery,
  read: (id: NodeId) => Node | undefined,
  departing?: ReadonlySet<NodeId>,
  replacement?: DepartureReplacement,
): CollapseAnswer | null {
  const { store, id } = input;
  const projected = replacement
    ? (id: NodeId) => {
        if (id === replacement.survivor.id) return replacement.survivor;
        const node = read(id);
        const order = node?.container?.childOrder;
        if (!node?.container || !order?.includes(replacement.group.id)) return node;
        return {
          ...node,
          container: {
            ...node.container,
            childOrder: order.map((child) =>
              child === replacement.group.id ? replacement.survivor.id : child,
            ),
          },
        };
      }
    : read;
  const policy = store.collapsePolicy;
  const parentId = input.parentId ?? projected(id)?.membership?.parentId;
  if (!policy || parentId === undefined || !emptyContainer(projected, id, departing)) {
    return null;
  }

  let active = consulting.get(store);
  if (active?.has(id)) return null;
  if (!active) {
    active = new Set();
    consulting.set(store, active);
  }
  active.add(id);
  let chosen: CollapseAnswer | null | undefined;
  try {
    const getNode = departing?.size
      ? (id: NodeId) => {
          const node = projected(id);
          if (!node?.container?.childOrder.some((child) => departing.has(child))) return node;
          const { container } = node;
          return {
            ...node,
            container: {
              ...container,
              childOrder: container.childOrder.filter((child) => !departing.has(child)),
            },
          };
        }
      : projected;
    chosen = policy({ ...input, parentId, getNode });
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
