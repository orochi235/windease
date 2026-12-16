import type { TypedEmitter } from '../events.js';
import type { StoreEvents } from './events.js';
import type { Store } from './store.js';

/** One write, named and described as the event that reports it. */
export type StoreChange = {
  [K in keyof StoreEvents]: { name: K; payload: StoreEvents[K] };
}[keyof StoreEvents];

/** @internal */
export interface ChangeHandler {
  /** Called before any event listener hears the change. May only mark caches stale. */
  changed(change: StoreChange): void;
  /** Called once the event's listeners have heard it. */
  settled?(): void;
}

/** Calls each handler still watching, logging a throw so the change stands. */
export class ChangeChannel {
  readonly #handlers = new Set<ChangeHandler>();

  watch(handler: ChangeHandler): () => void {
    this.#handlers.add(handler);
    return () => {
      this.#handlers.delete(handler);
    };
  }

  changed(change: StoreChange): void {
    this.#each((handler) => handler.changed(change));
  }

  settled(): void {
    this.#each((handler) => handler.settled?.());
  }

  #each(call: (handler: ChangeHandler) => void): void {
    if (this.#handlers.size === 0) return;
    for (const handler of [...this.#handlers]) {
      if (!this.#handlers.has(handler)) continue;
      try {
        call(handler);
      } catch (error) {
        console.error('[windease] change handler threw', error);
      }
    }
  }
}

const channels = new WeakMap<TypedEmitter<StoreEvents>, ChangeChannel>();

/** Give a store's emitter its channel. */
export function openChannel(events: TypedEmitter<StoreEvents>): ChangeChannel {
  const channel = new ChangeChannel();
  channels.set(events, channel);
  return channel;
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
