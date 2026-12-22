import type { Clock, TimerHandle } from '../throttle/index.js';

interface Entry {
  at: number;
  seq: number;
  fn: () => void;
}

/** Runaway guard for `advance()`. See class doc. */
const MAX_SAME_TIME_FIRES = 10_000;
// Nested callbacks use the native stack even while their time budget is shared.
const MAX_NESTED_ADVANCES = 256;

/**
 * Deterministic `Clock` for tests. `advance(ms)` fires every timer due in
 * the window, in due order (ties broken by creation order), setting `now()`
 * to each timer's due time before invoking it — so code that reads the
 * clock inside a callback sees the time it was scheduled for, not the end
 * of the advance window.
 *
 * Timers scheduled from within a callback are picked up by the same
 * `advance` call if they come due inside the window.
 */
export class FakeClock implements Clock {
  private t = 0;
  private seq = 0;
  private advanceDepth = 0;
  private queuedThrough = 0;
  private fires = 0;
  private lastFired: number | undefined;
  private readonly timers = new Map<number, Entry>();

  now(): number {
    return this.t;
  }

  setTimeout(fn: () => void, ms: number): TimerHandle {
    const handle = ++this.seq;
    this.timers.set(handle, { at: this.t + ms, seq: handle, fn });
    return handle;
  }

  clearTimeout(h: TimerHandle): void {
    this.timers.delete(h as number);
  }

  /** Number of timers still pending. Useful for leak assertions. */
  get pending(): number {
    return this.timers.size;
  }

  advance(ms: number): void {
    const target = this.t + ms;
    if (this.advanceDepth >= MAX_NESTED_ADVANCES) {
      throw new Error(
        `FakeClock.advance(${ms}) exceeded ${MAX_NESTED_ADVANCES} nested advances while firing timers at t=${this.t}.`,
      );
    }
    if (this.advanceDepth === 0) {
      this.queuedThrough = this.seq;
      this.fires = 0;
      this.lastFired = undefined;
    }
    this.advanceDepth++;
    let extensionFires = 0;
    try {
      for (;;) {
        let nextHandle = -1;
        let next: Entry | undefined;
        for (const [handle, entry] of this.timers) {
          if (entry.at > Math.max(target, this.t)) continue;
          if (!next || entry.at < next.at || (entry.at === next.at && entry.seq < next.seq)) {
            next = entry;
            nextHandle = handle;
          }
        }
        if (!next) break;
        const due = Math.max(this.t, next.at);
        if (due !== this.lastFired) {
          this.lastFired = due;
          this.fires = 0;
        }
        // Timers queued before this advance cannot keep it running by themselves.
        if (next.seq > this.queuedThrough) this.fires++;
        if (this.fires > MAX_SAME_TIME_FIRES) {
          throw new Error(
            `FakeClock.advance(${ms}) exceeded ${MAX_SAME_TIME_FIRES} timer fires at t=${due}. Check for a callback that keeps scheduling timers without advancing time.`,
          );
        }
        if (
          due > target &&
          next.seq > this.queuedThrough &&
          ++extensionFires > MAX_SAME_TIME_FIRES
        ) {
          throw new Error(
            `FakeClock.advance(${ms}) exceeded ${MAX_SAME_TIME_FIRES} timer fires beyond target t=${target}. Check for a callback that repeatedly extends the advance window.`,
          );
        }
        this.timers.delete(nextHandle);
        this.t = due;
        next.fn();
      }
      this.t = Math.max(this.t, target);
    } finally {
      this.advanceDepth--;
    }
  }
}
