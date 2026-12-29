import { isEmptyContainer } from '../../collapse.js';
import type { Node, NodeId } from '../../index.js';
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
      kind: node.kind,
      state: view.stateOf(node.lifecycle),
      placement: node.membership?.placement,
      hints: node.hints,
      lock: node.lock,
      meta: node.meta,
      empty: isEmptyContainer(view, id),
    }
  );
}

/** The hints `nodeToLayoutItem` projects; the others never reach a layout. */
function sameHints(a: Node['hints'], b: Node['hints']): boolean {
  return (
    a === b ||
    (a?.minSize === b?.minSize &&
      a?.maxSize === b?.maxSize &&
      a?.preferredSize === b?.preferredSize &&
      a?.aspect === b?.aspect &&
      a?.turn === b?.turn &&
      a?.sizing === b?.sizing)
  );
}

function sameChild(frame: DrawnFrame, view: StoreView, id: NodeId): boolean {
  const was = frame.children.get(id);
  if (!was) return false;
  const now = drawnChild(view, id);
  return (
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
 * coming, going, or changing leaves the boxes of drawn panes usable, but can
 * make room for one the frame left out.
 */
export function describesChild(frame: DrawnFrame, view: StoreView, id: NodeId): boolean {
  const parentId = view.getNode(id)?.membership?.parentId;
  const parent = parentId === undefined ? undefined : view.getNode(parentId);
  if (!parent?.container) return false;
  const { strategyId, config, state, childOrder } = parent.container;
  return (
    strategyId === frame.strategyId &&
    config === frame.config &&
    state === frame.state &&
    parent.hints?.render === frame.render &&
    (frame.unplaced.has(id)
      ? childOrder === frame.order && childOrder.every((child) => sameChild(frame, view, child))
      : sameChild(frame, view, id))
  );
}
