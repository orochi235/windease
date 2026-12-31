import { describe, expect, it, vi } from 'vitest';
import { ContainerHost } from '../container-host/index.js';
import {
  asNodeId,
  createNode,
  desktopStrategy,
  floatingStrategy,
  gridStrategy,
  Store,
  stackStrategy,
  stripStrategy,
} from '../index.js';
import { readFloatSizeRecord } from '../layout/float-size-record.js';
import type { LayoutItem, LayoutStrategy } from '../layout-types.js';
import { applyMove } from '../move.js';
import type { NodeId } from '../node.js';
import { runStrategyForContainer } from '../run-strategy.js';
import { coreOf } from '../store/core.js';
import { recordTrialInputOnce } from '../store/trial.js';
import { floatNode, naturalSizeFromHosts } from '../tear.js';
import { checkReparentPolicy } from './DragEngine/accept/check.js';
import { DragEngine } from './DragEngine/index.js';

const bounds = { x: 0, y: 0, z: 0, w: 200, h: 200 };
const zone = asNodeId('zone');
const other = asNodeId('other');
const pane = asNodeId('pane');
const onto = asNodeId('onto');

function setup(strategyId = 'strip') {
  const store = new Store();
  for (const id of [zone, other]) {
    store.registerNode(createNode({ id, container: { strategyId, config: {} } }));
  }
  for (const [id, parentId] of [
    [pane, other],
    [onto, zone],
  ] as const) {
    store.registerNode(createNode({ id, parentId }));
    store.showNode(id);
  }
  return store;
}

describe('live drop admission', () => {
  it('counts a visible incumbent before a landing hook hides it', () => {
    const store = setup();
    store.updateContainerConfig(zone, { accepts: { max: 0 } });
    const host = new ContainerHost(
      store,
      zone,
      new Map([
        [
          'strip',
          {
            ...stripStrategy,
            land: ({ state }: Parameters<NonNullable<typeof stripStrategy.land>>[0]) => {
              store.hideNode(onto);
              return state;
            },
          } as never,
        ],
      ]),
      { includeChild: (child) => child.lifecycle.state === 'visible' },
    );
    const engine = new DragEngine(store);
    engine.addDropTarget(zone, { bounds: () => bounds });
    engine.tryBegin(pane);
    engine.updateHoverByPoint(50, 50);
    expect(engine.state()?.hover?.accepted).toBe(true);
    engine.drop();
    expect(store.truth.getParent(pane)?.id).toBe(zone);
    expect(store.truth.getNode(onto)?.lifecycle.state).toBe('hidden');
    host.destroy();
  });

  it('counts from the tree left by the release resolver', () => {
    const store = setup();
    store.updateContainerConfig(zone, { accepts: { max: 0 } });
    let resolveRelease = false;
    const host = new ContainerHost(
      store,
      zone,
      new Map([
        [
          'strip',
          {
            ...stripStrategy,
            land: ({ state }: Parameters<NonNullable<typeof stripStrategy.land>>[0]) => {
              store.hideNode(onto);
              return state;
            },
          } as never,
        ],
      ]),
    );
    const engine = new DragEngine(store);
    engine.addDropTarget(zone, {
      bounds: () => bounds,
      getInsertionIndex: () => {
        if (resolveRelease && coreOf(store).transaction) store.hideNode(onto);
        return 0;
      },
    });
    engine.tryBegin(pane);
    engine.updateHoverByPoint(50, 50);
    expect(engine.state()?.hover?.accepted).toBe(true);
    resolveRelease = true;
    engine.drop();
    expect(store.truth.getParent(pane)?.id).toBe(other);
    host.destroy();
  });

  it('publishes changed placement from a tracked landing input at rest', () => {
    const store = setup();
    let col = 1;
    const host = new ContainerHost(
      store,
      zone,
      new Map([
        [
          'strip',
          {
            ...stripStrategy,
            land: ({ state }: Parameters<NonNullable<typeof stripStrategy.land>>[0]) => {
              const measured = col;
              recordTrialInputOnce(store, 'test-column', () => () => col === measured);
              store.patchPlacement(pane, { cell: { row: 0, col: measured } });
              return state;
            },
          } as never,
        ],
      ]),
    );
    const engine = new DragEngine(store);
    const notify = vi.fn();
    engine.subscribe(notify);
    engine.addDropTarget(zone, { bounds: () => bounds });
    expect(engine.tryBegin(pane)).toBe(true);
    engine.updateHoverByPoint(50, 50);
    engine.sampleFrame();
    expect(engine.previewOutcome?.reader.getNode(pane)?.membership?.placement.cell).toEqual({
      row: 0,
      col: 1,
    });

    notify.mockClear();
    col = 2;
    engine.sampleFrame();
    expect(notify).toHaveBeenCalledOnce();
    expect(engine.previewOutcome?.reader.getNode(pane)?.membership?.placement.cell).toEqual({
      row: 0,
      col: 2,
    });
    engine.sampleFrame();
    expect(notify).toHaveBeenCalledOnce();
    engine.drop();
    expect(store.getPlacement(pane).cell).toEqual({ row: 0, col: 2 });
    host.destroy();
  });

  it('uses the source measurement after the pane leaves a surviving parent', () => {
    const store = setup();
    store.setHints(pane, { sizing: { w: 'content' } });
    const engine = new DragEngine(store, {
      naturalSizeOf: (parent, id) =>
        store.truth.getParent(id)?.id === parent && id === pane ? { w: 160, h: 40 } : undefined,
    });
    engine.addDropTarget(zone, {
      bounds: () => bounds,
      acceptPolicy: ({ items }) => (items.find(({ id }) => id === pane)?.natural?.w ?? 0) <= 100,
    });
    expect(engine.tryBegin(pane)).toBe(true);
    engine.updateHoverByPoint(50, 50);
    expect(engine.state()?.hover?.accepted).toBe(false);
    engine.drop({ x: 50, y: 50 });
    expect(store.truth.getParent(pane)?.id).toBe(other);
  });

  it('keeps the policy of the layer present before an insert', () => {
    const store = setup();
    store.moveNode(onto, other);
    const engine = new DragEngine(store);
    const refuse = vi.fn(() => false);
    engine.addDropTarget(zone, { bounds: () => bounds });
    engine.addDropTarget(zone, {
      bounds: () => bounds,
      present: () => store.truth.getChildren(zone).length === 0,
      acceptPolicy: refuse,
    });
    expect(engine.tryBegin(pane)).toBe(true);
    engine.updateHoverByPoint(50, 50);
    expect(engine.state()?.hover?.accepted).toBe(false);
    expect(refuse).toHaveBeenCalled();
    engine.drop({ x: 50, y: 50 });
    expect(store.truth.getParent(pane)?.id).toBe(other);
  });

  it('refuses a replacement source while the replacing transaction is open', () => {
    const store = setup();
    const engine = new DragEngine(store);
    engine.addDropTarget(zone, { bounds: () => bounds });
    expect(engine.tryBegin(pane)).toBe(true);
    store.transact(() => {
      store.unregisterNode(pane);
      store.registerNode(createNode({ id: pane, parentId: other }));
      store.showNode(pane);
      engine.updateHoverByPoint(50, 50);
      expect(engine.state()?.hover?.accepted).toBe(false);
    });
    expect(store.truth.getParent(pane)?.id).toBe(other);
  });

  it.each(['different target', 'different intent', 'outside'] as const)(
    'finishes an insert before a listener samples a point over %s',
    (change) => {
      const store = setup();
      const engine = new DragEngine(store);
      const second = asNodeId('second');
      store.registerNode(
        createNode({ id: second, container: { strategyId: 'strip', config: {} } }),
      );
      engine.addDropTarget(second, { bounds: () => ({ ...bounds, x: 250 }) });
      engine.addDropTarget(zone, {
        bounds: () => bounds,
        getInsertionIndex: ({ x }) => (x < 100 ? 0 : 1),
      });
      const newX = change === 'different target' ? 300 : change === 'different intent' ? 150 : 500;
      store.events.on('transaction.begin', ({ label }) => {
        if (label === 'moveNode') engine.updateHoverByPoint(newX, 50);
      });
      engine.tryBegin(pane);
      engine.drop({ x: 50, y: 50 });

      expect(store.getContainerView(zone)?.childOrder).toEqual([pane, onto]);
      expect(engine.state()).toBeNull();
    },
  );

  it.each(['stack', 'split'] as const)(
    'does not let a stale %s intent follow its pane outside the hovered branch',
    (kind) => {
      const store = setup();
      const engine = new DragEngine(store);
      const foreign = asNodeId('foreign');
      store.registerNode(
        createNode({ id: foreign, container: { strategyId: 'strip', config: {} } }),
      );
      engine.addDropTarget(zone, {
        bounds: () => bounds,
        getDropIntent: () =>
          kind === 'stack'
            ? { kind, ontoId: onto }
            : { kind, ontoId: onto, axis: 'x', edge: 'start' },
      });
      engine.tryBegin(pane);
      engine.updateHoverByPoint(50, 50);
      expect(engine.state()?.hover?.accepted).toBe(true);
      store.moveNode(onto, foreign);
      engine.drop();

      expect(store.truth.getParent(onto)?.id).toBe(foreign);
      expect(store.truth.getParent(pane)?.id).toBe(other);
    },
  );

  it('honors an earlier controlled-order owner after the most recent one unmounts', () => {
    const store = setup();
    const engine = new DragEngine(store);
    engine.addDropTarget(zone, { bounds: () => bounds });
    const previous = vi.fn();
    const latest = vi.fn();
    const removePrevious = engine.registerOrderControl(zone, previous);
    const removeLatest = engine.registerOrderControl(zone, latest);
    removeLatest();
    removeLatest();
    engine.tryBegin(pane);
    engine.drop({ x: 50, y: 50 });

    expect(previous).toHaveBeenCalledOnce();
    expect(latest).not.toHaveBeenCalled();
    expect(store.truth.getParent(pane)?.id).toBe(other);
    removePrevious();
  });

  it('returns false when a begin subscriber cancels the drag', () => {
    const engine = new DragEngine(setup());
    engine.subscribe((state) => {
      if (state) engine.cancel();
    });

    expect(engine.tryBegin(pane)).toBe(false);
    expect(engine.state()).toBeNull();
  });

  it('docks a float into a new stack whose inner config enables tear', () => {
    const store = setup('custom-float');
    const strategy = floatingStrategy(stripStrategy);
    const stackStrategyWrapped = floatingStrategy(stackStrategy);
    const engine = new DragEngine(store, {
      getStrategy: (id) =>
        (id === 'custom-float'
          ? strategy
          : id === 'stack'
            ? stackStrategyWrapped
            : undefined) as never,
      stackConfig: { inner: { tear: 'float' } },
    });
    store.patchPlacement(pane, { floating: true });
    engine.addDropTarget(zone, {
      bounds: () => bounds,
      getDropIntent: () => ({ kind: 'stack', ontoId: onto }),
    });
    engine.tryBegin(pane);
    engine.updateHoverByPoint(50, 50);
    expect(engine.state()?.hover?.accepted).toBe(true);
    engine.drop();

    expect(store.truth.getParent(pane)?.container?.childOrder).toEqual([onto, pane]);
    expect(store.getPlacement(pane)).toEqual({});
  });

  it('stacks a tiled source before a transaction listener changes its placement', () => {
    const store = setup('floating-strip');
    const strategy = floatingStrategy(stripStrategy);
    const engine = new DragEngine(store, {
      getStrategy: () => strategy as never,
      stackConfig: { tear: 'float' },
    });
    engine.addDropTarget(zone, {
      bounds: () => bounds,
      getDropIntent: () => ({ kind: 'stack', ontoId: onto }),
    });
    store.events.on('transaction.begin', ({ label }) => {
      if (label === 'stackDrop') store.patchPlacement(pane, { floating: true });
    });
    engine.tryBegin(pane);
    engine.updateHoverByPoint(50, 50);
    expect(engine.state()?.hover?.accepted).toBe(true);
    engine.drop();

    const stack = store.truth.getParent(pane);
    expect(stack?.container?.childOrder).toEqual([onto, pane]);
    expect(stack?.membership?.parentId).toBe(zone);
    expect(store.getPlacement(pane)).toEqual({ floating: true });
  });

  it.each(['tear', 'wrapped tear', 'cell', 'flow'] as const)(
    'checks whether a %s can dissolve its destination after pruning the source stack',
    (kind) => {
      const store = new Store();
      const root = asNodeId('root');
      const stack = asNodeId('stack');
      const tears = kind === 'tear' || kind === 'wrapped tear';
      const wrapped = kind === 'wrapped tear';
      const strategyId = tears ? 'desktop' : 'grid';
      const strategies = {
        desktop: desktopStrategy(),
        grid: gridStrategy,
        stack: wrapped ? floatingStrategy(stackStrategy) : stackStrategy,
      };
      store.registerNode(createNode({ id: root, container: { strategyId: 'strip', config: {} } }));
      store.registerNode(
        createNode({
          id: zone,
          parentId: root,
          container: { strategyId, config: {}, autoUnsplit: true },
        }),
      );
      store.registerNode(
        createNode({
          id: stack,
          parentId: zone,
          container: {
            strategyId: 'stack',
            config: wrapped ? { inner: { tear: 'float' } } : tears ? { tear: 'float' } : {},
            autoPrune: true,
          },
        }),
      );
      store.registerNode(createNode({ id: pane, parentId: stack }));
      for (const id of [root, zone, stack, pane]) store.showNode(id);
      const engine = new DragEngine(store, {
        getStrategy: (id) => strategies[id as keyof typeof strategies] as never,
      });
      engine.addDropTarget(zone, {
        bounds: () => bounds,
        ...(kind === 'cell'
          ? { getDropIntent: () => ({ kind: 'cell' as const, cell: { col: 1, row: 0 } }) }
          : kind === 'flow'
            ? {
                getDropIntent: () => ({
                  kind: 'cell' as const,
                  cell: { col: 1, row: 0, flowBefore: stack },
                }),
              }
            : {}),
      });

      engine.tryBegin(pane);
      engine.updateHoverByPoint(100, 50);
      expect(engine.state()?.hover).toMatchObject({
        targetId: zone,
        accepted: kind === 'flow',
        ...(tears ? { tear: true } : { intent: { kind: 'cell' } }),
      });
      engine.drop();

      expect(store.truth.getParent(pane)?.id).toBe(kind === 'flow' ? root : stack);
      expect(store.truth.getParent(zone)?.id).toBe(kind === 'flow' ? undefined : root);
    },
  );

  it.each(['accept', 'policy', 'strategy', 'kinds', 'replaced slot'] as const)(
    'uses the original keyboard insert admission after dissolution (%s)',
    (verdict) => {
      // The pane takes the slot of the group it empties, so a full destination still has room.
      const admitted = verdict === 'accept' || verdict === 'replaced slot';
      const store = setup();
      const destination = asNodeId('destination');
      const source = asNodeId('source');
      store.registerNode(
        createNode({
          id: destination,
          parentId: zone,
          container: {
            strategyId: 'probe',
            config: {
              accepts: {
                max: verdict === 'replaced slot' ? 0 : 1,
                ...(verdict === 'kinds' ? { kinds: ['other'] } : {}),
              },
            },
            autoUnsplit: true,
          },
        }),
      );
      store.registerNode(
        createNode({
          id: source,
          parentId: destination,
          container: { strategyId: 'strip', config: {}, autoPrune: true },
        }),
      );
      store.moveNode(pane, source);
      store.setContainerState(destination, { ready: true });
      store.showNode(destination);
      store.showNode(source);
      const canAccept = vi.fn(
        (items: readonly LayoutItem[], _options: unknown, context: { state: unknown }) => {
          expect(items.map(({ id }) => id)).toEqual([pane]);
          expect(context.state).toEqual({ ready: true });
          return verdict !== 'strategy';
        },
      );
      const strategy = { ...stripStrategy, canAccept };
      const policy = vi.fn(({ items }: { items: readonly LayoutItem[] }) => {
        expect(items.map(({ id }) => id)).toEqual([pane]);
        return false;
      });
      const acceptPolicy = verdict === 'policy' ? policy : undefined;
      const strategies = new Map([['probe', strategy as never]]);
      const world = {
        store,
        getStrategy: (id: string) => strategies.get(id),
        naturalSizeOf: undefined,
        orderControlFor: () => undefined,
      };

      expect(checkReparentPolicy(world, pane, destination, 0, () => acceptPolicy)).toEqual(
        admitted ? { parentId: zone, at: 1 } : undefined,
      );
      applyMove(
        store,
        {
          kind: 'reparent',
          id: pane,
          fromParentId: source,
          parentId: destination,
          at: 0,
        },
        { strategies, acceptPolicyFor: () => acceptPolicy },
      );

      expect(store.truth.getParent(pane)?.id).toBe(admitted ? zone : source);
      expect(verdict === 'policy' ? policy : canAccept).toHaveBeenCalledTimes(
        verdict === 'kinds' ? 0 : 2,
      );
    },
  );

  it('evaluates collapse against destination membership after adding the arrival', () => {
    const rail = asNodeId('rail');
    const store = new Store({
      collapsePolicy: ({ id, parentId, getNode }) => {
        if (
          id === rail &&
          parentId === zone &&
          getNode(zone)?.container?.childOrder.includes(pane) &&
          getNode(pane)?.membership?.parentId === zone &&
          !getNode(other)?.container?.childOrder.includes(pane)
        )
          return { extent: 12 };
      },
    });
    for (const id of [zone, other]) {
      store.registerNode(createNode({ id, container: { config: {}, strategyId: 'strip' } }));
    }
    store.registerNode(
      createNode({ id: rail, parentId: zone, container: { config: {}, strategyId: 'strip' } }),
    );
    store.registerNode(createNode({ id: pane, parentId: other }));
    for (const id of [zone, other, rail, pane]) store.showNode(id);
    const engine = new DragEngine(store);
    engine.addDropTarget(zone, {
      bounds: () => bounds,
      acceptPolicy: ({ items }) => items.find(({ id }) => id === rail)?.collapse?.extent === 12,
    });

    engine.tryBegin(pane);
    engine.updateHoverByPoint(100, 50);
    expect(engine.state()?.hover?.accepted).toBe(true);
    engine.drop();

    expect(store.truth.getParent(pane)?.id).toBe(zone);
  });

  it.each([false, true])(
    'finishes an insert before its target is removed (replaced: %s)',
    (replace) => {
      const store = setup();
      const engine = new DragEngine(store);
      const target = { bounds: () => bounds };
      const dispose = engine.addDropTarget(zone, target);
      store.events.on('transaction.begin', ({ label }) => {
        if (label !== 'moveNode') return;
        dispose();
        if (replace) engine.addDropTarget(zone, target);
      });

      engine.tryBegin(pane);
      engine.drop({ x: 100, y: 50 });

      expect(store.getContainerView(zone)?.childOrder).toEqual([onto, pane]);
    },
  );

  it.each(['moveNode', 'stackDrop', 'splitDrop'] as const)(
    'finishes a %s before a transaction listener closes the target',
    (label) => {
      const store = setup();
      const engine = new DragEngine(store);
      engine.addDropTarget(zone, {
        bounds: () => bounds,
        getDropIntent: () =>
          label === 'stackDrop'
            ? { kind: 'stack', ontoId: onto }
            : label === 'splitDrop'
              ? { kind: 'split', ontoId: onto, axis: 'x', edge: 'start' }
              : undefined,
      });
      const began: string[] = [];
      store.events.on('transaction.begin', (event) => {
        if (event.label !== label) return;
        began.push(label);
        store.updateContainerConfig(zone, { accepts: false });
      });

      engine.tryBegin(pane);
      engine.updateHoverByPoint(100, 50);
      expect(engine.state()?.hover?.accepted).toBe(true);
      engine.drop();

      expect(began).toEqual([label]);
      const parent = store.truth.getParent(pane);
      const order = label === 'splitDrop' ? [pane, onto] : [onto, pane];
      expect(parent?.container?.childOrder).toEqual(order);
      if (label !== 'moveNode') expect(parent?.membership?.parentId).toBe(zone);
      else expect(parent?.id).toBe(zone);
      expect(store.getContainerView(zone)?.config).toEqual({ accepts: false });
    },
  );

  it('checks strategy admission for an implicit append in the same parent', () => {
    const store = setup();
    store.moveNode(pane, zone, 0);
    const strategy = { ...gridStrategy, canAccept: vi.fn((items) => items[0]?.id === pane) };
    const engine = new DragEngine(store, { getStrategy: () => strategy as never });
    engine.addDropTarget(zone, { bounds: () => bounds });
    engine.tryBegin(pane);
    engine.updateHoverByPoint(100, 70);
    expect(engine.state()?.hover?.accepted).toBe(false);
    expect(strategy.canAccept).toHaveBeenCalledOnce();
    engine.drop();
    expect(store.getContainerView(zone)?.childOrder).toEqual([pane, onto]);
  });

  it('checks a redirected hover policy even when the hovered group dissolves', () => {
    const store = setup();
    const nested = asNodeId('nested');
    const outer = asNodeId('outer');
    store.registerNode(
      createNode({
        id: outer,
        parentId: zone,
        container: { strategyId: 'strip', config: { marker: true }, autoUnsplit: true },
      }),
    );
    store.registerNode(
      createNode({ id: nested, parentId: outer, container: { strategyId: 'strip', config: {} } }),
    );
    store.moveNode(pane, outer);
    store.moveNode(onto, nested);
    store.showNode(outer);
    store.showNode(nested);
    const engine = new DragEngine(store);
    const acceptPolicy = vi.fn(({ options }) => options.marker === true);
    engine.addDropTarget(outer, {
      bounds: () => bounds,
      getDropIntent: () => ({ kind: 'stack', ontoId: onto }),
      acceptPolicy,
    });
    engine.tryBegin(pane);
    engine.updateHoverByPoint(100, 50);
    expect(engine.state()?.hover?.accepted).toBe(true);
    engine.drop();

    expect(acceptPolicy).toHaveBeenCalled();
    expect(store.truth.getNode(outer)).toBeUndefined();
    expect(store.truth.getParent(nested)?.id).toBe(zone);
  });

  it.each([
    ['filtered out', true],
    ['laid out', false],
  ])('counts a resident %s toward accepts.max as the layout does', (_name, filtered) => {
    const store = setup();
    store.updateContainerConfig(zone, { accepts: { max: 1 } });
    const host = new ContainerHost(store, zone, new Map([['strip', stripStrategy as never]]), {
      includeChild: ({ id }) => !(filtered && id === onto),
    });
    const engine = new DragEngine(store);
    engine.addDropTarget(zone, { bounds: () => bounds });
    engine.tryBegin(pane);
    engine.drop({ x: 50, y: 50 });
    expect(store.truth.getParent(pane)?.id).toBe(filtered ? zone : other);
    host.destroy();
  });

  it('runs the strategy of a destination dissolved by an insert', () => {
    const store = setup();
    const destination = asNodeId('destination');
    const source = asNodeId('source');
    store.registerNode(
      createNode({
        id: destination,
        parentId: zone,
        container: {
          strategyId: 'probe',
          config: { accepts: { max: 1 } },
          autoUnsplit: true,
        },
      }),
    );
    store.registerNode(
      createNode({
        id: source,
        parentId: destination,
        container: { strategyId: 'strip', config: {}, autoPrune: true },
      }),
    );
    store.moveNode(pane, source);
    store.patchPlacement(pane, { cell: { col: 1, row: 0 }, marker: 'arrival' });
    store.patchPlacement(destination, { marker: 'wrapper' });
    store.setContainerState(destination, { ready: true });
    store.showNode(destination);
    store.showNode(source);
    const canAccept = vi.fn(
      (items: readonly LayoutItem[], _options: unknown, context: { state: unknown }) => {
        expect(items).toMatchObject([{ id: pane, placement: { marker: 'arrival' } }]);
        expect(items[0]?.placement).not.toHaveProperty('cell');
        expect(context.state).toEqual({ ready: true });
        expect(store.truth.getNode(destination)).toBeUndefined();
        return false;
      },
    );
    const engine = new DragEngine(store, {
      getStrategy: (id) => (id === 'probe' ? { ...stripStrategy, canAccept } : undefined) as never,
    });
    engine.addDropTarget(destination, { bounds: () => bounds });
    engine.tryBegin(pane);
    engine.updateHoverByPoint(100, 50);
    expect(engine.state()?.hover?.accepted).toBe(false);
    expect(canAccept).toHaveBeenCalled();
    expect(store.truth.getParent(pane)?.id).toBe(source);
  });

  it('uses mounted child filters and measurements in a headless pointer drag', () => {
    const store = setup('grid');
    const utility = asNodeId('utility');
    store.registerNode(createNode({ id: utility, parentId: zone }));
    store.showNode(utility);
    store.setHints(pane, { sizing: { w: 'content' } });
    const strategy = {
      ...gridStrategy,
      canAccept: vi.fn(
        (items: readonly LayoutItem[]) =>
          items.length === 2 && items.some((item) => item.natural?.w === 50),
      ),
    };
    const sourceHost = new ContainerHost(store, other, new Map([['grid', gridStrategy as never]]));
    let showUtility = false;
    const targetHost = new ContainerHost(store, zone, new Map([['grid', strategy as never]]), {
      includeChild: ({ id }) => showUtility || id !== utility,
    });
    try {
      sourceHost.setNaturalSize(pane, { w: 50, h: 10 });
      const engine = new DragEngine(store);
      engine.addDropTarget(zone, { bounds: () => bounds });
      engine.tryBegin(pane);
      engine.updateHoverByPoint(100, 50);
      expect(engine.state()?.hover?.accepted).toBe(true);
      expect(strategy.canAccept).toHaveBeenCalledOnce();
      showUtility = true;
      engine.updateHoverByPoint(100, 50);
      expect(engine.state()?.hover?.accepted).toBe(false);
    } finally {
      sourceHost.destroy();
      targetHost.destroy();
    }
  });

  it('retries admission when the destination mounts the same strategy during hover', () => {
    const store = setup();
    const land = vi.fn();
    const strategy = { ...stripStrategy, land };
    const engine = new DragEngine(store, { getStrategy: () => strategy as never });
    engine.addDropTarget(zone, { bounds: () => bounds });
    engine.tryBegin(pane);
    engine.updateHoverByPoint(100, 50);
    expect(engine.state()?.hover?.accepted).toBe(true);
    expect(land).not.toHaveBeenCalled();

    const host = new ContainerHost(store, zone, new Map([['strip', strategy as never]]));
    try {
      host.setViewport({ w: 500, h: 300 });
      engine.updateHoverByPoint(100, 50);
      expect(engine.state()?.hover?.accepted).toBe(true);
      expect(land).toHaveBeenCalledOnce();
    } finally {
      host.destroy();
    }
  });

  it('asks again after a headless redraw changes what is in the row, and only then', () => {
    const store = setup();
    const utility = asNodeId('utility');
    store.registerNode(createNode({ id: utility, parentId: zone }));
    store.showNode(utility);
    const canAccept = vi.fn((items: readonly LayoutItem[]) => items.length <= 2);
    const strategy = { ...stripStrategy, canAccept };
    const draw = (hidden: NodeId | undefined, x: number) =>
      runStrategyForContainer(
        store,
        zone,
        { w: 500, h: 300 },
        strategy as LayoutStrategy<unknown, string, unknown>,
        { drawn: true },
        undefined,
        undefined,
        { x, y: 0 },
        undefined,
        ({ id }) => id !== hidden,
      );
    draw(undefined, 0);
    const engine = new DragEngine(store);
    engine.addDropTarget(zone, { bounds: () => bounds });
    engine.tryBegin(pane);
    const accepted = () => {
      engine.updateHoverByPoint(100, 50);
      return engine.state()?.hover?.accepted;
    };
    expect(accepted()).toBe(false);
    draw(utility, 0);
    expect(accepted()).toBe(true);

    canAccept.mockClear();
    for (const x of [10, 20]) {
      draw(utility, x);
      expect(accepted()).toBe(true);
    }
    expect(canAccept).not.toHaveBeenCalled();
    engine.drop();
    expect(store.truth.getParent(pane)?.id).toBe(zone);
  });

  it('asks again after a group inside the destination mounts with other limits', () => {
    const store = setup();
    const group = asNodeId('group');
    store.registerNode(
      createNode({ id: group, parentId: zone, container: { strategyId: 'sized', config: {} } }),
    );
    store.showNode(group);
    const mount = (w: number) =>
      new ContainerHost(
        store,
        group,
        new Map([['sized', { ...stripStrategy, limits: () => ({ min: { w } }) } as never]]),
      );
    let host = mount(100);
    const engine = new DragEngine(store);
    engine.addDropTarget(zone, {
      bounds: () => bounds,
      acceptPolicy: ({ items }) =>
        items.reduce((sum, { hints }) => sum + ((hints?.minSize as { w?: number })?.w ?? 0), 0) <=
        200,
    });
    engine.tryBegin(pane);
    engine.updateHoverByPoint(100, 50);
    expect(engine.state()?.hover?.accepted).toBe(true);

    host.destroy();
    host = mount(300);
    engine.updateHoverByPoint(100, 50);
    expect(engine.state()?.hover?.accepted).toBe(false);
    host.destroy();
  });

  it('measures the survivor of a keyboard departure in its original host', () => {
    const store = setup();
    const source = asNodeId('source');
    store.registerNode(
      createNode({
        id: source,
        parentId: zone,
        container: { strategyId: 'strip', config: {}, autoUnsplit: true },
      }),
    );
    store.moveNode(pane, source);
    store.moveNode(onto, source);
    store.showNode(source);
    store.setHints(onto, { sizing: { w: 'content' } });
    const host = new ContainerHost(store, source, new Map([['strip', stripStrategy as never]]));
    try {
      host.setNaturalSize(onto, { w: 50, h: 10 });
      const naturalSizeOf = (parent: NodeId, id: NodeId) => naturalSizeFromHosts(store, parent, id);
      expect(
        checkReparentPolicy(
          { store, naturalSizeOf, getStrategy: undefined, orderControlFor: () => undefined },
          pane,
          zone,
          1,
          () =>
            ({ items }) =>
              items.find((item) => item.id === onto)?.natural?.w === 50,
        ),
      ).toEqual({ parentId: zone, at: 1 });
    } finally {
      host.destroy();
    }
  });

  it('checks the size a headless layout gave a pane whose group the drop prunes', () => {
    const store = setup();
    const group = asNodeId('group');
    store.registerNode(
      createNode({
        id: group,
        parentId: other,
        container: { strategyId: 'strip', config: {}, autoPrune: true },
      }),
    );
    store.showNode(group);
    store.moveNode(pane, group);
    store.setHints(pane, { sizing: { w: 'content' } });
    const draw = (w: number) =>
      runStrategyForContainer(
        store,
        group,
        { w: 200, h: 200 },
        stripStrategy,
        undefined,
        undefined,
        new Map([[pane, { w, h: 10 }]]),
      );
    const seen = vi.fn();
    const engine = new DragEngine(store);
    engine.addDropTarget(zone, {
      bounds: () => bounds,
      getInsertionIndex: () => 0,
      acceptPolicy: ({ items }) => {
        const w = items.find((item) => item.id === pane)?.natural?.w;
        seen(w);
        return w !== undefined && w <= 100;
      },
    });
    draw(150);
    engine.tryBegin(pane);
    engine.updateHoverByPoint(50, 50);
    expect(engine.state()?.hover?.accepted).toBe(false);
    draw(50);
    engine.updateHoverByPoint(60, 50);
    expect(engine.state()?.hover?.accepted).toBe(true);
    engine.drop({ x: 60, y: 50 });
    expect(store.getContainerView(zone)?.childOrder).toEqual([pane, onto]);
    expect(store.truth.getNode(group)).toBeUndefined();
    expect(seen).not.toHaveBeenCalledWith(undefined);
  });

  it('rejects a redirected hover locked by the wrapper ID callback', () => {
    const store = setup();
    const nested = asNodeId('nested');
    store.registerNode(
      createNode({ id: nested, parentId: zone, container: { strategyId: 'strip', config: {} } }),
    );
    store.moveNode(onto, nested);
    store.showNode(nested);
    const engine = new DragEngine(store, {
      makeSplitId: () => {
        store.setLock(zone, { accept: true });
        return asNodeId('new-split');
      },
    });
    engine.addDropTarget(zone, {
      bounds: () => bounds,
      getDropIntent: () => ({ kind: 'split', ontoId: onto, axis: 'x', edge: 'start' }),
    });
    engine.tryBegin(pane);
    engine.updateHoverByPoint(100, 50);
    expect(engine.state()?.hover?.accepted).toBe(false);
  });

  it.each(['geometry change', 'new pointer point'] as const)(
    'abandons a release superseded by a deferred %s',
    (change) => {
      const store = setup();
      const frames: (() => void)[] = [];
      const engine = new DragEngine(store, {
        schedule: { request: (frame) => frames.push(frame), cancel: () => {} },
      });
      let seam = 0;
      engine.addDropTarget(zone, { bounds: () => bounds, getInsertionIndex: () => seam });
      engine.subscribe((state) => {
        if (!state?.hover?.accepted) return;
        if (change === 'geometry change') {
          seam = 1;
          engine.refreshHoverGeometry();
        } else engine.updateHoverByPoint(300, 50);
      });
      engine.tryBegin(pane);
      engine.drop({ x: 100, y: 50 });

      expect(frames).toHaveLength(1);
      expect(store.truth.getParent(pane)?.id).toBe(other);
      expect(engine.state()).toBeNull();
    },
  );

  it('refuses a split that would replace the slot in a controlled outer parent', () => {
    const store = setup();
    const inner = asNodeId('inner');
    store.registerNode(
      createNode({
        id: inner,
        parentId: zone,
        container: { strategyId: 'strip', config: {}, autoUnsplit: true },
      }),
    );
    store.moveNode(pane, inner);
    store.moveNode(onto, inner);
    const engine = new DragEngine(store);
    const commit = vi.fn();
    engine.registerOrderControl(zone, commit);
    engine.addDropTarget(inner, {
      bounds: () => bounds,
      getDropIntent: () => ({ kind: 'split', ontoId: onto, axis: 'x', edge: 'start' }),
    });

    engine.tryBegin(pane);
    engine.updateHoverByPoint(100, 50);
    expect(engine.state()?.hover?.accepted).toBe(false);
    engine.drop();

    expect(store.getContainerView(zone)?.childOrder).toEqual([inner]);
    expect(store.getContainerView(inner)?.childOrder).toEqual([pane, onto]);
    expect(commit).not.toHaveBeenCalled();
  });

  it('refuses to release a drag after its containing group hides', () => {
    const store = setup();
    const engine = new DragEngine(store);
    store.showNode(other);
    engine.addDropTarget(zone, { bounds: () => bounds });
    expect(engine.tryBegin(pane)).toBe(true);
    engine.updateHoverByPoint(90, 90);
    expect(engine.state()?.hover?.accepted).toBe(true);
    store.hideNode(other);

    engine.drop({ x: 90, y: 90 });
    expect(store.truth.getParent(pane)?.id).toBe(other);
    expect(engine.tryBegin(pane)).toBe(false);
  });

  it('checks the rejected pointer intent when collapse asks about the hovered target', () => {
    const store = setup();
    const engine = new DragEngine(store);
    engine.addDropTarget(zone, {
      bounds: () => bounds,
      getDropIntent: ({ y }) => (y < 30 ? { kind: 'reject' } : { kind: 'insert', index: 0 }),
    });
    engine.tryBegin(pane);
    engine.updateHoverByPoint(100, 20);
    expect(engine.state()?.hover?.accepted).toBe(false);
    expect(engine.collapseDrag()?.accepts?.(zone)).toBe(false);
    engine.updateHoverByPoint(100, 80);
    expect(engine.collapseDrag()?.accepts?.(zone)).toBe(true);
  });

  it('abandons release when an observer immediately provides a new pointer sample', () => {
    const store = setup();
    const second = asNodeId('second');
    store.registerNode(createNode({ id: second, container: { strategyId: 'strip', config: {} } }));
    const engine = new DragEngine(store);
    engine.addDropTarget(zone, { bounds: () => bounds });
    engine.addDropTarget(second, { bounds: () => ({ ...bounds, x: 200 }) });
    engine.subscribe((state) => {
      if (state?.hover?.targetId === zone) engine.updateHoverByPoint(250, 50);
    });
    engine.tryBegin(pane);
    engine.drop({ x: 100, y: 50 });

    expect(store.truth.getParent(pane)?.id).toBe(other);
    expect(engine.state()).toBeNull();
  });

  it('inserts at the seam that was shown before a transaction listener hides a pane', () => {
    const store = setup();
    const second = asNodeId('second');
    store.registerNode(createNode({ id: second, parentId: zone }));
    store.showNode(second);
    const engine = new DragEngine(store);
    engine.addDropTarget(zone, { bounds: () => bounds, getInsertionIndex: () => 1 });
    store.events.on('transaction.begin', ({ label }) => {
      if (label === 'moveNode') store.hideNode(onto);
    });
    engine.tryBegin(pane);
    engine.drop({ x: 100, y: 50 });

    expect(store.getContainerView(zone)?.childOrder).toEqual([onto, pane, second]);
    expect(store.truth.getNode(onto)?.lifecycle.state).toBe('hidden');
  });

  it('finishes an insert before a controller registered by a transaction listener takes over', () => {
    const store = setup();
    const engine = new DragEngine(store);
    const control = vi.fn();
    engine.addDropTarget(zone, { bounds: () => bounds });
    store.events.on('transaction.begin', ({ label }) => {
      if (label === 'moveNode') engine.registerOrderControl(zone, control);
    });
    engine.tryBegin(pane);
    engine.drop({ x: 100, y: 50 });

    expect(store.getContainerView(zone)?.childOrder).toEqual([onto, pane]);
    expect(control).not.toHaveBeenCalled();
    engine.tryBegin(pane);
    engine.drop({ x: 100, y: 50 });
    expect(control).toHaveBeenCalledWith([onto, pane], expect.objectContaining({ movedId: pane }));
  });

  it.each([false, true])(
    'stops scrolling when the target branch is hidden (ancestor: %s)',
    (ancestor) => {
      const store = setup();
      const inside = asNodeId('inside');
      if (ancestor) {
        store.registerNode(
          createNode({
            id: inside,
            parentId: zone,
            container: { strategyId: 'strip', config: {} },
          }),
        );
        store.showNode(inside);
      }
      const frames: (() => void)[] = [];
      const engine = new DragEngine(store, {
        schedule: { request: (fn) => frames.push(fn), cancel: () => {} },
      });
      const by = vi.fn(() => true);
      engine.addDropTarget(ancestor ? inside : zone, {
        bounds: () => bounds,
        scroll: { bounds: () => bounds, by },
      });
      engine.tryBegin(pane);
      engine.updateHoverByPoint(190, 150);
      frames.shift()?.();
      expect(by).toHaveBeenCalledOnce();
      store.showNode(zone);
      store.hideNode(zone);
      engine.updateHoverByPoint(220, 150);
      frames.shift()?.();
      expect(by).toHaveBeenCalledOnce();
    },
  );
});

describe('float wrapper admission', () => {
  function floatSlot() {
    const store = setup('floats');
    const strategy = floatingStrategy(gridStrategy);
    store.patchPlacement(onto, { size: { w: 80, h: 60 } });
    floatNode(store, strategy as never, onto, zone, {
      at: { x: 50, y: 70 },
      size: { w: 130, h: 110 },
    });
    const host = new ContainerHost(store, zone, new Map([['floats', strategy as never]]));
    host.setViewport({ w: 200, h: 200 });
    expect(readFloatSizeRecord(store.getPlacement(onto))).toBeDefined();
    return { store, host };
  }

  it('refuses stacking when docking the target would restore its resize-locked size', () => {
    const { store, host } = floatSlot();
    try {
      store.setLock(onto, { resize: true });
      const engine = new DragEngine(store);
      engine.addDropTarget(zone, {
        bounds: () => bounds,
        getDropIntent: () => ({ kind: 'stack', ontoId: onto }),
      });
      engine.tryBegin(pane);
      engine.updateHoverByPoint(100, 90);
      expect(engine.state()?.hover?.accepted).toBe(false);
      engine.drop();
      expect(store.truth.getParent(onto)?.id).toBe(zone);
      expect(store.truth.getParent(pane)?.id).toBe(other);
    } finally {
      host.destroy();
    }
  });

  it.each(['stack', 'split'] as const)(
    'projects the %s wrapper with the float extent and its own size record',
    (kind) => {
      const { store, host } = floatSlot();
      try {
        const wrapperId = asNodeId(`new-${kind}`);
        const engine = new DragEngine(store, {
          makeStackId: () => wrapperId,
          makeSplitId: () => wrapperId,
        });
        engine.addDropTarget(zone, {
          bounds: () => bounds,
          getDropIntent: () =>
            kind === 'stack'
              ? { kind, ontoId: onto }
              : { kind, ontoId: onto, axis: 'x', edge: 'start' },
          acceptPolicy: ({ items }) =>
            items.some(
              (item) =>
                item.id === wrapperId &&
                item.hints?.preferredSize?.w === 130 &&
                readFloatSizeRecord(item.placement ?? {})?.record.wrote?.w === 130,
            ),
        });
        engine.tryBegin(pane);
        engine.updateHoverByPoint(100, 90);
        expect(engine.state()?.hover?.accepted).toBe(true);
        engine.drop();

        const wrapper = store.truth.getParent(onto);
        expect(wrapper?.id).toBe(wrapperId);
        expect(wrapper?.hints?.preferredSize).toEqual({ w: 130, h: 110 });
        expect(readFloatSizeRecord(wrapper?.membership?.placement ?? {})).toMatchObject({
          record: { wrote: { w: 130, h: 110 }, prior: null },
        });
        expect(readFloatSizeRecord(store.getPlacement(onto))).toBeUndefined();
      } finally {
        host.destroy();
      }
    },
  );

  it('evaluates collapse tear admission at the current sampled pointer', () => {
    const store = setup('desktop');
    const stack = asNodeId('stack');
    const desktop = desktopStrategy();
    store.registerNode(
      createNode({
        id: stack,
        parentId: zone,
        container: { strategyId: 'stack', config: { tear: 'float' } },
      }),
    );
    store.showNode(stack);
    store.moveNode(pane, stack);
    const engine = new DragEngine(store, {
      getStrategy: (id) => (id === 'desktop' ? (desktop as never) : undefined),
    });
    engine.addDropTarget(zone, {
      bounds: () => bounds,
      acceptPolicy: ({ items }) =>
        items.some((item) => item.id === pane && Number(item.placement?.x) >= 80),
    });
    engine.tryBegin(pane);
    engine.updateHoverByPoint(150, 100);

    expect(engine.state()?.hover?.accepted).toBe(true);
    expect(engine.collapseDrag()?.accepts(zone)).toBe(true);
  });
});

it('admits an unsplit survivor at the float size its group hands it', () => {
  const store = setup('desktop');
  const group = asNodeId('group');
  const desktop = desktopStrategy();
  store.registerNode(
    createNode({
      id: group,
      parentId: other,
      container: { strategyId: 'stack', config: { tear: 'float' }, autoUnsplit: true },
    }),
  );
  store.showNode(group);
  store.moveNode(onto, group);
  store.moveNode(pane, group);
  store.setHints(onto, { preferredSize: { w: 100, h: 50 } });
  store.setHints(pane, { preferredSize: { w: 100, h: 50 } });
  floatNode(store, desktop as never, group, zone, {
    at: { x: 20, y: 20 },
    size: { w: 300, h: 200 },
  });
  const seen: unknown[] = [];
  const engine = new DragEngine(store, {
    getStrategy: (id) => (id === 'desktop' ? (desktop as never) : undefined),
  });
  engine.addDropTarget(zone, {
    bounds: () => bounds,
    acceptPolicy: ({ items }) => {
      seen.push(items.find((item) => item.id === onto)?.hints?.preferredSize);
      return undefined;
    },
  });
  engine.tryBegin(pane);
  engine.updateHoverByPoint(150, 100);
  expect(engine.state()?.hover?.accepted).toBe(true);
  engine.drop();

  expect(store.truth.getNode(group)).toBeUndefined();
  expect(store.truth.getParent(onto)?.id).toBe(zone);
  expect(store.truth.getNode(onto)?.hints?.preferredSize).toEqual({ w: 300, h: 200 });
  expect(seen.at(-1)).toEqual({ w: 300, h: 200 });
});

it('keeps policy option identity across map keys and sibling options', () => {
  const store = setup();
  const category = { label: 'panel' };
  const categories = new Map([[category, { open: true }]]);
  store.updateContainerConfig(zone, { categories, category });
  let found = false;
  const engine = new DragEngine(store);
  engine.addDropTarget(zone, {
    bounds: () => bounds,
    acceptPolicy: ({ options }) => {
      if (options.categories instanceof Map) {
        found = options.categories.has(category) && options.categories.get(options.category)?.open;
      }
      return false;
    },
  });

  engine.tryBegin(pane);
  engine.updateHoverByPoint(100, 100);

  expect(engine.state()?.hover?.accepted).toBe(false);
  expect(found).toBe(true);
});

it('types acceptance policy data as read-only', () => {
  const engine = new DragEngine(setup());
  engine.addDropTarget(zone, {
    bounds: () => bounds,
    acceptPolicy: ({ items, options }) => {
      // @ts-expect-error A policy cannot replace an option.
      options.category = {};
      // @ts-expect-error A policy cannot reorder the prospective items.
      items.reverse();
      const item = items[0];
      if (item?.hints?.preferredSize) {
        // @ts-expect-error Nested hints are read-only.
        item.hints.preferredSize.w = 1;
      }
      return false;
    },
  });
});

it('checks the mounted destination’s strategy before the drag provider registry', () => {
  const store = setup('grid');
  const checked = vi.fn(() => false);
  const mounted = new ContainerHost(
    store,
    zone,
    new Map([['grid', { ...gridStrategy, canAccept: checked } as never]]),
  );
  const engine = new DragEngine(store, {
    getStrategy: () => ({ ...gridStrategy, canAccept: () => true }) as never,
  });
  engine.addDropTarget(zone, { bounds: () => bounds });
  engine.tryBegin(pane);

  engine.updateHoverByPoint(100, 100);

  expect(checked).toHaveBeenCalled();
  expect(engine.state()?.hover?.accepted).toBe(false);
  mounted.destroy();
});

it('refuses a target that moves away during the release notification', () => {
  const store = setup();
  let x = 0;
  const engine = new DragEngine(store, {
    schedule: { request: () => 1, cancel: () => {} },
  });
  engine.addDropTarget(zone, { bounds: () => ({ ...bounds, x }) });
  engine.subscribe((state) => {
    if (!state?.hover?.accepted) return;
    x = 400;
    engine.refreshHoverGeometry();
  });
  engine.tryBegin(pane);

  engine.drop({ x: 50, y: 50 });

  expect(x).toBe(400);
  expect(store.truth.getParent(pane)?.id).toBe(other);
  expect(engine.state()).toBeNull();
});

it('releases after a subscriber registers an unrelated target at the same sample point', () => {
  const store = setup();
  const engine = new DragEngine(store);
  engine.addDropTarget(zone, { bounds: () => bounds });
  let registered = false;
  engine.subscribe((state) => {
    if (registered || !state?.hover?.accepted) return;
    registered = true;
    engine.addDropTarget(other, { bounds: () => ({ ...bounds, x: 400 }) });
  });
  engine.tryBegin(pane);
  engine.drop({ x: 50, y: 50 });
  expect(registered).toBe(true);
  expect(store.truth.getParent(pane)?.id).toBe(zone);
});

it('does not cancel a replacement drag on a queued removal of its predecessor', () => {
  const store = setup();
  const engine = new DragEngine(store);
  engine.addDropTarget(zone, { bounds: () => bounds });
  let began = false;
  store.events.on('transaction.begin', ({ label }) => {
    if (label === 'replace pane') began = engine.tryBegin(pane);
  });
  store.transact(() => {
    store.unregisterNode(pane);
    store.registerNode(createNode({ id: pane, parentId: other }));
    store.showNode(pane);
  }, 'replace pane');
  expect(began).toBe(true);
  expect(engine.state()?.draggingId).toBe(pane);
  engine.drop({ x: 50, y: 50 });
  expect(store.truth.getParent(pane)?.id).toBe(zone);
});

it('reserves a different wrapper when the ID callback starts another drag', () => {
  const store = setup();
  const first = asNodeId('first-stack');
  const second = asNodeId('second-stack');
  const makeStackId = vi.fn(() => second);
  const engine = new DragEngine(store, { makeStackId });
  makeStackId.mockImplementationOnce(() => {
    engine.cancel();
    engine.tryBegin(pane);
    return first;
  });
  engine.addDropTarget(zone, {
    bounds: () => bounds,
    getDropIntent: () => ({ kind: 'stack', ontoId: onto }),
  });
  engine.tryBegin(pane);
  engine.drop({ x: 50, y: 50 });
  expect(engine.state()?.draggingId).toBe(pane);
  engine.drop({ x: 50, y: 50 });
  expect(makeStackId).toHaveBeenCalledTimes(2);
  expect(store.truth.getParent(pane)?.id).toBe(second);
  expect(store.truth.getNode(first)).toBeUndefined();
});

it('rolls back Store writes made by a throwing controlled insert callback', () => {
  const store = setup();
  const engine = new DragEngine(store);
  const commit = vi.fn(() => {
    store.patchPlacement(pane, { marker: 1 });
    store.patchPlacement(onto, { marker: 2 });
    throw new Error('host refused');
  });
  engine.registerOrderControl(zone, commit);
  engine.addDropTarget(zone, { bounds: () => bounds });
  engine.tryBegin(pane);
  engine.drop({ x: 50, y: 50 });
  expect(commit).toHaveBeenCalledOnce();
  expect(store.getPlacement(pane)).not.toHaveProperty('marker');
  expect(store.getPlacement(onto)).not.toHaveProperty('marker');
});

it('passes the hovered options to the policy and honors the nested stack destination’s strategy', () => {
  const store = setup();
  const nested = asNodeId('nested');
  const ranking = ['z', 'a'];
  store.registerNode(
    createNode({ id: nested, parentId: zone, container: { strategyId: 'nested', config: {} } }),
  );
  store.moveNode(onto, nested);
  store.showNode(nested);
  store.updateContainerConfig(zone, { metadata: { ranking } });
  const engine = new DragEngine(store, {
    getStrategy: (name) =>
      name === 'nested'
        ? ({
            name,
            canAccept: () => false,
            layout: () => ({ placements: new Map(), affordances: [] }),
          } as never)
        : undefined,
  });
  const acceptPolicy = vi.fn(({ options }: { options: Record<string, unknown> }) => {
    return (options.metadata as { readonly ranking: readonly string[] }).ranking === ranking;
  });
  engine.addDropTarget(zone, {
    bounds: () => bounds,
    getDropIntent: () => ({ kind: 'stack', ontoId: onto }),
    acceptPolicy,
  });
  engine.tryBegin(pane);
  engine.updateHoverByPoint(50, 50);
  expect(engine.state()?.hover?.accepted).toBe(false);
  expect(acceptPolicy).toHaveReturnedWith(true);
  engine.cancel();
});

it('checks the same released cell for a keyboard reorder and a pointer insert', () => {
  const store = setup('grid');
  store.moveNode(pane, zone);
  store.patchPlacement(pane, { cell: { col: 0, row: 0 } });
  const getStrategy = () =>
    ({
      name: 'fixed cell',
      canAccept: (items: readonly { id: string; placement?: { cell?: unknown } }[]) =>
        items.find(({ id }) => id === pane)?.placement?.cell !== undefined,
      layout: () => ({ placements: new Map(), affordances: [] }),
    }) as never;
  const engine = new DragEngine(store, { getStrategy });
  expect(
    checkReparentPolicy(
      { store, getStrategy, naturalSizeOf: undefined, orderControlFor: () => undefined },
      pane,
      zone,
      0,
    ),
  ).toBeUndefined();
  engine.addDropTarget(zone, { bounds: () => bounds, getInsertionIndex: () => 0 });
  engine.tryBegin(pane);
  engine.updateHoverByPoint(50, 50);
  expect(engine.state()?.hover?.accepted).toBe(false);
  engine.cancel();
});

it('passes normalized options to both drop policies and the destination strategy', () => {
  const store = setup();
  store.setStrategy(zone, 'scalar');
  store.updateContainerConfig(zone, 'default layout');
  const accept = vi.fn(() => undefined);
  const canAccept = vi.fn((_items: unknown, options: unknown) => typeof options === 'object');
  const engine = new DragEngine(store, {
    getStrategy: () =>
      ({
        name: 'scalar',
        canAccept,
        layout: () => ({ placements: new Map(), affordances: [] }),
      }) as never,
  });
  engine.addDropTarget(zone, { bounds: () => bounds, acceptPolicy: accept });
  engine.tryBegin(pane);
  engine.updateHoverByPoint(50, 50);
  expect(engine.state()?.hover?.accepted).toBe(true);
  expect(accept).toHaveBeenCalledWith(expect.objectContaining({ options: {} }));
  expect(canAccept).toHaveBeenCalledWith(expect.any(Array), {}, expect.any(Object));
  engine.cancel();
});

it('keeps an outer pin in its managed slot when a direct child joins a nested stack', () => {
  const store = setup();
  const stack = asNodeId('nested-stack');
  const held = asNodeId('held');
  const spare = asNodeId('spare');
  store.registerNode(
    createNode({ id: stack, parentId: zone, container: { strategyId: 'stack', config: {} } }),
  );
  for (const id of [held, spare]) store.registerNode(createNode({ id, parentId: zone }));
  for (const id of [stack, held, spare]) store.showNode(id);
  store.moveNode(onto, stack);
  store.moveNode(pane, zone, 0);
  store.setPinned(held, 2);
  const accept = vi.fn(() => undefined);
  const engine = new DragEngine(store);
  engine.addDropTarget(zone, {
    bounds: () => bounds,
    getDropIntent: () => ({ kind: 'stack', ontoId: onto }),
    acceptPolicy: accept,
  });
  engine.tryBegin(pane);
  engine.drop({ x: 50, y: 50 });
  expect(accept).toHaveBeenLastCalledWith(
    expect.objectContaining({
      items: [
        expect.objectContaining({ id: stack }),
        expect.objectContaining({ id: spare }),
        expect.objectContaining({ id: held, placement: { pinned: true } }),
      ],
    }),
  );
  expect(store.getContainerView(zone)?.childOrder).toEqual([stack, spare, held]);
});

it('uses the wrapper and the projected order when collapse affects a structural drop', () => {
  const tray = asNodeId('empty');
  const wrapper = asNodeId('new-split');
  const store = new Store({
    collapsePolicy: ({ id, getNode }) =>
      id === tray &&
      getNode(zone)?.container?.childOrder[0] === wrapper &&
      getNode(wrapper)?.container?.strategyId === 'strip'
        ? { extent: 72 }
        : { extent: 0 },
  });
  for (const parent of [zone, other])
    store.registerNode(createNode({ id: parent, container: { strategyId: 'strip', config: {} } }));
  store.registerNode(createNode({ id: onto, parentId: zone }));
  store.registerNode(
    createNode({ id: tray, parentId: zone, container: { strategyId: 'strip', config: {} } }),
  );
  store.registerNode(createNode({ id: pane, parentId: other }));
  for (const id of [onto, tray, pane]) store.showNode(id);
  const accept = vi.fn(() => undefined);
  const engine = new DragEngine(store, { makeSplitId: () => wrapper });
  engine.addDropTarget(zone, {
    bounds: () => bounds,
    getDropIntent: () => ({ kind: 'split', ontoId: onto, axis: 'y', edge: 'end' }),
    acceptPolicy: accept,
  });
  engine.tryBegin(pane);
  engine.updateHoverByPoint(50, 50);
  expect(accept).toHaveBeenLastCalledWith(
    expect.objectContaining({
      items: [
        expect.objectContaining({ id: wrapper }),
        expect.objectContaining({ id: tray, collapse: { extent: 72 } }),
      ],
    }),
  );
  expect(store.truth.getNode(wrapper)).toBeUndefined();
  engine.cancel();
});

it('discards a controlled insert once the offered target goes absent', () => {
  const store = setup();
  const engine = new DragEngine(store);
  const commit = vi.fn();
  engine.registerOrderControl(zone, commit);
  let showing = true;
  engine.addDropTarget(zone, { bounds: () => bounds, present: () => showing });
  engine.subscribe((state) => {
    if (state?.hover?.accepted) showing = false;
  });
  engine.tryBegin(pane);
  engine.drop({ x: 50, y: 50 });
  expect(commit).not.toHaveBeenCalled();
  expect(store.truth.getParent(pane)?.id).toBe(other);
});

it.each([false, true])(
  'keeps the extent of a split drop inside its source wrapper (locked: %s)',
  (locked) => {
    const store = setup();
    store.patchPlacement(pane, { size: 100 });
    if (locked) store.setLock(pane, { resize: true });
    store.updateContainerConfig(zone, { drop: { wrap: { strategyId: 'stack' } } });
    const wrapper = asNodeId('source-wrapper');
    const engine = new DragEngine(store, { makeStackId: () => wrapper });
    engine.addDropTarget(zone, {
      bounds: () => bounds,
      getDropIntent: () => ({ kind: 'split', ontoId: onto, axis: 'x', edge: 'start' }),
    });
    engine.tryBegin(pane);
    engine.updateHoverByPoint(50, 50);
    expect(engine.state()?.hover?.accepted).toBe(true);
    engine.drop();
    expect(store.truth.getParent(pane)?.id).toBe(wrapper);
    expect(store.getPlacement(pane).size).toBe(100);
  },
);

it.each([
  [false, true],
  [true, true],
  [true, false],
])(
  'checks actual docking on stack drops (locked: %s, stays floating: %s)',
  (locked, staysFloating) => {
    const store = setup();
    const desktop = desktopStrategy();
    store.setStrategy(other, 'desktop');
    store.setHints(pane, { preferredSize: { w: 80, h: 60 } });
    floatNode(store, desktop as never, pane, other, {
      at: { x: 50, y: 30 },
      size: { w: 130, h: 110 },
    });
    if (locked) store.setLock(pane, { resize: true });
    const strategy = staysFloating ? desktopStrategy(stackStrategy) : stackStrategy;
    const host = new ContainerHost(
      store,
      zone,
      new Map([
        ['strip', stripStrategy as never],
        ['stack', strategy as never],
      ]),
    );
    const wrapper = asNodeId('new-stack');
    const engine = new DragEngine(store, { makeStackId: () => wrapper });
    engine.addDropTarget(zone, {
      bounds: () => bounds,
      getDropIntent: () => ({ kind: 'stack', ontoId: onto }),
    });
    engine.tryBegin(pane);
    engine.updateHoverByPoint(50, 50);
    expect(engine.state()?.hover?.accepted).toBe(staysFloating);
    engine.drop();
    expect(store.truth.getParent(pane)?.id).toBe(staysFloating ? wrapper : other);
    expect(store.getNode(pane)?.hints?.preferredSize).toEqual({ w: 130, h: 110 });
    host.destroy();
  },
);

it('keeps a resize-locked float in the configured split source wrapper', () => {
  const store = setup();
  const desktop = desktopStrategy();
  const wrapper = asNodeId('new-desktop');
  store.setStrategy(other, 'desktop');
  store.setHints(pane, { preferredSize: { w: 100, h: 80 } });
  floatNode(store, desktop as never, pane, other, {
    at: { x: 50, y: 30 },
    size: { w: 180, h: 160 },
  });
  store.setLock(pane, { resize: true });
  store.updateContainerConfig(zone, { drop: { wrap: { strategyId: 'desktop' } } });
  const engine = new DragEngine(store, {
    getStrategy: (name) => (name === 'desktop' ? (desktop as never) : undefined),
    makeStackId: () => wrapper,
  });
  engine.addDropTarget(zone, {
    bounds: () => bounds,
    getDropIntent: () => ({ kind: 'split', ontoId: onto, axis: 'y', edge: 'end' }),
  });
  expect(engine.tryBegin(pane)).toBe(true);
  engine.updateHoverByPoint(50, 50);
  expect(engine.state()?.hover?.accepted).toBe(true);
  engine.drop();
  expect(store.truth.getParent(pane)?.id).toBe(wrapper);
  expect(store.truth.getNode(pane)?.hints?.preferredSize).toEqual({ w: 180, h: 160 });
});

it('docks into a split source wrapper after its ID callback enables tearing', () => {
  const store = setup();
  const desktop = desktopStrategy();
  store.setStrategy(other, 'desktop');
  store.setHints(pane, { preferredSize: { w: 100, h: 80 } });
  floatNode(store, desktop as never, pane, other, {
    at: { x: 50, y: 30 },
    size: { w: 180, h: 160 },
  });
  store.updateContainerConfig(zone, { drop: { wrap: { strategyId: 'stack', config: {} } } });
  const tabStack = asNodeId('tab-stack');
  const engine = new DragEngine(store, {
    getStrategy: (name) => (name === 'desktop' ? (desktop as never) : undefined),
    makeStackId: () => {
      store.updateContainerConfig(zone, {
        drop: { wrap: { strategyId: 'stack', config: { tear: 'float' } } },
      });
      return tabStack;
    },
  });
  engine.addDropTarget(zone, {
    bounds: () => bounds,
    getDropIntent: () => ({ kind: 'split', ontoId: onto, axis: 'y', edge: 'end' }),
  });
  engine.tryBegin(pane);
  engine.drop({ x: 50, y: 50 });
  expect(store.truth.getParent(pane)?.id).toBe(tabStack);
  expect(store.getPlacement(pane)).not.toHaveProperty('x');
  expect(store.truth.getNode(pane)?.hints?.preferredSize).toEqual({ w: 100, h: 80 });
});

it('docks a float into the tear-enabled wrapper of a split inside a flow container', () => {
  const store = setup();
  const desktop = desktopStrategy();
  store.setStrategy(other, 'canvas');
  store.patchPlacement(pane, { x: 50, y: 30 });
  store.setHints(zone, { render: 'flow' });
  store.updateContainerConfig(zone, {
    drop: { wrap: { strategyId: 'stack', config: { tear: 'float' } } },
  });
  const tabStack = asNodeId('tab-stack');
  const engine = new DragEngine(store, {
    getStrategy: (name) => (name === 'canvas' ? (desktop as never) : undefined),
    makeStackId: () => tabStack,
  });
  engine.addDropTarget(zone, {
    bounds: () => bounds,
    getDropIntent: () => ({ kind: 'split', ontoId: onto, axis: 'y', edge: 'end' }),
  });
  engine.tryBegin(pane);
  engine.drop({ x: 50, y: 50 });
  expect(store.truth.getParent(pane)?.id).toBe(tabStack);
  expect(store.getPlacement(pane)).not.toHaveProperty('x');
});

it('keeps the replacement pane in its source after final hit testing', () => {
  const store = setup();
  const engine = new DragEngine(store);
  const replacement = createNode({ id: pane, parentId: other });
  let replaced = false;
  engine.addDropTarget(zone, {
    bounds: () => {
      if (coreOf(store).transaction && !coreOf(store).trial && !replaced) {
        replaced = true;
        store.unregisterNode(pane);
        store.registerNode(replacement);
        store.showNode(pane);
      }
      return bounds;
    },
  });
  engine.tryBegin(pane);
  engine.drop({ x: 50, y: 50 });

  expect(replaced).toBe(true);
  expect(store.truth.getParent(pane)?.id).toBe(other);
});

it('translates the insertion seam after final hit testing reorders children', () => {
  const store = setup();
  const next = asNodeId('next');
  store.registerNode(createNode({ id: next, parentId: zone }));
  const engine = new DragEngine(store);
  engine.addDropTarget(zone, {
    bounds: () => {
      if (coreOf(store).transaction && !coreOf(store).trial) store.moveNode(next, zone, 0);
      return bounds;
    },
    getInsertionIndex: () => 1,
  });
  engine.tryBegin(pane);
  engine.drop({ x: 50, y: 50 });

  expect(store.getContainerView(zone)?.childOrder).toEqual([next, onto, pane]);
});

it('reuses steady admission without laying out a departing floating wrapper', () => {
  const store = setup('desktop');
  const group = asNodeId('group');
  store.registerNode(
    createNode({
      id: group,
      parentId: other,
      container: { strategyId: 'strip', config: {}, autoUnsplit: true },
    }),
  );
  const sibling = asNodeId('sibling');
  store.registerNode(createNode({ id: sibling, parentId: group }));
  store.showNode(group);
  store.showNode(sibling);
  store.moveNode(pane, group);
  const desktop = desktopStrategy();
  const layout = vi.fn(desktop.layout);
  const strategy = { ...desktop, layout };
  const host = new ContainerHost(store, other, new Map([['desktop', strategy as never]]));
  host.setViewport({ w: 500, h: 500 });
  floatNode(store, strategy as never, group, other, {
    at: { x: 10, y: 10 },
    size: { w: 200, h: 150 },
  });
  store.setHints(group, { preferredSize: undefined });
  store.setHints(pane, { preferredSize: { w: 100, h: 50 } });
  const engine = new DragEngine(store);
  engine.addDropTarget(zone, { bounds: () => bounds });
  engine.tryBegin(pane);
  engine.updateHoverByPoint(50, 50);
  expect(engine.state()?.hover?.accepted).toBe(true);
  layout.mockClear();
  engine.updateHoverByPoint(50, 50);
  expect(layout).not.toHaveBeenCalled();
  host.destroy();
});

it('starts drags inside an operation only for committed registrations', () => {
  const store = setup();
  const engine = new DragEngine(store);
  const provisional = asNodeId('provisional');
  let started: boolean | undefined;
  expect(() =>
    store.transact(() => {
      store.registerNode(createNode({ id: provisional, parentId: zone }));
      store.showNode(provisional);
      started = engine.tryBegin(provisional);
      throw new Error('rollback');
    }),
  ).toThrow('rollback');
  expect(started).toBe(false);
  expect(engine.state()).toBeNull();
  store.transact(() => expect(engine.tryBegin(pane)).toBe(true));
  engine.cancel();
});
