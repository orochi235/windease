import { zoomIsOpenIn } from '../collapse.js';
import { CapabilityMissingError, InvariantViolationError } from '../errors.js';
import { effectiveStack } from '../focus/arrangement.js';
import type { AttachedHost } from '../focus/strategy-visibility.js';
import { resolveLock } from '../lock.js';
import type { LifecycleCap, Node, NodeId } from '../node.js';
import { isPlainRecord, isRecord, sameConfig } from '../same-config.js';
import { trace } from '../trace.js';
import {
  assertUnlocked,
  configKey,
  replaceContainer,
  requireNode,
  type StoreCore,
} from './core.js';
import { emitStrategyChanged } from './events.js';
import { effectiveStackActive, recentAfter } from './fallback.js';
import {
  containerInstallations,
  strategyInstallations,
  withInstalledStrategy,
} from './installation.js';
import { arrivalConfig } from './move/arrival-config.js';
import {
  type ConfigWriteOptions,
  DECLARES_SELECTION,
  type MutateOptions,
  REPLACE_CONFIG,
} from './options.js';
import { clearChildPins } from './pins.js';
import { linkChanges, markDirty } from './transaction.js';
import { writeIdentity, writeNode, writePopulating } from './write.js';

const activeSelectionWrites = new WeakMap<LifecycleCap, object>();

export function selectionWrite(lifecycle: LifecycleCap): object | undefined {
  return activeSelectionWrites.get(lifecycle);
}

export function updateContainerConfig(
  c: StoreCore,
  id: NodeId,
  patch: unknown,
  opts?: MutateOptions,
): void {
  writeContainerConfig(c, id, patch, opts);
}

/** Record the automatic fallback without superseding an arrival or explicit selection. */
export function selectStackFallback(
  c: StoreCore,
  id: NodeId,
  patch: unknown,
  departing: NodeId,
): void {
  writeContainerConfig(c, id, patch, { force: true }, { departing });
}

/** Keep the current choice when a pane inherits the selected slot. */
export function renameStackSlot(c: StoreCore, id: NodeId, patch: unknown): void {
  writeContainerConfig(c, id, patch, { force: true }, { automatic: true });
}

/** The tab `node`'s stack shows under `config`: its open zoom, else its active tab, else its first.
 *  `selecting` is for a config being written, whose tab may be named before it is shown. */
function shownTab(
  c: StoreCore,
  node: Node,
  config: unknown,
  host: AttachedHost | undefined,
  selecting = false,
): NodeId | undefined {
  const view = c.store.truth;
  const stack = effectiveStack(view, node, config, undefined, host);
  if (!stack) return undefined;
  const named = selecting ? configKey(stack.options, 'activeId') : undefined;
  const isShown = (id: NodeId) => {
    const child = c.nodes.get(id);
    return id === named || (child?.lifecycle.state === 'visible' && stack.includes(child));
  };
  const order = node.container?.childOrder ?? [];
  return effectiveStackActive(stack.options, order, isShown, zoomIsOpenIn(view, node.id));
}

/** The tabs `node` showed before the one `next` shows, under `fallback: 'recent'`. `showed` is
 *  what it showed until now, where the caller read that before turning the page. */
function recentTabs(
  c: StoreCore,
  node: Node,
  next: unknown,
  showed: { tab: NodeId | undefined } | undefined,
  host: AttachedHost | undefined,
): readonly NodeId[] | undefined {
  const { recentIds, childOrder = [], config } = node.container ?? {};
  const from = showed ? showed.tab : shownTab(c, node, config, host);
  const to = shownTab(c, node, next, host, true);
  if (from === to) return recentIds;
  // One that has left is not a tab to go back to.
  return recentAfter(recentIds, from && childOrder.includes(from) ? from : undefined, to);
}

function keepsRecentTabs(stack: ReturnType<typeof effectiveStack>): boolean {
  return configKey(stack?.options, 'fallback') === 'recent';
}

function writeContainerConfig(
  c: StoreCore,
  id: NodeId,
  patch: unknown,
  opts?: ConfigWriteOptions,
  {
    departing,
    automatic = departing !== undefined,
    showed = departing === undefined ? undefined : { tab: departing },
    host,
  }: {
    /** The tab an automatic fallback replaces, which is no selection of the user's. */
    departing?: NodeId;
    automatic?: boolean;
    /** The tab shown until now, if any was, where the page has turned since. */
    showed?: { tab: NodeId | undefined } | undefined;
    host?: AttachedHost | undefined;
  } = {},
): void {
  assertUnlocked(c, id, 'arrange', 'updateContainerConfig', opts);
  const node = requireNode(c, id);
  if (!node.container) {
    throw new CapabilityMissingError(id, 'container', 'updateContainerConfig');
  }
  const from = node.container.config;
  // Plain records support merge-patch with undefined-deletes. Opaque configs replace.
  let next: unknown;
  if (!opts?.[REPLACE_CONFIG] && isPlainRecord(from) && isPlainRecord(patch)) {
    const merged = { ...from };
    for (const [k, v] of Object.entries(patch)) {
      if (v === undefined) delete merged[k];
      else {
        Object.defineProperty(merged, k, {
          value: v,
          configurable: true,
          enumerable: true,
          writable: true,
        });
      }
    }
    next = merged;
  } else {
    next = patch;
  }
  const activeFrom = effectiveStack(c.store.truth, node, from, undefined, host)?.options ?? from;
  const nextStack = effectiveStack(c.store.truth, node, next, undefined, host);
  const activeNext = nextStack?.options ?? next;
  const writesActiveId =
    opts?.[DECLARES_SELECTION] ??
    nextStack?.writesActiveId(patch) ??
    (isRecord(patch) && Object.hasOwn(patch, 'activeId'));
  const activeChanged = configKey(activeFrom, 'activeId') !== configKey(activeNext, 'activeId');
  if (activeChanged || writesActiveId) {
    writePopulating(c, id, false);
    if (!automatic) writeIdentity(c, activeSelectionWrites, node.lifecycle, {});
  }
  const recentIds = keepsRecentTabs(nextStack)
    ? recentTabs(c, node, next, showed, host)
    : node.container.recentIds;
  const recorded = recentIds && recentIds !== node.container.recentIds ? { recentIds } : undefined;
  // Hosts may recompute config without changing its value.
  if (sameConfig(next, from)) {
    if (recorded) replaceContainer(c, id, (cap) => ({ ...cap, ...recorded }));
    return;
  }
  replaceContainer(c, id, (cap) => ({ ...cap, config: next, ...recorded }));
  c.store.events.emit('container.configChanged', { id, from, to: next });
}

export function markPopulating(c: StoreCore, id: NodeId): void {
  // Each installation has its own deadline for earlier-queued child registrations.
  const window = {};
  writePopulating(c, id, window);
  if (!c.trial) {
    queueMicrotask(() => {
      if (c.populating.get(id) === window) writePopulating(c, id, false);
    });
  }
}

/** Whether the arrival's stack and its selection are as they were: a host's hooks may write either. */
export function captureArrivalSelection(c: StoreCore, parentId: NodeId): () => boolean {
  const parent = c.nodes.get(parentId);
  if (!parent?.container) return () => false;
  const { lifecycle } = parent;
  const selection = selectionWrite(lifecycle);
  const installation = containerInstallations.get(lifecycle);
  const strategy = strategyInstallations.get(lifecycle);
  return () => {
    const current = c.nodes.get(parentId);
    return (
      current?.lifecycle === lifecycle &&
      lifecycle.state !== 'destroyed' &&
      current.container !== undefined &&
      containerInstallations.get(lifecycle) === installation &&
      strategyInstallations.get(lifecycle) === strategy &&
      selectionWrite(lifecycle) === selection
    );
  };
}

type ArrivalKind = 'moved' | 'registered';

/** An arrival its stack's host leaves out until it is shown, which selects it then. */
interface PendingArrival {
  parentId: NodeId;
  how: ArrivalKind;
  stacked: boolean;
  keepsSelection: () => boolean;
}

/** @internal Exported for tests: an entry holds its store for as long as its pane's record is held. */
export const pendingArrivals = new WeakMap<LifecycleCap, PendingArrival>();

/** Select a child shown for the first time, if it arrived in this stack and nothing was selected since. */
export function selectPendingArrival(c: StoreCore, id: NodeId, lifecycle: LifecycleCap): void {
  const pending = pendingArrivals.get(lifecycle);
  if (!pending) return;
  writeIdentity(c, pendingArrivals, lifecycle, undefined);
  if (pending.keepsSelection()) {
    selectArrival(c, pending.parentId, id, pending.how, pending.stacked);
  }
}

/** Forget the arrival of a child destroyed before it was ever shown. */
export function dropPendingArrival(c: StoreCore, lifecycle: LifecycleCap): void {
  writeIdentity(c, pendingArrivals, lifecycle, undefined);
}

/** Select the arriving child, if its stack shows arrivals: now, or once it is first shown when
 *  the stack's host leaves it out until then. */
export function selectArrival(
  c: StoreCore,
  parentId: NodeId,
  id: NodeId,
  how: ArrivalKind,
  stacked = false,
): boolean {
  const child = c.nodes.get(id);
  if (
    child?.membership?.parentId !== parentId ||
    child.lifecycle.state === 'hidden' ||
    child.lifecycle.state === 'destroyed'
  )
    return false;
  const parent = c.nodes.get(parentId);
  if (!parent?.container?.childOrder.includes(id)) return false;
  const stack = effectiveStack(c.store.truth, parent);
  if (!stack) return false;
  const config = arrivalConfig(stack.options, id, stacked);
  if (!config) return false;
  if (!stack.includes(child)) {
    const building = how === 'registered' && c.populating.has(parentId);
    if (child.lifecycle.state === 'mounted' && !building) {
      const keepsSelection = captureArrivalSelection(c, parentId);
      const pending = { parentId, how, stacked, keepsSelection };
      writeIdentity(c, pendingArrivals, child.lifecycle, pending);
    }
    return false;
  }
  if (how === 'registered' && c.populating.has(parentId)) {
    trace('store', `show: ${id} in ${parentId} skipped (registered while the stack is built)`);
    return false;
  }
  writeContainerConfig(c, parentId, stack.patch(config), { force: true });
  trace('store', `show: ${id} in ${parentId} (dropped)`);
  return true;
}

/** Select a tab by the rules of the view `host` draws, or of the newest one. */
export function setActiveChild(
  c: StoreCore,
  id: NodeId,
  childId: NodeId,
  host?: AttachedHost,
): void {
  const node = requireNode(c, id);
  if (!node.container) throw new CapabilityMissingError(id, 'container', 'setActiveChild');
  if (!node.container.childOrder.includes(childId)) {
    throw new InvariantViolationError(
      'not-a-child',
      `setActiveChild: ${childId} is not a child of ${id}`,
      { id, childId },
    );
  }
  const stack = effectiveStack(c.store.truth, node, node.container.config, undefined, host);
  const child = c.nodes.get(childId);
  const selected = child && stack?.selectTab(child);
  if (stack && !selected) return;
  const arrangement = selected?.arrangement;
  host = selected?.host ?? host;
  const selection = { activeId: childId };
  const patch = arrangement?.patch(selection) ?? selection;
  const state = child && arrangement ? arrangement.pageStateFor(child) : node.container.state;
  // Read ahead of the page turn, which hides the tab on the page it leaves.
  const showed = keepsRecentTabs(stack)
    ? { tab: shownTab(c, node, node.container.config, host) }
    : undefined;
  if (state !== node.container.state) {
    c.store.setContainerState(id, state, { force: true });
  }
  writeContainerConfig(c, id, patch, { force: true }, { showed, host });
}

export function setContainerState(
  c: StoreCore,
  id: NodeId,
  state: unknown,
  opts?: MutateOptions,
): void {
  assertUnlocked(c, id, 'arrange', 'setContainerState', opts);
  const node = requireNode(c, id);
  if (!node.container) {
    throw new CapabilityMissingError(id, 'container', 'setContainerState');
  }
  if (node.container.state === state) return;
  const from = node.container.state;
  replaceContainer(c, id, (cap) => ({ ...cap, state }));
  c.store.events.emit('container.stateChanged', { id, from, to: state });
}

export function setStrategy(
  c: StoreCore,
  id: NodeId,
  strategyId: string,
  opts?: MutateOptions,
): void {
  assertUnlocked(c, id, 'arrange', 'setStrategy', opts);
  const node = requireNode(c, id);
  if (!node.container) throw new CapabilityMissingError(id, 'container', 'setStrategy');
  const from = node.container.strategyId;
  if (from === strategyId) return;
  const priorState = node.container.state;
  const installation = {};
  writeIdentity(c, strategyInstallations, node.lifecycle, installation);
  writeNode(c, id, {
    ...node,
    container: withInstalledStrategy(
      { ...node.container, strategyId, state: undefined },
      installation,
    ),
  });
  markDirty(c, id);
  emitStrategyChanged(c.store.events, { id, from, to: strategyId }, node);
  if (priorState !== undefined)
    c.store.events.emit('container.stateChanged', { id, from: priorState, to: undefined });
  trace('store', `strategy: ${id} ${from} → ${strategyId} (state cleared)`);
}

export function ensureContainer(
  c: StoreCore,
  id: NodeId,
  strategyId: string,
  config: unknown,
  opts?: MutateOptions,
): void {
  const node = requireNode(c, id);
  if (node.container) return;
  assertUnlocked(c, id, 'arrange', 'ensureContainer', opts);
  writeNode(c, id, {
    ...node,
    container: withInstalledStrategy(
      { strategyId, config, childOrder: [], allowsPinning: true },
      {},
    ),
  });
  markPopulating(c, id);
  markDirty(c, id, { bypass: true });
  c.store.events.emit('container.added', { id, strategyId });
  trace('store', `ensureContainer: ${id} (${strategyId})`);
}

export function removeContainer(c: StoreCore, id: NodeId, opts?: MutateOptions): void {
  const node = requireNode(c, id);
  if (!node.container) return;
  assertUnlocked(c, id, 'arrange', 'removeContainer', opts);
  if (node.container.childOrder.length > 0) {
    throw new InvariantViolationError(
      'container-not-empty',
      `removeContainer: ${id} still has children`,
      { id },
    );
  }
  const { strategyId } = node.container;
  const next = { ...node };
  delete next.container;
  const from = node.lock ?? {};
  const to = resolveLock(next, from);
  if (Object.keys(to).length > 0) next.lock = to;
  else delete next.lock;
  writeNode(c, id, next);
  writeIdentity(c, containerInstallations, node.lifecycle, {});
  writePopulating(c, id, false);
  markDirty(c, id, { bypass: true });
  c.store.events.emit('container.removed', { id, strategyId });
  // Only the locks a container carries go with it.
  if (from.accept !== to.accept || from.dragOut !== to.dragOut)
    c.store.events.emit('node.lockChanged', { id, from: { ...from }, to: { ...to } });
}

export function setAutoUnsplit(
  c: StoreCore,
  id: NodeId,
  enabled: boolean,
  opts?: MutateOptions,
): void {
  assertUnlocked(c, id, 'arrange', 'setAutoUnsplit', opts);
  const node = requireNode(c, id);
  if (!node.container) {
    throw new CapabilityMissingError(id, 'container', 'setAutoUnsplit');
  }
  const from = node.container.autoUnsplit ?? false;
  if (from === enabled) return;
  replaceContainer(c, id, (cap) => ({ ...cap, autoUnsplit: enabled }));
  c.store.events.emit('container.autoUnsplitChanged', { id, from, to: enabled });
}

export function setAutoPrune(
  c: StoreCore,
  id: NodeId,
  enabled: boolean,
  opts?: MutateOptions,
): void {
  assertUnlocked(c, id, 'arrange', 'setAutoPrune', opts);
  const node = requireNode(c, id);
  if (!node.container) {
    throw new CapabilityMissingError(id, 'container', 'setAutoPrune');
  }
  const from = node.container.autoPrune ?? false;
  if (from === enabled) return;
  replaceContainer(c, id, (cap) => ({ ...cap, autoPrune: enabled }));
  c.store.events.emit('container.autoPruneChanged', { id, from, to: enabled });
}

export function setAllowsPinning(
  c: StoreCore,
  id: NodeId,
  allows: boolean,
  opts?: MutateOptions,
): void {
  assertUnlocked(c, id, 'arrange', 'setAllowsPinning', opts);
  const node = requireNode(c, id);
  if (!node.container) {
    throw new CapabilityMissingError(id, 'container', 'setAllowsPinning');
  }
  const from = node.container.allowsPinning;
  if (from === allows) return;
  const cleared = allows ? [] : clearChildPins(c, node.container.childOrder);
  writeNode(c, id, { ...node, container: { ...node.container, allowsPinning: allows } });
  const affected = [id, ...cleared.map((event) => event.id)];
  for (const each of affected) markDirty(c, each);
  if (cleared.length > 0) linkChanges(c, affected);
  c.store.events.emit('container.allowsPinningChanged', { id, from, to: allows });
  for (const event of cleared) c.store.events.emit('node.pinnedChanged', event);
}
