import { expect, it, vi } from 'vitest';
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
      if (x === 1) queue.push({ x: 2, y: 0 });
    },
  );
  queue.push({ x: 1, y: 0 });
  queue.clear();
  expect(cancel).toHaveBeenCalledWith(2);
  queue.push({ x: 3, y: 0 });
  callbacks.get(2)?.();
  expect(received).toEqual([1]);
  callbacks.get(3)?.();
  expect(received).toEqual([1, 3]);
});
