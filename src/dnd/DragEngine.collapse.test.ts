import { describe, expect, it, vi } from 'vitest';
import { type CollapsePolicy, collapse } from '../collapse.js';
import { ContainerHost } from '../container-host/index.js';
import { asNodeId, createNode, type ScreenRectInput, Store, stripStrategy } from '../index.js';
import type { LayoutItem } from '../layout-types.js';
import { runTrial } from '../store/trial.js';
import { DragEngine } from './DragEngine/index.js';

const ROOT = asNodeId('root');
const SIDE = asNodeId('side');
const MAIN = asNodeId('main');
const DOC = asNodeId('doc');

const MAIN_RECT: ScreenRectInput = { x: 0, y: 0, z: 0, w: 400, h: 300 };
/** Where `side` sits when it is shut: a line down the left edge of `main`. */
const SHUT_RECT: ScreenRectInput = { x: 0, y: 0, z: 0, w: 0, h: 300 };

/** root ▸ [side (empty), main ▸ [doc]]. */
function scene(
  policy?: CollapsePolicy,
  sideConfig: Record<string, unknown> = {},
  sideRect = SHUT_RECT,
  rootStrategy = 'strip',
) {
  const store = new Store(policy ? { collapsePolicy: policy } : {});
  store.registerNode(
    createNode({ kind: 'zone', id: ROOT, container: { strategyId: rootStrategy, config: {} } }),
  );
  store.registerNode(
    createNode({
      kind: 'group',
      id: SIDE,
      parentId: ROOT,
      container: { strategyId: 'strip', config: sideConfig },
    }),
  );
  store.registerNode(
    createNode({
      kind: 'group',
      id: MAIN,
      parentId: ROOT,
      container: { strategyId: 'strip', config: {} },
    }),
  );
  store.registerNode(createNode({ kind: 'panel', focus: true, id: DOC, parentId: MAIN }));
  for (const id of [ROOT, SIDE, MAIN, DOC]) store.showNode(id);
  const engine = new DragEngine(store);
  engine.addDropTarget(MAIN, { bounds: () => MAIN_RECT });
  // Deeper than `main`, so it wins any point the two share.
  engine.addDropTarget(SIDE, { bounds: () => sideRect, depth: () => 1 });
  return { store, engine };
}

describe('DragEngine with a collapse policy', () => {
  it('describes no drag until one begins, and none once it ends', () => {
    const { engine } = scene(collapse());
    expect(engine.collapseDrag()).toBeNull();
    engine.tryBegin(DOC);
    expect(engine.collapseDrag()?.ids).toEqual([DOC]);
    engine.cancel();
    expect(engine.collapseDrag()).toBeNull();
  });

  it('describes one drag with one object, so a host can compare by identity', () => {
    const { engine } = scene(collapse());
    engine.tryBegin(DOC);
    const drag = engine.collapseDrag();
    engine.updateHoverByPoint(200, 100);
    expect(engine.collapseDrag()).toBe(drag);
  });

  it('keeps a saved accept callback tied to the drag whose IDs it describes', () => {
    const { engine, store } = scene(collapse(), { accepts: { kinds: ['panel'] } }, MAIN_RECT);
    const tool = asNodeId('tool');
    store.registerNode(createNode({ kind: 'tool', id: tool, parentId: MAIN }));
    store.showNode(tool);
    engine.tryBegin(DOC);
    const saved = engine.collapseDrag();
    engine.cancel();
    engine.tryBegin(tool);
    engine.updateHoverByPoint(20, 20);
    expect(engine.state()?.hover?.targetId).toBe(SIDE);

    expect(saved?.ids).toEqual([DOC]);
    expect(engine.collapseDrag()?.accepts(SIDE)).toBe(false);
    store.transact(() => {
      expect(saved?.accepts(SIDE)).toBe(true);
    });
    expect(saved?.accepts(SIDE)).toBe(true);
  });

  it('measures a retained drag independently of a later drag from the same parent', () => {
    const { engine, store } = scene(collapse(), {}, MAIN_RECT);
    const second = asNodeId('second');
    store.registerNode(createNode({ id: second, parentId: MAIN }));
    store.showNode(second);
    store.setHints(DOC, { sizing: { w: 'content' } });
    const host = new ContainerHost(store, MAIN, new Map([['strip', stripStrategy]]));
    try {
      host.setNaturalSize(DOC, { w: 40, h: 40 });
      engine.addDropTarget(SIDE, {
        bounds: () => MAIN_RECT,
        acceptPolicy: ({ items }) =>
          items.some((item) => item.id === DOC && item.natural?.w === 40),
      });
      const releaseFirst = engine.preferSourceMeasurements({
        source: DOC,
        parentId: MAIN,
        read: () => ({ w: 40, h: 40 }),
      });
      engine.tryBegin(DOC);
      const saved = engine.collapseDrag();
      expect(saved?.accepts(SIDE)).toBe(true);
      engine.cancel();
      releaseFirst();

      const readSecond = vi.fn(() => ({ w: 120, h: 40 }));
      const releaseSecond = engine.preferSourceMeasurements({
        source: second,
        parentId: MAIN,
        read: readSecond,
      });
      engine.tryBegin(second);
      try {
        expect(saved?.accepts(SIDE)).toBe(true);
        expect(readSecond).not.toHaveBeenCalled();
        expect(engine.splitWrapperId).toBeUndefined();
      } finally {
        engine.cancel();
        releaseSecond();
      }
    } finally {
      host.destroy();
    }
  });

  it('refuses a saved probe for a replacement with the same source ID', () => {
    const { engine, store } = scene(collapse(), {}, MAIN_RECT);
    engine.tryBegin(DOC);
    const saved = engine.collapseDrag();
    expect(saved?.accepts(SIDE)).toBe(true);
    store.unregisterNode(DOC);
    store.registerNode(createNode({ id: DOC, parentId: MAIN }));
    store.showNode(DOC);
    expect(saved?.accepts(SIDE)).toBe(false);
  });

  it('reuses ancestor layout until the collapse answer changes', () => {
    let held = false;
    const { engine, store } = scene(
      ({ id }) => (id === SIDE && held ? { extent: 30 } : null),
      {},
      MAIN_RECT,
    );
    const layout = vi.fn(stripStrategy.layout);
    const host = new ContainerHost(
      store,
      ROOT,
      new Map([['strip', { ...stripStrategy, layout } as never]]),
    );
    try {
      host.setViewport({ w: 400, h: 300 });
      engine.tryBegin(DOC, { x: 50, y: 50 });
      engine.sampleFrame();
      expect(layout).toHaveBeenCalled();
      layout.mockClear();
      for (let i = 0; i < 8; i++) engine.sampleFrame();
      expect(layout).not.toHaveBeenCalled();
      held = true;
      engine.sampleFrame();
      expect(layout).toHaveBeenCalled();
    } finally {
      engine.cancel();
      host.destroy();
    }
  });

  it('keeps detached probe answers only for the duration of the probe', () => {
    const { engine, store } = scene(collapse(), {}, MAIN_RECT);
    engine.tryBegin(DOC);
    const saved = engine.collapseDrag();
    engine.cancel();
    for (let i = 0; i < 5; i++) {
      const id = asNodeId(`temporary-${i}`);
      store.registerNode(createNode({ id, container: { strategyId: 'strip', config: {} } }));
      store.showNode(id);
      expect(saved?.accepts(id)).toBe(true);
      expect(runTrial(store, () => saved?.accepts(id))).toMatchObject({ ok: true, result: false });
      store.unregisterNode(id);
    }
    expect(saved?.accepts(SIDE)).toBe(true);
  });

  it('says whether a container would take the drag', () => {
    const { engine } = scene(collapse());
    engine.tryBegin(DOC);
    expect(engine.collapseDrag()?.accepts(SIDE)).toBe(true);
  });

  it('forgets a removed container probed without a drop registration', () => {
    const { engine, store } = scene(collapse());
    const tray = asNodeId('tray');
    store.registerNode(createNode({ id: tray, container: { strategyId: 'strip', config: {} } }));
    engine.tryBegin(DOC);
    engine.updateHoverByPoint(500, 500);
    const drag = engine.collapseDrag()!;
    expect(drag.accepts(tray)).toBe(true);

    store.unregisterNode(tray);
    expect(runTrial(store, () => drag.accepts(tray))).toMatchObject({ ok: true, result: false });
    engine.cancel();
  });

  it('says a container that refuses drops would not', () => {
    const { engine } = scene(collapse(), { accepts: false });
    engine.tryBegin(DOC);
    expect(engine.collapseDrag()?.accepts(SIDE)).toBe(false);
  });

  it('passes over a zero-width target even without a collapse policy', () => {
    const { engine } = scene();
    engine.tryBegin(DOC);
    engine.updateHoverByPoint(0, 100);
    expect(engine.state()?.hover?.targetId).toBe(MAIN);
  });

  it('passes over a container collapsed to nothing', () => {
    const { engine } = scene(collapse());
    engine.tryBegin(DOC);
    engine.updateHoverByPoint(0, 100);
    expect(engine.state()?.hover?.targetId).toBe(MAIN);
  });

  it('keeps a drop target reachable when its parent renders it at full size', () => {
    const { engine } = scene(collapse(), {}, { ...SHUT_RECT, w: 120 }, 'stack');
    engine.tryBegin(DOC);
    engine.updateHoverByPoint(60, 100);
    expect(engine.state()?.hover).toMatchObject({ targetId: SIDE, accepted: true });
  });

  it('hovers a container the policy opened for this drag', () => {
    const { engine } = scene(collapse({ dragTo: 200 }), {}, { ...SHUT_RECT, w: 200 });
    engine.tryBegin(DOC);
    engine.updateHoverByPoint(0, 100);
    expect(engine.state()?.hover?.targetId).toBe(SIDE);
  });
});

it('offers the active collapse drag when a neighboring tray affects capacity', () => {
  const { engine } = scene(collapse({ dragTo: 80 }));
  let seen: number | undefined;
  engine.addDropTarget(ROOT, {
    depth: () => 2,
    bounds: () => MAIN_RECT,
    acceptPolicy: ({ items }) => {
      seen = items.find(({ id }) => id === SIDE)?.collapse?.extent;
      return seen !== 80;
    },
  });
  engine.tryBegin(DOC);
  engine.updateHoverByPoint(200, 100);
  expect(seen).toBe(80);
  expect(engine.state()?.hover).toMatchObject({ targetId: ROOT, accepted: false });
});

it.each(['store', 'registration'] as const)(
  'refreshes a kept collapse verdict after a %s change',
  (kind) => {
    const { engine, store } = scene(collapse({ dragTo: 80 }));
    let seen: number | undefined;
    engine.addDropTarget(ROOT, {
      depth: () => 2,
      bounds: () => MAIN_RECT,
      acceptPolicy: ({ items }) => {
        seen = items.find(({ id }) => id === SIDE)?.collapse?.extent;
        return seen === 0;
      },
    });
    const side = engine.addDropTarget(SIDE, { bounds: () => SHUT_RECT });
    engine.tryBegin(DOC);
    expect(engine.collapseDrag()?.accepts(SIDE)).toBe(true);
    engine.updateHoverByPoint(200, 100);
    expect(seen).toBe(80);
    expect(engine.state()?.hover?.accepted).toBe(false);

    if (kind === 'store') store.updateContainerConfig(SIDE, { accepts: false });
    else side.update({ bounds: () => SHUT_RECT, acceptPolicy: () => false });
    engine.updateHoverByPoint(201, 100);

    expect(seen).toBe(0);
    expect(engine.state()?.hover?.accepted).toBe(true);
  },
);

it('refreshes a kept collapse verdict when a dependent target is remeasured', () => {
  const dependent = asNodeId('dependent');
  const { store, engine } = scene(({ id, drag }) =>
    id === SIDE ? { extent: drag?.accepts(dependent) ? 80 : 0 } : undefined,
  );
  store.registerNode(createNode({ id: dependent, container: { strategyId: 'strip', config: {} } }));
  const resident = asNodeId('resident');
  store.registerNode(
    createNode({ id: resident, parentId: dependent, hints: { sizing: { w: 'content' } } }),
  );
  store.showNode(resident);
  const strategy = {
    ...stripStrategy,
    canAccept: (items: readonly LayoutItem[]) =>
      (items.find(({ id }) => id === resident)?.natural?.w ?? Infinity) <= 50,
  };
  const host = new ContainerHost(store, dependent, new Map([['strip', strategy as never]]));
  try {
    host.setNaturalSize(resident, { w: 40, h: 40 });
    engine.addDropTarget(ROOT, {
      depth: () => 2,
      bounds: () => MAIN_RECT,
      acceptPolicy: ({ items }) => items.find(({ id }) => id === SIDE)?.collapse?.extent === 80,
    });
    engine.tryBegin(DOC);
    engine.updateHoverByPoint(200, 100);
    expect(engine.state()?.hover).toMatchObject({ targetId: ROOT, accepted: true });

    host.setNaturalSize(resident, { w: 100, h: 40 });
    engine.updateHoverByPoint(201, 100);
    expect(engine.state()?.hover).toMatchObject({ targetId: ROOT, accepted: false });
  } finally {
    host.destroy();
  }
});

it('publishes the landed seam after collapse-dependent admission settles', () => {
  const { store, engine } = scene(collapse({ dragTo: 80 }));
  store.setPinned(SIDE, 0);
  engine.addDropTarget(ROOT, {
    depth: () => 2,
    bounds: () => MAIN_RECT,
    getDropIntent: () => ({ kind: 'insert', index: 0 }),
    acceptPolicy: ({ items }) => items.find(({ id }) => id === SIDE)?.collapse?.extent === 80,
  });
  engine.tryBegin(DOC);
  engine.updateHoverByPoint(200, 100);
  expect(engine.state()?.hover).toMatchObject({
    accepted: true,
    insertIndex: 1,
    intent: { kind: 'insert', index: 1 },
  });
  expect(engine.previewOutcome?.reader.getNode(ROOT)?.container?.childOrder).toEqual([
    SIDE,
    DOC,
    MAIN,
  ]);
});

it('refreshes a collapse verdict after the pointer leaves a rejecting intent', () => {
  const { engine } = scene(collapse({ dragTo: 80 }));
  engine.addDropTarget(SIDE, {
    depth: () => 3,
    bounds: () => ({ ...MAIN_RECT, w: 100 }),
    getDropIntent: () => ({ kind: 'reject' }),
  });
  engine.addDropTarget(ROOT, {
    depth: () => 2,
    bounds: () => MAIN_RECT,
    acceptPolicy: ({ items }) => items.find(({ id }) => id === SIDE)?.collapse?.extent === 80,
  });
  engine.tryBegin(DOC);
  engine.updateHoverByPoint(50, 100);
  expect(engine.collapseDrag()?.accepts(SIDE)).toBe(false);
  engine.updateHoverByPoint(200, 100);
  expect(engine.state()?.hover).toMatchObject({ targetId: ROOT, accepted: true });
});

describe('a drop inside a host transaction', () => {
  /** `root` takes the pane only while `side` stands open for the drag. */
  function opening() {
    const made = scene(collapse({ dragTo: 80 }));
    const { store, engine } = made;
    engine.addDropTarget(ROOT, {
      depth: () => 2,
      bounds: () => MAIN_RECT,
      acceptPolicy: ({ items }) => items.find(({ id }) => id === SIDE)?.collapse?.extent === 80,
    });
    engine.tryBegin(DOC);
    engine.updateHoverByPoint(200, 100);
    expect(engine.state()?.hover).toMatchObject({ targetId: ROOT, accepted: true });
    return { store, engine };
  }

  it.each([false, true])('commits what the hover accepted (after another write: %s)', (writes) => {
    const { store, engine } = opening();
    store.transact(() => {
      if (writes) store.setMeta(MAIN, { edited: true });
      engine.drop();
    });
    expect(store.truth.getParent(DOC)?.id).toBe(ROOT);
  });

  it('judges the drop by what the transaction has already written', () => {
    const { store, engine } = opening();
    store.transact(() => {
      store.updateContainerConfig(SIDE, { accepts: false });
      engine.drop();
    });
    expect(store.truth.getParent(DOC)?.id).toBe(MAIN);
  });

  it('forgets answers taken inside a transaction that rolled back', () => {
    const { store, engine } = opening();
    expect(() =>
      store.transact(() => {
        store.updateContainerConfig(SIDE, { accepts: false });
        engine.updateHoverByPoint(201, 100);
        expect(engine.state()?.hover?.accepted).toBe(false);
        throw new Error('roll back');
      }),
    ).toThrow('roll back');
    // As many writes as the transaction made, leaving a different tree.
    store.updateContainerConfig(SIDE, { accepts: { max: 5 } });
    engine.updateHoverByPoint(202, 100);
    expect(engine.state()?.hover?.accepted).toBe(true);
    engine.drop();
    expect(store.truth.getParent(DOC)?.id).toBe(ROOT);
  });
});
