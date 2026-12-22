/** Opaque to windease; the clock implementation owns its meaning. */
export type TimerHandle = unknown;

/**
 * Injectable time source. Tests supply a `FakeClock` so dwell and stagger
 * assertions are deterministic — windease has snapshot round-trip and
 * history tests that real timers would make flaky.
 */
export interface Clock {
  now(): number;
  setTimeout(fn: () => void, ms: number): TimerHandle;
  clearTimeout(h: TimerHandle): void;
}

const maxHostDelay = 2 ** 31 - 1;

class LongTimer {
  current: ReturnType<typeof setTimeout>;

  constructor(fn: () => void, ms: number) {
    let remaining = ms - maxHostDelay;
    const next = () => {
      if (remaining <= maxHostDelay) this.current = setTimeout(fn, remaining);
      else {
        remaining -= maxHostDelay;
        this.current = setTimeout(next, maxHostDelay);
      }
    };
    this.current = setTimeout(next, maxHostDelay);
  }
}

/**
 * The default {@link Clock}, backed by the monotonic performance clock
 * and `setTimeout`. Its timestamps use epoch milliseconds. Pass a
 * fake one in `StoreOptions.clock` to drive throttling deterministically in
 * tests.
 */
export const systemClock: Clock = {
  now: () => Math.floor(performance.timeOrigin + performance.now()),
  setTimeout: (fn, ms) => (ms > maxHostDelay ? new LongTimer(fn, ms) : setTimeout(fn, ms)),
  clearTimeout: (h) =>
    clearTimeout(h instanceof LongTimer ? h.current : (h as ReturnType<typeof setTimeout>)),
};
