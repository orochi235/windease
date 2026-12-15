export default { title: 'Drop on edge' };

import type { Story } from '@ladle/react';
import { useCallback, useId, useMemo, useState, useSyncExternalStore } from 'react';
import { asNodeId, createNode, type NodeId, Store, stripStrategy } from '../../index.js';
import {
  type ChromeMap,
  Container,
  DragHandle,
  DragProvider,
  Provider,
  StrategyRegistryProvider,
  useStore,
} from '../index.js';
import '../styles.css';
import './drop-on-edge.css';

const STRATEGIES = { strip: stripStrategy as never };

const ROOT = asNodeId('workbench');
const VIEWPORT = { w: 660, h: 300 };
/** The strip a split creates. `resizable` is strip's own default, so the new
 *  seam drags without asking; `gap` just makes the seam visible. */
const SPLIT_CONFIG = { gap: 6 };

const PANES = [
  { id: 'a', title: 'Alpha' },
  { id: 'b', title: 'Bravo' },
  { id: 'c', title: 'Charlie' },
];

function makeStore(): Store {
  const s = new Store();
  s.registerNode(
    createNode({
      id: ROOT,
      kind: 'zone',
      container: {
        strategyId: 'strip',
        config: { axis: 'x', gap: 6, padding: 6, fill: true },
      },
    }),
  );
  for (const pane of PANES) {
    const id = asNodeId(pane.id);
    s.registerNode(
      createNode({
        id,
        kind: 'panel',
        focus: true,
        parentId: ROOT,
        hints: { minSize: { w: 40, h: 30 } },
        meta: { title: pane.title },
      }),
    );
    s.showNode(id);
  }
  return s;
}

/** Every container in the tree as `id:child,child`, so a spec can assert the
 *  nesting a split produced without reaching into the store. */
function Readout() {
  const store = useStore();
  const subscribe = useCallback((cb: () => void) => store.subscribe(cb), [store]);
  const snapshot = useCallback(() => {
    const walk = (id: NodeId): string[] => {
      const node = store.getNode(id);
      if (!node?.container) return [];
      const kids = node.container.childOrder;
      return [`${id}:${kids.join(',')}`, ...kids.flatMap(walk)];
    };
    return walk(ROOT).join(' ');
  }, [store]);
  const text = useSyncExternalStore(subscribe, snapshot, snapshot);
  return (
    <p className="doe-readout">
      Tree:{' '}
      <span className="doe-readout__value" data-testid="doe-readout">
        {text}
      </span>
    </p>
  );
}

const PREVIEW_MODES = ['layout', 'element', 'none'] as const;
type PreviewMode = (typeof PREVIEW_MODES)[number];

export const SplitOnDrop: Story = () => {
  const store = useMemo(() => makeStore(), []);
  const [mode, setMode] = useState<PreviewMode>('layout');
  const [flow, setFlow] = useState(false);
  const modeGroup = useId();

  const chrome: ChromeMap = useMemo(
    () => ({
      panel: ({ node }) => {
        const parentId = node.membership?.parentId;
        const cfg =
          parentId === undefined
            ? undefined
            : (store.getNode(parentId)?.container?.config as { axis?: 'x' | 'y' } | undefined);
        const edges = cfg?.axis === 'y' ? 'left or right' : 'top or bottom';
        const insert = cfg?.axis === 'y' ? 'top or bottom' : 'left or right';
        return (
          <div className="doe-panel">
            <DragHandle nodeId={node.id}>
              <header className="doe-panel__title" data-testid={`pane-${node.id}`}>
                {String(node.meta?.title ?? node.id)}
              </header>
            </DragHandle>
            <div className="doe-panel__body">
              Drop on the {edges} edge to split. Drop on the {insert} edge to insert.
            </div>
          </div>
        );
      },
      group: ({ node }) => (
        <div className="doe-group" data-testid={`group-${node.id}`}>
          <Container
            parentId={node.id}
            chrome={chrome}
            splitOnDrop
            splitPreview={mode}
            affordances
          />
        </div>
      ),
    }),
    [mode, store],
  );

  return (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={STRATEGIES}>
        <DragProvider splitConfig={SPLIT_CONFIG}>
          <div className="doe-frame">
            <Container
              parentId={ROOT}
              chrome={chrome}
              viewport={VIEWPORT}
              splitOnDrop
              splitPreview={mode}
              affordances
              className={flow ? 'windease-zone doe-zone doe-zone--flow' : 'windease-zone doe-zone'}
            />
          </div>
          <label className="doe-modes__option">
            <input
              type="checkbox"
              checked={flow}
              onChange={(event) => {
                const checked = event.currentTarget.checked;
                store.setHints(ROOT, { render: checked ? 'flow' : undefined });
                setFlow(checked);
              }}
            />
            CSS flow
          </label>
          <fieldset className="doe-modes">
            <legend>splitPreview</legend>
            {PREVIEW_MODES.map((m) => (
              <label key={m} className="doe-modes__option">
                <input
                  type="radio"
                  name={modeGroup}
                  value={m}
                  checked={mode === m}
                  onChange={() => setMode(m)}
                  data-testid={`mode-${m}`}
                />
                {m}
              </label>
            ))}
          </fieldset>
          <Readout />
          <div className="doe-prose">
            <p>
              Drag a pane by its header onto the <b>top or bottom edge</b> of another: that pane's
              slot becomes a two-pane column holding both. Drop near a <b>left or right</b> edge
              instead to insert beside it. Inside a column the directions swap, so the
              <b> left or right</b> edge splits the pane and the <b>top or bottom</b> edge inserts.
              Aim near the middle of a split edge. A corner counts as an insertion.
            </p>
            <p>
              The shaded band shows which half the drop would take. In a placed layout,{' '}
              <code>layout</code> also shrinks the target pane to show its post-drop size. When CSS
              flow controls the pane sizes, <code>layout</code> shades the half just like{' '}
              <code>element</code>. <code>none</code> leaves the drawing to you.
            </p>
            <p>
              The new seam drags. Drag either pane back out and the pair dissolves, lifting the
              survivor into the row.
            </p>
          </div>
        </DragProvider>
      </StrategyRegistryProvider>
    </Provider>
  );
};
