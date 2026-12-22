import { fireEvent, render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { asNodeId, createNode, desktopStrategy, gridStrategy, Store } from '../index.js';
import type { LayoutStrategy } from '../layout-types.js';
import { type ChromeMap, Container, Panel, Zone } from './index.js';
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

/** `a` and `b` under `strategy`, drawn by each host that paints strategy depths. */
function renderOverlap(
  host: 'Container' | 'raising Container' | 'Zone',
  strategy: LayoutStrategy<void>,
) {
  const store = new Store();
  const strategies = { overlapping: strategy } as never;
  const [a, b] = [asNodeId('a'), asNodeId('b')];
  if (host === 'Zone') {
    return render(
      <Provider store={store}>
        <StrategyRegistryProvider strategies={strategies}>
          <Zone id={ZONE} strategyId="overlapping" viewport={{ w: 200, h: 100 }} affordances>
            <Panel id={a} />
            <Panel id={b} />
          </Zone>
        </StrategyRegistryProvider>
      </Provider>,
    );
  }
  const config = host === 'Container' ? {} : { raise: 'click' };
  store.registerNode(createNode({ id: ZONE, container: { strategyId: 'overlapping', config } }));
  for (const id of [a, b]) {
    store.registerNode(createNode({ kind: 'panel', id, parentId: ZONE }));
    store.showNode(id);
  }
  return render(
    <Provider store={store}>
      <StrategyRegistryProvider strategies={strategies}>
        <Container parentId={ZONE} chrome={CHROME} viewport={{ w: 200, h: 100 }} affordances />
      </StrategyRegistryProvider>
    </Provider>,
  );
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

  it.each([
    { name: 'integer panes', panes: [0, 1], controls: [0.25, 0.75], order: 'a low high b' },
    { name: 'fractional panes', panes: [0, 0.5], controls: [0.2, 0.3], order: 'a low high b' },
    { name: 'controls above every pane', panes: [0, 0.5], controls: [1, 2], order: 'a b low high' },
  ])('stacks two controls by depth, in either list order, with $name', (scene) => {
    const [low, high] = scene.controls.map((z, i) => ({
      id: ['low', 'high'][i]!,
      kind: 'drag-xy' as const,
      rect: { x: 50, y: 0, z, w: 40, h: 40 },
    }));
    for (const affordances of [
      [low!, high!],
      [high!, low!],
    ]) {
      const overlapping: LayoutStrategy<void> = {
        name: 'overlapping',
        layout: () => ({
          placements: new Map(
            scene.panes.map((z, i) => [['a', 'b'][i]!, { x: 40 * i, y: 0, z, w: 100, h: 100 }]),
          ),
          affordances,
        }),
      };
      for (const host of ['Container', 'raising Container', 'Zone'] as const) {
        const { container, unmount } = renderOverlap(host, overlapping);
        const depth = (selector: string) =>
          Number(container.querySelector<HTMLElement>(selector)?.style.zIndex);
        const depths = scene.order
          .split(' ')
          .map((id) =>
            depth(
              id.length === 1
                ? `[data-placement-box="${id}"], [data-node="${id}"]`
                : `[data-affordance-hit="${id}"]`,
            ),
          );
        // A control draws after the panes, so it may share the depth of the one below it.
        const at = (id: string) => depths[scene.order.split(' ').indexOf(id)]!;
        expect(depths, host).toEqual([...depths].sort((a, b) => a - b));
        expect(at('low'), host).toBeLessThan(at('high'));
        expect(at('a'), host).toBeLessThan(at('b'));
        if (scene.order.endsWith('b')) expect(at('high'), host).toBeLessThan(at('b'));
        unmount();
      }
    }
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
