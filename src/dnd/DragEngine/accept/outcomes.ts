import type { Size } from '../../../layout-types.js';
import type { NodeId } from '../../../node.js';
import { coreOf } from '../../../store/core.js';
import type { Store } from '../../../store/index.js';
import { captureTrialInputs, type TrialOutcome, trialInputsCurrent } from '../../../store/trial.js';
import type { DropPlan } from '../commit/plan.js';
import type { DragEngineOptions } from '../types.js';

interface NaturalRead {
  readonly parent: NodeId;
  readonly child: NodeId;
  readonly size: Size | undefined;
}

/** A trial of one plan and what the policies answered about it. */
export interface DropTrial {
  readonly outcome: TrialOutcome<boolean>;
  readonly plan: DropPlan;
  readonly naturalReads: readonly NaturalRead[];
  readonly inputs: readonly (() => boolean)[];
}

type KeyPart = string | number | boolean | object | undefined;
const MAX_TRIALS = 32;

/** The trials of one drag, reused while the plan, store and measured inputs hold. */
export class DropTrials {
  #version = -1;
  #generation = 0;
  readonly #byKey = new Map<string, DropTrial>();
  readonly #identities = new WeakMap<object, number>();
  #nextIdentity = 0;

  constructor(private readonly store: Store) {}

  /**
   * The cached trial of `plan`, or `run`'s, kept unless the plan is a tear.
   * `scope` names inputs the plan does not carry, such as the hovered registration.
   */
  reuseOrRun(
    plan: DropPlan,
    scope: string | readonly KeyPart[],
    run: (readNatural: DragEngineOptions['naturalSizeOf']) => TrialOutcome<boolean>,
    {
      naturalSizeOf,
      keep = () => true,
    }: { naturalSizeOf?: DragEngineOptions['naturalSizeOf']; keep?: () => boolean } = {},
  ): DropTrial {
    const version = coreOf(this.store).version;
    if (version !== this.#version) {
      this.clear();
      this.#version = version;
    }
    if (plan.kind === 'tear') {
      return { outcome: run(naturalSizeOf), plan, naturalReads: [], inputs: [] };
    }
    const scene = typeof scope === 'string' ? [scope] : scope;
    const key = JSON.stringify([scene.map(this.#keyPart), planParts(plan).map(this.#keyPart)]);
    const cached = this.#byKey.get(key);
    if (cached) {
      this.#byKey.delete(key);
      if (
        cached.naturalReads.every(({ parent, child, size }) => {
          const current = naturalSizeOf?.(parent, child);
          return current === undefined || size === undefined
            ? current === size
            : current.w === size.w && current.h === size.h;
        }) &&
        trialInputsCurrent(this.store, cached.inputs)
      ) {
        this.#byKey.set(key, cached);
        return cached;
      }
    }
    const generation = this.#generation;
    const naturalReads: NaturalRead[] = [];
    const { outcome, inputs } = captureTrialInputs(this.store, () =>
      run(
        naturalSizeOf &&
          ((parent, child) => {
            const size = naturalSizeOf(parent, child);
            naturalReads.push({ parent, child, size: size && { ...size } });
            return size;
          }),
      ),
    );
    const trial = { outcome, plan, naturalReads, inputs };
    if (this.#generation === generation && keep()) {
      this.#byKey.set(key, trial);
      if (this.#byKey.size > MAX_TRIALS) this.#byKey.delete(this.#byKey.keys().next().value!);
    }
    return trial;
  }

  clear(): void {
    this.#generation++;
    this.#byKey.clear();
    this.#version = -1;
  }

  // Configuration and strategy objects are opaque. Their owning registrations
  // invalidate the cache when configuration is replaced.
  #keyPart = (part: KeyPart): string | number | boolean | readonly [number] | undefined => {
    if (typeof part !== 'object') return part;
    let id = this.#identities.get(part);
    if (id === undefined) {
      id = this.#nextIdentity++;
      this.#identities.set(part, id);
    }
    return [id];
  };
}

function planParts(plan: Exclude<DropPlan, { kind: 'tear' }>): KeyPart[] {
  const common = [plan.kind, plan.draggingId];
  switch (plan.kind) {
    case 'insert':
      return [...common, plan.targetId, plan.index, plan.clearCell, plan.dock];
    case 'cell': {
      const { col, row, priority, before } = plan.cell;
      return [...common, plan.targetId, col, row, priority, before];
    }
    case 'stack':
      return [...common, plan.parentId, plan.ontoId, plan.wrapperId, plan.config];
    case 'split':
      return [
        ...common,
        plan.parentId,
        plan.ontoId,
        plan.axis,
        plan.edge,
        plan.wrapperId,
        plan.sourceWrapperId,
        plan.config,
      ];
  }
}
