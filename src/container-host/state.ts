import { type CollapseDrag, resolveCollapse } from '../collapse.js';
import type { DropTrial, DropTrials } from '../drag-engine/accept/outcomes.js';
import { machineIdentity } from '../fsm.js';
import { checkStrategyConfig } from '../layout/config-check.js';
import {
  guardChildFilter,
  type LayoutContext,
  layoutItem,
  layoutRow,
  type RecordNestedAdmission,
  runStrategyWithOptions,
} from '../layout-node-adapter.js';
import type {
  HostPreview,
  LayoutItem,
  LayoutResult,
  LayoutStrategy,
  Size,
  StrategyRegistry,
} from '../layout-types.js';
import { asNodeId, type ContainerCap, type LifecycleCap, type Node, type NodeId } from '../node.js';
import type { PreviewOutcome } from '../preview-outcome.js';
import { strategyOptions } from '../same-config.js';
import type { LayoutPoint, ScrollOffset } from '../space.js';
import { coreOf } from '../store/core.js';
import type { Store } from '../store/index.js';
import type { StateWriteOptions } from '../store/options.js';
import type { StoreView } from '../store/view.js';
import { containerStateFor } from '../tear.js';
import { trace } from '../trace.js';
import { IDENTITY_VIEW, type View, visibleRect } from '../view.js';
import { hasPlacementBindings, placementBinding } from './placement-bindings.js';
import type { ContainerLayout, PlacementCommit } from './types.js';

/** Ownership can advance within the deadband without changing the projected size. */
export class NaturalMeasurement {
  #revision = 0;
  #owner: LifecycleCap | undefined;

  constructor(
    readonly w: number,
    readonly h: number,
  ) {}

  get revision(): number {
    return this.#revision;
  }

  get owner(): LifecycleCap | undefined {
    return this.#owner;
  }

  reported(owner: LifecycleCap | undefined): void {
    this.#revision++;
    this.#owner = owner;
  }
}

/** Keep a sample available to older published or trial views of the same pane. */
class NaturalMeasurements extends Map<string, NaturalMeasurement> {
  #byOwner = new WeakMap<object, NaturalMeasurement>();
  #generation = 0;

  get generation(): number {
    return this.#generation;
  }

  constructor(private readonly store: Store) {
    super();
  }

  override get(key: string, pane?: Node): NaturalMeasurement | undefined {
    const latest = this.stored(key);
    if (!pane && !latest?.owner) return latest;
    const owner = (pane ?? this.store.truth.getNode(asNodeId(key)))?.lifecycle;
    if (latest && (!latest.owner || latest.owner === owner)) return latest;
    return owner && this.#byOwner.get(machineIdentity(owner));
  }

  stored(key: string): NaturalMeasurement | undefined {
    return super.get(key);
  }

  override set(key: string, measurement: NaturalMeasurement): this {
    if (measurement.owner) this.#byOwner.set(measurement.owner, measurement);
    return super.set(key, measurement);
  }

  override delete(key: string, owner?: LifecycleCap): boolean {
    if (owner) this.#byOwner.delete(owner);
    return super.delete(key);
  }

  override clear(): void {
    this.#generation++;
    this.#byOwner = new WeakMap();
    super.clear();
  }
}

export const NO_SCROLL = Object.freeze({ x: 0, y: 0 }) as ScrollOffset;

/**
 * Everything a `ContainerHost` knows, in one object the host's modules share.
 * Internal: the class holds it privately and never hands it out. Holds no DOM
 * type — the DOM adapter keeps its observers in `DomBindings`.
 */
export interface HostState {
  readonly store: Store;
  readonly parentId: NodeId;
  readonly registry: StrategyRegistry;
  stateWrites?: { normal: StateWriteOptions; forced: StateWriteOptions };
  /** Top-level admission last sent to layout input readers. */
  admittedChildren?: NodeId[];
  nestedAdmissions?:
    | Map<StoreView, Map<NodeId, Map<(node: Node) => boolean, readonly NodeId[]>>>
    | undefined;
  readonly includeChild: ((node: Node) => boolean) | undefined;
  readonly listeners: HostListeners;
  readonly inputListeners: HostListeners;
  /** Replaced by `inputsChanged`, so a reader outside the host can tell its copy is old. */
  inputs: object;
  unsubs: Array<() => void>;
  readonly placementControls: Map<NodeId, { commit: PlacementCommit }>;
  readonly controlsForLayout: Pick<ReadonlySet<NodeId>, 'has'>;
  readonly natural: NaturalMeasurements;
  /** Per measured child key, how the adapter that measures it lets go. */
  readonly naturalReleases: Map<string, () => void>;
  viewport: { w: number; h: number } | null;
  scroll: ScrollOffset;
  /** The frame the content scrolls in, in the space `scroll` is in. */
  clip: Size | null;
  view: View;
  checkedConfig:
    | { strategy: LayoutStrategy<unknown>; config: unknown; options: Record<string, unknown> }
    | undefined;
  preview: HostPreview | null;
  /** Trials of a hand-set preview's drop, made on first use. */
  handTrials: DropTrials | undefined;
  handTrial: DropTrial | undefined;
  handPreflightCurrent: (() => boolean) | undefined;
  attemptedOutcome: PreviewOutcome | undefined;
  previewReadsVisible: boolean;
  /** The trial the last layout showed its preview from, if it showed one. */
  shownOutcome: PreviewOutcome | undefined;
  pointer: LayoutPoint | null;
  drag: CollapseDrag | null;
  laidOut: string | (() => string) | undefined;
  cache: ContainerLayout | null;
  cacheUnderSuspension: boolean;
  collapseUnchecked: boolean;
  cachedChildren: ReadonlySet<NodeId>;
  dirty: boolean;
  /** A store change is being handled, so listeners are told when it settles. */
  holdingNotices: boolean;
  /** The layout went stale while notices were held. */
  noticeOwed: boolean;
  inputNoticeOwed: boolean;
  containerRef: ContainerCap | undefined;
  destroyed: boolean;
  placementControlsClosed: boolean;
}

export function createHostState(
  store: Store,
  parentId: NodeId,
  registry: StrategyRegistry,
  destroyed: boolean,
  includeChild?: (node: Node) => boolean,
): HostState {
  const placementControls = new Map<NodeId, { commit: PlacementCommit }>();
  return {
    store,
    parentId,
    registry,
    includeChild: guardChildFilter(store, includeChild),
    listeners: new Map(),
    inputListeners: new Map(),
    inputs: {},
    unsubs: [],
    placementControls,
    controlsForLayout: {
      has: (id) => placementControls.has(id) || placementBinding(store, parentId, id) !== undefined,
    },
    natural: new NaturalMeasurements(store),
    naturalReleases: new Map(),
    viewport: null,
    scroll: NO_SCROLL,
    clip: null,
    view: IDENTITY_VIEW,
    checkedConfig: undefined,
    preview: null,
    handTrials: undefined,
    handTrial: undefined,
    handPreflightCurrent: undefined,
    attemptedOutcome: undefined,
    previewReadsVisible: false,
    shownOutcome: undefined,
    pointer: null,
    drag: null,
    laidOut: undefined,
    cache: null,
    cacheUnderSuspension: false,
    collapseUnchecked: false,
    cachedChildren: new Set(),
    dirty: false,
    holdingNotices: false,
    noticeOwed: false,
    inputNoticeOwed: false,
    containerRef: undefined,
    destroyed,
    placementControlsClosed: false,
  };
}

type HostListeners = Map<() => void, { listener: () => void }>;

export function subscribeListener(listeners: HostListeners, listener: () => void): () => void {
  const registration = listeners.get(listener) ?? { listener };
  listeners.set(listener, registration);
  return () => {
    if (listeners.get(listener) === registration) listeners.delete(listener);
  };
}

export function notifyListeners(s: HostState, listeners: HostListeners): void {
  if (s.destroyed || listeners.size === 0) return;
  if (listeners.size === 1) {
    listeners.keys().next().value?.();
    return;
  }
  for (const registration of [...listeners.values()]) {
    if (listeners.get(registration.listener) === registration) registration.listener();
  }
}

// Coalesces: a mutation fires a synchronous `node.*` event and then, later,
// the catch-all `store.subscribe`. Notifying once per read is enough — a
// listener already told the layout is stale gains nothing from being told
// again before it looks.
export function invalidate(s: HostState): void {
  if (!s.cache) return;
  if (s.dirty) {
    payNotice(s);
    return;
  }
  s.dirty = true;
  if (s.holdingNotices) s.noticeOwed = true;
  else notifyListeners(s, s.listeners);
}

/** The viewport, a natural size, or the pointer changed. Unlike `invalidate`, this
 *  reaches a reader whether or not anyone has read the layout. */
export function inputsChanged(s: HostState): void {
  s.inputs = {};
  const core = coreOf(s.store);
  if (!core.trial) core.publisher.layoutInputsChanged(s.parentId);
  invalidate(s);
  if (s.holdingNotices) s.inputNoticeOwed = true;
  else notifyListeners(s, s.inputListeners);
}

/** Run `mark`, leaving the notice it may owe to `payNotice`. */
export function holdNotices(s: HostState, mark: () => void): void {
  const wasHolding = s.holdingNotices;
  s.holdingNotices = true;
  try {
    mark();
  } finally {
    s.holdingNotices = wasHolding;
  }
}

export function payNotice(s: HostState): void {
  if (s.holdingNotices) return;
  const { noticeOwed, inputNoticeOwed } = s;
  s.noticeOwed = false;
  s.inputNoticeOwed = false;
  if (noticeOwed) notifyListeners(s, s.listeners);
  if (inputNoticeOwed) notifyListeners(s, s.inputListeners);
}

/** Hand listeners the cached layout with the current scroll and view, without
 *  re-running the strategy — neither moves a placement. */
export function republish(s: HostState): void {
  if (s.cache && !s.dirty) {
    const { scroll, view, viewport, clip } = s;
    s.cache = { ...s.cache, visible: visibleRect(scroll, view, viewport, clip), view };
    if (s.holdingNotices) s.noticeOwed = true;
    else notifyListeners(s, s.listeners);
    return;
  }
  invalidate(s);
}

/** What this host lays its children out with. */
export function contextOf(s: HostState): LayoutContext {
  const strategyId = s.store.truth.getNode(s.parentId)?.container?.strategyId;
  return {
    ...(s.placementControls.size || hasPlacementBindings(s.store)
      ? { placementControls: { parent: s.parentId, children: s.controlsForLayout } }
      : {}),
    natural: s.natural,
    drag: s.drag ?? undefined,
    includeChild: s.includeChild,
    pointer: s.pointer ?? undefined,
    registry: s.registry,
    strategy: strategyId === undefined ? undefined : s.registry.get(strategyId),
  };
}

export function hostRow(
  s: HostState,
  view: StoreView,
  recordNestedAdmission?: RecordNestedAdmission,
) {
  return layoutRow(view, s.parentId, contextOf(s), { recordNestedAdmission });
}

/** Record the filters that actually affect size limits or resize locks in this layout. */
export function recordNestedAdmissions(s: HostState): RecordNestedAdmission {
  s.nestedAdmissions = undefined;
  return (tree, id, include, admitted) => {
    s.nestedAdmissions ??= new Map();
    let byContainer = s.nestedAdmissions.get(tree);
    if (!byContainer) {
      byContainer = new Map();
      s.nestedAdmissions.set(tree, byContainer);
    }
    let byFilter = byContainer.get(id);
    if (!byFilter) {
      byFilter = new Map();
      byContainer.set(id, byFilter);
    }
    byFilter.set(include, admitted);
  };
}

export function currentState(
  s: HostState,
  strategy: LayoutStrategy<unknown, string, unknown>,
  items: LayoutItem[],
  options: Record<string, unknown>,
): unknown {
  return containerStateFor(s.store.truth, s.parentId, strategy, { items, options });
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

export function incomingLayoutItem(
  s: HostState,
  view: StoreView,
  id: NodeId,
): LayoutItem | undefined {
  const source = view.getNode(id);
  const node = source ?? s.store.truth.getNode(id);
  if (!node) return undefined;
  const projection = source ? view : s.store.truth;
  const item = layoutItem(projection, node, contextOf(s), {
    parentId: s.parentId,
    // A prospective arrival needs live occupancy, even while its geometry is held.
    ...(source && s.store.collapsePolicy
      ? {
          collapse: (input) => resolveCollapse(input.id === id ? s.store.truth : projection, input),
        }
      : {}),
  });
  if (item.placement) delete item.placement.cell;
  return item;
}

export function runStrategy(
  s: HostState,
  viewport: Size,
  strategy: LayoutStrategy<unknown>,
  state: unknown,
  options: Record<string, unknown>,
): LayoutResult<NodeId, unknown> {
  return runStrategyWithOptions(
    s.store.published,
    s.parentId,
    viewport,
    strategy,
    state,
    options,
    contextOf(s),
  );
}

/** Report a changed admission even while the cached layout is stale. */
export function refreshAdmission(s: HostState): void {
  const { includeChild, admittedChildren } = s;
  if (!includeChild || !admittedChildren) return;
  let index = 0;
  let changed: NodeId[] | undefined;
  for (const child of s.store.published.getChildren(s.parentId)) {
    if (!includeChild(child)) continue;
    if (!changed && admittedChildren[index] !== child.id)
      changed = admittedChildren.slice(0, index);
    changed?.push(child.id);
    index++;
  }
  if (!changed && index === admittedChildren.length) return;
  s.admittedChildren = changed ?? admittedChildren.slice(0, index);
  inputsChanged(s);
}

export function filterChanged(s: HostState): boolean {
  if (s.dirty) return false;
  const { nestedAdmissions } = s;
  if (nestedAdmissions) {
    for (const [tree, containers] of nestedAdmissions) {
      for (const [id, filters] of containers) {
        const children = tree.getChildren(id);
        for (const [include, admitted] of filters) {
          let index = 0;
          for (const child of children) {
            if (
              tree.stateOf(child.lifecycle) === 'visible' &&
              include(child) &&
              admitted[index++] !== child.id
            )
              return true;
          }
          if (index !== admitted.length) return true;
        }
      }
    }
  }
  return false;
}
