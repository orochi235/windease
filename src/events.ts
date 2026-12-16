/** Default event-name → payload mapping for {@link TypedEmitter}: any name,
 *  any payload. Supply your own interface for checked event names. */
export type EventMap = Record<string, unknown>;

/** Pair each event name with its own payload, including union-valued events. */
export type EventEmission<M, K extends keyof M> = { [P in K]: [event: P, payload: M[P]] }[K];

/**
 * Small synchronous emitter with event names and payloads checked against `M`.
 * Each call to `on` registers one listener and returns its own unsubscribe.
 * An emission uses the subscriptions present when it starts.
 *
 * Listener throws and promise rejections are logged. Emission stays
 * synchronous and continues delivering to the other listeners.
 */
export class TypedEmitter<M extends object = EventMap> {
  private readonly listeners = new Map<keyof M, Set<(payload: unknown) => void>>();

  on<K extends keyof M>(event: K, fn: (payload: M[K]) => void): () => void {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    const listener = (payload: unknown) => fn(payload as M[K]);
    set.add(listener);
    return () => {
      if (set.delete(listener) && set.size === 0) this.listeners.delete(event);
    };
  }

  /** Whether anything listens for `event` now. */
  protected hears(event: keyof M): boolean {
    return this.listeners.has(event);
  }

  emit<K extends keyof M>(...[event, payload]: EventEmission<M, K>): void {
    const set = this.listeners.get(event);
    if (!set) return;
    const report = (err: unknown) => console.error('[windease] event listener threw', err);
    for (const fn of [...set]) {
      try {
        const result: unknown = fn(payload);
        if (result != null && typeof (result as PromiseLike<unknown>).then === 'function') {
          void Promise.resolve(result).catch(report);
        }
      } catch (err) {
        report(err);
      }
    }
  }
}
