export default { title: 'Hand-set preview' };

import type { Story } from '@ladle/react';
import { useMemo, useRef, useState } from 'react';
import { createNode } from '../../constructors.js';
import { asNodeId, type HostPreview, Store, shelfStrategy, stripStrategy } from '../../index.js';
import { Provider, StrategyRegistryProvider, useContainerLayout } from '../index.js';
import { rectVars } from './rect-vars.js';
import './hand-preview.css';

const ZONE = asNodeId('hand-zone');
const TRAY = asNodeId('hand-tray');
const SOURCE = asNodeId('p');
const PANES = ['a', 'b', 'c'].map(asNodeId);
const VIEWPORT = { w: 600, h: 120 };
const STRATEGIES = { strip: stripStrategy as never };
const cursor = { x: 0, y: 0 };

/** The drops a consumer can ask to see, each as the `HostPreview` it hands the hook. */
const DROPS: Record<string, HostPreview | undefined> = {
  none: undefined,
  'insert at 0': { insertId: SOURCE, insertIndex: 0, cursor },
  'insert at 1': { insertId: SOURCE, insertIndex: 1, cursor },
  'insert at 3': { insertId: SOURCE, insertIndex: 3, cursor },
  'split b': { insertId: SOURCE, cursor, split: { ontoId: 'b', edge: 'start', axis: 'y' } },
};

function createScene(): Store {
  const store = new Store();
  store.registerNode(
    createNode({
      id: ZONE,
      container: { strategyId: 'strip', config: { axis: 'x', gap: 8, fill: true } },
    }),
  );
  store.registerNode(createNode({ id: TRAY, container: { strategyId: 'strip', config: {} } }));
  for (const id of PANES) {
    store.registerNode(createNode({ id, parentId: ZONE }));
    store.showNode(id);
  }
  store.registerNode(createNode({ id: SOURCE, parentId: TRAY }));
  store.showNode(SOURCE);
  return store;
}

/** Draws the zone's layout, previewing `preview` when one is set. */
function Surface({
  preview,
  viewport = VIEWPORT,
}: {
  preview: HostPreview | undefined;
  viewport?: typeof VIEWPORT;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const layout = useContainerLayout(ZONE, ref, viewport, preview);
  return (
    <>
      <div
        ref={ref}
        className="hand-preview__surface"
        style={rectVars({ x: 0, y: 0, z: 0, ...viewport })}
        data-preview={layout.isPreview}
      >
        {[...layout.placements].map(([id, r]) => (
          <div
            key={id}
            className="hand-preview__pane"
            data-placement-box={id}
            data-source={id === SOURCE ? '' : undefined}
            style={rectVars(r)}
          >
            <span style={{ rotate: `${layout.channels?.get(id)?.rotation ?? 0}deg` }}>{id}</span>
          </div>
        ))}
      </div>
      <span className="hand-preview__readout">
        {layout.isPreview ? 'previewing the drop' : 'the zone as it is'}
      </span>
    </>
  );
}

/**
 * A preview handed to `useContainerLayout` by hand, with no drag behind it,
 * lays out the drop it names: the host tries the drop and lays out the tree it
 * leaves, as the release would. Pin `b` to watch an insert route around it.
 */
export const HandSetPreview: Story = () => {
  const store = useMemo(createScene, []);
  const [drop, setDrop] = useState('insert at 1');
  const [pinned, setPinned] = useState(false);
  const togglePin = () => {
    if (pinned) store.unpin(asNodeId('b'));
    else store.setPinned(asNodeId('b'), 1);
    setPinned(!pinned);
  };
  return (
    <div className="hand-preview">
      <div className="hand-preview__controls">
        {Object.keys(DROPS).map((name) => (
          <label key={name}>
            <input
              type="radio"
              name="drop"
              checked={drop === name}
              onChange={() => setDrop(name)}
            />{' '}
            {name}
          </label>
        ))}
        <label>
          <input type="checkbox" checked={pinned} onChange={togglePin} /> pin b at 1
        </label>
      </div>
      <Provider store={store}>
        <StrategyRegistryProvider strategies={STRATEGIES}>
          <Surface preview={DROPS[drop]} />
        </StrategyRegistryProvider>
      </Provider>
    </div>
  );
};

const PACKED_VIEWPORT = { w: 100, h: 180 };
const PACKED_STRATEGIES = { ...STRATEGIES, shelf: shelfStrategy as never };
const TURNED_DROP: HostPreview = {
  insertId: SOURCE,
  cursor: { x: 60, y: 25 },
  split: { ontoId: 'b', edge: 'start', axis: 'x', config: { fill: true } },
};

function createTurnedScene(): Store {
  const store = new Store();
  store.registerNode(
    createNode({ id: ZONE, container: { strategyId: 'shelf', config: { rotate: true } } }),
  );
  store.registerNode(createNode({ id: TRAY, container: { strategyId: 'strip', config: {} } }));
  store.registerNode(
    createNode({
      id: asNodeId('b'),
      parentId: ZONE,
      hints: { preferredSize: { w: 160, h: 80 } },
    }),
  );
  store.registerNode(
    createNode({
      id: SOURCE,
      parentId: TRAY,
      hints: { preferredSize: { w: 40, h: 80 } },
    }),
  );
  store.showNode(asNodeId('b'));
  store.showNode(SOURCE);
  return store;
}

export const TurnedSplit: Story = () => {
  const store = useMemo(createTurnedScene, []);
  const [preview, setPreview] = useState(false);
  return (
    <div className="hand-preview">
      <label>
        <input
          type="checkbox"
          checked={preview}
          onChange={(event) => setPreview(event.target.checked)}
        />{' '}
        Preview a split in the turned pane
      </label>
      <Provider store={store}>
        <StrategyRegistryProvider strategies={PACKED_STRATEGIES}>
          <Surface viewport={PACKED_VIEWPORT} preview={preview ? TURNED_DROP : undefined} />
        </StrategyRegistryProvider>
      </Provider>
    </div>
  );
};
