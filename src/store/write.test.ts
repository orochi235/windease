import { describe, expect, it, vi } from 'vitest';
import { createNode } from '../constructors.js';
import { observeTransitions, restoreState } from '../fsm.js';
import { asNodeId, type NodeId } from '../node.js';
import { captureStoreContents, captureStoreMachineIdentities } from '../test-utils/store-state.js';
import { coreOf, type StoreCore } from './core.js';
import { Store } from './store.js';
import {
  noteMachine,
  removeNode,
  writeFocusedId,
  writeIdentity,
  writeNode,
  writePopulating,
  writeRoots,
  writeSubscription,
  writeTurn,
} from './write.js';

const Z = asNodeId('z');
const A = asNodeId('a');
const B = asNodeId('b');
const C = asNodeId('c');

function build(): { store: Store; c: StoreCore } {
  const store = new Store();
  store.registerNode(
    createNode({ kind: 'zone', id: Z, container: { strategyId: 'stack', config: {} } }),
  );
  for (const id of [A, B, C]) {
    store.registerNode(createNode({ kind: 'panel', id, parentId: Z, focus: true }));
    store.showNode(id);
  }
  return { store, c: coreOf(store) };
}

function title(c: StoreCore, id: NodeId, text: string): void {
  writeNode(c, id, { ...c.nodes.get(id)!, meta: { title: text } });
}

describe('the write journal', () => {
  it('restores a node removed from the middle to its place', () => {
    const { store, c } = build();
    const before = captureStoreContents(store);
    const identities = captureStoreMachineIdentities(store);
    const mark = c.journal.mark();
    removeNode(c, B);
    expect([...store.truth.nodes.keys()]).toEqual([Z, A, C]);
    c.journal.undoTo(mark);
    expect([...store.truth.nodes.keys()]).toEqual([Z, A, B, C]);
    expect(captureStoreContents(store)).toEqual(before);
    expect(captureStoreMachineIdentities(store)).toEqual(identities);
  });

  it('undoes one node written across two marks to each of them', () => {
    const { store, c } = build();
    const start = captureStoreContents(store);
    const outer = c.journal.mark();
    title(c, A, 'one');
    title(c, A, 'two');
    const between = captureStoreContents(store);
    const inner = c.journal.mark();
    title(c, A, 'three');
    title(c, A, 'four');
    c.journal.undoTo(inner);
    expect(captureStoreContents(store)).toEqual(between);
    title(c, A, 'five');
    c.journal.undoTo(outer);
    expect(captureStoreContents(store)).toEqual(start);
  });

  it('notes a key once for each mark', () => {
    const { c } = build();
    c.journal.clear();
    c.journal.mark();
    title(c, A, 'one');
    title(c, A, 'two');
    expect(c.journal.size).toBe(1);
    c.journal.mark();
    title(c, A, 'three');
    expect(c.journal.size).toBe(2);
  });

  it('forgets an id registered again after its removal, and puts the first one back in place', () => {
    const { store, c } = build();
    const before = captureStoreContents(store);
    const identities = captureStoreMachineIdentities(store);
    const original = c.nodes.get(A);
    const mark = c.journal.mark();
    removeNode(c, A);
    writeNode(c, A, createNode({ kind: 'other', id: A, parentId: Z }));
    expect([...store.truth.nodes.keys()]).toEqual([Z, B, C, A]);
    c.journal.undoTo(mark);
    expect(c.nodes.get(A)).toBe(original);
    expect(captureStoreContents(store)).toEqual(before);
    expect(captureStoreMachineIdentities(store)).toEqual(identities);
  });

  it('takes an id again after an undone removal, at the end', () => {
    const { store, c } = build();
    c.journal.undoTo(
      (() => {
        const mark = c.journal.mark();
        removeNode(c, A);
        return mark;
      })(),
    );
    store.unregisterNode(A);
    store.registerNode(createNode({ kind: 'panel', id: A, parentId: Z }));
    expect([...store.truth.nodes.keys()]).toEqual([Z, B, C, A]);
  });

  it('removes a node first written since the mark', () => {
    const { store, c } = build();
    const before = captureStoreContents(store);
    const identities = captureStoreMachineIdentities(store);
    const mark = c.journal.mark();
    const added = asNodeId('added');
    writeNode(c, added, createNode({ kind: 'panel', id: added }));
    writeRoots(c, [...c.rootIds, added]);
    writeFocusedId(c, added);
    c.journal.undoTo(mark);
    expect(captureStoreContents(store)).toEqual(before);
    expect(captureStoreMachineIdentities(store)).toEqual(identities);
  });

  it('puts a machine back without telling its observers or subscribers', () => {
    const { store, c } = build();
    const before = captureStoreContents(store);
    const { transit } = c.nodes.get(A)!.membership!;
    const mark = c.journal.mark();
    const heard = vi.fn();
    transit.subscribe(heard);
    observeTransitions(transit, heard);
    noteMachine(c, transit);
    restoreState(transit, 'claiming');
    c.journal.undoTo(mark);
    expect(heard).not.toHaveBeenCalled();
    expect(captureStoreContents(store)).toEqual(before);
    restoreState(transit, 'releasing');
    expect(transit.state).toBe('releasing');
    expect(heard).not.toHaveBeenCalled();
  });

  it('restores turns, build windows and identity tokens, and attaches the machines of a node again', () => {
    const { store, c } = build();
    store.turnTo(A, 90, { ms: 100 });
    const before = captureStoreContents(store);
    const identities = captureStoreMachineIdentities(store);
    const turn = c.turning.get(A)!;
    const tokens = new WeakMap<object, object>();
    const owner = {};
    const first = {};
    tokens.set(owner, first);
    const populating = c.populating.has(Z);

    const mark = c.journal.mark();
    writeTurn(c, A, { ...turn, elapsed: 50 });
    writeTurn(c, A, undefined);
    writePopulating(c, Z, populating ? false : {});
    writeSubscription(c, A, undefined);
    writeIdentity(c, tokens, owner, {});
    c.journal.undoTo(mark);

    expect(captureStoreContents(store)).toEqual(before);
    expect(captureStoreMachineIdentities(store)).toEqual(identities);
    expect(c.turning.get(A)).toBe(turn);
    expect(c.populating.has(Z)).toBe(populating);
    expect(tokens.get(owner)).toBe(first);
    const heard = vi.fn();
    store.events.on('node.transitioned', heard);
    c.nodes.get(A)!.lifecycle.send('hide');
    expect(heard).toHaveBeenCalledExactlyOnceWith({
      id: A,
      machine: 'lifecycle',
      from: 'visible',
      to: 'hidden',
    });
  });
});
