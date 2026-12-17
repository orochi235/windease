export default { title: 'Hand-set preview' };

import type { Story } from '@ladle/react';
import { useMemo, useRef, useState } from 'react';
import { createNode } from '../../constructors.js';
import { asNodeId, type LayoutPreview, Store, stripStrategy } from '../../index.js';
import { Provider, StrategyRegistryProvider, useContainerLayout } from '../index.js';
import './hand-preview.css';

const ZONE = asNodeId('hand-zone');
const TRAY = asNodeId('hand-tray');
const SOURCE = asNodeId('p');
const PANES = ['a', 'b', 'c'].map(asNodeId);
const VIEWPORT = { w: 600, h: 120 };
const STRATEGIES = { strip: stripStrategy as never };
const cursor = { x: 0, y: 0 };

/** The drops a consumer can ask to see, each as the `LayoutPreview` it hands the hook. */
const DROPS: Record<string, LayoutPreview | undefined> = {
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
function Surface({ preview }: { preview: LayoutPreview | undefined }) {
  const ref = useRef<HTMLDivElement>(null);
  const layout = useContainerLayout(ZONE, ref, VIEWPORT, preview);
  return (
    <>
      <div ref={ref} className="hand-preview__surface" data-preview={layout.isPreview}>
        {[...layout.placements].map(([id, r]) => (
          <div
            key={id}
            className="hand-preview__pane"
            data-placement-box={id}
            data-source={id === SOURCE ? '' : undefined}
            style={
              {
                '--x': `${r.x}px`,
                '--y': `${r.y}px`,
                '--w': `${r.w}px`,
                '--h': `${r.h}px`,
              } as never
            }
          >
            {id}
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
  const [pinned, setPinnedB] = useState(false);
  const togglePin = () => {
    if (pinned) store.unpin(asNodeId('b'));
    else store.setPinned(asNodeId('b'), 1);
    setPinnedB(!pinned);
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
