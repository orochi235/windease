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

const TRAY_DEFAULTS = { cols: 2, trayChildren: 3, showSecondTray: true };

/**
 * Headline demo: a zone hosting two recursive panels, each of which
 * hosts its own children via the `container` capability. Demonstrates
 * arbitrary-depth recursion using the same primitives.
 */
export const Trays: Story<Partial<Args>> = ({
  cols = TRAY_DEFAULTS.cols,
  trayChildren = TRAY_DEFAULTS.trayChildren,
  showSecondTray = TRAY_DEFAULTS.showSecondTray,
}) => {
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

  // Keep each title and its border visible even with one column and six items.
  const rows = Math.ceil(2 / cols);
  const children = Math.max(trayChildren, showSecondTray ? 2 : 0);
  const trayHeight = 32 + 16 + children * 32 + Math.max(0, children - 1) * 6;
  const height = Math.max(480, 24 + (rows - 1) * 12 + rows * trayHeight);

  return (
    <Provider key={`${cols}:${trayChildren}:${showSecondTray}`} store={store}>
      <StrategyRegistryProvider strategies={STRATEGIES}>
        <div style={{ width: 720, height }}>
          <Container
            parentId={asNodeId('z')}
            chrome={chrome}
            viewport={{ w: 720, h: height }}
            className="windease-zone"
          />
        </div>
      </StrategyRegistryProvider>
    </Provider>
  );
};

Trays.args = TRAY_DEFAULTS;

Trays.argTypes = {
  cols: { control: { type: 'range', min: 1, max: 4, step: 1 } },
  trayChildren: { control: { type: 'range', min: 0, max: 6, step: 1 } },
  showSecondTray: { control: { type: 'boolean' } },
};
