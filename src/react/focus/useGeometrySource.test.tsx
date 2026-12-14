import { act, render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { asNodeId, createNode, type GeometrySource, Store, stripStrategy } from '../../index.js';
import { Container } from '../Container.js';
import { Provider } from '../Provider.js';
import { StrategyRegistryProvider } from '../strategies.js';
import { GeometryProvider, useGeometrySource } from './useGeometrySource.js';

function makeStore(): Store {
  const s = new Store();
  const z = asNodeId('z');
  s.registerNode(
    createNode({
      kind: 'zone',
      container: { strategyId: 'strip', config: { axis: 'x', fill: true } },
      id: z,
    }),
  );
  s.showNode(z);
  for (const c of ['a', 'b']) {
    const nid = asNodeId(c);
    s.registerNode(createNode({ kind: 'panel', focus: true, id: nid, parentId: z }));
    s.showNode(nid);
  }
  return s;
}

/** Hands the source out so the test can read it after mount, the way a keydown
 *  handler does. A render-phase read is always empty: `<Container>` fills the
 *  registry from an effect, and nothing re-renders a reader when it does. */
function Probe({ onSource }: { onSource: (g: GeometrySource) => void }) {
  onSource(useGeometrySource());
  return null;
}

function mount(store = makeStore(), strategy = stripStrategy) {
  let geometry: GeometrySource | null = null;
  render(
    <Provider store={store}>
      <StrategyRegistryProvider strategies={{ strip: strategy as never }}>
        <GeometryProvider>
          <Container parentId={asNodeId('z')} chrome={() => null} viewport={{ w: 200, h: 100 }} />
          <Probe
            onSource={(g) => {
              geometry = g;
            }}
          />
        </GeometryProvider>
      </StrategyRegistryProvider>
    </Provider>,
  );
  if (!geometry) throw new Error('Probe never rendered');
  return geometry as GeometrySource;
}

describe('useGeometrySource', () => {
  it('reports a rect for every placed child', () => {
    const geometry = mount();
    expect(geometry.rectOf(asNodeId('a'))?.w).toBeGreaterThan(0);
    expect(geometry.rectOf(asNodeId('b'))?.w).toBeGreaterThan(0);
  });

  it('lays the two children of a 200px row side by side', () => {
    const geometry = mount();
    const a = geometry.rectOf(asNodeId('a'));
    const b = geometry.rectOf(asNodeId('b'));
    if (!a || !b) throw new Error('both children should be placed');
    expect(b.x).toBeGreaterThanOrEqual(a.x + a.w);
  });

  it('reports null for a node nobody placed', () => {
    const geometry = mount();
    expect(geometry.rectOf(asNodeId('nope'))).toBeNull();
  });

  it('distinguishes explicitly withheld children from unmeasured nodes', async () => {
    const store = makeStore();
    const a = asNodeId('a');
    const b = asNodeId('b');
    const geometry = mount(store);
    expect(geometry.isPlaced?.(a)).toBe(true);
    expect(geometry.isPlaced?.(b)).toBe(true);
    expect(geometry.isPlaced?.(asNodeId('missing'))).toBeUndefined();

    await act(async () => store.updateContainerConfig(asNodeId('z'), { maxItems: 1 }));
    expect(geometry.isPlaced?.(a)).toBe(true);
    expect(geometry.rectOf(b)).toBeNull();
    expect(geometry.isPlaced?.(b)).toBe(false);

    await act(async () => store.updateContainerConfig(asNodeId('z'), { maxItems: 2 }));
    expect(geometry.isPlaced?.(b)).toBe(true);
  });

  it('publishes collapse changes even when a pane keeps the same bounds', async () => {
    const store = makeStore();
    const pane = asNodeId('a');
    const geometry = mount(store, {
      ...stripStrategy,
      configSpec: { ...stripStrategy.configSpec, markCollapsed: 'boolean' },
      layout(input) {
        const result = stripStrategy.layout(input);
        const rect = result.placements.get(pane);
        if (rect && input.options.markCollapsed === true) {
          return {
            ...result,
            placements: new Map(result.placements).set(pane, { ...rect, collapsed: true }),
          };
        }
        return result;
      },
    });
    const before = geometry.rectOf(pane);
    expect(geometry.isCollapsed?.(pane)).toBe(false);
    await act(async () => store.updateContainerConfig(asNodeId('z'), { markCollapsed: true }));
    expect(geometry.rectOf(pane)).toMatchObject(before!);
    expect(geometry.isCollapsed?.(pane)).toBe(true);
    await act(async () => store.updateContainerConfig(asNodeId('z'), { markCollapsed: false }));
    expect(geometry.isCollapsed?.(pane)).toBe(false);
  });
});
