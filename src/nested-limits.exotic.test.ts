import { expect, it } from 'vitest';
import { stripStrategy } from './layout/strip/index.js';
import { asNodeId } from './node.js';
import { runStrategyForContainer } from './run-strategy.js';
import { deserialize, type SerializedNode } from './snapshot/index.js';

it('lays out a hydrated strip chain beyond the call stack limit', () => {
  const depth = 11_000;
  const nodes: SerializedNode[] = Array.from({ length: depth }, (_, index) => ({
    id: String(index),
    lifecycle: 'visible',
    ...(index === 0 ? {} : { membership: { parentId: String(index - 1), placement: {} } }),
    ...(index < depth - 1
      ? {
          container: {
            strategyId: 'strip',
            config: {},
            childOrder: [String(index + 1)],
            allowsPinning: true,
          },
        }
      : { hints: { minSize: { w: 120, h: 10 } } }),
  }));
  const store = deserialize({ version: 5, rootIds: ['0'], focusedId: null, nodes });
  const result = runStrategyForContainer(
    store,
    asNodeId('0'),
    { w: 200, h: 100 },
    stripStrategy,
    undefined,
  );
  expect(result.placements.get(asNodeId('1'))?.w).toBe(120);
}, 30_000);
