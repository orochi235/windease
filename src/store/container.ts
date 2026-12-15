import { CapabilityMissingError, InvariantViolationError } from '../errors.js';
import { resolveLock } from '../lock.js';
import type { LifecycleCap, NodeId } from '../node.js';
import { isRecord, sameConfig } from '../same-config.js';
import { trace } from '../trace.js';
import {
  assertStructuralChange,
  assertUnlocked,
  replaceContainer,
  requireNode,
  type StoreCore,
  scheduleNotify,
  stageContainerReplacement,
} from './core.js';
import { markPopulating } from './move/settle.js';
import type { MutateOptions } from './options.js';
import { clearChildPins } from './pins.js';
import { getPinnedIndex } from './reads.js';

const pendingStrategyResets = new WeakMap<StoreCore, Map<NodeId, () => void>>();
const containerInstallations = new WeakMap<LifecycleCap, object>();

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
  if (isRecord(patch) && 'activeId' in patch) {
    c.populating.delete(id);
  }
  // Value equality, not reference: the merge branch always allocates, so a
  // host recomputing config from a ResizeObserver would otherwise emit and
  // notify on every tick that changed nothing.
  if (sameConfig(next, from)) return;
  const reportPending = stageContainerReplacement(c, id, (cap) => ({ ...cap, config: next }));
  c.store.events.emit('container.configChanged', { id, from, to: next });
  reportPending();
  scheduleNotify(c);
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
  c.store.updateContainerConfig(id, { activeId: childId }, { ...opts, force: true });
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
  // A strategy-change listener can install new state synchronously. Publish
  // the reset before reporting that nested state write.
  const reset = pendingStrategyResets.get(c)?.get(id);
  reset?.();
  const live = c.nodes.get(id);
  if (
    live?.lifecycle !== node.lifecycle ||
    live.container?.strategyId !== node.container.strategyId ||
    containerInstallations.get(node.lifecycle) !== installation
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
  c.nodes.set(id, {
    ...node,
    container: { ...node.container, strategyId, state: undefined },
  });
  const reportPending = c.publisher.stageDirty(id);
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
  assertUnlocked(c, id, 'arrange', 'ensureContainer', opts);
  c.nodes.set(id, {
    ...node,
    container: { strategyId, config, childOrder: [], allowsPinning: true },
  });
  markPopulating(c, id);
  const reportPending = c.publisher.stageDirty(id, { bypass: true });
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
  c.nodes.set(id, next);
  containerInstallations.set(node.lifecycle, {});
  c.populating.delete(id);
  const reportPending = c.publisher.stageDirty(id, { bypass: true });
  c.store.events.emit('container.removed', { id, strategyId });
  const live = c.nodes.get(id);
  if (
    (from.accept || from.dragOut) &&
    live?.lifecycle === next.lifecycle &&
    live.lock === next.lock
  ) {
    c.store.events.emit('node.lockChanged', { id, from: { ...from }, to: { ...to } });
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
  c.nodes.set(id, { ...node, container: { ...node.container, allowsPinning: allows } });
  const affected = [id, ...cleared.map((event) => event.id)];
  const reportPending = affected.map((childId) => c.publisher.stageDirty(childId));
  if (cleared.length > 0) c.publisher.joinStructuralChanges(affected);
  c.store.events.emit('container.allowsPinningChanged', { id, from, to: allows });
  for (const { event, lifecycle } of clearances) {
    const child = c.nodes.get(event.id);
    if (
      child?.lifecycle === lifecycle &&
      child?.membership?.parentId === id &&
      getPinnedIndex(c, event.id) === null
    )
      c.store.events.emit('node.pinnedChanged', event);
  }
  for (const report of reportPending) report();
  scheduleNotify(c);
}
