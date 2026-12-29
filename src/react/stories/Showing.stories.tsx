export default { title: 'Showing' };

import type { Story } from '@ladle/react';
import { useMemo, useSyncExternalStore } from 'react';
import {
  asNodeId,
  collapse,
  createNode,
  gridStrategy,
  type Node,
  type NodeId,
  pageStrategy,
  Store,
  stackStrategy,
  stripStrategy,
} from '../../index.js';
import {
  type ChromeMap,
  Container,
  DragHandle,
  DragProvider,
  FocusProvider,
  GeometryProvider,
  Provider,
  StrategyRegistryProvider,
  useStack,
} from '../index.js';
import '../styles.css';
import './capabilities.css';
import { PageDots } from './PageDots.js';

const STRATEGIES = {
  strip: stripStrategy as never,
  stack: stackStrategy as never,
  board: pageStrategy(gridStrategy) as never,
};

const ROOT = asNodeId('showing');
const TABS = asNodeId('tabs');
const BOARD = asNodeId('board');
const DOCK = asNodeId('dock');

const PANES: [id: string, parentId: NodeId, placement?: Record<string, unknown>][] = [
  ['tab-one', TABS],
  ['tab-two', TABS],
  ['card-a', BOARD, { page: 0 }],
  ['card-b', BOARD, { page: 0 }],
  ['card-c', BOARD, { page: 1 }],
];

const dockOnly = collapse({ to: 32, dragTo: 180 });

function makeStore(): Store {
  const store = new Store({
    collapsePolicy: (input) => (input.id === DOCK ? dockOnly(input) : undefined),
  });
  store.registerNode(
    createNode({
      kind: 'zone',
      id: ROOT,
      container: { strategyId: 'strip', config: { axis: 'x', fill: true, gap: 10, padding: 10 } },
    }),
  );
  store.showNode(ROOT);
  const groups: [NodeId, string, object][] = [
    [TABS, 'stack', { activeId: 'tab-one' }],
    [BOARD, 'board', { pages: 2, bar: 28, inner: { cols: 1, gap: 8, padding: 8 } }],
    [DOCK, 'strip', { axis: 'y', fill: true, gap: 8, padding: 4 }],
  ];
  for (const [id, strategyId, config] of groups) {
    store.registerNode(
      createNode({
        kind: 'group',
        id,
        parentId: ROOT,
        container: { strategyId, config },
        meta: { title: id },
      }),
    );
    store.showNode(id);
  }
  for (const [name, parentId, placement] of PANES) {
    const id = asNodeId(name);
    store.registerNode(
      createNode({
        kind: 'panel',
        id,
        parentId,
        focus: true,
        meta: { title: name },
        ...(placement ? { placement } : {}),
      }),
    );
    store.showNode(id);
  }
  return store;
}

function useFocused(store: Store): NodeId | null {
  return useSyncExternalStore(
    (fn) => store.subscribe(fn),
    () => store.published.focusedId,
  );
}

function Readout({ store }: { store: Store }) {
  return (
    <p className="cap-readout">
      focused: <code data-testid="focused">{useFocused(store) ?? 'nobody'}</code>
    </p>
  );
}

function SwitchTab() {
  const { tabs, activeId, activate } = useStack(TABS);
  const nextTab = () => {
    if (tabs.length < 2) return;
    const index = tabs.findIndex(({ id }) => id === activeId);
    const next = tabs[(index + 1) % tabs.length];
    if (next) activate(next.id);
  };
  return (
    <button type="button" onClick={nextTab}>
      Switch tab
    </button>
  );
}

/**
 * A stack, a paged grid, and a dock that collapses while it is empty. The arrow
 * keys, the pane that takes focus when one closes, and a drag all skip the same
 * panes: the tab behind, the card on the other page, and, for the keys alone,
 * the collapsed dock, which a drag can still open.
 */
export const StackPagesAndDock: Story = () => {
  const store = useMemo(makeStore, []);
  const chrome: ChromeMap = useMemo(() => {
    const body = (node: Node) => (
      <div className="cap-group__body">
        <Container
          parentId={node.id}
          chrome={chrome}
          affordances={node.id === BOARD}
          {...(node.id === BOARD ? { overlay: (layout) => <PageDots layout={layout} /> } : {})}
        />
      </div>
    );
    const chrome: ChromeMap = {
      group: ({ node }) => (
        <div className="cap-group" data-testid={`group-${node.id}`}>
          <header className="cap-group__title">{String(node.meta?.title)}</header>
          {body(node)}
        </div>
      ),
      panel: ({ node }) => (
        <div className="cap-pane">
          <DragHandle nodeId={node.id} className="cap-pane__title">
            {String(node.meta?.title)}
          </DragHandle>
        </div>
      ),
    };
    return chrome;
  }, []);
  const closeFocused = () => {
    const id = store.truth.focusedId;
    if (id !== null) store.unregisterNode(id);
  };

  return (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={STRATEGIES}>
        <DragProvider>
          <GeometryProvider>
            <FocusProvider>
              <div className="cap-bar">
                <SwitchTab />
                <button type="button" onClick={closeFocused}>
                  Close focused pane
                </button>
              </div>
              <Container
                parentId={ROOT}
                chrome={chrome}
                viewport={{ w: 720, h: 320 }}
                className="windease-zone"
              />
              <Readout store={store} />
              <p className="cap-hint">
                Tab in and press <kbd>←</kbd> and <kbd>→</kbd>: the caret reaches only panes you can
                see. Drag a card by its title onto the dock to open it. Close the focused pane, and
                one you can see takes over.
              </p>
            </FocusProvider>
          </GeometryProvider>
        </DragProvider>
      </StrategyRegistryProvider>
    </Provider>
  );
};

const HALL = asNodeId('hall');
const ROOM = asNodeId('room');

/**
 * A container query hides one pane when its neighbour takes the room. The panes
 * and the containers around them keep their sizes, so only the query container's
 * own resize says the tab stop has to move.
 */
export const HiddenByContainerQuery: Story = () => {
  const store = useMemo(() => {
    const s = new Store();
    const container = { strategyId: 'strip', config: { axis: 'x', fill: true, gap: 8 } };
    s.registerNode(createNode({ id: HALL, container }));
    s.registerNode(createNode({ kind: 'group', id: ROOM, parentId: HALL, container }));
    s.showNode(ROOM);
    for (const name of ['roomy', 'always']) {
      const id = asNodeId(name);
      s.registerNode(createNode({ kind: 'panel', id, parentId: ROOM, focus: true }));
      s.showNode(id);
    }
    return s;
  }, []);
  const chrome: ChromeMap = useMemo(() => {
    const panel: ChromeMap = {
      panel: ({ node }) => <div className="cap-pane">{String(node.meta?.title)}</div>,
    };
    return {
      group: () => (
        <div className="cap-query-row">
          <div className="cap-query">
            <div className="cap-query__shell">
              <Container parentId={ROOM} chrome={panel} viewport={{ w: 240, h: 120 }} />
            </div>
          </div>
          <div className="cap-query__neighbour" data-testid="neighbour">
            Point here to take the room
          </div>
        </div>
      ),
    };
  }, []);
  return (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={STRATEGIES}>
        <GeometryProvider>
          <FocusProvider>
            <Container parentId={HALL} chrome={chrome} viewport={{ w: 640, h: 140 }} />
          </FocusProvider>
        </GeometryProvider>
      </StrategyRegistryProvider>
    </Provider>
  );
};
