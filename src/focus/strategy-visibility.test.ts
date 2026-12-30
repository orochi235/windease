import { expect, it } from 'vitest';
import { createNode } from '../constructors.js';
import { ContainerHost } from '../container-host/index.js';
import { stackStrategy } from '../layout/stack.js';
import { asNodeId } from '../node.js';
import { Store } from '../store/index.js';
import { captureTrialInputs, trialInputsCurrent } from '../store/trial.js';
import { layoutAdmissions } from './strategy-visibility.js';

it('rechecks wrapper admission for the projected placement', () => {
  const store = new Store();
  const parentId = asNodeId('stack');
  const childId = asNodeId('tab');
  store.registerNode(createNode({ id: parentId, container: { strategyId: 'stack' } }));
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
