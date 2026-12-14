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
  private frame: { handle?: number } | null = null;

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
    const frame = this.frame;
    this.frame = null;
    this.pending = null;
    if (frame?.handle !== undefined) this.schedule.cancel(frame.handle);
  }

  private request(): void {
    if (this.frame) return;
    const frame: { handle?: number } = {};
    this.frame = frame;
    frame.handle = this.schedule.request(() => {
      if (this.frame !== frame) return;
      this.frame = null;
      const point = this.pending;
      this.pending = null;
      if (point) this.run(point);
    });
  }
}
