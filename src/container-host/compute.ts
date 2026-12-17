import { DropTrials } from '../dnd/DragEngine/accept/outcomes.js';
import { projectContainerChildren } from '../layout-node-adapter.js';
import { publishedTree } from '../layout-tree.js';
import type { Affordance, LayoutResult, Size, StickyInset } from '../layout-types.js';
import type { NodeId } from '../node.js';
import { strategyStateFor } from '../strategy-state.js';
import { trace } from '../trace.js';
import { IDENTITY_VIEW } from '../view.js';
import { collapseKey } from './inputs.js';
import { type PreviewRun, runPreview } from './outcome-preview.js';
import { affectsResizeLocked } from './placement.js';
import { type HostState, hostOptions, NO_SCROLL, runStrategy } from './state.js';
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
  s.cachedChildren = new Set(s.store.getChildrenTruth(s.parentId).map((c) => c.id));
  const node = s.store.getNode(s.parentId);
  const container = node?.container;
  const viewport = s.viewport;
  // A flow container needs no measurement or strategy result.
  const isFlow = node?.hints?.render === 'flow';
  const strategy =
    container && viewport && !isFlow ? s.registry.get(container.strategyId) : undefined;
  const run = strategy && viewport && runHostPreview(s, viewport);
  s.shownOutcome = run?.outcome;
  s.collapsed = collapseKey(s);
  if (!container || !viewport || !strategy) {
    return {
      ...emptyLayout(),
      viewport,
      mode: container && isFlow ? 'flow' : 'placed',
      scroll: s.scroll,
      view: s.view,
    };
  }
  if (run) {
    const { insertId } = s.preview!;
    // A strategy handed no preview has no verdict; the drop shows here when the source is drawn.
    const shown = run.result.isPreview ?? run.result.placements.has(insertId as NodeId);
    return layoutOf(s, run.result, viewport, shown);
  }
  const options = hostOptions(s, strategy, container.config);
  const { items } = projectContainerChildren(
    publishedTree(s.store),
    s.parentId,
    s.natural,
    s.drag ?? undefined,
    s.includeChild,
  );
  const state = strategyStateFor(container, strategy, items, options);
  if (s.preview) trace('layout', `preview: ${s.parentId} has no outcome to lay out`);
  return layoutOf(s, runStrategy(s, viewport, strategy, state, options), viewport, false);
}

/** Lay this host's preview out from its drop's trial, running one for a preview set by hand. */
function runHostPreview(s: HostState, viewport: Size): PreviewRun | undefined {
  const { preview } = s;
  if (!preview) return undefined;
  return runPreview(
    s.store,
    s.parentId,
    preview,
    {
      viewport,
      registry: s.registry,
      natural: s.natural,
      ...(s.includeChild ? { includeChild: s.includeChild } : {}),
      ...(s.drag ? { drag: s.drag } : {}),
      ...(s.pointer ? { pointer: s.pointer } : {}),
    },
    () => (s.handTrials ??= new DropTrials(s.store)),
  );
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
  if (result.unplacedMeasureWidths) out.unplacedMeasureWidths = result.unplacedMeasureWidths;
  if (result.channels) out.channels = result.channels as Map<NodeId, Record<string, number>>;
  if (result.channelRects) out.channelRects = result.channelRects;
  if (result.sticky) out.sticky = result.sticky as Map<NodeId, StickyInset>;
  return out;
}
