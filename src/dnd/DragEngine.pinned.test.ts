import { describe, expect, it } from 'vitest';
import { asNodeId, createNode, type LayoutStrategy, type Rect, Store } from '../index.js';
import { DragEngine } from './DragEngine/index.js';

const anything: LayoutStrategy<unknown, string, unknown> = {
  name: 'anything',
  layout: () => ({ placements: new Map(), affordances: [] }),
};
const SQUARE: Rect = { x: 0, y: 0, z: 0, w: 100, h: 100 };
const Z1 = asNodeId('z1');
const Z2 = asNodeId('z2');

/** z2 holds `head`, pinned first, then `a` and `b`; `p` waits in z1. */
function build(s = new Store()): Store {
  for (const z of [Z1, Z2]) {
    s.registerNode(
      createNode({ kind: 'zone', container: { strategyId: 'anything', config: {} }, id: z }),
    );
  }
  for (const [id, parent] of [
    ['p', Z1],
    ['head', Z2],
    ['a', Z2],
    ['b', Z2],
  ] as const) {
    s.registerNode(createNode({ kind: 'panel', id: asNodeId(id), parentId: parent }));
    s.showNode(asNodeId(id));
  }
  s.setPinned(asNodeId('head'), 0);
  return s;
}

function hoverAt(s: Store, dragging: string, index: number) {
  const e = new DragEngine(s, { getStrategy: () => anything });
  e.addDropTarget(Z2, { bounds: () => SQUARE, getDropIntent: () => ({ kind: 'insert', index }) });
  e.tryBegin(asNodeId(dragging));
  e.updateHoverByPoint(50, 50);
  return e;
}

describe('DragEngine — a hover over a slot a pinned child holds', () => {
  it('reports the index the drop will land at, past the pin', () => {
    expect(hoverAt(build(), 'p', 0).state()?.hover).toMatchObject({
      insertIndex: 1,
      intent: { kind: 'insert', index: 1 },
    });
  });

  it('lands where it said it would', () => {
    const s = build();
    hoverAt(s, 'p', 0).drop();
    expect(s.getNode(Z2)?.container?.childOrder).toEqual(['head', 'p', 'a', 'b']);
  });

  it('counts published children in the seam after a pin shifts the landing', () => {
    const s = build(new Store({ throttle: { dwell: { lifecycle: 1000 }, notifyMs: 1000 } }));
    s.setPinned(asNodeId('head'), 1);
    s.flushNow();
    expect(s.getContainerView(Z2)?.childOrder).toEqual(['a', 'head', 'b']);
    s.hideNode(asNodeId('a'));
    expect(s.getNodeTruth(asNodeId('a'))?.lifecycle.state).toBe('hidden');
    expect(s.getNode(asNodeId('a'))?.lifecycle.state).toBe('visible');

    const e = hoverAt(s, 'p', 1);
    expect(e.state()?.hover).toMatchObject({
      insertIndex: 2,
      intent: { kind: 'insert', index: 2 },
    });
    e.drop();
    expect(s.getNodeTruth(Z2)?.container?.childOrder).toEqual(['a', 'head', 'p', 'b']);
  });

  it.each([true, false])(
    'projects the committed arrival pin when destination pinning is %s',
    (allowsPinning) => {
      const s = build();
      const source = asNodeId('p');
      s.setPinned(source, 0);
      s.setAllowsPinning(Z2, allowsPinning);
      const e = new DragEngine(s);
      const projected: unknown[] = [];
      e.addDropTarget(Z2, {
        bounds: () => SQUARE,
        getInsertionIndex: () => 2,
        acceptPolicy: ({ items }) => {
          projected.push(items.find(({ id }) => id === source)?.placement?.pinned);
          return true;
        },
      });
      e.tryBegin(source);
      e.updateHoverByPoint(50, 50);
      e.drop();
      expect(
        projected.every((index) => index === s.getNodeTruth(source)?.membership?.placement.pinned),
      ).toBe(true);
      expect(s.getNodeTruth(source)?.membership?.placement.pinned).toBe(
        allowsPinning ? 2 : undefined,
      );
      expect(projected.length).toBeGreaterThan(0);
    },
  );

  it('keeps the surviving source pin in its slot for a controlled drag-out', () => {
    const s = build();
    const head = asNodeId('head');
    s.setPinned(head, 1);
    const source = asNodeId('a');
    const e = new DragEngine(s);
    const orders: string[][] = [];
    e.registerOrderControl(Z2, (order) => orders.push(order));
    e.addDropTarget(Z1, { bounds: () => SQUARE });
    e.tryBegin(source);
    e.updateHoverByPoint(50, 50);
    e.drop();
    expect(orders).toEqual([['b', 'head']]);
  });

  it('does the same for a reorder inside the container', () => {
    expect(hoverAt(build(), 'b', 0).state()?.hover?.insertIndex).toBe(1);
  });

  it('leaves an index no pin holds as the pointer gave it', () => {
    expect(hoverAt(build(), 'p', 2).state()?.hover?.insertIndex).toBe(2);
  });

  it('previews implicit append in front of a pinned last pane', () => {
    const s = build();
    s.setPinned(asNodeId('head'), 2);
    const e = new DragEngine(s);
    e.addDropTarget(Z2, { bounds: () => SQUARE });
    e.tryBegin(asNodeId('a'));
    e.updateHoverByPoint(50, 50);
    expect(e.state()?.hover).toMatchObject({ insertIndex: 1, accepted: true });
    e.drop();
    expect(s.getNodeTruth(Z2)?.container?.childOrder).toEqual(['b', 'a', 'head']);
  });

  it('reports the only visible seam when the target has only a hidden pin', () => {
    const s = build();
    s.unregisterNode(asNodeId('a'));
    s.unregisterNode(asNodeId('b'));
    s.hideNode(asNodeId('head'));
    const e = hoverAt(s, 'p', 0);
    expect(e.state()?.hover).toMatchObject({ insertIndex: 0, intent: { index: 0 } });
    e.drop();
    expect(s.getNodeTruth(Z2)?.container?.childOrder).toEqual(['head', 'p']);
  });

  it('lets the pinned child itself be dragged to any slot', () => {
    expect(hoverAt(build(), 'head', 2).state()?.hover?.insertIndex).toBe(2);
  });
});
