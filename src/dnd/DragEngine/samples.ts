import type { FrameScheduler, Point } from './types.js';

export const immediate: FrameScheduler = {
  request(cb) {
    cb();
    return 0;
  },
  cancel() {},
};

/** Coalesces hover samples: the latest point queued runs once, on the
 *  scheduler's next frame. */
export class SampleQueue {
  private pending: Point | null = null;
  private frame: number | null = null;
  private scheduled = false;

  constructor(
    private readonly schedule: FrameScheduler,
    private readonly run: (p: Point) => void,
  ) {}

  /** The point waiting for its frame, if any. */
  queued(): Point | null {
    return this.pending;
  }

  push(p: Point): void {
    this.pending = p;
    this.request();
  }

  /** Queue `p` unless a newer point is already waiting. */
  pushUnlessQueued(p: Point): void {
    this.pending ??= p;
    this.request();
  }

  /** Forget the waiting point and cancel its frame. */
  clear(): void {
    if (this.frame !== null) {
      this.schedule.cancel(this.frame);
      this.frame = null;
    }
    this.scheduled = false;
    this.pending = null;
  }

  private request(): void {
    if (this.scheduled) return;
    this.scheduled = true;
    const handle = this.schedule.request(() => {
      this.scheduled = false;
      this.frame = null;
      const p = this.pending;
      this.pending = null;
      if (p) this.run(p);
    });
    // A scheduler that runs the callback inline has already cleared the flag,
    // and the handle is stale — keeping it would cancel someone else's frame.
    if (this.scheduled) this.frame = handle;
  }
}
