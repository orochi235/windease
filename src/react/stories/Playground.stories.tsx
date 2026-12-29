export default { title: 'Playground' };

import type { Story } from '@ladle/react';
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import {
  asNodeId,
  createNode,
  gridStrategy,
  type Node,
  type NodeId,
  nodeToLayoutItem,
  Store,
  serialize,
  stripStrategy,
} from '../../index.js';
import {
  type ChromeMap,
  Container,
  DragHandle,
  DragProvider,
  defaultDragOverlay,
  FocusProvider,
  GeometryProvider,
  Provider,
  StrategyRegistryProvider,
  useNodeSelector,
} from '../index.js';
import './windease.css';
import './playground.css';

const STRATEGIES = {
  grid: gridStrategy as never,
  strip: stripStrategy as never,
};

const ROOT = asNodeId('root');
const MAIN = asNodeId('main');
const SIDEBAR = asNodeId('sidebar');
const DOCK = asNodeId('dock');
const MAIN_DOCK_GROUP = asNodeId('main-dock');
/** Room for the controls and a drop area below them. */
const MAIN_MIN_HEIGHT = 300;
const MAIN_MIN_WIDTH = 230;
const SIDEBAR_MIN_WIDTH = 170;
const DOCK_MIN_HEIGHT = 160;
const ZONE_GAP = 6;
/** Keeps a pane's pin and close buttons whole; a zone short of room scrolls. */
const PANE_MIN_SIZE = { w: 100, h: 32 };

/** Whether the zone's own strategy would refuse one more pane, as it would a drop. */
function zoneFull(store: Store, id: NodeId): boolean {
  const container = store.truth.getNode(id)?.container;
  if (!container) return true;
  const strategy = container.strategyId === 'grid' ? gridStrategy : stripStrategy;
  const items = store.truth
    .getChildren(id)
    .filter((node) => node.lifecycle.state === 'visible')
    .map(nodeToLayoutItem);
  return (
    strategy.canAccept?.(
      [...items, { id: 'next' }],
      container.config as Record<string, unknown>,
    ) === false
  );
}

function makeStore(): Store {
  const s = new Store();
  // Root arranges three sub-zones: main+dock vertical on the left, sidebar
  // on the right — built with store.split rather than a fixed tree literal.
  s.registerNode(
    createNode({
      kind: 'zone',
      container: { strategyId: 'strip', config: { axis: 'x', gap: ZONE_GAP, fill: true } },
      id: ROOT,
    }),
  );
  s.showNode(ROOT);
  s.registerNode(
    createNode({
      kind: 'panel',
      focus: true,
      id: MAIN,
      parentId: ROOT,
      meta: { title: 'Main' },
      hints: { minSize: { w: MAIN_MIN_WIDTH, h: MAIN_MIN_HEIGHT } },
      container: {
        strategyId: 'grid',
        config: { cols: 2, gap: 8, padding: 8, overflowMode: 'scroll' },
      },
    }),
  );
  s.showNode(MAIN);

  s.split(ROOT, { direction: 'x', newIds: [SIDEBAR] });
  s.ensureContainer(SIDEBAR, 'strip', { axis: 'y', fill: true, gap: 6, padding: 6 });
  s.setMeta(SIDEBAR, { title: 'Sidebar' });
  s.setHints(SIDEBAR, { minSize: { w: SIDEBAR_MIN_WIDTH, h: 0 } });

  s.split(MAIN, {
    direction: 'y',
    groupId: MAIN_DOCK_GROUP,
    newIds: [DOCK],
    config: { gap: ZONE_GAP },
  });
  s.setHints(MAIN_DOCK_GROUP, { minSize: { w: MAIN_MIN_WIDTH, h: 0 } });
  s.ensureContainer(DOCK, 'strip', {
    axis: 'x',
    gap: 6,
    padding: 6,
    fill: true,
    overflowMode: 'scroll',
  });
  s.setHints(DOCK, { minSize: { w: 0, h: DOCK_MIN_HEIGHT } });
  s.setMeta(DOCK, { title: 'Dock' });

  s.setLock(ROOT, { accept: true });
  s.setLock(MAIN_DOCK_GROUP, { accept: true, move: true });
  for (const zone of [MAIN, SIDEBAR, DOCK]) s.setLock(zone, { move: true });

  // Seed content.
  const seed = (
    id: string,
    parent: ReturnType<typeof asNodeId>,
    title: string,
    h?: number,
    w?: number,
  ) => {
    const nid = asNodeId(id);
    s.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: nid,
        parentId: parent,
        meta: { title },
        hints: {
          minSize: PANE_MIN_SIZE,
          ...(h !== undefined || w !== undefined
            ? { preferredSize: { w: w ?? 0, h: h ?? 0 } }
            : {}),
        },
      }),
    );
    s.showNode(nid);
  };
  seed('panel-1', MAIN, 'Panel 1');
  seed('panel-2', MAIN, 'Panel 2');
  seed('widget-1', SIDEBAR, 'Widget 1', 120);
  s.patchPlacement(asNodeId('widget-1'), { size: { h: 180 } });
  seed('widget-2', SIDEBAR, 'Widget 2', 80);
  seed('tool-1', DOCK, 'Tool 1', undefined, 100);
  seed('tool-2', DOCK, 'Tool 2', undefined, 120);
  return s;
}

function ZoneShell({ store, zoneId, chrome }: { store: Store; zoneId: NodeId; chrome: ChromeMap }) {
  const scroller = useRef<HTMLDivElement>(null);
  const title = zoneId === MAIN ? 'Main' : zoneId === SIDEBAR ? 'Sidebar' : 'Dock';
  return (
    <div className="pg-zone-shell">
      <ZoneControls
        store={store}
        zoneId={zoneId}
        title={title}
        variant={zoneId === MAIN ? 'grid' : zoneId === SIDEBAR ? 'sidebar' : 'none'}
      />
      <div ref={scroller} className="pg-zone-scroll">
        <Container
          parentId={zoneId}
          chrome={chrome}
          className="pg-zone-inner"
          affordances
          scrollRef={scroller}
        />
      </div>
    </div>
  );
}

function PlaygroundPanel({ node, store }: { node: Node; store: Store }) {
  const parentId = node.membership?.parentId;
  const canPin = useNodeSelector(parentId ?? node.id, (parent) => parent.container?.allowsPinning);
  const pinned = node.membership?.placement?.pinned !== undefined;

  return (
    <DragHandle nodeId={node.id} className="pg-drag" touchScroll="hold">
      <div className="windease-panel">
        <header className="windease-panel__title">
          <span className="pg-panel-name">{String(node.meta?.title ?? node.id)}</span>
          <span className="pg-panel-actions">
            <button
              type="button"
              className={`pg-panel-btn pg-panel-btn--pin${pinned ? ' is-active' : ''}`}
              title={pinned ? 'Unpin' : 'Pin'}
              aria-label={pinned ? 'Unpin' : 'Pin'}
              aria-pressed={pinned}
              disabled={!canPin || parentId === undefined}
              onPointerDown={(event) => event.stopPropagation()}
              onClick={(event) => {
                event.stopPropagation();
                const parent = store.truth.getNode(node.id)?.membership?.parentId;
                if (
                  parent === undefined ||
                  !store.truth.getNode(parent)?.container?.allowsPinning
                ) {
                  return;
                }
                if (store.getPinnedIndex(node.id) !== null) store.unpin(node.id);
                else store.setPinned(node.id);
              }}
            >
              📌
            </button>
            <button
              type="button"
              className="pg-panel-btn pg-panel-btn--close"
              title="Close"
              aria-label="Close"
              onPointerDown={(event) => event.stopPropagation()}
              onClick={(event) => {
                event.stopPropagation();
                store.unregisterNode(node.id);
              }}
            >
              ✕
            </button>
          </span>
        </header>
      </div>
    </DragHandle>
  );
}

export const Playground: Story = () => {
  const store = useMemo(() => makeStore(), []);
  useEffect(() => {
    const debug = window as Window & { __store?: Store };
    debug.__store = store;
    return () => {
      if (debug.__store === store) delete debug.__store;
    };
  }, [store]);
  const [snapText, setSnapText] = useState('');
  const counter = useRef({ panel: 2, widget: 2, tool: 2 });
  const subscribe = useCallback((notify: () => void) => store.subscribe(notify), [store]);
  const readMainFull = useCallback(() => zoneFull(store, MAIN), [store]);
  const readSidebarFull = useCallback(() => zoneFull(store, SIDEBAR), [store]);
  const mainFull = useSyncExternalStore(subscribe, readMainFull, readMainFull);
  const sidebarFull = useSyncExternalStore(subscribe, readSidebarFull, readSidebarFull);

  const addPanel = useCallback(
    (zone: ReturnType<typeof asNodeId>, kind: 'panel' | 'widget' | 'tool') => {
      if (zoneFull(store, zone)) return;
      counter.current[kind] += 1;
      const n = counter.current[kind];
      const id = asNodeId(`${kind}-${n}`);
      const title = `${kind.charAt(0).toUpperCase()}${kind.slice(1)} ${n}`;
      const preferredSize =
        kind === 'widget' ? { w: 0, h: 100 } : kind === 'tool' ? { w: 100, h: 0 } : undefined;
      store.registerNode(
        createNode({
          kind: 'panel',
          focus: true,
          id,
          parentId: zone,
          meta: { title },
          hints: { minSize: PANE_MIN_SIZE, ...(preferredSize ? { preferredSize } : {}) },
        }),
      );
      store.showNode(id);
    },
    [store],
  );

  const onSnap = () => {
    setSnapText(JSON.stringify(serialize(store), null, 2));
  };

  const chrome: ChromeMap = useMemo(
    () => ({
      // The group `split` interposes to nest Main above Dock — just a
      // pass-through layout level, no chrome of its own.
      group: ({ node }) => (
        <Container
          parentId={node.id}
          chrome={chrome}
          style={{ width: '100%', height: '100%' }}
          affordances
        />
      ),
      panel: ({ node }) =>
        node.id === MAIN || node.id === SIDEBAR || node.id === DOCK ? (
          <ZoneShell store={store} zoneId={node.id} chrome={chrome} />
        ) : (
          <PlaygroundPanel node={node} store={store} />
        ),
    }),
    [store],
  );

  return (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={STRATEGIES}>
        <GeometryProvider>
          <FocusProvider>
            <DragProvider dragOverlay={defaultDragOverlay}>
              <div className="pg-root">
                <div className="pg-toolbar">
                  <button
                    type="button"
                    disabled={mainFull}
                    title={mainFull ? 'Main is full' : undefined}
                    onClick={() => addPanel(MAIN, 'panel')}
                  >
                    + Panel → Main
                  </button>
                  <button
                    type="button"
                    disabled={sidebarFull}
                    title={sidebarFull ? 'Sidebar is full' : undefined}
                    onClick={() => addPanel(SIDEBAR, 'widget')}
                  >
                    + Widget → Sidebar
                  </button>
                  <button type="button" onClick={() => addPanel(DOCK, 'tool')}>
                    + Tool → Dock
                  </button>
                  <button type="button" onClick={onSnap}>
                    Snapshot
                  </button>
                </div>
                <div
                  className="pg-canvas"
                  style={{
                    minHeight: MAIN_MIN_HEIGHT + ZONE_GAP + DOCK_MIN_HEIGHT,
                    minWidth: MAIN_MIN_WIDTH + ZONE_GAP + SIDEBAR_MIN_WIDTH,
                  }}
                >
                  <Container
                    parentId={ROOT}
                    chrome={chrome}
                    className="windease-zone"
                    affordances
                  />
                </div>
                <p className="pg-hint">
                  Drag panels between Main / Sidebar / Dock. Resize the gutters between zones.{' '}
                  <code>Snapshot</code> dumps the store; copy and <code>deserialize</code> elsewhere
                  to rehydrate.
                </p>
                {snapText && (
                  <textarea
                    className="pg-snap"
                    aria-label="Serialized store snapshot"
                    readOnly
                    value={snapText}
                    spellCheck={false}
                  />
                )}
              </div>
            </DragProvider>
          </FocusProvider>
        </GeometryProvider>
      </StrategyRegistryProvider>
    </Provider>
  );
};

function ZoneControls({
  store,
  zoneId,
  title,
  variant,
}: {
  store: Store;
  zoneId: ReturnType<typeof asNodeId>;
  title: string;
  variant: 'grid' | 'sidebar' | 'none';
}) {
  // Subscribe to changes on this zone so checkboxes/inputs reflect current state.
  const [, force] = useState(0);
  const [draft, setDraft] = useState<{ key: string; value: string } | null>(null);
  useEffect(() => {
    const offs = [
      store.events.on('node.lockChanged', (e) => {
        if (e.id === zoneId) force((n) => n + 1);
      }),
      store.events.on('container.allowsPinningChanged', (e) => {
        if (e.id === zoneId) force((n) => n + 1);
      }),
      store.events.on('container.configChanged', (e) => {
        if (e.id === zoneId) force((n) => n + 1);
      }),
    ];
    return () => {
      for (const off of offs) off();
    };
  }, [store, zoneId]);

  const node = store.getNode(zoneId);
  const container = node?.container;
  if (!container) return null;
  const lock = store.getLock(zoneId);

  const cfg = (container.config ?? {}) as {
    cols?: number;
    rows?: number;
    maxCols?: number;
    maxRows?: number;
    maxItems?: number;
  };

  const onNum =
    (key: 'cols' | 'rows' | 'maxCols' | 'maxRows' | 'maxItems') =>
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const { value, valueAsNumber, validity } = e.currentTarget;
      const next = Number.isInteger(valueAsNumber) && valueAsNumber > 0 ? valueAsNumber : undefined;
      if (next === undefined && (value !== '' || validity.badInput)) {
        setDraft({ key, value });
        return;
      }
      setDraft(null);
      const patch: Record<string, number | undefined> = { [key]: next };
      if (variant === 'grid' && next !== undefined) {
        switch (key) {
          case 'cols':
            patch.rows = undefined;
            patch.maxCols = undefined;
            break;
          case 'rows':
            patch.cols = undefined;
            patch.maxRows = undefined;
            break;
          case 'maxCols':
            patch.cols = undefined;
            patch.maxItems = undefined;
            break;
          case 'maxRows':
            patch.rows = undefined;
            patch.maxItems = undefined;
            break;
          case 'maxItems':
            patch.maxCols = undefined;
            patch.maxRows = undefined;
            break;
        }
      }
      store.updateContainerConfig(zoneId, patch);
    };

  const numberInput = (key: keyof typeof cfg) => ({
    type: 'number',
    min: 1,
    value: draft?.key === key ? draft.value : (cfg[key] ?? ''),
    onChange: onNum(key),
    onBlur: () => setDraft(null),
  });

  return (
    // biome-ignore lint/a11y/useSemanticElements: The card heading stays inside the styled controls.
    <div className="pg-zone-controls" role="group" aria-label={title}>
      <header className="pg-zone-controls__title">{title}</header>
      <label>
        <input
          type="checkbox"
          checked={lock.accept === true}
          onChange={(e) => store.setLock(zoneId, { ...lock, accept: e.target.checked })}
        />
        lock.accept
      </label>
      <label>
        <input
          type="checkbox"
          checked={lock.dragOut === true}
          onChange={(e) => store.setLock(zoneId, { ...lock, dragOut: e.target.checked })}
        />
        lock.dragOut
      </label>
      <label>
        <input
          type="checkbox"
          checked={container.allowsPinning}
          onChange={(e) => store.setAllowsPinning(zoneId, e.target.checked)}
        />
        allowsPinning
      </label>
      {variant === 'grid' && (
        <div className="pg-zone-controls__grid">
          <label>
            cols
            <input {...numberInput('cols')} />
          </label>
          <label>
            rows
            <input {...numberInput('rows')} />
          </label>
          <label>
            maxCols
            <input {...numberInput('maxCols')} />
          </label>
          <label>
            maxRows
            <input {...numberInput('maxRows')} />
          </label>
          <label>
            maxItems
            <input {...numberInput('maxItems')} />
          </label>
        </div>
      )}
      {variant === 'sidebar' && (
        <div className="pg-zone-controls__grid">
          <label>
            maxItems
            <input {...numberInput('maxItems')} />
          </label>
        </div>
      )}
    </div>
  );
}
