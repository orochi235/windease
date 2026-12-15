import { splitDockingFrom } from '../dnd/DragEngine/tree.js';
import { projectDeparture } from '../drop-departure.js';
import { checkStrategyConfig } from '../layout/config-check.js';
import { placementOf } from '../layout/placement-of.js';
import {
  getPublishedChildren,
  insertionDissolvesTarget,
  previewIncomingPin,
  projectContainerChildren,
  withPreviewNaturalSize,
} from '../layout-node-adapter.js';
import type { Affordance, LayoutStrategy, PlacedRect, StickyInset } from '../layout-types.js';
import type { NodeId } from '../node.js';
import { dockedWrapperHints } from '../tear.js';
import { trace } from '../trace.js';
import { IDENTITY_VIEW } from '../view.js';
import { collapseKey } from './inputs.js';
import { affectsResizeLocked } from './placement.js';
import {
  type HostState,
  incomingLayoutItem,
  NO_SCROLL,
  previewDepartureAncestors,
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

/** Report config problems once per distinct config, not once per layout —
 *  `compute` runs on every viewport change and every store notification. */
function checkConfig(
  s: HostState,
  strategy: LayoutStrategy<unknown, string, unknown>,
  config: unknown,
): void {
  if (s.checkedConfig?.strategy === strategy && s.checkedConfig.config === config) return;
  s.checkedConfig = { strategy, config };
  if (!strategy.configSpec) return;
  for (const problem of checkStrategyConfig(
    strategy.name,
    config,
    strategy.configSpec,
    strategy.configConflicts,
  )) {
    trace('layout', problem);
  }
}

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
  checkConfig(s, strategy, container.config);

  const sourceId = s.preview?.insertId as NodeId | undefined;
  const source = sourceId === undefined ? undefined : s.store.getNodeTruth(sourceId);
  const projected =
    source &&
    (source.lifecycle.state !== 'visible' ||
      (!s.preview?.split &&
        source.membership?.parentId === s.parentId &&
        s.includeChild &&
        !s.includeChild(source)))
      ? undefined
      : s.preview;
  const departure =
    sourceId !== undefined && source?.membership && source.membership.parentId !== s.parentId
      ? projectDeparture(s.store, sourceId, s.parentId)
      : undefined;
  const changesChildren =
    departure &&
    (departure.replacement?.group.membership?.parentId === s.parentId ||
      container.childOrder.some(
        (id) =>
          departure.removed.has(id) ||
          (s.store.collapsePolicy &&
            s.store
              .getNode(id)
              ?.container?.childOrder.some((child) => departure.removed.has(child))),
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
  const preview =
    projected &&
    withPreviewNaturalSize(
      s.store,
      s.parentId,
      incoming ? { ...projected, insertItem: incoming } : projected,
      s.natural,
    );
  const { items, hidden } = projectContainerChildren(
    s.store,
    s.parentId,
    s.natural,
    s.drag ?? undefined,
    s.includeChild,
  );
  const options = (container.config ?? {}) as Record<string, unknown>;
  const state =
    container.state === undefined ? strategy.initialState?.(items, options) : container.state;
  if (
    preview &&
    !preview.split &&
    !preview.insertOrder &&
    (preview.insertItem !== undefined || (source && source.lifecycle.state !== 'destroyed')) &&
    !changesChildren &&
    strategy.getDropPreview &&
    // An insertion around held slots can reorder several incumbents. Fast
    // hooks receive one splice index, so use the complete order projection.
    (preview.cell ||
      (!items.some(
        (item) => item.id !== preview.insertId && typeof placementOf(item).pinned === 'number',
      ) &&
        !hidden.some((item) => typeof item.placement?.pinned === 'number'))) &&
    !insertionDissolvesTarget(s.store, s.parentId, preview.insertId as NodeId)
  ) {
    // A cell drop patches an existing child in place and appends an arrival.
    const from = preview.cell ? items.findIndex((item) => item.id === preview.insertId) : -1;
    let insertIndex = preview.cell ? (from < 0 ? undefined : from) : preview.insertIndex;
    if (!preview.cell && insertIndex !== undefined && s.includeChild) {
      // Incoming seam indices count every visible child. The renderer's
      // fast preview receives only the items this host actually draws.
      insertIndex = getPublishedChildren(s.store, s.parentId)
        .filter((child) => child.id !== preview.insertId && child.lifecycle.state === 'visible')
        .slice(0, insertIndex)
        .filter(s.includeChild).length;
    }
    const insertItem =
      preview.insertItem && previewIncomingPin(s.store, s.parentId, preview, preview.insertItem);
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
      if (fast.sticky) out.sticky = fast.sticky as Map<NodeId, StickyInset>;
      return out;
    }
  }

  const result = runStrategy(s, viewport, strategy, state, preview ?? undefined);
  const out: ContainerLayout = {
    placements: result.placements,
    affordances: permitted(s, result.affordances),
    unplaced: result.unplaced ?? [],
    viewport,
    isPreview: result.isPreview ?? false,
    mode: 'placed',
    scroll: s.scroll,
    view: s.view,
  };
  if (result.overflow) out.overflow = result.overflow;
  if (result.channels) out.channels = result.channels;
  if (result.sticky) out.sticky = result.sticky;
  return out;
}
