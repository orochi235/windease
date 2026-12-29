import type { NodeId } from '../../index.js';
import type { StoreView } from '../../store/view.js';

interface DrawnChild {
  readonly state: string;
  readonly placement: unknown;
  /** Whether it held anything, which is what a collapse policy usually goes by. */
  readonly filled: boolean;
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
  readonly children: ReadonlyMap<NodeId, DrawnChild>;
}

function drawnChild(view: StoreView, id: NodeId): DrawnChild | undefined {
  const node = view.getNode(id);
  return (
    node && {
      state: view.stateOf(node.lifecycle),
      placement: node.membership?.placement,
      filled: Boolean(node.container?.childOrder.length),
    }
  );
}

export function drawnFrame(
  view: StoreView,
  parentId: NodeId,
  unplaced: readonly NodeId[] = [],
): DrawnFrame | undefined {
  const parent = view.getNode(parentId);
  if (!parent?.container) return undefined;
  const { strategyId, config, state, childOrder } = parent.container;
  const children = new Map<NodeId, DrawnChild>();
  for (const id of childOrder) {
    const child = drawnChild(view, id);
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
  };
}

/**
 * Whether what `frame` drew of this child still answers for `view`. A sibling
 * coming or going leaves the boxes of drawn panes usable, but can make room for
 * one the frame left out.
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
  const was = frame.children.get(id);
  const now = drawnChild(view, id);
  if (!parent?.container || !was || !now) return false;
  const { strategyId, config, state, childOrder } = parent.container;
  return (
    strategyId === frame.strategyId &&
    config === frame.config &&
    state === frame.state &&
    parent.hints?.render === frame.render &&
    was.state === now.state &&
    was.placement === now.placement &&
    was.filled === now.filled &&
    (childOrder === frame.order || (!excluded && !frame.unplaced.has(id)))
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
  const prior = a.children.get(id);
  const next = b.children.get(id);
  const unplaced = a.unplaced.has(id);
  return (
    a.parentId === b.parentId &&
    a.strategyId === b.strategyId &&
    a.config === b.config &&
    a.state === b.state &&
    a.render === b.render &&
    prior?.state === next?.state &&
    prior?.placement === next?.placement &&
    prior?.filled === next?.filled &&
    unplaced === b.unplaced.has(id) &&
    ((!excluded && !unplaced) || a.order === b.order)
  );
}
