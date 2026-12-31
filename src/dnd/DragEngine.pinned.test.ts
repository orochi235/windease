import { describe, expect, it } from 'vitest';
import {
  asNodeId,
  ContainerHost,
  createNode,
  type LayoutStrategy,
  type ScreenRectInput,
  Store,
  stripStrategy,
} from '../index.js';
import { DragEngine } from './DragEngine/index.js';

const anything: LayoutStrategy<unknown, string, unknown> = {
  name: 'anything',
  layout: () => ({ placements: new Map(), affordances: [] }),
};
const SQUARE: ScreenRectInput = { x: 0, y: 0, z: 0, w: 100, h: 100 };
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

function pruningRow(pinned?: 'x' | 'b') {
  const store = new Store();
  const group = asNodeId('group');
  const source = asNodeId('x');
  store.registerNode(
    createNode({
      id: Z2,
      container: { strategyId: 'strip', config: { fill: true } },
    }),
  );
  store.showNode(Z2);
  store.registerNode(
    createNode({
      id: group,
      parentId: Z2,
      container: { strategyId: 'strip', config: {}, autoPrune: true },
    }),
  );
  for (const [name, parentId] of [
    ['a', Z2],
    ['b', Z2],
    ['x', group],
  ] as const) {
    const id = asNodeId(name);
    store.registerNode(createNode({ id, parentId }));
    store.showNode(id);
  }
  store.showNode(group);
  if (pinned) store.setPinned(asNodeId(pinned), pinned === 'x' ? 0 : 2);
  return { store, source };
}

describe('DragEngine — a hover over a slot a pinned child holds', () => {
  it('reports the settled seam after pruning in an unpinned row', () => {
    const { store } = pruningRow();
    const engine = hoverAt(store, 'x', 2);
    expect(engine.state()?.hover).toMatchObject({
      accepted: true,
      insertIndex: 1,
      insertOrder: ['a', 'x', 'b'],
      intent: { kind: 'insert', index: 1 },
    });
    engine.drop();
    expect(store.getContainerView(Z2)?.childOrder).toEqual(['a', 'x', 'b']);
  });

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

  it('keeps the full pinned order during the rendered reorder preview', () => {
    const store = build();
    const source = asNodeId('p');
    store.moveNode(source, Z2, 0);
    store.setPinned(asNodeId('head'), 2);
    expect(store.getContainerView(Z2)?.childOrder).toEqual(['p', 'a', 'head', 'b']);
    store.setStrategy(Z2, 'strip');
    store.updateContainerConfig(Z2, { axis: 'x' });
    const engine = hoverAt(store, 'p', 3);
    const hover = engine.state()?.hover;
    expect(hover?.insertOrder).toEqual(['a', 'b', 'head', 'p']);
    const host = new ContainerHost(store, Z2, new Map([['strip', stripStrategy as never]]));
    host.setViewport({ w: 600, h: 100 });
    host.setPreview({
      insertId: source,
      insertIndex: hover?.insertIndex ?? 3,
      cursor: { x: 550, y: 50 },
      outcome: engine.previewOutcome!,
    });
    const layoutOrder = () =>
      [...host.layout().placements].sort(([, a], [, b]) => a.x - b.x).map(([id]) => id);
    expect(layoutOrder()).toEqual(['a', 'b', 'head', 'p']);
    engine.drop();
    host.setPreview(null);
    expect(layoutOrder()).toEqual(['a', 'b', 'head', 'p']);
    host.destroy();
  });

  it('counts published children in the seam after a pin shifts the landing', () => {
    const s = build(new Store({ throttle: { dwell: { lifecycle: 1000 }, notifyMs: 1000 } }));
    s.setPinned(asNodeId('head'), 1);
    s.flushNow();
    expect(s.getContainerView(Z2)?.childOrder).toEqual(['a', 'head', 'b']);
    s.hideNode(asNodeId('a'));
    expect(s.truth.getNode(asNodeId('a'))?.lifecycle.state).toBe('hidden');
    expect(s.getNode(asNodeId('a'))?.lifecycle.state).toBe('visible');

    const e = hoverAt(s, 'p', 1);
    expect(e.state()?.hover).toMatchObject({
      insertIndex: 2,
      intent: { kind: 'insert', index: 2 },
    });
    e.drop();
    expect(s.truth.getNode(Z2)?.container?.childOrder).toEqual(['a', 'head', 'p', 'b']);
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
          const at = items.findIndex(({ id }) => id === source);
          projected.push(items[at]?.placement?.pinned ? at : null);
          return true;
        },
      });
      e.tryBegin(source);
      e.updateHoverByPoint(50, 50);
      e.drop();
      expect(projected.every((index) => index === s.getPinnedIndex(source))).toBe(true);
      expect(s.getPinnedIndex(source)).toBe(allowsPinning ? 2 : null);
      expect(projected.length).toBeGreaterThan(0);
    },
  );

  it('proposes the new pin of a controlled arrival through source pruning', () => {
    const uncontrolled = pruningRow('x');
    hoverAt(uncontrolled.store, 'x', 2).drop();
    const committed = uncontrolled.store.truth.getNode(Z2)?.container?.childOrder;
    expect(committed).toEqual(['a', 'b', 'x']);
    expect(uncontrolled.store.getPinnedIndex(uncontrolled.source)).toBe(2);

    const { store, source } = pruningRow('x');
    const engine = hoverAt(store, 'x', 2);
    const proposed: Array<readonly string[]> = [];
    engine.registerOrderControl(Z2, (ids) => proposed.push(ids));
    engine.drop();

    expect(proposed).toEqual([committed]);
    expect(store.truth.getParent(source)?.id).toBe('group');
  });

  it('previews the settled seam before the pin kept in its old slot after pruning', () => {
    const { store, source } = pruningRow('b');
    const engine = hoverAt(store, 'x', 2);
    const hover = engine.state()?.hover;
    expect(hover).toMatchObject({ insertIndex: 1, insertOrder: ['a', 'x', 'b'] });

    const host = new ContainerHost(store, Z2, new Map([['strip', stripStrategy as never]]));
    host.setViewport({ w: 300, h: 100 });
    try {
      host.setPreview({
        insertId: source,
        ...(hover?.insertIndex === undefined ? {} : { insertIndex: hover.insertIndex }),
        cursor: { x: 150, y: 50 },
        outcome: engine.previewOutcome!,
      });
      expect([...host.layout().placements.keys()]).toEqual(['a', 'x', 'b']);
      engine.drop();
      host.setPreview(null);
      expect(store.truth.getNode(Z2)?.container?.childOrder).toEqual(['a', 'x', 'b']);
      expect([...host.layout().placements.keys()]).toEqual(['a', 'x', 'b']);
    } finally {
      host.destroy();
    }
  });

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
    expect(s.truth.getNode(Z2)?.container?.childOrder).toEqual(['b', 'a', 'head']);
  });

  it('reports the only visible seam when the target has only a hidden pin', () => {
    const s = build();
    s.unregisterNode(asNodeId('a'));
    s.unregisterNode(asNodeId('b'));
    s.hideNode(asNodeId('head'));
    const e = hoverAt(s, 'p', 0);
    expect(e.state()?.hover).toMatchObject({ insertIndex: 0, intent: { index: 0 } });
    e.drop();
    expect(s.truth.getNode(Z2)?.container?.childOrder).toEqual(['head', 'p']);
  });

  it('lets the pinned child itself be dragged to any slot', () => {
    expect(hoverAt(build(), 'head', 2).state()?.hover?.insertIndex).toBe(2);
  });
});

it.each([0, 1])('counts the landed seam %i without a pane the drop itself hides', (asked) => {
  const store = new Store();
  for (const id of [Z1, Z2])
    store.registerNode(createNode({ id, container: { strategyId: 'swap', config: {} } }));
  const [source, a, b] = [asNodeId('x'), asNodeId('a'), asNodeId('b')];
  for (const [id, parentId] of [
    [source, Z1],
    [a, Z2],
    [b, Z2],
  ] as const) {
    store.registerNode(createNode({ id, parentId }));
    store.showNode(id);
  }
  const swap: LayoutStrategy<unknown, string, unknown> = {
    ...anything,
    land: ({ state, store: landing }) => {
      landing.hideNode(a);
      landing.reorderInParent(source, 1);
      return state;
    },
  };
  const host = new ContainerHost(store, Z2, new Map([['swap', swap]]));
  const engine = new DragEngine(store);
  engine.addDropTarget(Z2, { bounds: () => SQUARE, getInsertionIndex: () => asked });
  engine.tryBegin(source);
  engine.updateHoverByPoint(50, 50);
  expect(engine.state()?.hover).toMatchObject({ accepted: true, insertIndex: 0 });
  engine.drop();
  expect(store.truth.getNode(Z2)?.container?.childOrder).toEqual([a, source, b]);
  host.destroy();
});

it.each([false, true])('counts visibility of a same-ID replacement (shown %s)', (shown) => {
  const store = build();
  const source = asNodeId('p');
  const a = asNodeId('a');
  if (shown) store.hideNode(a);
  const asked = shown ? 1 : 2;
  const swap: LayoutStrategy<unknown, string, unknown> = {
    ...anything,
    land: ({ state, store: landing }) => {
      const replacement = createNode({ id: a, parentId: Z2 });
      replacement.lifecycle.send('show');
      if (!shown) replacement.lifecycle.send('hide');
      landing.unregisterNode(a);
      landing.registerNode(replacement);
      landing.reorderInParent(a, 1);
      landing.reorderInParent(source, 2);
      return state;
    },
  };
  const host = new ContainerHost(store, Z2, new Map([['anything', swap]]));
  try {
    const engine = new DragEngine(store);
    engine.addDropTarget(Z2, { bounds: () => SQUARE, getInsertionIndex: () => asked });
    engine.tryBegin(source);
    engine.updateHoverByPoint(50, 50);
    expect(engine.state()?.hover).toMatchObject({ accepted: true, insertIndex: shown ? 2 : 1 });
  } finally {
    host.destroy();
  }
});

it.each([
  [0, false],
  [undefined, false],
  [0, true],
] as const)(
  'reports a seam only for an arrival that stays visible (seam %s, shown %s)',
  (asked, shown) => {
    const store = build();
    store.unpin(asNodeId('head'));
    const source = asNodeId('p');
    const strategy: LayoutStrategy<unknown, string, unknown> = {
      ...anything,
      land: ({ state, store: landing }) => {
        landing.hideNode(source);
        if (shown) landing.showNode(source);
        return state;
      },
    };
    const host = new ContainerHost(store, Z2, new Map([['anything', strategy]]));
    try {
      const engine = new DragEngine(store);
      engine.addDropTarget(Z2, {
        bounds: () => SQUARE,
        getDropIntent: () => (asked === undefined ? undefined : { kind: 'insert', index: asked }),
      });
      engine.tryBegin(source);
      engine.updateHoverByPoint(50, 50);
      const hover = engine.state()?.hover;
      expect(hover?.accepted).toBe(true);
      expect(hover?.insertIndex).toBe(shown ? asked : undefined);
      expect(hover?.intent?.kind).toBe(shown ? 'insert' : undefined);
      expect(hover?.insertOrder).toBeUndefined();
      engine.drop();
      expect(store.truth.getNode(source)?.lifecycle.state).toBe(shown ? 'visible' : 'hidden');
      const order = store.truth.getNode(Z2)?.container?.childOrder;
      expect(asked === undefined ? order?.at(-1) : order?.[asked]).toBe(source);
    } finally {
      host.destroy();
    }
  },
);
