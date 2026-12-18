import { type Machine, viewOf } from '../fsm.js';
import type { Size } from '../layout-types.js';
import type { Node, NodeId } from '../node.js';
import { coreOf, type StoreCore } from './core.js';
import type { Store } from './store.js';
import { mutate } from './transaction.js';
import { TrialTruth, type TruthView } from './view.js';
import { MACHINES } from './write.js';

interface Read {
  readonly reader: TruthView;
  /** The ids whose records the operation wrote, removed ones included. */
  readonly touched: ReadonlySet<NodeId>;
  /** The store's version when the trial ran. */
  readonly version: number;
}

/** What an operation would do, found by running it and taking it back. */
export type TrialOutcome<T> =
  | (Read & { readonly ok: true; readonly result: T })
  | (Read & { readonly ok: false; readonly refusal: unknown });

const TAKE_BACK = Symbol('take back');

type TrialInput = () => boolean;
const observedInputs = new WeakMap<Store, TrialInput[]>();

/** Capture external measurements read during a drop trial. */
export function captureTrialInputs<T>(store: Store, run: () => T) {
  const previous = observedInputs.get(store);
  const inputs: TrialInput[] = [];
  observedInputs.set(store, inputs);
  try {
    return { outcome: run(), inputs };
  } finally {
    if (previous) {
      observedInputs.set(store, previous);
      previous.push(...inputs);
    } else observedInputs.delete(store);
  }
}

/** A nested trial that reuses its result still depends on the original inputs. */
export function trialInputsCurrent(store: Store, inputs: readonly TrialInput[]): boolean {
  if (!inputs.every((isCurrent) => isCurrent())) return false;
  observedInputs.get(store)?.push(...inputs);
  return true;
}

/** Track an external dependency of the current trial, including a stale input. */
export function recordTrialInput(store: Store, isCurrent: TrialInput): void {
  observedInputs.get(store)?.push(isCurrent);
}

/** Read a size and track its value while a cached drop trial is being recorded. */
export function readTrialSize<T extends Size | null | undefined>(store: Store, read: () => T): T {
  const size = read();
  const inputs = observedInputs.get(store);
  if (inputs) {
    const w = size?.w;
    const h = size?.h;
    inputs.push(() => {
      const current = read();
      return current == null || size == null
        ? current === size
        : current.w === w && current.h === h;
    });
  }
  return size;
}

/**
 * Run `fn` as one operation, read what it did, and take all of it back. No
 * listener, change handler, subscriber or microtask hears of it, so a trial
 * costs no relayout. A throw from `fn` is the operation being refused. A
 * policy may run a trial.
 */
export function runTrial<T>(store: Store, fn: () => T): TrialOutcome<T> {
  const c = coreOf(store);
  const { version, trial, question } = c;
  const nextRank = c.ranks.next;
  // Inside an operation the trial runs on a savepoint, after the writes it keeps.
  const start = c.transaction ? c.journal.size : 0;
  let outcome: TrialOutcome<T> | undefined;
  c.trial = true;
  // Its writes are taken back, so a policy being asked may run one.
  c.question = null;
  try {
    mutate(c, () => {
      const result = fn();
      outcome = { ok: true, result, version, ...readOutcome(c, nextRank, start) };
      throw TAKE_BACK;
    });
  } catch (error) {
    if (error !== TAKE_BACK) {
      outcome = {
        ok: false,
        refusal: error,
        version,
        reader: new TrialTruth(c, {
          written: new Map(),
          fresh: [],
          machines: new Map(),
          rootIds: c.rootIds,
          focusedId: c.focusedId,
        }),
        touched: new Set(),
      };
    }
  } finally {
    c.trial = trial;
    c.question = question;
    c.version = version;
  }
  return outcome!;
}

/** Copy the records the journal says were written, before they are taken back. */
function readOutcome(
  c: StoreCore,
  nextRank: number,
  start: number,
): Pick<Read, 'reader' | 'touched'> {
  const written = new Map<NodeId, Node | undefined>();
  const machines = new Map<object, Machine<string, string>>();
  for (const [group, key] of c.journal.written(start)) {
    if (group === c.nodes) written.set(key as NodeId, c.nodes.get(key as NodeId));
    else if (group === MACHINES)
      machines.set(key as object, viewOf(key as Machine<string, string>));
  }
  // Ranked during the trial: new, or removed and written again, so last in the map.
  const fresh = [...written]
    .filter(([id, node]) => node && c.ranks.get(id)! >= nextRank)
    .map(([id]) => id)
    .sort((a, b) => c.ranks.get(a)! - c.ranks.get(b)!);
  return {
    reader: new TrialTruth(c, {
      written,
      fresh,
      machines,
      rootIds: c.rootIds,
      focusedId: c.focusedId,
    }),
    touched: new Set(written.keys()),
  };
}
