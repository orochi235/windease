import { fireEvent, render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { asNodeId, createNode, Store, stripStrategy } from '../index.js';
import { Container } from './Container.js';
import { Provider } from './Provider.js';
import { StrategyRegistryProvider } from './strategies.js';

const Z = asNodeId('z');

describe('a pointer drag on an end-aligned strip seam', () => {
  it.each([
    ['fills the row, then trades widths', 250, 100, [-50, -70], { a: 80, b: 170 }],
    ['opens slack, then fills the row again', 300, 150, [10, -10], { a: 140, b: 160 }],
  ] as const)('%s in one press', (_, w, size, moves, expected) => {
    const store = new Store();
    store.registerNode(
      createNode({
        kind: 'zone',
        id: Z,
        container: { strategyId: 'strip', config: { axis: 'x', justify: 'end' } },
      }),
    );
    store.showNode(Z);
    for (const name of ['a', 'b']) {
      const id = asNodeId(name);
      store.registerNode(
        createNode({ kind: 'panel', id, parentId: Z, placement: { size: { w: size } } }),
      );
      store.showNode(id);
    }
    const { container } = render(
      <Provider store={store}>
        <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
          <Container parentId={Z} chrome={{}} viewport={{ w, h: 100 }} affordances />
        </StrategyRegistryProvider>
      </Provider>,
    );
    const hit = container.querySelector<HTMLElement>('[data-affordance-hit="resize-x-a"]')!;
    const start = w - size;
    const drawAt = (x: number) => {
      hit.getBoundingClientRect = () => DOMRect.fromRect({ x: x - 6, width: 12, height: 100 });
    };
    drawAt(start);
    fireEvent.pointerDown(hit, { pointerId: 1, clientX: start, clientY: 30 });
    for (const dx of moves) {
      fireEvent.pointerMove(hit, { pointerId: 1, clientX: start + dx, clientY: 30 });
      drawAt(start + dx);
    }
    fireEvent.pointerUp(hit, { pointerId: 1, clientX: start + moves[1], clientY: 30 });
    const widthOf = (id: string) => {
      const stored = store.getNode(asNodeId(id))?.membership?.placement?.size;
      return (stored as { w?: number } | undefined)?.w;
    };
    expect({ a: widthOf('a') ?? size, b: widthOf('b') }).toEqual(expected);
  });
});
