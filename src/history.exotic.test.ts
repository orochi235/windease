import { expect, it } from 'vitest';
import { HistoryController } from './history.js';
import {
  asNodeId,
  createNode,
  deserialize,
  type SerializedStore,
  Store,
  serialize,
} from './index.js';

it('keeps the restored undo position after a committed Store listener loop', () => {
  const store = new Store();
  const a = asNodeId('a');
  const b = asNodeId('b');
  for (const id of [a, b]) store.registerNode(createNode({ id }));
  store.setMeta(a, { state: 'older' });
  const history = new HistoryController<SerializedStore>();
  history.push(serialize(store));
  store.setMeta(a, { state: 'newer' });
  history.push(serialize(store));
  let counter = 0;
  const stop = [
    store.events.on('transaction.end', () => store.setMeta(a, { response: ++counter })),
    store.events.on('node.metaChanged', ({ id }) => {
      if (id === a) store.setMeta(b, { response: ++counter });
    }),
    store.events.on('node.metaChanged', ({ id }) => {
      if (id === b) store.setMeta(a, { response: ++counter });
    }),
  ];

  expect(() => history.undo((snapshot) => deserialize(store, snapshot))).toThrow(
    expect.objectContaining({ code: 'event-loop' }),
  );
  for (const unsubscribe of stop) unsubscribe();
  expect(store.truth.getNode(a)?.meta?.state).toBe('older');
  expect(history.canUndo()).toBe(false);
  expect(history.canRedo()).toBe(true);
  history.redo((snapshot) => deserialize(store, snapshot));
  expect(store.truth.getNode(a)?.meta?.state).toBe('newer');
});
