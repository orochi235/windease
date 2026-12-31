import { isEmptyContainer } from '../../collapse.js';
import { raiseModeFor } from '../../focus/arrangement.js';
import type { Node, NodeId, Size, StrategyRegistry } from '../../index.js';
import { limitHints } from '../../layout-node-adapter.js';
import type { StoreView } from '../../store/view.js';

/** Every tree input a container's layout takes from one child. */
interface DrawnChild {
  readonly kind: Node['kind'];
  readonly state: string;
  readonly placement: unknown;
  readonly hints: Node['hints'];
  readonly lock: unknown;
  readonly meta: unknown;
  /** What a collapse policy is consulted on. */
  readonly empty: boolean;
}

/** The arrangement a container was drawn from, so its rects can be told from stale ones. */
export interface DrawnFrame {
  readonly parentId: NodeId;
  readonly strategyId: string;
  readonly config: unknown;
  readonly state: unknown;
  readonly render: unknown;
  readonly order: readonly NodeId[];
  readonly unplaced: ReadonlySet<NodeId>;
  readonly strategies: StrategyRegistry | undefined;
  readonly children: ReadonlyMap<NodeId, DrawnChild>;
}

function drawnChild(
  view: StoreView,
  id: NodeId,
  strategies: StrategyRegistry | undefined,
): DrawnChild | undefined {
  const node = view.getNode(id);
  return (
    node && {
      kind: node.kind,
      state: view.stateOf(node.lifecycle),
      placement: node.membership?.placement,
      hints: node.container
        ? limitHints(view, node, undefined, undefined, {
            registry: strategies,
            readNatural: undefined,
          })
        : node.hints,
      lock: node.lock,
      meta: node.meta,
      empty: isEmptyContainer(view, id),
    }
  );
}

function sameSize(a: Size | undefined, b: Size | undefined): boolean {
  return a === b || (a?.w === b?.w && a?.h === b?.h);
}

/** The hints `nodeToLayoutItem` projects; the others never reach a layout. */
function sameHints(a: Node['hints'], b: Node['hints']): boolean {
  return (
    a === b ||
    (sameSize(a?.minSize, b?.minSize) &&
      sameSize(a?.maxSize, b?.maxSize) &&
      sameSize(a?.preferredSize, b?.preferredSize) &&
      a?.aspect === b?.aspect &&
      a?.turn === b?.turn &&
      a?.sizing === b?.sizing)
  );
}

function sameChild(was: DrawnChild | undefined, now: DrawnChild | undefined): boolean {
  if (was === now) return true;
  return (
    was !== undefined &&
    now !== undefined &&
    was.kind === now.kind &&
    was.state === now.state &&
    was.placement === now.placement &&
    was.lock === now.lock &&
    was.meta === now.meta &&
    was.empty === now.empty &&
    sameHints(was.hints, now.hints)
  );
}

export function drawnFrame(
  view: StoreView,
  parentId: NodeId,
  unplaced: readonly NodeId[] = [],
  strategies?: StrategyRegistry,
): DrawnFrame | undefined {
  const parent = view.getNode(parentId);
  if (!parent?.container) return undefined;
  const { strategyId, config, state, childOrder } = parent.container;
  const children = new Map<NodeId, DrawnChild>();
  for (const id of childOrder) {
    const child = drawnChild(view, id, strategies);
    if (child) children.set(id, child);
  }
  return {
    parentId,
    strategyId,
    config,
    state,
    render: parent.hints?.render,
    order: childOrder,
    unplaced: new Set(unplaced),
    children,
    strategies,
  };
}

const orderChanges = new WeakMap<
  readonly NodeId[],
  WeakMap<readonly NodeId[], ReadonlySet<NodeId>>
>();

/** Find inversions among surviving siblings once for each pair of orders. */
function sameRelativeOrder(before: readonly NodeId[], after: readonly NodeId[], id: NodeId) {
  if (before === after) return true;
  let comparisons = orderChanges.get(before);
  if (!comparisons) {
    comparisons = new WeakMap();
    orderChanges.set(before, comparisons);
  }
  let changed = comparisons.get(after);
  if (!changed) {
    const moved = new Set<NodeId>();
    const positions = new Map(before.map((child, index) => [child, index]));
    let highest = -1;
    for (const child of after) {
      const position = positions.get(child);
      if (position === undefined) continue;
      if (position < highest) moved.add(child);
      else highest = position;
    }
    let lowest = before.length;
    for (let i = after.length - 1; i >= 0; i--) {
      const child = after[i]!;
      const position = positions.get(child);
      if (position === undefined) continue;
      if (position > lowest) moved.add(child);
      else lowest = position;
    }
    changed = moved;
    comparisons.set(after, changed);
  }
  return !changed.has(id);
}

/**
 * Whether what `frame` drew of this child still answers for `view`. A sibling
 * coming, going, or changing leaves the boxes of drawn panes usable, but can
 * make room for one the frame left out, or one `excluded` from its rects.
 * A surviving sibling crossing a pane can change its slot in layout order.
 */
export function describesChild(
  frame: DrawnFrame,
  view: StoreView,
  id: NodeId,
  excluded = false,
): boolean {
  const parentId = view.getNode(id)?.membership?.parentId;
  if (parentId !== frame.parentId) return false;
  const parent = view.getNode(parentId);
  if (!parent?.container || !frame.children.has(id)) return false;
  const { strategyId, config, state, childOrder } = parent.container;
  const same = (child: NodeId) =>
    sameChild(frame.children.get(child), drawnChild(view, child, frame.strategies));
  return (
    strategyId === frame.strategyId &&
    config === frame.config &&
    state === frame.state &&
    parent.hints?.render === frame.render &&
    (excluded || frame.unplaced.has(id)
      ? childOrder === frame.order && childOrder.every(same)
      : same(id) &&
        (sameRelativeOrder(frame.order, childOrder, id) ||
          raiseModeFor(view, parent, frame.strategies, view.getNode(id)) !== undefined))
  );
}

/** Compare the arrangement inputs that govern a measurement's currency. */
export function sameChildFrame(
  a: DrawnFrame | undefined,
  b: DrawnFrame | undefined,
  id: NodeId,
  excluded = false,
): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  const unplaced = a.unplaced.has(id);
  const same = (child: NodeId) => sameChild(a.children.get(child), b.children.get(child));
  return (
    a.parentId === b.parentId &&
    a.strategyId === b.strategyId &&
    a.config === b.config &&
    a.state === b.state &&
    a.render === b.render &&
    unplaced === b.unplaced.has(id) &&
    same(id) &&
    (excluded || unplaced
      ? a.order === b.order && a.order.every(same)
      : sameRelativeOrder(a.order, b.order, id))
  );
}
