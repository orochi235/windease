import { describe, expect, it, vi } from 'vitest';
import { type CollapseDrag, type CollapsePolicy, collapse } from './collapse.js';
import { createNode } from './constructors.js';
import { ContainerHost } from './container-host/index.js';
import { focusHost } from './focus/strategy-visibility.js';
import { gridStrategy } from './layout/grid/index.js';
import { stripStrategy } from './layout/strip/index.js';
import { asNodeId, type Node } from './node.js';
import { runStrategyForContainer } from './run-strategy.js';
import { Store } from './store/index.js';
import { withDropOutcome } from './test-utils/drop-outcome.js';
import { FakeClock } from './test-utils/fake-clock.js';

const ROOT = asNodeId('root');
const SIDE = asNodeId('side');
const MAIN = asNodeId('main');
const TOOL = asNodeId('tool');
const DOC = asNodeId('doc');
const REGISTRY = new Map([['strip', stripStrategy as never]]);

/** root ▸ [side ▸ [tool], main ▸ [doc]], with `side` dragged to 240 wide. */
function scene(policy?: CollapsePolicy, options?: ConstructorParameters<typeof Store>[0]) {
  const store = new Store(policy ? { ...options, collapsePolicy: policy } : options);
  store.registerNode(
    createNode({
      kind: 'zone',
      id: ROOT,
      container: { strategyId: 'strip', config: { axis: 'x', fill: true } },
    }),
  );
  for (const id of [SIDE, MAIN]) {
    store.registerNode(
      createNode({
        kind: 'group',
        id,
        parentId: ROOT,
        container: { strategyId: 'strip', config: { axis: 'y', fill: true } },
      }),
    );
  }
  store.registerNode(createNode({ kind: 'panel', focus: true, id: TOOL, parentId: SIDE }));
  store.registerNode(createNode({ kind: 'panel', focus: true, id: DOC, parentId: MAIN }));
  for (const id of [ROOT, SIDE, MAIN, TOOL, DOC]) store.showNode(id);
  store.patchPlacement(SIDE, { size: { w: 240 } });
  const host = new ContainerHost(store, ROOT, REGISTRY);
  host.setViewport({ w: 1000, h: 600 });
  return { store, host };
}

const widths = (host: ContainerHost) => [
  host.layout().placements.get(SIDE)?.w,
  host.layout().placements.get(MAIN)?.w,
];

const dragging = (taken: boolean): CollapseDrag => ({ ids: [DOC], accepts: () => taken });

describe('ContainerHost with a collapse policy', () => {
  it('recalculates incumbent collapse geometry under a preview with no outcome', () => {
    const store = new Store({
      collapsePolicy: ({ id, parentId, getNode, drag }) => {
        if (id !== SIDE || !parentId || getNode(parentId)?.container?.childOrder.length !== 1)
          return null;
        return { extent: drag?.accepts(id) ? 70 : 20 };
      },
    });
    store.registerNode(
      createNode({
        id: ROOT,
        container: { strategyId: 'grid', config: { cols: 1, maxItems: 1 } },
      }),
    );
    store.registerNode(
      createNode({
        id: SIDE,
        parentId: ROOT,
        container: { strategyId: 'strip', config: {} },
      }),
    );
    store.showNode(ROOT);
    store.showNode(SIDE);
    const host = new ContainerHost(store, ROOT, new Map([['grid', gridStrategy as never]]));
    host.setViewport({ w: 100, h: 100 });
    host.setPreview({ insertId: DOC, cursor: { x: 0, y: 0 } });
    expect(host.layout().isPreview).toBe(false);
    expect(host.layout().placements.get(SIDE)?.w).toBe(20);
    host.setDrag(dragging(true));
    expect(host.layout().isPreview).toBe(false);
    expect(host.layout().placements.get(SIDE)?.w).toBe(70);
    host.destroy();
  });
  it('retries a rejected split when a projected pane collapses', () => {
    const wrapperId = asNodeId('split-preview');
    const { store, host } = scene(({ id, parentId, drag }) =>
      id === SIDE && parentId === wrapperId && drag?.accepts(id) ? { extent: 20 } : null,
    );
    store.moveNode(TOOL, MAIN);
    for (const id of [SIDE, DOC]) store.setHints(id, { preferredSize: { w: 100, h: 70 } });
    host.setViewport({ w: 300, h: 100 });
    host.setPreview({
      insertId: DOC,
      cursor: { x: 0, y: 0 },
      split: {
        ontoId: SIDE,
        wrapperId,
        edge: 'end',
        axis: 'y',
        config: { overflowMode: 'unplaced' },
      },
    });
    const refused = host.layout();
    expect(refused.isPreview).toBe(false);
    host.setDrag(dragging(false));
    expect(host.layout()).toBe(refused);
    host.setDrag(dragging(true));
    expect(host.layout().isPreview).toBe(true);
    host.destroy();
  });

  it('checks preview seams against the live row after a collapse answer changes', () => {
    let collapsed = false;
    const { store, host: original } = scene(({ id }) =>
      id === SIDE && collapsed ? { extent: 20 } : null,
    );
    store.moveNode(TOOL, MAIN);
    original.destroy();
    const other = asNodeId('other');
    store.registerNode(createNode({ id: other, container: { strategyId: 'strip', config: {} } }));
    store.moveNode(DOC, other);
    const strategy: typeof stripStrategy = {
      ...stripStrategy,
      layout(input) {
        const result = stripStrategy.layout(input);
        result.affordances = [
          {
            id: 'seam',
            kind: 'resize',
            rect: { x: 20, y: 0, w: 4, h: 100, z: 0 },
            affects: input.items.find(({ id }) => id === SIDE)?.collapse ? [MAIN] : [SIDE, MAIN],
          },
        ];
        return result;
      },
    };
    const host = new ContainerHost(store, ROOT, new Map([['strip', strategy as never]]));
    host.setViewport({ w: 400, h: 100 });
    const drag = dragging(true);
    host.setDrag(drag);
    host.setPreview({ insertId: DOC, insertIndex: 2, cursor: { x: 10, y: 10 } });
    expect(host.layout().affordances.map(({ affects }) => affects)).toEqual([[SIDE, MAIN]]);
    collapsed = true;
    host.setDrag(drag);
    expect(host.layout().affordances.map(({ affects }) => affects)).toEqual([[MAIN]]);
    host.destroy();
  });

  it('reattaches without the destroyed binding’s preview or drag', () => {
    const { store, host } = scene(collapse({ to: 24, dragTo: 140 }));
    store.moveNode(TOOL, MAIN);
    host.setDrag(dragging(true));
    host.setPreview(
      withDropOutcome(store, ROOT, { insertId: DOC, insertIndex: 1, cursor: { x: 100, y: 20 } }),
    );
    expect(host.layout().placements.has(DOC)).toBe(true);
    expect(widths(host)[0]).toBe(140);

    host.destroy();
    host.attach();

    expect(host.layout().placements.has(DOC)).toBe(false);
    expect(host.layout().isPreview).toBe(false);
    expect(widths(host)).toEqual([24, 976]);
    host.destroy();
  });

  it('previews an incoming empty group at the same collapsed extent as the drop', () => {
    const { store, host } = scene(collapse({ to: 24 }));
    const other = asNodeId('other');
    store.registerNode(createNode({ id: other, container: { strategyId: 'strip', config: {} } }));
    store.moveNode(TOOL, MAIN);
    store.moveNode(SIDE, other);
    host.setPreview(
      withDropOutcome(store, ROOT, { insertId: SIDE, insertIndex: 0, cursor: { x: 1, y: 1 } }),
    );
    expect(host.layout().placements.get(SIDE)?.w).toBe(24);

    store.moveNode(SIDE, ROOT, 0);
    host.setPreview(null);
    expect(host.layout().placements.get(SIDE)?.w).toBe(24);
  });
  it('recomputes an incoming empty group when the drag becomes acceptable', () => {
    const { store, host } = scene(collapse({ to: 0, dragTo: 40 }));
    const other = asNodeId('other');
    const sideTool = asNodeId('side-tool');
    store.registerNode(createNode({ id: other, container: { strategyId: 'strip', config: {} } }));
    store.registerNode(
      createNode({
        id: sideTool,
        container: { strategyId: 'strip', config: {} },
        parentId: other,
      }),
    );
    store.showNode(sideTool);
    host.setPreview(
      withDropOutcome(store, ROOT, { insertId: sideTool, insertIndex: 0, cursor: { x: 1, y: 1 } }),
    );
    host.setDrag(dragging(false));
    expect(host.layout().placements.get(sideTool)?.w).toBe(0);
    host.setDrag(dragging(true));
    expect(host.layout().placements.get(sideTool)?.w).toBe(40);
    host.destroy();
  });

  it.each(['built-in', 'parent-aware'])(
    'recomputes a promoted preview pane when the %s collapse policy would open it',
    (policy) => {
      const survivor = asNodeId('survivor');
      const basePolicy = collapse({ to: 0, dragTo: 40 });
      const parentAware: CollapsePolicy = (input) => {
        const order = input.getNode(ROOT)?.container?.childOrder;
        const seesDrop =
          order?.includes(TOOL) &&
          order.includes(survivor) &&
          input.getNode(SIDE) === undefined &&
          input.getNode(survivor)?.membership?.parentId === ROOT;
        return seesDrop ? basePolicy(input) : { extent: 0 };
      };
      const { store, host } = scene(policy === 'built-in' ? basePolicy : parentAware);
      store.registerNode(
        createNode({
          id: survivor,
          parentId: SIDE,
          container: { strategyId: 'strip', config: {} },
        }),
      );
      store.showNode(survivor);
      store.setAutoUnsplit(SIDE, true);
      host.setPreview(
        withDropOutcome(store, ROOT, { insertId: TOOL, insertIndex: 1, cursor: { x: 500, y: 1 } }),
      );
      const drag = (accepted: boolean) => ({
        ids: [TOOL],
        accepts: (id: typeof survivor) => id === survivor && accepted,
      });
      host.setDrag(drag(false));

      expect(host.layout().placements.get(SIDE)?.w).toBe(0);
      host.setDrag(drag(true));
      expect(host.layout().placements.get(SIDE)?.w).toBe(40);
      host.destroy();
    },
  );

  it('recomputes a promoted pane the host’s filter names only by its dissolved group', () => {
    const { store } = scene(collapse({ to: 0, dragTo: 40 }));
    const survivor = asNodeId('survivor');
    store.registerNode(
      createNode({ id: survivor, parentId: SIDE, container: { strategyId: 'strip', config: {} } }),
    );
    store.showNode(survivor);
    store.setAutoUnsplit(SIDE, true);
    const host = new ContainerHost(store, ROOT, REGISTRY, {
      includeChild: ({ id }) => id !== survivor,
    });
    host.setViewport({ w: 1000, h: 600 });
    host.setPreview(
      withDropOutcome(store, ROOT, { insertId: TOOL, insertIndex: 1, cursor: { x: 500, y: 1 } }),
    );
    const drag = (accepted: boolean) => ({
      ids: [TOOL],
      accepts: (id: typeof survivor) => id === survivor && accepted,
    });
    host.setDrag(drag(false));
    expect(host.layout().placements.get(SIDE)?.w).toBe(0);
    host.setDrag(drag(true));
    expect(host.layout().placements.get(SIDE)?.w).toBe(40);
    host.destroy();
  });

  it('draws a promoted survivor’s new hints from the next outcome', () => {
    const { store, host } = scene();
    const survivor = asNodeId('survivor');
    store.registerNode(createNode({ id: survivor, parentId: SIDE }));
    store.showNode(survivor);
    store.setAutoUnsplit(SIDE, true);
    const request = { insertId: TOOL, insertIndex: 1, cursor: { x: 500, y: 1 } };
    host.setPreview(withDropOutcome(store, ROOT, request));

    expect(host.layout().placements.get(SIDE)?.turn).toBeUndefined();
    store.setHints(survivor, { turn: 90 });
    host.setPreview(withDropOutcome(store, ROOT, request));

    expect(host.layout().placements.get(SIDE)?.turn?.deg).toBe(90);
    host.destroy();
  });

  it('leaves an empty child at its extent with no policy', () => {
    const { store, host } = scene();
    store.moveNode(TOOL, MAIN);
    expect(widths(host)).toEqual([240, 760]);
  });

  it('collapses a child when its last pane leaves, and restores it on return', () => {
    const { store, host } = scene(collapse());
    expect(widths(host)).toEqual([240, 760]);

    store.moveNode(TOOL, MAIN);
    expect(widths(host)).toEqual([0, 1000]);
    expect(store.getNode(SIDE)?.membership?.placement?.size).toEqual({ w: 240 });

    store.moveNode(TOOL, SIDE);
    expect(widths(host)).toEqual([240, 760]);
  });

  it.each([
    ['is hidden', (store: Store) => store.hideNode(TOOL)],
    ['is destroyed', (store: Store) => store.unregisterNode(TOOL)],
  ])('collapses a child when its last pane %s', (_, leave) => {
    const { store, host } = scene(collapse({ to: 24 }));
    host.layout();
    leave(store);
    expect(widths(host)).toEqual([24, 976]);
  });

  it('tells a listener that already read the layout', () => {
    const { store, host } = scene(collapse());
    host.layout();
    let told = 0;
    host.subscribe(() => told++);
    store.moveNode(TOOL, MAIN);
    expect(told).toBeGreaterThan(0);
  });

  it('opens a collapsed child while a drag it would take is in flight', () => {
    const { store, host } = scene(collapse({ dragTo: 200 }));
    store.moveNode(TOOL, MAIN);
    expect(widths(host)).toEqual([0, 1000]);

    host.setDrag(dragging(true));
    expect(widths(host)).toEqual([200, 800]);

    host.setDrag(null);
    expect(widths(host)).toEqual([0, 1000]);
  });

  it('stays shut for a drag the child would refuse', () => {
    const { store, host } = scene(collapse({ dragTo: 200 }));
    store.moveNode(TOOL, MAIN);
    host.setDrag(dragging(false));
    expect(widths(host)).toEqual([0, 1000]);
  });

  it('does not re-run the layout for a drag that changes no answer', () => {
    const { host } = scene(collapse({ dragTo: 200 }));
    const before = host.layout();
    host.setDrag(dragging(true));
    expect(host.layout()).toBe(before);
  });

  it('distinguishes collapse states for IDs containing the former cache delimiters', () => {
    const store = new Store({ collapsePolicy: collapse({ dragTo: 50 }) });
    const children = ['a', 'b', 'a:0;b'].map(asNodeId);
    const container = { strategyId: 'strip', config: { fill: true } };
    store.registerNode(createNode({ id: ROOT, container }));
    for (const id of children) {
      store.registerNode(createNode({ id, parentId: ROOT, container }));
      store.showNode(id);
    }
    const host = new ContainerHost(store, ROOT, REGISTRY);
    host.setViewport({ w: 300, h: 100 });
    host.setDrag({ ids: [DOC], accepts: (id) => id === children[2] });
    expect(children.map((id) => host.layout().placements.get(id)?.w)).toEqual([0, 0, 50]);
    host.setDrag({ ids: [DOC], accepts: (id) => id !== children[2] });
    expect(children.map((id) => host.layout().placements.get(id)?.w)).toEqual([50, 50, 0]);
    host.destroy();
  });

  it('draws no seam against a collapsed child', () => {
    const { store, host } = scene(collapse({ to: 24 }));
    expect(host.layout().affordances).toHaveLength(1);
    store.moveNode(TOOL, MAIN);
    expect(host.layout().affordances).toHaveLength(0);
  });
});

describe('an empty child judged by what draws it', () => {
  const nothing = () => false;
  const draw = (store: Store, includeChild?: (node: Node) => boolean) =>
    runStrategyForContainer(
      store,
      SIDE,
      { w: 240, h: 600 },
      stripStrategy,
      undefined as never,
      undefined,
      undefined,
      undefined,
      undefined,
      includeChild,
    );

  it('collapses when the host that showed its pane detaches and another remains', () => {
    const { store, host } = scene(collapse());
    const shows = new ContainerHost(store, SIDE, REGISTRY);
    const hides = new ContainerHost(store, SIDE, REGISTRY, { includeChild: nothing });
    expect(widths(host)).toEqual([240, 760]);
    shows.destroy();
    expect(widths(host)).toEqual([0, 1000]);
    hides.destroy();
  });

  it('collapses when a headless draw filters its pane out, telling a listener once', () => {
    const { store, host } = scene(collapse());
    draw(store);
    expect(widths(host)).toEqual([240, 760]);
    let told = 0;
    host.subscribe(() => told++);
    draw(store, nothing);
    expect(widths(host)).toEqual([0, 1000]);
    draw(store, nothing);
    expect(told).toBe(1);
    draw(store);
    expect(widths(host)).toEqual([240, 760]);
  });

  it('opens again when the headless draw is rolled back', async () => {
    const { store, host } = scene(collapse());
    draw(store);
    expect(widths(host)).toEqual([240, 760]);
    const inTransaction: boolean[] = [];
    let open = false;
    host.subscribe(() => inTransaction.push(open));
    expect(() =>
      store.transact(() => {
        open = true;
        try {
          draw(store, nothing);
          expect(widths(host)).toEqual([0, 1000]);
          throw new Error('back out');
        } finally {
          open = false;
        }
      }),
    ).toThrow('back out');
    expect(widths(host)).toEqual([240, 760]);
    await Promise.resolve();
    expect(inTransaction).not.toContain(true);
    expect(inTransaction.length).toBeGreaterThan(0);
  });

  it('collapses when its only host lacks its strategy, unless another host has it', () => {
    const { store, host } = scene(collapse());
    expect(widths(host)).toEqual([240, 760]);
    const lacks = new ContainerHost(store, SIDE, new Map());
    expect(widths(host)).toEqual([0, 1000]);
    const has = new ContainerHost(store, SIDE, REGISTRY);
    expect(widths(host)).toEqual([240, 760]);
    lacks.destroy();
    store.setStrategy(SIDE, 'missing');
    expect(widths(host)).toEqual([0, 1000]);
    has.destroy();
  });

  it('keeps a flow child open, which CSS draws without a strategy', () => {
    const { store, host } = scene(collapse());
    store.setHints(SIDE, { render: 'flow' });
    const side = new ContainerHost(store, SIDE, new Map());
    expect(widths(host)).toEqual([240, 760]);
    side.destroy();
  });
});

it('continues notifying enclosing hosts when a subscriber throws during attach and detach', () => {
  const { store, host } = scene(collapse());
  const sibling = new ContainerHost(store, ROOT, REGISTRY);
  sibling.setViewport({ w: 1000, h: 600 });
  expect(widths(host)).toEqual([240, 760]);
  expect(widths(sibling)).toEqual([240, 760]);
  const off = host.subscribe(() => {
    throw new Error('observer failed');
  });
  const child = new ContainerHost(store, SIDE, REGISTRY, { includeChild: () => false });
  expect(widths(sibling)).toEqual([0, 1000]);
  child.destroy();
  off();
  sibling.destroy();
  host.destroy();
});

it('rechecks a drawn child when its final host leaves', () => {
  const { store, host } = scene(collapse());
  const child = new ContainerHost(store, SIDE, REGISTRY);
  runStrategyForContainer(
    store,
    SIDE,
    { w: 240, h: 600 },
    stripStrategy,
    undefined as never,
    undefined,
    undefined,
    undefined,
    undefined,
    () => false,
  );
  expect(widths(host)).toEqual([240, 760]);
  child.destroy();
  expect(widths(host)).toEqual([0, 1000]);
  host.destroy();
});

it('keeps a failed headless draw out of enclosing layout subscriptions', () => {
  const { store, host } = scene(collapse());
  const widthsSeen: Array<Array<number | undefined>> = [];
  expect(widths(host)).toEqual([240, 760]);
  host.subscribe(() => widthsSeen.push(widths(host)));
  const failing = {
    ...stripStrategy,
    layout() {
      throw new Error('draw failed');
    },
  };
  expect(() =>
    runStrategyForContainer(
      store,
      SIDE,
      { w: 240, h: 600 },
      failing,
      undefined as never,
      undefined,
      undefined,
      undefined,
      undefined,
      () => false,
    ),
  ).toThrow('draw failed');
  expect(widths(host)).toEqual([240, 760]);
  expect(widthsSeen).toEqual([]);
  host.destroy();
});

it.each(['meta', 'hints', 'config', 'placement'] as const)(
  'refreshes collapse policy reads of unrelated %s during store events',
  (input) => {
    const settings = asNodeId('settings');
    const outside = asNodeId('outside');
    const { store, host } = scene(({ id, getNode }) => {
      if (id !== SIDE) return null;
      const node = getNode(settings);
      const wide =
        node?.meta?.title === 'wide' ||
        node?.hints?.minSize?.w === 80 ||
        (node?.container?.config as { wide?: boolean } | undefined)?.wide ||
        node?.membership?.placement.wide;
      return { extent: wide ? 80 : 20 };
    });
    store.registerNode(createNode({ id: outside, container: { strategyId: 'strip', config: {} } }));
    store.registerNode(
      createNode({
        id: settings,
        parentId: outside,
        container: { strategyId: 'strip', config: {} },
      }),
    );
    store.hideNode(TOOL);
    expect(widths(host)[0]).toBe(20);
    const read = vi.fn(() => widths(host)[0]);
    const events = {
      meta: 'node.metaChanged',
      hints: 'node.hintsChanged',
      config: 'container.configChanged',
      placement: 'node.placementChanged',
    } as const;
    store.events.on(events[input], read);
    const write = () => {
      if (input === 'meta') store.setMeta(settings, { title: 'wide' });
      else if (input === 'hints') store.setHints(settings, { minSize: { w: 80, h: 0 } });
      else if (input === 'config') store.updateContainerConfig(settings, { wide: true });
      else store.patchPlacement(settings, { wide: true });
    };
    expect(() =>
      store.transact(() => {
        write();
        throw new Error('rollback');
      }),
    ).toThrow('rollback');
    expect(widths(host)[0]).toBe(20);
    expect(read).not.toHaveBeenCalled();
    write();
    expect(read).toHaveReturnedWith(80);
    expect(widths(host)[0]).toBe(80);
    const stable = host.layout();
    store.setMeta(settings, { ...(input === 'meta' ? { title: 'wide' } : {}), icon: 'settings' });
    expect(host.layout()).toBe(stable);
    host.destroy();
  },
);

it('reads published collapse inputs during an unrelated node’s publication', () => {
  const settings = asNodeId('settings');
  const { store, host } = scene(
    ({ id, getNode }) =>
      id === SIDE ? { extent: getNode(settings)?.meta?.title === 'wide' ? 80 : 20 } : null,
    { throttle: { notifyMs: 100 }, clock: new FakeClock() },
  );
  store.registerNode(createNode({ id: settings }));
  store.hideNode(TOOL);
  store.flushNow();
  expect(widths(host)[0]).toBe(20);
  const seen: (number | undefined)[] = [];
  store.events.on('throttle.published', ({ id }) => {
    if (id === settings) seen.push(widths(host)[0]);
  });
  store.setMeta(settings, { title: 'wide' });
  expect(widths(host)[0]).toBe(20);
  store.flushNow();
  expect(seen).toEqual([80]);
  host.destroy();
});

it('holds input notifications for a collapse that is rolled back', () => {
  const { store, host } = scene(collapse({ to: 24 }));
  const original = widths(host);
  const seen: (number | undefined)[][] = [];
  const stop = focusHost(store, ROOT)!.watchInputs(() => seen.push(widths(host)));
  try {
    expect(() =>
      store.transact(() => {
        store.hideNode(TOOL);
        expect(widths(host)[0]).toBe(24);
        expect(seen).toEqual([]);
        throw new Error('rollback collapse');
      }),
    ).toThrow('rollback collapse');
    expect(widths(host)).toEqual(original);
    expect(seen).toEqual([original]);
  } finally {
    stop();
    host.destroy();
  }
});
