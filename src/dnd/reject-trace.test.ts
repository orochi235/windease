import { expect, it } from 'vitest';
import { createNode } from '../constructors.js';
import { DragEngine } from '../drag-engine/index.js';
import { asNodeId } from '../node.js';
import { Store } from '../store/index.js';
import { captureTrace } from '../test-utils/capture-trace.js';
import { traceReject } from './reject-trace.js';

it('bounds the number of retained diagnostics as rejection reasons change', () => {
  const seen = new Set<string>();
  const traces = captureTrace('dnd');
  for (let count = 0; count < 100; count++) {
    traceReject(seen, 'target', `count ${count}`);
  }
  traceReject(seen, 'target', 'count 99');
  expect(seen.size).toBeLessThan(100);
  expect(traces.matching(/target: REJECT.*count 99/)).toHaveLength(1);
});

it('deduplicates the same refusal independently for concurrent drags', () => {
  const source = asNodeId('source');
  const target = asNodeId('target');
  const pane = asNodeId('pane');
  const createEngine = () => {
    const store = new Store();
    store.registerNode(createNode({ id: source, container: { strategyId: 'strip', config: {} } }));
    store.registerNode(
      createNode({ id: target, container: { strategyId: 'strip', config: { accepts: false } } }),
    );
    store.registerNode(createNode({ id: pane, parentId: source }));
    const engine = new DragEngine(store);
    engine.addDropTarget(target, { bounds: () => ({ x: 0, y: 0, z: 0, w: 100, h: 100 }) });
    return engine;
  };
  const first = createEngine();
  const second = createEngine();
  const traces = captureTrace('dnd');
  const refusals = () => traces.matching(/target: REJECT.*accepts: false/);

  expect(first.tryBegin(pane)).toBe(true);
  first.updateHoverByPoint(25, 25);
  expect(refusals()).toHaveLength(1);
  expect(second.tryBegin(pane)).toBe(true);
  first.updateHoverByPoint(50, 50);
  expect(refusals()).toHaveLength(1);
  second.updateHoverByPoint(50, 50);
  second.updateHoverByPoint(75, 75);
  expect(refusals()).toHaveLength(2);
});
