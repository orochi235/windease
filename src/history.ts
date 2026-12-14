import { runSynchronous, WindeaseError } from './errors.js';
import { trace } from './trace.js';

/** Options for {@link HistoryController}. */
export interface HistoryControllerOptions<TSnapshot = unknown> {
  /** Entries kept before the oldest is evicted, at least 1; `Infinity` keeps everything. Default 100. */
  capacity?: number;
  /** Optional comparison against the current snapshot, before changing redo history. */
  equals?: (current: TSnapshot, next: TSnapshot) => boolean;
}

const DEFAULT_CAPACITY = 100;

/**
 * Undo/redo over whole snapshots, generic in what a snapshot is — pair it with
 * `serialize`/`deserialize` to get history over a `Store`. Pass a synchronous
 * restore function to `undo` and `redo` to suppress pushes from that restore.
 *
 * Keeps a cursor into a bounded stack: pushing after an undo discards the
 * redo tail, and the oldest entry is evicted past `capacity`. Pushes between
 * `beginTransaction` and `endTransaction` collapse into one entry, so a
 * multi-step operation undoes as a unit.
 *
 * Snapshots are kept and returned by reference, never copied: a caller that
 * mutates one after pushing it rewrites that undo step. Treat serialized
 * snapshots as immutable. Container config and state and values nested in
 * metadata and hints can be shared with the store and other snapshots.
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

  undo(restore?: (snapshot: TSnapshot) => void): TSnapshot | undefined {
    if (!this.canUndo()) {
      trace('history', 'undo: nothing to undo');
      return undefined;
    }
    const snapshot = this.visit(this.cursor - 1, restore);
    trace('history', `undo → cursor ${this.cursor}/${this.stack.length - 1}`);
    return snapshot;
  }

  redo(restore?: (snapshot: TSnapshot) => void): TSnapshot | undefined {
    if (!this.canRedo()) {
      trace('history', 'redo: nothing to redo');
      return undefined;
    }
    const snapshot = this.visit(this.cursor + 1, restore);
    trace('history', `redo → cursor ${this.cursor}/${this.stack.length - 1}`);
    return snapshot;
  }

  private visit(index: number, restore?: (snapshot: TSnapshot) => void): TSnapshot {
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
      if (this.stack === stack) this.cursor = previous;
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
      this.commit(snapshot);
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

  private commit(snapshot: TSnapshot): void {
    const { stack, cursor, commitRevision } = this;
    const equal = cursor >= 0 && this.equals?.(stack[cursor] as TSnapshot, snapshot);
    if (this.stack !== stack || this.cursor !== cursor || this.commitRevision !== commitRevision)
      return;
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
