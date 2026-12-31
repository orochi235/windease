import { describe, expect, it } from 'vitest';
import { asNodeId, collapse, createNode, Store, stripStrategy } from '../../index.js';
import { describesChild, drawnFrame, sameChildFrame } from './drawn-frame.js';

const id = asNodeId;
const ROOT = id('root');

function tree() {
  const store = new Store();
  store.registerNode(createNode({ id: ROOT, container: { strategyId: 'stack', config: {} } }));
  store.showNode(ROOT);
  for (const name of ['a', 'b', 'late']) {
    store.registerNode(createNode({ id: id(name), parentId: ROOT }));
    store.showNode(id(name));
  }
  const frame = drawnFrame(store.truth, ROOT, [id('late')])!;
  return {
    store,
    frame,
    describes: (name: string) => describesChild(frame, store.truth, id(name)),
  };
}

describe('whether a drawn frame still answers for a pane', () => {
  it('does while nothing about its arrangement has changed', () => {
    const { store, describes } = tree();
    store.setMeta(ROOT, { title: 'Elsewhere' });
    expect(['a', 'b', 'late'].map(describes)).toEqual([true, true, true]);
  });

  it.each<[string, (store: Store) => void]>([
    ['another tab', (s) => s.setActiveChild(ROOT, id('b'))],
    ['another strategy', (s) => s.setStrategy(ROOT, 'strip')],
    ['new config', (s) => s.updateContainerConfig(ROOT, { headerSize: 20 })],
  ])('does not once the container has %s', (_name, change) => {
    const { store, describes } = tree();
    change(store);
    expect(['a', 'b', 'late'].map(describes)).toEqual([false, false, false]);
  });

  it('does not for a pane that was hidden, placed elsewhere, or filled since', () => {
    const { store, describes } = tree();
    store.hideNode(id('a'));
    store.patchPlacement(id('b'), { page: 1 });
    expect(['a', 'b', 'late'].map(describes)).toEqual([false, false, false]);

    const filled = tree();
    filled.store.ensureContainer(id('a'), 'strip', {});
    filled.store.registerNode(createNode({ id: id('inner'), parentId: id('a') }));
    expect(filled.describes('a')).toBe(false);
    expect(filled.describes('b')).toBe(true);
  });

  it.each<[string, (store: Store) => void]>([
    ['hidden', (s) => s.hideNode(id('a'))],
    ['placed elsewhere', (s) => s.patchPlacement(id('a'), { size: 40 })],
    ['resized by its hints', (s) => s.setHints(id('a'), { preferredSize: { w: 10, h: 10 } })],
    ['locked', (s) => s.setLock(id('a'), { resize: true })],
    ['given another kind', (s) => s.setKind(id('a'), 'chart')],
    ['given new meta', (s) => s.setMeta(id('a'), { title: 'Renamed' })],
  ])('doubts that pane and the ones it left out once a pane is %s', (_name, change) => {
    const { store, frame, describes } = tree();
    change(store);
    expect(['a', 'b', 'late'].map(describes)).toEqual([false, true, false]);
    expect(describesChild(frame, store.truth, id('b'), true)).toBe(false);
    const next = drawnFrame(store.truth, ROOT, [id('late')])!;
    expect(['a', 'b', 'late'].map((n) => sameChildFrame(frame, next, id(n)))).toEqual([
      false,
      true,
      false,
    ]);
    expect(sameChildFrame(frame, next, id('b'), true)).toBe(false);
  });

  it('doubts a pane it left out once its own size hints change', () => {
    const { store, describes } = tree();
    store.setHints(id('late'), { preferredSize: { w: 10, h: 10 } });
    expect(['a', 'b', 'late'].map(describes)).toEqual([true, true, false]);
  });

  it('does not for a group held collapsed until its only child is shown', () => {
    const store = new Store({ collapsePolicy: collapse() });
    const [group, inner] = [id('group'), id('inner')];
    const container = { strategyId: 'strip', config: {} };
    store.registerNode(createNode({ id: ROOT, container }));
    store.registerNode(createNode({ id: group, parentId: ROOT, container }));
    store.registerNode(createNode({ id: inner, parentId: group }));
    for (const node of [ROOT, group, inner]) store.showNode(node);
    store.hideNode(inner);
    const frame = drawnFrame(store.truth, ROOT)!;
    expect(describesChild(frame, store.truth, group)).toBe(true);
    store.showNode(inner);
    expect(describesChild(frame, store.truth, group)).toBe(false);
  });

  it('doubts only the panes it left out when a sibling goes or arrives', () => {
    const { store, describes } = tree();
    store.unregisterNode(id('a'));
    expect(describes('b')).toBe(true);
    expect(describes('late')).toBe(false);
    store.registerNode(createNode({ id: id('arrival'), parentId: ROOT }));
    expect(describes('arrival')).toBe(false);
  });
});

it('doubts an exclusion when a nested size floor changes', () => {
  const store = new Store();
  const container = { strategyId: 'strip', config: { axis: 'x' } };
  store.registerNode(
    createNode({
      id: ROOT,
      container: { ...container, config: { ...container.config, overflowMode: 'unplaced' } },
    }),
  );
  store.registerNode(createNode({ id: id('group'), parentId: ROOT, container }));
  store.registerNode(createNode({ id: id('nested'), parentId: id('group'), container }));
  store.registerNode(createNode({ id: id('inner'), parentId: id('nested') }));
  store.registerNode(createNode({ id: id('late'), parentId: ROOT }));
  for (const name of [ROOT, id('group'), id('nested'), id('inner'), id('late')])
    store.showNode(name);
  store.setHints(id('inner'), { minSize: { w: 400, h: 40 } });
  const strategies = new Map([['strip', stripStrategy as never]]);
  const frame = drawnFrame(store.truth, ROOT, [id('late')], strategies)!;
  expect(describesChild(frame, store.truth, id('late'))).toBe(true);
  store.setHints(id('inner'), { minSize: { w: 40, h: 40 } });
  expect(describesChild(frame, store.truth, id('late'))).toBe(false);
});

it('doubts drawn coordinates when a surviving sibling crosses the pane', () => {
  const { store, frame, describes } = tree();
  store.setChildOrder(ROOT, [id('b'), id('a'), id('late')]);
  expect(['a', 'b', 'late'].map(describes)).toEqual([false, false, false]);
  const next = drawnFrame(store.truth, ROOT, [id('late')])!;
  expect(sameChildFrame(frame, next, id('b'))).toBe(false);
});
