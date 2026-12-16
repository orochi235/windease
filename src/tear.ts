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
import { ASSERT_STRUCTURAL_CHANGE } from './store-structure.js';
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

function sameFloatMeasurements(a: LayoutItem[] | undefined, b: LayoutItem[] | undefined): boolean {
  if (a?.length !== b?.length) return false;
  return (
    a?.every((item, index) => {
      const previous = b?.[index];
      return (
        item.id === previous?.id &&
        item.collapse?.extent === previous?.collapse?.extent &&
        item.natural?.w === previous?.natural?.w &&
        item.natural?.h === previous?.natural?.h
      );
    }) ?? true
  );
}

interface FloatHost {
  registry: StrategyRegistry;
  viewport: () => Size | null;
  natural: () => ReadonlyMap<string, Size>;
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
  const validate = () => {
    store[ASSERT_STRUCTURAL_CHANGE]('floatNode');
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
    const children = store.getChildrenTruth(parentId);
    const projected = projectFloatDestination(store, parentId, children, input);
    const releaseResidents =
      input.from?.float?.release &&
      sourceId !== parentId &&
      store.getContainerState(sourceId) === undefined
        ? store.getChildrenTruth(sourceId)
        : undefined;
    const releaseItems =
      releaseResidents &&
      projectFloatItems(store, releaseResidents, (child) =>
        naturalSizeFromHosts(store, sourceId, child),
      );
    return {
      node,
      parent,
      sourceId,
      source: store.getNodeTruth(sourceId),
      children,
      projected,
      releaseResidents,
      releaseItems,
    };
  };
  const prepare = (context: ReturnType<typeof validate>) => {
    const stateBefore = store.getContainerState(parentId);
    const placement = evaluateFloatPlacement(
      store,
      strategy,
      id,
      parentId,
      input,
      context.projected,
    );
    store.assertPlacementPatch(id, placement.patch, opts);
    const release = prepareRelease(store, id, context.sourceId, parentId, input.from, opts);
    return { ...placement, release, stateBefore };
  };
  const before = validate();
  const targetCurrent = captureContainerStrategy(store, parentId);
  const sourceCurrent = captureContainerStrategy(store, before.sourceId);
  const assertTargetCurrent = () => {
    if (!targetCurrent()) {
      throw new InvariantViolationError(
        'float-target-changed',
        `floatNode: destination ${parentId} changed before placement`,
        { parentId, id },
      );
    }
  };
  const planned = prepare(before);

  store.transact(() => {
    // Synchronous transaction.begin listeners may affect the move before its first write.
    const current = validate();
    assertTargetCurrent();
    if (current.node.lifecycle !== before.node.lifecycle) {
      throw new InvariantViolationError(
        'float-source-changed',
        `floatNode: source ${id} was replaced before placement`,
        { id },
      );
    }
    if (input.from?.float && (current.sourceId !== before.sourceId || !sourceCurrent())) {
      throw new InvariantViolationError(
        'float-source-changed',
        `floatNode: source container of ${id} changed before placement`,
        { id, sourceId: before.sourceId },
      );
    }
    const plan =
      current.node === before.node &&
      current.parent === before.parent &&
      current.source === before.source &&
      current.releaseResidents?.length === before.releaseResidents?.length &&
      !current.releaseResidents?.some(
        (child, index) => child !== before.releaseResidents?.[index],
      ) &&
      current.children.length === before.children.length &&
      current.children.every((child, index) => child === before.children[index]) &&
      sameFloatMeasurements(current.projected, before.projected) &&
      sameFloatMeasurements(current.releaseItems, before.releaseItems)
        ? planned
        : prepare(current);
    assertTargetCurrent();
    store.assertPlacementPatch(id, plan.patch, opts);
    // The current move owns its authorized writes. A lock an observer adds
    // during the move applies to subsequent operations.
    const admitted = { ...opts, force: true };
    const move = {
      ...admitted,
      [APPLY_DOCK_METADATA]: () => {
        const stillArriving = () => {
          const pane = store.getNodeTruth(id);
          return (
            targetCurrent() &&
            pane?.lifecycle === current.node.lifecycle &&
            pane.lifecycle.state !== 'destroyed' &&
            pane.membership?.parentId === parentId
          );
        };
        if (!stillArriving()) return;
        let { patch, state } = plan;
        const arrivalChildren = () => {
          const children = store.getChildrenTruth(parentId);
          return current.sourceId === parentId
            ? children
            : children.filter((child) => child.id !== id);
        };
        const replan = () =>
          evaluateFloatPlacement(
            store,
            strategy,
            id,
            parentId,
            input,
            projectFloatDestination(store, parentId, arrivalChildren(), input),
            current.sourceId,
          );
        const residents = store.getChildrenTruth(parentId).filter((child) => child.id !== id);
        const previousResidents = current.children.filter((child) => child.id !== id);
        const live = store.getNodeTruth(id);
        const liveSize = live?.membership?.placement.size;
        const preferredBeforePlacement = live?.hints?.preferredSize;
        if (
          store.getContainerState(parentId) !== plan.stateBefore ||
          store.getNodeTruth(parentId)?.container?.config !== current.parent.container?.config ||
          liveSize !== current.node.membership?.placement.size ||
          preferredBeforePlacement !== current.node.hints?.preferredSize ||
          residents.length !== previousResidents.length ||
          residents.some((child, index) => child !== previousResidents[index])
        ) {
          try {
            ({ patch, state } = replan());
            store.assertPlacementPatch(id, patch, admitted);
          } catch (error) {
            trace('store', `float: could not replan the arrival of ${id}`, error);
            return;
          }
        }
        if (!stillArriving()) return;
        const stateAtPlacement = store.getContainerState(parentId);
        if (Object.keys(patch).length > 0) store.patchPlacement(id, patch, admitted);
        const landed = store.getNodeTruth(id);
        if (
          targetCurrent() &&
          input.size &&
          landed?.lifecycle === current.node.lifecycle &&
          landed.lifecycle.state !== 'destroyed' &&
          landed.membership?.parentId === parentId &&
          landed.hints?.preferredSize === preferredBeforePlacement
        ) {
          store.setHints(id, { preferredSize: input.size });
        }
        if (state !== undefined && stillArriving()) {
          if (store.getContainerState(parentId) !== stateAtPlacement) {
            try {
              ({ state } = replan());
            } catch (error) {
              trace('store', `float: could not replan the state of ${parentId}`, error);
              return;
            }
          }
          if (state !== undefined && stillArriving()) {
            store.setContainerState(parentId, state, admitted);
          }
        }
      },
    };
    store.moveNode(id, parentId, undefined, move);
    plan.release?.();
    if (targetCurrent()) {
      writeIdentity(coreOf(store), lastFloat, current.parent.lifecycle, {
        isCurrent: targetCurrent,
        strategy,
        viewport: input.container,
      });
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
    parentId,
    store.getChildrenTruth(parentId),
    input,
  );
  return evaluateFloatPlacement(store, strategy, id, parentId, input, projected);
}

function projectFloatDestination(
  store: Store,
  parentId: NodeId,
  children: readonly Node[],
  input: FloatInput,
): LayoutItem[] {
  const measured = (id: NodeId) =>
    input.naturalSizeOf?.(id) ?? naturalSizeFromHosts(store, parentId, id);
  return projectFloatItems(store, children, measured, input.drag);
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
  const placed = strategy.float?.place({
    id,
    at: input.at,
    ...(input.size ? { size: input.size } : {}),
    state,
    options,
    items,
    ...(node
      ? originalParent === parentId
        ? { incumbent: incumbent ?? nodeToLayoutItem(node) }
        : { incoming: nodeToLayoutItem(node) }
      : {}),
    ...(input.container ? { container: input.container } : {}),
  });

  if (!placed) return { patch: {} };
  const placement = node?.membership?.placement ?? {};
  const current = node?.hints?.preferredSize;
  const saved = readFloatSizeRecord(placement);
  const oldRecord = saved?.record;
  const prior =
    oldRecord && sameSize(current, oldRecord.wrote) ? oldRecord.prior : (current ?? null);
  const priorPlacementSize = placement.size ?? oldRecord?.priorPlacementSize;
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
  const oldFloatKeys = originalParent !== parentId ? (input.from?.float?.keys ?? []) : [];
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
  return { wrote: explicit, prior: replacementSizingHints(restored)?.preferredSize ?? null };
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
    ontoId,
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
  ontoId: NodeId,
  viewport: Size | undefined,
  items: LayoutItem[],
  options: Record<string, unknown>,
  seeded: unknown,
  explicit: boolean,
  placements = (state: unknown, container: Size) =>
    strategy.layout({ items, options, container, state }).placements,
) {
  const release = hook.release?.bind(hook);
  if (!viewport || hook.replace || !release || (!explicit && hook.keys.length > 0)) return;
  const released = release({ id: ontoId, state: seeded });
  if (!explicit && released === seeded) return;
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
        state: state === seeded ? released : release({ id: ontoId, state }),
        options,
        items: residents,
        container: viewport,
      });
    },
  };
}

function wrapDock(store: Store, id: NodeId, clearSplitSizes: boolean) {
  const from = floatContext(store, id);
  const keys = from?.strategy.float?.keys;
  const placement = store.getNodeTruth(id)?.membership?.placement;
  if (!from || !keys || !placement || (keys.length > 0 && !carriesFloat(keys, placement))) {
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
      ontoId,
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
    if (hasFloat || next !== undefined) {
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
    dock.recheck();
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
  recheck: (destination?: NodeId) => void;
  applyMetadata: (moved: NodeId) => void;
  release: () => void;
} {
  const source = store.getNodeTruth(id);
  const sourceParent = source?.membership?.parentId;
  const parent = sourceParent === undefined ? undefined : store.getNodeTruth(sourceParent);
  let carriedPlacement = source?.membership?.placement;
  const sourceCurrent =
    sourceParent === undefined ? undefined : captureContainerStrategy(store, sourceParent);
  const prepare = (destination: NodeId) => {
    if (destination === sourceParent) return { patch: {}, record: undefined, release: undefined };
    const { patch, record } = dockPlacementFor(store, id, from);
    if (Object.keys(patch).length > 0) store.assertPlacementPatch(id, patch, opts);
    return {
      patch,
      record,
      release: prepareRelease(store, id, sourceParent, destination, from, opts),
    };
  };
  let plan = prepare(stackId);
  return {
    recheck(destination = stackId) {
      const live = store.getNodeTruth(id);
      if (
        from &&
        (live?.lifecycle !== source?.lifecycle || live?.membership?.parentId !== sourceParent)
      ) {
        throw new InvariantViolationError(
          'dock-source-moved',
          `dock: source ${id} changed parents`,
          { id },
        );
      }
      const liveParent = sourceParent === undefined ? undefined : store.getNodeTruth(sourceParent);
      if (from?.float && sourceCurrent && !sourceCurrent()) {
        throw new InvariantViolationError(
          'dock-source-strategy-changed',
          `dock: strategy of source container ${sourceParent} changed before docking`,
          { id, sourceParent },
        );
      }
      // An unseeded hook also reads host measurements that can change
      // independently of the source records during transaction.begin.
      const releaseNeedsSeed =
        from?.float?.release &&
        sourceParent !== undefined &&
        store.getContainerState(sourceParent) === undefined;
      if (destination !== stackId || live !== source || liveParent !== parent || releaseNeedsSeed) {
        plan = prepare(destination);
        carriedPlacement = live?.membership?.placement;
      } else if (Object.keys(plan.patch).length > 0)
        store.assertPlacementPatch(id, plan.patch, opts);
    },
    applyMetadata(moved) {
      if (moved !== id) return;
      const patch = { ...plan.patch };
      const livePlacement = store.getNodeTruth(id)?.membership?.placement;
      const record =
        livePlacement && readFloatSizeRecord(livePlacement)?.record === plan.record
          ? plan.record
          : undefined;
      if (plan.record && (!record || livePlacement?.size !== undefined)) delete patch.size;
      for (const [key, value] of Object.entries(patch)) {
        if (value === undefined && !Object.is(livePlacement?.[key], carriedPlacement?.[key])) {
          delete patch[key];
        }
      }
      if (Object.keys(patch).length > 0) {
        store.patchPlacement(id, patch, { ...opts, force: true });
      }
      const preferredSize = dockPreferredSize(store, id, record);
      if (preferredSize !== undefined) {
        store.setHints(id, { preferredSize: preferredSize ?? undefined });
      }
    },
    release: () => plan.release?.(),
  };
}

function sameSize(a: unknown, b: Size): boolean {
  const s = a as Size | undefined;
  return s !== undefined && s.w === b.w && s.h === b.h;
}
