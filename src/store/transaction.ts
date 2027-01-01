import {
  changeStands,
  InvariantViolationError,
  noteCommittedWrite,
  noteRolledBack,
  runSynchronous,
} from '../errors.js';
import type { EventEmission } from '../events.js';
import type { Node, NodeId } from '../node.js';
import {
  enterResponseDelivery,
  leaveResponseDelivery,
  NOTIFICATION_LIMIT,
  noteDeliveryResponse,
  RESPONSE_DELIVERY_LIMIT,
  RESPONSE_LIMIT,
  type ResponseSource,
  responseDeliveryExceeded,
  setResponseSource,
} from '../response-limit.js';
import type { MachineName, PendingPublish } from '../throttle/index.js';
import type { PendingChange, StructuralLink } from '../throttle/publisher/mark.js';
import type { DirtyEntry } from '../throttle/publisher/state.js';
import { trace } from '../trace.js';
import { beginHistoryEvent } from './changes.js';
import { coreOf, type StoreCore, type SynchronousCallback } from './core.js';
import type { StoreEvents } from './events.js';
import { withLocksEnforced } from './locks.js';
import type { Store } from './store.js';

/** The `transaction.begin` / `transaction.end` pair a composite operation emits. */
export interface TransactionPair {
  readonly label?: string;
}

/** Queued in place of an event: a machine's own entry callback and subscribers. */
export const MACHINE = 'machine';

type DeliveryName = keyof StoreEvents | typeof MACHINE;

interface Delivery extends ResponseSource {
  readonly name: DeliveryName;
  readonly run: () => void;
  readonly dropped?: (() => void) | undefined;
  /** How many listener responses led to this one, known once it commits. */
  responses: number;
}

interface DirtyMark {
  readonly bypass: boolean;
  readonly machines: readonly MachineMark[];
}

/** A machine that changed, and the state it was in when the transaction began. */
interface MachineMark {
  readonly name: MachineName;
  readonly machine: { readonly state: string };
  readonly from: string;
}

/** What one outermost mutation has done so far, held until it commits. */
export interface Transaction {
  readonly queue: Delivery[];
  /** Kept only for a throttled store, like `links`. */
  dirty: Map<NodeId, DirtyMark> | null;
  links: StructuralLink[] | null;
  pair: TransactionPair | null;
  /** Something changed that the publisher must hear about. */
  touched: boolean;
  globals: boolean;
  flush: boolean;
  reset: boolean | ReadonlyMap<DirtyEntry, number>;
  duePublication: (() => void) | undefined;
  readonly pending: ReadonlyMap<NodeId, PendingPublish> | undefined;
  layoutChanges: Set<NodeId> | undefined;
  /** Who to tell whether the change stood, once the outermost call settles. */
  settling: Settlement[] | null;
}

interface Settlement {
  readonly done: (stood: boolean) => void;
  /** False once a nested call that contained the change has rolled back. */
  stands: boolean;
}

/** Events being delivered, and what still follows them. */
export interface DeliverySession {
  queue: Delivery[];
  at: number;
  current: Delivery | null;
  /** The pair reserved for this session, even before its begin is delivered. */
  pair: TransactionPair | null;
  began: boolean;
  /** Tell subscribers, once every event is out. */
  notify: (() => void) | null;
}

const NAMED_IN_LOOP_ERROR = 6;
// Subscriber flushes are synchronous and each nested notification uses stack space.
const notifications = new WeakMap<
  StoreCore,
  {
    depth: number;
    responses: number;
    error?: InvariantViolationError;
    owed?: (() => void) | undefined;
    stopped?: boolean;
  }
>();
const nothing = () => {};

interface RestoreWrites {
  readonly transactions: Map<StoreCore, { tx: Transaction; version: number }>;
  readonly previous: RestoreWrites | undefined;
}

let restoreWrites: RestoreWrites | undefined;

/** Put a history visit in every still-open transaction written by its restore. */
export function journalRestore(fn: () => void, undo: () => void): void {
  const scope: RestoreWrites = { transactions: new Map(), previous: restoreWrites };
  restoreWrites = scope;
  let stood = false;
  try {
    fn();
    stood = true;
  } catch (error) {
    stood = changeStands(error);
    throw error;
  } finally {
    restoreWrites = scope.previous;
    if (stood) {
      for (const [core, { tx, version }] of scope.transactions) {
        if (core.transaction === tx && core.version !== version)
          core.journal.note(scope, undo, undo);
      }
    }
  }
}

/**
 * Run `fn` as part of the open transaction, or in one of its own. Either way a
 * throw takes back everything `fn` wrote and every event it queued. Events
 * reach listeners once the outermost call commits, before it returns.
 */
export function mutate<T>(
  c: StoreCore,
  fn: () => T,
  pair?: TransactionPair,
  recordsVisits = true,
): T {
  assertMayChange(c);
  if (c.transaction) return savepoint(c, c.transaction, fn, pair, recordsVisits);
  const tx: Transaction = {
    queue: [],
    dirty: null,
    links: null,
    pair: pair ?? null,
    touched: false,
    globals: false,
    flush: false,
    reset: false,
    duePublication: undefined,
    pending: c.publisher.passthrough ? undefined : c.publisher.snapshotPending(),
    layoutChanges: undefined,
    settling: null,
  };
  c.transaction = tx;
  const version = c.version;
  c.journal.mark();
  let result: T;
  try {
    result = recordsVisits ? c.recordRecentTabChanges(fn) : fn();
  } catch (error) {
    if (c.version !== version) noteRolledBack(error);
    c.journal.undoTo(0);
    c.version = version;
    c.journal.clear();
    c.transaction = null;
    if (tx.queue.length > 0 && !c.trial) c.changes.undone();
    try {
      c.publisher.settleLayoutInputs(tx.layoutChanges);
      if (tx.duePublication && c.trial) queueMicrotask(tx.duePublication);
      else tx.duePublication?.();
    } catch (publicationError) {
      trace('store', 'publication after rollback threw', publicationError);
    } finally {
      settle(tx, false);
    }
    throw error;
  }
  const wrote = !c.trial && c.version !== version;
  if (wrote) c.changes.committed(c.journal, c.nodes, c.delivery?.pair ?? tx.pair);
  c.journal.clear();
  c.transaction = null;
  try {
    try {
      commit(c, tx);
    } finally {
      c.publisher.settleLayoutInputs(tx.layoutChanges);
      tx.duePublication?.();
    }
  } catch (error) {
    if (wrote) noteCommittedWrite(error);
    throw error;
  } finally {
    settle(tx, true);
  }
  return result;
}

function settle(tx: Transaction, committed: boolean): void {
  for (const { done, stands } of tx.settling ?? []) {
    try {
      done(committed && stands);
    } catch (error) {
      trace('store', 'transaction settlement callback threw', error);
    }
  }
}

/**
 * Ask to hear whether what was just written stands, once the outermost open
 * `store.transact` settles: `done(true)` after it commits and its events are
 * delivered, `done(false)` if it, or a nested call around the write, rolled back.
 * Returns false, and never calls `done`, when no transaction is open and the
 * write already stands. Pass it as a gesture's `settle`.
 *
 * @group Store
 */
export function whenTransactionSettles(store: Store, done: (stood: boolean) => void): boolean {
  const tx = coreOf(store).transaction;
  if (!tx) return false;
  tx.settling ??= [];
  tx.settling.push({ done, stands: true });
  return true;
}

function savepoint<T>(
  c: StoreCore,
  tx: Transaction,
  fn: () => T,
  pair?: TransactionPair,
  recordsVisits = true,
): T {
  const mark = c.journal.savepoint();
  const version = c.version;
  const { pair: outerPair, touched, globals, flush, reset } = tx;
  const queued = tx.queue.length;
  const linked = tx.links?.length ?? 0;
  const settling = tx.settling?.length ?? 0;
  tx.pair ??= pair ?? null;
  let result: T;
  try {
    result = recordsVisits ? c.recordRecentTabChanges(fn) : fn();
  } catch (error) {
    if (c.version !== version) noteRolledBack(error);
    c.journal.undoTo(mark.at);
    c.version = version;
    c.journal.release(mark);
    const reported = tx.queue.length > queued;
    tx.queue.length = queued;
    if (tx.links) tx.links.length = linked;
    for (const settlement of tx.settling?.slice(settling) ?? []) settlement.stands = false;
    Object.assign(tx, { pair: outerPair, touched, globals, flush, reset });
    if (reported && !c.trial) c.changes.undone();
    throw error;
  }
  c.journal.release(mark);
  if (restoreWrites && !c.trial && c.version !== version) {
    for (let scope: RestoreWrites | undefined = restoreWrites; scope; scope = scope.previous) {
      if (scope.transactions.get(c)?.tx !== tx) scope.transactions.set(c, { tx, version });
    }
  }
  return result;
}

/** A policy being asked, and the change it tried to make. */
export interface PolicyQuestion {
  refused: InvariantViolationError | null;
}

/** Refuse a change to the store from a policy, which may only answer. */
export function assertMayChange(c: StoreCore): void {
  if (!c.question) return;
  c.question.refused ??= new InvariantViolationError(
    'policy-mutation',
    'a policy may not change the store; return an answer, and make the change from a listener',
    {},
  );
  throw c.question.refused;
}

/**
 * Ask a host's policy a question. One that tries to change the store is logged
 * and answered by `builtIn`, even if it caught the refusal; any other error is
 * the caller's to handle.
 */
export function askPolicy<T>(store: Store, ask: () => T, builtIn: () => T): T {
  const c = coreOf(store);
  const outer = c.question;
  const question: PolicyQuestion = { refused: null };
  c.question = question;
  let answer: T | undefined;
  try {
    answer = ask();
  } catch (error) {
    if (!question.refused) throw error;
  } finally {
    c.question = outer;
  }
  if (!question.refused) return answer as T;
  console.error('[windease] policy tried to change the store', question.refused);
  return builtIn();
}

/** See `Store.transact`. */
export function transact<T>(c: StoreCore, fn: SynchronousCallback<T>, label?: string): void {
  // Each operation inside an explicit transaction records its own settled visit.
  mutate(c, () => runSynchronous('transact', fn), label === undefined ? {} : { label }, false);
  trace('store', `transact: ${label ?? '(unlabeled)'}`);
}

function commit(c: StoreCore, tx: Transaction): void {
  if (!tx.touched && tx.queue.length === 0 && !tx.pair && !tx.flush && !tx.reset) return;
  noteDeliveryResponse();
  if (!c.delivery && !tx.flush && !tx.reset && c.publisher.passthrough && c.emitter.unheard(tx)) {
    if (tx.touched) c.publisher.schedule();
    return;
  }
  holdDelivery(c, (session) => {
    const responses = session.current
      ? session.current.responses + 1
      : (notifications.get(c)?.responses ?? c.scheduledPublicationResponses);
    for (const queued of tx.queue) queued.responses = responses;
    const { pair } = tx;
    // Within a pair already open, a listener's change shares its undo step.
    if (pair && !session.pair) {
      session.pair = pair;
      session.queue.push({
        name: 'transaction.begin',
        run: () => {
          session.began = true;
          c.emitter.deliver('transaction.begin', beginHistoryEvent(pair));
        },
        responses,
      });
    }
    if (session.queue.length === 0) session.queue = tx.queue;
    else for (const queued of tx.queue) session.queue.push(queued);
    if (tx.touched) tell(c, tx);
    if (tx.reset) c.publisher.reset(tx.reset === true ? undefined : tx.reset);
    else if (tx.flush) c.publisher.flushNow();
  });
}

function tell(c: StoreCore, tx: Transaction): void {
  if (c.publisher.passthrough) {
    c.publisher.schedule();
    return;
  }
  const changes: PendingChange[] = [];
  for (const [id, { bypass, machines }] of tx.dirty ?? []) {
    changes.push({
      id,
      bypass,
      machines: machines.filter((m) => m.machine.state !== m.from).map((m) => m.name),
    });
  }
  c.publisher.commitChanges(changes, tx.links ?? [], tx.globals);
}

function queue(
  c: StoreCore,
  session: DeliverySession,
  name: DeliveryName,
  run: () => void,
  dropped: (() => void) | undefined,
): void {
  noteDeliveryResponse();
  const { current } = session;
  session.queue.push({
    name,
    run,
    dropped,
    responses: current
      ? current.responses + 1
      : (notifications.get(c)?.responses ?? c.scheduledPublicationResponses),
  });
}

/** Queue a delivery for commit, or make it now when nothing is open. */
export function afterCommit(
  c: StoreCore,
  name: DeliveryName,
  run: () => void,
  dropped?: () => void,
): void {
  if (c.transaction) c.transaction.queue.push({ name, run, dropped, responses: 0 });
  else holdDelivery(c, (session) => queue(c, session, name, run, dropped));
}

/** Run `fn` with every event it emits held, then deliver them in order. */
export function holdDelivery(c: StoreCore, fn: (session: DeliverySession) => void): void {
  if (c.delivery) {
    fn(c.delivery);
    return;
  }
  enterResponseDelivery();
  try {
    startDelivery(c, fn);
  } finally {
    leaveResponseDelivery();
  }
}

function startDelivery(c: StoreCore, fn: (session: DeliverySession) => void): void {
  const session: DeliverySession = {
    queue: [],
    at: 0,
    current: null,
    pair: null,
    began: false,
    notify: null,
  };
  c.delivery = session;
  let error: InvariantViolationError | undefined;
  try {
    fn(session);
    error = withLocksEnforced(deliver, c, session);
  } finally {
    c.delivery = null;
  }
  const notification = notifications.get(c);
  if (error && notification) notification.error ??= error;
  if (session.notify) notifyAfterDelivery(c, session.notify, session.current?.responses, error);
  if (error && !notifications.has(c)) throw error;
}

/** Deliver until nothing is left, closing the open pair each time the queue runs dry. */
function deliver(c: StoreCore, session: DeliverySession): InvariantViolationError | undefined {
  for (;;) {
    const next = session.queue[session.at];
    if (next) {
      if (responseDeliveryExceeded(next.responses)) return abandonLoop(c, session, next);
      session.at += 1;
      session.current = next;
      const source = setResponseSource(next);
      try {
        next.run();
      } catch (error) {
        // Listeners' own errors are caught where they are called. A machine reports a loop.
        if (!(error instanceof InvariantViolationError)) throw error;
        abandon(c, session);
        return error;
      } finally {
        setResponseSource(source);
      }
      if (responseDeliveryExceeded(next.responses)) return abandonLoop(c, session, next);
    } else if (session.pair) {
      closePair(c, session);
      if (session.current && responseDeliveryExceeded(session.current.responses))
        return abandonLoop(c, session, session.current);
    } else return undefined;
  }
}

function closePair(c: StoreCore, session: DeliverySession): void {
  const { pair } = session;
  session.pair = null;
  session.began = false;
  // It answers whatever came last, so a listener that keeps reopening the pair is a loop too.
  const name = 'transaction.end';
  session.current = { name, run: nothing, responses: session.current?.responses ?? 0 };
  const source = setResponseSource(session.current);
  try {
    c.emitter.deliver(name, { ...pair });
  } finally {
    setResponseSource(source);
  }
}

/** Drop what is queued unheard. What committed stands. */
function abandon(c: StoreCore, session: DeliverySession): void {
  dropUnheard(session);
  // A history listener still needs its pair closed, or it would never record again.
  if (session.began) closePair(c, session);
  dropUnheard(session);
  session.pair = null;
  c.changes.undone();
}

function dropUnheard(session: DeliverySession): void {
  for (let at = session.at; at < session.queue.length; at++) session.queue[at]?.dropped?.();
  session.queue.length = session.at;
}

/** Stop a loop of listeners. */
function abandonLoop(
  c: StoreCore,
  session: DeliverySession,
  next: Delivery,
): InvariantViolationError {
  const limit = next.responses > RESPONSE_LIMIT ? RESPONSE_LIMIT : RESPONSE_DELIVERY_LIMIT;
  const events = [...session.queue.slice(Math.max(0, session.at - NAMED_IN_LOOP_ERROR), session.at)]
    .map(({ name }) => name)
    .concat(next.name);
  abandon(c, session);
  trace('store', `event loop: stopped after ${limit} responses`, events);
  return new InvariantViolationError(
    'event-loop',
    `listeners kept answering each other past ${limit} changes: … → ${events.join(' → ')}`,
    { events },
  );
}

/** Tell subscribers, after any events still being delivered. */
export function notifyAfterDelivery(
  c: StoreCore,
  notify: () => void,
  responses = 0,
  deliveryError?: InvariantViolationError,
): void {
  if (c.delivery) {
    c.delivery.notify = notify;
    return;
  }
  enterResponseDelivery();
  try {
    deliverNotification(c, notify, responses, deliveryError);
  } finally {
    leaveResponseDelivery();
  }
}

function deliverNotification(
  c: StoreCore,
  notify: () => void,
  responses: number,
  deliveryError: InvariantViolationError | undefined,
): void {
  const parent = notifications.get(c);
  const chain = parent ?? { depth: 0, responses: 0 };
  const previousResponses = chain.responses;
  chain.responses =
    Math.max(responses, parent ? previousResponses : c.scheduledPublicationResponses) + 1;
  if (deliveryError) chain.error ??= deliveryError;
  if (chain.depth >= NOTIFICATION_LIMIT || responseDeliveryExceeded(chain.responses)) {
    chain.error ??= new InvariantViolationError(
      'event-loop',
      'listeners kept answering each other through publication',
      {},
    );
  }
  if (chain.error) chain.owed = notify;
  if (parent && chain.error) {
    chain.responses = previousResponses;
    return;
  }
  if (!parent) notifications.set(c, chain);
  chain.depth++;
  try {
    if (!chain.error) {
      const source = setResponseSource({});
      try {
        withLocksEnforced(notify, undefined, undefined);
      } finally {
        setResponseSource(source);
      }
      if (responseDeliveryExceeded(chain.responses)) {
        chain.error ??= new InvariantViolationError(
          'event-loop',
          'listeners kept answering each other through publication',
          {},
        );
      }
    }
    if (!parent && chain.owed) {
      chain.stopped = true;
      chain.responses = 0;
      const final = chain.owed;
      chain.owed = undefined;
      withLocksEnforced(final, undefined, undefined);
    }
  } finally {
    chain.depth--;
    chain.responses = previousResponses;
    if (!parent) notifications.delete(c);
  }
  if (!parent && chain.error) throw chain.error;
}

/** Infinity requests a clock turn after a stopped chain's final sweep. */
export function publicationFeedback(c: StoreCore): number {
  const chain = notifications.get(c);
  if (chain?.stopped) return Infinity;
  const inherited = chain?.responses ?? c.scheduledPublicationResponses;
  return inherited ? Math.max(inherited, c.delivery?.current?.responses ?? 0) : 0;
}

export function withPublicationResponses(c: StoreCore, responses: number, run: () => void): void {
  const outer = c.scheduledPublicationResponses;
  c.scheduledPublicationResponses = responses;
  try {
    run();
  } finally {
    c.scheduledPublicationResponses = outer;
  }
}

/** A stopped notification chain leaves further writes to the scheduler. */
export function publicationStopped(c: StoreCore): boolean {
  return notifications.get(c)?.error !== undefined;
}

/** A reset in the final sweep resyncs immediately and reports it in a later turn. */
export function deferStoppedNotification(
  c: StoreCore,
  notify: () => void,
  defer: (run: () => void) => void,
): boolean {
  const chain = notifications.get(c);
  if (!chain?.stopped) return false;
  if (!chain.owed)
    defer(() => {
      if (chain.owed) notifyAfterDelivery(c, chain.owed);
    });
  chain.owed = notify;
  return true;
}

export interface DirtyOptions {
  readonly bypass?: boolean;
  /** The machine that changed, with the state it left. */
  readonly machine?: MachineMark;
}

/** Mark `id` for publication. */
export function markDirty(c: StoreCore, id: NodeId, opts?: DirtyOptions): void {
  const tx = c.transaction;
  if (c.publisher.passthrough) {
    if (tx) tx.touched = true;
    else c.publisher.schedule();
    return;
  }
  if (!tx) {
    c.publisher.markDirty(id, {
      bypass: opts?.bypass ?? false,
      ...(opts?.machine ? { machine: opts.machine.name } : {}),
    });
    return;
  }
  tx.touched = true;
  tx.dirty ??= new Map();
  const { dirty } = tx;
  const prior = dirty.get(id);
  const added = opts?.machine;
  const machines = prior?.machines ?? [];
  const known = !added || machines.some(({ machine }) => machine === added.machine);
  const bypass = (prior?.bypass ?? false) || (opts?.bypass ?? false);
  if (prior && known && bypass === prior.bypass) return;
  c.journal.note(c.publisher, id, () => {
    if (prior) dirty.set(id, prior);
    else dirty.delete(id);
  });
  dirty.set(id, { bypass, machines: known ? machines : [...machines, added] });
  return;
}

/** Report a finished write to `id` that cannot fail, sparing it a transaction of its own. */
export function reportWrite<K extends keyof StoreEvents>(
  c: StoreCore,
  id: NodeId,
  ...event: EventEmission<StoreEvents, K>
): void {
  const alone = !c.transaction && !c.publisher.passthrough;
  if (alone) {
    holdDelivery(c, () => {
      const reportPending = c.publisher.stageDirty(id);
      c.store.events.emit<K>(...event);
      reportPending?.();
    });
  } else {
    markDirty(c, id);
    c.store.events.emit<K>(...event);
  }
}

/** Publish these records together. */
export function linkChanges(c: StoreCore, ids: readonly NodeId[]): void {
  if (c.publisher.passthrough) return;
  const tx = c.transaction;
  if (tx) {
    tx.links ??= [];
    tx.links.push({ ids });
  } else c.publisher.joinStructuralChanges(ids);
}

/** Mark a registration, linked with the parent whose order now names it. */
export function markRegistered(c: StoreCore, id: NodeId, parentId: NodeId | undefined): void {
  markDirty(c, id, { bypass: true });
  if (parentId === undefined) markGlobalsDirty(c);
  else markDirty(c, parentId, { bypass: true });
  const tx = c.transaction;
  if (!tx || c.publisher.passthrough) return;
  tx.links ??= [];
  tx.links.push({ ids: parentId === undefined ? [id] : [id, parentId], registers: id });
}

export function markGlobalsDirty(c: StoreCore): void {
  const tx = c.transaction;
  if (!tx) {
    c.publisher.markGlobalsDirty();
    return;
  }
  tx.touched = true;
  tx.globals = true;
}

export function flushNow(c: StoreCore): void {
  assertMayChange(c);
  if (c.transaction) c.transaction.flush = true;
  else c.publisher.flushNow();
}

export function resetPublished(c: StoreCore, settled?: ReadonlyMap<DirtyEntry, number>): void {
  assertMayChange(c);
  const tx = c.transaction;
  if (!tx) c.publisher.reset(settled);
  else if (!tx.reset || tx.reset === true) tx.reset = settled ?? true;
}

/** @internal Whether a live registration can still be rolled back. */
export function registrationPending(store: Store, node: Node): boolean {
  const c = coreOf(store);
  return c.journal.keeping && c.journal.registrationPending(c.nodes, node);
}
