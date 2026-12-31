import { describe, expect, it, vi } from 'vitest';

const trialRuns = vi.hoisted(() => ({ count: 0 }));
vi.mock('../store/trial.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../store/trial.js')>();
  return {
    ...actual,
    runTrial: ((...args: Parameters<typeof actual.runTrial>) => {
      trialRuns.count += 1;
      return actual.runTrial(...args);
    }) as typeof actual.runTrial,
  };
});

import {
  asNodeId,
  ContainerHost,
  createNode,
  type LayoutItem,
  type LayoutStrategy,
  Store,
  stripStrategy,
} from '../index.js';
import { runTrial } from '../store/trial.js';
import { DropTrials } from './DragEngine/accept/outcomes.js';
import { checkAccept } from './DragEngine/accept/trial.js';
import type { DropPlan } from './DragEngine/commit/plan.js';
import { DragEngine } from './DragEngine/index.js';
import type { DropTarget, DropWorld } from './DragEngine/types.js';

const BOUNDS = { x: 0, y: 0, z: 0, w: 100, h: 100 };

function scene() {
  const store = new Store();
  for (const [id, strategyId] of [
    ['z1', 'counted'],
    ['z2', 'counted'],
  ] as const) {
    store.registerNode(
      createNode({ kind: 'zone', id: asNodeId(id), container: { strategyId, config: {} } }),
    );
  }
  store.registerNode(createNode({ kind: 'panel', id: asNodeId('p'), parentId: asNodeId('z1') }));
  store.showNode(asNodeId('p'));
  let trials = 0;
  const counted: LayoutStrategy<unknown, string, unknown> = {
    name: 'counted',
    canAccept: () => {
      trials += 1;
      return true;
    },
    layout: () => ({ placements: new Map(), affordances: [] }),
  };
  const engine = new DragEngine(store, { getStrategy: () => counted });
  engine.addDropTarget(asNodeId('z2'), { bounds: () => BOUNDS });
  engine.tryBegin(asNodeId('p'));
  return { store, engine, trials: () => trials };
}

it('ends a drop inside an outer transaction once that rolls back', () => {
  const { store, engine } = scene();
  const p = asNodeId('p');
  engine.updateHoverByPoint(50, 50);
  expect(() =>
    store.transact(() => {
      engine.drop();
      expect(store.truth.getNode(p)?.membership?.parentId).toBe('z2');
      expect(engine.state()?.draggingId).toBe('p');
      engine.cancel();
      expect(engine.tryBegin(p)).toBe(false);
      throw new Error('refused');
    }),
  ).toThrow('refused');
  expect(store.truth.getNode(p)?.membership?.parentId).toBe('z1');
  expect(engine.state()).toBeNull();
  expect(engine.tryBegin(p)).toBe(true);
});

/** A drop world without an engine, so `checkAccept` can be called repeatedly in one drag. */
function worldOf(
  store: Store,
  strategy: LayoutStrategy<unknown, string, unknown>,
  targets: Map<string, DropTarget>,
) {
  const world: DropWorld = {
    rejectTraces: new Set(),
    store,
    getStrategy: () => strategy,
    dropTargets: new Map([...targets].map(([id, t]) => [asNodeId(id), t])),
    orderControls: new Map(),
    newStackConfig: undefined,
    readTearSize: () => undefined,
    trials: new DropTrials(store),
  };
  return world;
}

describe('trial outcomes', () => {
  it('runs one trial for samples that plan the same drop', () => {
    const { engine, trials } = scene();
    engine.updateHoverByPoint(50, 50);
    const after = trials();
    expect(after).toBeGreaterThan(0);
    engine.updateHoverByPoint(60, 50);
    expect(trials()).toBe(after);
  });

  it.each([
    ['accepted', true, 1],
    ['refused', false, 1],
  ])('tries a %s insert once for its landing and its verdict', (_, accepts, expected) => {
    const store = new Store();
    for (const id of ['z1', 'z2']) {
      store.registerNode(
        createNode({ kind: 'zone', id: asNodeId(id), container: { strategyId: 's', config: {} } }),
      );
    }
    store.registerNode(createNode({ kind: 'panel', id: asNodeId('p'), parentId: asNodeId('z1') }));
    store.showNode(asNodeId('p'));
    const strategy: LayoutStrategy<unknown, string, unknown> = {
      name: 's',
      canAccept: () => accepts,
      layout: () => ({ placements: new Map(), affordances: [] }),
    };
    const engine = new DragEngine(store, { getStrategy: () => strategy });
    engine.addDropTarget(asNodeId('z2'), { bounds: () => BOUNDS, getInsertionIndex: () => 0 });
    engine.tryBegin(asNodeId('p'));
    trialRuns.count = 0;
    engine.updateHoverByPoint(50, 50);
    expect(trialRuns.count).toBe(expected);
    engine.updateHoverByPoint(60, 50);
    expect(trialRuns.count).toBe(expected);
  });

  it.each([
    [
      'a nested split config',
      { kind: 'split', axis: 'x', edge: 'start', wrapperId: 'w', config: { inner: { gap: 4 } } },
      { kind: 'split', axis: 'x', edge: 'start', wrapperId: 'w', config: { inner: { gap: 8 } } },
    ],
    [
      'a cell displacement priority',
      { kind: 'cell', targetId: 'z2', cell: { col: 0, row: 0, priority: 1 } },
      { kind: 'cell', targetId: 'z2', cell: { col: 0, row: 0, priority: 3 } },
    ],
  ])('runs a fresh trial when only %s changes', (_, before, after) => {
    const store = new Store();
    const trials = new DropTrials(store);
    const plan = (rest: object) =>
      ({ draggingId: 'p', ontoId: 'o', parentId: 'z1', ...rest }) as unknown as DropPlan;
    let runs = 0;
    const run = () => {
      runs += 1;
      return runTrial(store, () => true);
    };
    trials.reuseOrRun(plan(before), 'scope', run);
    trials.reuseOrRun(plan(before), 'scope', run);
    expect(runs).toBe(1);
    trials.reuseOrRun(plan(after), 'scope', run);
    expect(runs).toBe(2);
  });

  it('invalidates the same hover plan when a natural-size read changes', () => {
    const { store } = scene();
    const pane = asNodeId('p');
    store.setHints(pane, { sizing: { w: 'content' } });
    const size = { w: 80, h: 40 };
    let known = false;
    const canAccept = vi.fn((items: LayoutItem[]) => (items[0]?.natural?.w ?? 0) <= 100);
    const strategy: LayoutStrategy<unknown> = {
      name: 'measurement',
      canAccept,
      layout: () => ({ placements: new Map(), affordances: [] }),
    };
    const engine = new DragEngine(store, {
      getStrategy: () => strategy,
      naturalSizeOf: () => (known ? size : undefined),
    });
    engine.addDropTarget(asNodeId('z2'), { bounds: () => BOUNDS });
    engine.tryBegin(pane);
    engine.updateHoverByPoint(50, 50);
    expect(engine.state()?.hover?.accepted).toBe(true);
    engine.updateHoverByPoint(51, 50);
    expect(canAccept).toHaveBeenCalledTimes(1);

    known = true;
    engine.updateHoverByPoint(52, 50);
    expect(canAccept).toHaveBeenCalledTimes(2);
    size.w = 140;
    engine.updateHoverByPoint(53, 50);
    expect(canAccept).toHaveBeenCalledTimes(3);
    expect(engine.state()?.hover?.accepted).toBe(false);
  });

  it('re-asks a stable external policy at release even after refusing the hover', () => {
    const { store } = scene();
    const pane = asNodeId('p');
    const to = asNodeId('z2');
    let allowed = false;
    const policy = vi.fn(() => allowed);
    const engine = new DragEngine(store);
    engine.addDropTarget(to, { bounds: () => BOUNDS, acceptPolicy: policy });
    engine.tryBegin(pane);
    engine.updateHoverByPoint(50, 50);
    expect(engine.state()?.hover?.accepted).toBe(false);
    allowed = true;
    engine.updateHoverByPoint(51, 50);
    expect(engine.state()?.hover?.accepted).toBe(false);
    expect(policy).toHaveBeenCalledOnce();

    engine.drop();

    expect(store.truth.getParent(pane)?.id).toBe(to);
    expect(policy).toHaveBeenCalledTimes(3);
  });

  it('rechecks a lower drop layer when the upper layer becomes unavailable', () => {
    const { store } = scene();
    const pane = asNodeId('p');
    const to = asNodeId('z2');
    const engine = new DragEngine(store);
    let shown = true;
    engine.addDropTarget(to, {
      bounds: () => BOUNDS,
      getInsertionIndex: () => 0,
      acceptPolicy: () => true,
    });
    engine.addDropTarget(to, {
      bounds: () => BOUNDS,
      present: () => shown,
      acceptPolicy: () => false,
    });
    engine.tryBegin(pane);
    engine.updateHoverByPoint(50, 50);
    expect(engine.state()?.hover?.accepted).toBe(false);

    shown = false;
    engine.updateHoverByPoint(51, 50);

    expect(engine.state()?.hover?.accepted).toBe(true);
    engine.drop();
    expect(store.truth.getParent(pane)?.id).toBe(to);
  });

  it('keeps recent cell trials while evicting old auto-scroll rows', () => {
    const { store } = scene();
    const trials = new DropTrials(store);
    const draggingId = asNodeId('p');
    const targetId = asNodeId('z2');
    const run = vi.fn(() => runTrial(store, () => true));
    const row = (row: number) =>
      trials.reuseOrRun({ kind: 'cell', targetId, draggingId, cell: { col: 0, row } }, 'grid', run);
    for (let index = 0; index < 48; index++) row(index);

    row(47);
    expect(run).toHaveBeenCalledTimes(48);
    row(0);
    expect(run).toHaveBeenCalledTimes(49);
  });

  it('stacks with a cyclic option object without serializing it', () => {
    const { store } = scene();
    const pane = asNodeId('p');
    const to = asNodeId('z2');
    const onto = asNodeId('onto');
    store.registerNode(createNode({ id: onto, parentId: to }));
    store.showNode(onto);
    const config: Record<string, unknown> = {};
    config.custom = config;
    const engine = new DragEngine(store, { stackConfig: config });
    engine.addDropTarget(to, {
      bounds: () => BOUNDS,
      getDropIntent: () => ({ kind: 'stack', ontoId: onto }),
    });
    engine.tryBegin(pane);
    engine.updateHoverByPoint(50, 50);
    expect(engine.state()?.hover?.accepted).toBe(true);

    engine.drop();

    const stack = store.truth.getParent(pane);
    expect(stack?.id).toBe(store.truth.getParent(onto)?.id);
    expect(stack?.container?.strategyId).toBe('stack');
  });

  it.each([4, 12, 24])(
    'asks %i empty containers nothing new after their collapse verdicts settle',
    (count) => {
      const empties = Array.from({ length: count }, (_, i) => asNodeId(`e${i}`));
      let asked = 0;
      const store = new Store({
        collapsePolicy: ({ id, drag }) => {
          if (!drag) return { extent: 0 };
          asked += 1;
          return { extent: drag.accepts(id) ? 24 : 0 };
        },
      });
      const pane = asNodeId('p');
      const to = asNodeId('z2');
      for (const id of ['z1', 'z2']) {
        store.registerNode(
          createNode({
            kind: 'zone',
            id: asNodeId(id),
            container: { strategyId: 'strip', config: {} },
          }),
        );
      }
      store.registerNode(createNode({ kind: 'panel', id: pane, parentId: asNodeId('z1') }));
      store.showNode(pane);
      for (const id of empties) {
        store.registerNode(
          createNode({ id, parentId: to, container: { strategyId: 'strip', config: {} } }),
        );
        store.showNode(id);
      }
      const engine = new DragEngine(store, { getStrategy: () => stripStrategy as never });
      engine.addDropTarget(to, { bounds: () => BOUNDS, getInsertionIndex: () => 0 });
      const policies = empties.map((id) => {
        const acceptPolicy = vi.fn(() => true);
        engine.addDropTarget(id, { bounds: () => ({ ...BOUNDS, x: 500 }), acceptPolicy });
        return acceptPolicy;
      });
      const host = new ContainerHost(store, to, new Map([['strip', stripStrategy as never]]));
      try {
        host.setViewport({ w: 300, h: 100 });
        engine.tryBegin(pane);
        const calls = () => policies.map((policy) => policy.mock.calls.length);
        let settled: number[] | undefined;
        for (let sample = 0; sample < 3; sample++) {
          engine.updateHoverByPoint(20 + sample, 50);
          host.setDrag(engine.collapseDrag());
          host.setPointer({ x: 20 + sample, y: 50 });
          const { placements } = host.layout();
          expect(empties.map((id) => placements.get(id)?.w)).toEqual(empties.map(() => 24));
          // Each answer reads the others, so the first sample asks until they agree.
          settled ??= calls();
          expect(calls()).toEqual(settled);
        }
        expect(asked).toBeGreaterThanOrEqual(30);
        expect(Math.max(...calls())).toBeLessThanOrEqual(2);
        expect(asked).toBeLessThanOrEqual(64 * count ** 2);
        expect(Math.min(...calls())).toBeGreaterThan(0);
      } finally {
        host.destroy();
      }
    },
    15_000,
  );

  it('runs a fresh trial once the store changes', () => {
    const { store, engine, trials } = scene();
    engine.updateHoverByPoint(50, 50);
    const after = trials();
    store.patchPlacement(asNodeId('p'), { tag: 1 });
    engine.updateHoverByPoint(60, 50);
    expect(trials()).toBeGreaterThan(after);
  });

  it('does not cache a host error: every sample surfaces it', () => {
    const { store } = scene();
    let calls = 0;
    const throwing: LayoutStrategy<unknown, string, unknown> = {
      name: 'counted',
      canAccept: () => {
        calls += 1;
        throw new Error('boom');
      },
      layout: () => ({ placements: new Map(), affordances: [] }),
    };
    const world = worldOf(store, throwing, new Map());
    const drop = { targetId: asNodeId('z2'), insertIndex: 0 };
    expect(() => checkAccept(world, asNodeId('p'), drop)).toThrow('boom');
    expect(() => checkAccept(world, asNodeId('p'), drop)).toThrow('boom');
    expect(calls).toBe(2);
  });

  it('gives each hovered container its own verdict for one plan', () => {
    const { store } = scene();
    store.registerNode(
      createNode({
        kind: 'zone',
        id: asNodeId('outer'),
        container: { strategyId: 'counted', config: {} },
      }),
    );
    store.registerNode(
      createNode({
        kind: 'zone',
        id: asNodeId('inner'),
        parentId: asNodeId('outer'),
        container: { strategyId: 'counted', config: {} },
      }),
    );
    store.registerNode(
      createNode({ kind: 'panel', id: asNodeId('b'), parentId: asNodeId('inner') }),
    );
    store.showNode(asNodeId('inner'));
    store.showNode(asNodeId('b'));
    const counted: LayoutStrategy<unknown, string, unknown> = {
      name: 'counted',
      layout: () => ({ placements: new Map(), affordances: [] }),
    };
    const world = worldOf(
      store,
      counted,
      new Map([['outer', { bounds: () => BOUNDS, acceptPolicy: () => false }]]),
    );
    const intent = { kind: 'stack', ontoId: 'b' } as const;
    const viaInner = checkAccept(world, asNodeId('p'), { targetId: asNodeId('inner'), intent });
    const viaOuter = checkAccept(world, asNodeId('p'), { targetId: asNodeId('outer'), intent });
    expect(viaInner).toBe(true);
    expect(viaOuter).toBe(false);
  });
});
