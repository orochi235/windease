import { describe, expect, it } from 'vitest';
import { createNode } from '../constructors.js';
import type { Rect } from '../layout-types.js';
import { asNodeId, type NodeId } from '../node.js';
import { Store } from '../store/index.js';
import { FakeClock } from '../test-utils/fake-clock.js';
import { resolveNavigation } from './resolve.js';
import type { GeometrySource } from './types.js';

function id(s: string): NodeId {
  return asNodeId(s);
}

/** a b across the top, c bottom-left. */
function grid(store = new Store()): { store: Store; geometry: GeometrySource } {
  store.registerNode(
    createNode({ kind: 'zone', container: { strategyId: 'grid', config: {} }, id: id('z') }),
  );
  store.showNode(id('z'));
  for (const c of ['a', 'b', 'c']) {
    store.registerNode(createNode({ kind: 'panel', focus: true, id: id(c), parentId: id('z') }));
    store.showNode(id(c));
  }
  const map: Record<string, Rect> = {
    a: { x: 0, y: 0, z: 0, w: 100, h: 100 },
    b: { x: 110, y: 0, z: 0, w: 100, h: 100 },
    c: { x: 0, y: 110, z: 0, w: 100, h: 100 },
  };
  return { store, geometry: { rectOf: (nid) => map[nid] ?? null } };
}

describe('resolveNavigation — directional', () => {
  it('right moves to the neighbor in that half-plane', () => {
    const { store, geometry } = grid();
    expect(resolveNavigation({ store, from: id('a'), intent: 'right', geometry })).toBe(id('b'));
  });

  it('down moves to the node below', () => {
    const { store, geometry } = grid();
    expect(resolveNavigation({ store, from: id('a'), intent: 'down', geometry })).toBe(id('c'));
  });

  it('returns null rather than wrapping', () => {
    const { store, geometry } = grid();
    expect(resolveNavigation({ store, from: id('b'), intent: 'right', geometry })).toBeNull();
  });

  it('prefers the nearer candidate on the primary axis', () => {
    const { store, geometry } = grid();
    expect(resolveNavigation({ store, from: id('c'), intent: 'up', geometry })).toBe(id('a'));
  });
});

describe('resolveNavigation — ordinal and cycle', () => {
  it('next moves to the following sibling', () => {
    const { store, geometry } = grid();
    expect(resolveNavigation({ store, from: id('a'), intent: 'next', geometry })).toBe(id('b'));
  });

  it('walks the order still presented during a throttled reorder', () => {
    const { store, geometry } = grid(
      new Store({ throttle: { notifyMs: 100 }, clock: new FakeClock() }),
    );
    store.flushNow();
    store.reorderInParent(id('b'), 2);
    expect(resolveNavigation({ store, from: id('a'), intent: 'cycleNext', geometry })).toBe(
      id('b'),
    );
    expect(resolveNavigation({ store, from: id('a'), intent: 'next', geometry })).toBe(id('b'));
    store.flushNow();
    expect(resolveNavigation({ store, from: id('a'), intent: 'next', geometry })).toBe(id('c'));
  });

  it('next returns null at the end of the row', () => {
    const { store, geometry } = grid();
    expect(resolveNavigation({ store, from: id('c'), intent: 'next', geometry })).toBeNull();
  });

  it('first and last jump to the ends', () => {
    const { store, geometry } = grid();
    expect(resolveNavigation({ store, from: id('b'), intent: 'first', geometry })).toBe(id('a'));
    expect(resolveNavigation({ store, from: id('a'), intent: 'last', geometry })).toBe(id('c'));
  });

  it('cycleNext wraps around the whole tree', () => {
    const { store, geometry } = grid();
    expect(resolveNavigation({ store, from: id('c'), intent: 'cycleNext', geometry })).toBe(
      id('a'),
    );
  });

  it('cycles every pane backwards while each focus raises it', () => {
    const { store, geometry } = grid();
    store.updateContainerConfig(id('z'), { raise: 'focus' });
    store.focusNode(id('c'));
    const seen: NodeId[] = [];
    for (let i = 0; i < 3; i++) {
      const from = store.focusedIdTruth!;
      const to = resolveNavigation({ store, from, intent: 'cyclePrev', geometry })!;
      seen.push(to);
      store.focusNode(to);
    }
    expect(seen).toEqual(['b', 'a', 'c']);
  });

  it('enters at the last pane when cycling backwards from outside the ring', () => {
    const { store, geometry } = grid();
    expect(resolveNavigation({ store, from: id('z'), intent: 'cyclePrev', geometry })).toBe(
      id('c'),
    );
  });

  it('cyclePrev wraps backwards', () => {
    const { store, geometry } = grid();
    expect(resolveNavigation({ store, from: id('a'), intent: 'cyclePrev', geometry })).toBe(
      id('c'),
    );
  });
});
