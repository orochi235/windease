import { InvariantViolationError } from '../errors.js';
import type { AnyLayoutStrategy, DepartureLayout } from '../layout-types.js';
import type { LifecycleCap, NodeId } from '../node.js';
import { RESPONSE_LIMIT } from '../response-limit.js';
import { trace } from '../trace.js';
import {
  arrivalVisit,
  isLiveResident,
  isSameRecord,
  type RecordRef,
  type StoreCore,
} from './core.js';
import { captureContainerStrategy } from './installation.js';
import type { DepartureAnswer } from './options.js';
import type { Store } from './store.js';
import { mutate } from './transaction.js';
import { recordTrialInput } from './trial.js';
import { writeIdentity } from './write.js';

type AnyStrategy = AnyLayoutStrategy;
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
  depart(id: NodeId, context?: DepartureLayout): true | void;
  /** Place `ids`, which have arrived, among children shown by any view. */
  land(ids: NodeId[], promotedId: NodeId | undefined): void;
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
export function* projectedDepartures(store: Store, parentId: NodeId) {
  const hosts = participants.get(store)?.get(parentId);
  if (!hosts) return;
  for (const { host, strategy } of answering(hosts, 'depart')) {
    let context: DepartureLayout | undefined;
    try {
      context = host.captureDeparture?.();
    } catch (error) {
      trace('layout', 'Could not capture projected departure layout', error);
    }
    yield { strategy, context };
  }
}

/** Whether `departFrom` may ask `strategy`, without reading any host's layout. @internal */
export function mayDepart(store: Store, parentId: NodeId, strategy: AnyStrategy): boolean {
  const hosts = participants.get(store)?.get(parentId);
  return !!hosts && [...answering(hosts, 'depart')].some((asked) => asked.strategy === strategy);
}

interface OwedLanding {
  readonly kind: 'land';
  readonly arrivals: readonly { record: RecordRef; visit: object | undefined }[];
  readonly promotedId: NodeId | undefined;
  readonly afterLanding: ((deferred: boolean) => void) | undefined;
  readonly previous: OwedHook | undefined;
}

interface OwedDeparture {
  readonly kind: 'depart';
  readonly id: NodeId;
  readonly before: DepartureLayouts | undefined;
  readonly answer: DepartureAnswer | undefined;
  readonly previous: OwedHook | undefined;
}

type OwedHook = OwedLanding | OwedDeparture;

const releaseAfterDeparture = new WeakMap<OwedDeparture, () => void>();
const deliveredDepartures = new WeakMap<OwedDeparture, OwedDeparture>();
const scheduledBatchDepartures = new WeakMap<object, OwedDeparture>();

class HookLoopError extends InvariantViolationError {}

interface HookFrame {
  draining?: readonly OwedHook[];
}

const activeHooks = new WeakMap<LifecycleCap, HookFrame>();
const owedHooks = new WeakMap<object, OwedHook>();

function ask(
  c: StoreCore,
  parentId: NodeId,
  hook: Hook,
  call: (host: Participant, strategy: AnyStrategy) => true | void,
): AnyStrategy | undefined {
  const hosts = hostsOf(c, parentId);
  const revision = hosts && revisions.get(hosts);
  recordTrialInput(c.store, () => {
    const current = hostsOf(c, parentId);
    return (current && revisions.get(current)) === revision;
  });
  const parent = c.nodes.get(parentId);
  if (!hosts || !parent) return undefined;
  const lifecycle = parent.lifecycle;
  const outer = activeHooks.get(lifecycle);
  const frame: HookFrame = outer ?? {};
  if (!outer) activeHooks.set(lifecycle, frame);
  let answered: AnyStrategy | undefined;
  try {
    for (const { host, strategy } of answering(hosts, hook)) {
      try {
        if (mutate(c, () => call(host, strategy))) answered = strategy;
        break;
      } catch (error) {
        if (error instanceof HookLoopError) throw error;
        report(error);
      }
    }
    if (!outer) {
      let responses = 0;
      while (owedHooks.has(frame)) {
        const pending: OwedHook[] = [];
        for (let item = owedHooks.get(frame); item; item = item.previous) pending.push(item);
        writeIdentity(c, owedHooks, frame, undefined);
        if (++responses > RESPONSE_LIMIT) {
          const ids = pending.flatMap((entry) =>
            entry.kind === 'depart' ? [entry.id] : entry.arrivals.map(({ record }) => record.id),
          );
          const message = `container hooks in ${parentId} kept responding past ${RESPONSE_LIMIT} changes`;
          trace('store', message, ids);
          throw new HookLoopError('event-loop', message, { parentId, ids });
        }
        frame.draining = pending.reverse();
        for (const entry of frame.draining) {
          if (entry.kind === 'depart' && deliveredDepartures.has(entry)) continue;
          if (entry.kind === 'depart') {
            finishDeparture(c, parent, entry);
          } else {
            deliverLanding(c, parent, entry.arrivals, entry.promotedId);
            entry.afterLanding?.(true);
          }
        }
      }
    }
  } finally {
    if (!outer) activeHooks.delete(lifecycle);
  }
  return answered;
}

/** What each host of a container was laid out with, read before a child leaves it. */
interface DepartureLayouts {
  readonly isCurrent: () => boolean;
  readonly contexts: ReadonlyMap<Participant, { strategy: AnyStrategy; layout: DepartureLayout }>;
}

export function captureDeparture(c: StoreCore, parentId: NodeId): DepartureLayouts | undefined {
  const hosts = hostsOf(c, parentId);
  if (!hosts) return;
  const isCurrent = captureContainerStrategy(c.store, parentId);
  const contexts = new Map<Participant, { strategy: AnyStrategy; layout: DepartureLayout }>();
  for (const host of hosts) {
    try {
      const strategy = host.answers('depart');
      const layout = strategy && host.captureDeparture?.();
      if (strategy && layout) contexts.set(host, { strategy, layout });
    } catch (error) {
      report(error);
    }
  }
  return { isCurrent, contexts };
}

export function departFrom(
  c: StoreCore,
  parentId: NodeId | undefined,
  id: NodeId,
  before?: DepartureLayouts,
  answer?: DepartureAnswer,
): void {
  const parent = parentId === undefined ? undefined : c.nodes.get(parentId);
  if (!parent) return;
  const frame = activeHooks.get(parent.lifecycle);
  if (frame) {
    queueDeparture(c, frame, id, before, answer);
  } else {
    deliverDeparture(c, parent.id, id, before, answer);
  }
}

function queueDeparture(
  c: StoreCore,
  frame: object,
  id: NodeId,
  before: DepartureLayouts | undefined,
  answer?: DepartureAnswer,
): OwedDeparture {
  const departure: OwedDeparture = {
    kind: 'depart',
    id,
    before,
    answer,
    previous: owedHooks.get(frame),
  };
  writeIdentity(c, owedHooks, frame, departure);
  return departure;
}

function finishDeparture(c: StoreCore, parent: RecordRef, departure: OwedDeparture): void {
  writeIdentity(c, deliveredDepartures, departure, departure);
  if (isSameRecord(c, parent.id, parent.lifecycle))
    deliverDeparture(c, parent.id, departure.id, departure.before, departure.answer);
  releaseAfterDeparture.get(departure)?.();
  writeIdentity(c, releaseAfterDeparture, departure, undefined);
}

/** Let the hosted departure answer before float release checks whether it was handled. */
export function afterPendingDeparture(
  c: StoreCore,
  parentId: NodeId,
  id: NodeId,
  release: () => void,
): boolean {
  const parent = c.nodes.get(parentId);
  const frame = parent && activeHooks.get(parent.lifecycle);
  if (!frame) return false;
  for (let hook = owedHooks.get(frame); hook; hook = hook.previous) {
    if (hook.kind !== 'depart' || hook.id !== id || deliveredDepartures.has(hook)) continue;
    writeIdentity(c, releaseAfterDeparture, hook, release);
    return true;
  }
  return false;
}

function deliverDeparture(
  c: StoreCore,
  parentId: NodeId,
  id: NodeId,
  before: DepartureLayouts | undefined,
  answer?: DepartureAnswer,
): void {
  const answered = ask(c, parentId, 'depart', (host, strategy) => {
    const context = before?.isCurrent() ? before.contexts.get(host) : undefined;
    return host.depart(id, context?.strategy === strategy ? context.layout : undefined);
  });
  if (answered) answer?.(id, parentId, answered);
}

/** Children a batch has taken from a container whose host has yet to hear of each. A batch
 *  nested in a hook owes its own, ahead of the `outer` one's. */
interface OwedDepartures {
  /** One token for each child, marked in `delivered` once its host has been told. */
  readonly children: ReadonlyMap<NodeId, object>;
  /** What each host was laid out with before any of them left. */
  readonly before: DepartureLayouts | undefined;
  readonly outer: OwedDepartures | undefined;
}

const owedDepartures = new WeakMap<LifecycleCap, OwedDepartures>();
const delivered = new WeakMap<object, object>();

/**
 * Tell each source's host of the children a batch took from it, in order and once each. A hook
 * that puts one back has it told of that child first, so what it holds never counts one twice.
 */
export function departBatch(
  c: StoreCore,
  leaving: readonly { readonly source: RecordRef; readonly id: NodeId }[],
  before: ReadonlyMap<NodeId, DepartureLayouts | undefined>,
): void {
  const owed = new Map<RecordRef, Map<NodeId, object>>();
  for (const { source, id } of leaving) {
    const children = owed.get(source);
    if (children) children.set(id, {});
    else owed.set(source, new Map([[id, {}]]));
  }
  for (const [{ id, lifecycle }, children] of owed) {
    const outer = owedDepartures.get(lifecycle);
    writeIdentity(c, owedDepartures, lifecycle, { children, before: before.get(id), outer });
  }
  for (const { source, id } of leaving) {
    if (isSameRecord(c, source.id, source.lifecycle)) departOwed(c, source.id, id);
  }
  for (const { lifecycle } of owed.keys()) {
    writeIdentity(c, owedDepartures, lifecycle, owedDepartures.get(lifecycle)?.outer);
  }
}

/** Retire a reused ID's old strategy state before its replacement can write state of its own. */
function flushDeparturesBeforeRegistration(
  c: StoreCore,
  parent: RecordRef,
  id: NodeId,
  frame: HookFrame,
): void {
  const pending: OwedDeparture[] = [];
  for (let entry = owedHooks.get(frame); entry; entry = entry.previous) {
    if (entry.kind === 'depart' && entry.id === id) pending.push(entry);
  }
  for (const entry of frame.draining ?? []) {
    if (entry.kind === 'depart' && entry.id === id && !deliveredDepartures.has(entry))
      finishDeparture(c, parent, entry);
  }
  for (const entry of pending.reverse()) {
    if (!deliveredDepartures.has(entry)) finishDeparture(c, parent, entry);
  }
}

/** Tell `parentId`'s host that `id` left, if a batch still owes it that. Call it before `id`
 *  arrives there again. */
export function departOwed(
  c: StoreCore,
  parentId: NodeId,
  id: NodeId,
  beforeRegistration = false,
): void {
  const parent = c.nodes.get(parentId);
  if (!parent) return;
  const frame = activeHooks.get(parent.lifecycle);
  if (beforeRegistration && frame) flushDeparturesBeforeRegistration(c, parent, id, frame);
  let owed = owedDepartures.get(parent.lifecycle);
  for (; owed; owed = owed.outer) {
    const departure = owed.children.get(id);
    if (!departure) continue;
    if (delivered.has(departure)) {
      const scheduled = beforeRegistration && scheduledBatchDepartures.get(departure);
      if (scheduled && !deliveredDepartures.has(scheduled)) finishDeparture(c, parent, scheduled);
      continue;
    }
    writeIdentity(c, delivered, departure, departure);
    // Registration is the deadline for telling the host about an older child with this ID.
    if (frame && !beforeRegistration) {
      writeIdentity(
        c,
        scheduledBatchDepartures,
        departure,
        queueDeparture(c, frame, id, owed.before),
      );
    } else {
      deliverDeparture(c, parentId, id, owed.before);
    }
  }
}

/** Tell `parentId`'s host what arrived and is still there. */
export function landOn(
  c: StoreCore,
  parentId: NodeId,
  ids: readonly NodeId[],
  promotedId?: NodeId,
  afterLanding?: (deferred: boolean) => void,
): void {
  const parent = c.nodes.get(parentId);
  if (!parent) return;
  const arrivals = ids.flatMap((id) => {
    const record = c.nodes.get(id);
    return record && isLiveResident(c, record, parent)
      ? [{ record, visit: arrivalVisit(record.lifecycle) }]
      : [];
  });
  if (arrivals.length === 0) return;
  const frame = activeHooks.get(parent.lifecycle);
  if (frame) {
    // A hook computes its return value from the state it was given. Apply structural hooks after it.
    for (const { record } of arrivals) departOwed(c, parentId, record.id);
    writeIdentity(c, owedHooks, frame, {
      kind: 'land',
      arrivals,
      promotedId,
      afterLanding,
      previous: owedHooks.get(frame),
    });
    return;
  }
  deliverLanding(c, parent, arrivals, promotedId);
  afterLanding?.(false);
}

function deliverLanding(
  c: StoreCore,
  parent: RecordRef,
  arrivals: OwedLanding['arrivals'],
  promotedId: NodeId | undefined,
): void {
  const current = ({ record, visit }: OwedLanding['arrivals'][number]) =>
    isLiveResident(c, record, parent) && arrivalVisit(record.lifecycle) === visit;
  for (const arrival of arrivals) {
    if (current(arrival)) departOwed(c, parent.id, arrival.record.id);
  }
  const residents = arrivals.filter(current).map(({ record }) => record.id);
  if (residents.length > 0)
    ask(c, parent.id, 'land', (host) => host.land([...residents], promotedId));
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
