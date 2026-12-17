import { type CollapseDrag, resolveLiveCollapse } from './collapse.js';
import {
  CapabilityMissingError,
  CycleError,
  InvariantViolationError,
  LockedError,
} from './errors.js';
import {
  FLOAT_SIZE_RECORD,
  type FloatSizeRecord,
  PRIVATE_FLOAT_SIZE_RECORD,
  readFloatSizeRecord,
} from './layout/float-size-record.js';
import { itemSize, tearSizeOf } from './layout/item-place.js';
import { nodeToLayoutItem } from './layout-node-adapter.js';
import type { LayoutItem, LayoutStrategy, Size, StrategyRegistry } from './layout-types.js';
import type { Node, NodeHints, NodeId } from './node.js';
import { strategyOptions } from './same-config.js';
import { replacementSizingHints } from './split-fit.js';
import { captureContainerStrategy } from './store/container.js';
import { coreOf } from './store/core.js';
import type { MutateOptions, Store } from './store/index.js';
import { APPLY_DOCK_METADATA } from './store/options.js';
import { writeIdentity } from './store/write.js';
import { trace } from './trace.js';

type AnyStrategy = LayoutStrategy<unknown, string, unknown>;

/** A container's strategy state as its layout would see it: persisted, or seeded. */
export function containerStateFor(
  store: Store,
  parentId: NodeId,
  strategy: AnyStrategy,
  seed?: { items: LayoutItem[]; options: Record<string, unknown> },
): unknown {
  const persisted = store.getContainerState(parentId);
  if (persisted !== undefined || !strategy.initialState) return persisted;
  const items =
    seed?.items ??
    projectFloatItems(store, store.getChildrenTruth(parentId), (id) =>
      naturalSizeFromHosts(store, parentId, id),
    );
  const options = seed?.options ?? strategyOptions(store.getNodeTruth(parentId)?.container?.config);
  return strategy.initialState(items, options);
}

function projectFloatItems(
  store: Store,
  children: readonly Node[],
  naturalSizeOf?: (id: NodeId) => Size | undefined,
  drag?: CollapseDrag,
): LayoutItem[] {
  return children
    .filter((child) => child.lifecycle.state === 'visible')
    .map((child) => {
      const item = nodeToLayoutItem(child);
      const collapse = resolveLiveCollapse({ store, id: child.id, ...(drag ? { drag } : {}) });
      if (collapse) item.collapse = collapse;
      const natural = child.hints?.sizing ? naturalSizeOf?.(child.id) : undefined;
      if (natural) item.natural = { ...natural };
      return item;
    });
}

interface FloatHost {
  registry: StrategyRegistry;
  viewport: () => Size | null;
  natural: () => ReadonlyMap<string, Size>;
  includeChild?: ((child: Node) => boolean) | undefined;
  naturalChanged?: (key: string) => void;
}

const floatHosts = new WeakMap<Store, Map<NodeId, Set<FloatHost>>>();

/** @internal A mounted source host may already know an incoming pane's size. */
export function naturalSizeFromHosts(store: Store, parentId: NodeId, id: NodeId): Size | undefined {
  const hosts = floatHosts.get(store)?.get(parentId);
  for (const host of [...(hosts ?? [])].reverse()) {
    const size = host.natural().get(id);
    if (size) return size;
  }
}

/** @internal Invalidate incoming previews that depend on a measurement from another host. */
export function notifyNaturalSizeChange(store: Store, parentId: NodeId, key: string): void {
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

/** The strategy an attached host will use to settle a cross-container arrival. */
export function hostedLandStrategy(store: Store, parentId: NodeId): AnyStrategy | undefined {
  const parent = store.getNodeTruth(parentId);
  const strategyId = parent?.container?.strategyId;
  if (strategyId === undefined || parent?.hints?.render === 'flow') return undefined;
  for (const host of floatHosts.get(store)?.get(parentId) ?? []) {
    const strategy = host.registry.get(strategyId);
    if (strategy?.land) return strategy;
  }
  return undefined;
}

const lastFloat = new WeakMap<
  Node['lifecycle'],
  { isCurrent: () => boolean; strategy: AnyStrategy; viewport: Size | undefined }
>();

function floatDestinationHost(store: Store, parent: Node, strategy: AnyStrategy) {
  const strategyId = parent.container?.strategyId;
  if (strategyId === undefined) return undefined;
  const hosts = floatHosts.get(store)?.get(parent.id);
  let unmeasured: FloatHost | undefined;
  for (const host of [...(hosts ?? [])].reverse()) {
    if (host.registry.get(strategyId) !== strategy) continue;
    if (host.viewport()) return host;
    unmeasured ??= host;
  }
  return unmeasured;
}

function floatViewport(store: Store, parentId: NodeId, strategy: AnyStrategy): Size | undefined {
  const parent = store.getNodeTruth(parentId);
  if (!parent?.container) return undefined;
  const viewport = floatDestinationHost(store, parent, strategy)?.viewport();
  if (viewport) return viewport;
  const saved = lastFloat.get(parent.lifecycle);
  if (saved?.strategy === strategy && saved.isCurrent()) return saved.viewport;
}

/** The floating strategy currently responsible for a pane. @internal */
export function floatContext(store: Store, id: NodeId) {
  const parent = store.getParentTruth(id);
  const cap = parent?.container;
  if (!parent || !cap || parent.hints?.render === 'flow') return undefined;
  const hosts = floatHosts.get(store)?.get(parent.id);
  let unmeasured: { strategy: AnyStrategy; host: FloatHost } | undefined;
  for (const host of [...(hosts ?? [])].reverse()) {
    const strategy = host.registry.get(cap.strategyId);
    if (!strategy?.float) continue;
    const viewport = host.viewport();
    if (viewport) return { parent, strategy, viewport, natural: host.natural() };
    unmeasured ??= { strategy, host };
  }
  const saved = lastFloat.get(parent.lifecycle);
  if (unmeasured) {
    const { strategy, host } = unmeasured;
    const viewport = saved?.strategy === strategy && saved.isCurrent() ? saved.viewport : undefined;
    return { parent, strategy, viewport, natural: host.natural() };
  }
  if (saved?.isCurrent()) {
    return { parent, strategy: saved.strategy, viewport: saved.viewport, natural: undefined };
  }
  return undefined;
}

/**
 * The nearest container above `id` whose strategy floats children, or null.
 * `id` itself is not considered.
 */
export function floatAncestor(
  store: Store,
  getStrategy: (strategyId: string) => AnyStrategy | undefined,
  id: NodeId,
): NodeId | null {
  let cursor = store.getNodeTruth(id)?.membership?.parentId;
  while (cursor !== undefined) {
    const node = store.getNodeTruth(cursor);
    const strategyId = node?.container?.strategyId;
    if (
      node?.hints?.render !== 'flow' &&
      strategyId !== undefined &&
      getStrategy(strategyId)?.float
    )
      return cursor;
    cursor = node?.membership?.parentId;
  }
  return null;
}

/** Where a floated child goes and how big it is. */
export interface FloatInput {
  /** Top-left corner, relative to the container. */
  at: { x: number; y: number };
  /** Written to `hints.preferredSize`, which both floating and desktop read. */
  size?: Size;
  container?: Size;
  items?: LayoutItem[];
  /** @internal Use current host measurements when projecting the destination's children. */
  naturalSizeOf?: (id: NodeId) => Size | undefined;
  /** @internal The active drag used by the destination collapse policy. */
  drag?: CollapseDrag;
  /** The previous parent's strategy, so a transfer releases its old state. */
  from?: AnyStrategy;
}

/** Prepare release before mutating and apply it to whatever source state survives the move. */
function prepareRelease(
  store: Store,
  id: NodeId,
  source: NodeId | undefined,
  destination: NodeId,
  strategy: AnyStrategy | undefined,
  opts: MutateOptions | undefined,
): (() => void) | undefined {
  const hook = strategy?.float;
  const release = hook?.release;
  if (source === undefined || source === destination || !strategy || !release) return undefined;
  const isCurrent = captureContainerStrategy(store, source);
  const before = store.getContainerState(source);
  const state = containerStateFor(store, source, strategy);
  const released = release.call(hook, { id, state });
  return () => {
    if (!isCurrent()) return;
    const remaining = store.getContainerState(source);
    let next = released === state ? before : released;
    if (remaining !== before) {
      if (remaining === undefined) return;
      try {
        next = release.call(hook, { id, state: remaining });
      } catch (error) {
        trace(
          'store',
          `float release: could not update ${source} after ${id} left`,
          error instanceof Error ? error.message : error,
        );
        return;
      }
    }
    // Removing a departed position is bookkeeping independent of arrange locks.
    if (next !== remaining && isCurrent()) {
      store.setContainerState(source, next, { ...opts, force: true });
    }
  };
}

/**
 * Move `id` into `parentId` as a floating child with its top-left corner at
 * `at`. `strategy` is `parentId`'s, and must carry a `float` hook: that hook
 * decides where the position lives (placement `x`/`y` for desktop, container
 * state for floating).
 *
 * Validates before it mutates, then runs as one transaction, so a history
 * bracketed on `transaction.begin` / `end` records one undo step.
 */
export function floatNode(
  store: Store,
  strategy: AnyStrategy,
  id: NodeId,
  parentId: NodeId,
  input: FloatInput,
  opts?: MutateOptions,
): void {
  const node = store.getNodeTruth(id);
  if (!node?.membership) throw new CapabilityMissingError(id, 'membership', 'floatNode');
  const parent = store.getNodeTruth(parentId);
  if (!parent?.container) throw new CapabilityMissingError(parentId, 'container', 'floatNode');
  if (!strategy.float) {
    throw new InvariantViolationError(
      'strategy-cannot-float',
      `strategy ${strategy.name} of ${parentId} does not float children`,
      { id, parentId },
    );
  }
  if (id === parentId || store.getAncestorsTruth(parentId).some((a) => a.id === id)) {
    throw new CycleError(id, parentId);
  }
  const sourceId = node.membership.parentId;
  if (opts?.force !== true) {
    const guards: [NodeId, 'move' | 'accept' | 'dragOut' | 'arrange'][] = [
      [id, 'move'],
      [parentId, 'accept'],
      [parentId, 'arrange'],
      [sourceId, 'dragOut'],
    ];
    for (const [gid, axis] of guards) {
      if (store.isLocked(gid, axis)) throw new LockedError(gid, axis, 'floatNode');
    }
  }
  // The pane's own permissions, before its locks stop applying to the steps below.
  const projected = projectFloatDestination(
    store,
    strategy,
    parentId,
    store.getChildrenTruth(parentId),
    input,
  );
  const { patch: planned } = evaluateFloatPlacement(
    store,
    strategy,
    id,
    parentId,
    input,
    projected,
  );
  store.assertPlacementPatch(id, planned, opts);
  const release = prepareRelease(store, id, sourceId, parentId, input.from, opts);
  const isCurrent = captureContainerStrategy(store, parentId);
  const viewport = input.container ?? floatViewport(store, parentId, strategy);

  store.transact(() => {
    const admitted = { ...opts, force: true };
    const move = {
      ...admitted,
      [APPLY_DOCK_METADATA]: () => {
        // Evaluated again: leaving one parent for another can reorder the panes already here.
        const residents = store
          .getChildrenTruth(parentId)
          .filter((child) => sourceId === parentId || child.id !== id);
        const { patch, state } = evaluateFloatPlacement(
          store,
          strategy,
          id,
          parentId,
          input,
          projectFloatDestination(store, strategy, parentId, residents, input),
          sourceId,
        );
        store.assertPlacementPatch(id, patch, opts);
        if (Object.keys(patch).length > 0) store.patchPlacement(id, patch, admitted);
        if (input.size) store.setHints(id, { preferredSize: input.size });
        if (state !== undefined) store.setContainerState(parentId, state, admitted);
      },
    };
    store.moveNode(id, parentId, undefined, move);
    release?.();
    if (isCurrent()) {
      writeIdentity(coreOf(store), lastFloat, parent.lifecycle, { isCurrent, strategy, viewport });
    }
  }, 'floatNode');
  trace(
    'store',
    `float: ${id} → ${parentId} at (${input.at.x}, ${input.at.y})${input.size ? ` ${input.size.w}x${input.size.h}` : ''}`,
  );
}

/** The placement and state the floating hook would write, without mutation. */
export function floatPlacementFor(
  store: Store,
  strategy: AnyStrategy,
  id: NodeId,
  parentId: NodeId,
  input: FloatInput,
): { patch: Record<string, unknown>; state?: unknown } {
  const projected = projectFloatDestination(
    store,
    strategy,
    parentId,
    store.getChildrenTruth(parentId),
    input,
  );
  return evaluateFloatPlacement(store, strategy, id, parentId, input, projected);
}

function projectFloatDestination(
  store: Store,
  strategy: AnyStrategy,
  parentId: NodeId,
  children: readonly Node[],
  input: FloatInput,
): LayoutItem[] {
  const parent = store.getNodeTruth(parentId);
  const host = parent && floatDestinationHost(store, parent, strategy);
  const measured = (id: NodeId) =>
    input.naturalSizeOf?.(id) ?? naturalSizeFromHosts(store, parentId, id);
  const residents = host?.includeChild ? children.filter(host.includeChild) : children;
  return projectFloatItems(store, residents, measured, input.drag);
}

function evaluateFloatPlacement(
  store: Store,
  strategy: AnyStrategy,
  id: NodeId,
  parentId: NodeId,
  input: FloatInput,
  projected: LayoutItem[],
  originalParent = store.getNodeTruth(id)?.membership?.parentId,
): { patch: Record<string, unknown>; state?: unknown } {
  const options = strategyOptions(store.getNodeTruth(parentId)?.container?.config);
  const node = store.getNodeTruth(id);
  const incumbent = projected.find((item) => item.id === id);
  const items = input.items ?? projected.filter((item) => item !== incumbent);
  const state = containerStateFor(store, parentId, strategy, {
    items: input.items ?? projected,
    options,
  });
  const container = input.container ?? floatViewport(store, parentId, strategy);
  const arriving = node && nodeToLayoutItem(node);
  if (arriving && node?.hints?.sizing && originalParent !== undefined) {
    const natural = naturalSizeFromHosts(store, originalParent, id);
    if (natural) arriving.natural = { ...natural };
  }
  const placed = strategy.float?.place({
    id,
    at: input.at,
    ...(input.size ? { size: input.size } : {}),
    state,
    options,
    items,
    ...(arriving
      ? originalParent === parentId
        ? { incumbent: incumbent ?? arriving }
        : { incoming: arriving }
      : {}),
    ...(container ? { container } : {}),
  });

  if (!placed) return { patch: {} };
  const placement = node?.membership?.placement ?? {};
  const current = node?.hints?.preferredSize;
  const saved = readFloatSizeRecord(placement);
  const oldRecord = saved?.record;
  const prior =
    oldRecord && sameSize(current, oldRecord.wrote) ? oldRecord.prior : (current ?? null);
  const oldFloatKeys = originalParent !== parentId ? (input.from?.float?.keys ?? []) : [];
  const currentPlacementSize =
    !oldRecord && oldFloatKeys.includes('size') ? undefined : placement.size;
  const priorPlacementSize = currentPlacementSize ?? oldRecord?.priorPlacementSize;
  const record: FloatSizeRecord | undefined = input.size
    ? {
        wrote: input.size,
        prior,
        ...(priorPlacementSize !== undefined ? { priorPlacementSize } : {}),
      }
    : undefined;
  const recordKey =
    saved?.key ??
    (Object.hasOwn(placement, FLOAT_SIZE_RECORD) ||
    Object.hasOwn(placed.placement, FLOAT_SIZE_RECORD)
      ? PRIVATE_FLOAT_SIZE_RECORD
      : FLOAT_SIZE_RECORD);
  if (
    record &&
    !saved &&
    (Object.hasOwn(placement, recordKey) || Object.hasOwn(placed.placement, recordKey))
  ) {
    throw new InvariantViolationError(
      'float-size-record-reserved',
      `floatNode: placement field ${recordKey} is reserved for floating size metadata`,
      { id, key: recordKey },
    );
  }
  const sourceCleanup = Object.fromEntries(
    oldFloatKeys
      .filter((key) => Object.hasOwn(placement, key) && !Object.hasOwn(placed.placement, key))
      .map((key) => [key, undefined]),
  );
  const patch = record
    ? {
        ...sourceCleanup,
        ...placed.placement,
        ...('size' in placed.placement || 'size' in placement ? { size: undefined } : {}),
        [recordKey]: record,
      }
    : { ...sourceCleanup, ...placed.placement };
  return { patch, state: placed.state };
}

/** The same placement and preferred-size cleanup used by dockNode. */
export function dockPlacementFor(
  store: Store,
  id: NodeId,
  from?: AnyStrategy,
): { patch: Record<string, unknown>; record: FloatSizeRecord | undefined } {
  const hook = from?.float;
  const placement = store.getNodeTruth(id)?.membership?.placement ?? {};
  const patch: Record<string, unknown> = {};
  const saved = hook ? readFloatSizeRecord(placement) : undefined;
  for (const key of hook?.keys ?? []) {
    // A sized tear cleared the former placement size. Any current size was
    // written later and comes along when docking.
    if (key in placement && !(key === 'size' && saved && placement.size !== undefined)) {
      patch[key] = undefined;
    }
  }
  if (saved) {
    patch[saved.key] = undefined;
    if (placement.size === undefined && saved.record.priorPlacementSize !== undefined) {
      patch.size = saved.record.priorPlacementSize;
    }
  }
  return { patch, record: saved?.record };
}

function carriesFloat(keys: readonly string[], placement: Readonly<Record<string, unknown>>) {
  return (
    readFloatSizeRecord(placement) !== undefined ||
    keys.some((key) => key !== 'page' && Object.hasOwn(placement, key))
  );
}

function wrapSize(incumbent: LayoutItem, position?: Size): Size | undefined {
  return (
    tearSizeOf(incumbent) ??
    itemSize(incumbent) ??
    (position ? { w: position.w, h: position.h } : undefined)
  );
}

function replacementFloatRecord(
  store: Store,
  pane: Node,
  strategy: AnyStrategy,
  incumbent: LayoutItem,
): FloatSizeRecord | undefined {
  const explicit = tearSizeOf(incumbent);
  if (!explicit) return undefined;
  const restored = { ...pane, hints: dockedWrapperHints(store, pane.id, strategy) ?? {} };
  return { wrote: explicit, prior: replacementSizingHints(store, restored)?.preferredSize ?? null };
}

/** Replace the original pane's size record with the wrapper's own metadata. */
export function applyFloatWrapperRecord(
  placement: Record<string, unknown>,
  recordKey: string | undefined,
  wrapperRecord: FloatSizeRecord | undefined,
): void {
  if (recordKey) delete placement[recordKey];
  if (wrapperRecord) {
    const key = Object.hasOwn(placement, PRIVATE_FLOAT_SIZE_RECORD)
      ? FLOAT_SIZE_RECORD
      : PRIVATE_FLOAT_SIZE_RECORD;
    placement[key] = wrapperRecord;
  }
}

const floatWrapLayouts = new WeakMap<
  Node['lifecycle'],
  {
    container: Node['container'];
    strategy: AnyStrategy;
    viewport: Size;
    children: readonly Node[];
    items: readonly LayoutItem[];
    placements: ReturnType<AnyStrategy['layout']>['placements'];
  }
>();

function floatWrapPlacements(
  parent: Node,
  strategy: AnyStrategy,
  viewport: Size,
  children: readonly Node[],
  items: LayoutItem[],
  options: Record<string, unknown>,
  state: unknown,
) {
  const cached = floatWrapLayouts.get(parent.lifecycle);
  const matching =
    cached &&
    cached.container === parent.container &&
    cached.strategy === strategy &&
    cached.viewport.w === viewport.w &&
    cached.viewport.h === viewport.h &&
    cached.children.length === children.length &&
    children.every((child, index) => child === cached.children[index]) &&
    cached.items.length === items.length &&
    items.every((item, index) => {
      const previous = cached.items[index];
      return (
        previous?.id === item.id &&
        previous.natural?.w === item.natural?.w &&
        previous.natural?.h === item.natural?.h &&
        previous.collapse?.extent === item.collapse?.extent
      );
    });
  if (matching) return cached.placements;

  const placements = strategy.layout({ items, options, container: viewport, state }).placements;
  floatWrapLayouts.set(parent.lifecycle, {
    container: parent.container,
    strategy,
    viewport: { ...viewport },
    children,
    items,
    placements,
  });
  return placements;
}

/** The outer placement and size adjustments shared with drag acceptance. */
export function floatWrapProjection(store: Store, ontoId: NodeId, getWrapperId?: () => NodeId) {
  const pane = store.getNodeTruth(ontoId);
  const context = floatContext(store, ontoId);
  const hook = context?.strategy.float;
  if (!pane || !context || !hook) return undefined;
  const placement = pane.membership?.placement ?? {};
  const recordKey = readFloatSizeRecord(placement)?.key;
  const { parent, strategy, viewport, natural } = context;
  const incumbent =
    projectFloatItems(store, [pane], (id) => natural?.get(id))[0] ?? nodeToLayoutItem(pane);
  const options = strategyOptions(parent.container?.config);
  const explicit = carriesFloat(hook.keys, placement);
  const record = {
    recordKey,
    wrapperRecord: replacementFloatRecord(store, pane, strategy, incumbent),
  };
  if (hook.replace) {
    return {
      ...record,
      size:
        explicit || (hook.floats?.(incumbent, options) ?? true) ? wrapSize(incumbent) : undefined,
      patch: undefined,
    };
  }
  const children = store.getChildrenTruth(parent.id);
  const items = projectFloatItems(store, children, (id) => natural?.get(id));
  const state = containerStateFor(store, parent.id, strategy, { items, options });
  const slot = prepareFloatSlot(
    strategy,
    hook,
    incumbent,
    viewport,
    items,
    options,
    state,
    explicit,
    (at, container) =>
      floatWrapPlacements(parent, strategy, container, children, items, options, at),
  );
  return {
    ...record,
    size: explicit || slot?.position ? wrapSize(incumbent, slot?.position) : undefined,
    patch:
      slot?.position && getWrapperId ? slot.place(getWrapperId(), state)?.placement : undefined,
  };
}

/** The location and placement of an incumbent handled through release and place. */
function prepareFloatSlot(
  strategy: AnyStrategy,
  hook: NonNullable<AnyStrategy['float']>,
  incumbent: LayoutItem,
  viewport: Size | undefined,
  items: LayoutItem[],
  options: Record<string, unknown>,
  seeded: unknown,
  explicit: boolean,
  placements = (state: unknown, container: Size) =>
    strategy.layout({ items, options, container, state }).placements,
) {
  if (!viewport || hook.replace) return;
  const ontoId = incumbent.id;
  const release = (state: unknown) => (hook.release ? hook.release({ id: ontoId, state }) : state);
  const released = release(seeded);
  const implicit = hook.hasImplicitPosition?.(incumbent, options);
  if (!implicit && (!hook.release || (!explicit && released === seeded))) return;
  const locate = (state: unknown) => placements(state, viewport).get(ontoId);
  const position = locate(seeded);
  if (!position) return;
  const residents = items.filter((item) => item.id !== ontoId);
  return {
    position,
    place(wrapperId: NodeId, state: unknown) {
      const at = state === seeded ? position : locate(state);
      if (!at) return;
      return hook.place({
        id: wrapperId,
        at,
        state: state === seeded ? released : release(state),
        size: itemSize(incumbent) ?? { w: at.w, h: at.h },
        incumbent,
        options,
        items: residents,
        container: viewport,
      });
    },
  };
}

function wrapDock(store: Store, id: NodeId, clearSplitSizes: boolean) {
  const from = floatContext(store, id);
  const hook = from?.strategy.float;
  const pane = store.getNodeTruth(id);
  const placement = pane?.membership?.placement;
  if (!from || !hook || !pane || !placement) return undefined;
  const options = strategyOptions(from.parent.container?.config);
  if (
    !carriesFloat(hook.keys, placement) &&
    hook.floats?.(nodeToLayoutItem(pane), options) === false
  ) {
    return undefined;
  }
  const { record, patch } = dockPlacementFor(store, id, from.strategy);
  if (clearSplitSizes) delete patch.size;
  return { from, record, patch };
}

/** The same pane-local float cleanup a split commits before laying out its children. */
export function splitDockProjection(store: Store, id: NodeId) {
  const dock = wrapDock(store, id, true);
  if (!dock) return undefined;
  return { hints: dockedWrapperHints(store, id, dock.from.strategy), patch: dock.patch };
}

/** Validate pane-local float cleanup before the replacement can write it. */
export function assertFloatWrapPlacement(
  store: Store,
  id: NodeId,
  clearSplitSizes: boolean,
  opts?: MutateOptions,
): void {
  const dock = wrapDock(store, id, clearSplitSizes);
  if (dock) store.assertPlacementPatch(id, dock.patch, opts);
}

/** Move a floating parent's slot to its wrapper and clear pane-local float metadata. */
export function prepareFloatWrap(
  store: Store,
  sourceId: NodeId,
  ontoId: NodeId,
  wrapperId: NodeId,
  clearSplitSizes: boolean,
  sourceDocked = false,
) {
  const pane = store.getNodeTruth(ontoId);
  const context = floatContext(store, ontoId);
  const hook = context?.strategy.float;
  const placement = pane?.membership?.placement ?? {};
  const record = readFloatSizeRecord(placement);
  let size: Size | undefined;
  let wrapperRecord: FloatSizeRecord | undefined;
  let replaceSlot: (() => void) | undefined;
  if (pane && context && hook) {
    const { parent, strategy, viewport, natural } = context;
    const isCurrent = captureContainerStrategy(store, parent.id);
    const options = strategyOptions(parent.container?.config);
    const items = projectFloatItems(store, store.getChildrenTruth(parent.id), (id) =>
      natural?.get(id),
    );
    const incumbent = items.find((item) => item.id === ontoId) ?? nodeToLayoutItem(pane);
    const previous = store.getContainerState(parent.id);
    const seeded = containerStateFor(store, parent.id, strategy, { items, options });
    const hasFloat = carriesFloat(hook.keys, placement);
    const slot = prepareFloatSlot(
      strategy,
      hook,
      incumbent,
      viewport,
      items,
      options,
      seeded,
      hasFloat,
    );
    const moveSlot = (state: unknown) => {
      if (hook.replace) {
        const next = hook.replace({ id: wrapperId, incumbent, state, options });
        return next === undefined ? undefined : { state: next, placement: undefined };
      }
      return slot?.place(wrapperId, state);
    };
    const next = moveSlot(seeded);
    const hasImplicitSlot = hook.replace && (hook.floats?.(incumbent, options) ?? true);
    if (hasFloat || hasImplicitSlot || next !== undefined) {
      size = wrapSize(incumbent, slot?.position);
      wrapperRecord = replacementFloatRecord(store, pane, strategy, incumbent);
      if (next) {
        if (next.placement) store.assertPlacementPatch(ontoId, next.placement, { force: true });
        replaceSlot = () => {
          if (!isCurrent()) return;
          const last = store.getContainerState(parent.id);
          const moved =
            last === previous
              ? next
              : moveSlot(last === undefined ? strategy.initialState?.(items, options) : last);
          if (!moved || !isCurrent()) return;
          if (moved.placement && Object.keys(moved.placement).length > 0) {
            store.patchPlacement(wrapperId, moved.placement, { force: true });
          }
          if (moved.state !== undefined && moved.state !== last && isCurrent()) {
            store.setContainerState(parent.id, moved.state, { force: true });
          }
        };
      }
    }
  }

  const wrapped = sourceDocked || sourceId === ontoId ? [ontoId] : [sourceId, ontoId];
  const dock = wrapped.flatMap((id) => {
    const preparation = wrapDock(store, id, clearSplitSizes);
    if (!preparation) return [];
    const { from, patch, record } = preparation;
    store.assertPlacementPatch(id, patch, { force: true });
    const release = prepareRelease(store, id, from.parent.id, wrapperId, from.strategy, {
      force: true,
    });
    return [{ id, patch, record, release }];
  });

  return {
    size,
    applyWrapperRecord(placement: Record<string, unknown>) {
      applyFloatWrapperRecord(placement, hook ? record?.key : undefined, wrapperRecord);
    },
    replaceSlot,
    applyMetadata(id: NodeId) {
      const entry = dock.find((candidate) => candidate.id === id);
      if (!entry) return;
      if (Object.keys(entry.patch).length > 0)
        store.patchPlacement(id, entry.patch, { force: true });
      const preferredSize = dockPreferredSize(store, id, entry.record);
      if (preferredSize !== undefined)
        store.setHints(id, { preferredSize: preferredSize ?? undefined });
    },
    release() {
      for (const entry of dock) entry.release?.();
    },
  };
}

/** Preferred size a dock actually gives back, if it still owns that size. */
export function dockPreferredSize(
  store: Store,
  id: NodeId,
  record: FloatSizeRecord | undefined,
): Size | null | undefined {
  return record && sameSize(store.getNodeTruth(id)?.hints?.preferredSize, record.wrote)
    ? record.prior
    : undefined;
}

/** The source hints a wrapper should inherit when the source docks inside it. */
export function dockedWrapperHints(
  store: Store,
  id: NodeId,
  from?: AnyStrategy,
): NodeHints | undefined {
  const hints = store.getNodeTruth(id)?.hints;
  if (!from?.float) return hints;
  const { record } = dockPlacementFor(store, id, from);
  const restored = dockPreferredSize(store, id, record);
  if (restored === undefined) return hints;
  const { preferredSize: _floated, ...rest } = hints ?? {};
  return restored === null ? rest : { ...rest, preferredSize: restored };
}

/**
 * Move a floating child into a stack as a tab, clearing the placement keys its
 * current parent's `float` hook wrote and dropping it from that parent's state.
 * A `preferredSize` that `floatNode` replaced is given back, unless something
 * has changed it since. `from` is that parent's strategy; absent, nothing is
 * cleared and this is a plain `moveNode`.
 */
export function dockNode(
  store: Store,
  id: NodeId,
  stackId: NodeId,
  input: { at?: number; from?: AnyStrategy } = {},
  opts?: MutateOptions,
): void {
  const dock = prepareDock(store, id, stackId, input.from, opts);
  store.transact(() => {
    const move = { ...opts, [APPLY_DOCK_METADATA]: dock.applyMetadata };
    store.moveNode(id, stackId, input.at, move);
    dock.release();
  }, 'dockNode');
  trace('store', `dock: ${id} → ${stackId}@${input.at ?? 'append'}`);
}

/** Validate the dock metadata before moving and release the source after departure. */
export function prepareDock(
  store: Store,
  id: NodeId,
  stackId: NodeId,
  from: AnyStrategy | undefined,
  opts?: MutateOptions,
): {
  applyMetadata: (moved: NodeId) => void;
  release: () => void;
} {
  const sourceParent = store.getNodeTruth(id)?.membership?.parentId;
  if (stackId === sourceParent) return { applyMetadata: () => {}, release: () => {} };
  const { patch, record } = dockPlacementFor(store, id, from);
  if (Object.keys(patch).length > 0) store.assertPlacementPatch(id, patch, opts);
  const release = prepareRelease(store, id, sourceParent, stackId, from, opts);
  return {
    applyMetadata(moved) {
      if (moved !== id) return;
      if (Object.keys(patch).length > 0) {
        store.patchPlacement(id, patch, { ...opts, force: true });
      }
      const preferredSize = dockPreferredSize(store, id, record);
      if (preferredSize !== undefined) {
        store.setHints(id, { preferredSize: preferredSize ?? undefined });
      }
    },
    release: () => release?.(),
  };
}

function sameSize(a: unknown, b: Size): boolean {
  const s = a as Size | undefined;
  return s !== undefined && s.w === b.w && s.h === b.h;
}
