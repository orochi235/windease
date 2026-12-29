import { expect, it, vi } from 'vitest';
import { Machine } from './fsm.js';
import { Gesture } from './gesture.js';
import { HistoryController } from './history.js';
import { asNodeId, createNode, Store } from './index.js';

const pane = asNodeId('pane');

function storeWithPane(): Store {
  const store = new Store();
  store.registerNode(createNode({ id: pane, meta: { n: 0 } }));
  return store;
}

const read = (store: Store) => store.truth.getNode(pane)?.meta?.n;

/** A store whose listener answers its own change forever. */
function loopingStore(): Store {
  const store = storeWithPane();
  store.events.on('node.metaChanged', () => store.setMeta(pane, { n: Number(read(store)) + 1 }));
  return store;
}

const loop = expect.objectContaining({ code: 'event-loop' });

function release(commit: () => void, store?: Store) {
  const onEnd = vi.fn();
  const gesture = new Gesture<string>({
    name: 'edit',
    commit,
    onEnd,
    ...(store && {
      undo: { label: () => 'edit', transact: (fn, label) => void store.transact(fn, label) },
    }),
  });
  gesture.begin();
  gesture.offer('target');
  expect(() => gesture.release()).toThrow(loop);
  return onEnd;
}

it.each(['its undo step', 'its own transaction'])(
  'cancels a gesture that another store’s loop rolled back in %s',
  (where) => {
    const store = storeWithPane();
    const other = loopingStore();
    const edit = () => {
      store.setMeta(pane, { n: 1 });
      other.setMeta(pane, { n: 1 });
    };
    const onEnd =
      where === 'its undo step' ? release(edit, store) : release(() => store.transact(edit));
    expect(read(store)).toBe(0);
    expect(onEnd).toHaveBeenCalledExactlyOnceWith('cancel');
  },
);

it('commits a gesture whose own store loops while hearing of the change', () => {
  const store = loopingStore();
  const onEnd = release(() => store.setMeta(pane, { n: 1 }));
  expect(read(store)).toBeGreaterThan(0);
  expect(onEnd).toHaveBeenCalledExactlyOnceWith('commit');
});

it('keeps the undo position when another store’s loop rolled the restore back', () => {
  const store = storeWithPane();
  const other = loopingStore();
  const history = new HistoryController<number>();
  history.push(0);
  store.setMeta(pane, { n: 1 });
  history.push(1);
  const restore = (n: number) =>
    store.transact(() => {
      store.setMeta(pane, { n });
      other.setMeta(pane, { n: n + 10 });
    });
  expect(() => history.undo(restore)).toThrow(loop);
  expect(read(store)).toBe(1);
  expect(history.current()).toBe(1);
  expect(history.canUndo()).toBe(true);
});

function standaloneLoop() {
  const machine = new Machine({ initial: 'idle', transitions: { idle: { again: 'idle' } } });
  machine.subscribe(() => machine.send('again'));
  machine.send('again');
}

it('cancels a gesture when a standalone machine loops before the write', () => {
  expect(release(standaloneLoop)).toHaveBeenCalledExactlyOnceWith('cancel');
});

it('keeps the undo position when a standalone machine loops before the restore', () => {
  const history = new HistoryController<number>();
  history.push(0);
  history.push(1);
  expect(() => history.undo(standaloneLoop)).toThrow(loop);
  expect(history.current()).toBe(1);
});
