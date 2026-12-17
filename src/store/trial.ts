import type { Size } from '../layout-types.js';
import type { LockAxis, LockSet } from '../lock.js';
import type { Node, NodeId } from '../node.js';
import { coreOf, type StoreCore } from './core.js';
import * as reads from './reads.js';
import type { Store } from './store.js';
import { mutate } from './transaction.js';
import { MACHINES } from './write.js';

/**
 * The store's truth as an operation left it, readable after the operation was
 * taken back. Records the operation did not write are read from the store, so
 * the answers hold while the store's version is the one the trial ran at.
 */
export interface TruthReader {
  readonly nodes: ReadonlyMap<NodeId, Node>;
  readonly rootIds: readonly NodeId[];
  readonly focusedId: NodeId | null;
  getNode(id: NodeId): Node | undefined;
  getChildren(parentId: NodeId): readonly Node[];
  getParent(id: NodeId): Node | undefined;
  getAncestors(id: NodeId): readonly Node[];
  getContainerView(id: NodeId): reads.ContainerView | null;
  getContainerState(id: NodeId): unknown;
  getPlacement(id: NodeId): Readonly<Record<string, unknown>>;
  getPinnedIndex(id: NodeId): number | null;
  getLock(id: NodeId): Readonly<LockSet>;
  isLocked(id: NodeId, axis: LockAxis): boolean;
  /**
   * The state a machine was left in. A record holds the live machine, whose
   * state the rollback restored, so read machine states through this.
   */
  stateOf<S extends string>(machine: { readonly state: S }): S;
}

interface Read {
  readonly reader: TruthReader;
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
        reader: new Reader(c, new Map(), [], new Map(), c.rootIds, c.focusedId),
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
  const machines = new Map<object, string>();
  for (const [group, key] of c.journal.written(start)) {
    if (group === c.nodes) written.set(key as NodeId, c.nodes.get(key as NodeId));
    else if (group === MACHINES) machines.set(key as object, (key as { state: string }).state);
  }
  // Ranked during the trial: new, or removed and written again, so last in the map.
  const fresh = [...written]
    .filter(([id, node]) => node && c.ranks.get(id)! >= nextRank)
    .map(([id]) => id)
    .sort((a, b) => c.ranks.get(a)! - c.ranks.get(b)!);
  return {
    reader: new Reader(c, written, fresh, machines, c.rootIds, c.focusedId),
    touched: new Set(written.keys()),
  };
}

class Reader implements TruthReader {
  readonly rootIds: readonly NodeId[];
  readonly focusedId: NodeId | null;
  readonly #base: ReadonlyMap<NodeId, Node>;
  readonly #written: ReadonlyMap<NodeId, Node | undefined>;
  readonly #fresh: readonly NodeId[];
  readonly #machines: ReadonlyMap<object, string>;
  #nodes: ReadonlyMap<NodeId, Node> | undefined;
  /** Reads through the trial's records first. */
  readonly #lookup: reads.NodeLookup = {
    get: (id) => (this.#written.has(id) ? this.#written.get(id) : this.#base.get(id)),
  };

  constructor(
    c: StoreCore,
    written: ReadonlyMap<NodeId, Node | undefined>,
    fresh: readonly NodeId[],
    machines: ReadonlyMap<object, string>,
    rootIds: readonly NodeId[],
    focusedId: NodeId | null,
  ) {
    this.#base = c.nodes;
    this.#written = written;
    this.#fresh = fresh;
    this.#machines = machines;
    this.rootIds = rootIds;
    this.focusedId = focusedId;
  }

  /** Every record, in the order the commit would leave the store's map. Built on first read. */
  get nodes(): ReadonlyMap<NodeId, Node> {
    if (this.#nodes) return this.#nodes;
    const nodes = new Map<NodeId, Node>();
    const fresh = new Set(this.#fresh);
    for (const [id, node] of this.#base) {
      if (fresh.has(id)) continue;
      const now = this.#written.has(id) ? this.#written.get(id) : node;
      if (now) nodes.set(id, now);
    }
    for (const id of this.#fresh) nodes.set(id, this.#written.get(id)!);
    this.#nodes = nodes;
    return nodes;
  }

  getNode(id: NodeId): Node | undefined {
    return this.#lookup.get(id);
  }

  getChildren(parentId: NodeId): readonly Node[] {
    return reads.getChildren(this.#lookup, parentId);
  }

  getParent(id: NodeId): Node | undefined {
    return reads.getParent(this.#lookup, id);
  }

  getAncestors(id: NodeId): readonly Node[] {
    return reads.getAncestors(this.#lookup, id);
  }

  getContainerView(id: NodeId): reads.ContainerView | null {
    return reads.getContainerView(this.#lookup, id);
  }

  getContainerState(id: NodeId): unknown {
    return this.#lookup.get(id)?.container?.state;
  }

  getPlacement(id: NodeId): Readonly<Record<string, unknown>> {
    return this.#lookup.get(id)?.membership?.placement ?? {};
  }

  getPinnedIndex(id: NodeId): number | null {
    return reads.getPinnedIndex(this.#lookup, id);
  }

  getLock(id: NodeId): Readonly<LockSet> {
    return this.#lookup.get(id)?.lock ?? {};
  }

  isLocked(id: NodeId, axis: LockAxis): boolean {
    return this.getLock(id)[axis] === true;
  }

  stateOf<S extends string>(machine: { readonly state: S }): S {
    return (this.#machines.get(machine) as S | undefined) ?? machine.state;
  }
}
