import { type CollapseDrag, collapseProjection, resolveCollapse } from './collapse.js';
import { settleInsertOrder } from './dnd/controlledOrder.js';
import { orderIndexOfVisibleSeam } from './dnd/seamIndex.js';
import { splitDropWrap, splitWrapperHints } from './dnd/structuralDrop.js';
import {
  type DepartureReplacement,
  insertionDissolvesTarget,
  projectDeparture,
} from './drop-departure.js';
import {
  effectiveStack,
  focusHost,
  layoutStrategyFor,
  noteHeadlessStrategy,
} from './focus/strategy-visibility.js';
import { mergeConfigRecord } from './layout/inner-config.js';
import { projectedArrivalPage } from './layout/page.js';
import { placementOf } from './layout/placement-of.js';
import { withPreviewItem } from './layout/preview-items.js';
import { splitPreviewOptions, splitPreviewPlacements } from './layout/split-preview.js';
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
import type { LifecycleState } from './machines/lifecycle.js';
import type { Node, NodeId } from './node.js';
import { placeRespectingPins, projectWrappedOrder } from './pinning.js';
import { sameConfig, strategyOptions } from './same-config.js';
import { replacementSizingHints } from './split-fit.js';
import { coreOf } from './store/core.js';
import { effectiveStackActive, stackFallback } from './store/fallback.js';
import type { Store } from './store/index.js';
import { askPolicy } from './store/transaction.js';
import { wrapKeepsTarget } from './store/wrap.js';
import {
  applyFloatWrapperRecord,
  containerStateFor,
  floatWrapProjection,
  naturalSizeFromHosts,
  splitDockProjection,
} from './tear.js';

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
  return layoutItemFor(
    publishedTree(store),
    child,
    drag,
    natural,
    departing,
    parentId,
    replacement,
    collapse,
  );
}

/**
 * @internal `childToLayoutItem` over a {@link LayoutTree}. `collapse` defaults
 * to `resolveCollapse` reading the tree.
 */
export function layoutItemFor(
  tree: LayoutTree,
  child: Node,
  drag?: CollapseDrag,
  natural?: ReadonlyMap<string, Size>,
  departing?: ReadonlySet<NodeId>,
  parentId = child.membership?.parentId,
  replacement?: DepartureReplacement,
  collapse: typeof resolveCollapse = (input, departing, replacement) =>
    resolveCollapse(input, departing, replacement, tree),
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
  const held = collapse(
    {
      store: tree.store,
      id: child.id,
      ...(parentId !== undefined ? { parentId } : {}),
      ...(drag ? { drag } : {}),
    },
    departing,
    replacement,
  );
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

function measuredPreviewSize(
  tree: LayoutTree,
  child: Node,
  parentId: NodeId | undefined,
  natural?: ReadonlyMap<string, Size>,
): Size | undefined {
  const from = child.membership?.parentId;
  return (
    natural?.get(child.id) ??
    (from !== undefined && from !== parentId
      ? naturalSizeFromHosts(tree.store, from, child.id)
      : undefined)
  );
}

/** Supply the source measurement when a host gave the preview a partial item. */
export function withPreviewNaturalSize(
  tree: LayoutTree,
  parentId: NodeId,
  preview: LayoutPreview,
  natural: ReadonlyMap<string, Size> | undefined,
): LayoutPreview {
  const item = preview.insertItem;
  if (!item?.hints?.sizing || item.natural !== undefined) return preview;
  const source = tree.store.getNodeTruth(preview.insertId as NodeId);
  const measured = source && measuredPreviewSize(tree, source, parentId, natural);
  return measured ? { ...preview, insertItem: { ...item, natural: measured } } : preview;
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

/** Read a child as its destination's filter sees it after insertion. */
export function previewFilterChild(
  tree: LayoutTree,
  child: Node,
  parentId: NodeId,
  preview: LayoutPreview,
): Node {
  const membership = child.membership;
  if (!membership) return child;
  const arrival = membership.parentId !== parentId;
  if (!arrival && !preview.cell) return child;
  const placement = { ...membership.placement };
  if (preview.cell) placement.cell = preview.cell;
  else delete placement.cell;
  if (arrival) {
    const parent = tree.getNode(parentId);
    const strategy = parent && layoutStrategyFor(tree.store, parent);
    if (parent && strategy?.land) {
      const { removed, replacement } = projectDeparture(tree.store, child.id, parentId);
      const staying = tree.getChildren(parentId).flatMap((node) => {
        const resident = node.id === replacement?.group.id ? replacement.survivor : node;
        return !removed.has(node.id) && tree.stateOf(resident) === 'visible'
          ? [nodeToLayoutItem(resident)]
          : [];
      });
      const options = strategyOptions(parent.container?.config);
      const incoming = { ...nodeToLayoutItem(child), placement };
      const page = projectedArrivalPage(strategy, incoming, staying, options, () =>
        containerStateFor(tree.store, parentId, strategy, { items: staying, options }),
      );
      if (page !== undefined) placement.page = page;
    }
  }
  return { ...child, membership: { ...membership, parentId, placement } };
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
  collapse?: typeof resolveCollapse,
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
    items.push(
      layoutItemFor(tree, child, drag, natural, undefined, undefined, undefined, collapse),
    );
  }
  return { items, hidden };
}

function splitDissolvesTarget(
  tree: LayoutTree,
  parentId: NodeId,
  sourceId: NodeId,
  ontoId: NodeId,
): boolean {
  const parent = tree.store.getNodeTruth(parentId);
  const grandparent = tree.store.getParentTruth(parentId);
  if (
    !parent?.container?.autoUnsplit ||
    !grandparent ||
    parent.container.childOrder.length < 2 ||
    parent.lock?.destroy ||
    parent.lock?.dragOut ||
    grandparent.lock?.arrange
  ) {
    return false;
  }
  // The split adds a wrapper, removes the onto-pane, and settles the source
  // departure. If that leaves only the wrapper, it is lifted to the grandparent.
  const { removed } = projectDeparture(tree.store, sourceId, parentId);
  return parent.container.childOrder.every((id) => id === ontoId || removed.has(id));
}

function projectDropChildren(
  tree: LayoutTree,
  parentId: NodeId,
  preview: LayoutPreview,
  natural?: ReadonlyMap<string, Size>,
  drag?: CollapseDrag,
  includeChild?: (node: Node) => boolean,
) {
  const ontoId = preview.split?.ontoId as NodeId | undefined;
  const sourceId = preview.insertId as NodeId;
  const localMove =
    ontoId === undefined && tree.store.getNodeTruth(sourceId)?.membership?.parentId === parentId;
  const { removed, replacement } = localMove
    ? { removed: new Set<NodeId>(), replacement: undefined }
    : projectDeparture(tree.store, sourceId, parentId);
  const children = tree.getChildren(parentId);
  const byId = new Map(children.map((child) => [child.id, child]));
  const original = children.map((child) => child.id);
  const pinOf = (id: NodeId) => tree.getPinnedIndex(id);
  if (replacement?.group.membership?.parentId === parentId) {
    const { group, survivor } = replacement;
    byId.set(group.id, survivor);
  }
  const departureFirst =
    preview.split?.edge === 'start' ||
    (ontoId !== undefined &&
      tree.store.getAncestorsTruth(sourceId).some(({ id }) => id === ontoId));
  const order =
    ontoId !== undefined && byId.has(ontoId)
      ? projectWrappedOrder(original, ontoId, removed, departureFirst, pinOf)
      : original.filter((id) => !removed.has(id));
  const parent = tree.getNode(parentId);
  const source = ontoId === undefined ? tree.store.getNodeTruth(sourceId) : undefined;
  const pinForDestination = (id: NodeId) =>
    parent?.container?.allowsPinning === false ? null : pinOf(id);
  const childOrder =
    ontoId === undefined
      ? settleInsertOrder(
          projectedInsertOrder(children, preview, pinForDestination, tree.stateOf, removed),
          sourceId,
          removed,
          pinForDestination,
        )
      : order;
  const projectedParent = parent?.container
    ? { ...parent, container: { ...parent.container, childOrder } }
    : undefined;
  const projectedSource = source && previewFilterChild(tree, source, parentId, preview);
  const collapse = collapseProjection(
    tree.store,
    (id) => {
      if (id === projectedParent?.id) return projectedParent;
      if (id === projectedSource?.id) return projectedSource;
      return tree.getNode(id);
    },
    removed,
    replacement,
    projectedParent
      ? { parent: projectedParent, ...(projectedSource ? { child: projectedSource } : {}) }
      : undefined,
    tree.stateOf,
  );
  const items: LayoutItem[] = [];
  const hidden: HiddenItem[] = [];
  const hiddenSlots = new Map<string, NodeId>();
  for (const [index, id] of order.entries()) {
    const child = byId.get(id);
    if (
      !child ||
      (includeChild && !includeChild(id === sourceId ? (projectedSource ?? child) : child))
    )
      continue;
    if (tree.stateOf(child) === 'hidden') {
      const placement = child.membership?.placement;
      const item = { id: child.id, ...(placement ? { placement } : {}) };
      const pinned = pinOf(id) === null ? null : index;
      const landed = ontoId === undefined ? item : withLandedPin(item, pinned);
      hidden.push({
        id: landed.id,
        before: items.length,
        ...(landed.placement ? { placement: landed.placement } : {}),
      });
      hiddenSlots.set(child.id, id);
    }
    if (tree.stateOf(child) !== 'visible') continue;
    if (id === ontoId) {
      const placement = { ...child.membership?.placement };
      const floating = floatWrapProjection(
        tree.store,
        child.id,
        () => (preview.split?.wrapperId ?? child.id) as NodeId,
      );
      applyFloatWrapperRecord(placement, floating?.recordKey, floating?.wrapperRecord);
      if (floating?.patch) {
        for (const [key, value] of Object.entries(floating.patch)) {
          if (value === undefined) delete placement[key];
          else placement[key] = value;
        }
      }
      const baseHints = replacementSizingHints(tree.store, child);
      const hints = floating?.size ? { ...baseHints, preferredSize: floating.size } : baseHints;
      const measured = hints?.sizing && !floating?.size ? natural?.get(child.id) : undefined;
      const item = {
        id,
        ...(Object.keys(placement).length ? { placement } : {}),
        ...(hints ? { hints } : {}),
        ...(measured ? { natural: measured } : {}),
      };
      items.push(withLandedPin(item, pinOf(id) === null ? null : index));
      continue;
    }
    const losesChild = child.container?.childOrder.some((childId) => removed.has(childId));
    const item = layoutItemFor(
      tree,
      child,
      losesChild ? undefined : drag,
      natural,
      removed,
      parentId,
      replacement,
      collapse,
    );
    // The survivor supplies the eventual geometry. The host still renders the
    // current group until the drop is committed.
    item.id = id;
    if (child.id !== id && item.hints?.sizing && item.natural === undefined) {
      const measured = naturalSizeFromHosts(tree.store, id, child.id);
      if (measured) item.natural = measured;
    }
    items.push(
      ontoId !== undefined ? withLandedPin(item, pinOf(id) === null ? null : index) : item,
    );
  }
  return { items, hidden, hiddenSlots, removed, children, replacement, collapse };
}

function isAvailablePreview(
  tree: LayoutTree,
  parentId: NodeId,
  preview: LayoutPreview,
  hasSplitStrategy: boolean,
  includeChild?: (node: Node) => boolean,
): boolean {
  const sourceId = preview.insertId as NodeId;
  const source = tree.store.getNodeTruth(sourceId);
  if (!source && !preview.insertItem) return false;
  if (source && tree.stateOf(source) !== 'visible') return false;
  const split = preview.split;
  if (split) {
    const ontoId = split.ontoId as NodeId;
    const onto = tree.getNode(ontoId);
    return (
      hasSplitStrategy &&
      sourceId !== ontoId &&
      tree.getNode(parentId)?.container?.childOrder.includes(ontoId) === true &&
      onto !== undefined &&
      tree.stateOf(onto) === 'visible' &&
      wrapKeepsTarget(tree.store, sourceId, ontoId) &&
      !splitDissolvesTarget(tree, parentId, sourceId, ontoId)
    );
  }
  return (
    (!source ||
      !includeChild ||
      includeChild(previewFilterChild(tree, source, parentId, preview))) &&
    !insertionDissolvesTarget(tree.store, parentId, sourceId)
  );
}

/** @internal Reuse the preview's collapse inputs when checking drag acceptance. */
export function previewCollapseItems(
  tree: LayoutTree,
  parentId: NodeId,
  preview: LayoutPreview,
  drag: CollapseDrag | undefined,
  includeChild: ((node: Node) => boolean) | undefined,
  hasSplitStrategy: boolean,
  incomingItem: () => LayoutItem | undefined,
): LayoutItem[] | undefined {
  if (!isAvailablePreview(tree, parentId, preview, hasSplitStrategy, includeChild))
    return undefined;
  const { items, removed } = projectDropChildren(
    tree,
    parentId,
    preview,
    undefined,
    drag,
    includeChild,
  );
  if (preview.split)
    return [...items, ...splitPreviewItems(tree, parentId, preview, preview.split, removed)];
  const incoming = preview.insertItem ?? incomingItem();
  return withPreviewItem(items, incoming ? { ...preview, insertItem: incoming } : preview);
}

function splitPreviewItems(
  tree: LayoutTree,
  parentId: NodeId,
  preview: LayoutPreview,
  split: NonNullable<LayoutPreview['split']>,
  removed?: ReadonlySet<NodeId>,
  natural?: ReadonlyMap<string, Size>,
): LayoutItem[] {
  const { ontoId } = split;
  const wrap = splitDropWrap(
    tree.store.getNodeTruth(parentId)?.container?.config,
    tree.store.getNodeTruth(preview.insertId as NodeId)?.container?.strategyId,
  );
  const splitParent = { strategyId: 'strip', config: splitPreviewOptions(split) };
  return [preview.insertId, ontoId].flatMap((id) => {
    const node = tree.store.getNodeTruth(id as NodeId);
    const incoming = id === preview.insertId ? preview.insertItem : undefined;
    if (!node) return incoming ? [{ ...incoming, id }] : [];
    const dock = splitDockProjection(tree.store, node.id);
    const child = dock ? { ...node, hints: dock.hints ?? {} } : node;
    const peer = id === ontoId ? preview.insertId : ontoId;
    const collapse: typeof resolveCollapse = (input, departing) =>
      resolveCollapse(
        { ...input, parent: splitParent, splitWith: peer as NodeId },
        departing,
        undefined,
        tree,
      );
    const projected = layoutItemFor(
      tree,
      child,
      undefined,
      natural,
      removed,
      parentId,
      undefined,
      collapse,
    );
    if (id === preview.insertId && wrap) {
      return [
        { id, hints: splitWrapperHints(dock ? dock.hints : (incoming?.hints ?? node.hints)) },
      ];
    }
    const item = { ...projected, ...incoming, id };
    if (dock) {
      const placement = { ...placementOf(item) };
      for (const [key, value] of Object.entries(dock.patch)) {
        if (value === undefined) delete placement[key];
        else placement[key] = value;
      }
      const { hints: _hints, natural: _natural, ...rest } = item;
      return [
        {
          ...rest,
          placement,
          ...(projected.hints ? { hints: projected.hints } : {}),
          ...(projected.natural ? { natural: projected.natural } : {}),
        },
      ];
    }
    const { collapse: _collapse, ...rest } = item;
    return [{ ...rest, ...(projected.collapse ? { collapse: projected.collapse } : {}) }];
  });
}

function projectedInsertOrder(
  children: readonly Node[],
  preview: LayoutPreview,
  pinOf: (id: NodeId) => number | null,
  stateOf: (node: Node) => LifecycleState,
  removed?: ReadonlySet<NodeId>,
) {
  const sourceId = preview.insertId as NodeId;
  const incumbents = children.filter((child) => child.id !== sourceId);
  const original = incumbents.map((child) => child.id);
  const visible = incumbents.filter((child) => stateOf(child) === 'visible').map(({ id }) => id);
  const seam = preview.cell ? undefined : preview.insertIndex;
  const slot =
    seam === undefined ? original.length : orderIndexOfVisibleSeam(visible, original, seam);
  const spliced = [...original];
  spliced.splice(Math.min(slot, spliced.length), 0, sourceId);

  const requested = preview.cell ? undefined : preview.insertOrder?.map((id) => id as NodeId);
  const requestedIds = new Set(requested);
  const matches = (expected: readonly NodeId[]) =>
    requested?.length === expected.length &&
    requestedIds.size === expected.length &&
    expected.every((id) => requestedIds.has(id));
  const validOrder =
    requested &&
    (matches(spliced) ||
      (removed && matches(spliced.filter((id) => id === sourceId || !removed.has(id)))));
  const sameParentCell = preview.cell && children.some((child) => child.id === sourceId);
  const landed = sameParentCell
    ? children.map(({ id }) => id)
    : validOrder
      ? requested
      : placeRespectingPins(spliced, sourceId, slot, pinOf);
  return landed;
}

function withLandedPin(item: LayoutItem, pin: number | null): LayoutItem {
  const current = placementOf(item);
  if ((pin === null && !('pinned' in current)) || current.pinned === pin) return item;
  const placement = { ...current };
  if (pin === null) delete placement.pinned;
  else placement.pinned = pin;
  return { ...item, placement };
}

/** Pin metadata for the fast preview path, which keeps ordinary child items. */
export function previewIncomingPin(
  tree: LayoutTree,
  parentId: NodeId,
  preview: LayoutPreview,
  item: LayoutItem,
): LayoutItem {
  if (
    typeof placementOf(item).pinned !== 'number' &&
    tree.getPinnedIndex(item.id as NodeId) === null
  )
    return item;
  if (tree.getNode(parentId)?.container?.allowsPinning === false) return withLandedPin(item, null);
  const landed = projectedInsertOrder(
    tree.getChildren(parentId),
    preview,
    (id) => tree.getPinnedIndex(id),
    tree.stateOf,
  );
  return withLandedPin(item, landed.indexOf(preview.insertId as NodeId));
}

type StackSelection = ReturnType<typeof effectiveStack>;

function previewSelection(
  config: Record<string, unknown>,
  selection: StackSelection,
  activeId: NodeId | undefined,
): Record<string, unknown> {
  const patch = { activeId };
  return mergeConfigRecord(config, selection?.patch(patch) ?? patch);
}

/** Apply the store's fallback to the children the host can draw. */
function previewDepartureOptions(
  config: Record<string, unknown>,
  stack: boolean,
  stackSelection: StackSelection,
  before: readonly NodeId[],
  visibleBefore: ReadonlySet<NodeId>,
  visibleAfter: ReadonlySet<NodeId>,
  removed: ReadonlySet<NodeId>,
): Record<string, unknown> {
  const options = stackSelection?.options ?? config;
  const active = stack
    ? effectiveStackActive(options, before, (id) => visibleBefore.has(id))
    : (options.activeId as NodeId | undefined);
  if (active === undefined || !removed.has(active)) return config;
  const selection = stackFallback(options, active, before, visibleAfter, active);
  return selection ? previewSelection(config, stackSelection, selection.activeId) : config;
}

function mapValuesChanged<T>(
  before: ReadonlyMap<string, T> | undefined,
  after: ReadonlyMap<string, T> | undefined,
): boolean {
  return (
    (before?.size ?? 0) !== (after?.size ?? 0) ||
    (!!after && [...after].some(([id, channels]) => !sameConfig(before?.get(id), channels)))
  );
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
 * store cannot know about by itself. Pass `splitStrategy` to lay out the two
 * panes of a split preview. Without it the helper returns ordinary placements.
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
  splitStrategy?: LayoutStrategy<unknown, string, unknown>,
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
    splitStrategy,
    guardChildFilter(store, includeChild),
  );
}

/**
 * The preview a strategy is handed over a tree that already holds the drop:
 * the cursor, at the dragged child's index, as a reorder already in place so
 * it splices nothing. A grid reapplies a preview's cell, so it gets the cell
 * the child holds. None when the child is not among `items`.
 */
function landedPreview(
  items: readonly LayoutItem[],
  preview: LayoutPreview,
): LayoutPreview | undefined {
  const at = items.findIndex((item) => item.id === preview.insertId);
  if (at < 0) return undefined;
  const cell = placementOf(items[at]!).cell as LayoutCell | undefined;
  return {
    insertId: preview.insertId,
    cursor: preview.cursor,
    insertIndex: at,
    reorder: true,
    ...(cell ? { cell } : {}),
  };
}

/**
 * @internal A mounted host can supply the option bag cached for its strategy.
 * `settled` says `tree` already holds the drop `preview` describes, so the
 * preview carries only the cursor.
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
  splitStrategy?: LayoutStrategy<unknown, string, unknown>,
  includeChild?: (node: Node) => boolean,
  settled = false,
): LayoutResult<NodeId, unknown> {
  const parent = tree.getNode(parentId);
  let config = options;
  const split = preview?.split;
  const sourceId = preview?.insertId as NodeId | undefined;
  const source = sourceId === undefined ? undefined : tree.store.getNodeTruth(sourceId);
  let resolvedPreview = settled ? undefined : preview;
  if (
    resolvedPreview &&
    !isAvailablePreview(tree, parentId, resolvedPreview, !!splitStrategy, includeChild)
  )
    resolvedPreview = undefined;
  if (resolvedPreview)
    resolvedPreview = withPreviewNaturalSize(tree, parentId, resolvedPreview, natural);
  const drop =
    resolvedPreview &&
    projectDropChildren(tree, parentId, resolvedPreview, natural, drag, includeChild);
  const ordinary = !drop
    ? projectContainerChildren(tree, parentId, natural, drag, includeChild)
    : undefined;
  let items = drop?.items ?? ordinary?.items ?? [];
  let hidden = drop?.hidden ?? ordinary?.hidden ?? [];
  if (settled && preview) resolvedPreview = landedPreview(items, preview);
  let incoming = false;
  let inspectSameParent = false;
  const stackSelection = parent && effectiveStack(tree.store, parent, config, strategy);
  const stack = stackSelection !== undefined || strategy.name === 'stack';
  const visibleChildren = (children: readonly Node[]) =>
    new Set(
      children
        .filter(
          (child) =>
            tree.stateOf(child) === 'visible' &&
            includeChild?.(child) !== false &&
            (!stackSelection || stackSelection.items([nodeToLayoutItem(child)]).length > 0),
        )
        .map(({ id }) => id),
    );
  const projectedVisible = (drop: ReturnType<typeof projectDropChildren>, items: LayoutItem[]) =>
    new Set(
      (stackSelection?.items(items) ?? items).map(({ id }) =>
        drop.replacement?.group.id === id ? drop.replacement.survivor.id : (id as NodeId),
      ),
    );
  if (split && resolvedPreview && drop) {
    const { cell: _cell, insertIndex: _index, ...splitPreview } = resolvedPreview;
    resolvedPreview = splitPreview;
    const before = drop.children.map(({ id }) => id);
    config = previewDepartureOptions(
      config,
      stack,
      stackSelection,
      before,
      visibleChildren(drop.children),
      projectedVisible(drop, items),
      drop.removed,
    );
  } else if (resolvedPreview && drop) {
    const { insertId } = resolvedPreview;
    const { insertOrder: _settled, ...request } = resolvedPreview;
    const before = items.findIndex((item) => item.id === insertId);
    if (source && before === -1 && !resolvedPreview.insertItem) {
      const insertItem = layoutItemFor(
        tree,
        source,
        drag,
        natural,
        undefined,
        parentId,
        undefined,
        drop.collapse,
      );
      if (insertItem.placement) delete insertItem.placement.cell;
      resolvedPreview = { ...resolvedPreview, insertItem };
    }

    const allowsPinning = parent?.container?.allowsPinning !== false;
    const pinOf = (id: NodeId) => (allowsPinning ? tree.getPinnedIndex(id) : null);
    const landed = projectedInsertOrder(
      drop.children,
      resolvedPreview,
      pinOf,
      tree.stateOf,
      drop.removed,
    );
    const order = settleInsertOrder(landed, insertId as NodeId, drop.removed, pinOf);
    const spliced = withPreviewItem(items, resolvedPreview);
    const nextById = new Map(spliced.map((item) => [item.id, item]));
    const gaps = new Map<NodeId, number>();
    let visibleBefore = 0;
    items = order.flatMap((id, at) => {
      gaps.set(id, visibleBefore);
      const item = nextById.get(id);
      if (!item) return [];
      visibleBefore++;
      const pinned =
        pinOf(id) !== null || (allowsPinning && typeof placementOf(item).pinned === 'number');
      return [withLandedPin(item, pinned ? at : null)];
    });
    const hiddenBySlot = new Map(
      hidden.map((item) => [drop.hiddenSlots.get(item.id) ?? (item.id as NodeId), item]),
    );
    hidden = order.flatMap((id, index) => {
      const item = hiddenBySlot.get(id);
      if (!item) return [];
      const pinned =
        allowsPinning && (pinOf(id) !== null || typeof item.placement?.pinned === 'number');
      const { placement } = withLandedPin(item, pinned ? index : null);
      return [
        { id: item.id, before: gaps.get(id) ?? item.before, ...(placement ? { placement } : {}) },
      ];
    });

    const after = items.findIndex((item) => item.id === insertId);
    const insertItem = before === -1 && after !== -1 ? items[after] : resolvedPreview.insertItem;
    const originalItem = drop.items[before];
    resolvedPreview = {
      ...resolvedPreview,
      reorder: resolvedPreview.reorder ?? before !== -1,
      ...(insertItem ? { insertItem } : {}),
      ...(resolvedPreview.cell && originalItem
        ? { originalCell: (placementOf(originalItem).cell as LayoutCell | undefined) ?? null }
        : {}),
    };
    if (!resolvedPreview.cell && after !== -1) {
      if (resolvedPreview.insertIndex !== undefined || after !== items.length - 1)
        resolvedPreview.insertIndex = after;
      if (resolvedPreview.insertOrder) resolvedPreview.insertOrder = order;
    }
    incoming = source?.membership?.parentId !== parentId && before === -1 && after !== -1;
    if (incoming && (stackSelection?.options ?? config).show === 'dropped') {
      config = previewSelection(config, stackSelection, insertId as NodeId);
    } else if (drop.removed.size && (config.activeId !== undefined || stack)) {
      const visibleBefore = visibleChildren(drop.children);
      const visibleAfter = projectedVisible(drop, items);
      // A controlled order can already omit a departed tab. Use its former
      // order for the same next/previous fallback the store applies.
      const beforeDeparture = landed.some((id) => id !== sourceId && drop.removed.has(id))
        ? landed
        : projectedInsertOrder(drop.children, request, pinOf, tree.stateOf);
      config = previewDepartureOptions(
        config,
        stack,
        stackSelection,
        beforeDeparture,
        visibleBefore,
        visibleAfter,
        drop.removed,
      );
    }
    inspectSameParent =
      originalItem !== undefined &&
      (resolvedPreview.cell !== undefined ||
        'cell' in placementOf(originalItem) ||
        items.some((item, index) => item.id !== drop.items[index]?.id));
  }
  const input: {
    items: LayoutItem[];
    container: Size;
    state: TState;
    options: Record<string, unknown>;
    preview?: LayoutPreview;
    pointer?: { x: number; y: number };
    hidden?: HiddenItem[];
  } = { items, container: viewport, state, options: config };
  if (hidden.length > 0) input.hidden = hidden;
  if (resolvedPreview) input.preview = resolvedPreview;
  if (pointer) input.pointer = pointer;
  const result = strategy.layout(input) as LayoutResult<NodeId, unknown>;
  if (settled) return result;
  if (!preview?.split) {
    if (preview && !resolvedPreview) return { ...result, isPreview: false };
    if (resolvedPreview && result.isPreview === undefined) {
      const placed = result.placements.has(resolvedPreview.insertId as NodeId);
      if (incoming) return { ...result, isPreview: placed };
      if (inspectSameParent && placed && drop) {
        // Some strategies ignore the tentative order. Only report an inferred
        // same-parent preview once a rendered pane changes placement or channels.
        const { preview: _preview, hidden: _hidden, ...ordinaryInput } = input;
        const baseline = strategy.layout({
          ...ordinaryInput,
          items: drop.items,
          ...(drop.hidden.length > 0 ? { hidden: drop.hidden } : {}),
        });
        if (
          mapValuesChanged(baseline.channels, result.channels) ||
          mapValuesChanged(baseline.sticky, result.sticky) ||
          baseline.placements.size !== result.placements.size ||
          [...result.placements].some(([id, rect]) => {
            const prior = baseline.placements.get(id);
            return (
              !prior ||
              rect.x !== prior.x ||
              rect.y !== prior.y ||
              rect.z !== prior.z ||
              rect.w !== prior.w ||
              rect.h !== prior.h ||
              rect.turn?.deg !== prior.turn?.deg ||
              rect.turn?.w !== prior.turn?.w ||
              rect.turn?.h !== prior.turn?.h
            );
          })
        ) {
          return { ...result, isPreview: true };
        }
      }
    }
    return result;
  }
  if (!resolvedPreview || !splitStrategy) return { ...result, isPreview: false };

  const { ontoId } = preview.split;
  const slot = result.placements.get(ontoId as NodeId);
  if (!slot && stack && config !== options) return { ...result, isPreview: false };
  const children = splitPreviewItems(
    tree,
    parentId,
    resolvedPreview,
    preview.split,
    drop?.removed,
    natural,
  );
  const halves =
    slot &&
    splitPreviewPlacements(
      slot,
      preview.insertId,
      preview.split,
      splitStrategy as LayoutStrategy<never, string, unknown>,
      children,
    );
  if (!halves) {
    return {
      ...runStrategyWithOptions(
        tree,
        parentId,
        viewport,
        strategy,
        state,
        options,
        undefined,
        natural,
        pointer,
        drag,
        undefined,
        includeChild,
      ),
      isPreview: false,
    };
  }
  const placements = new Map(result.placements);
  const inset = result.sticky?.get(ontoId as NodeId);
  const sticky = inset ? new Map(result.sticky) : undefined;
  for (const [id, rect] of halves) {
    placements.set(id as NodeId, rect);
    if (!slot || !sticky || !inset) continue;
    const projected = { ...inset };
    if (inset.x !== undefined) {
      projected.x =
        inset.x + (inset.trailingX ? slot.x + slot.w - rect.x - rect.w : rect.x - slot.x);
    }
    if (inset.y !== undefined) {
      projected.y =
        inset.y + (inset.trailingY ? slot.y + slot.h - rect.y - rect.h : rect.y - slot.y);
    }
    sticky.set(id as NodeId, projected);
  }
  const affordances = result.affordances.filter(
    ({ childId, affects }) => childId !== ontoId && !affects?.includes(ontoId),
  );
  return { ...result, placements, affordances, ...(sticky ? { sticky } : {}), isPreview: true };
}
