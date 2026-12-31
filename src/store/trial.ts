import { type Machine, viewOf } from '../fsm.js';
import type { Size } from '../layout-types.js';
import type { Node, NodeId } from '../node.js';
import { coreOf, type StoreCore } from './core.js';
import type { Store } from './store.js';
import { mutate } from './transaction.js';
import { TrialTruth } from './view.js';
import { MACHINES } from './write.js';

interface Read {
  readonly reader: TrialTruth;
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
/** What each open capture has recorded, by key where one input is read more than once. */
const observedInputs = new WeakMap<Store, Map<unknown, TrialInput>>();
/** How many captures are open on any store, so that a lookup outside one pays nothing to ask. */
let captures = 0;
interface InputChecks {
  readonly current: Map<TrialInput, boolean>;
  readonly provisional: TrialInput[];
  checking: boolean;
}

const checkedInputs = new WeakMap<Store, InputChecks>();

/** Keep dependency checks local to one admission or cache validation. */
export function withTrialInputChecks<T>(store: Store, run: () => T): T {
  if (checkedInputs.has(store)) return run();
  checkedInputs.set(store, { current: new Map(), provisional: [], checking: false });
  try {
    return run();
  } finally {
    checkedInputs.delete(store);
  }
}

/** Reuse a check only within the current capture or cache validation. */
export function trialInputCurrent(store: Store, check: TrialInput): boolean {
  const checked = checkedInputs.get(store);
  if (!checked) return check();
  const previous = checked.current.get(check);
  if (previous !== undefined) return previous;
  if (checked.checking) {
    const current = check();
    checked.current.set(check, current);
    if (current) checked.provisional.push(check);
    return current;
  }
  checked.checking = true;
  let current = false;
  try {
    current = check();
    checked.current.set(check, current);
    return current;
  } finally {
    // A nested verdict can provisionally assume this one is current to close
    // a cycle. Its success is reusable only if this check also succeeds.
    if (!current) for (const nested of checked.provisional) checked.current.delete(nested);
    checked.provisional.length = 0;
    checked.checking = false;
  }
}

/** Capture external measurements read during a drop trial. */
export function captureTrialInputs<T>(store: Store, run: () => T) {
  const previous = observedInputs.get(store);
  const inputs = new Map<unknown, TrialInput>();
  observedInputs.set(store, inputs);
  captures++;
  try {
    return { outcome: withTrialInputChecks(store, run), inputs: [...inputs.values()] };
  } finally {
    captures--;
    if (previous) {
      observedInputs.set(store, previous);
      for (const input of inputs.values()) previous.set(input, input);
    } else observedInputs.delete(store);
  }
}

/** A nested trial that reuses its result still depends on the original inputs. */
export function trialInputsCurrent(store: Store, inputs: readonly TrialInput[]): boolean {
  if (!withTrialInputChecks(store, () => inputs.every((check) => trialInputCurrent(store, check))))
    return false;
  const observed = observedInputs.get(store);
  if (observed) for (const input of inputs) observed.set(input, input);
  return true;
}

/** Track an external dependency of the current trial, including a stale input. */
export function recordTrialInput(store: Store, isCurrent: TrialInput): void {
  observedInputs.get(store)?.set(isCurrent, isCurrent);
}

/** Whether what a trial reads is being recorded, for a caller about to build a check. */
export function capturingTrialInputs(store: Store): boolean {
  return captures > 0 && observedInputs.has(store);
}

/** {@link recordTrialInput} the first read of what `key` names. Later ones in the capture add nothing. */
export function recordTrialInputOnce(store: Store, key: unknown, check: () => TrialInput): void {
  const inputs = observedInputs.get(store);
  if (inputs && !inputs.has(key)) inputs.set(key, check());
}

/** Return the live input while recording the value the trial actually observed. */
export function readTrialInput<T>(
  store: Store,
  value: T,
  current: () => T,
  same: (current: T, observed: T) => boolean,
  snapshot?: (value: T) => T,
  key?: object | string,
): T {
  if (capturingTrialInputs(store)) {
    const check = () => {
      const observed = snapshot ? snapshot(value) : value;
      return () => same(current(), observed);
    };
    if (key === undefined) recordTrialInput(store, check());
    else recordTrialInputOnce(store, key, check);
  }
  return value;
}

/** Read a size and track its value while a cached drop trial is being recorded. */
export function readTrialSize<T extends Size | null | undefined>(store: Store, read: () => T): T {
  const size = read();
  if (capturingTrialInputs(store)) {
    const w = size?.w;
    const h = size?.h;
    recordTrialInput(store, () => {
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
