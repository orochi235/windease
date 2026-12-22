import { fireEvent, render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { asNodeId, createNode, desktopStrategy, gridStrategy, Store } from '../index.js';
import type { LayoutStrategy } from '../layout-types.js';
import { type ChromeMap, Container } from './index.js';
import { Provider } from './Provider.js';
import { StrategyRegistryProvider } from './strategies.js';

const ZONE = asNodeId('z');
const CHROME: ChromeMap = { panel: ({ node }) => <div>{String(node.id)}</div> };

function renderZone(strategyId: string, strategies: Record<string, unknown>, config = {}) {
  const store = new Store();
  store.registerNode(createNode({ kind: 'zone', id: ZONE, container: { strategyId, config } }));
  for (const [id, x] of [
    ['a', 0],
    ['b', 20],
  ] as const) {
    store.registerNode(
      createNode({
        kind: 'panel',
        id: asNodeId(id),
        parentId: ZONE,
        placement: { x, y: 0 },
        hints: { preferredSize: { w: 50, h: 50 } },
      }),
    );
    store.showNode(asNodeId(id));
  }
  const { container } = render(
    <Provider store={store}>
      <StrategyRegistryProvider strategies={strategies as never}>
        <Container parentId={ZONE} chrome={CHROME} viewport={{ w: 200, h: 100 }} affordances />
      </StrategyRegistryProvider>
    </Provider>,
  );
  const zIndexOf = (id: string) =>
    (container.querySelector(`[data-node="${id}"]`) as HTMLElement).style.zIndex;
  return { zIndexOf, container };
}

describe('Container z-index', () => {
  it("stacks a child by its placement's z", () => {
    const { zIndexOf } = renderZone('desktop', { desktop: desktopStrategy() });
    expect([zIndexOf('a'), zIndexOf('b')]).toEqual(['1', '2']);
  });

  it('keeps the higher fractional layer above a later overlapping pane', () => {
    const fractional: LayoutStrategy<void, string> = {
      name: 'fractional',
      layout: () => ({
        placements: new Map([
          ['a', { x: 0, y: 0, z: 0.4, w: 100, h: 100 }],
          ['b', { x: 40, y: 0, z: 0.1, w: 100, h: 100 }],
        ]),
        affordances: ['a', 'b'].map((id, i) => ({
          id: `band-${id}`,
          childId: id,
          kind: 'drag-xy' as const,
          rect: { x: 40 * i, y: 0, w: 100, h: 20, z: i === 0 ? 0.4 : 0.1 },
        })),
      }),
    };
    const { zIndexOf, container } = renderZone('fractional', { fractional });
    expect(Number(zIndexOf('a'))).toBeGreaterThan(Number(zIndexOf('b')));
    for (const id of ['a', 'b']) {
      const band = container.querySelector<HTMLElement>(`[data-affordance-hit="band-${id}"]`);
      expect(Number(band?.style.zIndex)).toBe(Number(zIndexOf(id)));
    }
  });

  it('paints a fractional seam between panes whose depths are integers', () => {
    const fractional: LayoutStrategy<void> = {
      name: 'fractional',
      layout: () => ({
        placements: new Map([
          ['a', { x: 0, y: 0, z: 1, w: 100, h: 100 }],
          ['b', { x: 40, y: 0, z: 2, w: 100, h: 100 }],
        ]),
        affordances: [
          {
            id: 'seam',
            kind: 'drag-xy',
            rect: { x: 50, y: 0, z: 1.75, w: 4, h: 100 },
          },
        ],
      }),
    };
    const { zIndexOf, container } = renderZone('fractional', { fractional });
    const seam = container.querySelector<HTMLElement>('[data-affordance-hit="seam"]')!;
    expect(Number(seam.style.zIndex)).toBeGreaterThanOrEqual(Number(zIndexOf('a')));
    expect(Number(seam.style.zIndex)).toBeLessThan(Number(zIndexOf('b')));
  });

  it('raises matching placed depths in store order while retaining DOM slots', () => {
    const tied: LayoutStrategy<void, string> = {
      name: 'tied',
      layout: () => ({
        placements: new Map([
          ['a', { x: 0, y: 0, z: 0, w: 100, h: 100 }],
          ['b', { x: 40, y: 0, z: 0, w: 100, h: 100 }],
        ]),
        affordances: ['a', 'b'].map((id, i) => ({
          id: `band-${id}`,
          childId: id,
          kind: 'drag-xy' as const,
          rect: { x: 40 * i, y: 0, w: 100, h: 20, z: 0 },
        })),
      }),
    };
    const { zIndexOf, container } = renderZone('tied', { tied }, { raise: 'click' });
    const a = container.querySelector<HTMLElement>('[data-node="a"]')!;
    expect(Number(zIndexOf('a'))).toBeLessThan(Number(zIndexOf('b')));
    fireEvent.click(a);
    expect(Number(zIndexOf('a'))).toBeGreaterThan(Number(zIndexOf('b')));
    for (const id of ['a', 'b']) {
      const band = container.querySelector<HTMLElement>(`[data-affordance-hit="band-${id}"]`);
      expect(Number(band?.style.zIndex)).toBe(Number(zIndexOf(id)));
    }
    expect(container.querySelector('[data-node]')).toBe(a);
  });

  it('gives a child at depth zero a stacking context to hold its contents', () => {
    const { zIndexOf } = renderZone('grid', { grid: gridStrategy });
    expect(zIndexOf('a')).toBe('0');
  });
});
