import { DropTrials } from '../drag-engine/accept/outcomes.js';
import type { Affordance, LayoutResult, Size, StickyInset } from '../layout-types.js';
import type { NodeId } from '../node.js';
import { coreOf } from '../store/core.js';
import { strategyStateFor } from '../strategy-state.js';
import { trace } from '../trace.js';
import { IDENTITY_VIEW, visibleRect } from '../view.js';
import { projectedRows, recollapse, rowKey } from './inputs.js';
import { type PreviewRun, runPreview } from './outcome-preview.js';
import { affectsResizeLocked } from './placement.js';
import {
  contextOf,
  type HostState,
  holdNotices,
  hostOptions,
  hostRow,
  recordNestedAdmissions,
  runStrategy,
} from './state.js';
import type { ContainerLayout } from './types.js';

const NOTHING_VISIBLE = Object.freeze({ x: 0, y: 0, w: 0, h: 0 });

const emptyLayout = (): ContainerLayout => ({
  placements: new Map(),
  affordances: [],
  unplaced: [],
  viewport: null,
  isPreview: false,
  mode: 'placed',
  visible: NOTHING_VISIBLE,
  view: IDENTITY_VIEW,
});

/**
 * Suppress affordances the lock forbids so a gutter the user can see but
 * not drag never renders. Complements the dispatch guard, which also covers
 * a custom affordance renderer bypassing this path.
 */
function permitted(s: HostState, affordances: Affordance[]): Affordance[] {
  return s.store.truth.isLocked(s.parentId, 'arrange')
    ? []
    : affordances.filter((a) => !affectsResizeLocked(s.store, a.affects));
}

export function compute(s: HostState): ContainerLayout {
  s.nestedAdmissions = undefined;
  s.cachedChildren = new Set(s.store.truth.getChildren(s.parentId).map((c) => c.id));
  const node = s.store.published.getNode(s.parentId);
  const container = node?.container;
  const viewport = s.viewport;
  // A flow container needs no measurement or strategy result.
  const isFlow = node?.hints?.render === 'flow';
  const strategy =
    container && viewport && !isFlow ? s.registry.get(container.strategyId) : undefined;
  s.handTrial = undefined;
  s.handPreflightCurrent = undefined;
  s.attemptedOutcome = undefined;
  s.previewReadsVisible = false;
  const run = strategy && viewport && runHostPreview(s, viewport);
  s.shownOutcome = run?.outcome;
  s.laidOut = s.store.collapsePolicy ? projectedRows(s) : undefined;
  if (!container || !viewport || !strategy) {
    return {
      ...emptyLayout(),
      viewport,
      mode: container && isFlow ? 'flow' : 'placed',
      visible: visibleRect(s.scroll, s.view, viewport, s.clip),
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
  const { items } = hostRow(s, s.store.published, recordNestedAdmissions(s));
  s.laidOut ??= s.attemptedOutcome ? projectedRows(s) : () => JSON.stringify([rowKey(items)]);
  const state = strategyStateFor(container, strategy, items, options);
  if (s.preview) trace('layout', `preview: ${s.parentId} has no outcome to lay out`);
  return layoutOf(s, runStrategy(s, viewport, strategy, state, options), viewport, false);
}

/** The cached layout, recomputed if it is stale. A trial's layout is never cached. */
export function currentLayout(s: HostState): ContainerLayout {
  const { trial, locksSuspended } = coreOf(s.store);
  if (trial) return compute({ ...s, preview: null, handTrials: undefined });
  if (s.collapseUnchecked) {
    s.collapseUnchecked = false;
    holdNotices(s, () => recollapse(s));
  }
  const suspended = locksSuspended !== 0;
  if (
    s.cache &&
    !s.dirty &&
    s.cacheUnderSuspension === suspended &&
    (!s.preview ||
      ((s.handPreflightCurrent?.() ?? true) &&
        (!s.handTrial || s.handTrials?.inputsCurrent(s.handTrial))))
  )
    return s.cache;
  if (s.includeChild && !s.admittedChildren) {
    s.admittedChildren = [];
    for (const child of s.store.published.getChildren(s.parentId)) {
      if (s.includeChild(child)) s.admittedChildren.push(child.id);
    }
  }
  s.cache = compute(s);
  s.cacheUnderSuspension = suspended;
  s.dirty = false;
  return s.cache;
}

/** The layout with no drop preview displacing its children. */
export function undisplacedLayout(s: HostState): ContainerLayout {
  return s.preview ? compute({ ...s, preview: null }) : currentLayout(s);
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
      rendererContext: contextOf(s),
      visible: visibleRect(s.scroll, s.view, viewport, s.clip),
      onStickyWrapper: () => {
        s.previewReadsVisible = true;
      },
      registry: s.registry,
      natural: s.natural,
      ...(s.includeChild ? { includeChild: s.includeChild } : {}),
      ...(s.drag ? { drag: s.drag } : {}),
      ...(s.pointer ? { pointer: s.pointer } : {}),
    },
    () => (s.handTrials ??= new DropTrials(s.store)),
    s.inputs,
    (trial) => {
      s.handTrial = trial;
    },
    (outcome) => {
      s.attemptedOutcome = outcome;
    },
    (stillCurrent) => {
      s.handPreflightCurrent = stillCurrent;
    },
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
    visible: visibleRect(s.scroll, s.view, viewport, s.clip),
    view: s.view,
  };
  if (result.overflow) out.overflow = result.overflow;
  if (result.unplacedMeasureWidths) out.unplacedMeasureWidths = result.unplacedMeasureWidths;
  if (result.pageMembers) out.pageMembers = result.pageMembers;
  if (result.gridFlow) out.gridFlow = result.gridFlow;
  if (result.channels) out.channels = result.channels as Map<NodeId, Record<string, number>>;
  if (result.channelRects) out.channelRects = result.channelRects;
  if (result.sticky) out.sticky = result.sticky as Map<NodeId, StickyInset>;
  return out;
}
