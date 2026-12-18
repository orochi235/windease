import { type focusHost, focusLayoutInputs } from '../../focus/strategy-visibility.js';
import { stackStrategy } from '../../layout/stack.js';
import { layoutInput, layoutRow } from '../../layout-node-adapter.js';
import type { LayoutStrategy } from '../../layout-types.js';
import type { Node, NodeId } from '../../node.js';
import { strategyOptions } from '../../same-config.js';
import { coreOf } from '../../store/core.js';
import type { Store } from '../../store/index.js';
import { naturalSizeRevision } from '../../tear.js';
import { drawingStrategyFor, stackArrangementFor } from './tree.js';
import type { DropWorld } from './types.js';

type BranchWorld = Pick<DropWorld, 'store' | 'getStrategy' | 'readCollapseDrag'>;

/** A registered destination cannot receive drops inside a closed subtree. */
export function dropBranchVisible(store: Store, id: NodeId, world?: BranchWorld): boolean {
  let child = store.truth.getNode(id);
  if (!child || child.lifecycle.state === 'hidden' || child.lifecycle.state === 'destroyed')
    return false;
  while (child.membership) {
    const parent = store.truth.getNode(child.membership.parentId);
    if (!parent || parent.lifecycle.state === 'hidden' || parent.lifecycle.state === 'destroyed') {
      return false;
    }
    if (world && !branchShown(world, parent, child)) return false;
    child = parent;
  }
  return true;
}

interface DrawnMemo {
  readonly inputs: readonly unknown[];
  readonly drawn: Map<NodeId, boolean>;
}

/** Each parent's last answers. Every hover sample asks, and asking runs the parent's strategy. */
const memos = new WeakMap<Node, DrawnMemo>();

/**
 * Whether `parent`'s layout draws `child`, by its host's filter and its complete
 * strategy, so the current page, a zoom, and floating panes all count.
 */
function branchShown(world: BranchWorld, parent: Node, child: Node): boolean {
  const { store } = world;
  if (parent.hints?.render === 'flow') return true;
  const layout = focusLayoutInputs(store, parent);
  const { noted, viewport, natural, includeChild, pointer } = layout;
  if (includeChild?.(child) === false) return false;
  const arranged = stackArrangementFor(world, parent);
  const strategy = arranged?.strategy ?? drawingStrategyFor(world, parent);
  if (!arranged && !strategy?.shownChildren) return true;
  const drag = world.readCollapseDrag?.() ?? layout.host?.drag();
  const draw = () => draws(store, parent, child, { ...layout, drag, arranged, strategy });
  // A collapse policy can answer differently as the drag it is shown moves.
  if (store.collapsePolicy) return draw();
  const inputs = [
    coreOf(store).version,
    naturalSizeRevision(store),
    strategy,
    viewport,
    natural,
    includeChild,
    pointer,
    noted,
    drag,
  ];
  let memo = memos.get(parent);
  if (!memo?.inputs.every((input, i) => input === inputs[i])) {
    memo = { inputs, drawn: new Map() };
    memos.set(parent, memo);
  }
  let drawn = memo.drawn.get(child.id);
  if (drawn === undefined) {
    drawn = draw();
    memo.drawn.set(child.id, drawn);
  }
  return drawn;
}

interface DrawInputs extends Omit<ReturnType<typeof focusLayoutInputs>, 'host' | 'strategy'> {
  drag: ReturnType<NonNullable<ReturnType<typeof focusHost>>['drag']> | null;
  arranged: ReturnType<typeof stackArrangementFor>;
  strategy: LayoutStrategy<unknown, string, unknown> | undefined;
}

function draws(
  store: Store,
  parent: Node,
  child: Node,
  { noted, viewport, natural, includeChild, pointer, drag, arranged, strategy }: DrawInputs,
): boolean {
  const row = layoutRow(store.truth, parent.id, {
    natural,
    drag: drag ?? undefined,
    includeChild,
    pointer,
  });
  const { items } = row;
  // A registered headless target can mount before its stack first shows a tab.
  if (items.length === 0) return true;
  const item = arranged ? undefined : items.find(({ id }) => id === child.id);
  if (!arranged && !item) return true;
  const options = strategyOptions(parent.container?.config);
  const stored = store.truth.getContainerState(parent.id);
  const state = noted && Object.is(noted.storedState, stored) ? noted.state : stored;
  if (strategy?.shownChildren) {
    const current = state ?? strategy.initialState?.(items, options);
    const shows = (asked: typeof items) =>
      strategy
        .shownChildren?.({
          items: asked,
          state: current,
          options,
          ...(viewport ? { container: viewport } : {}),
          ...(pointer ? { pointer } : {}),
        })
        ?.includes(child.id) ?? true;
    if (shows(items)) return true;
    if (!item) return false;
    // A pane too small to focus, or collapsed to an edge that a drag opens, still has a place.
    if (viewport) {
      const input = { state: current, options, container: viewport };
      return strategy.layout(layoutInput(row, { pointer }, input)).placements.has(child.id);
    }
    if (item.collapse === undefined) return false;
    const { collapse: _collapse, ...open } = item;
    return shows(items.map((each) => (each === item ? open : each)));
  }
  if (!arranged) return true;
  const { stack } = arranged;
  const tabs = stack.items(items);
  const tiled = tabs.some(({ id }) => id === child.id);
  const shown = stackStrategy.shownChildren?.({
    items: tabs,
    state: undefined,
    options: stack.options,
  });
  return !tiled || shown?.includes(child.id) !== false;
}
