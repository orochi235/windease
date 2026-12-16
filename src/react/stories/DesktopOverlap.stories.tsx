export default { title: 'Desktop overlap' };

import type { Story } from '@ladle/react';
import { useMemo } from 'react';
import { asNodeId, createNode, desktopStrategy, Store, stripStrategy } from '../../index.js';
import {
  type ChromeMap,
  Container,
  DragHandle,
  DragProvider,
  Provider,
  StrategyRegistryProvider,
} from '../index.js';
import './desktop.css';
import './windease.css';

const STRATEGIES = { desktop: desktopStrategy() as never, strip: stripStrategy as never };
const ZONE = asNodeId('overlap-desk');

/** Registered in this order, so Back starts under Front. Tray sits clear of both. */
const WINDOWS = [
  { id: 'back', title: 'Back', x: 16, y: 16, w: 260, h: 170 },
  { id: 'front', title: 'Front', x: 156, y: 96, w: 260, h: 170 },
  { id: 'tray', title: 'Tray', x: 16, y: 290, w: 400, h: 90 },
];

function useOverlapStore(): Store {
  return useMemo(() => {
    const s = new Store();
    s.registerNode(
      createNode({
        id: ZONE,
        lock: { accept: true },
        container: {
          strategyId: 'desktop',
          config: { drag: true, handleSize: 26, raise: 'click' },
        },
      }),
    );
    for (const w of WINDOWS) {
      s.registerNode(
        createNode({
          kind: 'strip-window',
          id: asNodeId(w.id),
          parentId: ZONE,
          container: { strategyId: 'strip', config: { axis: 'x', fill: true } },
          placement: { x: w.x, y: w.y },
          hints: { preferredSize: { w: w.w, h: w.h } },
          meta: { title: w.title },
        }),
      );
      s.showNode(asNodeId(w.id));
    }
    for (const pane of ['one', 'two', 'three']) {
      s.registerNode(
        createNode({
          kind: 'pane',
          focus: true,
          id: asNodeId(pane),
          parentId: asNodeId('tray'),
          meta: { title: pane },
        }),
      );
      s.showNode(asNodeId(pane));
    }
    return s;
  }, []);
}

const PANE_CHROME: ChromeMap = {
  pane: ({ node }) => (
    <DragHandle nodeId={node.id} className="fit-pane">
      {String(node.meta?.title ?? node.id)}
    </DragHandle>
  ),
};

const CHROME: ChromeMap = {
  'strip-window': ({ node }) => (
    <div className="desktop-window">
      <header className="desktop-window__bar">
        <span>{String(node.meta?.title ?? node.id)}</span>
      </header>
      <div className="fit-strip-body">
        <Container parentId={node.id} chrome={PANE_CHROME} settleMs={0} />
      </div>
    </div>
  ),
};

/**
 * Two windows that both take panes, overlapping. A pane dropped where they
 * overlap goes to the one drawn on top: click a window's title bar to raise it.
 */
export const DropOnTop: Story = () => {
  const store = useOverlapStore();
  return (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={STRATEGIES}>
        <DragProvider>
          <Container parentId={ZONE} chrome={CHROME} className="desktop-demo overlap-demo" />
        </DragProvider>
        <p className="desktop-hint">
          Drag a pane from the tray onto the area where Back and Front overlap: it joins the window
          drawn on top. Click a title bar to raise that window, and the same drop goes to it
          instead.
        </p>
      </StrategyRegistryProvider>
    </Provider>
  );
};
