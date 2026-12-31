import {
  containerStrategy,
  drawnContainerState,
  focusHost,
  focusLayoutInputs,
  notedNaturalSizes,
  notedViewport,
} from '../focus/strategy-visibility.js';
import { type LayoutContext, layoutContextOf, layoutRow } from '../layout-node-adapter.js';
import type { LayoutItem, Size, StrategyRegistry } from '../layout-types.js';
import type { Node, NodeId } from '../node.js';
import { strategyOptions } from '../same-config.js';
import type { Store } from '../store/index.js';
import { readTrialSize } from '../store/trial.js';
import type { StoreView } from '../store/view.js';
import type { AnyStrategy } from './types.js';

/** A container's strategy state as its layout would see it: persisted, or seeded. */
export function containerStateFor(
  view: StoreView,
  parentId: NodeId,
  strategy: AnyStrategy,
  seed?: { items: LayoutItem[]; options: Record<string, unknown> },
): unknown {
  const stored = view.getContainerState(parentId);
  const parent = view.getNode(parentId);
  if (!parent) return stored;
  const inputs = focusLayoutInputs(view.store, parent);
  const state = drawnContainerState(
    stored,
    inputs.strategy === strategy ? inputs.noted : undefined,
  );
  if (state !== undefined || !strategy.initialState) return state;
  const items =
    seed?.items ??
    layoutRow(view, parentId, floatLayoutContext(view.store, parent, strategy), {
      readNatural: (read) => readTrialSize(view.store, read),
    }).items;
  const options = seed?.options ?? strategyOptions(parent.container?.config);
  return strategy.initialState(items, options);
}

interface FloatHost {
  registry: StrategyRegistry;
  viewport: () => Size | null;
  natural: () => ReadonlyMap<string, Size>;
  drag: () => LayoutContext['drag'];
  pointer: () => LayoutContext['pointer'];
  /** The rects it draws its children at; undefined before it is measured, and in flow mode. */
  placements: () => ReadonlyMap<NodeId, Size> | undefined;
  includeChild?: ((child: Node) => boolean) | undefined;
  naturalChanged?: (key: string) => void;
}

const floatHosts = new WeakMap<Store, Map<NodeId, Set<FloatHost>>>();

/** @internal A mounted source host may already know an incoming pane's size. The newest host with
 *  a viewport answers first, as it does for the rest of the layout. */
export function naturalSizeFromHosts(store: Store, parentId: NodeId, id: NodeId): Size | undefined {
  let drawn: Size | undefined;
  let unmeasured: Size | undefined;
  for (const host of floatHosts.get(store)?.get(parentId) ?? []) {
    const size = host.natural().get(id);
    if (!size) continue;
    if (host.viewport()) drawn = size;
    else unmeasured = size;
  }
  return drawn ?? unmeasured;
}

type MeasureIn = (parentId: NodeId, id: NodeId) => Size | undefined;

export interface DragMeasurements {
  source: NodeId;
  parentId: NodeId;
  read: (id: NodeId) => Size | undefined;
}

interface MeasurementPreferences {
  /** Active source views in drag order, oldest first. */
  views: DragMeasurements[];
  /** Undefined uses the active views. Null uses ordinary host measurements. */
  scope: DragMeasurements | null | undefined;
}

const dragMeasurements = new WeakMap<Store, MeasurementPreferences>();

function measurementPreferences(store: Store): MeasurementPreferences {
  const existing = dragMeasurements.get(store);
  if (existing) return existing;
  const preferences: MeasurementPreferences = { views: [], scope: undefined };
  dragMeasurements.set(store, preferences);
  return preferences;
}

function releaseEmptyPreferences(store: Store, preferences: MeasurementPreferences): void {
  if (preferences.views.length === 0 && preferences.scope === undefined)
    dragMeasurements.delete(store);
}

/** @internal Prefer the source view’s measurements for the lifetime of its drag. Of two drags
 *  out of one parent, each answers for the pane it carries and the newer for any other. */
export function preferDragMeasurements(store: Store, preferred: DragMeasurements): () => void {
  const preferences = measurementPreferences(store);
  preferences.views.push(preferred);
  return () => {
    if (dragMeasurements.get(store) !== preferences) return;
    preferences.views = preferences.views.filter((entry) => entry !== preferred);
    releaseEmptyPreferences(store, preferences);
  };
}

/** Scope nested layout reads to the drag that owns the probe. */
export function withDragMeasurements<T>(
  store: Store,
  view: DragMeasurements | undefined,
  read: () => T,
): T {
  const preferences = measurementPreferences(store);
  const previous = preferences.scope;
  preferences.scope = view ?? null;
  try {
    return read();
  } finally {
    preferences.scope = previous;
    releaseEmptyPreferences(store, preferences);
  }
}

function dragMeasuredSize(store: Store, parentId: NodeId, id: NodeId): Size | undefined {
  const preferences = dragMeasurements.get(store);
  if (!preferences) return undefined;
  const scoped = preferences.scope;
  if (scoped !== undefined) return scoped?.parentId === parentId ? scoped.read(id) : undefined;
  let newest: Size | undefined;
  for (const entry of preferences.views) {
    const size = entry.parentId === parentId ? entry.read(id) : undefined;
    if (size && entry.source === id) return size;
    newest = size ?? newest;
  }
  return newest;
}

/** @internal What `parentId` last measured `id` at: the caller's own answer, else a mounted host's,
 *  else the one its last headless layout was handed. */
export function measuredSize(
  store: Store,
  parentId: NodeId,
  id: NodeId,
  supplied?: MeasureIn,
): Size | undefined {
  return (
    dragMeasuredSize(store, parentId, id) ?? ordinaryMeasuredSize(store, parentId, id, supplied)
  );
}

/** Measure from the host or caller outside any drag preference. */
export function ordinaryMeasuredSize(
  store: Store,
  parentId: NodeId,
  id: NodeId,
  supplied?: MeasureIn,
): Size | undefined {
  return (
    supplied?.(parentId, id) ??
    naturalSizeFromHosts(store, parentId, id) ??
    notedNaturalSizes(store, parentId)?.get(id)
  );
}

/** @internal `read`, still answering for each of `departing` once an operation removes it from the
 *  container it was measured in. Call it before the operation writes: neither a caller's reader
 *  nor the container's headless layout can find it afterwards. */
export function holdMeasured(
  store: Store,
  departing: readonly { parent: NodeId; id: NodeId }[],
  read: MeasureIn | undefined,
): MeasureIn {
  const held = departing.map(({ parent, id }) => ({
    parent,
    id,
    size: read?.(parent, id) ?? notedNaturalSizes(store, parent)?.get(id),
  }));
  return (parentId, id) =>
    (store.truth.getNode(id)?.membership?.parentId === parentId
      ? undefined
      : held.find((child) => child.parent === parentId && child.id === id)?.size) ??
    read?.(parentId, id);
}

/** @internal Where a mounted, measured host of `parentId` draws its children. */
export function drawnPlacements(
  store: Store,
  parentId: NodeId,
): ReadonlyMap<NodeId, Size> | undefined {
  for (const host of [...(floatHosts.get(store)?.get(parentId) ?? [])].reverse()) {
    const placements = host.placements();
    if (placements) return placements;
  }
  return undefined;
}

const naturalRevisions = new WeakMap<Store, number>();

/** @internal Changes whenever a host's measurement of a child does, which no store version records. */
export function naturalSizeRevision(store: Store): number {
  return naturalRevisions.get(store) ?? 0;
}

/** @internal Invalidate incoming previews that depend on a measurement from another host. */
export function notifyNaturalSizeChange(store: Store, parentId: NodeId, key: string): void {
  naturalRevisions.set(store, naturalSizeRevision(store) + 1);
  const peers = [...(floatHosts.get(store) ?? [])].flatMap(([id, hosts]) =>
    id === parentId ? [] : [...hosts],
  );
  for (const host of peers) host.naturalChanged?.(key);
}

/** Make the live strategy and measurements available to a Store wrap. */
export function registerFloatHost(store: Store, parentId: NodeId, host: FloatHost): () => void {
  let parents = floatHosts.get(store);
  if (!parents) {
    parents = new Map();
    floatHosts.set(store, parents);
  }
  let hosts = parents.get(parentId);
  if (!hosts) {
    hosts = new Set();
    parents.set(parentId, hosts);
  }
  hosts.add(host);
  return () => {
    hosts.delete(host);
    if (hosts.size === 0 && parents.get(parentId) === hosts) parents.delete(parentId);
  };
}

/** The extent a container was last floated into, for a later float with no host to measure.
 *  Its strategy is noted with `noteHeadlessStrategy`, where every lookup reads it. */
export const lastFloat = new WeakMap<
  Node['lifecycle'],
  { isCurrent: () => boolean; strategy: AnyStrategy; viewport: Size | undefined }
>();

export function floatDestinationHost(store: Store, parent: Node, strategy: AnyStrategy) {
  const strategyId = parent.container?.strategyId;
  if (strategyId === undefined) return undefined;
  const hosts = floatHosts.get(store)?.get(parent.id);
  let unmeasured: FloatHost | undefined;
  for (const host of [...(hosts ?? [])].reverse()) {
    if (containerStrategy(store, parent, { drawnBy: host.registry }) !== strategy) continue;
    if (host.viewport()) return host;
    unmeasured ??= host;
  }
  return unmeasured;
}

/** What `parent` is laid out with where `strategy` draws it: every input from the one host that
 *  does, else from whichever renderer owns the container. `supplied` is a caller's own
 *  measurement, for a child that host has not measured. */
export function floatLayoutContext(
  store: Store,
  parent: Node,
  strategy: AnyStrategy,
  supplied?: MeasureIn,
): LayoutContext & { natural: (id: NodeId) => Size | undefined } {
  const host = floatDestinationHost(store, parent, strategy);
  // Read when asked: a later headless layout replaces the sizes the last one was handed.
  const noted = (id: NodeId) => notedNaturalSizes(store, parent.id)?.get(id);
  if (!host) {
    const owner = focusHost(store, parent.id);
    return {
      ...layoutContextOf(store, parent),
      natural: (id) => supplied?.(parent.id, id) ?? owner?.natural().get(id) ?? noted(id),
    };
  }
  return {
    natural: (id) => host.natural().get(id) ?? supplied?.(parent.id, id) ?? noted(id),
    drag: host.drag(),
    includeChild: host.includeChild,
    pointer: host.pointer(),
    registry: host.registry,
  };
}

/** The extent `parent` is laid out in: its mounted host's, its last headless layout's, or the
 *  last float's. */
export function floatViewport(
  store: Store,
  parent: Node,
  strategy: AnyStrategy,
  host: FloatHost | null = floatDestinationHost(store, parent, strategy) ?? null,
): Size | undefined {
  const viewport = host?.viewport() ?? notedViewport(store, parent, strategy);
  if (viewport) return viewport;
  const saved = lastFloat.get(parent.lifecycle);
  if (saved?.strategy === strategy && saved.isCurrent()) return saved.viewport;
}

/** The floating strategy currently responsible for a pane. @internal */
export function floatContext(view: StoreView, id: NodeId, includeBuiltIn = true) {
  const { store } = view;
  const parent = view.getParent(id);
  if (!parent) return undefined;
  const strategy = containerStrategy(store, parent, { includeBuiltIn });
  if (!strategy?.float) return undefined;
  return {
    parent,
    strategy,
    viewport: floatViewport(store, parent, strategy),
    context: floatLayoutContext(store, parent, strategy),
  };
}

/**
 * The nearest container above `id` whose strategy floats children, or null.
 * `id` itself is not considered.
 */
export function floatAncestor(
  store: Store,
  getStrategy: (strategyId: string, node: Node) => AnyStrategy | undefined,
  id: NodeId,
): NodeId | null {
  let cursor = store.truth.getNode(id)?.membership?.parentId;
  while (cursor !== undefined) {
    const node = store.truth.getNode(cursor);
    const strategyId = node?.container?.strategyId;
    if (
      node &&
      node.hints?.render !== 'flow' &&
      strategyId !== undefined &&
      getStrategy(strategyId, node)?.float
    )
      return cursor;
    cursor = node?.membership?.parentId;
  }
  return null;
}
