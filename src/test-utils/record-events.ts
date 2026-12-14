import type { Store, StoreEvents } from '../store/index.js';

export type EventName = keyof StoreEvents;

type RecordedEvent<K extends EventName> = {
  [N in K]: { name: N; payload: StoreEvents[N] };
}[K];

type Capture = (name: EventName, payload: StoreEvents[EventName]) => void;
const recorders = new WeakMap<Store['events'], { captures: Set<Capture>; restore: () => void }>();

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
  const events = store.events;
  let binding = recorders.get(events);
  if (!binding) {
    const captures = new Set<Capture>();
    const original = events.emit;
    const descriptor = Object.getOwnPropertyDescriptor(events, 'emit');
    const wrapped: typeof original = (name, payload) => {
      for (const capture of captures) capture(name, payload);
      original.call(events, name, payload);
    };
    events.emit = wrapped;
    binding = {
      captures,
      restore: () => {
        if (events.emit === wrapped) {
          if (descriptor) Object.defineProperty(events, 'emit', descriptor);
          else Reflect.deleteProperty(events, 'emit');
        }
        recorders.delete(events);
      },
    };
    recorders.set(events, binding);
  }
  const watched = new Set<EventName>(names);
  const capture: Capture = (name, payload) => {
    if (watched.has(name)) log.push({ name, payload } as RecordedEvent<K>);
  };
  const { captures, restore } = binding;
  captures.add(capture);
  return {
    log,
    of<N extends K>(name: N): readonly StoreEvents[N][] {
      return log.filter((e) => e.name === name).map((e) => e.payload as StoreEvents[N]);
    },
    stop() {
      if (captures.delete(capture) && captures.size === 0) restore();
    },
  };
}
