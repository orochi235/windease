export default { title: 'Workspace' };

import type { Story } from '@ladle/react';
import { type RefObject, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import {
  asNodeId,
  createNode,
  type NodeHints,
  type NodeId,
  Store,
  stripStrategy,
  type WorkspaceSeam,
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
  useFocusedNode,
  useNode,
  useRootNodes,
  Workspace,
  WorkspaceRoot,
} from '../index.js';
import './windease.css';
import './workspace.css';

const STRATEGIES = { strip: stripStrategy as never };

const SIDE = asNodeId('ws-side');
const MAIN = asNodeId('ws-main');
const DOCK = asNodeId('ws-dock');

const ROOTS: Array<{
  id: NodeId;
  title: string;
  axis: 'x' | 'y';
  hints: NodeHints;
  panels: string[];
}> = [
  {
    id: SIDE,
    title: 'Sidebar',
    axis: 'y',
    hints: { minSize: { w: 120, h: 0 }, maxSize: { w: 360, h: 0 } },
    panels: ['Files', 'Outline'],
  },
  {
    id: MAIN,
    title: 'Main',
    axis: 'x',
    hints: { minSize: { w: 240, h: 160 } },
    panels: ['Editor', 'Preview'],
  },
  {
    id: DOCK,
    title: 'Dock',
    axis: 'x',
    hints: { minSize: { w: 0, h: 60 }, maxSize: { w: 0, h: 240 } },
    panels: ['Terminal', 'Problems'],
  },
];

/** The sidebar's seam sizes the sidebar; the dock's sizes the dock, which sits
 *  after it. Either pushed past its floor hides that root. */
const SEAMS: WorkspaceSeam[] = [
  { before: SIDE, after: MAIN, axis: 'x', overshoot: 'hide' },
  { before: MAIN, after: DOCK, axis: 'y', sizes: 'after', overshoot: 'hide' },
];

function makeStore({ mainHides = false, includeDock = true } = {}): Store {
  const s = new Store();
  for (const root of ROOTS) {
    if (root.id === DOCK && !includeDock) continue;
    s.registerNode(
      createNode({
        kind: 'zone',
        id: root.id,
        container: { strategyId: 'strip', config: { axis: root.axis, fill: true, gap: 6 } },
        meta: { title: root.title },
        hints: root.hints,
      }),
    );
    s.showNode(root.id);
    for (const title of root.panels) {
      const id = asNodeId(`ws-${title.toLowerCase()}`);
      s.registerNode(
        createNode({ kind: 'panel', focus: true, id, parentId: root.id, meta: { title } }),
      );
      s.showNode(id);
    }
  }
  // Main is what is left when the others close, so no seam may hide it.
  if (!mainHides) s.setLock(MAIN, { hide: true });
  return s;
}

const CHROME: ChromeMap = {
  zone: ({ children }) => <>{children}</>,
  panel: ({ node }) => (
    <DragHandle nodeId={node.id} className="ws-panel" touchScroll="hold">
      {String(node.meta?.title ?? node.id)}
    </DragHandle>
  ),
};

function Toggle({ store, id, label }: { store: Store; id: NodeId; label: string }) {
  const hidden = useNode(id)?.lifecycle.state === 'hidden';
  return (
    <button
      type="button"
      data-testid={`ws-toggle-${id}`}
      onClick={() => (hidden ? store.showNode(id) : store.hideNode(id))}
    >
      {hidden ? `Show ${label}` : `Hide ${label}`}
    </button>
  );
}

function ResizeLock({ store, id, label }: { store: Store; id: NodeId; label: string }) {
  const locked = useNode(id)?.lock?.resize === true;
  return (
    <button
      type="button"
      data-testid={`ws-lock-${id}`}
      aria-pressed={locked}
      onClick={() => store.setLock(id, { ...store.getLock(id), resize: !locked })}
    >
      Lock {label} size
    </button>
  );
}

/** Zoom kept on the root, where a snapshot carries it. */
function ZoomToggle({ store, id, label }: { store: Store; id: NodeId; label: string }) {
  const zoomed = useNode(id)?.hints?.zoom === true;
  return (
    <button
      type="button"
      data-testid="ws-zoom"
      aria-pressed={zoomed}
      onClick={() => store.setHints(id, { zoom: zoomed ? undefined : true })}
    >
      Zoom {label}
    </button>
  );
}

/** Which root holds focus, read with `store.getRoot`, and a button that sends
 *  the focused panel to main with one `moveNode`. */
function FocusedRoot({ store }: { store: Store }) {
  const rootId = useSyncExternalStore(
    (cb) => store.subscribe(cb),
    () => (store.focusedId ? store.getRoot(store.focusedId)?.id : undefined),
  );
  const title = rootId ? String(store.getNode(rootId)?.meta?.title ?? rootId) : 'nothing';
  const panel = useFocusedNode()?.id;
  return (
    <div className="ws-readout">
      Focus is in <code data-testid="ws-focused-root">{title}</code>{' '}
      <button
        type="button"
        data-testid="ws-send-to-main"
        disabled={!panel || rootId === MAIN}
        onClick={(event) => {
          if (!panel) return;
          // The move disables this button. FocusProvider carries a caret the panel already holds.
          event.currentTarget
            .closest('.windease-focus-root')
            ?.querySelector<HTMLElement>(`[data-node="${CSS.escape(panel)}"]`)
            ?.focus({ preventScroll: true });
          store.moveNode(panel, MAIN);
        }}
      >
        Send to main
      </button>
    </div>
  );
}

function Readout({ id, label }: { id: NodeId; label: string }) {
  const node = useNode(id);
  const size = node?.hints?.size;
  const value =
    node?.lifecycle.state === 'hidden'
      ? 'hidden'
      : size
        ? Object.entries(size)
            .map(([k, v]) => `${k} ${Math.round(v)}`)
            .join(', ')
        : 'as the CSS has it';
  return (
    <div className="ws-readout">
      {label} <code data-testid={`ws-size-${id}`}>{value}</code>
    </div>
  );
}

export const RootsInTheHostsLayout: Story = () => {
  const store = useMemo(() => makeStore(), []);

  const root = (id: NodeId, className: string) => (
    <WorkspaceRoot id={id} className={className}>
      <Container parentId={id} chrome={CHROME} className="ws-zone" />
    </WorkspaceRoot>
  );

  return (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={STRATEGIES}>
        <DragProvider>
          <GeometryProvider>
            <FocusProvider>
              <div className="ws-controls">
                <Toggle store={store} id={SIDE} label="sidebar" />
                <Toggle store={store} id={DOCK} label="dock" />
                <ResizeLock store={store} id={SIDE} label="sidebar" />
                <ZoomToggle store={store} id={MAIN} label="main" />
              </div>
              <Workspace className="ws-shell" seams={SEAMS}>
                <div className="ws-top">
                  {root(SIDE, 'ws-side')}
                  {root(MAIN, 'ws-main')}
                </div>
                {root(DOCK, 'ws-dock')}
              </Workspace>
              <Readout id={SIDE} label="Sidebar" />
              <Readout id={DOCK} label="Dock" />
              <FocusedRoot store={store} />
              <p className="ws-prose">
                Three root zones, placed by this story's own flexbox — none is a child of another.
                Drag the seam beside the sidebar or above the dock; push either past its floor and
                release to hide it, then drag the handle it leaves on the main area's edge to bring
                it back. Panels still drag between the three, and <kbd>←</kbd> <kbd>→</kbd>{' '}
                <kbd>↑</kbd> <kbd>↓</kbd> cross between them. Click a panel in the sidebar or dock
                and press Send to main to move it there.
              </p>
            </FocusProvider>
          </GeometryProvider>
        </DragProvider>
      </StrategyRegistryProvider>
    </Provider>
  );
};

const SIDE_SEAM: WorkspaceSeam[] = [{ before: SIDE, after: MAIN, axis: 'x' }];

/**
 * The seam sizes the sidebar and main takes what is left. Hide main and nothing
 * is left to take it: the sidebar's dragged width is withheld, and the story's
 * CSS reads `data-workspace-fill` to let it have the row.
 */
export const ASizedRootLeftAlone: Story = () => {
  const store = useMemo(() => makeStore({ mainHides: true, includeDock: false }), []);
  return (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={STRATEGIES}>
        <DragProvider>
          <div className="ws-controls">
            <Toggle store={store} id={MAIN} label="main" />
          </div>
          <Workspace className="ws-shell ws-row" seams={SIDE_SEAM}>
            <WorkspaceRoot id={SIDE} className="ws-side">
              <Container parentId={SIDE} chrome={CHROME} className="ws-zone" />
            </WorkspaceRoot>
            <WorkspaceRoot id={MAIN} className="ws-main">
              <Container parentId={MAIN} chrome={CHROME} className="ws-zone" />
            </WorkspaceRoot>
          </Workspace>
          <Readout id={SIDE} label="Sidebar saved size" />
          <p className="ws-prose">
            Drag the seam, then hide main. The sidebar takes the whole row; show main again and it
            goes back to the width you dragged it to.
          </p>
        </DragProvider>
      </StrategyRegistryProvider>
    </Provider>
  );
};

const STACKED_SEAMS: WorkspaceSeam[] = [SIDE, DOCK].map((before) => ({
  before,
  after: MAIN,
  axis: 'x',
  overshoot: 'hide',
}));

export const StackedSidebarsWithMargins: Story = () => {
  const store = useMemo(() => {
    const store = new Store();
    for (const id of [SIDE, DOCK, MAIN]) {
      const hints = id === MAIN ? { minSize: { w: 200, h: 0 } } : {};
      store.registerNode(createNode({ id, kind: 'zone', hints }));
      store.showNode(id);
    }
    return store;
  }, []);
  return (
    <Provider store={store}>
      <DragProvider>
        <Workspace
          seams={STACKED_SEAMS}
          style={{
            display: 'grid',
            gridTemplateColumns: 'max-content minmax(200px, 1fr)',
            gridTemplateRows: '80px 80px',
            width: 400,
          }}
        >
          <WorkspaceRoot id={SIDE} className="ws-panel" style={{ width: 100, marginRight: 80 }}>
            Sidebar with an 80 px margin
          </WorkspaceRoot>
          <WorkspaceRoot id={DOCK} className="ws-panel" style={{ gridArea: '2 / 1', width: 150 }}>
            Drag to 200 px
          </WorkspaceRoot>
          <WorkspaceRoot id={MAIN} className="ws-panel" style={{ gridArea: '1 / 2 / span 2' }}>
            Editor with a 200 px minimum
          </WorkspaceRoot>
        </Workspace>
      </DragProvider>
    </Provider>
  );
};

const AFTER_STACK: WorkspaceSeam[] = [SIDE, DOCK].map((after) => ({
  before: MAIN,
  after,
  axis: 'x',
  sizes: 'after',
  overshoot: 'hide',
}));

export const StackedResizeSeams: Story = () => {
  const [room, setRoom] = useState(false);
  const store = useMemo(() => {
    const store = new Store();
    const hints: [NodeId, NodeHints][] = [
      [MAIN, { minSize: { w: 300, h: 0 } }],
      [SIDE, { size: { w: 100 }, maxSize: { w: 160, h: 0 } }],
      [DOCK, { minSize: { w: 200, h: 0 }, maxSize: { w: 200, h: 0 } }],
    ];
    for (const [id, hint] of hints) {
      store.registerNode(createNode({ id, kind: 'zone', hints: hint }));
      store.showNode(id);
    }
    store.setLock(MAIN, { hide: true });
    return store;
  }, []);
  return (
    <Provider store={store}>
      <DragProvider>
        <button
          type="button"
          onClick={() => {
            store.setHints(SIDE, { maxSize: { w: 240, h: 0 } });
            setRoom(true);
          }}
        >
          Allow the upper sidebar to overtake the lower one
        </button>
        <Workspace
          className="ws-shell"
          seams={AFTER_STACK}
          style={{
            display: 'grid',
            gridTemplateColumns: 'minmax(300px, 1fr) max-content',
            gridTemplateRows: '80px 80px',
            columnGap: 8,
            width: room ? 548 : 508,
            height: 'auto',
          }}
        >
          <WorkspaceRoot id={MAIN} className="ws-panel" style={{ gridArea: '1 / 1 / span 2' }}>
            Editor
          </WorkspaceRoot>
          <WorkspaceRoot
            id={SIDE}
            className="ws-panel"
            style={{ gridArea: '1 / 2', justifySelf: 'end', width: 100 }}
          >
            Upper sidebar
          </WorkspaceRoot>
          <WorkspaceRoot id={DOCK} className="ws-panel" style={{ gridArea: '2 / 2', width: 200 }}>
            Fixed-width lower sidebar
          </WorkspaceRoot>
        </Workspace>
        <Readout id={SIDE} label="Upper sidebar saved size" />
        <Readout id={DOCK} label="Lower sidebar saved size" />
      </DragProvider>
    </Provider>
  );
};

/**
 * Two sidebars stacked beside one main area. Hide both and the main area's edge
 * is split between their handles, so each can be dragged back by itself.
 */
export const TwoHiddenRootsOnOneEdge: Story = () => {
  const store = useMemo(() => {
    const s = makeStore();
    s.setHints(DOCK, { minSize: { w: 120, h: 0 }, maxSize: { w: 360, h: 0 } });
    return s;
  }, []);
  const root = (id: NodeId, className: string) => (
    <WorkspaceRoot id={id} className={className}>
      <Container parentId={id} chrome={CHROME} className="ws-zone" />
    </WorkspaceRoot>
  );
  return (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={STRATEGIES}>
        <DragProvider>
          <div className="ws-controls">
            <Toggle store={store} id={SIDE} label="upper sidebar" />
            <Toggle store={store} id={DOCK} label="lower sidebar" />
          </div>
          <Workspace className="ws-shell ws-row" seams={STACKED_SEAMS}>
            <div className="ws-stack">
              {root(SIDE, 'ws-stacked')}
              {root(DOCK, 'ws-stacked')}
            </div>
            {root(MAIN, 'ws-main')}
          </Workspace>
          <p className="ws-prose">
            Hide both sidebars, then drag either half of the main area's left edge to bring back the
            one it belongs to.
          </p>
        </DragProvider>
      </StrategyRegistryProvider>
    </Provider>
  );
};

const HOME = asNodeId('wz-main');

function zoneNode(id: NodeId, title: string) {
  return createNode({
    kind: 'zone',
    id,
    container: {
      strategyId: 'strip',
      config: { axis: 'y', fill: true, gap: 6, overflowMode: 'scroll' },
    },
    meta: { title },
  });
}

function panelNode(id: string, parentId: NodeId, title: string) {
  return createNode({
    kind: 'panel',
    focus: true,
    id: asNodeId(id),
    parentId,
    meta: { title },
    hints: { minSize: { w: 0, h: 28 } },
  });
}

function WorktreeColumn({
  store,
  id,
  rehome,
  addButton,
}: {
  store: Store;
  id: NodeId;
  rehome: boolean;
  addButton: RefObject<HTMLButtonElement | null>;
}) {
  const title = String(useNode(id)?.meta?.title ?? id);
  const bodyRef = useRef<HTMLDivElement>(null);
  const [viewport, setViewport] = useState<{ w: number; h: number }>();
  useEffect(() => {
    const body = bodyRef.current;
    if (!body) return;
    // The surrounding row clips drops. This column's body sets the layout size.
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setViewport({ w: entry.contentRect.width, h: entry.contentRect.height });
    });
    observer.observe(body);
    return () => observer.disconnect();
  }, []);
  return (
    <section className="wz-column" data-testid={`wz-column-${id}`}>
      <header className="wz-column__header">
        {title}
        {id === HOME ? null : (
          <button
            type="button"
            data-testid={`wz-remove-${id}`}
            aria-label={`Remove ${title}`}
            onClick={(event) => {
              const hadFocus =
                event.currentTarget === event.currentTarget.ownerDocument.activeElement;
              store.unregisterNode(id, rehome ? { rehome: HOME } : undefined);
              if (hadFocus) addButton.current?.focus({ preventScroll: true });
            }}
          >
            Remove
          </button>
        )}
      </header>
      <div ref={bodyRef} className="wz-column__body">
        {viewport && (
          <Container
            parentId={id}
            chrome={CHROME}
            className="ws-zone"
            viewport={viewport}
            scrollRef={bodyRef}
          />
        )}
      </div>
    </section>
  );
}

/**
 * Zones that come and go, one per worktree. Each new worktree zone opens with
 * a panel of its own, and panels drag between the zones. Removing a zone with
 * "Keep its panels" checked calls `unregisterNode(id, { rehome: main })`, so
 * its panels move to main; unchecked, they go with it.
 */
export const WorktreeZones: Story = () => {
  const store = useMemo(() => {
    const s = new Store();
    s.registerNode(zoneNode(HOME, 'main'));
    s.showNode(HOME);
    s.registerNode(panelNode('wz-editor', HOME, 'Editor'));
    s.showNode(asNodeId('wz-editor'));
    return s;
  }, []);
  const next = useRef(1);
  const addButton = useRef<HTMLButtonElement>(null);
  const [rehome, setRehome] = useState(true);

  const add = () => {
    const n = next.current++;
    const id = asNodeId(`wz-wt${n}`);
    store.transact(() => {
      store.registerNode(zoneNode(id, `worktree ${n}`));
      store.showNode(id);
      const panel = `wz-wt${n}-notes`;
      store.registerNode(panelNode(panel, id, `Notes ${n}`));
      store.showNode(asNodeId(panel));
    }, 'add worktree');
  };

  return (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={STRATEGIES}>
        <DragProvider>
          <GeometryProvider>
            <FocusProvider>
              <div className="ws-controls">
                <button ref={addButton} type="button" data-testid="wz-add" onClick={add}>
                  Add worktree
                </button>
                <label>
                  <input
                    type="checkbox"
                    data-testid="wz-rehome"
                    checked={rehome}
                    onChange={(e) => setRehome(e.currentTarget.checked)}
                  />{' '}
                  Keep its panels when a worktree is removed
                </label>
              </div>
              <WorktreeRow store={store} rehome={rehome} addButton={addButton} />
              <p className="ws-prose">
                Add a worktree or two, drag panels between the zones, then remove one. With the box
                checked its panels land in main; unchecked, they are destroyed with it. Use the
                arrow keys to move focus between panels.
              </p>
            </FocusProvider>
          </GeometryProvider>
        </DragProvider>
      </StrategyRegistryProvider>
    </Provider>
  );
};

function WorktreeRow({
  store,
  rehome,
  addButton,
}: {
  store: Store;
  rehome: boolean;
  addButton: RefObject<HTMLButtonElement | null>;
}) {
  const roots = useRootNodes();
  return (
    <div className="wz-row">
      {roots.map((r) => (
        <WorktreeColumn key={r.id} store={store} id={r.id} rehome={rehome} addButton={addButton} />
      ))}
    </div>
  );
}
