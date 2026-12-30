import { changeStands, runSynchronous, WindeaseError } from './errors.js';
import { sameLeaf } from './same-config.js';
import type { SynchronousCallback } from './store/core.js';
import { trace } from './trace.js';

/** Options for {@link HistoryController}. */
export interface HistoryControllerOptions<TSnapshot = unknown> {
  /** Entries kept before the oldest is evicted, at least 1; `Infinity` keeps everything. Default 100. */
  capacity?: number;
  /** Compare with the current snapshot before changing redo history. Without
   *  a comparator, transaction ends compare plain snapshot data by value.
   *  Supply a comparator for opaque snapshots and deferred subscriber pushes. */
  equals?: (current: TSnapshot, next: TSnapshot) => boolean;
}

const DEFAULT_CAPACITY = 100;

/** The objects one comparison has matched, and those whose identity a reader can see. */
class SnapshotPairs {
  private readonly forward = new Map<object, Set<object>>();
  private readonly reverse = new Map<object, Set<object>>();
  private readonly firstIdentities = new Set<object>();
  private readonly secondIdentities = new Set<object>();

  /** Record a match, and report whether it is new. */
  add(first: object, second: object): boolean {
    const matched = this.forward.get(first);
    if (matched?.has(second)) return false;
    if (matched) matched.add(second);
    else this.forward.set(first, new Set([second]));
    const sources = this.reverse.get(second);
    if (sources) sources.add(first);
    else this.reverse.set(second, new Set([first]));
    return true;
  }

  /** Require the objects among each snapshot's values to match one partner each. */
  identify(first: Iterable<unknown>, second: Iterable<unknown>): void {
    for (const value of first)
      if (typeof value === 'object' && value) this.firstIdentities.add(value);
    for (const value of second)
      if (typeof value === 'object' && value) this.secondIdentities.add(value);
  }

  keepIdentities(): boolean {
    for (const value of this.firstIdentities)
      if ((this.forward.get(value)?.size ?? 0) > 1) return false;
    for (const value of this.secondIdentities)
      if ((this.reverse.get(value)?.size ?? 0) > 1) return false;
    return true;
  }
}

/** A transaction is unchanged only when its snapshots have the same readable data.
 *  Sharing counts where a lookup or a write through a view exposes it: a Map key,
 *  Set member or buffer must match one object throughout. Plain data that two
 *  places share equals separate copies of it. Opaque objects compare by identity. */
function sameTransactionSnapshot(first: unknown, second: unknown): boolean {
  const pairs = new SnapshotPairs();
  return sameSnapshotData(first, second, pairs) && pairs.keepIdentities();
}

function sameSnapshotData(first: unknown, second: unknown, pairs: SnapshotPairs): boolean {
  if (typeof first !== 'object' || !first || typeof second !== 'object' || !second)
    return Object.is(first, second);
  if (!pairs.add(first, second)) return true;
  const prototype = Object.getPrototypeOf(first);
  if (prototype !== Object.getPrototypeOf(second)) return false;
  if (first instanceof RegExp && second instanceof RegExp)
    return sameLeaf(first, second) === true && Object.is(first.lastIndex, second.lastIndex);
  const leaf = sameLeaf(first, second);
  if (leaf !== undefined) return leaf;
  if (ArrayBuffer.isView(first) && ArrayBuffer.isView(second))
    return (
      first.byteOffset === second.byteOffset &&
      first.byteLength === second.byteLength &&
      sameSnapshotData(first.buffer, second.buffer, pairs)
    );
  if (
    (first instanceof ArrayBuffer && second instanceof ArrayBuffer) ||
    (typeof SharedArrayBuffer !== 'undefined' &&
      first instanceof SharedArrayBuffer &&
      second instanceof SharedArrayBuffer)
  ) {
    pairs.identify([first], [second]);
    if (first === second) return true;
    if (first.byteLength !== second.byteLength) return false;
    const bytes = new Uint8Array(second);
    return new Uint8Array(first).every((byte, index) => byte === bytes[index]);
  }
  if (first instanceof Error && second instanceof Error)
    return (
      first.name === second.name &&
      first.message === second.message &&
      first.stack === second.stack &&
      sameSnapshotProperties(first, second, pairs, errorValueKeys)
    );
  if (first instanceof Map && second instanceof Map) {
    if (first.size !== second.size) return false;
    pairs.identify(first.keys(), second.keys());
    return sameSnapshotData([...first], [...second], pairs);
  }
  if (first instanceof Set && second instanceof Set) {
    if (first.size !== second.size) return false;
    pairs.identify(first, second);
    return sameSnapshotData([...first], [...second], pairs);
  }
  if (!Array.isArray(first) && prototype !== Object.prototype && prototype !== null)
    return first === second;
  return sameSnapshotProperties(first, second, pairs);
}

const errorValueKeys = new Set<PropertyKey>(['name', 'message', 'stack']);

function sameSnapshotProperties(
  first: object,
  second: object,
  pairs: SnapshotPairs,
  ignored?: ReadonlySet<PropertyKey>,
): boolean {
  const keys = Reflect.ownKeys(first);
  const secondKeys = Reflect.ownKeys(second);
  if (ignored) {
    if (
      keys.filter((key) => !ignored.has(key)).length !==
      secondKeys.filter((key) => !ignored.has(key)).length
    )
      return false;
  } else if (keys.length !== secondKeys.length) return false;
  return keys.every((key) => {
    if (ignored?.has(key)) return true;
    const a = Object.getOwnPropertyDescriptor(first, key);
    const b = Object.getOwnPropertyDescriptor(second, key);
    return !!a && !!b && 'value' in a && 'value' in b && sameSnapshotData(a.value, b.value, pairs);
  });
}

/**
 * Undo/redo over whole snapshots, generic in what a snapshot is — pair it with
 * `serialize`/`deserialize` to get history over a `Store`. Pass a synchronous
 * restore function to `undo` and `redo`. Prepare any asynchronous work before
 * calling them. Pushes made while the restore runs are suppressed. Use `equals`
 * when pushing from a deferred subscriber such as `store.subscribe` or a
 * `notifyMs` flush, so the echo of a restored snapshot preserves redo.
 *
 * Keeps a cursor into a bounded stack: pushing after an undo discards the
 * redo tail, and the oldest entry is evicted past `capacity`. Pushes between
 * `beginTransaction` and `endTransaction` collapse into one entry, so a
 * multi-step operation undoes as a unit.
 *
 * Snapshots are kept and returned by reference, never copied: a caller that
 * mutates one after pushing it rewrites that undo step. Keep history entries
 * immutable even when they were captured independently of the live store.
 */
export class HistoryController<TSnapshot> {
  private stack: TSnapshot[] = [];
  private cursor = -1;
  private commitRevision = 0;
  private readonly capacity: number;
  private readonly equals: HistoryControllerOptions<TSnapshot>['equals'];
  private txnDepth = 0;
  private applying: TSnapshot[] | null = null;

  private get restoring(): boolean {
    return this.applying === this.stack;
  }

  constructor(opts: HistoryControllerOptions<TSnapshot> = {}) {
    const capacity = opts.capacity ?? DEFAULT_CAPACITY;
    if (Number.isNaN(capacity)) {
      throw new WindeaseError('invalid-history-capacity', 'HistoryController: capacity is NaN');
    }
    this.capacity = Math.max(1, Math.floor(capacity));
    this.equals = opts.equals;
  }

  push(snapshot: TSnapshot): void {
    if (this.restoring) return;
    if (this.txnDepth > 0) {
      trace('history', `push deferred (txnDepth=${this.txnDepth})`);
      return;
    }
    this.commit(snapshot);
  }

  undo<TResult>(
    restore?: SynchronousCallback<TResult, [snapshot: TSnapshot]>,
  ): TSnapshot | undefined {
    if (!this.canUndo()) {
      trace('history', 'undo: nothing to undo');
      return undefined;
    }
    const snapshot = this.visit(this.cursor - 1, restore);
    trace('history', `undo → cursor ${this.cursor}/${this.stack.length - 1}`);
    return snapshot;
  }

  redo<TResult>(
    restore?: SynchronousCallback<TResult, [snapshot: TSnapshot]>,
  ): TSnapshot | undefined {
    if (!this.canRedo()) {
      trace('history', 'redo: nothing to redo');
      return undefined;
    }
    const snapshot = this.visit(this.cursor + 1, restore);
    trace('history', `redo → cursor ${this.cursor}/${this.stack.length - 1}`);
    return snapshot;
  }

  private visit<TResult>(
    index: number,
    restore?: SynchronousCallback<TResult, [snapshot: TSnapshot]>,
  ): TSnapshot {
    const previous = this.cursor;
    const stack = this.stack;
    const snapshot = stack[index] as TSnapshot;
    this.cursor = index;
    if (!restore) return snapshot;
    const priorRestore = this.applying;
    this.applying = stack;
    try {
      runSynchronous('HistoryController restore', () => restore(snapshot));
    } catch (error) {
      if (this.stack === stack && !changeStands(error)) this.cursor = previous;
      throw error;
    } finally {
      this.applying = priorRestore;
    }
    return snapshot;
  }

  canUndo(): boolean {
    return !this.restoring && this.txnDepth === 0 && this.cursor > 0;
  }

  canRedo(): boolean {
    return !this.restoring && this.txnDepth === 0 && this.cursor < this.stack.length - 1;
  }

  beginTransaction(): void {
    if (this.restoring) return;
    this.txnDepth += 1;
    trace('history', `beginTransaction (depth now ${this.txnDepth})`);
  }

  endTransaction(snapshot: TSnapshot): void {
    if (this.restoring) return;
    if (this.txnDepth === 0) {
      trace('history', 'endTransaction: no active transaction');
      return;
    }
    this.txnDepth -= 1;
    trace('history', `endTransaction (depth now ${this.txnDepth})`);
    if (this.txnDepth === 0) {
      this.commit(snapshot, true);
    }
  }

  current(): TSnapshot | undefined {
    return this.cursor >= 0 ? this.stack[this.cursor] : undefined;
  }

  clear(): void {
    this.stack = [];
    this.cursor = -1;
    this.txnDepth = 0;
  }

  private commit(snapshot: TSnapshot, transaction = false): void {
    const { stack, cursor, commitRevision } = this;
    const current = stack[cursor] as TSnapshot;
    const equal =
      cursor >= 0 &&
      (this.equals
        ? this.equals(current, snapshot)
        : transaction && sameTransactionSnapshot(current, snapshot));
    if (
      this.stack !== stack ||
      this.cursor !== cursor ||
      this.commitRevision !== commitRevision ||
      this.txnDepth !== 0
    ) {
      return;
    }
    if (equal) {
      trace('history', 'commit skipped (unchanged snapshot)');
      return;
    }
    const truncated = this.cursor < this.stack.length - 1;
    if (truncated) {
      this.stack.length = this.cursor + 1;
    }
    this.stack.push(snapshot);
    this.commitRevision += 1;
    this.cursor = this.stack.length - 1;
    let evicted = 0;
    while (this.stack.length > this.capacity) {
      this.stack.shift();
      this.cursor -= 1;
      evicted += 1;
    }
    trace(
      'history',
      `commit → cursor ${this.cursor}/${this.stack.length - 1}${truncated ? ' (truncated redo tail)' : ''}${evicted > 0 ? ` (evicted ${evicted})` : ''}`,
    );
  }
}
