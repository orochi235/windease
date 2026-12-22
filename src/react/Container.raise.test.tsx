import { act, fireEvent, render } from '@testing-library/react';
import { Suspense, startTransition, useState } from 'react';
import { describe, expect, it } from 'vitest';
import {
  asNodeId,
  createNode,
  desktopStrategy,
  gridStrategy,
  pageStrategy,
  Store,
  stripStrategy,
} from '../index.js';
import { type ChromeMap, Container } from './index.js';
import { Provider } from './Provider.js';
import { StrategyRegistryProvider } from './strategies.js';

const ZONE = asNodeId('z');
const RAISE = { raise: 'click' };
const CHROME: ChromeMap = { panel: ({ node }) => <div>{String(node.id)}</div> };

function renderDesktop(config: Record<string, unknown>, chrome: ChromeMap = CHROME) {
  const store = new Store();
  store.registerNode(
    createNode({ kind: 'zone', id: ZONE, container: { strategyId: 'desktop', config } }),
  );
  for (const id of ['a', 'b']) {
    store.registerNode(
      createNode({
        kind: 'panel',
        id: asNodeId(id),
        parentId: ZONE,
        placement: { x: 0, y: 0 },
        hints: { preferredSize: { w: 50, h: 50 } },
      }),
    );
    store.showNode(asNodeId(id));
  }
  const { container } = render(
    <Provider store={store}>
      <StrategyRegistryProvider strategies={{ desktop: desktopStrategy() as never }}>
        <Container parentId={ZONE} chrome={chrome} viewport={{ w: 200, h: 100 }} affordances />
      </StrategyRegistryProvider>
    </Provider>,
  );
  const clickOn = async (selector: string) => {
    await act(async () => {
      fireEvent.click(container.querySelector(selector) as HTMLElement);
    });
  };
  const pressOn = async (selector: string) => {
    await act(async () => {
      fireEvent.pointerDown(container.querySelector(selector) as HTMLElement, { pointerId: 1 });
    });
  };
  const click = (id: string) => clickOn(`[data-node="${id}"]`);
  return { store, click, clickOn, pressOn };
}

describe("Container with config raise: 'click'", () => {
  it.each(['page', 'grid'] as const)('keeps child order on a %s gutter press', (id) => {
    const store = new Store();
    store.registerNode(
      createNode({
        id: ZONE,
        container: {
          strategyId: id,
          config:
            id === 'page'
              ? { raise: 'click', bar: 0, inner: { axis: 'x', fill: true, resizable: true } }
              : { raise: 'click', cols: 4, rows: 2, fill: false, resizable: true },
        },
      }),
    );
    for (const key of ['a', 'b', 'c']) {
      const child = asNodeId(key);
      store.registerNode(createNode({ id: child, parentId: ZONE }));
      store.showNode(child);
    }
    const { container } = render(
      <Provider store={store}>
        <StrategyRegistryProvider
          strategies={{
            page: pageStrategy(stripStrategy) as never,
            grid: gridStrategy as never,
          }}
        >
          <Container
            parentId={ZONE}
            viewport={{ w: 400, h: 200 }}
            chrome={() => null}
            affordances
          />
        </StrategyRegistryProvider>
      </Provider>,
    );
    const seam = container.querySelector<HTMLElement>(
      `[data-affordance-hit="resize-${id === 'page' ? 'x' : 'y'}-a"]`,
    );
    expect(seam).not.toBeNull();
    fireEvent.pointerDown(seam!, { pointerId: 1 });
    expect(store.getContainerView(ZONE)?.childOrder).toEqual(['a', 'b', 'c']);
  });
  it('keeps DOM slots through a render that never commits', async () => {
    const store = new Store();
    const a = asNodeId('a');
    store.registerNode(
      createNode({ kind: 'zone', id: ZONE, container: { strategyId: 'desktop', config: RAISE } }),
    );
    for (const id of ['a', 'b']) {
      store.registerNode(
        createNode({
          kind: id,
          id: asNodeId(id),
          parentId: ZONE,
          placement: { x: 0, y: 0 },
          hints: { preferredSize: { w: 50, h: 50 } },
        }),
      );
      store.showNode(asNodeId(id));
    }
    const never = new Promise<never>(() => {});
    const Suspended = () => {
      throw never;
    };
    const Pane = () => <i>pane</i>;
    let setPhase!: (phase: 'both' | 'without a') => void;
    function Host() {
      const [phase, set] = useState<'both' | 'without a'>('both');
      setPhase = set;
      return (
        <Container
          parentId={ZONE}
          chrome={phase === 'both' ? { a: Pane, b: Pane } : { b: Pane }}
          viewport={{ w: 200, h: 100 }}
          overlay={phase === 'both' ? null : <Suspended />}
        />
      );
    }
    const { container } = render(
      <Provider store={store}>
        <StrategyRegistryProvider strategies={{ desktop: desktopStrategy() as never }}>
          <Suspense fallback="waiting">
            <Host />
          </Suspense>
        </StrategyRegistryProvider>
      </Provider>,
    );
    const order = () =>
      [...container.querySelectorAll('[data-node]')].map((el) => el.getAttribute('data-node'));
    await act(async () => store.raise(a));
    expect(order()).toEqual(['a', 'b']);
    await act(async () => startTransition(() => setPhase('without a')));
    await act(async () => store.setMeta(a, { title: 'A' }));
    expect(order()).toEqual(['a', 'b']);
  });
  it('allows a chrome click to remove the pane before its wrapper raises', async () => {
    const { store, clickOn } = renderDesktop(
      { raise: 'click' },
      {
        panel: ({ node }) => (
          <button type="button" onClick={() => store.unregisterNode(node.id)}>
            Close
          </button>
        ),
      },
    );
    await clickOn('[data-node="a"] button');
    expect(store.getNode(asNodeId('a'))).toBeUndefined();
    expect(store.getContainerView(ZONE)?.childOrder).toEqual(['b']);
  });

  it('raises a child that has no focus capability when it is clicked', async () => {
    const { store, click } = renderDesktop({ raise: 'click' });
    await click('a');
    expect(store.getContainerView(ZONE)?.childOrder).toEqual(['a', 'b']);
    expect(store.getPlacement(asNodeId('a')).rank).toBe(1);
  });

  it("does nothing on click under 'focus'", async () => {
    const { store, click } = renderDesktop({ raise: 'focus' });
    await click('a');
    expect(store.getContainerView(ZONE)?.childOrder).toEqual(['a', 'b']);
  });

  it("does nothing on click when the container is locked against 'arrange'", async () => {
    const { store, click } = renderDesktop({ raise: 'click' });
    store.setLock(ZONE, { arrange: true });
    await click('a');
    expect(store.getContainerView(ZONE)?.childOrder).toEqual(['a', 'b']);
  });

  it('raises a window whose title band is pressed', async () => {
    const { store, pressOn } = renderDesktop({ raise: 'click', drag: true });
    await pressOn('[data-affordance-hit="desktop:drag:a"]');
    expect(store.getContainerView(ZONE)?.childOrder).toEqual(['a', 'b']);
    expect(store.getPlacement(asNodeId('a')).rank).toBe(1);
  });

  it('raises a window whose minimize box is clicked', async () => {
    const { store, clickOn } = renderDesktop({ raise: 'click', minimizable: true });
    await clickOn('[data-affordance-hit="desktop:minimize:a"]');
    expect(store.getContainerView(ZONE)?.childOrder).toEqual(['a', 'b']);
    expect(store.getPlacement(asNodeId('a')).rank).toBe(1);
  });

  it('leaves the order alone when the parent does not raise', async () => {
    const { store, pressOn } = renderDesktop({ drag: true });
    await pressOn('[data-affordance-hit="desktop:drag:a"]');
    expect(store.getContainerView(ZONE)?.childOrder).toEqual(['a', 'b']);
  });
});
