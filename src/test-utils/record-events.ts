import { tapStoreEmissions } from '../store/events.js';
import type { Store, StoreEvents } from '../store/index.js';

export type EventName = keyof StoreEvents;

type RecordedEvent<K extends EventName> = {
  [N in K]: { name: N; payload: StoreEvents[N] };
}[K];

export interface EventRecorder<K extends EventName> {
  /** Every recorded event, in emission order across all recorded names. */
  readonly log: readonly RecordedEvent<K>[];
  /** Payloads for one recorded name, in emission order. */
  of<N extends K>(name: N): readonly StoreEvents[N][];
  /** Stop recording. Anything already recorded stays readable. */
  stop(): void;
}

/**
 * Record store events for assertion *after* the mutation returns.
 *
 * `TypedEmitter.emit` swallows listener throws, so an `expect` written
 * inside a `store.events` handler prints `[windease] event listener threw`
 * and the test passes anyway. Recording here and asserting on the way out
 * is the only way an event assertion can actually fail a test.
 */
export function recordEvents<K extends EventName>(store: Store, ...names: K[]): EventRecorder<K> {
  const log: RecordedEvent<K>[] = [];
  const watched = new Set<EventName>(names);
  const stop = tapStoreEmissions(store.events, (name, payload) => {
    if (!watched.has(name)) return;
    const snapshot = {
      ...payload,
      ...('changes' in payload && {
        changes: Object.fromEntries(
          Object.entries(payload.changes).map(([key, entry]) => [key, { ...entry }]),
        ),
      }),
      ...('descendantIds' in payload && { descendantIds: [...payload.descendantIds] }),
    };
    log.push({ name, payload: snapshot } as RecordedEvent<K>);
  });
  return {
    log,
    of<N extends K>(name: N): readonly StoreEvents[N][] {
      return log.filter((e) => e.name === name).map((e) => e.payload as StoreEvents[N]);
    },
    stop,
  };
}
