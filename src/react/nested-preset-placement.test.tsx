import { act, render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { asNodeId, Store } from '../index.js';
import { stripStrategy } from '../layout/strip/index.js';
import { Panel, Provider, StrategyRegistryProvider, Zone } from './index.js';

/** The wrapper a strategy-computed rect is applied to, or the element itself
 *  when `<Container>` renders it. */
const boxOf = (root: HTMLElement, id: string) => {
  const frame = root.querySelector(`[data-node="${id}"]`)?.parentElement;
  const box = frame?.style.display === 'contents' ? frame.parentElement : frame;
  return box?.getAttribute('style');
};

describe('a nested container preset is placed by its parent strategy', () => {
  it('places a <Zone> and a <Panel container> alongside a leaf sibling', () => {
    const store = new Store();
    const { container } = render(
      <Provider store={store}>
        <StrategyRegistryProvider strategies={{ stack: stripStrategy as never }}>
          <Zone
            id={asNodeId('root')}
            strategyId="stack"
            config={{ axis: 'x', fill: true }}
            viewport={{ w: 600, h: 300 }}
          >
            <Zone id={asNodeId('left')} strategyId="stack" config={{ axis: 'y', fill: true }} />
            <Panel
              id={asNodeId('mid')}
              container={{ strategyId: 'stack', config: { axis: 'y', fill: true } }}
            />
            <Panel id={asNodeId('right')} />
          </Zone>
        </StrategyRegistryProvider>
      </Provider>,
    );

    expect(boxOf(container, 'left')).toContain('left: 0px');
    expect(boxOf(container, 'mid')).toContain('left: 200px');
    expect(boxOf(container, 'right')).toContain('left: 400px');
  });
});

it('follows a live change of the render hint both ways, with its panes mounted', async () => {
  const store = new Store();
  const [zone, a, b] = [asNodeId('hinted'), asNodeId('hinted-a'), asNodeId('hinted-b')];
  const { container } = render(
    <Provider store={store}>
      <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
        <Zone
          id={zone}
          strategyId="strip"
          config={{ axis: 'x', fill: true }}
          hints={{ render: 'flow' }}
          viewport={{ w: 200, h: 100 }}
        >
          <Panel id={a} />
          <Panel id={b} />
        </Zone>
      </StrategyRegistryProvider>
    </Provider>,
  );
  const pane = container.querySelector('[data-node="hinted-b"]');
  const placed = () =>
    container.querySelector<HTMLElement>('[data-placement-box="hinted-b"]')?.style.left;
  expect(placed()).toBeUndefined();
  await act(async () => store.setHints(zone, { render: 'placed' }));
  expect(placed()).toBe('100px');
  await act(async () => store.setHints(zone, { render: 'flow' }));
  expect(placed()).toBeUndefined();
  expect(container.querySelector('[data-node="hinted-b"]')).toBe(pane);
});

it('leaves the panes of a container Panel to CSS while its render hint says flow', async () => {
  const store = new Store();
  const panel = asNodeId('flow-host');
  const { getByTestId } = render(
    <Provider store={store}>
      <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
        <Zone strategyId="strip" viewport={{ w: 200, h: 100 }}>
          <Panel id={panel} container={{ strategyId: 'strip' }} data-testid="host">
            <Panel id={asNodeId('flow-child')} />
          </Panel>
        </Zone>
      </StrategyRegistryProvider>
    </Provider>,
  );
  // Only a panel that places its children is made the box they are placed in.
  expect(getByTestId('host').style.position).toBe('relative');
  await act(async () => store.setHints(panel, { render: 'flow' }));
  expect(getByTestId('host').style.position).toBe('');
});
