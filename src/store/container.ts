import { CapabilityMissingError, InvariantViolationError } from '../errors.js';
import { effectiveStack } from '../focus/strategy-visibility.js';
import { mergeConfigRecord } from '../layout/inner-config.js';
import { resolveLock } from '../lock.js';
import type { LifecycleCap, Node, NodeId } from '../node.js';
import { isRecord, sameConfig } from '../same-config.js';
import { trace } from '../trace.js';
import {
  assertStructuralChange,
  assertUnlocked,
  configKey,
  replaceContainer,
  requireNode,
  type StoreCore,
  stageContainerReplacement,
} from './core.js';
import { arrivalConfig } from './move/arrival-config.js';
import type { MutateOptions } from './options.js';
import { clearChildPins } from './pins.js';
import { getPinnedIndex } from './reads.js';
import type { Store } from './store.js';
import { linkChanges, scheduleNotify, stageDirty } from './transaction.js';
import { clearPopulating, writeIdentity, writeNode, writePopulating } from './write.js';

const pendingStrategyResets = new WeakMap<StoreCore, Map<NodeId, () => void>>();
const containerInstallations = new WeakMap<LifecycleCap, object>();
const strategyInstallations = new WeakMap<LifecycleCap, object>();
const selections = new WeakMap<LifecycleCap, object>();
const activeSelectionWrites = new WeakMap<LifecycleCap, object>();

/** Capture even a container that is about to be registered. */
export function captureContainerInstallation(
  store: Store,
  { id, lifecycle, container }: Node,
): () => boolean {
  const installation = containerInstallations.get(lifecycle);
  return () => {
    const live = store.getNodeTruth(id);
    return (
      container !== undefined &&
      live?.lifecycle === lifecycle &&
      lifecycle.state !== 'destroyed' &&
      live.container !== undefined &&
      containerInstallations.get(lifecycle) === installation
    );
  };
}

/** Check whether a planned strategy operation still belongs to its installation. */
export function captureContainerStrategy(store: Store, id: NodeId): () => boolean {
  const node = store.getNodeTruth(id);
  if (!node?.container || node.lifecycle.state === 'destroyed') return () => false;
  const { lifecycle, container } = node;
  const installation = containerInstallations.get(lifecycle);
  const strategy = strategyInstallations.get(lifecycle);
  return () => {
    const current = store.getNodeTruth(id);
    return (
      current?.lifecycle === lifecycle &&
      lifecycle.state !== 'destroyed' &&
      current.container?.strategyId === container.strategyId &&
      containerInstallations.get(lifecycle) === installation &&
      strategyInstallations.get(lifecycle) === strategy
    );
  };
}

function stageStrategyReset(c: StoreCore, id: NodeId, emit: () => void): () => void {
  let resets = pendingStrategyResets.get(c);
  if (!resets) {
    resets = new Map();
    pendingStrategyResets.set(c, resets);
  }
  const report = () => {
    if (resets.get(id) !== report) return;
    resets.delete(id);
    emit();
  };
  resets.set(id, report);
  return report;
}

export function updateContainerConfig(
  c: StoreCore,
  id: NodeId,
  patch: unknown,
  opts?: MutateOptions,
): void {
  stageContainerConfig(c, id, patch, opts)?.();
}

/** Record the automatic fallback without superseding an arrival or explicit selection. */
export function selectStackFallback(c: StoreCore, id: NodeId, patch: unknown): void {
  stageContainerConfig(c, id, patch, { force: true }, false)?.();
}

/** Install config before announcing a structural operation that depends on it. */
function stageContainerConfig(
  c: StoreCore,
  id: NodeId,
  patch: unknown,
  opts?: MutateOptions,
  supersedesArrival = true,
): (() => void) | undefined {
  assertUnlocked(c, id, 'arrange', 'updateContainerConfig', opts);
  const node = requireNode(c, id);
  if (!node.container) {
    throw new CapabilityMissingError(id, 'container', 'updateContainerConfig');
  }
  const from = node.container.config;
  // For object-shaped configs, merge-patch with undefined-deletes.
  // For non-object configs, the patch replaces.
  let next: unknown;
  if (isRecord(from) && isRecord(patch)) {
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
  const activeFrom = effectiveStack(c.store, node, from)?.options ?? from;
  const activePatch = effectiveStack(c.store, node, patch)?.options ?? patch;
  const activeNext = effectiveStack(c.store, node, next)?.options ?? next;
  const previous = configKey(activeFrom, 'activeId');
  const activeChanged = previous !== configKey(activeNext, 'activeId');
  if (activeChanged || (isRecord(activePatch) && Object.hasOwn(activePatch, 'activeId'))) {
    writePopulating(c, id, false);
    if (supersedesArrival) writeIdentity(c, activeSelectionWrites, node.lifecycle, {});
  }
  // Hosts may recompute config without changing its value.
  if (sameConfig(next, from)) return undefined;
  const installation = containerInstallations.get(node.lifecycle);
  const selection = activeChanged ? {} : undefined;
  if (selection) writeIdentity(c, selections, node.lifecycle, selection);
  const reportPending = stageContainerReplacement(c, id, (cap) => ({ ...cap, config: next }));
  return () => {
    const live = c.nodes.get(id);
    if (
      live?.lifecycle === node.lifecycle &&
      live.container &&
      containerInstallations.get(node.lifecycle) === installation
    ) {
      const to = live.container.config;
      if (to === next) {
        c.store.events.emit('container.configChanged', { id, from, to });
      } else if (selection && selections.get(node.lifecycle) === selection && isRecord(to)) {
        // Keep nested edits to other config keys while reporting this selection.
        const patch = effectiveStack(c.store, live, to)?.patch({ activeId: previous }) ?? {
          activeId: previous,
        };
        const beforeSelection = mergeConfigRecord(to, patch);
        c.store.events.emit('container.configChanged', { id, from: beforeSelection, to });
      }
    }
    reportPending();
    scheduleNotify(c);
  };
}

export function markPopulating(c: StoreCore, id: NodeId): void {
  // Earlier-queued microtasks can still register children before this build window clears.
  if (c.populating.size === 0) queueMicrotask(() => clearPopulating(c));
  writePopulating(c, id, true);
}

/** Whether observers left the arrival's stack installation and selection alone. */
export function captureArrivalSelection(c: StoreCore, parentId: NodeId): () => boolean {
  const parent = c.nodes.get(parentId);
  if (!parent?.container) return () => false;
  const { lifecycle } = parent;
  const selection = activeSelectionWrites.get(lifecycle);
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
      activeSelectionWrites.get(lifecycle) === selection
    );
  };
}

/** Select the arriving child before exposing its new config to observers. */
export function stageArrival(
  c: StoreCore,
  parentId: NodeId,
  id: NodeId,
  how: 'moved' | 'registered',
  stacked = false,
): (() => void) | undefined {
  const child = c.nodes.get(id);
  if (
    child?.membership?.parentId !== parentId ||
    child.lifecycle.state === 'hidden' ||
    child.lifecycle.state === 'destroyed'
  )
    return undefined;
  const parent = c.nodes.get(parentId);
  if (!parent?.container?.childOrder.includes(id)) return undefined;
  const stack = effectiveStack(c.store, parent);
  if (!stack?.includes(child)) return undefined;
  const config = arrivalConfig(stack.options, id, stacked);
  if (!config) return undefined;
  if (how === 'registered' && c.populating.has(parentId)) {
    trace('store', `show: ${id} in ${parentId} skipped (registered while the stack is built)`);
    return undefined;
  }
  const report = stageContainerConfig(c, parentId, stack.patch(config), { force: true });
  return () => {
    report?.();
    trace('store', `show: ${id} in ${parentId} (dropped)`);
  };
}

export function stageRegistrationArrival(
  c: StoreCore,
  parentId: NodeId,
  id: NodeId,
): (() => void) | undefined {
  const lifecycle = c.nodes.get(id)?.lifecycle;
  const parent = c.nodes.get(parentId);
  const initialStack = parent && effectiveStack(c.store, parent);
  const previous = configKey(initialStack?.options ?? parent?.container?.config, 'activeId');
  const report = stageArrival(c, parentId, id, 'registered');
  if (!report || lifecycle?.state !== 'mounted') return report;
  const keepsSelection = captureArrivalSelection(c, parentId);
  return () => {
    const child = c.nodes.get(id);
    if (child?.lifecycle === lifecycle && lifecycle.state !== 'destroyed') {
      report();
      return;
    }
    if (keepsSelection()) {
      const liveParent = c.nodes.get(parentId);
      const stack = liveParent && effectiveStack(c.store, liveParent);
      if (configKey(stack?.options ?? liveParent?.container?.config, 'activeId') === id) {
        const patch = { activeId: previous };
        selectStackFallback(c, parentId, stack?.patch(patch) ?? patch);
      }
    }
  };
}

export function setActiveChild(
  c: StoreCore,
  id: NodeId,
  childId: NodeId,
  opts?: MutateOptions,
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
  const selection = { activeId: childId };
  const patch = effectiveStack(c.store, node)?.patch(selection) ?? selection;
  c.store.updateContainerConfig(id, patch, { ...opts, force: true });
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
  const installation = containerInstallations.get(node.lifecycle);
  const strategyInstallation = strategyInstallations.get(node.lifecycle);
  // A strategy-change listener can install new state synchronously. Publish
  // the reset before reporting that nested state write.
  const reset = pendingStrategyResets.get(c)?.get(id);
  reset?.();
  const live = c.nodes.get(id);
  if (
    live?.lifecycle !== node.lifecycle ||
    live.container?.strategyId !== node.container.strategyId ||
    containerInstallations.get(node.lifecycle) !== installation ||
    strategyInstallations.get(node.lifecycle) !== strategyInstallation
  )
    return;
  if (reset) assertUnlocked(c, id, 'arrange', 'setContainerState', opts);
  const from = live.container.state;
  if (from === state) return;
  const reportPending = stageContainerReplacement(c, id, (cap) => ({ ...cap, state }));
  c.store.events.emit('container.stateChanged', { id, from, to: state });
  reportPending();
  scheduleNotify(c);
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
  const installation = containerInstallations.get(node.lifecycle);
  writeIdentity(c, strategyInstallations, node.lifecycle, {});
  writeNode(c, id, {
    ...node,
    container: { ...node.container, strategyId, state: undefined },
  });
  const reportPending = stageDirty(c, id);
  const reportReset =
    priorState === undefined
      ? undefined
      : stageStrategyReset(c, id, () => {
          const current = c.nodes.get(id);
          if (
            current?.lifecycle === node.lifecycle &&
            current.container &&
            containerInstallations.get(node.lifecycle) === installation
          ) {
            c.store.events.emit('container.stateChanged', { id, from: priorState, to: undefined });
          }
        });
  c.store.events.emit('container.strategyChanged', { id, from, to: strategyId });
  reportReset?.();
  reportPending();
  trace('store', `strategy: ${id} ${from} → ${strategyId} (state cleared)`);
  scheduleNotify(c);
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
  assertStructuralChange(c, 'ensureContainer');
  assertUnlocked(c, id, 'arrange', 'ensureContainer', opts);
  writeNode(c, id, {
    ...node,
    container: { strategyId, config, childOrder: [], allowsPinning: true },
  });
  markPopulating(c, id);
  const reportPending = stageDirty(c, id, { bypass: true });
  c.store.events.emit('container.added', { id, strategyId });
  reportPending();
  trace('store', `ensureContainer: ${id} (${strategyId})`);
  scheduleNotify(c);
}

export function removeContainer(c: StoreCore, id: NodeId, opts?: MutateOptions): void {
  const node = requireNode(c, id);
  if (!node.container) return;
  assertStructuralChange(c, 'removeContainer');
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
  const reportPending = stageDirty(c, id, { bypass: true });
  c.store.events.emit('container.removed', { id, strategyId });
  const live = c.nodes.get(id);
  if (live?.lifecycle === next.lifecycle) {
    const current = live.lock ?? {};
    const acceptCleared = from.accept && !current.accept;
    const dragOutCleared = from.dragOut && !current.dragOut;
    if (acceptCleared || dragOutCleared) {
      c.store.events.emit('node.lockChanged', {
        id,
        from: {
          ...current,
          ...(acceptCleared ? { accept: true } : {}),
          ...(dragOutCleared ? { dragOut: true } : {}),
        },
        to: { ...current },
      });
    }
  }
  reportPending();
  scheduleNotify(c);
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
  if ((node.container.autoUnsplit ?? false) === enabled) return;
  replaceContainer(c, id, (cap) => ({ ...cap, autoUnsplit: enabled }));
  scheduleNotify(c);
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
  if ((node.container.autoPrune ?? false) === enabled) return;
  replaceContainer(c, id, (cap) => ({ ...cap, autoPrune: enabled }));
  scheduleNotify(c);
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
  const clearances = cleared.map((event) => ({
    event,
    lifecycle: c.nodes.get(event.id)?.lifecycle,
  }));
  writeNode(c, id, { ...node, container: { ...node.container, allowsPinning: allows } });
  const affected = [id, ...cleared.map((event) => event.id)];
  const reportPending = affected.map((childId) => stageDirty(c, childId));
  if (cleared.length > 0) linkChanges(c, affected);
  c.store.events.emit('container.allowsPinningChanged', { id, from, to: allows });
  for (const { event, lifecycle } of clearances) {
    const child = c.nodes.get(event.id);
    if (
      child?.lifecycle === lifecycle &&
      child?.lifecycle.state !== 'destroyed' &&
      getPinnedIndex(c, event.id) === null
    )
      c.store.events.emit('node.pinnedChanged', event);
  }
  for (const report of reportPending) report();
  scheduleNotify(c);
}
