import { checkStrategyConfig } from '../layout/config-check.js';
import { splitPreviewPlacements } from '../layout/split-preview.js';
import { childToLayoutItem } from '../layout-node-adapter.js';
import type {
  Affordance,
  LayoutPreview,
  LayoutStrategy,
  PlacedRect,
  StickyInset,
} from '../layout-types.js';
import type { NodeId } from '../node.js';
import { SPLIT_STRATEGY_ID } from '../store/index.js';
import { trace } from '../trace.js';
import { IDENTITY_VIEW } from '../view.js';
import { collapseKey } from './inputs.js';
import { affectsResizeLocked } from './placement.js';
import {
  currentState,
  type HostState,
  incomingLayoutItem,
  NO_SCROLL,
  runStrategy,
  visibleItems,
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
 * Replace the onto-child's slot with the two halves the prospective split
 * would produce. Mutates `placements` and reports whether it could: a
 * registry with no split strategy, or an onto-child the parent did not
 * place, leaves the un-split layout alone rather than a half-applied one.
 */
function applySplitPreview(
  s: HostState,
  placements: Map<NodeId, PlacedRect>,
  sourceId: string,
  split: NonNullable<LayoutPreview['split']>,
): boolean {
  const slot = placements.get(split.ontoId as NodeId);
  if (!slot) {
    trace('layout', `split preview: ${split.ontoId} unplaced, showing the un-split layout`);
    return false;
  }
  const strategy = s.registry.get(SPLIT_STRATEGY_ID);
  if (!strategy) {
    trace('layout', `split preview: no '${SPLIT_STRATEGY_ID}' strategy registered`);
    return false;
  }
  const children = [sourceId, split.ontoId].flatMap((id) => {
    const node = s.store.getNodeTruth(id as NodeId);
    return node ? [childToLayoutItem(s.store, node, s.drag ?? undefined, s.natural)] : [];
  });
  const halves = splitPreviewPlacements(
    slot,
    sourceId,
    split,
    strategy as LayoutStrategy<never, string, unknown>,
    children,
  );
  if (!halves) return false;
  for (const [id, rect] of halves) placements.set(id as NodeId, rect);
  trace('layout', `split preview: ${sourceId} into ${split.ontoId} ${split.axis}/${split.edge}`);
  return true;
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
  s.cachedChildren = new Set(s.store.getChildren(s.parentId).map((c) => c.id));
  const node = s.store.getNodeTruth(s.parentId);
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

  const projected = s.preview;
  const incoming =
    projected && !projected.split
      ? (projected.insertItem ?? incomingLayoutItem(s, projected.insertId as NodeId))
      : undefined;
  const preview = projected && incoming ? { ...projected, insertItem: incoming } : projected;
  const items = visibleItems(s);
  const options = (container.config ?? {}) as Record<string, unknown>;
  const state = currentState(s, strategy, items, options);
  if (preview && !preview.split && strategy.getDropPreview) {
    // A cell drop patches an existing child in place and appends an arrival.
    const from = preview.cell ? items.findIndex((item) => item.id === preview.insertId) : -1;
    const insertIndex = preview.cell ? (from < 0 ? undefined : from) : preview.insertIndex;
    const fast = strategy.getDropPreview({
      items,
      container: viewport,
      options,
      insertId: preview.insertId,
      insertIndex,
      cursor: preview.cursor,
      state,
      ...(preview.reorder !== undefined ? { reorder: preview.reorder } : {}),
      ...(preview.insertItem ? { insertItem: preview.insertItem } : {}),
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

  let result = runStrategy(s, viewport, strategy, state, preview ?? undefined);
  const split = preview?.split
    ? applySplitPreview(s, result.placements, preview.insertId, preview.split)
    : true;
  if (!split) result = runStrategy(s, viewport, strategy, state);
  const out: ContainerLayout = {
    placements: result.placements,
    affordances: permitted(s, result.affordances),
    unplaced: result.unplaced ?? [],
    viewport,
    isPreview: preview?.split ? split : (result.isPreview ?? false),
    mode: 'placed',
    scroll: s.scroll,
    view: s.view,
  };
  if (result.overflow) out.overflow = result.overflow;
  if (result.channels) out.channels = result.channels;
  if (result.sticky) out.sticky = result.sticky;
  return out;
}
