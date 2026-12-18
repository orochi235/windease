export default { title: 'Announcements' };

import type { Story } from '@ladle/react';
import { useMemo, useState } from 'react';
import { asNodeId, createNode, type NodeId, Store, stripStrategy } from '../../index.js';
import {
  type ChromeMap,
  Container,
  FocusProvider,
  GeometryProvider,
  Provider,
  StrategyRegistryProvider,
  useFocusedNode,
  useNode,
  useStore,
} from '../index.js';
import '../styles.css';
import './capabilities.css';

const STRATEGIES = { strip: stripStrategy as never };

const DOCK_A = asNodeId('dock-a');
const DOCK_B = asNodeId('dock-b');
const DOCKS = [
  [DOCK_A, 'Dock A'],
  [DOCK_B, 'Dock B'],
] as const;
const DOCK_VIEWPORT = { w: 240, h: 260 };

const PANES: Array<[NodeId, NodeId, string]> = [
  [asNodeId('editor'), DOCK_A, 'Editor'],
  [asNodeId('console'), DOCK_A, 'Console'],
  [asNodeId('preview'), DOCK_B, 'Preview'],
];

function makeStore(): Store {
  const s = new Store();
  for (const [dock, title] of DOCKS) {
    s.registerNode(
      createNode({
        kind: 'zone',
        id: dock,
        meta: { title },
        container: { strategyId: 'strip', config: { axis: 'y', gap: 6, padding: 6, fill: true } },
      }),
    );
    s.showNode(dock);
  }
  for (const [id, parentId, title] of PANES) {
    s.registerNode(createNode({ kind: 'panel', focus: true, id, parentId, meta: { title } }));
    s.showNode(id);
  }
  return s;
}

const chrome: ChromeMap = {
  panel: ({ node }) => (
    <div className="cap-pane">
      <header className="cap-pane__title">{String(node.meta?.title ?? node.id)}</header>
      <div className="cap-pane__body">Click me, then use the buttons above.</div>
    </div>
  ),
};

/** A departure, a relocation, and a reorder the announcer can report. */
function Controls() {
  const store = useStore();
  const focused = useFocusedNode();
  const parentId = focused?.membership?.parentId;
  const order = useNode(parentId ?? DOCK_A)?.container?.childOrder ?? [];
  const atFront = !focused || !parentId || order.indexOf(focused.id) <= 0;
  // Not `disabled`: an action that uses itself up would drop keyboard focus
  // from the button that ran it.
  const act = (blocked: boolean, fn: (id: NodeId) => void) => ({
    'aria-disabled': blocked,
    onClick: () => {
      const id = store.focusedId;
      if (id && !blocked) fn(id);
    },
  });
  return (
    <>
      <button
        type="button"
        data-testid="close"
        {...act(!focused, (id) => store.unregisterNode(id))}
      >
        close focused
      </button>
      <button
        type="button"
        data-testid="move"
        {...act(!focused, (id) => {
          const from = store.getNode(id)?.membership?.parentId;
          store.moveNode(id, from === DOCK_A ? DOCK_B : DOCK_A);
        })}
      >
        move to the other dock
      </button>
      <button
        type="button"
        data-testid="reorder"
        {...act(atFront, (id) => store.reorderInParent(id, 0))}
      >
        send to front
      </button>
    </>
  );
}

/**
 * `announce` is on by default and costs a polite live region. The region is
 * visually hidden in the shipped stylesheet; this story unhides it so the text
 * a screen reader would read is on screen next to the gesture that produced it.
 */
export const LiveRegion: Story = () => {
  const store = useMemo(makeStore, []);
  const [announce, setAnnounce] = useState(true);
  return (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={STRATEGIES}>
        <GeometryProvider>
          <div className="cap-bar">
            <label>
              <input
                type="checkbox"
                checked={announce}
                data-testid="announce"
                onChange={(e) => setAnnounce(e.target.checked)}
              />{' '}
              announce
            </label>
            <Controls />
          </div>
          <div className="cap-live">
            <FocusProvider announce={announce}>
              <div className="cap-row">
                {DOCKS.map(([id, title]) => (
                  <section key={id} aria-label={title}>
                    <h2>{title}</h2>
                    <Container
                      parentId={id}
                      chrome={chrome}
                      viewport={DOCK_VIEWPORT}
                      className="windease-zone"
                    />
                  </section>
                ))}
              </div>
            </FocusProvider>
          </div>
          <p className="cap-hint">
            Select Console and choose “send to front,” or choose “move to the other dock” with a
            pane selected. Both keep the pane selected in the store. Keyboard focus stays with the
            toolbar when you activate its buttons from the keyboard. Return to a pane to use the
            arrow keys for navigation. The live region reports each change. Turn off{' '}
            <code>announce</code> if the host supplies its own live region.
          </p>
        </GeometryProvider>
      </StrategyRegistryProvider>
    </Provider>
  );
};
