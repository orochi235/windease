import { describe, expect, it } from 'vitest';
import { createNode } from './constructors.js';
import { ContainerHost } from './container-host/index.js';
import { wraps } from './dnd/DragEngine/tree.js';
import { dropStack } from './dnd/structuralDrop.js';
import { readFloatSizeRecord } from './layout/float-size-record.js';
import { FLOATING_DRAG_PREFIX, floatingStrategy } from './layout/floating.js';
import { gridStrategy } from './layout/grid/index.js';
import { stackStrategy } from './layout/stack.js';
import type { LayoutStrategy } from './layout-types.js';
import { asNodeId } from './node.js';
import { Store } from './store/index.js';
import { floatNode } from './tear.js';
import { FakeClock } from './test-utils/fake-clock.js';
import { recordEvents } from './test-utils/record-events.js';

describe('replacing a floating slot with a wrapper', () => {
  it.each(['store', 'drop'] as const)(
    'stacks a floating target in its own slot through %s',
    (path) => {
      const store = new Store();
      const parent = asNodeId('parent');
      const outside = asNodeId('outside');
      const tiled = asNodeId('tiled');
      const target = asNodeId('target');
      const source = asNodeId('source');
      const wrapper = asNodeId('wrapper');
      store.registerNode(
        createNode({ id: parent, container: { strategyId: 'floating-tabs', config: {} } }),
      );
      store.registerNode(
        createNode({ id: outside, container: { strategyId: 'grid', config: {} } }),
      );
      store.registerNode(createNode({ id: tiled, parentId: parent }));
      store.registerNode(
        createNode({ id: target, parentId: parent, placement: { floating: true } }),
      );
      store.registerNode(createNode({ id: source, parentId: outside }));
      for (const id of [parent, outside, tiled, target, source]) store.showNode(id);
      const host = new ContainerHost(
        store,
        parent,
        new Map([['floating-tabs', floatingStrategy(stackStrategy) as never]]),
      );
      host.setViewport({ w: 400, h: 300 });
      try {
        expect(wraps({ store }, { kind: 'stack', ontoId: target })).toBe(true);
        if (path === 'drop') dropStack(store, source, target, wrapper, undefined);
        else store.stackNodes(source, target, { id: wrapper });
        expect(store.getContainerView(parent)?.childOrder).toEqual([tiled, wrapper]);
        expect(store.getContainerView(wrapper)?.childOrder).toEqual([target, source]);
        expect(store.getPlacement(wrapper).floating).toBe(true);
      } finally {
        host.destroy();
      }
    },
  );
  it('checks restored docked hints before admitting a strict split', () => {
    const store = new Store();
    const floats = asNodeId('floats');
    const grid = asNodeId('grid');
    const source = asNodeId('source');
    const target = asNodeId('target');
    const wrapper = asNodeId('wrapper');
    store.registerNode(createNode({ id: floats, container: { strategyId: 'floats', config: {} } }));
    store.registerNode(createNode({ id: grid, container: { strategyId: 'grid', config: {} } }));
    store.registerNode(
      createNode({
        id: source,
        parentId: floats,
        hints: { preferredSize: { w: 180, h: 80 } },
      }),
    );
    store.registerNode(
      createNode({
        id: target,
        parentId: grid,
        hints: { preferredSize: { w: 140, h: 80 } },
      }),
    );
    store.showNode(source);
    store.showNode(target);
    floatNode(store, floatingStrategy(gridStrategy) as never, source, floats, {
      at: { x: 0, y: 0 },
      size: { w: 80, h: 80 },
    });

    expect(() =>
      store.splitInto(source, target, {
        id: wrapper,
        axis: 'x',
        edge: 'end',
        config: { overflowMode: 'unplaced' },
        strict: { size: { w: 240, h: 120 } },
      }),
    ).toThrow(expect.objectContaining({ code: 'no-space' }));
    expect(store.truth.getParent(source)?.id).toBe(floats);
    expect(store.truth.getNode(source)?.hints?.preferredSize).toEqual({ w: 80, h: 80 });
    expect(store.truth.getNode(wrapper)).toBeUndefined();
  });

  it.each(['stack', 'splitInto', 'split'] as const)(
    'undoes the whole %s when replacing its float slot throws',
    (kind) => {
      const store = new Store();
      const root = asNodeId('root');
      const source = asNodeId('source');
      const target = asNodeId('target');
      const wrapper = asNodeId('wrapper');
      store.registerNode(createNode({ id: root, container: { strategyId: 'floats', config: {} } }));
      store.registerNode(createNode({ id: source, parentId: root }));
      store.registerNode(createNode({ id: target, parentId: root, placement: { floating: true } }));
      store.showNode(source);
      store.showNode(target);
      const strategy = floatingStrategy(gridStrategy);
      const hook = strategy.float!;
      const host = new ContainerHost(
        store,
        root,
        new Map([
          [
            'floats',
            {
              ...strategy,
              float: {
                ...hook,
                replace: () => {
                  throw new Error('unsupported slot');
                },
              },
            } as never,
          ],
        ]),
      );
      host.setViewport({ w: 400, h: 300 });
      const wrap = () => {
        if (kind === 'stack') store.stackNodes(source, target, { id: wrapper });
        else if (kind === 'splitInto')
          store.splitInto(source, target, { id: wrapper, axis: 'x', edge: 'end' });
        else store.split(target, { direction: 'x', groupId: wrapper, newIds: [asNodeId('new')] });
      };

      const rec = recordEvents(store, 'transaction.begin', 'node.registered');
      expect(wrap).toThrow('unsupported slot');
      expect(rec.log).toEqual([]);
      expect(store.truth.getNode(wrapper)).toBeUndefined();
      expect(store.truth.getChildren(root).map(({ id }) => id)).toEqual([source, target]);
      host.destroy();
    },
  );

  it.each([
    ['split', false],
    ['split', true],
    ['stack', false],
    ['stack', true],
  ] as const)(
    'discards prepared %s float state after a strategy change (returns: %s)',
    (kind, again) => {
      const store = new Store();
      const root = asNodeId('root');
      const source = asNodeId('source');
      const target = asNodeId('target');
      const wrapper = asNodeId('wrapper');
      store.registerNode(createNode({ id: root, container: { strategyId: 'floats', config: {} } }));
      store.registerNode(createNode({ id: source, parentId: root }));
      store.registerNode(
        createNode({
          id: target,
          parentId: root,
          placement: { floating: true },
          hints: { preferredSize: { w: 120, h: 80 } },
        }),
      );
      store.showNode(source);
      store.showNode(target);
      const host = new ContainerHost(
        store,
        root,
        new Map([['floats', floatingStrategy(gridStrategy) as never]]),
      );
      host.setViewport({ w: 600, h: 500 });
      expect(host.layout().placements.has(target)).toBe(true);
      expect(store.getContainerState(root)).toBeUndefined();
      store.events.on('node.registered', ({ id }) => {
        if (id !== wrapper) return;
        store.setStrategy(root, 'strip');
        if (again) store.setStrategy(root, 'floats');
      });

      if (kind === 'split')
        store.splitInto(source, target, { id: wrapper, axis: 'x', edge: 'start' });
      else store.stackNodes(source, target, { id: wrapper });

      expect(store.truth.getNode(root)?.container?.strategyId).toBe(again ? 'floats' : 'strip');
      expect(store.getContainerState(root)).toBeUndefined();
      expect(store.truth.getParent(target)?.id).toBe(wrapper);
      host.destroy();
    },
  );

  it('keeps the dragged floating slot when splitting a pane in place', () => {
    const store = new Store();
    const root = asNodeId('root');
    const pane = asNodeId('pane');
    const wrapper = asNodeId('wrapper');
    const strategy = floatingStrategy(gridStrategy) as never;
    store.registerNode(createNode({ id: root, container: { strategyId: 'floats', config: {} } }));
    store.registerNode(
      createNode({ id: pane, parentId: root, hints: { preferredSize: { w: 120, h: 80 } } }),
    );
    store.showNode(pane);
    floatNode(store, strategy, pane, root, { at: { x: 5, y: 10 }, size: { w: 240, h: 160 } });

    const host = new ContainerHost(store, root, new Map([['floats', strategy]]));
    try {
      host.setViewport({ w: 600, h: 500 });
      host.dispatchAffordance({
        affordanceId: `${FLOATING_DRAG_PREFIX}${pane}`,
        kind: 'drag',
        payload: { dx: 130, dy: 85 },
      });
      expect(host.layout().placements.get(pane)).toMatchObject({ x: 135, y: 95, w: 240, h: 160 });

      store.split(pane, { direction: 'y', groupId: wrapper, newIds: [asNodeId('other')] });

      expect(host.layout().placements.get(wrapper)).toMatchObject({
        x: 135,
        y: 95,
        w: 240,
        h: 160,
      });
      expect(store.getContainerState(root)).not.toHaveProperty(['at', pane]);
      expect(readFloatSizeRecord(store.getPlacement(wrapper))).toMatchObject({
        record: { wrote: { w: 240, h: 160 }, prior: { w: 120, h: 80 } },
      });
      expect(store.getPlacement(pane)).not.toHaveProperty('floating');
      expect(readFloatSizeRecord(store.getPlacement(pane))).toBeUndefined();
      expect(store.truth.getNode(pane)?.hints?.preferredSize).toEqual({ w: 120, h: 80 });
    } finally {
      host.destroy();
    }
  });
  it('returns a floating wrapper’s dragged position to its sole surviving child', () => {
    const store = new Store();
    const root = asNodeId('root');
    const pane = asNodeId('pane');
    const wrapper = asNodeId('wrapper');
    const sibling = asNodeId('sibling');
    const strategy = floatingStrategy(gridStrategy) as never;
    store.registerNode(createNode({ id: root, container: { strategyId: 'floats', config: {} } }));
    store.registerNode(createNode({ id: pane, parentId: root }));
    store.showNode(pane);
    const host = new ContainerHost(store, root, new Map([['floats', strategy]]));
    try {
      host.setViewport({ w: 600, h: 500 });
      floatNode(store, strategy, pane, root, { at: { x: 145, y: 95 }, size: { w: 240, h: 160 } });
      store.split(pane, { direction: 'y', groupId: wrapper, newIds: [sibling] });
      expect(host.layout().placements.get(wrapper)).toMatchObject({ x: 145, y: 95 });
      store.unregisterNode(sibling);
      store.unsplit(wrapper);
      expect(host.layout().placements.get(pane)).toMatchObject({ x: 145, y: 95 });
      expect(store.getContainerState(root)).not.toHaveProperty(['at', wrapper]);
    } finally {
      host.destroy();
    }
  });

  it.each(['stack', 'split'] as const)(
    'keeps a floated pane’s slot when wrapping with %s',
    (kind) => {
      const store = new Store();
      const root = asNodeId('root');
      const source = asNodeId('source');
      const target = asNodeId('target');
      const wrapper = asNodeId('wrapper');
      const strategy = floatingStrategy(gridStrategy) as never;
      const screen = { w: 600, h: 500 };
      store.registerNode(createNode({ id: root, container: { strategyId: 'floats', config: {} } }));
      for (const id of [source, target]) {
        store.registerNode(
          createNode({ id, parentId: root, hints: { preferredSize: { w: 120, h: 80 } } }),
        );
        store.showNode(id);
      }
      floatNode(store, strategy, source, root, { at: { x: 5, y: 10 }, size: { w: 140, h: 90 } });
      floatNode(store, strategy, target, root, { at: { x: 135, y: 95 }, size: { w: 240, h: 160 } });

      if (kind === 'stack') store.stackNodes(source, target, { id: wrapper });
      else store.splitInto(source, target, { id: wrapper, axis: 'x', edge: 'start' });

      // A direct Store wrap can retain the strategy slot before any host is mounted.
      expect(store.getContainerState(root)).toMatchObject({
        at: { [wrapper]: { x: 135, y: 95, anchor: null } },
      });
      expect(store.getContainerState(root)).not.toHaveProperty(['at', target]);
      expect(store.getContainerState(root)).not.toHaveProperty(['at', source]);
      for (const id of [source, target]) {
        expect(store.getPlacement(id)).not.toHaveProperty('floating');
        expect(readFloatSizeRecord(store.getPlacement(id))).toBeUndefined();
        expect(store.truth.getNode(id)?.hints?.preferredSize).toEqual({ w: 120, h: 80 });
      }

      const host = new ContainerHost(store, root, new Map([['floats', strategy]]));
      host.setViewport(screen);
      try {
        expect(host.layout().placements.get(wrapper)).toMatchObject({
          x: 135,
          y: 95,
          w: 240,
          h: 160,
        });
      } finally {
        host.destroy();
      }
    },
  );

  it('inherits a live host’s anchored slot through the next viewport resize', () => {
    const store = new Store();
    const root = asNodeId('root');
    const source = asNodeId('source');
    const target = asNodeId('target');
    const wrapper = asNodeId('wrapper');
    const strategy = floatingStrategy(gridStrategy) as never;
    store.registerNode(createNode({ id: root, container: { strategyId: 'floats', config: {} } }));
    store.registerNode(createNode({ id: source, parentId: root }));
    store.registerNode(
      createNode({
        id: target,
        parentId: root,
        placement: { floating: true },
        hints: { preferredSize: { w: 240, h: 160 } },
      }),
    );
    store.showNode(source);
    store.showNode(target);
    store.setContainerState(root, { at: { [target]: { x: 0, y: 0, anchor: 'top-right' } } });

    const host = new ContainerHost(store, root, new Map([['floats', strategy]]));
    try {
      host.setViewport({ w: 500, h: 300 });
      const prior = host.layout().placements.get(target);
      expect(prior?.w).toBe(240);
      store.splitInto(source, target, { id: wrapper, axis: 'x', edge: 'start' });

      expect(host.layout().placements.get(wrapper)).toEqual(prior);
      host.setViewport({ w: 600, h: 300 });
      expect(host.layout().placements.get(wrapper)?.x).toBe(prior!.x + 100);
    } finally {
      host.destroy();
    }
  });
});

describe('custom floating wrapper planning', () => {
  const root = asNodeId('root');
  const outside = asNodeId('outside');
  const target = asNodeId('target');
  const source = asNodeId('source');
  const wrapper = asNodeId('wrapper');
  const size = { w: 100, h: 80 };
  const point = { x: 35, y: 21 };

  function setup(store = new Store()) {
    store.registerNode(createNode({ id: root, container: { strategyId: 'custom', config: {} } }));
    store.registerNode(createNode({ id: outside, container: { strategyId: 'grid', config: {} } }));
    store.registerNode(createNode({ id: source, parentId: outside }));
    store.registerNode(
      createNode({
        id: target,
        parentId: root,
        container: { strategyId: 'grid', config: {} },
        hints: { preferredSize: size },
      }),
    );
    store.showNode(source);
    store.showNode(target);
    return store;
  }

  it('moves a float slot owned solely by strategy state to the wrapper', () => {
    type Positions = Record<string, typeof point>;
    const store = setup();
    const strategy: LayoutStrategy<Positions> = {
      name: 'custom',
      initialState: () => ({}),
      layout: ({ state }) => ({
        placements: new Map(
          Object.entries(state).map(([id, at]) => [id, { ...at, ...size, z: 0 }]),
        ),
        affordances: [],
      }),
      float: {
        keys: [],
        place: ({ id, at: { x, y }, state }) => ({
          placement: {},
          state: { ...state, [id]: { x, y } },
        }),
        release: ({ id, state }) => {
          if (!Object.hasOwn(state, id)) return state;
          const { [id]: _departed, ...next } = state;
          return next;
        },
      },
    };
    const host = new ContainerHost(store, root, new Map([['custom', strategy as never]]));
    host.setViewport({ w: 400, h: 300 });
    floatNode(store, strategy as never, target, root, { at: point });
    expect(store.getPlacement(target)).toEqual({});
    expect(store.getContainerState(root)).toEqual({ [target]: point });

    store.stackNodes(source, target, { id: wrapper });

    expect(store.getContainerState(root)).toEqual({ [wrapper]: point });
    host.destroy();
  });

  it('passes truth collapse to replacement even while the new child is still unpublished', () => {
    const store = setup(
      new Store({
        clock: new FakeClock(),
        throttle: { dwell: { lifecycle: 100 } },
        collapsePolicy: () => ({ extent: 20 }),
      }),
    );
    const child = asNodeId('child');
    store.registerNode(createNode({ id: child, parentId: target }));
    store.flushNow();
    store.showNode(child);
    expect(store.getNode(child)?.lifecycle.state).toBe('mounted');
    expect(store.truth.getNode(child)?.lifecycle.state).toBe('visible');
    const seen: unknown[] = [];
    const strategy: LayoutStrategy<unknown> = {
      name: 'custom',
      layout: () => ({ placements: new Map(), affordances: [] }),
      float: {
        keys: [],
        place: () => ({ placement: {} }),
        replace: ({ incumbent }) => {
          seen.push(incumbent.collapse);
          return undefined;
        },
      },
    };
    const host = new ContainerHost(store, root, new Map([['custom', strategy]]));
    store.stackNodes(source, target, { id: wrapper });

    expect(seen).toEqual([undefined]);
    host.destroy();
  });

  it('refuses a reserved float cleanup key before registering the wrapper', () => {
    const store = setup();
    store.setPinned(target, 0);
    const strategy: LayoutStrategy<unknown> = {
      name: 'custom',
      layout: () => ({ placements: new Map(), affordances: [] }),
      float: { keys: ['pinned'], place: () => ({ placement: {} }) },
    };
    const host = new ContainerHost(store, root, new Map([['custom', strategy]]));
    expect(() => store.stackNodes(source, target, { id: wrapper })).toThrow(
      expect.objectContaining({ code: 'pinned-reserved' }),
    );
    expect(store.truth.getNode(wrapper)).toBeUndefined();
    expect(store.truth.getParent(source)?.id).toBe(outside);
    expect(store.getPinnedIndex(target)).toBe(0);
    host.destroy();
  });

  it('discards the last float hook when its detached strategy is reinstalled', () => {
    const store = setup();
    const strategy = floatingStrategy(gridStrategy);
    const host = new ContainerHost(store, root, new Map([['custom', strategy as never]]));
    floatNode(store, strategy as never, target, root, { at: point, size });
    host.destroy();
    store.setStrategy(root, 'grid');
    store.setStrategy(root, 'custom');

    store.stackNodes(source, target, { id: wrapper });

    expect(store.getContainerState(root)).toBeUndefined();
    expect(store.truth.getParent(target)?.id).toBe(wrapper);
  });
});
