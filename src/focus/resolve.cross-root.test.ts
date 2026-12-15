import { describe, expect, it } from 'vitest';
import { createNode } from '../constructors.js';
import type { Rect } from '../layout-types.js';
import { asNodeId, type NodeId } from '../node.js';
import { Store } from '../store/index.js';
import { resolveNavigation } from './resolve.js';
import type { GeometrySource } from './types.js';

function id(s: string): NodeId {
  return asNodeId(s);
}

/** Two staggered root zones. From `lBottom`, `rTop` is closer by straight-line
 *  distance but scores 400 with drift, while `rBottom` scores 390. */
function twoRoots(): { store: Store; geometry: GeometrySource } {
  const store = new Store();
  const layout: Record<string, [string, string, number, number]> = {
    lTop: ['zLeft', 'lTop', 0, 0],
    lBottom: ['zLeft', 'lBottom', 0, 200],
    rTop: ['zRight', 'rTop', 300, 0],
    rBottom: ['zRight', 'rBottom', 390, 200],
  };

  for (const zid of ['zLeft', 'zRight']) {
    store.registerNode(
      createNode({ kind: 'zone', container: { strategyId: 'grid', config: {} }, id: id(zid) }),
    );
    store.showNode(id(zid));
  }

  const map: Record<string, Rect> = {};
  for (const [zid, pid, x, y] of Object.values(layout)) {
    store.registerNode(createNode({ kind: 'panel', focus: true, id: id(pid), parentId: id(zid) }));
    store.showNode(id(pid));
    map[pid] = { x, y, z: 0, w: 100, h: 100 };
  }

  return { store, geometry: { rectOf: (nid) => map[nid] ?? null } };
}

describe('resolveNavigation — across root containers', () => {
  it('crosses from one root into the other', () => {
    const { store, geometry } = twoRoots();
    expect(resolveNavigation({ store, from: id('lTop'), intent: 'right', geometry })).toBe(
      id('rTop'),
    );
  });

  it('prefers the pane straight ahead over a diagonally nearer one', () => {
    const { store, geometry } = twoRoots();
    expect(resolveNavigation({ store, from: id('lBottom'), intent: 'right', geometry })).toBe(
      id('rBottom'),
    );
  });

  it('moves down to the lower root ahead of a pane mostly to the side', () => {
    const { store } = twoRoots();
    const positions: Record<string, [number, number]> = {
      lTop: [402.5, 253],
      lBottom: [148, 342.5],
      rTop: [246.5, 497],
      rBottom: [649.5, 497],
    };
    const geometry: GeometrySource = {
      rectOf(nid) {
        const position = positions[nid];
        if (!position) return null;
        const [x, y] = position;
        return { x, y, z: 0, w: 10, h: 10 };
      },
    };
    expect(resolveNavigation({ store, from: id('lTop'), intent: 'down', geometry })).toBe(
      id('rTop'),
    );
    store.hideNode(id('rTop'));
    store.hideNode(id('rBottom'));
    expect(resolveNavigation({ store, from: id('lTop'), intent: 'down', geometry })).toBe(
      id('lBottom'),
    );
  });

  it('returns null past the outer edge of the last root', () => {
    const { store, geometry } = twoRoots();
    expect(resolveNavigation({ store, from: id('rBottom'), intent: 'right', geometry })).toBeNull();
  });
});
