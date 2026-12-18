import type { ScreenPoint } from '../../space.js';
import type { FrameScheduler } from './types.js';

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
  private pending: ScreenPoint | null = null;
  private frame: { handle?: number } | null = null;
  private submitted = 0;

  constructor(
    private readonly schedule: FrameScheduler,
    private readonly run: (p: ScreenPoint) => void,
  ) {}

  /** The point waiting for its frame, if any. */
  queued(): ScreenPoint | null {
    return this.pending;
  }

  /** Each submitted pointer point gets a new revision, even if it is still queued. */
  get revision(): number {
    return this.submitted;
  }

  push(p: ScreenPoint): void {
    this.submitted++;
    this.pending = p;
    this.request();
  }

  /** Queue `p` unless a newer point is already waiting. */
  pushUnlessQueued(p: ScreenPoint): void {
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
