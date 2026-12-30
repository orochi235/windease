import { expect, it } from 'vitest';
import { HistoryController } from './history.js';
import { asNodeId, createNode, type SerializedStore, Store, serialize } from './index.js';

function transactionHistory(before: unknown, after: unknown) {
  const history = new HistoryController<unknown>();
  history.push(before);
  history.beginTransaction();
  history.endTransaction(after);
  return history;
}

it('records a selection that stops sharing its Map key', () => {
  const key = { id: 'red' };
  const colors = new Map([[key, 'red']]);
  const before = { colors, selected: key };
  expect(transactionHistory(before, { colors, selected: { ...key } }).undo()).toBe(before);
});

it('records two equal objects becoming one shared Map key', () => {
  const key = { id: 'red' };
  const colors = new Map([[key, 'red']]);
  const before = { selected: { ...key }, colors };
  expect(transactionHistory(before, { selected: key, colors }).undo()).toBe(before);
});

it('records a selection that stops sharing its Set member', () => {
  const member = { id: 'red' };
  const before = { picked: new Set([member]), selected: member };
  const after = { picked: new Set([member]), selected: { ...member } };
  expect(transactionHistory(before, after).undo()).toBe(before);
  expect(transactionHistory(after, before).undo()).toBe(after);
});

it('records two views that stop sharing one buffer', () => {
  const buffer = new Uint8Array([1, 2]).buffer;
  const before = { a: new Uint8Array(buffer), b: new Uint8Array(buffer) };
  const after = { a: new Uint8Array(buffer), b: new Uint8Array(buffer.slice(0)) };
  expect(transactionHistory(before, after).undo()).toBe(before);
  expect(transactionHistory(after, before).undo()).toBe(after);
});

it('records equal visible bytes at a different view offset', () => {
  const buffer = new Uint8Array([1, 2, 1, 2]).buffer;
  const before = { view: new Uint8Array(buffer, 0, 2) };
  expect(transactionHistory(before, { view: new Uint8Array(buffer, 2, 2) }).undo()).toBe(before);
});

it('records changes to a regular expression matching position', () => {
  const before = /pane/g;
  const after = /pane/g;
  after.lastIndex = 4;
  expect(transactionHistory(before, after).undo()).toBe(before);
});

it('does not record a fresh copy of an unchanged Error', () => {
  const error = new Error('missing', { cause: { id: 'pane' } });
  expect(transactionHistory(error, structuredClone(error)).canUndo()).toBe(false);
});

it('keeps redo after serializing shared and cyclic metadata again', () => {
  const store = new Store();
  const id = asNodeId('pane');
  store.registerNode(createNode({ id }));
  const view = new Uint8Array([1, 2]);
  const seen = new Set([view]);
  const cyclic = new Map<string, unknown>([['seen', seen]]);
  cyclic.set('self', cyclic);
  store.setMeta(id, { view, cyclic, error: new Error('missing', { cause: view }) });
  const history = new HistoryController<SerializedStore>();
  history.push(serialize(store));
  history.push(serialize(store));
  history.undo();
  history.beginTransaction();
  history.endTransaction(serialize(store));
  expect(history.canRedo()).toBe(true);
});

it.each([
  ['member error', (value: number) => new AggregateError([new Error(String(value))], 'batch')],
  ['custom field', (status: number) => Object.assign(new Error('request'), { status })],
] as const)('compares an Error’s %s in transactions', (_field, make) => {
  const before = make(404);
  const unchanged = make(404);
  const after = make(503);
  if (before.stack !== undefined) {
    unchanged.stack = before.stack;
    after.stack = before.stack;
  }
  if (before instanceof AggregateError && unchanged instanceof AggregateError)
    unchanged.errors[0].stack = before.errors[0].stack;
  expect(transactionHistory(before, unchanged).canUndo()).toBe(false);
  expect(transactionHistory(before, after).undo()).toBe(before);
});
