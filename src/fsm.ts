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

interface Transition<S extends string, E extends string> {
  next: S;
  prev: S;
  event: E;
  subscribers: MachineSubscriber<S, E>[];
}

const OBSERVE_TRANSITIONS = Symbol('observeTransitions');
const GUARD_TRANSITIONS = Symbol('guardTransitions');
const RESTORE_STATE = Symbol('restoreState');
const OWN = Symbol('ownMachine');

/** The store a registered machine belongs to, which runs its transitions. */
export interface MachineOwner {
  /** Run `machine`'s transition as a mutation, undone if it throws. */
  around<S extends string, E extends string>(machine: Machine<S, E>, advance: () => void): void;
  /** Tell the machine's entry callback and subscribers once the mutation commits. */
  defer(deliver: () => void): void;
}

/** Make a store the one that runs a machine's transitions, so a raw `send` is a mutation of it. */
export function ownMachine<S extends string, E extends string>(
  machine: Machine<S, E>,
  owner: MachineOwner,
): () => void {
  return machine[OWN](owner);
}

/** Put a machine back in a state it was in, telling nobody. */
export function restoreState<S extends string, E extends string>(
  machine: Machine<S, E>,
  state: S,
): void {
  machine[RESTORE_STATE](state);
}

/** Temporarily restrict events while the caller owns a machine's transition. */
export function guardTransitions<S extends string, E extends string>(
  machine: Machine<S, E>,
  guard: (event: E) => boolean,
): () => void {
  return machine[GUARD_TRANSITIONS](guard);
}

/** Observe an accepted transition before its entry callback and public subscribers. */
export function observeTransitions<S extends string, E extends string>(
  machine: Machine<S, E>,
  observer: MachineSubscriber<S, E>,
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
  private readonly observers = new Set<MachineSubscriber<S, E>>();
  private readonly guards = new Set<(event: E) => boolean>();
  private readonly pending: Transition<S, E>[] = [];
  private delivering = false;
  private owner: MachineOwner | undefined;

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
    const { owner } = this;
    if (owner) {
      owner.around(this, () => this.advance(owner, next, event));
      return true;
    }
    const prev = this.state;
    this.#state = next;
    const transition = { next, prev, event, subscribers: [...this.subs] };
    this.pending.push(transition);
    const outermost = !this.delivering;
    this.delivering = true;
    try {
      for (const observer of [...this.observers]) {
        const report = (error: unknown) =>
          trace('store', `machine observer threw after ${prev} → ${next}`, error);
        try {
          catchRejection(observer(next, prev, event), report);
        } catch (error) {
          report(error);
        }
      }
      if (this.def.onEnter && Object.hasOwn(this.def.onEnter, next)) {
        if (this.pending.at(-1) !== transition) {
          trace('store', `machine skipped stale entry callback after ${prev} → ${next}`);
          return true;
        }
        this.enter(next, prev);
      }
    } finally {
      if (outermost) this.deliver();
    }
    return true;
  }

  /** A transition its store owns: an observer's throw is the store's to undo. */
  private advance(owner: MachineOwner, next: S, event: E): void {
    const prev = this.state;
    const outermost = this.pending.length === 0;
    this.#state = next;
    this.pending.push({ next, prev, event, subscribers: [...this.subs] });
    try {
      for (const observer of [...this.observers]) observer(next, prev, event);
      if (!outermost) return;
      const transitions = [...this.pending];
      if (this.def.onEnter || transitions.some(({ subscribers }) => subscribers.length > 0)) {
        owner.defer(() => this.announce(transitions));
      }
    } finally {
      if (outermost) this.pending.length = 0;
    }
  }

  private announce(transitions: readonly Transition<S, E>[]): void {
    for (const transition of transitions) {
      const { next, prev } = transition;
      if (this.def.onEnter && Object.hasOwn(this.def.onEnter, next)) {
        if (this.state === next && transition === transitions.at(-1)) this.enter(next, prev);
        else trace('store', `machine skipped stale entry callback after ${prev} → ${next}`);
      }
      this.tell(transition);
    }
  }

  private enter(next: S, prev: S): void {
    try {
      catchRejection(this.def.onEnter?.[next]?.(this), (error) =>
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
      if (!this.subs.has(fn)) continue;
      try {
        catchRejection(fn(next, prev, event), report);
      } catch (error) {
        report(error);
      }
    }
  }

  [OWN](owner: MachineOwner): () => void {
    this.owner = owner;
    return () => {
      if (this.owner === owner) this.owner = undefined;
    };
  }

  [RESTORE_STATE](state: S): void {
    this.#state = state;
  }

  private deliver(): void {
    try {
      for (const transition of this.pending) this.tell(transition);
    } finally {
      this.pending.length = 0;
      this.delivering = false;
    }
  }

  private next(event: E): S | undefined {
    for (const guard of this.guards) if (!guard(event)) return undefined;
    if (!Object.hasOwn(this.def.transitions, this.state)) return undefined;
    const row = this.def.transitions[this.state];
    return row && Object.hasOwn(row, event) ? row[event] : undefined;
  }

  [GUARD_TRANSITIONS](guard: (event: E) => boolean): () => void {
    this.guards.add(guard);
    return () => this.guards.delete(guard);
  }

  [OBSERVE_TRANSITIONS](observer: MachineSubscriber<S, E>): () => void {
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

  constructor(live: Machine<S, E>) {
    super({ initial: live.state, transitions: {} });
    this.#live = live;
  }

  override can(event: E): boolean {
    return this.#live.can(event);
  }

  override send(event: E): boolean {
    return this.#live.send(event);
  }

  override [OWN](owner: MachineOwner): () => void {
    return this.#live[OWN](owner);
  }

  override [RESTORE_STATE](state: S): void {
    this.#live[RESTORE_STATE](state);
  }

  override [GUARD_TRANSITIONS](guard: (event: E) => boolean): () => void {
    return this.#live[GUARD_TRANSITIONS](guard);
  }

  override [OBSERVE_TRANSITIONS](observer: MachineSubscriber<S, E>): () => void {
    return this.#live[OBSERVE_TRANSITIONS](observer);
  }

  override subscribe(fn: MachineSubscriber<S, E>): () => void {
    return this.#live.subscribe(fn);
  }
}

/** `live`'s state now, frozen; see {@link MachineView}. */
export function viewOf<S extends string, E extends string>(live: Machine<S, E>): Machine<S, E> {
  return new MachineView(live);
}
