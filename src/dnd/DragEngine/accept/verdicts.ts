import type { NodeId } from '../../../node.js';

/**
 * What `drag.accepts` has answered for each target this drag. A collapse
 * policy asks it during layout, which a trial of the drag runs; a trial cannot
 * start another trial of the same drag, so inside an operation the kept answer
 * is used, and a target with none is noted and answered once the trial is over.
 */
export class AcceptVerdicts {
  readonly #kept = new Map<NodeId, { verdict: boolean; generation: number }>();
  #generation = 0;
  readonly #missed = new Set<NodeId>();
  readonly #asking = new Set<NodeId>();

  constructor(
    /** Whether an operation is open, so no trial may start. */
    private readonly inOperation: () => boolean,
    /** Answer `drag.accepts` for a target, keeping the answer. */
    private readonly fill: (id: NodeId) => void,
    /** A kept answer changed: what a trial read through `drag.accepts` is now different. */
    private readonly onKept: () => void = () => {},
  ) {}

  /** The answer for `targetId`: the kept one inside an operation, else `ask`'s, kept when `keep`. */
  answer(targetId: NodeId, keep: boolean, ask: () => boolean): boolean {
    if (this.inOperation() || this.#asking.has(targetId)) {
      const kept = this.#kept.get(targetId);
      if (kept?.generation !== this.#generation && keep && !this.#asking.has(targetId))
        this.#missed.add(targetId);
      return kept?.verdict ?? false;
    }
    this.#asking.add(targetId);
    const generation = this.#generation;
    try {
      const verdict = this.settle(ask);
      if (keep) {
        if (this.#kept.get(targetId)?.verdict !== verdict) this.onKept();
        this.#kept.set(targetId, { verdict, generation });
      }
      return verdict;
    } finally {
      this.#asking.delete(targetId);
    }
  }

  /**
   * Run `check`; while it asked about targets with no kept answer, answer them
   * and run it again. Each round keeps new answers, so it ends.
   */
  settle<T>(check: () => T): T {
    let result = check();
    while (this.#missed.size > 0 && !this.inOperation()) {
      const missed = [...this.#missed];
      this.#missed.clear();
      for (const id of missed) this.fill(id);
      result = check();
    }
    return result;
  }

  /** The old answer can break a cycle, but must be asked again before settling. */
  invalidate(): void {
    this.#generation++;
  }

  clear(): void {
    this.invalidate();
    this.#kept.clear();
    this.#missed.clear();
    this.#asking.clear();
  }
}
