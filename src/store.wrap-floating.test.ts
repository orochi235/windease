import { describe, expect, it } from 'vitest';
import { createNode } from './constructors.js';
import { ContainerHost } from './container-host/index.js';
import { readFloatSizeRecord } from './layout/float-size-record.js';
import { FLOATING_DRAG_PREFIX, floatingStrategy } from './layout/floating.js';
import { gridStrategy } from './layout/grid/index.js';
import { asNodeId } from './node.js';
import { Store } from './store/index.js';
import { floatNode } from './tear.js';

describe('replacing a floating slot with a wrapper', () => {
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

      expect(store.getNodeTruth(root)?.container?.strategyId).toBe(again ? 'floats' : 'strip');
      expect(store.getContainerState(root)).toBeUndefined();
      expect(store.getParentTruth(target)?.id).toBe(wrapper);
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
      expect(readFloatSizeRecord(store.getPlacement(wrapper))).toBeUndefined();
      expect(store.getPlacement(pane)).not.toHaveProperty('floating');
      expect(readFloatSizeRecord(store.getPlacement(pane))).toBeUndefined();
      expect(store.getNodeTruth(pane)?.hints?.preferredSize).toEqual({ w: 120, h: 80 });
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
        expect(store.getNodeTruth(id)?.hints?.preferredSize).toEqual({ w: 120, h: 80 });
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
