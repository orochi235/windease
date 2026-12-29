import type { DepartureLayout, LayoutStrategy } from '../layout-types.js';
import type { Node, NodeId } from '../node.js';
import { trace } from '../trace.js';
import type { StoreCore } from './core.js';
import type { Store } from './store.js';
import { mutate } from './transaction.js';
import { recordTrialInput } from './trial.js';

type AnyStrategy = LayoutStrategy<unknown, string, unknown>;
type Hook = 'depart' | 'land';

/**
 * A container's host, called at fixed points of a move or raise so the writes
 * it makes belong to that operation. One that throws loses its own writes, and the operation stands.
 *
 * @internal
 */
export interface Participant {
  /** The strategy that would answer `hook`. Hosts sharing one that threw are skipped. */
  answers(hook: Hook): AnyStrategy | undefined;
  /** Drop what the container's state holds for `id`, which is leaving. */
  captureDeparture?(): DepartureLayout | undefined;
  depart(id: NodeId, context?: DepartureLayout): void;
  /** Whether this view shows the child. */
  includes?(child: Node): boolean;
  /** Place `ids`, which have arrived, among children shown by any view. */
  land(ids: NodeId[], promotedId: NodeId | undefined, includes: (child: Node) => boolean): void;
  /** A raise changed only the paint order; `previousOrder` is the one before it. */
  raised(previousOrder: readonly NodeId[], force: boolean): void;
}

const participants = new WeakMap<Store, Map<NodeId, Set<Participant>>>();
const revisions = new WeakMap<Set<Participant>, object>();

const watchers = new WeakMap<Store, Set<() => void>>();

export function watchParticipants(store: Store, listener: () => void): () => void {
  const listeners = watchers.get(store) ?? new Set();
  watchers.set(store, listeners);
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function participantsChanged(store: Store): void {
  const listeners = watchers.get(store);
  if (!listeners?.size) return;
  for (const listener of [...listeners]) {
    if (!listeners.has(listener)) continue;
    try {
      listener();
    } catch (error) {
      trace('layout', 'participant change listener threw', error);
    }
  }
}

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
  if (!hosts.has(participant)) {
    hosts.add(participant);
    revisions.set(hosts, {});
    participantsChanged(store);
  }
  return () => {
    if (!hosts.delete(participant)) return;
    revisions.set(hosts, {});
    if (hosts.size === 0 && parents.get(parentId) === hosts) parents.delete(parentId);
    participantsChanged(store);
  };
}

function hostsOf(c: StoreCore, parentId: NodeId): Set<Participant> | undefined {
  return participants.get(c.store)?.get(parentId);
}

function report(error: unknown): void {
  console.error('[windease] container host threw', error);
}

/**
 * The hosts to ask for `hook`, in order, one for each strategy. Container state
 * is shared, so the first whose hook does not throw answers for all of them.
 */
function* answering(hosts: ReadonlySet<Participant>, hook: Hook) {
  const asked = new Set<AnyStrategy>();
  for (const host of [...hosts]) {
    if (!hosts.has(host)) continue;
    const strategy = host.answers(hook);
    if (!strategy || asked.has(strategy)) continue;
    asked.add(strategy);
    yield { host, strategy };
  }
}

/**
 * The strategies `departFrom` would ask, in order, for a caller predicting what it leaves.
 *
 * @internal
 */
export function departStrategies(store: Store, parentId: NodeId): AnyStrategy[] {
  const hosts = participants.get(store)?.get(parentId);
  return hosts ? Array.from(answering(hosts, 'depart'), ({ strategy }) => strategy) : [];
}

function ask(c: StoreCore, parentId: NodeId, hook: Hook, call: (host: Participant) => void): void {
  const hosts = hostsOf(c, parentId);
  const revision = hosts && revisions.get(hosts);
  recordTrialInput(c.store, () => {
    const current = hostsOf(c, parentId);
    return (current && revisions.get(current)) === revision;
  });
  if (!hosts) return;
  for (const { host } of answering(hosts, hook)) {
    try {
      mutate(c, () => call(host));
      return;
    } catch (error) {
      report(error);
    }
  }
}

export function captureDeparture(c: StoreCore, parentId: NodeId) {
  const hosts = hostsOf(c, parentId);
  if (!hosts) return;
  const before = new Map<Participant, DepartureLayout>();
  for (const host of hosts) {
    try {
      const context = host.answers('depart') && host.captureDeparture?.();
      if (context) before.set(host, context);
    } catch (error) {
      report(error);
    }
  }
  return before;
}

export function departFrom(
  c: StoreCore,
  parentId: NodeId | undefined,
  id: NodeId,
  before?: ReadonlyMap<Participant, DepartureLayout>,
): void {
  if (parentId !== undefined)
    ask(c, parentId, 'depart', (host) => host.depart(id, before?.get(host)));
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
