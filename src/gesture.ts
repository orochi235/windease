import {
  changeStands,
  InvariantViolationError,
  noteCommittedWrite,
  runSynchronous,
} from './errors.js';
import { NOTIFICATION_LIMIT, RESPONSE_LIMIT } from './response-limit.js';
import type { SynchronousCallback } from './store/core.js';
import { isTraceEnabled, trace } from './trace.js';

/** How a gesture ended: its armed target was carried out, or it was not.
 *  @group Drag and drop */
export type GestureEnd = 'commit' | 'cancel';

/** The rules one kind of gesture runs by. `T` is what a release would act on:
 *  a drop target, the node a seam would close.
 *  @group Drag and drop */
export interface GestureOptions<T> {
  /** Names the gesture in traces: `drag w1`, `seam split:0`. */
  name: string;
  /** The lock check on starting at all: a reason to refuse, or null. */
  refuse?: () => string | null;
  /** The lock check on one target. Runs when offered and again on release. */
  permits?: (target: T) => boolean;
  /** Carry the gesture out synchronously on release while it is still active.
   *  Return false to end as a cancellation if the action was refused.
   *  An interruptible commit calls `admit` once its last check has passed. */
  commit: (target: T, admit: () => boolean) => unknown;
  /** Let `cancel` end the gesture while `commit` is still running its own checks. Such a commit
   *  must call `admit` before it writes, and write nothing if that answers false: the gesture was
   *  canceled first. From then on `cancel` is ignored, so a listener that hears of the write
   *  cannot report it as canceled. An equivalent offer keeps the target
   *  already supplied to `commit`. */
  interruptibleCommit?: boolean;
  /** Make the commit one undo step. A `label` that answers undefined for a
   *  target leaves the commit to be one already, through the store call it
   *  makes, whose own label then stands. */
  undo?:
    | {
        transact: SynchronousCallback<undefined, [fn: () => undefined, label?: string]>;
        label: (target: T) => string | undefined;
      }
    | undefined;
  /** Hold a commit's `onEnd` until an enclosing transaction settles. Asked once the commit has
   *  returned: answer false if nothing is open and the gesture ends now, or true and call `done`
   *  later with whether the change stood. For a store, `(done) => whenTransactionSettles(store,
   *  done)`. Without it, `onEnd('commit')` can come before an outer `transact` rolls back. */
  settle?: (done: (stood: boolean) => void) => boolean;
  /** What a screen reader hears while `target` is armed. */
  describe?: (target: T) => string;
  /** Whether two offers name the same target. Equivalent offers can update the
   *  published state without reporting an arm change. Defaults to `Object.is`. */
  same?: (a: T, b: T) => boolean;
  /** How a target reads in a trace. Asked only while `dnd` is traced. Defaults to `String`. */
  show?: ((target: T) => string) | undefined;
  /** Called on every change of the armed target, with null on disarm and end. */
  onArm?: (target: T | null) => void;
  /** Called once per gesture after it ends, either way. */
  onEnd?: (how: GestureEnd) => void;
}

/** A gesture as a host draws it.
 *  @group Drag and drop */
export interface GestureState<T> {
  readonly active: boolean;
  /** What a release would act on now, or null. */
  readonly armed: T | null;
  /** `describe(armed)`, or empty while nothing is armed. */
  readonly message: string;
}

function matches<T>(a: T, b: T, same: (a: T, b: T) => boolean): boolean {
  return Object.is(a, b) || same(a, b);
}

const IDLE: GestureState<never> = Object.freeze({ active: false, armed: null, message: '' });

/**
 * The lifecycle every drag gesture shares, whatever it drags: begin under a
 * lock check, arm a target under another, then release to commit it as one
 * undo step, or cancel. Knows nothing of pointers or elements; a host feeds it
 * `begin` / `offer` / `release` / `cancel` and draws `state()`.
 *
 * `offer` takes what the gesture's own reducer resolved from geometry — a
 * hover, a seam's overshoot — so the lifecycle stays the same across them.
 * In React, `useGesture` keeps one for a component's life.
 *
 * @group Drag and drop
 */
export class Gesture<T> {
  private current: GestureState<T> = IDLE;
  private generation = 0;
  private releasing: number | null = null;
  private committing: number | null = null;
  /** The release whose interruptible commit has passed its last check. */
  private admitted: number | null = null;
  private committed: number | null = null;
  /** The release whose commit waits on an enclosing transaction. */
  private settling: number | null = null;
  private ending = false;
  private checkingBegin = false;
  private offerDepth = 0;
  private offerError: InvariantViolationError | undefined;
  private notificationDepth = 0;
  private notificationError: InvariantViolationError | undefined;
  private publishing = false;
  private published: GestureState<T> = IDLE;
  private abandonedArm: GestureState<T> | null = null;
  private reportedArm: T | null = null;
  private readonly listeners = new Set<(state: GestureState<T>) => void>();

  constructor(private readonly options: GestureOptions<T>) {}

  state(): GestureState<T> {
    return this.current;
  }

  /** @internal Whether a provisional release still waits for transaction settlement. */
  get awaitingSettlement(): boolean {
    return this.settling !== null;
  }

  subscribe(fn: (state: GestureState<T>) => void): () => void {
    const listener = (state: GestureState<T>) => fn(state);
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  begin(): boolean {
    if (this.checkingBegin) return false;
    const { name, refuse } = this.options;
    // An admitted begin can immediately deliver both active and idle.
    if (this.notificationDepth >= NOTIFICATION_LIMIT - 1 || this.notificationError) {
      if (!this.notificationError) {
        this.notificationError = new InvariantViolationError(
          'event-loop',
          `${name}: gesture subscriber loop`,
          {},
        );
        trace('dnd', this.notificationError.message);
      }
      return false;
    }
    if (this.current.active || this.ending) {
      trace('dnd', `${name}: begin refused (active or ending)`);
      return false;
    }
    const previousGeneration = this.generation;
    let reason: string | null = null;
    if (refuse) {
      this.checkingBegin = true;
      try {
        reason = refuse();
      } finally {
        this.checkingBegin = false;
      }
    }
    if (this.generation !== previousGeneration || this.current.active) return false;
    if (reason !== null) {
      trace('dnd', `${name}: begin refused (${reason})`);
      return false;
    }
    trace('dnd', `${name}: begin`);
    const generation = ++this.generation;
    this.set({ active: true, armed: null, message: '' });
    return this.isCurrent(generation);
  }

  /** Arm `target`, or disarm with null. Answers whether it is armed now. */
  offer(target: T | null): boolean {
    if (this.offerDepth >= NOTIFICATION_LIMIT || this.offerError) {
      this.offerError ??= new InvariantViolationError(
        'event-loop',
        `${this.options.name}: reentrant gesture offer loop`,
        {},
      );
      return false;
    }
    this.offerDepth++;
    try {
      return this.checkOffer(target);
    } finally {
      this.finishOffer();
    }
  }

  private finishOffer(): void {
    this.offerDepth--;
    if (this.offerDepth === 0 && this.offerError) {
      const error = this.offerError;
      this.offerError = undefined;
      trace('dnd', error.message);
      throw error;
    }
  }

  private checkOffer(target: T | null): boolean {
    const initial = this.current;
    const generation = this.generation;
    if (!initial.active || this.sealed(generation)) return false;
    const { permits, same = Object.is } = this.options;
    const next = target !== null && (permits?.(target) ?? true) ? target : null;
    if (this.offerError || this.current !== initial || this.sealed(generation)) return false;
    const was = initial.armed;
    const changed = next === null || was === null ? next !== was : !matches(was, next, same);
    if (this.offerError || this.current !== initial || this.sealed(generation)) return false;
    if (this.committing === generation && !changed && next !== null) return true;
    const message = this.describe(next);
    if (this.offerError || this.current !== initial || this.sealed(generation)) return false;
    if (changed) this.trace(next, was);
    if (this.offerError || this.current !== initial || this.sealed(generation)) return false;
    const messageChanged = message !== initial.message;
    const offered =
      changed || !Object.is(next, was) || messageChanged
        ? { active: true, armed: next, message }
        : initial;
    if (offered !== initial) this.current = Object.freeze(offered);
    this.publishArm();

    const settled = this.current;
    if (next === null || settled.armed === null || !this.isCurrent(generation)) return false;
    const accepted = matches(settled.armed, next, same);
    return accepted && this.current === settled && this.isCurrent(generation);
  }

  private publishArm(forRelease = false): void {
    if (this.publishing) {
      // A subscriber can release the offer it is hearing. Report that arm
      // ahead of the commit, while the outer publication still owns refreshes.
      if (forRelease) this.reportArm(this.current);
      return;
    }
    const retry = this.abandonedArm !== null;
    if (retry && forRelease) return;
    this.abandonedArm = null;
    this.publishing = true;
    try {
      for (let responses = 0; responses <= RESPONSE_LIMIT; responses++) {
        const state = this.current;
        if (!state.active || this.sealed(this.generation)) return;
        if (state !== this.published || (retry && responses === 0)) this.notify(state);
        if (this.current === state && !this.sealed(this.generation)) this.reportArm(state);
        if (this.current === state) return;
      }
      const message = `${this.options.name}: gesture callbacks kept offering past ${RESPONSE_LIMIT} responses`;
      trace('dnd', message);
      this.abandonedArm = this.current;
      throw new InvariantViolationError('event-loop', message, { name: this.options.name });
    } finally {
      this.publishing = false;
    }
  }

  private reportArm(offered: GestureState<T>): void {
    if (this.abandonedArm === offered) return;
    const next = offered.armed;
    const reported = this.reportedArm;
    const same = this.options.same ?? Object.is;
    const changed =
      next === null || reported === null ? next !== reported : !matches(reported, next, same);
    if (changed && this.current === offered) {
      this.reportedArm = next;
      this.announceArm(next);
    }
  }

  private announceArm(target: T | null): void {
    this.tell('onArm', () => this.options.onArm?.(target));
  }

  /** Notify the host. A failure, thrown or rejected, is its own, and is only traced. */
  private tell(who: string, call: () => unknown): void {
    const report = (how: string) => (error: unknown) =>
      trace('dnd', `${this.options.name}: ${who} ${how}`, error);
    try {
      const result = call();
      if (result != null && typeof (result as PromiseLike<unknown>).then === 'function')
        void Promise.resolve(result).catch(report('rejected'));
    } catch (error) {
      report('threw')(error);
    }
  }

  /** Commit the armed target, if any, and end. Answers whether it ended as a commit. With a
   *  `settle` that waits, true is provisional: `onEnd` says how it ended, and until then the
   *  gesture stays active and refuses everything. */
  release(): boolean {
    const generation = this.generation;
    if (!this.current.active || this.releasing === generation || this.settling === generation)
      return false;
    const target = this.current.armed;
    if (target === null) {
      this.end('cancel', 'released unarmed');
      return false;
    }
    const { name, permits, commit, undo, settle, same = Object.is } = this.options;
    let committed = false;
    this.releasing = generation;
    try {
      const prepare = (inUndo = false) => {
        // Permission and label callbacks can refresh an equivalent target.
        // Admit and label the same stable offer, or abandon a release that
        // keeps replacing itself.
        for (let attempt = 0; attempt < 8; attempt++) {
          const current = this.current;
          const armed = current.armed;
          if (!this.isCurrent(generation) || armed === null || !matches(target, armed, same))
            return;
          if (
            this.releasing !== generation ||
            this.committing === generation ||
            this.current !== current
          )
            return;
          this.publishArm(true);
          if (this.current !== current) continue;
          const label = undo?.label(armed);
          if (this.current !== current) continue;
          if (inUndo || label === undefined) trace('dnd', `${name}: commit ${this.show(armed)}`);
          if (this.current !== current) continue;
          const allowed = !permits || permits(armed);
          if (this.current !== current) continue;
          if (allowed) return { current, armed, label };
          return;
        }
      };
      const apply = (attempt: NonNullable<ReturnType<typeof prepare>>): undefined => {
        const { current, armed } = attempt;
        if (
          this.current !== current ||
          this.releasing !== generation ||
          this.committing === generation
        )
          return;
        this.committing = generation;
        let admission: boolean | undefined;
        const admit = () => (admission = checkAdmission());
        const checkAdmission = () => {
          if (this.committing !== generation || !this.isCurrent(generation)) return false;
          if (this.current !== current) return false;
          this.admitted = generation;
          return true;
        };
        try {
          const result = runSynchronous('Gesture.commit', () => commit(armed, admit));
          committed = result !== false && admission !== false;
        } catch (error) {
          committed = changeStands(error);
          throw error;
        } finally {
          if (committed) this.committed = generation;
          if (this.admitted === generation) this.admitted = null;
        }
      };
      const attempt = prepare();
      if (attempt) {
        const { label } = attempt;
        if (undo && label !== undefined) {
          // Revalidate after transaction.begin. An equivalent offer whose
          // label changed cannot commit under the transaction already open.
          runSynchronous('Gesture.undo.transact', () =>
            undo.transact(() => {
              const settled = prepare(true);
              if (settled?.label === label) return apply(settled);
            }, label),
          );
        } else apply(attempt);
      }
    } catch (error) {
      if (this.committed === generation) this.committed = null;
      if (this.committing === generation) this.committing = null;
      try {
        const how = committed && changeStands(error) ? 'commit' : 'cancel';
        this.finishRelease(generation, how, 'commit threw');
      } catch (cleanupError) {
        trace('dnd', `${name}: cleanup failed after the commit threw`, cleanupError);
      }
      throw error;
    }
    if (this.committing === generation) this.committing = null;
    if (this.committed === generation) this.committed = null;
    if (committed && this.isCurrent(generation))
      return this.settleRelease(generation, name, settle) !== 'cancel';
    this.finishRelease(generation, 'cancel', 'armed action declined');
    return false;
  }

  /** End a release that committed, once any enclosing transaction has settled. */
  private settleRelease(
    generation: number,
    name: string,
    settle: GestureOptions<T>['settle'],
  ): GestureEnd | 'waiting' {
    if (!settle) {
      this.finishRelease(generation, 'commit', '');
      return 'commit';
    }
    this.settling = generation;
    let outcome: GestureEnd | undefined;
    const finish = (how: GestureEnd) => {
      if (this.settling !== generation) return;
      this.settling = null;
      outcome = how;
      this.finishRelease(generation, how, 'the enclosing transaction rolled back');
    };
    let waits = false;
    let callingSettle = true;
    let deliveryError: unknown;
    try {
      waits = settle((stood) => {
        const how = stood ? 'commit' : 'cancel';
        if (!callingSettle) {
          finish(how);
          return;
        }
        try {
          finish(how);
        } catch (error) {
          deliveryError = error;
        }
      });
    } catch (error) {
      trace('dnd', `${name}: settle threw`, error);
    } finally {
      callingSettle = false;
    }
    if (deliveryError) throw deliveryError;
    if (outcome) return outcome;
    if (!this.isCurrent(generation)) return 'cancel';
    if (waits) {
      trace('dnd', `${name}: commit waits on an open transaction`);
      return 'waiting';
    }
    finish('commit');
    return 'commit';
  }

  private isCurrent(generation: number): boolean {
    return this.current.active && this.generation === generation;
  }

  private finishRelease(generation: number, how: GestureEnd, reason: string): void {
    if (this.releasing === generation) this.releasing = null;
    if (this.isCurrent(generation)) this.end(how, reason);
  }

  private sealed(generation: number): boolean {
    return (
      this.committed === generation ||
      this.settling === generation ||
      (this.committing === generation &&
        (!this.options.interruptibleCommit || this.admitted === generation))
    );
  }

  cancel(reason: string): void {
    if (!this.current.active || this.sealed(this.generation)) return;
    this.end('cancel', reason);
  }

  private end(how: GestureEnd, reason?: string): void {
    const wasArmed = this.reportedArm !== null;
    this.reportedArm = null;
    this.abandonedArm = null;
    this.current = IDLE;
    this.ending = true;
    const generation = this.generation;
    if (how === 'cancel') trace('dnd', `${this.options.name}: cancel (${reason})`);
    if (wasArmed) this.announceArm(null);
    this.tell('onEnd', () => this.options.onEnd?.(how));
    this.ending = false;
    if (this.generation === generation) {
      try {
        this.notify(IDLE);
      } catch (error) {
        if (how === 'commit') noteCommittedWrite(error);
        throw error;
      }
    }
  }

  private trace(next: T | null, was: T | null): void {
    const { name } = this.options;
    if (next === null) trace('dnd', `${name}: disarmed (was ${this.show(was as T)})`);
    else trace('dnd', `${name}: armed → ${this.show(next)}`);
  }

  private describe(target: T | null): string {
    return target === null ? '' : (this.options.describe?.(target) ?? '');
  }

  /** A target as a trace names it. Never throws, since a trace cannot stop the gesture. */
  private show(target: T): string {
    if (!isTraceEnabled('dnd')) return '';
    try {
      return this.options.show ? this.options.show(target) : String(target);
    } catch {
      return '(unprintable target)';
    }
  }

  private set(next: GestureState<T>): void {
    this.current = Object.freeze(next);
    this.notify(next);
  }

  private notify(next: GestureState<T>): void {
    this.published = next;
    const generation = this.generation;
    this.notificationDepth++;
    try {
      for (const fn of [...this.listeners]) {
        if (this.current !== next || this.generation !== generation) break;
        if (!this.listeners.has(fn)) continue;
        this.tell('gesture subscriber', () => fn(next));
      }
    } finally {
      this.notificationDepth--;
    }
    if (this.notificationDepth === 0 && this.notificationError) {
      const error = this.notificationError;
      this.notificationError = undefined;
      throw error;
    }
  }
}
