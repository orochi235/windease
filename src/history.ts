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

/** The bytes a buffer or a view over one holds, or undefined for anything else. */
function bytesOf(value: object): Uint8Array | undefined {
  if (value instanceof ArrayBuffer) return new Uint8Array(value);
  if (ArrayBuffer.isView(value))
    return new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
  return undefined;
}

function sameBytes(first: Uint8Array, second: Uint8Array): boolean {
  return first.length === second.length && first.every((byte, i) => byte === second[i]);
}

/** Compares every kind of data `structuredClone` copies, since `serialize` clones each time. */
function sameTransactionSnapshot(
  first: unknown,
  second: unknown,
  seen = new WeakMap<object, WeakSet<object>>(),
): boolean {
  if (Object.is(first, second)) return true;
  if (typeof first !== 'object' || !first || typeof second !== 'object' || !second) return false;
  const prototype = Object.getPrototypeOf(first);
  if (prototype !== Object.getPrototypeOf(second)) return false;
  const leaf = sameLeaf(first, second);
  if (leaf !== undefined) return leaf;
  const bytes = bytesOf(first);
  if (bytes) {
    const other = bytesOf(second);
    return !!other && sameBytes(bytes, other);
  }
  const collection = first instanceof Map || first instanceof Set;
  if (Array.isArray(first)) {
    if (!Array.isArray(second) || first.length !== second.length) return false;
  } else if (collection) {
    if (!(second instanceof Map || second instanceof Set) || first.size !== second.size)
      return false;
  } else if (prototype !== Object.prototype && prototype !== null) {
    return false;
  }
  let compared = seen.get(first);
  if (compared?.has(second)) return true;
  if (!compared) {
    compared = new WeakSet();
    seen.set(first, compared);
  }
  compared.add(second);
  if (collection) return sameTransactionSnapshot([...first], [...(second as typeof first)], seen);
  const keys = Reflect.ownKeys(first);
  if (keys.length !== Reflect.ownKeys(second).length) return false;
  return keys.every((key) => {
    const a = Object.getOwnPropertyDescriptor(first, key);
    const b = Object.getOwnPropertyDescriptor(second, key);
    return (
      !!a && !!b && 'value' in a && 'value' in b && sameTransactionSnapshot(a.value, b.value, seen)
    );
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
