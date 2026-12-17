export default { title: 'Stack' };

import type { Story } from '@ladle/react';
import { useLayoutEffect, useState } from 'react';
import { asNodeId, createNode, Store, stackStrategy } from '../../index.js';
import {
  type ChromeMap,
  Container,
  Provider,
  StrategyRegistryProvider,
  useStack,
} from '../index.js';
import './windease.css';

const STRATEGIES = { stack: stackStrategy as never };
const ZONE_ID = asNodeId('stack');
const FIRST = asNodeId('stack-1');
const DEFAULTS = { gap: 8, padding: 8 };
const SIZE = { w: 260, h: 280 };

interface Args {
  gap: number;
  padding: number;
}

function makeStack(padding: number) {
  const store = new Store();
  store.registerNode(
    createNode({
      kind: 'zone',
      container: { strategyId: 'stack', config: { activeId: FIRST, headerSize: 36, padding } },
      id: ZONE_ID,
    }),
  );
  for (let i = 1; i <= 3; i++) {
    const id = asNodeId(`stack-${i}`);
    store.registerNode(
      createNode({ kind: 'panel', id, parentId: ZONE_ID, meta: { title: `Item ${i}` } }),
    );
    store.showNode(id);
  }
  return store;
}

const chrome: ChromeMap = {
  panel: ({ node }) => (
    <div className="windease-panel">
      <header className="windease-panel__title">{String(node.meta?.title ?? node.id)}</header>
    </div>
  ),
};

function StackButtons({ gap }: { gap: number }) {
  const { tabs, activeId, activate, band } = useStack(ZONE_ID);
  if (!band) return null;
  return (
    <nav
      aria-label="Stack panes"
      style={{
        position: 'absolute',
        top: band.y,
        left: band.x,
        width: band.w,
        height: band.h,
        zIndex: 2,
        pointerEvents: 'auto',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap,
      }}
    >
      {tabs.map(({ id, title }) => (
        <button type="button" key={id} aria-pressed={id === activeId} onClick={() => activate(id)}>
          {title}
        </button>
      ))}
    </nav>
  );
}

export const Stack: Story<Partial<Args>> = ({ gap = DEFAULTS.gap, padding = DEFAULTS.padding }) => {
  const [store] = useState(() => makeStack(padding));
  useLayoutEffect(() => {
    store.updateContainerConfig(ZONE_ID, { padding });
  }, [store, padding]);

  return (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={STRATEGIES}>
        <Container
          parentId={ZONE_ID}
          chrome={chrome}
          viewport={SIZE}
          className="windease-zone"
          overlay={() => <StackButtons gap={gap} />}
        />
      </StrategyRegistryProvider>
    </Provider>
  );
};

Stack.args = DEFAULTS;

Stack.argTypes = {
  gap: { control: { type: 'range', min: 0, max: 32, step: 1 } },
  padding: { control: { type: 'range', min: 0, max: 32, step: 1 } },
};
