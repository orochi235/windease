import { changeStands, runSynchronous, WindeaseError } from './errors.js';
import { HostURL } from './optional-url.js';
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
    for (const value of this.firstIdentities) {
      const partners = this.forward.get(value);
      if ((partners?.size ?? 0) > 1) return false;
      if (this.reverse.has(value) && !partners?.has(value)) return false;
    }
    for (const value of this.secondIdentities) {
      const partners = this.reverse.get(value);
      if ((partners?.size ?? 0) > 1) return false;
      if (this.forward.has(value) && !partners?.has(value)) return false;
    }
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
  const a = snapshotSlots(first, prototype);
  const b = snapshotSlots(second, prototype);
  if (a?.kind !== b?.kind) return false;
  if (!a || !b) return first === second;
  if (!sameSnapshotSlots(first, second, a, b, pairs)) return false;
  return sameSnapshotProperties(first, second, pairs, a.ignored);
}

// Read built-in state through its own accessor, without calling an attached property.
function slot(prototype: object, key: PropertyKey): ((this: object) => unknown) | undefined {
  return Object.getOwnPropertyDescriptor(prototype, key)?.get;
}

const urlPrototype = HostURL?.prototype;
const urlHref = urlPrototype && slot(urlPrototype, 'href');
const regexpSource = slot(RegExp.prototype, 'source')!;
const regexpFlags = [
  'hasIndices',
  'global',
  'ignoreCase',
  'multiline',
  'dotAll',
  'unicode',
  'unicodeSets',
  'sticky',
].map((flag) => slot(RegExp.prototype, flag));
const mapSize = slot(Map.prototype, 'size')!;
const setSize = slot(Set.prototype, 'size')!;
const typedArray = Object.getPrototypeOf(Uint8Array.prototype);
const typedViewSlots = ['byteOffset', 'byteLength', 'buffer'].map((key) => slot(typedArray, key)!);
const dataViewSlots = ['byteOffset', 'byteLength', 'buffer'].map(
  (key) => slot(DataView.prototype, key)!,
);
const arrayBufferSlots = ['byteLength', 'resizable', 'maxByteLength'].map((key) =>
  slot(ArrayBuffer.prototype, key),
);
const sharedBufferSlots =
  typeof SharedArrayBuffer === 'undefined'
    ? []
    : ['byteLength', 'growable', 'maxByteLength'].map((key) =>
        slot(SharedArrayBuffer.prototype, key),
      );

interface SnapshotSlots {
  kind: string;
  values?: unknown[];
  ignored?: (key: PropertyKey) => boolean;
}

const bufferDetached = slot(ArrayBuffer.prototype, 'detached');
const dataViewBuffer = dataViewSlots[2]!;
const isNativeError = (Error as ErrorConstructor & { isError?: (value: unknown) => boolean })
  .isError;

function nativePrototypeName(prototype: object): string | undefined {
  const factory = Object.getOwnPropertyDescriptor(prototype, 'constructor')?.value;
  if (
    typeof factory !== 'function' ||
    Object.getOwnPropertyDescriptor(factory, 'prototype')?.value !== prototype
  )
    return;
  return /^function\s+(\w+)\s*\(\s*\)\s*\{\s*\[native code\]\s*\}$/.exec(
    Function.prototype.toString.call(factory),
  )?.[1];
}

function snapshotSlots(value: object, prototype: object | null): SnapshotSlots | undefined {
  if (Array.isArray(value) || prototype === null || prototype === Object.prototype)
    return { kind: 'record' };
  if (ArrayBuffer.isView(value)) {
    // The DataView buffer stays readable even when its byte window does not.
    let buffer: unknown;
    try {
      buffer = dataViewBuffer.call(value);
    } catch {
      return {
        kind: 'typed array',
        values: typedViewSlots.map((read) => read.call(value)),
        ignored: isTypedArrayIndex,
      };
    }
    try {
      return {
        kind: 'data view',
        values: [buffer, dataViewSlots[0]!.call(value), dataViewSlots[1]!.call(value)],
      };
    } catch {
      return { kind: 'data view', values: [buffer] };
    }
  }
  if (isNativeError?.(value)) return { kind: 'error', ignored: isErrorValueKey };
  for (let parent: object | null = prototype; parent; parent = Object.getPrototypeOf(parent)) {
    const name = parent === urlPrototype ? 'URL' : nativePrototypeName(parent);
    try {
      switch (name) {
        case 'Object':
          return parent === prototype && Object.getPrototypeOf(parent) === null
            ? { kind: 'record' }
            : undefined;
        case 'Date':
          return { kind: 'date', values: [Date.prototype.getTime.call(value)] };
        case 'URL':
          return { kind: 'url', values: [urlHref!.call(value)] };
        case 'RegExp':
          return {
            kind: 'regexp',
            values: [
              regexpSource.call(value),
              ...regexpFlags.map((read) => read?.call(value)),
              Object.getOwnPropertyDescriptor(value, 'lastIndex')?.value,
            ],
            ignored: isRegExpValueKey,
          };
        case 'Map':
          return { kind: 'map', values: [mapSize.call(value)] };
        case 'Set':
          return { kind: 'set', values: [setSize.call(value)] };
        case 'ArrayBuffer':
          return bufferState(value as ArrayBuffer, arrayBufferSlots, true);
        case 'SharedArrayBuffer':
          if (sharedBufferSlots.length)
            return bufferState(value as SharedArrayBuffer, sharedBufferSlots, false);
          return;
        case 'Error':
          if (!isNativeError && Object.prototype.toString.call(value) === '[object Error]')
            return { kind: 'error', ignored: isErrorValueKey };
          return;
      }
    } catch {
      // An object can inherit the prototype without owning the built-in slots.
      return;
    }
  }
}

function bufferState(
  buffer: ArrayBufferLike,
  slots: readonly ReturnType<typeof slot>[],
  detachable: boolean,
): SnapshotSlots {
  const values = slots.map((read) => read?.call(buffer));
  if (detachable && !bufferDetached) {
    try {
      new Uint8Array(buffer, 0, 0);
    } catch {
      return { kind: 'detached buffer', values };
    }
  }
  return {
    kind: detachable && bufferDetached?.call(buffer) ? 'detached buffer' : 'buffer',
    values,
  };
}

function sameSnapshotSlots(
  first: object,
  second: object,
  a: SnapshotSlots,
  b: SnapshotSlots,
  pairs: SnapshotPairs,
): boolean {
  if (a.values?.length !== b.values?.length) return false;
  if (
    a.values &&
    !a.values.every((value, index) => sameSnapshotData(value, b.values![index], pairs))
  )
    return false;
  switch (a.kind) {
    case 'map': {
      pairs.identify(Map.prototype.keys.call(first), Map.prototype.keys.call(second));
      return sameSnapshotData(
        [...Map.prototype.entries.call(first)],
        [...Map.prototype.entries.call(second)],
        pairs,
      );
    }
    case 'set': {
      const left = [...Set.prototype.values.call(first)];
      const right = [...Set.prototype.values.call(second)];
      pairs.identify(left, right);
      return sameSnapshotData(left, right, pairs);
    }
    case 'detached buffer':
      pairs.identify([first], [second]);
      return true;
    case 'buffer': {
      pairs.identify([first], [second]);
      if (first === second) return true;
      const bytes = new Uint8Array(second as ArrayBufferLike);
      return new Uint8Array(first as ArrayBufferLike).every((byte, index) => byte === bytes[index]);
    }
    case 'error':
      return errorValueKeys.every((key) => sameErrorValue(first as Error, second as Error, key));
    default:
      return true;
  }
}

const errorValueKeys = ['name', 'message', 'stack'] as const;
const nativeErrorStack = slot(new Error(), 'stack');
const isErrorValueKey = (key: PropertyKey) =>
  key === 'name' || key === 'message' || key === 'stack';

function errorDescriptor(error: Error, key: PropertyKey): PropertyDescriptor | undefined {
  for (let object: object | null = error; object; object = Object.getPrototypeOf(object)) {
    const descriptor = Object.getOwnPropertyDescriptor(object, key);
    if (descriptor) return descriptor;
  }
  return undefined;
}

function sameErrorValue(first: Error, second: Error, key: PropertyKey): boolean {
  const enumerable = Object.prototype.propertyIsEnumerable;
  if (enumerable.call(first, key) !== enumerable.call(second, key)) return false;
  const a = errorDescriptor(first, key);
  const b = errorDescriptor(second, key);
  const aNative = key === 'stack' && nativeErrorStack && a?.get === nativeErrorStack;
  const bNative = key === 'stack' && nativeErrorStack && b?.get === nativeErrorStack;
  if (a && !('value' in a) && !aNative)
    return !!b && !('value' in b) && a.get === b.get && a.set === b.set;
  if (b && !('value' in b) && !bNative) return false;
  // Some engines expose the stored stack through a built-in own accessor.
  const firstValue = aNative ? nativeErrorStack!.call(first) : a?.value;
  const secondValue = bNative ? nativeErrorStack!.call(second) : b?.value;
  return Object.is(firstValue, secondValue);
}

const isRegExpValueKey = (key: PropertyKey) => key === 'lastIndex';
// In a typed array's own keys, canonical numeric strings can only be its elements.
const isTypedArrayIndex = (key: PropertyKey) =>
  typeof key === 'string' && String(Number(key)) === key;

function sameSnapshotProperties(
  first: object,
  second: object,
  pairs: SnapshotPairs,
  ignored?: (key: PropertyKey) => boolean,
): boolean {
  const firstKeys = Reflect.ownKeys(first);
  const secondKeys = Reflect.ownKeys(second);
  const aKeys = ignored ? firstKeys.filter((key) => !ignored(key)) : firstKeys;
  const bKeys = ignored ? secondKeys.filter((key) => !ignored(key)) : secondKeys;
  if (aKeys.length !== bKeys.length) return false;
  return aKeys.every((key, index) => {
    if (key !== bKeys[index]) return false;
    const a = Object.getOwnPropertyDescriptor(first, key);
    const b = Object.getOwnPropertyDescriptor(second, key);
    if (!a || !b || a.enumerable !== b.enumerable) return false;
    if ('value' in a) return 'value' in b && sameSnapshotData(a.value, b.value, pairs);
    return !('value' in b) && a.get === b.get && a.set === b.set;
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
