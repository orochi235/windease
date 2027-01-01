import { changeStands, runSynchronous, WindeaseError } from './errors.js';
import { HostURL } from './optional-url.js';
import type { SynchronousCallback } from './store/core.js';
import { journalRestore } from './store/transaction.js';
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
  if (a?.kind !== b?.kind || a?.viewIdentity !== b?.viewIdentity) return false;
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
  viewIdentity?: object;
}

const bufferDetached = slot(ArrayBuffer.prototype, 'detached');
const dataViewBuffer = dataViewSlots[2]!;
const typedArrayName = slot(typedArray, Symbol.toStringTag)!;
const typedArrayValues = Uint8Array.prototype.values;
const resizeBuffer = Object.getOwnPropertyDescriptor(ArrayBuffer.prototype, 'resize')?.value as
  | ((this: ArrayBuffer, byteLength: number) => void)
  | undefined;

function elementBytes(view: ArrayBufferView, dataView: boolean): number {
  if (dataView) return 1;
  const name = typedArrayName.call(view) as string;
  if (name.includes('64')) return 8;
  if (name.includes('32')) return 4;
  return name.includes('16') ? 2 : 1;
}

/** Try the window accessors while the buffer has the given byte length. */
function viewWindow(view: ArrayBufferView, dataView: boolean): [number, number] | undefined {
  const reads = dataView ? dataViewSlots : typedViewSlots;
  try {
    if (!dataView) typedArrayValues.call(view as Uint8Array);
    return [reads[0]!.call(view) as number, reads[1]!.call(view) as number];
  } catch {
    return undefined;
  }
}

function resizeViewState(
  view: ArrayBufferView,
  buffer: ArrayBufferLike,
  dataView: boolean,
): unknown[] | undefined {
  let resizable: boolean;
  try {
    resizable = arrayBufferSlots[1]?.call(buffer) === true;
  } catch {
    if (sharedBufferSlots[1]?.call(buffer) !== true) return undefined;
    const current = sharedBufferSlots[0]!.call(buffer) as number;
    const max = sharedBufferSlots[2]!.call(buffer) as number;
    const [offset, size] = viewWindow(view, dataView)!;
    const end = offset + size;
    const step = elementBytes(view, dataView);
    return end + step > current && end + step <= max ? [view] : undefined;
  }
  if (!resizable || bufferDetached?.call(buffer)) return undefined;
  if (!resizeBuffer) return [view];

  const original = arrayBufferSlots[0]!.call(buffer) as number;
  const max = arrayBufferSlots[2]!.call(buffer) as number;
  const current = viewWindow(view, dataView);
  const step = elementBytes(view, dataView);
  if (current) {
    const [offset, size] = current;
    if (size === 0 && offset + step > max) return undefined;
    if (offset + size + step <= original) return [false];
    if (typeof structuredClone !== 'function') return [view];
    try {
      const cloned = structuredClone(view);
      const cloneBuffer = (dataView ? dataViewBuffer : typedViewSlots[2]!).call(
        cloned,
      ) as ArrayBuffer;
      // Shrinking below a nonempty window's end makes only a fixed view go out of bounds.
      const probe = size > 0 ? offset + size - 1 : offset + step;
      resizeBuffer.call(cloneBuffer, probe);
      const changed = viewWindow(cloned, dataView);
      return [size > 0 ? changed !== undefined : changed?.[1] === step];
    } catch {
      return [view];
    }
  }

  // An out-of-bounds view cannot be cloned. Grow until its window becomes readable.
  // Only bytes added by the probe may be discarded while restoring its buffer.
  const mutable = buffer as ArrayBuffer;
  let length = original;
  try {
    while (length < max) {
      length = Math.min(max, Math.max(length + 1, length * 2));
      resizeBuffer.call(mutable, length);
      const window = viewWindow(view, dataView);
      if (!window) continue;
      const [offset, size] = window;
      if (size > 0 && offset + size + step > length) {
        resizeBuffer.call(mutable, offset + size - 1);
        return [offset, undefined, viewWindow(view, dataView) ? true : size];
      }
      if (offset + size + step <= length) return [offset, undefined, size];
      if (offset + step > max) return [offset, undefined, 0];
      resizeBuffer.call(mutable, offset + step);
      return [offset, undefined, viewWindow(view, dataView)?.[1] ? true : 0];
    }
    return undefined;
  } catch {
    return [view];
  } finally {
    if (length !== original) resizeBuffer.call(mutable, original);
  }
}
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
  if (prototype === null || prototype === Object.prototype) return { kind: 'record' };
  const name = prototype === urlPrototype ? 'URL' : nativePrototypeName(prototype);
  if (!name) return;
  if (isNativeError?.(value)) return { kind: 'error', ignored: isErrorValueKey };
  if (name === 'Array' && Array.isArray(value)) return { kind: 'record' };
  if (
    ArrayBuffer.isView(value) &&
    (name === 'DataView' || /^(?:Int|Uint|Float|BigInt|BigUint)\d+(?:Clamped)?Array$/.test(name))
  ) {
    // The DataView buffer stays readable even when its byte window does not.
    let buffer: unknown;
    try {
      buffer = dataViewBuffer.call(value);
    } catch {
      const typedBuffer = typedViewSlots[2]!.call(value) as ArrayBufferLike;
      const mode = resizeViewState(value, typedBuffer, false);
      return {
        ...(mode?.[0] === value ? { viewIdentity: value } : {}),
        kind: 'typed array',
        values: [...typedViewSlots.map((read) => read.call(value)), ...(mode ?? [])],
        ignored: isTypedArrayIndex,
      };
    }
    const mode = resizeViewState(value, buffer as ArrayBufferLike, true);
    const identity = mode?.[0] === value ? { viewIdentity: value } : {};
    try {
      return {
        ...identity,
        kind: 'data view',
        values: [
          buffer,
          dataViewSlots[0]!.call(value),
          dataViewSlots[1]!.call(value),
          ...(mode ?? []),
        ],
      };
    } catch {
      return { ...identity, kind: 'data view', values: [buffer, ...(mode ?? [])] };
    }
  }
  try {
    switch (name) {
      case 'Object':
        return Object.getPrototypeOf(prototype) === null ? { kind: 'record' } : undefined;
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
      case 'EvalError':
      case 'RangeError':
      case 'ReferenceError':
      case 'SyntaxError':
      case 'TypeError':
      case 'URIError':
      case 'AggregateError':
      case 'SuppressedError':
      case 'CompileError':
      case 'LinkError':
      case 'RuntimeError':
        if (!isNativeError && Object.prototype.toString.call(value) === '[object Error]')
          return { kind: 'error', ignored: isErrorValueKey };
        return;
    }
  } catch {
    // An object can inherit the prototype without owning the built-in slots.
    return;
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

/** A native Error constructor provides the trusted getter for its own realm.
 *  V8 may give that getter anonymous native source, also used by bound functions. */
function stackGetter(error: Error, candidate: unknown): typeof nativeErrorStack {
  if (typeof candidate !== 'function') return;
  if (candidate === nativeErrorStack) return nativeErrorStack;
  if (
    !/^function\s*(?:get\s+stack)?\s*\(\s*\)\s*\{\s*\[native code\]\s*\}$/.test(
      Function.prototype.toString.call(candidate),
    )
  )
    return;
  const prototype = Object.getPrototypeOf(error);
  const name = prototype && nativePrototypeName(prototype);
  if (!name) return;
  const factory = Object.getOwnPropertyDescriptor(prototype, 'constructor')!.value;
  const sample = Reflect.construct(factory, name === 'AggregateError' ? [[]] : []);
  const trusted = slot(sample, 'stack');
  if (candidate === trusted) return trusted;
}

function sameErrorValue(first: Error, second: Error, key: PropertyKey): boolean {
  const enumerable = Object.prototype.propertyIsEnumerable;
  if (enumerable.call(first, key) !== enumerable.call(second, key)) return false;
  const a = errorDescriptor(first, key);
  const b = errorDescriptor(second, key);
  const aNative = key === 'stack' ? stackGetter(first, a?.get) : undefined;
  const bNative = key === 'stack' && a?.get !== b?.get ? stackGetter(second, b?.get) : aNative;
  if (a && !('value' in a) && !aNative)
    return !!b && !('value' in b) && a.get === b.get && a.set === b.set;
  if (b && !('value' in b) && !bNative) return false;
  // Some engines expose the stored stack through a built-in own accessor.
  const firstValue = aNative ? aNative.call(first) : a?.value;
  const secondValue = bNative ? bNative.call(second) : b?.value;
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
 * calling them. With a restore callback, rollback of a store it writes also
 * takes back the cursor move. A visit without a restore moves the cursor
 * independently of store transactions. Pushes made while the restore runs
 * are suppressed. Use `equals`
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
    const { stack, commitRevision } = this;
    const snapshot = stack[index] as TSnapshot;
    this.cursor = index;
    if (!restore) return snapshot;
    const priorRestore = this.applying;
    this.applying = stack;
    const rollBackCursor = () => {
      if (this.stack === stack && this.commitRevision === commitRevision && this.cursor === index)
        this.cursor = previous;
    };
    try {
      journalRestore(() => {
        runSynchronous('HistoryController restore', () => restore(snapshot));
      }, rollBackCursor);
    } catch (error) {
      if (!changeStands(error)) rollBackCursor();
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
