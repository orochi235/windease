import { describe, expect, it } from 'vitest';
import { createNode } from './constructors.js';
import { asNodeId, type NodeId } from './node.js';
import { coreOf } from './store/core.js';
import { Store } from './store/index.js';

const id = asNodeId;

/** A chain of containers, each inside the one before, ending in a focusable pane. */
function chain(...names: string[]): Store {
  const store = new Store();
  names.forEach((name, i) => {
    const parentId = i === 0 ? undefined : id(names[i - 1]!);
    store.registerNode(
      createNode({
        id: id(name),
        ...(parentId === undefined ? {} : { parentId }),
        ...(i < names.length - 1
          ? { container: { strategyId: 'strip', config: {} } }
          : { focus: true }),
      }),
    );
    store.showNode(id(name));
  });
  return store;
}

const remembering = (store: Store, pane: NodeId) =>
  [...store.truth.nodes.values()].filter((node) => node.container?.lastFocusedId === pane).length;

describe('what the live node map knows about its tree', () => {
  it('knows a pane is remembered until every ancestor forgets it', () => {
    const store = chain('root', 'group', 'pane');
    const { nodes } = coreOf(store);
    expect(nodes.isRemembered(id('pane'))).toBe(false);
    store.focusNode(id('pane'));
    expect(remembering(store, id('pane'))).toBe(2);
    expect(nodes.isRemembered(id('pane'))).toBe(true);
    store.unregisterNode(id('pane'));
    expect(remembering(store, id('pane'))).toBe(0);
    expect(nodes.isRemembered(id('pane'))).toBe(false);
  });

  it('still forgets a pane whose first removal was rolled back', () => {
    const store = chain('root', 'group', 'pane');
    store.focusNode(id('pane'));
    expect(() =>
      store.transact(() => {
        store.unregisterNode(id('pane'));
        throw new Error('rolled back');
      }),
    ).toThrow('rolled back');
    expect(remembering(store, id('pane'))).toBe(2);
    expect(coreOf(store).nodes.isRemembered(id('pane'))).toBe(true);
    store.unregisterNode(id('pane'));
    expect(remembering(store, id('pane'))).toBe(0);
  });

  it('counts registrations, moves and removals, and not other writes', () => {
    const store = chain('root', 'group', 'pane');
    const { nodes } = coreOf(store);
    const steps: number[] = [];
    const step = (run: () => void) => {
      const before = nodes.structureVersion;
      run();
      steps.push(nodes.structureVersion - before);
    };
    step(() => store.focusNode(id('pane')));
    step(() => store.hideNode(id('pane')));
    step(() => store.registerNode(createNode({ id: id('added'), parentId: id('root') })));
    step(() => store.moveNode(id('added'), id('group')));
    step(() => store.unregisterNode(id('added')));
    expect(steps).toEqual([0, 0, 1, 1, 1]);
  });
});
