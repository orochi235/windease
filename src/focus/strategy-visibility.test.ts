import { expect, it } from 'vitest';
import { createNode } from '../constructors.js';
import { ContainerHost } from '../container-host/index.js';
import { stackStrategy } from '../layout/stack.js';
import { stripStrategy } from '../layout/strip/index.js';
import type { LayoutStrategy } from '../layout-types.js';
import { asNodeId } from '../node.js';
import { runStrategyForContainer } from '../run-strategy.js';
import { childrenShowing } from '../showing.js';
import { Store } from '../store/index.js';
import { captureTrialInputs, trialInputsCurrent } from '../store/trial.js';
import { layoutAdmissions } from './strategy-visibility.js';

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
