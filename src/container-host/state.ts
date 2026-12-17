import { type CollapseDrag, type resolveCollapse, resolveLiveCollapse } from '../collapse.js';
import { checkStrategyConfig } from '../layout/config-check.js';
import { guardChildFilter, layoutItemFor, runStrategyWithOptions } from '../layout-node-adapter.js';
import { type PreviewOutcome, publishedTree } from '../layout-tree.js';
import type {
  LayoutItem,
  LayoutPreview,
  LayoutResult,
  LayoutStrategy,
  Size,
  StrategyRegistry,
} from '../layout-types.js';
import type { ContainerCap, Node, NodeId } from '../node.js';
import { strategyOptions } from '../same-config.js';
import { coreOf } from '../store/core.js';
import { SPLIT_STRATEGY_ID, type Store } from '../store/index.js';
import { containerStateFor } from '../tear.js';
import { trace } from '../trace.js';
import { IDENTITY_VIEW, type View } from '../view.js';
import type { ContainerLayout, PlacementCommit } from './types.js';

export const NO_SCROLL = Object.freeze({ x: 0, y: 0 });

/**
 * Everything a `ContainerHost` knows, in one object the host's modules share.
 * Internal: the class holds it privately and never hands it out. Holds no DOM
 * type — the DOM adapter keeps its observers in `DomBindings`.
 */
export interface HostState {
  readonly store: Store;
  readonly parentId: NodeId;
  readonly registry: StrategyRegistry;
  readonly includeChild: ((node: Node) => boolean) | undefined;
  readonly listeners: Set<() => void>;
  readonly unsubs: Array<() => void>;
  readonly placementControls: Map<NodeId, { commit: PlacementCommit }>;
  readonly natural: Map<string, { w: number; h: number }>;
  /** Per measured child key, how the adapter that measures it lets go. */
  readonly naturalReleases: Map<string, () => void>;
  viewport: { w: number; h: number } | null;
  scroll: Readonly<{ x: number; y: number }>;
  view: View;
  checkedConfig:
    | { strategy: LayoutStrategy<unknown>; config: unknown; options: Record<string, unknown> }
    | undefined;
  preview: LayoutPreview | null;
  pointer: { x: number; y: number } | null;
  drag: CollapseDrag | null;
  collapsed: string;
  cache: ContainerLayout | null;
  cachedChildren: ReadonlySet<NodeId>;
  departureAncestors: readonly Node[];
  promotedPreviewChild: NodeId | undefined;
  dirty: boolean;
  /** A store change is being handled, so listeners are told when it settles. */
  holdingNotices: boolean;
  /** The layout went stale while notices were held. */
  noticeOwed: boolean;
  containerRef: ContainerCap | undefined;
  destroyed: boolean;
}

export function createHostState(
  store: Store,
  parentId: NodeId,
  registry: StrategyRegistry,
  destroyed: boolean,
  includeChild?: (node: Node) => boolean,
): HostState {
  return {
    store,
    parentId,
    registry,
    includeChild: guardChildFilter(store, includeChild),
    listeners: new Set(),
    unsubs: [],
    placementControls: new Map(),
    natural: new Map(),
    naturalReleases: new Map(),
    viewport: null,
    scroll: NO_SCROLL,
    view: IDENTITY_VIEW,
    checkedConfig: undefined,
    preview: null,
    pointer: null,
    drag: null,
    collapsed: '',
    cache: null,
    cachedChildren: new Set(),
    departureAncestors: [],
    promotedPreviewChild: undefined,
    dirty: false,
    holdingNotices: false,
    noticeOwed: false,
    containerRef: undefined,
    destroyed,
  };
}

// Coalesces: a mutation fires a synchronous `node.*` event and then, later,
// the catch-all `store.subscribe`. Notifying once per read is enough — a
// listener already told the layout is stale gains nothing from being told
// again before it looks.
export function invalidate(s: HostState): void {
  if (s.dirty || !s.cache) return;
  s.dirty = true;
  if (s.holdingNotices) s.noticeOwed = true;
  else if (!s.destroyed) for (const fn of s.listeners) fn();
}

/** Run `mark`, leaving the notice it may owe to `payNotice`. */
export function holdNotices(s: HostState, mark: () => void): void {
  s.holdingNotices = true;
  try {
    mark();
  } finally {
    s.holdingNotices = false;
  }
}

export function payNotice(s: HostState): void {
  if (!s.noticeOwed) return;
  s.noticeOwed = false;
  if (!s.destroyed) for (const fn of s.listeners) fn();
}

/** Hand listeners the cached layout with the current scroll and view, without
 *  re-running the strategy — neither moves a placement. */
export function republish(s: HostState): void {
  if (s.cache && !s.dirty) {
    s.cache = { ...s.cache, scroll: s.scroll, view: s.view };
    if (!s.destroyed) for (const fn of s.listeners) fn();
    return;
  }
  invalidate(s);
}

export function visibleItems(
  s: HostState,
  children?: readonly Node[],
  collapse?: typeof resolveCollapse,
): LayoutItem[] {
  const tree = publishedTree(s.store);
  return (children ?? tree.getChildren(s.parentId))
    .filter((child) => tree.stateOf(child) === 'visible' && (s.includeChild?.(child) ?? true))
    .map((child) =>
      layoutItemFor(
        tree,
        child,
        s.drag ?? undefined,
        s.natural,
        undefined,
        undefined,
        undefined,
        collapse,
      ),
    );
}

export function currentState(
  s: HostState,
  strategy: LayoutStrategy<unknown, string, unknown>,
  items: LayoutItem[],
  options: Record<string, unknown>,
): unknown {
  return containerStateFor(s.store, s.parentId, strategy, { items, options });
}

/** Cache validation and options until the strategy or supplied config changes. */
export function hostOptions(
  s: HostState,
  strategy: LayoutStrategy<unknown>,
  config: unknown,
): Record<string, unknown> {
  const cached = s.checkedConfig;
  if (cached?.strategy === strategy && Object.is(cached.config, config)) return cached.options;
  const options = strategyOptions(config);
  s.checkedConfig = { strategy, config, options };
  if (config !== undefined && options !== config) {
    trace('layout', `${strategy.name}: container config is not an options record; using defaults`);
  } else if (strategy.configSpec) {
    for (const problem of checkStrategyConfig(
      strategy.name,
      options,
      strategy.configSpec,
      strategy.configConflicts,
    )) {
      trace('layout', problem);
    }
  }
  return options;
}

/**
 * The trial this host lays its preview out from: on the drop's destination
 * side, its container is the target, the hovered container, or one between.
 * The host keeps its projection for an outcome the store has moved past, and
 * for a drop that creates a container with no registered strategy to lay its
 * children out with.
 */
export function previewOutcomeOf(s: HostState): PreviewOutcome | undefined {
  const outcome = s.preview?.outcome;
  if (!outcome) return undefined;
  const { targetId, hoveredId, reader, version } = outcome;
  if (version !== coreOf(s.store).version) {
    trace('layout', `preview: ${s.parentId} projects, outcome of version ${version} is stale`);
    return undefined;
  }
  if (s.parentId !== targetId && s.parentId !== hoveredId) {
    // Root first, ending at the target.
    const path = reader.getAncestors(targetId);
    const top = path.findIndex((node) => node.id === hoveredId);
    if (top < 0 || !path.slice(top + 1).some((node) => node.id === s.parentId)) return undefined;
  }
  for (const id of outcome.touched) {
    const strategyId = reader.getNode(id)?.container?.strategyId;
    if (strategyId === undefined || s.store.getNodeTruth(id) || s.registry.has(strategyId))
      continue;
    trace('layout', `preview: ${s.parentId} projects, new ${id} has no strategy ${strategyId}`);
    return undefined;
  }
  return outcome;
}

/** The source's ancestor records that can change what departure settles. */
export function previewDepartureAncestors(s: HostState): readonly Node[] {
  const id = s.preview?.insertId as NodeId | undefined;
  if (id === undefined) return [];
  const ancestors = s.store.getAncestorsTruth(id);
  const stop = ancestors.findIndex((node) => node.id === s.parentId);
  return stop < 0 ? ancestors : ancestors.slice(stop + 1);
}

export function incomingLayoutItem(s: HostState, id: NodeId): LayoutItem | undefined {
  const node = s.store.getNodeTruth(id);
  if (!node || node.membership?.parentId === s.parentId) return undefined;
  const item = layoutItemFor(
    publishedTree(s.store),
    node,
    s.drag ?? undefined,
    s.natural,
    undefined,
    s.parentId,
    undefined,
    resolveLiveCollapse,
  );
  if (item.placement) delete item.placement.cell;
  return item;
}

export function runStrategy(
  s: HostState,
  viewport: Size,
  strategy: LayoutStrategy<unknown>,
  state: unknown,
  options: Record<string, unknown>,
  preview?: LayoutPreview,
): LayoutResult<NodeId, unknown> {
  return runStrategyWithOptions(
    publishedTree(s.store),
    s.parentId,
    viewport,
    strategy,
    state,
    options,
    preview,
    s.natural,
    s.pointer ?? undefined,
    s.drag ?? undefined,
    s.registry.get(SPLIT_STRATEGY_ID),
    s.includeChild,
  );
}
