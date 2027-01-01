import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
import { createNode } from './constructors.js';
import { HistoryController } from './history.js';
import { deserialize, type SerializedStore, Store, serialize } from './index.js';
import { asNodeId } from './node.js';

describe('HistoryController', () => {
  it.each(['typed array', 'data view'])('preserves changes to a resizable %s window', (kind) => {
    for (const maxByteLength of [8, 16]) {
      const buffer = Reflect.construct(ArrayBuffer, [8, { maxByteLength }]);
      const fixed =
        kind === 'data view' ? new DataView(buffer, 0, 8) : new Uint16Array(buffer, 0, 4);
      const tracking = kind === 'data view' ? new DataView(buffer) : new Uint16Array(buffer);
      for (const [before, after] of [
        [fixed, tracking],
        [tracking, fixed],
      ]) {
        const history = new HistoryController();
        history.push(before);
        history.beginTransaction();
        history.endTransaction(after);
        expect(history.undo()).toBe(before);
        expect(history.redo()).toBe(after);
      }
      const history = new HistoryController();
      history.push(tracking);
      history.push('redo');
      history.undo();
      history.beginTransaction();
      history.endTransaction(structuredClone(tracking));
      expect(history.redo()).toBe('redo');
    }
  });

  it('undoes a change to the enumeration order of a record', () => {
    const history = new HistoryController();
    const before = { columns: { title: true, date: true } };
    const after = { columns: { date: true, title: true } };
    history.push(before);
    history.beginTransaction();
    history.endTransaction(after);
    expect(history.undo()).toBe(before);
    expect(history.redo()).toBe(after);
  });

  it.each([true, false])('keeps redo after a no-op with aliased size data (%s)', (sharedFirst) => {
    const size = { width: 10 };
    const shared = { min: size, max: size };
    const separate = { min: { ...size }, max: { ...size } };
    const next = { min: { width: 20 }, max: { width: 20 } };
    const history = new HistoryController<typeof shared>();
    history.push(sharedFirst ? shared : separate);
    history.push(next);
    history.undo();
    history.beginTransaction();
    history.endTransaction(sharedFirst ? separate : shared);
    expect(history.redo()).toBe(next);
  });

  it('records the next document baseline when a restore replaces history', () => {
    const history = new HistoryController<number>();
    history.push(1);
    history.push(2);
    history.undo(() => {
      history.clear();
      history.push(10);
    });
    history.push(11);
    expect(history.undo()).toBe(10);
  });

  it('discards an in-flight snapshot when its equality callback clears history', () => {
    const history = new HistoryController<number>({
      equals: () => {
        history.clear();
        return false;
      },
    });
    history.push(1);
    history.push(2);
    expect(history.current()).toBeUndefined();
  });

  it('defers an in-flight push if equality starts a transaction', () => {
    const history = new HistoryController<number>({
      equals: (_, next) => {
        if (next === 2) history.beginTransaction();
        return false;
      },
    });
    history.push(1);
    history.push(2);

    expect(history.current()).toBe(1);
    history.endTransaction(3);
    expect(history.current()).toBe(3);
    expect(history.undo()).toBe(1);
  });

  it('preserves a reentrant commit at the same cursor when capacity is one', () => {
    const history = new HistoryController<number>({
      capacity: 1,
      equals: (_, next) => {
        if (next === 2) history.push(3);
        return false;
      },
    });
    history.push(1);
    history.beginTransaction();

    history.endTransaction(2);

    expect(history.current()).toBe(3);
    expect(history.canUndo()).toBe(false);
  });

  it('keeps the current entry when a restore returns a promise', () => {
    const history = new HistoryController<number>();
    history.push(1);
    history.push(2);
    // @ts-expect-error Restore must finish synchronously, including callers with an async function.
    expect(() => history.undo(async () => {})).toThrow(/synchronous callback/);
    expect(history.current()).toBe(2);
    expect(history.undo(() => {})).toBe(1);
    // @ts-expect-error A synchronous function returning a promise is also unsupported.
    expect(() => history.redo(() => Promise.resolve())).toThrow(/synchronous callback/);
    expect(history.current()).toBe(1);
    expect(history.redo()).toBe(2);
  });

  it('blocks undo and redo until the outer history transaction ends', () => {
    const history = new HistoryController<number>({ equals: Object.is });
    for (const snapshot of [1, 2, 3]) history.push(snapshot);
    history.undo();
    history.beginTransaction();
    history.beginTransaction();
    expect(history.undo()).toBeUndefined();
    expect(history.canUndo()).toBe(false);
    history.endTransaction(2);
    expect(history.redo()).toBeUndefined();
    expect(history.canRedo()).toBe(false);
    history.endTransaction(2);
    expect(history.redo()).toBe(3);
  });
  it('preserves a clear performed by a failed restore', () => {
    const h = new HistoryController<number>();
    for (const entry of [1, 2, 3]) h.push(entry);
    expect(() =>
      h.undo(() => {
        expect(h.canUndo()).toBe(false);
        expect(h.canRedo()).toBe(false);
        h.clear();
        throw new Error('switched documents');
      }),
    ).toThrow('switched documents');
    expect(h.current()).toBeUndefined();
    expect(h.canUndo()).toBe(false);
    expect(h.canRedo()).toBe(false);
  });

  it('push then undo returns the prior snapshot; canRedo becomes true', () => {
    const h = new HistoryController<number>();
    h.push(1);
    h.push(2);
    h.push(3);
    expect(h.canUndo()).toBe(true);
    expect(h.canRedo()).toBe(false);
    expect(h.undo()).toBe(2);
    expect(h.canRedo()).toBe(true);
    expect(h.undo()).toBe(1);
    expect(h.canUndo()).toBe(false);
    expect(h.undo()).toBeUndefined();
  });

  it('redo replays forward until exhausted', () => {
    const h = new HistoryController<number>();
    h.push(1);
    h.push(2);
    h.push(3);
    h.undo();
    h.undo();
    expect(h.redo()).toBe(2);
    expect(h.redo()).toBe(3);
    expect(h.redo()).toBeUndefined();
  });

  it('push after undo truncates the redo tail', () => {
    const h = new HistoryController<number>();
    h.push(1);
    h.push(2);
    h.push(3);
    h.undo();
    h.push(99);
    expect(h.canRedo()).toBe(false);
    expect(h.current()).toBe(99);
    expect(h.undo()).toBe(2);
  });

  it.each<[string, () => unknown, () => unknown]>([
    ['Date', () => new Date(5), () => new Date(6)],
    ['RegExp', () => /a/g, () => /a/i],
    ['Map', () => new Map([['k', { at: new Date(5) }]]), () => new Map([['k', { at: null }]])],
    ['Set', () => new Set([{ a: 1 }]), () => new Set([{ a: 2 }])],
    ['typed array', () => new Uint16Array([1, 2]), () => new Uint16Array([1, 3])],
    ['ArrayBuffer', () => new Uint8Array([1]).buffer, () => new Uint8Array([2]).buffer],
  ])('compares a %s in serialized metadata by content', (_name, value, changed) => {
    const store = new Store();
    const id = asNodeId('pane');
    store.registerNode(createNode({ id, meta: { value: value(), step: 0 } }));
    const history = new HistoryController<SerializedStore>();
    history.push(serialize(store));
    store.setMeta(id, { value: value(), step: 1 });
    history.push(serialize(store));
    history.undo((snapshot) => {
      deserialize(store, snapshot);
    });

    history.beginTransaction();
    history.endTransaction(serialize(store));
    expect(history.canRedo()).toBe(true);

    history.beginTransaction();
    store.setMeta(id, { value: changed() });
    history.endTransaction(serialize(store));
    expect(history.canRedo()).toBe(false);
  });

  it('preserves redo after a no-op transaction that serializes an unchanged store', () => {
    const store = new Store();
    const pane = asNodeId('pane');
    store.registerNode(createNode({ id: pane, meta: { title: 'before' } }));
    const history = new HistoryController<SerializedStore>();
    history.push(serialize(store));
    store.events.on('transaction.begin', () => history.beginTransaction());
    store.events.on('transaction.end', () => history.endTransaction(serialize(store)));
    store.transact(() => store.setMeta(pane, { title: 'after' }));
    history.undo((snapshot) => deserialize(store, snapshot));

    store.transact(() => {});
    expect(history.canRedo()).toBe(true);
    expect(history.redo()?.nodes[0]?.meta?.title).toBe('after');
  });

  it('compares attached properties, descriptors and retained lookup identities', () => {
    const left = {};
    const right = {};
    const firstBuffer = new ArrayBuffer(8);
    const secondBuffer = new ArrayBuffer(8);
    const firstError = new Error('pane');
    const secondError = structuredClone(firstError);
    secondError.stack = 'updated stack';
    const swapped = (active: object, inactive: object) => ({
      active,
      inactive,
      labels: new Map([[active, 'red']]),
    });
    const demoted = { active: right, inactive: left, labels: new Map([[{}, 'red']]) };
    const selected = (active: object, inactive: object) => ({
      active,
      inactive,
      selected: new Set([active]),
    });
    const enumerableName = structuredClone(firstError);
    Object.defineProperty(enumerableName, 'name', { value: 'Error', enumerable: true });
    const changes = [
      [firstError, enumerableName],
      [swapped(left, right), swapped(right, left)],
      [swapped(left, right), demoted],
      [selected(left, right), selected(right, left)],
      [firstError, secondError],
      [
        Object.assign(new Map(), { selected: 'left' }),
        Object.assign(new Map(), { selected: 'right' }),
      ],
      [Object.defineProperty({}, 'pane', { value: 1 }), { pane: 1 }],
      [
        new Map([
          [left, 'red'],
          [right, 'blue'],
        ]),
        new Map([
          [right, 'red'],
          [left, 'blue'],
        ]),
      ],
      [new Set([left, right]), new Set([right, left])],
      [
        [firstBuffer, secondBuffer],
        [secondBuffer, firstBuffer],
      ],
    ];
    const resizable = Reflect.construct(ArrayBuffer, [8, { maxByteLength: 16 }]);
    if (resizable.resizable)
      changes.push([resizable, Reflect.construct(ArrayBuffer, [8, { maxByteLength: 32 }])]);
    for (const [first, second] of changes) {
      for (const [before, after] of [
        [first, second],
        [second, first],
      ]) {
        const history = new HistoryController<unknown>();
        history.push(before);
        history.beginTransaction();
        history.endTransaction(after);
        expect(history.canUndo()).toBe(true);
        expect(history.undo()).toBe(before);
        expect(history.redo()).toBe(after);
      }
    }
  });

  it.each([
    [
      'cross-realm objects',
      () => {
        const capture = runInNewContext(
          'value => [{ pane: value, date: new Date(value), labels: new Map([[value, "red"]]) }]',
        );
        return [capture(1), capture(1), capture(2)];
      },
    ],
    [
      'out-of-bounds views',
      () => {
        const capture = (length: number) => {
          const buffer = Reflect.construct(ArrayBuffer, [8, { maxByteLength: 16 }]);
          const view = new DataView(buffer, 4, 4);
          buffer.resize(length);
          return view;
        };
        return [capture(4), capture(4), capture(8)];
      },
    ],
    [
      'detached buffers',
      () => {
        const capture = () => {
          const buffer = new ArrayBuffer(0);
          structuredClone(buffer, { transfer: [buffer] });
          return buffer;
        };
        return [capture(), capture(), new ArrayBuffer(0)];
      },
    ],
  ] as const)('compares readable data for %s', (_, snapshots) => {
    const [first, same, changed] = snapshots();
    const history = new HistoryController<unknown>();
    history.push(first);
    history.push('redo');
    history.undo();
    history.beginTransaction();
    history.endTransaction(same);
    expect(history.redo()).toBe('redo');
    history.undo();
    history.beginTransaction();
    history.endTransaction(changed);
    expect(history.undo()).toBe(first);
    expect(history.redo()).toBe(changed);
  });

  it('preserves redo for unchanged accessors and cloned built-ins', () => {
    const get = () => {
      throw new Error('getter must not run');
    };
    const accessor = () => Object.defineProperty({}, 'label', { get, enumerable: true });
    const mapWithAccessor = () => Object.defineProperty(new Map([[1, 'red']]), 'size', { get });
    const dateWithAccessor = () => Object.defineProperty(new Date(7), 'getTime', { get });
    const builtIns = [
      new Error('pane'),
      new Date(7),
      /abc/g,
      new Map([[{}, 'red']]),
      new Set([{}]),
      new Uint8Array([1, 2]),
      new DataView(new ArrayBuffer(4)),
      new ArrayBuffer(8),
    ];
    for (const [before, after] of [
      [accessor(), accessor()],
      [mapWithAccessor(), mapWithAccessor()],
      [dateWithAccessor(), dateWithAccessor()],
      ...builtIns.map((value) => [value, structuredClone(value)]),
    ]) {
      const history = new HistoryController<unknown>();
      history.push(before);
      history.push('redo');
      history.undo();
      history.beginTransaction();
      history.endTransaction(after);
      expect(history.redo()).toBe('redo');
    }
  });

  it('preserves redo when a transaction snapshot equals the current entry', () => {
    const history = new HistoryController<{ value: number }>({
      equals: (a, b) => a.value === b.value,
    });
    history.push({ value: 1 });
    history.push({ value: 2 });
    history.undo();
    history.beginTransaction();
    history.endTransaction({ value: 1 });
    expect(history.canUndo()).toBe(false);
    expect(history.redo()).toEqual({ value: 2 });
  });

  it('preserves redo when a deferred subscriber pushes the restored snapshot', async () => {
    const store = new Store();
    const parent = asNodeId('parent');
    const pane = asNodeId('pane');
    store.registerNode(createNode({ id: parent, container: { strategyId: 'strip', config: {} } }));
    store.registerNode(createNode({ id: pane, parentId: parent, placement: { x: 10 } }));
    store.flushNow();

    const history = new HistoryController<SerializedStore>({
      equals: (current, next) => JSON.stringify(current) === JSON.stringify(next),
    });
    history.push(serialize(store));
    const published: unknown[] = [];
    const stop = store.subscribe(() => {
      published.push(store.getPlacement(pane).x);
      history.push(serialize(store));
    });
    try {
      store.patchPlacement(pane, { x: 30 });
      await Promise.resolve();
      const restore = (snapshot: SerializedStore) => {
        const x = snapshot.nodes.find((node) => node.id === pane)?.membership?.placement.x;
        store.patchPlacement(pane, { x });
      };
      history.undo(restore);
      await Promise.resolve();
      expect(published).toEqual([30, 10]);
      expect(history.canRedo()).toBe(true);
      history.redo(restore);
      await Promise.resolve();
      expect(published).toEqual([30, 10, 30]);
      expect(history.canRedo()).toBe(false);
    } finally {
      stop();
    }
  });

  it('does not record subscriptions or transactions triggered by a store restore', () => {
    const store = new Store();
    const pane = asNodeId('pane');
    store.registerNode(createNode({ id: pane, meta: { title: 'a' } }));
    store.flushNow();
    const history = new HistoryController<SerializedStore>();
    history.push(serialize(store));
    store.subscribe(() => history.push(serialize(store)));
    store.events.on('transaction.begin', () => history.beginTransaction());
    store.events.on('transaction.end', () => history.endTransaction(serialize(store)));
    const restore = (snap: SerializedStore) => deserialize(store, snap);

    for (const title of ['b', 'c']) {
      store.setMeta(pane, { title });
      store.flushNow();
    }
    history.undo(restore);
    expect(store.getNode(pane)?.meta?.title).toBe('b');
    history.undo(restore);
    expect(store.getNode(pane)?.meta?.title).toBe('a');
    expect(history.canUndo()).toBe(false);
    history.redo(restore);
    expect(store.getNode(pane)?.meta?.title).toBe('b');
    history.redo(restore);
    expect(store.getNode(pane)?.meta?.title).toBe('c');
    expect(history.canRedo()).toBe(false);
  });

  it('capacity caps the stack and evicts oldest', () => {
    const h = new HistoryController<number>({ capacity: 3 });
    h.push(1);
    h.push(2);
    h.push(3);
    h.push(4);
    expect(h.undo()).toBe(3);
    expect(h.undo()).toBe(2);
    expect(h.canUndo()).toBe(false);
  });

  it('transactions coalesce multiple events into one push', () => {
    const h = new HistoryController<number>();
    h.push(0);
    h.beginTransaction();
    h.endTransaction(5);
    expect(h.current()).toBe(5);
    expect(h.undo()).toBe(0);
    expect(h.canRedo()).toBe(true);
  });

  it('nested transactions only push at the outermost endTransaction', () => {
    const h = new HistoryController<number>();
    h.push(0);
    h.beginTransaction();
    h.beginTransaction();
    h.endTransaction(1);
    expect(h.current()).toBe(0);
    h.endTransaction(2);
    expect(h.current()).toBe(2);
    expect(h.undo()).toBe(0);
  });

  it('clear empties the stack', () => {
    const h = new HistoryController<number>();
    h.push(1);
    h.push(2);
    h.clear();
    expect(h.canUndo()).toBe(false);
    expect(h.canRedo()).toBe(false);
    expect(h.current()).toBeUndefined();
  });

  it('rejects a NaN capacity, which would disable eviction', () => {
    expect(() => new HistoryController<number>({ capacity: Number.NaN })).toThrow(
      /capacity is NaN/,
    );
  });

  it('keeps everything with an Infinity capacity and evicts past an integer one', () => {
    const unbounded = new HistoryController<number>({ capacity: Infinity });
    const bounded = new HistoryController<number>({ capacity: 3 });
    for (let i = 0; i < 10; i++) {
      unbounded.push(i);
      bounded.push(i);
    }
    let undos = 0;
    while (unbounded.undo() !== undefined) undos++;
    expect(undos).toBe(9);
    undos = 0;
    while (bounded.undo() !== undefined) undos++;
    expect(undos).toBe(2);
  });
});

it.each(['undo', 'redo'] as const)(
  'rolls back the history cursor when a store %s rolls back',
  (visit) => {
    const store = new Store();
    const pane = asNodeId('panel');
    store.registerNode(createNode({ id: pane, meta: { value: 1 } }));
    const first = serialize(store);
    store.setMeta(pane, { value: 2 });
    const second = serialize(store);
    const history = new HistoryController<SerializedStore>();
    history.push(first);
    history.push(second);
    const restore = (snapshot: SerializedStore) => {
      deserialize(store, snapshot);
    };
    if (visit === 'redo') history.undo(restore);
    const previous = history.current();
    expect(() =>
      store.transact(() => {
        history[visit](restore);
        throw new Error('rollback');
      }),
    ).toThrow('rollback');
    expect(serialize(store)).toEqual(previous);
    expect(history.current()).toBe(previous);
  },
);

it('records replacement instances of subclasses with private state', () => {
  class DateWithZone extends Date {
    #zone: string;
    constructor(zone: string) {
      super(0);
      this.#zone = zone;
    }
    get timeZone() {
      return this.#zone;
    }
  }
  class CustomView extends Uint8Array {}
  class CustomArray extends Array {}
  class CustomError extends TypeError {}
  const firstError = new CustomError('pane');
  const secondError = new CustomError('pane');
  firstError.stack = secondError.stack = 'shared stack';
  for (const [before, after] of [
    [new DateWithZone('UTC'), new DateWithZone('Europe/Paris')],
    [new CustomView(4), new CustomView(4)],
    [new CustomArray(4), new CustomArray(4)],
    [firstError, secondError],
  ]) {
    const history = new HistoryController();
    history.push(before);
    history.beginTransaction();
    history.endTransaction(after);
    expect(history.undo()).toBe(before);
    history.beginTransaction();
    history.endTransaction(before);
    expect(history.redo()).toBe(after);
  }
});

for (const type of ['TypeError', 'WebAssembly.RuntimeError']) {
  it(`reads a foreign ${type} stack`, ({ skip }) => {
    const [before, after] = runInNewContext(`[
    new ${type}('pane'),
    new ${type}('pane'),
  ]`) as [Error, Error];
    if (!Object.getOwnPropertyDescriptor(before, 'stack')?.get) skip();
    expect(before.stack).not.toBe(after.stack);
    const history = new HistoryController<Error>();
    history.push(before);
    history.beginTransaction();
    history.endTransaction(after);
    expect(history.undo()).toBe(before);
  });
}

it('unwinds multiple history visits at savepoints and keeps committed visits', () => {
  const store = new Store();
  const pane = asNodeId('panel');
  store.registerNode(createNode({ id: pane, meta: { step: 3 } }));
  const history = new HistoryController<number>();
  for (const step of [1, 2, 3]) history.push(step);
  const restore = (step: number) => {
    store.setMeta(pane, { step });
  };
  expect(() =>
    store.transact(() => {
      history.undo(restore);
      history.undo(restore);
      throw new Error('rollback both');
    }),
  ).toThrow('rollback both');
  expect(history.current()).toBe(3);
  expect(store.getNode(pane)?.meta?.step).toBe(3);
  store.transact(() => {
    expect(() =>
      store.transact(() => {
        history.undo(restore);
        throw new Error('rollback savepoint');
      }),
    ).toThrow('rollback savepoint');
    expect(history.current()).toBe(3);
    history.undo(restore);
  });
  expect(history.current()).toBe(2);
  expect(store.getNode(pane)?.meta?.step).toBe(2);
});

it('undoes the cursor move when one of two restored stores rolls back', () => {
  const [first, second] = [new Store(), new Store()] as const;
  const pane = asNodeId('panel');
  for (const store of [first, second])
    store.registerNode(createNode({ id: pane, meta: { step: 2 } }));
  const history = new HistoryController<number>();
  history.push(1);
  history.push(2);
  expect(() =>
    first.transact(() => {
      second.transact(() => {
        history.undo((step) => {
          first.setMeta(pane, { step });
          second.setMeta(pane, { step });
        });
      });
      throw new Error('rollback first store');
    }),
  ).toThrow('rollback first store');
  expect(first.getNode(pane)?.meta?.step).toBe(2);
  expect(second.getNode(pane)?.meta?.step).toBe(1);
  expect(history.current()).toBe(2);
});
