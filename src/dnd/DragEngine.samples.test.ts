import { expect, it, vi } from 'vitest';
import { createNode } from '../constructors.js';
import { asNodeId } from '../node.js';
import { onScreen } from '../space.js';
import { Store } from '../store/index.js';
import { DragEngine } from './DragEngine/index.js';
import { SampleQueue } from './DragEngine/samples.js';

it('cancels the reentrant deferred request scheduled by an inline callback', () => {
  const callbacks = new Map<number, () => void>();
  const cancel = vi.fn();
  let count = 0;
  const received: number[] = [];
  const queue = new SampleQueue(
    {
      request(callback) {
        const id = ++count;
        if (id === 1) callback();
        else callbacks.set(id, callback);
        return id;
      },
      cancel,
    },
    ({ x }) => {
      received.push(x);
      if (x === 1) queue.push(onScreen({ x: 2, y: 0 }));
    },
  );
  queue.push(onScreen({ x: 1, y: 0 }));
  queue.clear();
  expect(cancel).toHaveBeenCalledWith(2);
  queue.push(onScreen({ x: 3, y: 0 }));
  callbacks.get(2)?.();
  expect(received).toEqual([1]);
  callbacks.get(3)?.();
  expect(received).toEqual([1, 3]);
});

it('publishes geometry updates when auto-scroll leaves the hover and cursor unchanged', () => {
  const store = new Store();
  const source = asNodeId('source');
  const destination = asNodeId('destination');
  const moving = asNodeId('moving');
  for (const id of [source, destination]) {
    store.registerNode(createNode({ id, container: { strategyId: 'strip', config: {} } }));
  }
  store.registerNode(createNode({ id: moving, parentId: source }));
  const frames: (() => void)[] = [];
  const engine = new DragEngine(store, {
    schedule: { request: (frame) => frames.push(frame), cancel: () => {} },
  });
  const bounds = () => ({ x: 0, y: 0, w: 100, h: 100, z: 0 });
  let scroll = 0;
  engine.addDropTarget(destination, {
    bounds,
    getInsertionIndex: () => 0,
    scroll: {
      bounds,
      by: () => {
        scroll++;
        return true;
      },
    },
  });
  engine.tryBegin(moving);
  const visibleOffsets: number[] = [];
  engine.subscribe((state) => {
    if (state?.hover?.targetId === destination) visibleOffsets.push(scroll);
  });
  engine.updateHoverByPoint(50, 95);
  frames.shift()?.();
  frames.shift()?.();

  expect(visibleOffsets).toEqual([1, 2]);
  engine.cancel();
});
