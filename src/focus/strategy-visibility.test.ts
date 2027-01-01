import { expect, it, vi } from 'vitest';
import { createNode } from '../constructors.js';
import { ContainerHost } from '../container-host/index.js';
import { pageStrategy } from '../layout/page.js';
import { stackStrategy } from '../layout/stack.js';
import { stripStrategy } from '../layout/strip/index.js';
import type { LayoutStrategy } from '../layout-types.js';
import { asNodeId } from '../node.js';
import { runStrategyForContainer } from '../run-strategy.js';
import { childrenShowing } from '../showing.js';
import { Store } from '../store/index.js';
import { projectedDepartures } from '../store/participants.js';
import { captureTrialInputs, trialInputsCurrent } from '../store/trial.js';
import {
  focusHost,
  focusLayoutInputs,
  headlessLayoutSnapshot,
  layoutAdmissions,
  navigationHost,
  notedNaturalSizes,
  watchHost,
} from './strategy-visibility.js';

it('rechecks wrapper admission for the projected placement', () => {
  const store = new Store();
  const parentId = asNodeId('stack');
  const childId = asNodeId('tab');
  store.registerNode(createNode({ id: parentId, container: { strategyId: 'stack', config: {} } }));
  store.registerNode(createNode({ id: childId, parentId }));
  store.patchPlacement(childId, { cell: { col: 0, row: 0 } });
  let enabled = true;
  const host = new ContainerHost(store, parentId, new Map([['stack', stackStrategy as never]]), {
    includeChild: (child) => enabled && !child.membership?.placement.cell,
  });
  const parent = store.truth.getNode(parentId)!;
  const child = store.truth.getNode(childId)!;
  const arrival = { ...child, membership: { ...child.membership!, placement: {} } };
  const { outcome, inputs } = captureTrialInputs(store, () =>
    layoutAdmissions(store, parent)[0]!(arrival),
  );
  expect(outcome).toBe(true);
  expect(trialInputsCurrent(store, inputs)).toBe(true);
  enabled = false;
  expect(trialInputsCurrent(store, inputs)).toBe(false);
  host.destroy();
});

it('reuses visibility across drawing hosts until one resizes or the set changes', () => {
  const store = new Store();
  const parentId = asNodeId('stack');
  store.registerNode(createNode({ id: parentId, container: { strategyId: 'stack', config: {} } }));
  const child = asNodeId('tab');
  store.registerNode(createNode({ id: child, parentId }));
  store.showNode(child);
  const registry = new Map([['stack', stackStrategy as never]]);
  const first = new ContainerHost(store, parentId, registry);
  const second = new ContainerHost(store, parentId, registry);
  first.setViewport({ w: 100, h: 100 });
  second.setViewport({ w: 100, h: 100 });
  const capture = () =>
    captureTrialInputs(store, () => childrenShowing(store.truth, store.truth.getNode(parentId)!));
  const { inputs } = capture();
  expect(trialInputsCurrent(store, inputs)).toBe(true);
  first.setPointer({ x: 10, y: 20 });
  expect(trialInputsCurrent(store, inputs)).toBe(true);
  first.setViewport({ w: 0, h: 100 });
  expect(trialInputsCurrent(store, inputs)).toBe(false);
  const next = capture().inputs;
  second.destroy();
  expect(trialInputsCurrent(store, next)).toBe(false);
  first.destroy();
});

it('invalidates nested visibility when a headless registry changes its strategy', () => {
  const store = new Store();
  const parentId = asNodeId('strip');
  const child = asNodeId('nested');
  store.registerNode(createNode({ id: parentId, container: { strategyId: 'strip', config: {} } }));
  store.registerNode(
    createNode({ id: child, parentId, container: { strategyId: 'nested', config: {} } }),
  );
  store.showNode(child);
  const limits = (w: number) => ({ ...stripStrategy, limits: () => ({ min: { w } }) });
  const initial = limits(10);
  const draw = (strategy: LayoutStrategy) =>
    runStrategyForContainer(
      store,
      parentId,
      { w: 100, h: 100 },
      stripStrategy,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      new Map([['nested', strategy as never]]),
    );
  draw(initial);
  const { inputs } = captureTrialInputs(store, () =>
    childrenShowing(store.truth, store.truth.getNode(parentId)!),
  );
  draw(initial);
  expect(trialInputsCurrent(store, inputs)).toBe(true);
  draw(limits(100));
  expect(trialInputsCurrent(store, inputs)).toBe(false);
});

it('invalidates a single-host trial for a resize or a pointer read', () => {
  const store = new Store();
  const parentId = asNodeId('stack');
  store.registerNode(createNode({ id: parentId, container: { strategyId: 'stack', config: {} } }));
  const child = asNodeId('tab');
  store.registerNode(createNode({ id: child, parentId }));
  store.showNode(child);
  const strategy: typeof stackStrategy = {
    ...stackStrategy,
    layout(input) {
      return stackStrategy.layout(
        'pointer' in input ? { ...input, container: { w: 0, h: 0 } } : input,
      );
    },
  };
  const host = new ContainerHost(store, parentId, new Map([['stack', strategy as never]]));
  host.setViewport({ w: 100, h: 100 });
  const capture = () =>
    captureTrialInputs(store, () => childrenShowing(store.truth, store.truth.getNode(parentId)!));
  const { inputs } = capture();
  host.setViewport({ w: 50, h: 100 });
  expect(trialInputsCurrent(store, inputs)).toBe(false);
  const resized = capture();
  expect(resized.outcome.get(child)).toBe('open');
  host.setPointer({ x: 10, y: 10 });
  expect(trialInputsCurrent(store, resized.inputs)).toBe(false);
  expect(capture().outcome.get(child)).not.toBe('open');
  host.destroy();
});

it('uses a measured host even when the navigation registry also serves an unmeasured host', () => {
  const store = new Store();
  const parent = asNodeId('root');
  store.registerNode(createNode({ id: parent, container: { strategyId: 'strip', config: {} } }));
  const registry = new Map([['strip', stripStrategy]]);
  const measured = new ContainerHost(store, parent, registry);
  const unmeasured = new ContainerHost(store, parent, registry);
  measured.setViewport({ w: 100, h: 100 });
  expect(navigationHost(store, parent, undefined, registry)?.viewport()).toEqual({
    w: 100,
    h: 100,
  });
  unmeasured.destroy();
  measured.destroy();
});

it('updates the host input subscription when render mode changes the preferred host', () => {
  const store = new Store();
  const parent = asNodeId('root');
  store.registerNode(
    createNode({
      id: parent,
      container: { strategyId: 'strip', config: {} },
      hints: { render: 'flow' },
    }),
  );
  const registry = new Map([['strip', stripStrategy]]);
  const measured = new ContainerHost(store, parent, registry);
  const unmeasured = new ContainerHost(store, parent, registry);
  measured.setViewport({ w: 100, h: 100 });
  const observed: unknown[] = [];
  const find = () => focusHost(store, parent);
  const release = watchHost(store, parent, find, () => observed.push(find()?.viewport()));
  expect(find()?.viewport()).toBeNull();
  store.setHints(parent, { render: 'placed' });
  measured.setViewport({ w: 150, h: 100 });
  expect(observed).toEqual([
    { w: 100, h: 100 },
    { w: 150, h: 100 },
  ]);
  release();
  unmeasured.destroy();
  measured.destroy();
});

it('restores headless natural sizes when host measurement is rolled back', () => {
  const store = new Store();
  const parent = asNodeId('root');
  const child = asNodeId('child');
  store.registerNode(createNode({ id: parent, container: { strategyId: 'strip', config: {} } }));
  store.registerNode(
    createNode({ id: child, parentId: parent, hints: { sizing: { w: 'content' } } }),
  );
  store.showNode(child);
  const viewport = { w: 300, h: 100 };
  const initial = { w: 120, h: 100 };
  runStrategyForContainer(
    store,
    parent,
    viewport,
    stripStrategy,
    undefined,
    undefined,
    new Map([[child, initial]]),
  );
  const host = new ContainerHost(store, parent, new Map([['strip', stripStrategy]]));
  expect(() =>
    store.transact(() => {
      host.setNaturalSize(child, { w: 200, h: 100 });
      throw new Error('rollback');
    }),
  ).toThrow('rollback');
  host.destroy();
  expect(notedNaturalSizes(store, parent)?.get(child)).toEqual(initial);
});

it('scavenges dead parent references when publishing measurements for a moving pane', () => {
  const store = new Store();
  const child = asNodeId('child');
  const parents = ['first', 'second', 'third'].map(asNodeId);
  for (const parent of parents)
    store.registerNode(createNode({ id: parent, container: { strategyId: 'strip', config: {} } }));
  store.registerNode(createNode({ id: child, parentId: parents[0]! }));
  store.showNode(child);
  const draw = (parent: (typeof parents)[number], width: number) =>
    runStrategyForContainer(
      store,
      parent,
      { w: 300, h: 100 },
      stripStrategy,
      undefined,
      undefined,
      new Map([[child, { w: width, h: 100 }]]),
    );
  const deref = WeakRef.prototype.deref;
  let expiredReads = 0;
  const spy = vi.spyOn(WeakRef.prototype, 'deref').mockImplementation(function (
    this: WeakRef<object>,
  ) {
    const target = deref.call(this);
    if (target instanceof Map && target.get(child)?.w === 101) {
      expiredReads++;
      return undefined;
    }
    return target;
  });
  try {
    draw(parents[0]!, 101);
    store.moveNode(child, parents[1]!);
    store.unregisterNode(parents[0]!);
    draw(parents[1]!, 102);
    expect(expiredReads).toBe(1);
    store.moveNode(child, parents[2]!);
    draw(parents[2]!, 103);
    expect(expiredReads).toBe(1);
  } finally {
    spy.mockRestore();
  }
});

it.each(['filter', 'drag'] as const)('publishes a stable headless %s only once', async (kind) => {
  const store = new Store();
  const parent = asNodeId('root');
  const child = asNodeId('child');
  store.registerNode(createNode({ id: parent, container: { strategyId: 'strip', config: {} } }));
  store.registerNode(createNode({ id: child, parentId: parent }));
  store.showNode(child);
  const changed = vi.fn();
  const stop = watchHost(store, parent, () => focusHost(store, parent), changed);
  const include = () => true;
  const drag = { ids: [child], accepts: () => true };
  for (let frame = 0; frame < 3; frame++) {
    runStrategyForContainer(
      store,
      parent,
      { w: 100, h: 100 },
      stripStrategy,
      undefined,
      undefined,
      undefined,
      undefined,
      kind === 'drag' ? drag : undefined,
      kind === 'filter' ? include : undefined,
    );
    await Promise.resolve();
  }
  expect(changed).toHaveBeenCalledTimes(1);
  stop();
});

it.each(['registry', 'scroll', 'page'] as const)(
  'invalidates a projected layout after its %s changes',
  (input) => {
    const store = new Store();
    const parent = asNodeId('root');
    const child = asNodeId('child');
    const strategy = { ...stripStrategy, depart: () => undefined };
    store.registerNode(createNode({ id: parent, container: { strategyId: 'strip', config: {} } }));
    store.registerNode(createNode({ id: child, parentId: parent }));
    store.showNode(child);
    const registry = new Map([['strip', strategy]]);
    const host = input === 'page' ? undefined : new ContainerHost(store, parent, registry);
    const viewport = { w: 100, h: 100 };
    host?.setViewport(viewport);
    const pager = pageStrategy(stripStrategy);
    const state = { page: 0, inner: undefined };
    const draw = () => runStrategyForContainer(store, parent, viewport, pager, state);
    if (input === 'page') draw();
    if (input === 'scroll') store.setContainerState(parent, {});
    const { inputs } = captureTrialInputs(store, () =>
      input === 'scroll'
        ? [...projectedDepartures(store, store.truth.getNode(parent)!)]
        : childrenShowing(store.truth, store.truth.getNode(parent)!),
    );
    expect(trialInputsCurrent(store, inputs)).toBe(true);
    if (input === 'scroll') host?.setScroll({ x: 0, y: 20 });
    if (input === 'registry') registry.set('strip', { ...strategy });
    if (input === 'page') {
      state.page = 1;
      draw();
    }
    expect(trialInputsCurrent(store, inputs)).toBe(false);
    host?.destroy();
  },
);

it('keeps a watcher disposed when another watcher removes it during attachment', () => {
  const store = new Store();
  const parent = asNodeId('root');
  store.registerNode(createNode({ id: parent, container: { strategyId: 'strip', config: {} } }));
  const find = () => focusHost(store, parent);
  const listener = vi.fn();
  const stopFirst = watchHost(store, parent, find, () => stopSecond());
  const stopSecond = watchHost(store, parent, find, listener);
  const host = new ContainerHost(store, parent, new Map([['strip', stripStrategy]]));
  host.setViewport({ w: 100, h: 100 });
  expect(listener).not.toHaveBeenCalled();
  stopFirst();
  host.destroy();
});

it.each(['filter', 'state', 'registry'] as const)(
  'publishes a changed headless %s once',
  async (changedInput) => {
    const store = new Store();
    const parent = asNodeId('root');
    const a = asNodeId('a');
    const b = asNodeId('b');
    const registry = new Map<string, LayoutStrategy>([['stack', stackStrategy as LayoutStrategy]]);
    store.registerNode(createNode({ id: parent, container: { strategyId: 'stack', config: {} } }));
    for (const id of [a, b]) {
      store.registerNode(createNode({ id, parentId: parent }));
      store.showNode(id);
    }
    let admitted = a;
    const filter = (node: { id: typeof a }) => node.id === admitted;
    const state = { page: 0 };
    const draw = () =>
      runStrategyForContainer(
        store,
        parent,
        { w: 200, h: 100 },
        stackStrategy as LayoutStrategy<unknown, string, unknown>,
        state,
        undefined,
        undefined,
        undefined,
        undefined,
        filter,
        registry,
      );
    const changed = vi.fn();
    const stop = watchHost(store, parent, () => focusHost(store, parent), changed);
    draw();
    await Promise.resolve();
    const initial = headlessLayoutSnapshot(store, store.truth.getNode(parent));

    if (changedInput === 'filter') admitted = b;
    if (changedInput === 'state') state.page = 1;
    if (changedInput === 'registry') registry.set('stack', { ...stackStrategy } as LayoutStrategy);
    draw();
    await Promise.resolve();
    expect(headlessLayoutSnapshot(store, store.truth.getNode(parent))).not.toBe(initial);
    expect(changed).toHaveBeenCalledTimes(2);

    draw();
    await Promise.resolve();
    expect(changed).toHaveBeenCalledTimes(2);
    stop();
  },
);

it('uses the renderer for the render mode in the view being read', () => {
  const store = new Store({ throttle: { dwell: { lifecycle: 100 } } });
  const parent = asNodeId('root');
  store.registerNode(createNode({ id: parent, container: { strategyId: 'strip', config: {} } }));
  store.flushNow();
  const measured = new ContainerHost(store, parent, new Map([['strip', stripStrategy]]));
  measured.setViewport({ w: 100, h: 100 });
  const latest = new ContainerHost(store, parent, new Map());

  store.showNode(parent);
  store.setHints(parent, { render: 'flow' });

  expect(focusLayoutInputs(store, store.truth.getNode(parent)!).viewport).toBeNull();
  expect(focusLayoutInputs(store, store.published.getNode(parent)!).viewport).toEqual({
    w: 100,
    h: 100,
  });
  store.flushNow();
  expect(focusLayoutInputs(store, store.published.getNode(parent)!).viewport).toBeNull();
  latest.destroy();
  measured.destroy();
});
