import type { NodeId } from '../../../node.js';
import type { Store } from '../../../store/index.js';
import {
  captureTrialInputs,
  recordTrialInput,
  trialInputCurrent,
  withTrialInputChecks,
} from '../../../store/trial.js';
import { trace } from '../../../trace.js';

interface KeptVerdict {
  readonly verdict: boolean;
  readonly generation: number;
  readonly isCurrent: () => boolean;
  readonly inputs: readonly (() => boolean)[];
  readonly held?: true;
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
  #settling = false;
  #next: Map<NodeId, KeptVerdict> | undefined;
  #filling: NodeId | undefined;
  readonly #verdictInputs = new WeakSet<() => boolean>();
  readonly #unanswered = new Map<NodeId, KeptVerdict['isCurrent']>();
  #detached = false;
  readonly #used = new Set<NodeId>();
  readonly #missed = new Set<NodeId>();
  readonly #checking = new Set<NodeId>();

  constructor(
    private readonly store: Store,
    /** Whether a trial or this drag's own commit is open, so no trial may start. */
    private readonly inOperation: () => boolean,
    /** Answer `drag.accepts` for a target, keeping the answer. */
    private readonly fill: (id: NodeId) => void,
    /** A kept answer changed: what a trial read through `drag.accepts` is now different. */
    private readonly onKept: () => void = () => {},
  ) {}

  /** Read a frozen verdict inside a trial or fill, and settle direct questions too. */
  answer(targetId: NodeId, ask: () => boolean): boolean {
    if (this.#detached && !this.#settling && this.inOperation()) return false;
    this.#used.add(targetId);
    if (this.#filling === targetId) {
      this.#filling = undefined;
      this.#next?.set(targetId, this.ask(targetId, ask));
      return this.#kept.get(targetId)?.verdict ?? false;
    }
    if (!this.#settling && !this.inOperation()) {
      const kept = this.#kept.get(targetId);
      if (kept?.held && this.current(targetId, false)) return false;
      return this.resolve(
        () => this.#kept.get(targetId)?.verdict ?? false,
        new Map([[targetId, ask]]),
      );
    }
    const kept = this.#kept.get(targetId);
    const isCurrent = kept?.isCurrent ?? this.unanswered(targetId);
    recordTrialInput(this.store, isCurrent);
    if (!kept || (!this.#next && !trialInputCurrent(this.store, isCurrent)))
      this.#missed.add(targetId);
    return kept?.verdict ?? false;
  }

  private verdictInput(id: NodeId, verdict: boolean): KeptVerdict['isCurrent'] {
    const check = () => this.current(id, verdict);
    this.#verdictInputs.add(check);
    return check;
  }

  private unanswered(id: NodeId): KeptVerdict['isCurrent'] {
    const check = this.#unanswered.get(id) ?? this.verdictInput(id, false);
    this.#unanswered.set(id, check);
    return check;
  }

  private ask(id: NodeId, ask: () => boolean): KeptVerdict {
    const generation = this.#generation;
    const { outcome: verdict, inputs } = captureTrialInputs(this.store, ask);
    const kept = this.#kept.get(id);
    return {
      verdict,
      generation,
      inputs,
      isCurrent:
        kept?.verdict === verdict
          ? kept.isCurrent
          : verdict
            ? this.verdictInput(id, true)
            : this.unanswered(id),
    };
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

  /** Resolve one outer operation against complete rounds of answers. */
  settle<T>(check: () => T): T {
    return this.#settling ? check() : this.resolve(check);
  }

  private trim(): void {
    if (this.#settling) return;
    if (this.#detached) {
      this.#kept.clear();
      this.#unanswered.clear();
      this.#missed.clear();
      this.#used.clear();
      return;
    }
    if (!this.#used.size) return;
    for (const id of this.#kept.keys()) {
      if (!this.#used.has(id)) this.#kept.delete(id);
    }
    for (const id of this.#unanswered.keys()) {
      if (!this.#used.has(id)) this.#unanswered.delete(id);
    }
    this.#used.clear();
  }

  private resolve<T>(check: () => T, direct?: ReadonlyMap<NodeId, () => boolean>): T {
    const changedBefore = new Set<NodeId>();
    const held = new Set<NodeId>();
    const attempted = new Set<NodeId>();
    this.#settling = true;
    try {
      let result = check();
      if (direct) for (const id of direct.keys()) this.#missed.add(id);
      while (this.#missed.size > 0 && !this.inOperation()) {
        const missed = [...this.#missed];
        this.#missed.clear();
        const next = new Map<NodeId, KeptVerdict>();
        this.#next = next;
        for (const id of missed) {
          if (held.has(id)) continue;
          attempted.add(id);
          const ask = direct?.get(id);
          if (ask) next.set(id, this.ask(id, ask));
          else {
            this.#filling = id;
            this.fill(id);
            this.#filling = undefined;
          }
        }
        this.#next = undefined;

        let changed = false;
        for (const [id, answer] of next) {
          const previous = this.#kept.get(id);
          let kept = answer;
          if ((previous?.verdict ?? false) !== answer.verdict) {
            if (changedBefore.has(id)) {
              held.add(id);
              kept = {
                ...answer,
                verdict: false,
                held: true,
                isCurrent: this.unanswered(id),
                inputs: answer.inputs.filter((input) => !this.#verdictInputs.has(input)),
              };
              trace('dnd', `collapse verdict for ${id} refused after alternating in one settle`);
            }
            changedBefore.add(id);
          }
          changed ||= previous?.verdict !== kept.verdict;
          this.#kept.set(id, kept);
          this.#missed.delete(id);
        }
        if (changed) this.onKept();
        result = check();
        if (changed) {
          attempted.clear();
          withTrialInputChecks(this.store, () => {
            for (const id of this.#used) {
              const kept = this.#kept.get(id);
              if (
                kept?.inputs.some((input) => this.#verdictInputs.has(input)) &&
                !trialInputCurrent(this.store, kept.isCurrent)
              ) {
                this.#missed.add(id);
              }
            }
          });
        }
        for (const id of held) this.#missed.delete(id);
        // A target can disappear or still have stale inputs after an unchanged
        // pass. Retry it only after a verdict changes or on the next settle.
        for (const id of attempted) this.#missed.delete(id);
      }
      return result;
    } finally {
      this.#filling = undefined;
      this.#next = undefined;
      this.#settling = false;
      this.trim();
    }
  }

  /** The old answer can break a cycle, but must be asked again before settling. */
  invalidate(): void {
    this.#generation++;
  }

  forget(id: NodeId): void {
    this.#kept.delete(id);
    this.#next?.delete(id);
    this.#unanswered.delete(id);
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
    this.#unanswered.clear();
    this.#next?.clear();
    this.#used.clear();
  }
}
