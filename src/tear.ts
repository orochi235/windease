import type { CollapseDrag } from './collapse.js';
import { type DepartureReplacement, projectDeparture } from './drop-departure.js';
import {
  CapabilityMissingError,
  CycleError,
  InvariantViolationError,
  LockedError,
} from './errors.js';
import { focusLayoutInputs } from './focus/strategy-visibility.js';
import {
  FLOAT_SIZE_RECORD,
  type FloatSizeRecord,
  floatSizeRecordFor,
  PRIVATE_FLOAT_SIZE_RECORD,
  readFloatSizeRecord,
  sameSize,
} from './layout/float-size-record.js';
import { itemSize, tearSizeOf } from './layout/item-place.js';
import { layoutContextOf, layoutItem, layoutRow } from './layout-node-adapter.js';
import type {
  FloatHook,
  LayoutItem,
  LayoutStrategy,
  Size,
  StrategyRegistry,
} from './layout-types.js';
import type { Node, NodeHints, NodeId } from './node.js';
import { strategyOptions } from './same-config.js';
import { replacementSizingHints } from './split-fit.js';
import { captureContainerStrategy } from './store/container.js';
import { coreOf } from './store/core.js';
import type { MutateOptions, Store } from './store/index.js';
import {
  APPLY_DOCK_METADATA,
  PLACE_ARRIVAL,
  STACK_ARRIVAL,
  type WrapperMoveOptions,
} from './store/options.js';
import type { CapturedRow } from './store/replace-slot.js';
import { readTrialSize } from './store/trial.js';
import type { StoreView } from './store/view.js';
import { writeIdentity } from './store/write.js';
import { trace } from './trace.js';

type AnyStrategy = LayoutStrategy<unknown, string, unknown>;

/** A container's strategy state as its layout would see it: persisted, or seeded. */
export function containerStateFor(
  view: StoreView,
  parentId: NodeId,
  strategy: AnyStrategy,
  seed?: { items: LayoutItem[]; options: Record<string, unknown> },
): unknown {
  const persisted = view.getContainerState(parentId);
  if (persisted !== undefined || !strategy.initialState) return persisted;
  const parent = view.getNode(parentId);
  if (!parent) return undefined;
  const items = seed?.items ?? layoutRow(view, parentId, layoutContextOf(view.store, parent)).items;
  const options = seed?.options ?? strategyOptions(parent.container?.config);
  return strategy.initialState(items, options);
}

interface FloatHost {
  registry: StrategyRegistry;
  viewport: () => Size | null;
  natural: () => ReadonlyMap<string, Size>;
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

type Measure = (id: NodeId) => Size | undefined;

/** Reads what `parent`'s children measured, even once a move has pruned `parent`. */
function measurementsIn(store: Store, parent: Node, input: FloatInput): Measure {
  const { noted } = focusLayoutInputs(store, parent);
  return (id) =>
    input.naturalSizeOf?.(parent.id, id) ??
    naturalSizeFromHosts(store, parent.id, id) ??
    noted?.natural?.get(id);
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

/** The strategy an attached host will use to settle a cross-container arrival. */
export function hostedLandStrategy(store: Store, parentId: NodeId): AnyStrategy | undefined {
  const parent = store.truth.getNode(parentId);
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

/** The extent `parent` is laid out in: its mounted host's, its last headless layout's, or the
 *  last float's. */
function floatViewport(store: Store, parent: Node, strategy: AnyStrategy): Size | undefined {
  const viewport =
    floatDestinationHost(store, parent, strategy)?.viewport() ??
    focusLayoutInputs(store, parent).noted?.viewport;
  if (viewport) return viewport;
  const saved = lastFloat.get(parent.lifecycle);
  if (saved?.strategy === strategy && saved.isCurrent()) return saved.viewport;
}

/** The floating strategy currently responsible for a pane. @internal */
export function floatContext(store: Store, id: NodeId) {
  const parent = store.truth.getParent(id);
  const cap = parent?.container;
  if (!parent || !cap || parent.hints?.render === 'flow') return undefined;
  const hosts = floatHosts.get(store)?.get(parent.id);
  let strategy: AnyStrategy | undefined;
  for (const host of [...(hosts ?? [])].reverse()) {
    const candidate = host.registry.get(cap.strategyId);
    if (!candidate?.float) continue;
    if (host.viewport()) {
      strategy = candidate;
      break;
    }
    strategy ??= candidate;
  }
  // A mounted host decides, even when its strategy does not float.
  if (!hosts?.size) {
    const headless = focusLayoutInputs(store, parent);
    const saved = lastFloat.get(parent.lifecycle);
    strategy = headless.noted ? headless.strategy : saved?.isCurrent() ? saved.strategy : undefined;
  }
  if (!strategy?.float) return undefined;
  return {
    parent,
    strategy,
    viewport: floatViewport(store, parent, strategy),
    natural: floatDestinationHost(store, parent, strategy)?.natural(),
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

/** Where a floated child goes and how big it is. */
export interface FloatInput {
  /** Top-left corner, relative to the container. */
  at: { x: number; y: number };
  /** Written to `hints.preferredSize`, which both floating and desktop read. */
  size?: Size;
  container?: Size;
  items?: LayoutItem[];
  /** @internal What the caller measured a child of `parentId` at, when it measures for itself. */
  naturalSizeOf?: ((parentId: NodeId, id: NodeId) => Size | undefined) | undefined;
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
  inPlace = false,
): (() => void) | undefined {
  const hook = strategy?.float;
  const release = hook?.release;
  if (source === undefined || (!inPlace && source === destination) || !strategy || !release)
    return undefined;
  const isCurrent = captureContainerStrategy(store, source);
  const before = store.truth.getContainerState(source);
  const state = containerStateFor(store.truth, source, strategy);
  const released = release.call(hook, { id, state });
  return () => {
    if (!isCurrent()) return;
    const remaining = store.truth.getContainerState(source);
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
 * Runs as one transaction, so a history bracketed on `transaction.begin` /
 * `end` records one undo step, and a refusal takes all of it back. The hook
 * runs once, after what `id` left behind has been pruned or unsplit. A move
 * that would dissolve `parentId` that way throws, and nothing changes.
 */
export function floatNode(
  store: Store,
  strategy: AnyStrategy,
  id: NodeId,
  parentId: NodeId,
  input: FloatInput,
  opts?: MutateOptions,
): void {
  const node = store.truth.getNode(id);
  if (!node?.membership) throw new CapabilityMissingError(id, 'membership', 'floatNode');
  const parent = store.truth.getNode(parentId);
  if (!parent?.container) throw new CapabilityMissingError(parentId, 'container', 'floatNode');
  if (!strategy.float) {
    throw new InvariantViolationError(
      'strategy-cannot-float',
      `strategy ${strategy.name} of ${parentId} does not float children`,
      { id, parentId },
    );
  }
  if (id === parentId || store.truth.getAncestors(parentId).some((a) => a.id === id)) {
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
      if (store.truth.isLocked(gid, axis)) throw new LockedError(gid, axis, 'floatNode');
    }
  }
  const promoted =
    sourceId === parentId ? undefined : departureInto(store, id, parentId, 'floatNode');
  // Both are measured where they are now, which the move may prune.
  const source = store.truth.getNode(sourceId) ?? parent;
  const measured = measurementsIn(store, source, input);
  const promotedSize = promoted && measurementsIn(store, promoted.group, input);
  const release = prepareRelease(store, id, sourceId, parentId, input.from, opts);
  const isCurrent = captureContainerStrategy(store, parentId);
  const viewport = input.container ?? floatViewport(store, parent, strategy);

  store.transact(() => {
    const admitted = { ...opts, force: true };
    const move: WrapperMoveOptions = {
      ...admitted,
      [PLACE_ARRIVAL]: () => {
        const residents = store.truth
          .getChildren(parentId)
          .filter((child) => sourceId === parentId || child.id !== id);
        const { patch, state } = evaluateFloatPlacement(
          store,
          strategy,
          id,
          parentId,
          input,
          floatResidents(store, strategy, parentId, residents, input, (child) =>
            child === promoted?.survivor.id ? promotedSize?.(child) : undefined,
          ),
          sourceId,
          measured,
        );
        // The pane's own permissions: only the steps around this one are forced.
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

/** What the departure of `id` into `destination` promotes. Throws when it would dissolve the
 *  destination, whose caller named it as the place to land. */
function departureInto(
  store: Store,
  id: NodeId,
  destination: NodeId,
  operation: 'floatNode' | 'dockNode',
): DepartureReplacement | undefined {
  const { replacement } = projectDeparture(store.truth, id, destination);
  if (replacement?.group.id !== destination) return replacement;
  throw new InvariantViolationError(
    operation === 'floatNode' ? 'float-coalesces-target' : 'dock-coalesces-target',
    `${operation}: moving ${id} would dissolve its destination ${destination}`,
    { id, parentId: destination },
  );
}

/** Layout items for `children` of `parentId`, measured and filtered as its host does. */
function floatResidents(
  store: Store,
  strategy: AnyStrategy,
  parentId: NodeId,
  children: readonly Node[],
  input: FloatInput,
  promotedSize: Measure,
): LayoutItem[] {
  const parent = store.truth.getNode(parentId);
  if (!parent) return [];
  const ctx = layoutContextOf(store, parent);
  const { natural } = focusLayoutInputs(store, parent);
  const host = floatDestinationHost(store, parent, strategy);
  return layoutRow(
    store.truth,
    parentId,
    {
      natural: (id) =>
        promotedSize(id) ??
        (host
          ? readTrialSize(store, () => host.natural().get(id))
          : (input.naturalSizeOf?.(parentId, id) ?? natural?.get(id))),
      drag: input.drag ?? ctx.drag,
      includeChild: host ? host.includeChild : ctx.includeChild,
      pointer: ctx.pointer,
    },
    { children },
  ).items;
}

function evaluateFloatPlacement(
  store: Store,
  strategy: AnyStrategy,
  id: NodeId,
  parentId: NodeId,
  input: FloatInput,
  projected: LayoutItem[],
  originalParent: NodeId,
  measured: Measure,
): { patch: Record<string, unknown>; state?: unknown } {
  const options = strategyOptions(store.truth.getNode(parentId)?.container?.config);
  const node = store.truth.getNode(id);
  const incumbent = projected.find((item) => item.id === id);
  const items = input.items ?? projected.filter((item) => item !== incumbent);
  const state = containerStateFor(store.truth, parentId, strategy, {
    items: input.items ?? projected,
    options,
  });
  const parent = store.truth.getNode(parentId);
  const container = input.container ?? (parent && floatViewport(store, parent, strategy));
  const ctx = parent && layoutContextOf(store, parent);
  const arriving =
    node &&
    ctx &&
    layoutItem(
      store.truth,
      node,
      { ...ctx, natural: measured, drag: input.drag ?? ctx.drag },
      { parentId },
    );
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
  const saved = readFloatSizeRecord(placement);
  const oldRecord = saved?.record;
  const oldFloatKeys =
    originalParent !== parentId
      ? floatWrittenKeys(input.from?.float?.keys ?? [], placement, oldRecord !== undefined)
      : [];
  const currentPlacementSize = oldFloatKeys.includes('size') ? undefined : placement.size;
  const record = input.size && floatSizeRecordFor(input.size, node, currentPlacementSize);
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
      .filter((key) => !Object.hasOwn(placed.placement, key))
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

/** Which of a float hook's `keys` hold what floating wrote. A sized tear cleared the former
 *  placement size, so a size beside its record was written later and is the pane's own. */
function floatWrittenKeys(
  keys: readonly string[],
  placement: Readonly<Record<string, unknown>>,
  recorded: boolean,
): string[] {
  return keys.filter(
    (key) =>
      Object.hasOwn(placement, key) &&
      !(key === 'size' && recorded && placement.size !== undefined),
  );
}

/** The same placement and preferred-size cleanup used by dockNode. */
export function dockPlacementFor(
  store: Store,
  id: NodeId,
  from?: AnyStrategy,
): { patch: Record<string, unknown>; record: FloatSizeRecord | undefined } {
  const hook = from?.float;
  const placement = store.truth.getNode(id)?.membership?.placement ?? {};
  const patch: Record<string, unknown> = {};
  const saved = hook ? readFloatSizeRecord(placement) : undefined;
  for (const key of floatWrittenKeys(hook?.keys ?? [], placement, saved !== undefined)) {
    patch[key] = undefined;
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

/** Whether floating holds anything for a child. A strategy that also tiles may never have
 *  placed this one, and then has nothing of it to release. */
function holdsFloat(
  hook: FloatHook,
  placement: Readonly<Record<string, unknown>>,
  item: () => LayoutItem,
  options: Record<string, unknown>,
): boolean {
  return carriesFloat(hook.keys, placement) || hook.floats?.(item(), options) !== false;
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
  const held = readFloatSizeRecord(pane.membership?.placement ?? {})?.record;
  return {
    wrote: explicit,
    prior: replacementSizingHints(store, restored)?.preferredSize ?? null,
    ...(held?.priorPlacementSize !== undefined
      ? { priorPlacementSize: held.priorPlacementSize }
      : {}),
  };
}

/** Replace the original pane's size record with the wrapper's own metadata. */
function applyFloatWrapperRecord(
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

/** A floating child's slot, found by its drawn position and placed there again
 *  under another id. For a strategy whose `renameChild` does not carry it. */
function placeFloatSlot(
  row: CapturedRow,
  incumbent: LayoutItem,
  seeded: unknown,
  explicit: boolean,
) {
  const { strategy, float, items } = row;
  if (!float?.viewport) return undefined;
  if (row.rename().state !== undefined) return undefined;
  const { hook, viewport } = float;
  const options = row.options();
  const release = (state: unknown) =>
    hook.release ? hook.release({ id: incumbent.id, state }) : state;
  const released = release(seeded);
  const implicit = hook.hasImplicitPosition?.(incumbent, options);
  if (!implicit && (!hook.release || (!explicit && released === seeded))) return undefined;
  const locate = (state: unknown) =>
    strategy.layout(row.inputAt(viewport, state)).placements.get(incumbent.id);
  const position = locate(seeded);
  if (!position) return undefined;
  const residents = items.filter((item) => item.id !== incumbent.id);
  return {
    position,
    place(id: NodeId, state: unknown) {
      const at = state === seeded ? position : locate(state);
      if (!at) return undefined;
      const placed = hook.place({
        id,
        at,
        state: state === seeded ? released : release(state),
        size: itemSize(incumbent) ?? { w: at.w, h: at.h },
        incumbent,
        options,
        items: residents,
        container: viewport,
      });
      return { ...placed, implicitAt: implicit && placed.state === undefined ? at : undefined };
    },
  };
}

/** The size `prepareFloatSlot` finds for a pane that carries a float size record,
 *  before anything moves: its item's own, else the one its slot is drawn at. The
 *  row is captured only for that last answer. @internal */
export function recordedFloatSize(
  view: StoreView,
  pane: Node,
  parent: Node,
  capture: () => CapturedRow | undefined,
): Size | undefined {
  const float = floatContext(view.store, pane.id);
  if (!float) return undefined;
  const host = layoutContextOf(view.store, parent);
  const incumbent = layoutItem(view, pane, { ...host, natural: float.natural ?? host.natural });
  const own = wrapSize(incumbent);
  const row = own ? undefined : capture();
  return (
    own ?? (row && wrapSize(incumbent, placeFloatSlot(row, incumbent, row.state(), true)?.position))
  );
}

/** What a floating parent adds to a replacement: the size the slot had, its
 *  size record, and its position when renaming does not carry it. @internal */
export function prepareFloatSlot(
  store: Store,
  pane: Node,
  incoming: NodeId,
  row: CapturedRow | undefined,
) {
  if (!row?.float) return undefined;
  const { hook } = row.float;
  const placement = pane.membership?.placement ?? {};
  const record = readFloatSizeRecord(placement);
  const incumbent = row.items.find((item) => item.id === pane.id) ?? row.itemOf(pane);
  const seeded = row.state();
  const explicit = carriesFloat(hook.keys, placement);
  const floats = holdsFloat(hook, placement, () => incumbent, row.options());
  const slot = floats ? placeFloatSlot(row, incumbent, seeded, explicit) : undefined;
  const placed = slot?.place(incoming, seeded);
  if (placed) store.assertPlacementPatch(pane.id, placed.placement, { force: true });
  const size = floats ? wrapSize(incumbent, slot?.position) : undefined;
  const wrapperRecord = floats
    ? replacementFloatRecord(store, pane, row.strategy, incumbent)
    : undefined;
  return {
    size,
    recorded: record !== undefined,
    /** Rewrite the pane's size record in `target` as a new wrapper's own. */
    applyRecord(target: Record<string, unknown>) {
      applyFloatWrapperRecord(target, record?.key, wrapperRecord);
    },
    /** `implicitAt` is where the slot was drawn when no position was stored for it. */
    place() {
      const state = row.state();
      return state === seeded ? placed : slot?.place(incoming, state);
    },
  };
}

function wrapDock(store: Store, id: NodeId, clearSplitSizes: boolean) {
  const from = floatContext(store, id);
  const hook = from?.strategy.float;
  const pane = store.truth.getNode(id);
  const placement = pane?.membership?.placement;
  if (!from || !hook || !pane || !placement) return undefined;
  const options = strategyOptions(from.parent.container?.config);
  const item = () => layoutItem(store.truth, pane, layoutContextOf(store, from.parent));
  if (!holdsFloat(hook, placement, item, options)) return undefined;
  const { record, patch } = dockPlacementFor(store, id, from.strategy);
  if (clearSplitSizes) delete patch.size;
  return { from, record, patch };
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

/** Clear what floating wrote on each of `ids` as it leaves for `wrapperId`. */
export function prepareWrapDock(
  store: Store,
  ids: readonly NodeId[],
  wrapperId: NodeId,
  clearSplitSizes: boolean,
) {
  const dock = ids.flatMap((id) => {
    const preparation = wrapDock(store, id, clearSplitSizes);
    if (!preparation) return [];
    const { from, patch, record } = preparation;
    store.assertPlacementPatch(id, patch, { force: true });
    const release = prepareRelease(
      store,
      id,
      from.parent.id,
      wrapperId,
      from.strategy,
      { force: true },
      true,
    );
    return [{ id, patch, record, release }];
  });
  return {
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
  return record && sameSize(store.truth.getNode(id)?.hints?.preferredSize, record.wrote)
    ? record.prior
    : undefined;
}

/** The source hints a wrapper should inherit when the source docks inside it. */
export function dockedWrapperHints(
  store: Store,
  id: NodeId,
  from?: AnyStrategy,
): NodeHints | undefined {
  const hints = store.truth.getNode(id)?.hints;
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
 * cleared and this is a plain `moveNode`. A move that would dissolve `stackId`,
 * by emptying and pruning what `id` leaves, throws, and nothing changes.
 */
export function dockNode(
  store: Store,
  id: NodeId,
  stackId: NodeId,
  input: { at?: number; from?: AnyStrategy } = {},
  opts?: Pick<WrapperMoveOptions, 'force' | typeof STACK_ARRIVAL>,
): void {
  const dock = prepareDock(store, id, stackId, input.from, opts, opts?.[STACK_ARRIVAL] === true);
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
  inPlace = false,
): {
  applyMetadata: (moved: NodeId) => void;
  release: () => void;
} {
  const sourceParent = store.truth.getNode(id)?.membership?.parentId;
  if (stackId === sourceParent && !inPlace) return { applyMetadata: () => {}, release: () => {} };
  if (stackId !== sourceParent) departureInto(store, id, stackId, 'dockNode');
  const { patch, record } = dockPlacementFor(store, id, from);
  if (Object.keys(patch).length > 0) store.assertPlacementPatch(id, patch, opts);
  const release = prepareRelease(store, id, sourceParent, stackId, from, opts, inPlace);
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
