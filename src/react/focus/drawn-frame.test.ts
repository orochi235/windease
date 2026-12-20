import { describe, expect, it } from 'vitest';
import { asNodeId, createNode, Store } from '../../index.js';
import { describesChild, drawnFrame } from './drawn-frame.js';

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
  return { store, describes: (name: string) => describesChild(frame, store.truth, id(name)) };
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
    expect(['a', 'b', 'late'].map(describes)).toEqual([false, false, true]);

    const filled = tree();
    filled.store.ensureContainer(id('a'), 'strip', {});
    filled.store.registerNode(createNode({ id: id('inner'), parentId: id('a') }));
    expect(filled.describes('a')).toBe(false);
    expect(filled.describes('b')).toBe(true);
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
