import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createNode } from '../constructors.js';
import { stripStrategy } from '../index.js';
import { asNodeId } from '../node.js';
import { Store } from '../store/index.js';
import { FakeClock } from '../test-utils/fake-clock.js';
import { useChildren, useNode } from './hooks.js';
import { Provider } from './Provider.js';
import { Panel, Zone } from './presets/index.js';
import { StrategyRegistryProvider } from './strategies.js';

const nid = (s: string) => asNodeId(s);
const zone = (id: string) =>
  createNode({
    kind: 'zone',
    container: { strategyId: 'grid', config: {} },
    id: nid(id),
  });
const panel = (id: string, parentId: string) =>
  createNode({
    kind: 'panel',
    focus: true,
    id: nid(id),
    parentId: nid(parentId),
  });

function Probe({ id }: { id: string }) {
  const node = useNode(nid(id));
  const children = useChildren(nid(id));
  return (
    <div>
      <span data-testid="present">{node ? 'yes' : 'no'}</span>
      <span data-testid="children">{children.length}</span>
    </div>
  );
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('React under throttling', () => {
  it('does not loop useSyncExternalStore and reflects the flush', () => {
    const clock = new FakeClock();
    const store = new Store({ throttle: { notifyMs: 32 }, clock });
    store.registerNode(zone('z'));
    store.flushNow();

    render(
      <Provider store={store}>
        <Probe id="z" />
      </Provider>,
    );
    expect(screen.getByTestId('present').textContent).toBe('yes');
    expect(screen.getByTestId('children').textContent).toBe('0');

    act(() => {
      store.registerNode(panel('p', 'z'));
    });
    // Still inside the window — the layout must not have moved yet.
    expect(screen.getByTestId('children').textContent).toBe('0');

    act(() => {
      clock.advance(32);
    });
    expect(screen.getByTestId('children').textContent).toBe('1');
  });

  it('renders an un-throttled store exactly as before', async () => {
    const store = new Store();
    store.registerNode(zone('z'));

    render(
      <Provider store={store}>
        <Probe id="z" />
      </Provider>,
    );
    expect(screen.getByTestId('present').textContent).toBe('yes');

    await act(async () => {
      store.registerNode(panel('p', 'z'));
      await Promise.resolve();
    });
    expect(screen.getByTestId('children').textContent).toBe('1');
  });
});

describe('presets under a lifecycle dwell', () => {
  const strip = { strategyId: 'strip', config: { axis: 'x' as const, fill: true } };

  it.each(['Zone', 'Panel'] as const)(
    'draws a JSX pane of a %s once beside renderImperative',
    async (host) => {
      vi.stubGlobal(
        'ResizeObserver',
        class {
          constructor(private callback: ResizeObserverCallback) {}
          observe(target: Element) {
            const entry = { target, contentRect: { width: 200, height: 100 } };
            this.callback([entry as ResizeObserverEntry], this);
          }
          unobserve() {}
          disconnect() {}
        },
      );
      const clock = new FakeClock();
      const store = new Store({ throttle: { dwell: { lifecycle: 50 } }, clock });
      const pane = <Panel id={nid('pane')} />;
      const renderImperative = () => <i data-testid="imperative" />;
      const { container } = render(
        <Provider store={store}>
          <StrategyRegistryProvider strategies={{ strip: stripStrategy }}>
            {host === 'Zone' ? (
              <Zone id={nid('host')} {...strip} renderImperative={renderImperative}>
                {pane}
              </Zone>
            ) : (
              <Zone id={nid('root')} {...strip}>
                <Panel id={nid('host')} container={strip} renderImperative={renderImperative}>
                  {pane}
                </Panel>
              </Zone>
            )}
          </StrategyRegistryProvider>
        </Provider>,
      );
      await act(async () => clock.advance(200));
      expect(store.published.getNode(nid('pane'))?.lifecycle.state).toBe('visible');
      expect(container.querySelectorAll('[data-node="pane"]')).toHaveLength(1);
      expect(screen.queryByTestId('imperative')).toBeNull();
    },
  );
});

it('keeps a reorder made before the config that allows it has published', async () => {
  const clock = new FakeClock();
  const store = new Store({ throttle: { notifyMs: 50 }, clock });
  const tree = (title: string) => (
    <Provider store={store}>
      <Zone id={nid('z')} strategyId="strip" title={title}>
        <Panel id={nid('a')} />
        <Panel id={nid('b')} />
      </Zone>
    </Provider>
  );
  const { rerender } = render(tree('before'));
  await act(async () => clock.advance(50));
  await act(async () => {
    store.updateContainerConfig(nid('z'), { reorder: true });
    store.setChildOrder(nid('z'), [nid('b'), nid('a')]);
    rerender(tree('after'));
  });
  expect(store.published.getNode(nid('z'))?.container?.config).toEqual({});
  expect(store.truth.getContainerView(nid('z'))?.childOrder).toEqual(['b', 'a']);
  await act(async () => clock.advance(50));
  expect(store.published.getContainerView(nid('z'))?.childOrder).toEqual(['b', 'a']);
});
