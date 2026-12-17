import { splitDockingFrom } from '../dnd/DragEngine/tree.js';
import { insertionDissolvesTarget, projectDeparture } from '../drop-departure.js';
import {
  previewFilterChild,
  previewIncomingPin,
  projectContainerChildren,
  withPreviewNaturalSize,
} from '../layout-node-adapter.js';
import { type PreviewOutcome, publishedTree } from '../layout-tree.js';
import type {
  Affordance,
  LayoutPreview,
  LayoutResult,
  PlacedRect,
  Size,
  StickyInset,
} from '../layout-types.js';
import type { NodeId } from '../node.js';
import { strategyStateFor } from '../strategy-state.js';
import { dockedWrapperHints } from '../tear.js';
import { trace } from '../trace.js';
import { IDENTITY_VIEW } from '../view.js';
import { collapseKey } from './inputs.js';
import { previewLayout } from './outcome-preview.js';
import { affectsResizeLocked } from './placement.js';
import {
  type HostState,
  hostOptions,
  incomingLayoutItem,
  NO_SCROLL,
  previewDepartureAncestors,
  previewOutcomeOf,
  runStrategy,
} from './state.js';
import type { ContainerLayout } from './types.js';

const emptyLayout = (): ContainerLayout => ({
  placements: new Map(),
  affordances: [],
  unplaced: [],
  viewport: null,
  isPreview: false,
  mode: 'placed',
  scroll: NO_SCROLL,
  view: IDENTITY_VIEW,
});

/**
 * Suppress affordances the lock forbids so a gutter the user can see but
 * not drag never renders. Complements the dispatch guard, which also covers
 * a custom affordance renderer bypassing this path.
 */
function permitted(s: HostState, affordances: Affordance[]): Affordance[] {
  return s.store.isLocked(s.parentId, 'arrange')
    ? []
    : affordances.filter((a) => !affectsResizeLocked(s.store, a.affects));
}

export function compute(s: HostState): ContainerLayout {
  s.collapsed = collapseKey(s);
  s.departureAncestors = previewDepartureAncestors(s);
  s.promotedPreviewChild = undefined;
  s.cachedChildren = new Set(s.store.getChildrenTruth(s.parentId).map((c) => c.id));
  const node = s.store.getNode(s.parentId);
  const container = node?.container;
  const viewport = s.viewport;
  // A flow container needs no measurement or strategy result.
  const isFlow = node?.hints?.render === 'flow';
  const strategy =
    container && viewport && !isFlow ? s.registry.get(container.strategyId) : undefined;
  if (!container || !viewport || !strategy) {
    return {
      ...emptyLayout(),
      viewport,
      mode: container && isFlow ? 'flow' : 'placed',
      scroll: s.scroll,
      view: s.view,
    };
  }
  const outcome = previewOutcomeOf(s);
  if (outcome) return fromOutcome(s, outcome, viewport);
  const options = hostOptions(s, strategy, container.config);
  const tree = publishedTree(s.store);

  // A consumer strategy is never handed the trial.
  const request = s.preview && withoutOutcome(s.preview);
  const sourceId = request?.insertId as NodeId | undefined;
  const source = sourceId === undefined ? undefined : s.store.getNodeTruth(sourceId);
  const projected =
    request &&
    (!source ||
      (source.lifecycle.state === 'visible' &&
        (request.split ||
          !s.includeChild ||
          s.includeChild(previewFilterChild(tree, source, s.parentId, request)))))
      ? request
      : undefined;
  const departure =
    projected &&
    sourceId !== undefined &&
    source?.membership &&
    source.membership.parentId !== s.parentId
      ? projectDeparture(s.store, sourceId, s.parentId)
      : undefined;
  if (departure?.replacement?.group.membership?.parentId === s.parentId) {
    s.promotedPreviewChild = departure.replacement.survivor.id;
  }
  const promotedFrom = departure?.replacement?.group.membership?.parentId;
  const changesChildren =
    departure &&
    (promotedFrom === s.parentId ||
      container.childOrder.some(
        (id) =>
          departure.removed.has(id) ||
          (s.store.collapsePolicy &&
            (promotedFrom === id ||
              s.store
                .getNode(id)
                ?.container?.childOrder.some((child) => departure.removed.has(child)))),
      ));
  let incoming = projected?.insertItem;
  if (projected && sourceId !== undefined) {
    if (projected.split) {
      const world = {
        store: s.store,
        getStrategy: (strategyId: string) => s.registry.get(strategyId),
      };
      const from = splitDockingFrom(world, sourceId, s.parentId);
      if (from) {
        const hints = dockedWrapperHints(s.store, sourceId, from);
        incoming = { id: sourceId, ...(hints ? { hints } : {}) };
      }
    } else if (incoming === undefined && source && source.lifecycle.state !== 'destroyed') {
      incoming = incomingLayoutItem(s, source.id);
    }
  }
  let preview =
    projected &&
    withPreviewNaturalSize(
      tree,
      s.parentId,
      incoming ? { ...projected, insertItem: incoming } : projected,
      s.natural,
    );
  // A cell changes membership placement, never the requested child order.
  if (preview?.cell && preview.insertOrder) {
    const { insertOrder: _order, ...cellPreview } = preview;
    preview = cellPreview;
  }
  const { items, hidden } = projectContainerChildren(
    tree,
    s.parentId,
    s.natural,
    s.drag ?? undefined,
    s.includeChild,
  );
  const state = strategyStateFor(container, strategy, items, options);
  if (
    preview &&
    !preview.split &&
    !preview.insertOrder &&
    (preview.insertItem !== undefined || (source && source.lifecycle.state !== 'destroyed')) &&
    !changesChildren &&
    // A cell-based filter may admit a local child it currently does not draw.
    !(preview.cell && s.includeChild && source?.membership?.parentId === s.parentId) &&
    strategy.getDropPreview &&
    // An insertion around held slots can reorder several incumbents. Fast
    // hooks receive one splice index, so use the complete order projection.
    (preview.cell || !container.childOrder.some((id) => s.store.getPinnedIndex(id) !== null)) &&
    !insertionDissolvesTarget(s.store, s.parentId, preview.insertId as NodeId)
  ) {
    // A cell drop patches an existing child in place and appends an arrival.
    const from = preview.cell ? items.findIndex((item) => item.id === preview.insertId) : -1;
    let insertIndex = preview.cell ? (from < 0 ? undefined : from) : preview.insertIndex;
    if (!preview.cell && insertIndex !== undefined && s.includeChild) {
      // Incoming seam indices count every visible child. The renderer's
      // fast preview receives only the items this host actually draws.
      insertIndex = tree
        .getChildren(s.parentId)
        .filter((child) => child.id !== preview.insertId && tree.stateOf(child) === 'visible')
        .slice(0, insertIndex)
        .filter(s.includeChild).length;
    }
    const insertItem =
      preview.insertItem && previewIncomingPin(tree, s.parentId, preview, preview.insertItem);
    const fast = strategy.getDropPreview({
      items,
      ...(hidden.length ? { hidden } : {}),
      container: viewport,
      options,
      insertId: preview.insertId,
      insertIndex,
      cursor: preview.cursor,
      state,
      ...(preview.reorder !== undefined ? { reorder: preview.reorder } : {}),
      ...(insertItem ? { insertItem } : {}),
      ...(preview.cell ? { cell: preview.cell } : {}),
      ...(s.pointer ? { pointer: s.pointer } : {}),
    });
    if (fast) {
      const out: ContainerLayout = {
        placements: fast.placements as Map<NodeId, PlacedRect>,
        affordances: permitted(s, fast.affordances ?? []),
        unplaced: (fast.unplaced ?? []) as NodeId[],
        viewport,
        isPreview: fast.accepted,
        mode: 'placed',
        scroll: s.scroll,
        view: s.view,
      };
      if (fast.overflow) out.overflow = fast.overflow;
      if (fast.channels) out.channels = fast.channels as Map<NodeId, Record<string, number>>;
      if (fast.channelRects) out.channelRects = fast.channelRects;
      if (fast.sticky) out.sticky = fast.sticky as Map<NodeId, StickyInset>;
      return out;
    }
  }

  const result = runStrategy(s, viewport, strategy, state, options, preview ?? undefined);
  return layoutOf(s, result, viewport, result.isPreview ?? false);
}

function withoutOutcome({ outcome: _outcome, ...preview }: LayoutPreview): LayoutPreview {
  return preview;
}

/** The layout a drop's trial leaves this host, with the sample's cursor for its marker. */
function fromOutcome(s: HostState, outcome: PreviewOutcome, viewport: Size): ContainerLayout {
  const { insertId, cursor } = s.preview!;
  trace('layout', `preview: ${s.parentId} from the outcome of ${insertId} → ${outcome.targetId}`);
  const result = previewLayout(s.store, outcome, {
    sourceId: insertId as NodeId,
    parentId: s.parentId,
    viewport,
    registry: s.registry,
    natural: s.natural,
    preview: { insertId, cursor },
    ...(s.includeChild ? { includeChild: s.includeChild } : {}),
    ...(s.drag ? { drag: s.drag } : {}),
    ...(s.pointer ? { pointer: s.pointer } : {}),
  });
  // A strategy handed no preview has no verdict; the drop shows here when the source is drawn.
  const shown = result.isPreview ?? result.placements.has(insertId as NodeId);
  return layoutOf(s, result, viewport, shown);
}

function layoutOf(
  s: HostState,
  result: LayoutResult<NodeId, unknown>,
  viewport: Size,
  isPreview: boolean,
): ContainerLayout {
  const out: ContainerLayout = {
    placements: result.placements,
    affordances: permitted(s, result.affordances),
    unplaced: result.unplaced ?? [],
    viewport,
    isPreview,
    mode: 'placed',
    scroll: s.scroll,
    view: s.view,
  };
  if (result.overflow) out.overflow = result.overflow;
  if (result.channels) out.channels = result.channels as Map<NodeId, Record<string, number>>;
  if (result.channelRects) out.channelRects = result.channelRects;
  if (result.sticky) out.sticky = result.sticky as Map<NodeId, StickyInset>;
  return out;
}
