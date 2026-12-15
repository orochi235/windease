export default { title: 'Recursive zones' };

import type { Story } from '@ladle/react';
import { useMemo } from 'react';
import { asNodeId, createNode, gridStrategy, Store, stripStrategy } from '../../index.js';
import { type ChromeMap, Container, Provider, StrategyRegistryProvider, Zone } from '../index.js';
import './windease.css';

const STRATEGIES = {
  grid: gridStrategy as never,
  stack: stripStrategy as never,
};

interface Args {
  cols: number;
  trayChildren: number;
  showSecondTray: boolean;
}

/**
 * Headline demo: a zone hosting two recursive panels, each of which
 * hosts its own children via the `container` capability. Demonstrates
 * arbitrary-depth recursion using the same primitives.
 */
export const Trays: Story<Args> = ({ cols, trayChildren, showSecondTray }) => {
  const store = useMemo(() => {
    const s = new Store();
    s.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'grid', config: { cols, gap: 12, padding: 12 } },
        id: asNodeId('z'),
      }),
    );

    s.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: asNodeId('tray-1'),
        parentId: asNodeId('z'),
        meta: { title: 'Tray 1' },
        container: { strategyId: 'stack', config: { axis: 'y', fill: true, gap: 6, padding: 8 } },
      }),
    );
    s.showNode(asNodeId('tray-1'));
    for (let i = 0; i < trayChildren; i++) {
      const id = asNodeId(`tray-1-child-${i + 1}`);
      s.registerNode(
        createNode({
          kind: 'panel',
          focus: true,
          id,
          parentId: asNodeId('tray-1'),
          meta: { title: `Item ${i + 1}` },
        }),
      );
      s.showNode(id);
    }

    if (showSecondTray) {
      s.registerNode(
        createNode({
          kind: 'panel',
          focus: true,
          id: asNodeId('tray-2'),
          parentId: asNodeId('z'),
          meta: { title: 'Tray 2' },
          container: {
            strategyId: 'stack',
            config: { axis: 'y', fill: true, gap: 6, padding: 8 },
          },
        }),
      );
      s.showNode(asNodeId('tray-2'));
      for (let i = 0; i < 2; i++) {
        const id = asNodeId(`tray-2-child-${i + 1}`);
        s.registerNode(
          createNode({
            kind: 'panel',
            focus: true,
            id,
            parentId: asNodeId('tray-2'),
            meta: { title: `Note ${i + 1}` },
          }),
        );
        s.showNode(id);
      }
    } else {
      s.registerNode(
        createNode({
          kind: 'panel',
          focus: true,
          id: asNodeId('solo'),
          parentId: asNodeId('z'),
          meta: { title: 'Solo' },
        }),
      );
      s.showNode(asNodeId('solo'));
    }

    return s;
  }, [cols, trayChildren, showSecondTray]);

  const chrome: ChromeMap = useMemo(
    () => ({
      zone: ({ children }) => <Zone hints={{ render: 'flow' }}>{children}</Zone>,
      panel: ({ node }) => {
        const title = String(node.meta?.title ?? node.id);
        if (node.container) {
          return (
            <div className="windease-panel">
              <header className="windease-panel__title">{title}</header>
              <Container parentId={node.id} chrome={chrome} style={{ flex: 1, minHeight: 0 }} />
            </div>
          );
        }
        return (
          <div className="windease-panel">
            <header className="windease-panel__title">{title}</header>
          </div>
        );
      },
    }),
    [],
  );

  return (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={STRATEGIES}>
        <div style={{ width: 720, height: 480 }}>
          <Container
            parentId={asNodeId('z')}
            chrome={chrome}
            viewport={{ w: 720, h: 480 }}
            className="windease-zone"
          />
        </div>
      </StrategyRegistryProvider>
    </Provider>
  );
};

Trays.args = {
  cols: 2,
  trayChildren: 3,
  showSecondTray: true,
};

Trays.argTypes = {
  cols: { control: { type: 'range', min: 1, max: 4, step: 1 } },
  trayChildren: { control: { type: 'range', min: 0, max: 6, step: 1 } },
  showSecondTray: { control: { type: 'boolean' } },
};
