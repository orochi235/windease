import { InvariantViolationError } from './errors.js';
import type { NodeId } from './node.js';
import {
  enterResponseDelivery,
  leaveResponseDelivery,
  noteDeliveryResponse,
  RESPONSE_DELIVERY_LIMIT,
  RESPONSE_LIMIT,
  type ResponseSource,
  responseDeliveryExceeded,
  setResponseSource,
} from './response-limit.js';
import { trace } from './trace.js';

function catchRejection(result: unknown, report: (error: unknown) => void): void {
  if (result != null && typeof (result as PromiseLike<unknown>).then === 'function') {
    void Promise.resolve(result).catch(report);
  }
}

/** The transition table defining a {@link Machine}: its initial state, which
 *  events move it where, and optional per-state entry callbacks. */
export interface MachineDef<S extends string, E extends string> {
  initial: S;
  transitions: { [from in S]?: { [event in E]?: S } };
  onEnter?: { [s in S]?: (m: Machine<S, E>) => void };
}

/** Notified after each accepted transition, with the new state, the previous
 *  one, and the event that caused it. */
export type MachineSubscriber<S extends string, E extends string> = (
  next: S,
  prev: S,
  event: E,
) => void;

/** Told of a transition as it happens, ahead of everyone else. `announce` queues the machine's own
 *  entry callback and subscribers where it is called, or once every observer has run. An observer
 *  calls it after its own event and before it changes anything else, so all three are heard in the
 *  order the changes were made. */
export type MachineObserver<S extends string, E extends string> = (
  next: S,
  prev: S,
  event: E,
  announce: () => void,
) => void;

const nothing = () => {};

interface Transition<S extends string, E extends string> extends ResponseSource {
  identity: object;
  owner?: MachineOwner;
  next: S;
  prev: S;
  event: E;
  subscribers: MachineSubscriber<S, E>[];
  /** How many delivery responses led to this one, within the delivery it joined. */
  responses: number;
}

/** Subscribers kept answering each other: what was accepted stands, and the rest goes unheard. */
function loopError<S extends string, E extends string>({
  prev,
  next,
  responses,
}: Transition<S, E>) {
  const limit = responses > RESPONSE_LIMIT ? RESPONSE_LIMIT : RESPONSE_DELIVERY_LIMIT;
  trace('store', `machine loop: stopped after ${limit} responses at ${prev} → ${next}`);
  return new InvariantViolationError(
    'event-loop',
    `machine subscribers kept answering each other past ${limit} changes: … → ${prev} → ${next}`,
    { prev, next },
  );
}

interface Reservation {
  owned: boolean;
  ready: boolean;
  run: (responses?: number) => void;
  responses?: number;
}

interface Reservations {
  owner: MachineOwner;
  queue: Reservation[];
  at: number;
}

interface ResponseChain {
  respondingTo: number | undefined;
  error?: InvariantViolationError;
}

let responseChain: ResponseChain | undefined;

const OBSERVE_TRANSITIONS = Symbol('observeTransitions');
const RESTORE_STATE = Symbol('restoreState');
const CAPTURE_STATE = Symbol('captureState');
const ASSERT_OWNER = Symbol('assertMachineOwner');
const OWN = Symbol('ownMachine');

/** The store a registered machine belongs to, which runs its transitions. */
export interface MachineOwner {
  /** Run `machine`'s transition as a mutation, undone if it throws. */
  around<S extends string, E extends string>(
    machine: Machine<S, E>,
    advance: () => void,
    next: S,
    id: NodeId,
  ): void;
  /** Tell the machine's entry callback and subscribers once the mutation commits. */
  defer(deliver: (responses: number) => void, dropped: () => void): void;
}

/** Refuse to register a machine a different node or store already owns. */
export function assertMachineOwner<S extends string, E extends string>(
  machine: Machine<S, E>,
  owner: MachineOwner,
  id: NodeId,
): void {
  machine[ASSERT_OWNER](owner, id);
}

/** Make a store the one that runs a machine's transitions, so a raw `send` is a mutation of it. */
export function ownMachine<S extends string, E extends string>(
  machine: Machine<S, E>,
  owner: MachineOwner,
  id: NodeId,
): () => void {
  return machine[OWN](owner, id);
}

/** Put a machine back in a state it was in, telling nobody. */
export function restoreState<S extends string, E extends string>(
  machine: Machine<S, E>,
  state: S,
): void {
  machine[RESTORE_STATE](state);
}

/** Capture everything a transaction must restore before a machine advances. */
export function captureMachineState<S extends string, E extends string>(
  machine: Machine<S, E>,
): () => void {
  return machine[CAPTURE_STATE]();
}

/** Observe an accepted transition before its entry callback and public subscribers. */
export function observeTransitions<S extends string, E extends string>(
  machine: Machine<S, E>,
  observer: MachineObserver<S, E>,
): () => void {
  return machine[OBSERVE_TRANSITIONS](observer);
}

/**
 * A minimal state machine backing every node capability. Transitions are
 * total: an event with no entry in the table is refused and `send` returns
 * `false` rather than throwing, so callers test rather than catch.
 *
 * Mutable and identity-stable, unlike the `Node` records that hold it.
 */
export class Machine<S extends string, E extends string = string> {
  #state: S;
  private readonly def: MachineDef<S, E>;
  private readonly subs = new Set<MachineSubscriber<S, E>>();
  private readonly observers = new Set<MachineObserver<S, E>>();
  private readonly pending: Transition<S, E>[] = [];
  private delivering = false;
  private reservations: Reservations | undefined;
  private lastOwnedDelivery: Transition<S, E> | undefined;
  private readonly entries: Transition<S, E>[] = [];
  private entering: Transition<S, E> | undefined;
  /** Keep only the identity, so completed deliveries can release their subscriber snapshots. */
  private latest: object | undefined;
  private owners: Set<{ owner: MachineOwner; id: NodeId }> | undefined;
  private ownership: { owner: MachineOwner; id: NodeId } | undefined;

  constructor(def: MachineDef<S, E>) {
    this.def = def;
    this.#state = def.initial;
  }

  get state(): S {
    return this.#state;
  }

  can(event: E): boolean {
    return this.next(event) !== undefined;
  }

  send(event: E): boolean {
    const next = this.next(event);
    if (next === undefined) return false;
    const binding = this.ownership;
    if (binding) {
      const { owner, id } = binding;
      owner.around(this, () => this.advance(owner, next, event), next, id);
      return true;
    }
    const transition = this.accept(next, event);
    const observers = [...this.observers];
    const announce = () =>
      this.deliver(transition, () => {
        const { prev } = transition;
        for (const observer of observers) {
          if (!this.observers.has(observer)) continue;
          const report = (error: unknown) =>
            trace('store', `machine observer threw after ${prev} → ${next}`, error);
          try {
            catchRejection(observer(next, prev, event, nothing), report);
          } catch (error) {
            report(error);
          }
        }
        this.runEntry(transition);
      });
    if (this.reservations)
      this.reservations.queue.push({ owned: false, ready: true, run: announce });
    else announce();
    return true;
  }

  private accept(next: S, event: E): Transition<S, E> {
    noteDeliveryResponse();
    const prev = this.#state;
    this.#state = next;
    const identity = {};
    const respondingTo = responseChain?.respondingTo;
    const responses = respondingTo === undefined ? 0 : respondingTo + 1;
    const transition = { identity, next, prev, event, subscribers: [...this.subs], responses };
    this.latest = identity;
    return transition;
  }

  /**
   * A transition its store owns: an observer's throw is the store's to undo. An observer that
   * goes on to change another machine queues this one's delivery first, by `announce`.
   */
  private advance(owner: MachineOwner, next: S, event: E): void {
    const transition = this.accept(next, event);
    const owed = transition.subscribers.length > 0 || this.entryFor(next) !== undefined;
    const reservation = owed ? this.reserve(owner, transition) : undefined;
    let announced = false;
    const announce = () => {
      if (!reservation || announced) return;
      announced = true;
      owner.defer(
        (responses) => {
          reservation.responses = responses;
          reservation.ready = true;
          this.fulfillReservations();
        },
        () => this.dropReservation(reservation),
      );
    };
    for (const observer of [...this.observers]) observer(next, transition.prev, event, announce);
    announce();
  }

  private reserve(owner: MachineOwner, transition: Transition<S, E>): Reservation {
    const reservation: Reservation = {
      owned: true,
      ready: false,
      run: (responses) => {
        transition.responses = Math.max(transition.responses, responses ?? 0);
        transition.owner = owner;
        this.deliver(transition, () => this.runEntry(transition));
      },
    };
    this.reservations ??= { owner, queue: [], at: 0 };
    this.reservations.queue.push(reservation);
    return reservation;
  }

  private fulfillReservations(): void {
    const reservations = this.reservations;
    if (!reservations) return;
    const { queue } = reservations;
    while (queue[reservations.at]?.ready) {
      const next = queue[reservations.at++]!;
      if (reservations.at === queue.length) this.reservations = undefined;
      try {
        next.run(next.responses);
      } catch (error) {
        if (this.reservations === reservations) this.dropReadyReservations(reservations);
        throw error;
      }
      if (this.reservations !== reservations) return;
    }
  }

  private dropReservation(reservation: Reservation): void {
    const reservations = this.reservations;
    if (!reservations) return;
    const { queue } = reservations;
    const index = queue.indexOf(reservation, reservations.at);
    if (index < 0) return;
    let end = index + 1;
    // Standalone sends behind an abandoned delivery stand, but go unheard with it.
    while (queue[end] && !queue[end]!.owned) end++;
    queue.splice(index, end - index);
    this.dropReadyReservations(reservations);
  }

  private dropReadyReservations(reservations: Reservations): void {
    // A ready delivery waiting behind the failed one has no deferred callback left.
    while (reservations.queue[reservations.at]?.ready) reservations.at++;
    if (reservations.at === reservations.queue.length) this.reservations = undefined;
  }

  /**
   * Tell `transition`'s subscribers once `before` has run, and then those of every transition
   * accepted meanwhile. Both an owned and a standalone transition come through here, so one
   * that changes hands during a delivery still waits its turn.
   */
  private deliver(transition: Transition<S, E>, before: () => void): void {
    const parent = responseChain;
    const chain = parent ?? { respondingTo: undefined };
    if (chain.error) return;
    enterResponseDelivery();
    responseChain = chain;
    this.pending.push(transition);
    if (transition.owner) this.lastOwnedDelivery = transition;
    const outermost = !this.delivering;
    this.delivering = true;
    try {
      before();
      if (outermost) this.drain(chain);
      if (!parent && chain.error) throw chain.error;
    } finally {
      if (outermost) this.clearDelivery();
      responseChain = parent;
      leaveResponseDelivery();
    }
  }

  private drain(chain: ResponseChain): void {
    const previous = chain.respondingTo;
    try {
      for (const transition of this.pending) {
        if (chain.error) return;
        if (responseDeliveryExceeded(transition.responses)) {
          chain.error = loopError(transition);
          return;
        }
        chain.respondingTo = transition.responses;
        const source = setResponseSource(transition);
        try {
          this.tell(transition);
          if (this.lastOwnedDelivery === transition) this.lastOwnedDelivery = undefined;
        } finally {
          setResponseSource(source);
        }
        if (!chain.error && responseDeliveryExceeded(transition.responses)) {
          chain.error = loopError(transition);
          return;
        }
      }
    } finally {
      chain.respondingTo = previous;
    }
  }

  private clearDelivery(): void {
    this.pending.length = 0;
    this.lastOwnedDelivery = undefined;
    this.delivering = false;
  }

  private runEntry(transition: Transition<S, E>): void {
    if (!this.def.onEnter) return;
    if (this.entering) {
      this.entries.push(transition);
      return;
    }
    const chain = responseChain!;
    const previous = chain.respondingTo;
    this.entering = transition;
    try {
      for (let i = 0; this.entering && !chain.error; i++) {
        if (responseDeliveryExceeded(this.entering.responses)) {
          chain.error = loopError(this.entering);
          return;
        }
        chain.respondingTo = this.entering.responses;
        const source = setResponseSource(this.entering);
        try {
          this.enter(this.entering);
        } finally {
          setResponseSource(source);
        }
        if (responseDeliveryExceeded(this.entering.responses)) {
          chain.error ??= loopError(this.entering);
          return;
        }
        this.entering = this.entries[i];
      }
    } finally {
      chain.respondingTo = previous;
      this.entries.length = 0;
      this.entering = undefined;
    }
  }

  private entryFor(state: S) {
    const hooks = this.def.onEnter;
    return hooks && Object.hasOwn(hooks, state) ? hooks[state] : undefined;
  }

  private enter(transition: Transition<S, E>): void {
    const { next, prev } = transition;
    const entry = this.entryFor(next);
    if (!entry) return;
    if (this.latest !== transition.identity) {
      trace('store', `machine skipped stale entry callback after ${prev} → ${next}`);
      return;
    }
    try {
      catchRejection(entry(this), (error) =>
        trace('store', `machine entry callback rejected after ${prev} → ${next}`, error),
      );
    } catch (error) {
      trace('store', `machine entry callback threw after ${prev} → ${next}`, error);
    }
  }

  private tell({ next, prev, event, subscribers }: Transition<S, E>): void {
    const report = (error: unknown) =>
      trace('store', `machine subscriber threw after ${prev} → ${next}`, error);
    for (const fn of subscribers) {
      if (responseChain?.error) return;
      if (!this.subs.has(fn)) continue;
      try {
        catchRejection(fn(next, prev, event), report);
      } catch (error) {
        report(error);
      }
    }
  }

  [ASSERT_OWNER](owner: MachineOwner, id: NodeId): void {
    const binding = this.ownership;
    const deliveryOwner = this.reservations?.owner ?? this.lastOwnedDelivery?.owner;
    if (deliveryOwner && deliveryOwner !== owner)
      throw new InvariantViolationError(
        'machine-already-owned',
        'The node machine still has transitions to deliver in another store',
        { id },
      );
    if (binding && (binding.owner !== owner || binding.id !== id)) {
      throw new InvariantViolationError(
        'machine-already-owned',
        binding.owner !== owner
          ? 'The node machine already belongs to another store'
          : `The node machine already belongs to node "${binding.id}"`,
        { id, ownerId: binding.id },
      );
    }
  }

  [OWN](owner: MachineOwner, id: NodeId): () => void {
    this[ASSERT_OWNER](owner, id);
    this.owners ??= new Set();
    const owners = this.owners;
    const binding = { owner, id };
    owners.add(binding);
    this.ownership = binding;
    return () => {
      if (!owners.delete(binding)) return;
      this.ownership = [...owners].at(-1);
      if (owners.size === 0) this.owners = undefined;
    };
  }

  [CAPTURE_STATE](): () => void {
    const state = this.#state;
    const latest = this.latest;
    const reservations = this.reservations;
    const length = reservations?.queue.length;
    return () => {
      this.reservations = reservations;
      if (reservations && length !== undefined) reservations.queue.length = length;
      this.#state = state;
      this.latest = latest;
    };
  }

  [RESTORE_STATE](state: S): void {
    this.#state = state;
    this.latest = undefined;
  }

  private next(event: E): S | undefined {
    if (!Object.hasOwn(this.def.transitions, this.state)) return undefined;
    const row = this.def.transitions[this.state];
    return row && Object.hasOwn(row, event) ? row[event] : undefined;
  }

  [OBSERVE_TRANSITIONS](observer: MachineObserver<S, E>): () => void {
    this.observers.add(observer);
    return () => this.observers.delete(observer);
  }

  subscribe(fn: MachineSubscriber<S, E>): () => void {
    const subscriber: MachineSubscriber<S, E> = (next, prev, event) => fn(next, prev, event);
    this.subs.add(subscriber);
    return () => {
      this.subs.delete(subscriber);
    };
  }
}

/**
 * A machine as it stood at one moment, for a throttled store's published
 * record: `state` holds what was published, while `send`, `can` and
 * `subscribe` act on the live machine, so a published record never forks
 * truth.
 */
class MachineView<S extends string, E extends string> extends Machine<S, E> {
  readonly #live: Machine<S, E>;

  constructor(live: Machine<S, E>, state: S) {
    super({ initial: state, transitions: {} });
    this.#live = live;
  }

  override can(event: E): boolean {
    return this.#live.can(event);
  }

  override send(event: E): boolean {
    return this.#live.send(event);
  }

  override [ASSERT_OWNER](owner: MachineOwner, id: NodeId): void {
    this.#live[ASSERT_OWNER](owner, id);
  }

  override [OWN](owner: MachineOwner, id: NodeId): () => void {
    return this.#live[OWN](owner, id);
  }

  override [CAPTURE_STATE](): () => void {
    return this.#live[CAPTURE_STATE]();
  }

  override [RESTORE_STATE](state: S): void {
    this.#live[RESTORE_STATE](state);
  }

  override [OBSERVE_TRANSITIONS](observer: MachineObserver<S, E>): () => void {
    return this.#live[OBSERVE_TRANSITIONS](observer);
  }

  override subscribe(fn: MachineSubscriber<S, E>): () => void {
    return this.#live.subscribe(fn);
  }
}

/** `live` frozen in `state`, the one it is in now by default; see {@link MachineView}. */
export function viewOf<S extends string, E extends string>(
  live: Machine<S, E>,
  state: S = live.state,
): Machine<S, E> {
  const view = new MachineView(live, state);
  identities.set(view, machineIdentity(live));
  return view;
}

const identities = new WeakMap<object, object>();

/** @internal The machine a published record's view stands for, or `machine` itself. */
export function liveMachine<S extends string, E extends string>(
  machine: Machine<S, E>,
): Machine<S, E> {
  return machineIdentity(machine) as Machine<S, E>;
}

/** @internal Identify the same live machine across frozen publications. */
export function machineIdentity<S extends string, E extends string>(
  machine: Machine<S, E>,
): object {
  return identities.get(machine) ?? machine;
}
