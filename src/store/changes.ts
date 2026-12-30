import type { TypedEmitter } from '../events.js';
import type { Node, NodeId } from '../node.js';
import { trace } from '../trace.js';
import type { StoreEvents } from './events.js';
import type { Store } from './store.js';
import type { Journal } from './write.js';

/** One write, named and described as the event that reports it. */
export type StoreChange = {
  [K in keyof StoreEvents]: { name: K; payload: StoreEvents[K] };
}[keyof StoreEvents];

/** @internal */
export interface ChangeHandler {
  /** Called before any event listener hears the change. May only mark caches stale. */
  changed(change: StoreChange): void;
  /** Called once the event's listeners have heard it. */
  settled?(change: StoreChange): void;
  /** Changes already heard were taken back, or will never settle: drop whatever was read since. */
  undone?(): void;
}

type CommittedHistory = (
  records: Iterable<readonly [NodeId, Node | undefined]>,
  states: Iterable<readonly [object, string]>,
  operation: object | null,
) => void;

/** Calls each handler still watching, logging a throw so the change stands. */
export class ChangeChannel {
  readonly #handlers = new Map<ChangeHandler, object>();

  readonly #history = new Set<CommittedHistory>();

  watchHistory(remember: CommittedHistory): () => void {
    this.#history.add(remember);
    return () => this.#history.delete(remember);
  }

  committed(journal: Journal, nodes: ReadonlyMap<NodeId, Node>, operation: object | null): void {
    for (const remember of this.#history) {
      try {
        remember(journal.replaced(nodes, 0), journal.previousStates(), operation);
      } catch (error) {
        trace('store', `committed history observer threw: ${error}`);
      }
    }
  }

  watch(handler: ChangeHandler): () => void {
    const registration = {};
    this.#handlers.set(handler, registration);
    return () => {
      if (this.#handlers.get(handler) === registration) this.#handlers.delete(handler);
    };
  }

  get watched(): boolean {
    return this.#handlers.size > 0;
  }

  changed(change: StoreChange): () => void {
    const registrations = [...this.#handlers];
    this.#each(registrations, (handler) => handler.changed(change));
    return () => this.#each(registrations, (handler) => handler.settled?.(change));
  }

  undone(): void {
    this.#each([...this.#handlers], (handler) => handler.undone?.());
  }

  #each(
    registrations: readonly [ChangeHandler, object][],
    call: (handler: ChangeHandler) => void,
  ): void {
    for (const [handler, registration] of registrations) {
      if (this.#handlers.get(handler) !== registration) continue;
      try {
        call(handler);
      } catch (error) {
        console.error('[windease] change handler threw', error);
      }
    }
  }
}

const channels = new WeakMap<TypedEmitter<StoreEvents>, ChangeChannel>();

/** Let a store's emitter be watched through its channel. */
export function openChannel(events: TypedEmitter<StoreEvents>, channel: ChangeChannel): void {
  channels.set(events, channel);
}

/**
 * Hear every change as it is made, ahead of the store's event listeners. For
 * library code that keeps a cache: anything else listens on `store.events`.
 *
 * @internal
 */
export function watchStoreChanges(store: Store, handler: ChangeHandler): () => void {
  const channel = channels.get(store.events);
  if (!channel) throw new TypeError('Expected a Store event emitter');
  return channel.watch(handler);
}

/** Keep the first records of a successful write, before its events are delivered. */
export function watchCommittedHistory(store: Store, remember: CommittedHistory): () => void {
  const channel = channels.get(store.events);
  if (!channel) throw new TypeError('Expected a Store event emitter');
  return channel.watchHistory(remember);
}

const historyOperations = new WeakMap<StoreEvents['transaction.begin'], object>();

export function beginHistoryEvent(operation: StoreEvents['transaction.begin']) {
  const event = { ...operation };
  historyOperations.set(event, operation);
  return event;
}

export function historyOperationOf(event: StoreEvents['transaction.begin']) {
  return historyOperations.get(event);
}
