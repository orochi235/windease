import { coreOf } from '../../../store/core.js';
import type { Store } from '../../../store/index.js';
import type { TrialOutcome } from '../../../store/trial.js';
import type { DropPlan } from '../commit/plan.js';

/** A trial of one plan and what the policies answered about it. */
export interface DropTrial {
  readonly outcome: TrialOutcome<boolean>;
  readonly plan: DropPlan;
}

/** The trials of one drag, reused while the plan and the store's version hold. */
export class DropTrials {
  #version = -1;
  readonly #byKey = new Map<string, DropTrial>();

  constructor(private readonly store: Store) {}

  /**
   * The cached trial of `plan`, or `run`'s, kept unless the plan is a tear.
   * `scope` names what else the verdict reads that the plan does not carry,
   * such as the hovered container. A trial `keep` refuses is returned, not cached.
   */
  reuseOrRun(
    plan: DropPlan,
    scope: string,
    run: () => TrialOutcome<boolean>,
    keep: () => boolean = () => true,
  ): DropTrial {
    const version = coreOf(this.store).version;
    if (version !== this.#version) {
      this.#byKey.clear();
      this.#version = version;
    }
    if (plan.kind === 'tear') return { outcome: run(), plan };
    const key = `${scope}|${keyOf(plan)}`;
    let trial = this.#byKey.get(key);
    if (!trial) {
      trial = { outcome: run(), plan };
      if (keep()) this.#byKey.set(key, trial);
    }
    return trial;
  }

  clear(): void {
    this.#byKey.clear();
    this.#version = -1;
  }
}

function keyOf(plan: DropPlan): string {
  return JSON.stringify(plan, (_key, value) => (value instanceof Map ? [...value] : value));
}
