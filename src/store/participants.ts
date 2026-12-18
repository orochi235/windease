import type { Node, NodeId } from '../node.js';
import type { StoreCore } from './core.js';
import type { Store } from './store.js';
import { mutate } from './transaction.js';

/**
 * A container's host, called at fixed points of a move or raise so the writes
 * it makes belong to that operation. One that throws loses its own writes, and the operation stands.
 *
 * @internal
 */
export interface Participant {
  /** The strategy that would answer `hook`. Hosts sharing one that threw are skipped. */
  answers(hook: 'depart' | 'land'): object | undefined;
  /** Drop what the container's state holds for `id`, which is leaving. */
  depart(id: NodeId): void;
  /** Whether this view shows the child. */
  includes?(child: Node): boolean;
  /** Place `ids`, which have arrived, among children shown by any view. */
  land(ids: NodeId[], promotedId: NodeId | undefined, includes: (child: Node) => boolean): void;
  /** A raise changed only the paint order; `previousOrder` is the one before it. */
  raised(previousOrder: readonly NodeId[], force: boolean): void;
}

const participants = new WeakMap<Store, Map<NodeId, Set<Participant>>>();

/** @internal */
export function registerParticipant(
  store: Store,
  parentId: NodeId,
  participant: Participant,
): () => void {
  const parents = participants.get(store) ?? new Map<NodeId, Set<Participant>>();
  participants.set(store, parents);
  const hosts = parents.get(parentId) ?? new Set();
  parents.set(parentId, hosts);
  hosts.add(participant);
  return () => {
    hosts.delete(participant);
    if (hosts.size === 0 && parents.get(parentId) === hosts) parents.delete(parentId);
  };
}

function hostsOf(c: StoreCore, parentId: NodeId): Set<Participant> | undefined {
  return participants.get(c.store)?.get(parentId);
}

function report(error: unknown): void {
  console.error('[windease] container host threw', error);
}

/** Container state is shared, so one host answers and the rest stand by for it. */
function ask(
  c: StoreCore,
  parentId: NodeId,
  hook: 'depart' | 'land',
  call: (host: Participant) => void,
): void {
  const hosts = hostsOf(c, parentId);
  if (!hosts) return;
  const failed = new Set<object>();
  for (const host of [...hosts]) {
    if (!hosts.has(host)) continue;
    const strategy = host.answers(hook);
    if (!strategy || failed.has(strategy)) continue;
    try {
      mutate(c, () => call(host));
      return;
    } catch (error) {
      failed.add(strategy);
      report(error);
    }
  }
}

export function departFrom(c: StoreCore, parentId: NodeId | undefined, id: NodeId): void {
  if (parentId !== undefined) ask(c, parentId, 'depart', (host) => host.depart(id));
}

/** Tell `parentId`'s host what arrived and is still there. */
export function landOn(
  c: StoreCore,
  parentId: NodeId,
  ids: readonly NodeId[],
  promotedId?: NodeId,
): void {
  const residents = ids.filter((id) => {
    const child = c.nodes.get(id);
    return child?.membership?.parentId === parentId && child.lifecycle.state !== 'destroyed';
  });
  if (residents.length === 0) return;
  const views = hostsOf(c, parentId);
  const includes = (child: Node) =>
    Array.from(views ?? []).some((view) => view.includes?.(child) ?? true);
  ask(c, parentId, 'land', (host) => host.land([...residents], promotedId, includes));
}

/** Every host holds its own panes, since each measures its own viewport. */
export function raisedIn(
  c: StoreCore,
  parentId: NodeId,
  previousOrder: readonly NodeId[],
  force: boolean,
): void {
  const hosts = hostsOf(c, parentId);
  if (!hosts) return;
  for (const host of [...hosts]) {
    if (!hosts.has(host)) continue;
    try {
      mutate(c, () => host.raised(previousOrder, force));
    } catch (error) {
      report(error);
    }
  }
}
