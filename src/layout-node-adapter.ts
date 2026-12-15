import { type CollapseDrag, resolveCollapse } from './collapse.js';
import { orderIndexOfVisibleSeam } from './dnd/seamIndex.js';
import { splitDropWrap, splitWrapperHints } from './dnd/structuralDrop.js';
import { withPreviewItem } from './layout/preview-items.js';
import { splitPreviewPlacements } from './layout/split-preview.js';
import type {
  HiddenItem,
  LayoutItem,
  LayoutNode,
  LayoutPreview,
  LayoutResult,
  LayoutStrategy,
  Size,
} from './layout-types.js';
import type { Node, NodeId } from './node.js';
import { placeRespectingPins, preservePinsAfterRemoval } from './pinning.js';
import { stackFallback } from './store/fallback.js';
import type { Store } from './store/index.js';

/**
 * Convert a Node into the LayoutItem shape strategies consume. The node's
 * `membership.placement` projects whole into `placement`, and into the
 * deprecated `meta` as the same object.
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
    item.meta = item.placement;
  }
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
): LayoutItem {
  const item = nodeToLayoutItem(child);
  const held = resolveCollapse(
    drag ? { store, id: child.id, drag } : { store, id: child.id },
    departing,
  );
  if (held) item.collapse = held;
  const measured = natural?.get(String(child.id));
  if (measured && item.hints?.sizing) item.natural = measured;
  return item;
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

/** @internal Read child order and records from the same published tree. */
export function getPublishedChildren(store: Store, parentId: NodeId): Node[] {
  const order = store.getNode(parentId)?.container?.childOrder ?? [];
  const children: Node[] = [];
  for (const id of order) {
    const child = store.getNode(id);
    if (child) children.push(child);
  }
  return children;
}

/**
 * Collect visible children of `parentId` as LayoutNodes in childOrder order.
 * A child that is hidden, destroyed, or registered and never shown is excluded.
 */
export function getLayoutNodes(store: Store, parentId: NodeId): LayoutNode[] {
  const children = getPublishedChildren(store, parentId);
  const out: LayoutNode[] = [];
  for (const child of children) {
    if (child.lifecycle.state !== 'visible') continue;
    out.push(nodeToLayoutNode(child));
  }
  return out;
}

/** Visible layout items and the preceding visible slot of every hidden child. */
export function projectContainerChildren(
  store: Store,
  parentId: NodeId,
  natural?: ReadonlyMap<string, Size>,
  drag?: CollapseDrag,
): { items: LayoutItem[]; hidden: HiddenItem[] } {
  return projectLayoutChildren(store, getPublishedChildren(store, parentId), natural, drag);
}

export function projectLayoutChildren(
  store: Store,
  children: readonly Node[],
  natural?: ReadonlyMap<string, Size>,
  drag?: CollapseDrag,
): { items: LayoutItem[]; hidden: HiddenItem[] } {
  const items: LayoutItem[] = [];
  const hidden: HiddenItem[] = [];
  for (const child of children) {
    if (child.lifecycle.state === 'hidden') {
      const placement = child.membership?.placement;
      hidden.push({ id: child.id, before: items.length, ...(placement ? { placement } : {}) });
    }
    if (child.lifecycle.state !== 'visible') continue;
    items.push(childToLayoutItem(store, child, drag, natural));
  }
  return { items, hidden };
}

/** The part of the tree that changes when a preview's source leaves. */
function previewDeparture(store: Store, source: NodeId, destination?: NodeId) {
  const removed = new Set<NodeId>([source]);
  let parentId = store.getNodeTruth(source)?.membership?.parentId;
  let replacement: { group: Node; survivor: Node } | undefined;
  while (parentId !== undefined && parentId !== destination) {
    const group = store.getNodeTruth(parentId);
    if (!group?.container || !group.membership || store.isLocked(parentId, 'destroy')) break;
    const remaining = group.container.childOrder.filter((id) => !removed.has(id));
    if (remaining.length === 0 && group.container.autoPrune) {
      removed.add(parentId);
      parentId = group.membership.parentId;
      continue;
    }
    const survivor = remaining.length === 1 ? store.getNodeTruth(remaining[0]!) : undefined;
    if (
      survivor &&
      group.container.autoUnsplit &&
      !store.isLocked(parentId, 'dragOut') &&
      !store.isLocked(group.membership.parentId, 'arrange')
    ) {
      replacement = { group, survivor };
    }
    break;
  }
  return { removed, replacement };
}

/** An insertion is drawn in the target only while that target will survive it. */
export function insertionDissolvesTarget(
  store: Store,
  parentId: NodeId,
  sourceId: NodeId,
): boolean {
  const target = store.getNodeTruth(parentId);
  if (!target?.membership || !target.container?.autoUnsplit) return false;
  const [onlyChild] = target.container.childOrder;
  if (
    onlyChild === undefined ||
    onlyChild === sourceId ||
    target.container.childOrder.length !== 1
  ) {
    return false;
  }
  if (
    store.isLocked(parentId, 'destroy') ||
    store.isLocked(parentId, 'dragOut') ||
    store.isLocked(target.membership.parentId, 'arrange')
  ) {
    return false;
  }
  // If the sole incumbent prunes on departure, the source becomes the
  // destination's only child. The destination then hands it up to its parent.
  return previewDeparture(store, sourceId, parentId).removed.has(onlyChild);
}

function projectDropChildren(
  store: Store,
  parentId: NodeId,
  preview: LayoutPreview,
  natural?: ReadonlyMap<string, Size>,
  drag?: CollapseDrag,
) {
  const ontoId = preview.split?.ontoId as NodeId | undefined;
  const sourceId = preview.insertId as NodeId;
  const localMove =
    ontoId === undefined && store.getNodeTruth(sourceId)?.membership?.parentId === parentId;
  const { removed, replacement } = localMove
    ? { removed: new Set<NodeId>(), replacement: undefined }
    : previewDeparture(store, sourceId, ontoId === undefined ? parentId : undefined);
  const children = getPublishedChildren(store, parentId);
  const byId = new Map(children.map((child) => [child.id, child]));
  let order = children.map((child) => child.id).filter((id) => !removed.has(id));
  const pinOf = (id: NodeId) => store.getPinnedIndex(id);
  let replacedSlot: NodeId | undefined;
  const survivorMembership = replacement?.survivor.membership;

  if (replacement?.group.membership?.parentId === parentId && survivorMembership) {
    const { group, survivor } = replacement;
    const placement = { ...survivorMembership.placement };
    delete placement.cell;
    delete placement.size;
    delete placement.share;
    delete placement.span;
    delete placement.page;
    delete placement.pinned;
    byId.set(group.id, {
      ...survivor,
      membership: {
        ...survivorMembership,
        parentId,
        placement: { ...placement, ...group.membership?.placement },
      },
    });
    replacedSlot = group.id;
  }
  const wrapperId = ontoId ?? replacedSlot;
  const pin = wrapperId === undefined ? null : pinOf(wrapperId);
  if (wrapperId !== undefined && pin !== null && order.includes(wrapperId)) {
    const held = Math.min(pin, order.length - 1);
    order = placeRespectingPins(order, wrapperId, held, (id) => {
      const index = pinOf(id);
      return index === held ? null : index;
    });
  } else if (order.length !== children.length) {
    order = preservePinsAfterRemoval(order, pinOf);
  }
  const items: LayoutItem[] = [];
  const hidden: HiddenItem[] = [];
  for (const id of order) {
    const child = byId.get(id);
    if (child?.lifecycle.state === 'hidden') {
      const placement = child.membership?.placement;
      hidden.push({ id: child.id, before: items.length, ...(placement ? { placement } : {}) });
    }
    if (child?.lifecycle.state !== 'visible') continue;
    if (id === ontoId) {
      const { placement } = nodeToLayoutItem(child);
      items.push({ id, ...(placement ? { placement, meta: placement } : {}) });
      continue;
    }
    const losesChild = child.container?.childOrder.some((childId) => removed.has(childId));
    const item = childToLayoutItem(store, child, losesChild ? undefined : drag, natural, removed);
    // The survivor supplies the eventual geometry. The host still renders the
    // current group until the drop is committed.
    item.id = id;
    items.push(item);
  }
  return { items, hidden, removed, children, order };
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
): LayoutResult<NodeId, unknown> {
  const parent = store.getNode(parentId);
  let config = (parent?.container?.config ?? {}) as Record<string, unknown>;
  const split = preview?.split;
  let resolvedPreview = preview;
  if (
    split
      ? !splitStrategy ||
        !parent?.container?.childOrder.includes(split.ontoId as NodeId) ||
        store.getNode(split.ontoId as NodeId)?.lifecycle.state !== 'visible'
      : preview && insertionDissolvesTarget(store, parentId, preview.insertId as NodeId)
  ) {
    resolvedPreview = undefined;
  }
  const drop =
    resolvedPreview && projectDropChildren(store, parentId, resolvedPreview, natural, drag);
  const ordinary = !drop ? projectContainerChildren(store, parentId, natural, drag) : undefined;
  let items = drop?.items ?? ordinary?.items ?? [];
  let hidden = drop?.hidden ?? ordinary?.hidden ?? [];
  let incoming = false;
  let reordered = false;
  if (split && resolvedPreview) {
    const { cell: _cell, ...splitPreview } = resolvedPreview;
    resolvedPreview = splitPreview;
  } else if (resolvedPreview && drop) {
    const { insertId } = resolvedPreview;
    const before = items.findIndex((item) => item.id === insertId);
    const source = store.getNodeTruth(insertId as NodeId);
    if (
      source &&
      source.membership?.parentId !== parentId &&
      before === -1 &&
      !resolvedPreview.insertItem
    ) {
      const insertItem = childToLayoutItem(store, source, drag, natural);
      if (insertItem.placement) delete insertItem.placement.cell;
      resolvedPreview = { ...resolvedPreview, insertItem };
    }
    if (resolvedPreview.reorder === undefined) {
      resolvedPreview = {
        ...resolvedPreview,
        reorder: items.some((item) => item.id === resolvedPreview?.insertId),
      };
    }
    // Resolve the seam against the tree the drop targeted, before removing a
    // group that will prune. Keep the full order until the hidden gaps are set.
    const sourceId = insertId as NodeId;
    const { children, order } = drop;
    const incumbents = children.filter((child) => child.id !== sourceId);
    const original = incumbents.map((child) => child.id);
    const projected = order.filter((id) => id !== sourceId);
    const position = new Map(projected.map((id, index) => [id, index]));
    let slot = projected.length;
    let originalSlot = original.length;
    if (!resolvedPreview.cell && resolvedPreview.insertIndex !== undefined) {
      const visible = incumbents
        .filter((child) => child.lifecycle.state === 'visible')
        .map((child) => child.id);
      originalSlot = orderIndexOfVisibleSeam(visible, original, resolvedPreview.insertIndex);
      const following = original.slice(originalSlot).find((id) => position.has(id));
      if (following !== undefined) slot = position.get(following) ?? slot;
      const beforeSlot = new Set(projected.slice(0, slot));
      const insertIndex = items.filter((item) => beforeSlot.has(item.id as NodeId)).length;
      resolvedPreview = { ...resolvedPreview, insertIndex };
    }
    items = withPreviewItem(items, resolvedPreview);
    let usedInsertOrder = false;
    if (!resolvedPreview.cell && resolvedPreview.insertOrder) {
      const byId = new Map(items.map((item) => [item.id, item]));
      const requested = resolvedPreview.insertOrder.map((id) => id as NodeId);
      const retained = requested.filter((id) => id === sourceId || position.has(id));
      const order =
        retained.length === requested.length
          ? retained
          : preservePinsAfterRemoval(retained, (id) => store.getPinnedIndex(id));
      const ordered = order.flatMap((id) => {
        const item = byId.get(id);
        return item ? [item] : [];
      });
      // A hover can survive a change to the target's child list. Only use
      // its full order while it still accounts for every live layout item.
      if (ordered.length === items.length) {
        items = ordered;
        usedInsertOrder = true;
        resolvedPreview = {
          ...resolvedPreview,
          insertIndex: items.findIndex((item) => item.id === insertId),
        };
        const gaps = new Map<string, number>();
        let visibleBefore = 0;
        for (const id of order) {
          gaps.set(id, visibleBefore);
          if (byId.has(id)) visibleBefore++;
        }
        hidden = hidden.map((item) => ({ ...item, before: gaps.get(item.id) ?? item.before }));
      }
    }
    const after = items.findIndex((item) => item.id === insertId);
    incoming = source?.membership?.parentId !== parentId && before === -1 && after !== -1;
    if (incoming && config.show === 'dropped') {
      config = { ...config, activeId: insertId };
    } else if (typeof config.activeId === 'string' && drop.removed.has(config.activeId as NodeId)) {
      const visible = new Set(items.map(({ id }) => id as NodeId));
      if (incoming) original.splice(originalSlot, 0, sourceId);
      const selection = stackFallback(config, config.activeId as NodeId, original, visible);
      if (selection) {
        config = { ...config };
        if (selection.activeId === undefined) delete config.activeId;
        else config.activeId = selection.activeId;
      }
    }
    reordered = before !== -1 && (before !== after || usedInsertOrder);
    if (!usedInsertOrder && after !== -1 && (!resolvedPreview.cell || before === -1)) {
      hidden = hidden.map((item) => {
        const gap = item.before - Number(before >= 0 && before < item.before);
        return { ...item, before: gap + Number((position.get(item.id as NodeId) ?? -1) >= slot) };
      });
    }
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
  if (!preview?.split) {
    if (resolvedPreview && result.isPreview === undefined) {
      const placed = result.placements.has(resolvedPreview.insertId as NodeId);
      if (incoming) return { ...result, isPreview: placed };
      if (reordered && placed && drop) {
        // Some strategies ignore the tentative order. Only report an inferred
        // same-parent preview once a rendered pane changes position, extent, or depth.
        const { preview: _preview, hidden: _hidden, ...ordinaryInput } = input;
        const baseline = strategy.layout({
          ...ordinaryInput,
          items: drop.items,
          ...(drop.hidden.length > 0 ? { hidden: drop.hidden } : {}),
        });
        if (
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
  const source = store.getNodeTruth(preview.insertId as NodeId);
  const wrap = splitDropWrap(
    store.getNodeTruth(parentId)?.container?.config,
    source?.container?.strategyId,
  );
  const children = [preview.insertId, ontoId].flatMap((id) => {
    if (id === preview.insertId) {
      if (source && wrap) return [{ id, hints: splitWrapperHints(source.hints) }];
      if (preview.insertItem) return [{ ...preview.insertItem, id }];
    }
    const node = store.getNodeTruth(id as NodeId);
    return node ? [childToLayoutItem(store, node, undefined, natural, drop?.removed)] : [];
  });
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
    return runStrategyForContainer(
      store,
      parentId,
      viewport,
      strategy,
      state,
      undefined,
      natural,
      pointer,
      drag,
    );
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
  return { ...result, placements, ...(sticky ? { sticky } : {}), isPreview: true };
}
