import type { NodeId } from '../../../node.js';
import type { Store } from '../../../store/index.js';
import {
  captureTrialInputs,
  recordTrialInput,
  trialInputCurrent,
  withTrialInputChecks,
} from '../../../store/trial.js';

interface KeptVerdict {
  readonly verdict: boolean;
  readonly generation: number;
  readonly isCurrent: () => boolean;
  readonly inputs: readonly (() => boolean)[];
}

/**
 * What `drag.accepts` has answered for each target this drag. A collapse
 * policy asks it during layout, which a trial of the drag runs; a trial cannot
 * start another trial of the same drag, and neither can the drop once it writes,
 * so there the kept answer is used, and a target with none is noted and answered
 * once the trial is over. A release answers what its commit needs beforehand.
 */
export class AcceptVerdicts {
  readonly #kept = new Map<NodeId, KeptVerdict>();
  #generation = 0;
  #settling = 0;
  #detached = false;
  readonly #used = new Set<NodeId>();
  readonly #missed = new Set<NodeId>();
  readonly #checking = new Set<NodeId>();
  readonly #asking = new Set<NodeId>();

  constructor(
    private readonly store: Store,
    /** Whether a trial or this drag's own commit is open, so no trial may start. */
    private readonly inOperation: () => boolean,
    /** Answer `drag.accepts` for a target, keeping the answer. */
    private readonly fill: (id: NodeId) => void,
    /** A kept answer changed: what a trial read through `drag.accepts` is now different. */
    private readonly onKept: () => void = () => {},
  ) {}

  /** The answer for `targetId`: the kept one inside an operation, else `ask`'s. */
  answer(targetId: NodeId, ask: () => boolean): boolean {
    // A detached probe inside another trial cannot start a trial or keep a missed answer.
    if (this.#detached && !this.#asking.size && !this.#settling && this.inOperation()) return false;
    this.#used.add(targetId);
    const kept = this.#kept.get(targetId);
    if (this.#asking.has(targetId)) {
      // Asked about itself, by way of another target: that target's answer
      // holds only while this one settles as it is assumed to here.
      const assumed = kept?.verdict ?? false;
      recordTrialInput(this.store, kept?.isCurrent ?? (() => this.current(targetId, assumed)));
      return assumed;
    }
    if (this.inOperation()) {
      if (kept) recordTrialInput(this.store, kept.isCurrent);
      if (kept?.generation !== this.#generation || !trialInputCurrent(this.store, kept.isCurrent))
        this.#missed.add(targetId);
      return kept?.verdict ?? false;
    }
    this.#asking.add(targetId);
    const generation = this.#generation;
    try {
      const { outcome: verdict, inputs } = this.settle(() => captureTrialInputs(this.store, ask));
      if (kept?.verdict !== verdict) this.onKept();
      this.#kept.delete(targetId);
      this.#kept.set(targetId, {
        verdict,
        generation,
        inputs,
        isCurrent:
          kept?.verdict === verdict ? kept.isCurrent : () => this.current(targetId, verdict),
      });

      return verdict;
    } finally {
      this.#asking.delete(targetId);
      if (this.#detached) this.trim();
    }
  }

  private current(target: NodeId, verdict: boolean): boolean {
    const kept = this.#kept.get(target);
    if (kept?.verdict !== verdict || kept.generation !== this.#generation) return false;
    this.#used.add(target);
    if (this.#checking.has(target)) return true;
    this.#checking.add(target);
    try {
      return withTrialInputChecks(this.store, () =>
        kept.inputs.every((check) => trialInputCurrent(this.store, check)),
      );
    } finally {
      this.#checking.delete(target);
    }
  }

  /**
   * Run `check`; while it asked about targets with no kept answer, answer them
   * and run it again. Each round keeps new answers, so it ends.
   */
  settle<T>(check: () => T): T {
    this.#settling++;
    try {
      return this.resolve(check);
    } finally {
      this.#settling--;
      this.trim();
    }
  }

  private trim(): void {
    if (this.#settling || this.#asking.size) return;
    if (this.#detached) {
      this.#kept.clear();
      this.#missed.clear();
      this.#used.clear();
      return;
    }
    if (!this.#used.size) return;
    for (const id of this.#kept.keys()) {
      if (!this.#used.has(id)) this.#kept.delete(id);
    }
    this.#used.clear();
  }

  private resolve<T>(check: () => T): T {
    const filled = new Set<NodeId>();
    let result = check();
    while (this.#missed.size > 0 && !this.inOperation()) {
      const missed = [...this.#missed];
      this.#missed.clear();
      let changed = false;
      for (const id of missed) {
        if (filled.has(id)) continue;
        filled.add(id);
        this.fill(id);
        changed = true;
      }
      if (!changed) break;
      result = check();
    }
    return result;
  }

  /** The old answer can break a cycle, but must be asked again before settling. */
  invalidate(): void {
    this.#generation++;
  }

  forget(id: NodeId): void {
    this.#kept.delete(id);
    this.#missed.delete(id);
    this.#used.delete(id);
  }

  detach(): void {
    this.#detached = true;
    this.trim();
  }

  clear(): void {
    this.invalidate();
    this.#kept.clear();
    this.#missed.clear();
    this.#asking.clear();
    this.#used.clear();
  }
}
