import { type CollapseAnswer, type CollapseDrag, resolveCollapse } from './collapse.js';
import type { DepartureReplacement } from './drop-departure.js';
import { focusHost, layoutStrategyFor, noteHeadlessStrategy } from './focus/strategy-visibility.js';
import { placementOf } from './layout/placement-of.js';
import { type LayoutTree, publishedTree } from './layout-tree.js';
import type {
  HiddenItem,
  LayoutCell,
  LayoutItem,
  LayoutNode,
  LayoutPreview,
  LayoutResult,
  LayoutStrategy,
  Size,
  StrategyRegistry,
} from './layout-types.js';
import type { Node, NodeId } from './node.js';
import { strategyOptions } from './same-config.js';
import { coreOf } from './store/core.js';
import type { Store } from './store/index.js';
import { askPolicy } from './store/transaction.js';
import { naturalSizeFromHosts } from './tear.js';

/**
 * Convert a Node into the LayoutItem shape strategies consume. The node's
 * `membership.placement` projects whole into `placement`, and its own `meta`
 * into `meta`.
 */
export function nodeToLayoutItem(node: Node): LayoutItem {
  const item: LayoutItem = { id: node.id };
  if (
    node.hints?.minSize ||
    node.hints?.maxSize ||
    node.hints?.preferredSize ||
    node.hints?.aspect !== undefined ||
    node.hints?.turn !== undefined ||
    node.hints?.sizing
  ) {
    item.hints = {};
    if (node.hints.minSize) item.hints.minSize = node.hints.minSize;
    if (node.hints.maxSize) item.hints.maxSize = node.hints.maxSize;
    if (node.hints.preferredSize) item.hints.preferredSize = node.hints.preferredSize;
    if (node.hints.aspect !== undefined) item.hints.aspect = node.hints.aspect;
    if (node.hints.turn !== undefined) item.hints.turn = node.hints.turn;
    if (node.hints.sizing) item.hints.sizing = node.hints.sizing;
  }
  const placement = node.membership?.placement;
  if (placement && Object.keys(placement).length > 0) {
    item.placement = { ...placement };
  }
  if (node.meta && Object.keys(node.meta).length > 0) item.meta = { ...node.meta };
  if (node.lock && Object.values(node.lock).some((v) => v === true)) item.lock = { ...node.lock };
  return item;
}

/**
 * `nodeToLayoutItem`, plus what only the store can say about a child: whether
 * the collapse policy holds it at an extent. `drag` is the drag in flight, for
 * a policy that opens a container to take one. `natural` reaches only a child
 * that asked for it via `hints.sizing`.
 */
export function childToLayoutItem(
  store: Store,
  child: Node,
  drag?: CollapseDrag,
  natural?: ReadonlyMap<string, Size>,
  departing?: ReadonlySet<NodeId>,
  parentId = child.membership?.parentId,
  replacement?: DepartureReplacement,
  collapse?: typeof resolveCollapse,
): LayoutItem {
  const tree = publishedTree(store);
  return layoutItemFor(tree, child, drag, natural, parentId, (input) =>
    (collapse ?? ((q, d, r) => resolveCollapse(q, d, r, tree)))(input, departing, replacement),
  );
}

/** @internal How a child's collapse is answered, given only the query. */
export type CollapseOf = (input: Parameters<typeof resolveCollapse>[0]) => CollapseAnswer | null;

/**
 * @internal `childToLayoutItem` over a {@link LayoutTree}. `collapse` defaults
 * to `resolveCollapse` reading the tree.
 */
export function layoutItemFor(
  tree: LayoutTree,
  child: Node,
  drag?: CollapseDrag,
  natural?: ReadonlyMap<string, Size>,
  parentId = child.membership?.parentId,
  collapse: CollapseOf = (input) => resolveCollapse(input, undefined, undefined, tree),
): LayoutItem {
  const item = nodeToLayoutItem(child);
  const parent = parentId === undefined ? undefined : tree.getNode(parentId);
  const registry = parent && focusHost(tree.store, parent.id)?.registry;
  if (
    parent &&
    !item.lock?.resize &&
    coreOf(tree.store).locksSuspended === 0 &&
    isLayoutStrip(tree.store, parent, registry) &&
    hasLockedStripDescendant(tree, child, registry)
  )
    item.lock = { ...item.lock, resize: true };
  const held = collapse({
    store: tree.store,
    id: child.id,
    ...(parentId !== undefined ? { parentId } : {}),
    ...(drag ? { drag } : {}),
  });
  if (held) item.collapse = held;
  if (item.hints?.sizing) {
    const measured = measuredPreviewSize(tree, child, parentId, natural);
    if (measured) item.natural = measured;
  }
  return item;
}

function isLayoutStrip(store: Store, node: Node, fallback?: StrategyRegistry): boolean {
  const registry = focusHost(store, node.id)?.registry ?? fallback;
  return (
    node.hints?.render !== 'flow' && layoutStrategyFor(store, node, registry)?.name === 'strip'
  );
}

function hasLockedStripDescendant(
  tree: LayoutTree,
  root: Node,
  registry?: StrategyRegistry,
): boolean {
  const pending = [root];
  while (pending.length) {
    const node = pending.pop()!;
    // Resizing a strip also changes the cross-axis extent of its children.
    if (!isLayoutStrip(tree.store, node, registry)) continue;
    for (const child of tree.getChildren(node.id)) {
      if (tree.stateOf(child) !== 'visible') continue;
      if (child.lock?.resize) return true;
      pending.push(child);
    }
  }
  return false;
}

/** Whether a change below a pane can change the resize locks of an outer strip. */
export function stripResizeDependency(store: Store, stripId: NodeId, descendant: NodeId): boolean {
  const strip = store.getNodeTruth(stripId);
  const registry = focusHost(store, stripId)?.registry;
  if (!strip || !isLayoutStrip(store, strip, registry)) return false;
  for (
    let parent = store.getParentTruth(descendant);
    parent;
    parent = store.getParentTruth(parent.id)
  ) {
    if (parent.id === stripId) return true;
    if (!isLayoutStrip(store, parent, registry)) return false;
  }
  return false;
}

/** The parent drawing `id` now, which an outcome tree may have moved it out of. */
function drawnParentOf(tree: LayoutTree, id: NodeId): NodeId | undefined {
  return tree.store.getNode(id)?.membership?.parentId;
}

function measuredPreviewSize(
  tree: LayoutTree,
  child: Node,
  parentId: NodeId | undefined,
  natural?: ReadonlyMap<string, Size>,
): Size | undefined {
  const from = drawnParentOf(tree, child.id) ?? child.membership?.parentId;
  return (
    natural?.get(child.id) ??
    (from !== undefined && from !== parentId
      ? naturalSizeFromHosts(tree.store, from, child.id)
      : undefined)
  );
}

/** Convert a Node into the LayoutNode shape. */
export function nodeToLayoutNode(node: Node): LayoutNode {
  const out: LayoutNode = {
    id: node.id,
    hints: { ...(node.hints ?? {}) },
    meta: { ...(node.meta ?? {}) },
    placement: { ...(node.membership?.placement ?? {}) },
    isContainer: !!node.container,
    activity: { ...(node.activity ?? {}) },
  };
  if (node.kind !== undefined) out.kind = node.kind;
  return out;
}

/**
 * Collect visible children of `parentId` as LayoutNodes in childOrder order.
 * A child that is hidden, destroyed, or registered and never shown is excluded.
 */
export function getLayoutNodes(store: Store, parentId: NodeId): LayoutNode[] {
  const tree = publishedTree(store);
  const out: LayoutNode[] = [];
  for (const child of tree.getChildren(parentId)) {
    if (tree.stateOf(child) !== 'visible') continue;
    out.push(nodeToLayoutNode(child));
  }
  return out;
}

/** Keep a host or headless renderer's child filter read-only. */
export function guardChildFilter(
  store: Store,
  includeChild: ((node: Node) => boolean) | undefined,
): ((node: Node) => boolean) | undefined {
  return (
    includeChild &&
    ((node) =>
      askPolicy(
        store,
        () => includeChild(node),
        () => true,
      ))
  );
}

/** Visible layout items and the preceding visible slot of every hidden child. */
export function projectContainerChildren(
  tree: LayoutTree,
  parentId: NodeId,
  natural?: ReadonlyMap<string, Size>,
  drag?: CollapseDrag,
  includeChild?: (node: Node) => boolean,
): { items: LayoutItem[]; hidden: HiddenItem[] } {
  const children = tree.getChildren(parentId);
  return projectLayoutChildren(
    tree,
    includeChild ? children.filter(includeChild) : children,
    natural,
    drag,
  );
}

export function projectLayoutChildren(
  tree: LayoutTree,
  children: readonly Node[],
  natural?: ReadonlyMap<string, Size>,
  drag?: CollapseDrag,
  collapse?: CollapseOf,
): { items: LayoutItem[]; hidden: HiddenItem[] } {
  const items: LayoutItem[] = [];
  const hidden: HiddenItem[] = [];
  for (const child of children) {
    const state = tree.stateOf(child);
    if (state === 'hidden') {
      const placement = child.membership?.placement;
      hidden.push({ id: child.id, before: items.length, ...(placement ? { placement } : {}) });
    }
    if (state !== 'visible') continue;
    items.push(layoutItemFor(tree, child, drag, natural, undefined, collapse));
  }
  return { items, hidden };
}

/**
 * Run a LayoutStrategy against the visible children of `parentId`.
 * Returns a LayoutResult keyed by NodeId. State is opaque to this helper;
 * callers manage it (typically via a per-container state slot).
 *
 * `natural` carries measured content extents keyed by child id, and reaches
 * only children that asked for them via `hints.sizing`. Supplying nothing is
 * the headless path and behaves as it did before content sizing existed.
 *
 * `drag` describes a drag in flight to the store's collapse policy, which the
 * store cannot know about by itself. A `preview` hands the strategy the
 * cursor over a store that already holds the drop; one whose dragged child is
 * not laid out here is ignored.
 */
export function runStrategyForContainer<TState>(
  store: Store,
  parentId: NodeId,
  viewport: Size,
  strategy: LayoutStrategy<TState, string, unknown>,
  state: TState,
  preview?: LayoutPreview,
  natural?: ReadonlyMap<string, Size>,
  pointer?: { x: number; y: number },
  drag?: CollapseDrag,
  includeChild?: (node: Node) => boolean,
): LayoutResult<NodeId, unknown> {
  const tree = publishedTree(store);
  const parent = tree.getNode(parentId);
  const live = store.getNodeTruth(parentId);
  if (parent?.container && live?.container?.strategyId === parent.container.strategyId) {
    noteHeadlessStrategy(
      store,
      live,
      strategy as LayoutStrategy<unknown, string, unknown>,
      viewport,
    );
  }
  return runStrategyWithOptions(
    tree,
    parentId,
    viewport,
    strategy,
    state,
    strategyOptions(parent?.container?.config),
    preview,
    natural,
    pointer,
    drag,
    guardChildFilter(store, includeChild),
  );
}

/**
 * The preview a strategy is handed over a tree that already holds the drop:
 * the cursor, at the dragged child's index, so splicing it there moves
 * nothing. A grid reapplies a preview's cell, so it gets the cell the child
 * holds. `reorder` says whether the child is moving within this container.
 * None when the child is not among `items`.
 */
function landedPreview(
  tree: LayoutTree,
  parentId: NodeId,
  items: readonly LayoutItem[],
  preview: LayoutPreview,
): LayoutPreview | undefined {
  const at = items.findIndex((item) => item.id === preview.insertId);
  if (at < 0) return undefined;
  const cell = placementOf(items[at]!).cell as LayoutCell | undefined;
  const local = drawnParentOf(tree, preview.insertId as NodeId) === parentId;
  return {
    insertId: preview.insertId,
    cursor: preview.cursor,
    insertIndex: at,
    ...(local ? { reorder: true } : {}),
    ...(cell ? { cell } : {}),
  };
}

/**
 * @internal A mounted host can supply the option bag cached for its strategy.
 * `tree` already holds any drop `preview` names, so the preview carries only
 * the cursor.
 */
export function runStrategyWithOptions<TState>(
  tree: LayoutTree,
  parentId: NodeId,
  viewport: Size,
  strategy: LayoutStrategy<TState, string, unknown>,
  state: TState,
  options: Record<string, unknown>,
  preview?: LayoutPreview,
  natural?: ReadonlyMap<string, Size>,
  pointer?: { x: number; y: number },
  drag?: CollapseDrag,
  includeChild?: (node: Node) => boolean,
): LayoutResult<NodeId, unknown> {
  const { items, hidden } = projectContainerChildren(tree, parentId, natural, drag, includeChild);
  const landed = preview && landedPreview(tree, parentId, items, preview);
  const input: {
    items: LayoutItem[];
    container: Size;
    state: TState;
    options: Record<string, unknown>;
    preview?: LayoutPreview;
    pointer?: { x: number; y: number };
    hidden?: HiddenItem[];
  } = { items, container: viewport, state, options };
  if (hidden.length > 0) input.hidden = hidden;
  if (landed) input.preview = landed;
  if (pointer) input.pointer = pointer;
  return strategy.layout(input) as LayoutResult<NodeId, unknown>;
}
